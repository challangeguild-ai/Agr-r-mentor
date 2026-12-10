-- A manual HU spray entry is a factual log, never an approved product/use record.
-- The legacy name-based regulatory lookup must not silently populate product_id:
-- that would bypass the product/use pair check in prepare_field_operation_snapshot.
-- Keep an auditable user attestation instead of only a transient checkbox.
alter table public.field_operations
  add column if not exists permit_check_attested boolean not null default false;

create or replace function public.guard_hu_plant_protection_regulatory_status()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare
  p record;
begin
  if new.operation_type not in ('spraying','plant_protection') then return new; end if;

  if new.product_id is null then
    if new.country_code <> 'HU' then
      raise exception 'Növényvédelmi műveletnél ebben az országban kötelező a hivatalos készítmény és felhasználás.';
    end if;
    if exists (
      select 1 from public.plant_protection_uses u
      join public.plant_protection_products pp on pp.id=u.product_id
      where pp.country_code='HU'
    ) then
      raise exception 'A magyar engedélyezett felhasználási katalógus már tartalmaz adatokat; kézi naplózás előtt válassz ellenőrzött készítményt és felhasználást.';
    end if;
    if nullif(trim(coalesce(new.product_name,'')),'') is null
       or nullif(trim(coalesce(new.crop,'')),'') is null
       or new.dose is null or new.dose <= 0
       or nullif(trim(coalesce(new.dose_unit,'')),'') is null
       or new.dose_mode='official_max'
       or not coalesce(new.permit_check_attested,false)
       or new.plant_protection_use_id is not null then
      raise exception 'Kézi növényvédelmi naplózáshoz szer, kultúra, pozitív tényleges dózis, mértékegység és az engedélyokirat ellenőrzésének megerősítése kell; hivatalos maximum nem választható.';
    end if;
    new.catalog_mode := 'manual';
    new.catalog_snapshot := '{}'::jsonb;
    new.official_dose_max := null;
    new.authorization_number := null;
    new.regulatory_category := null;
    new.approval_required := false;
    new.approval_status := 'not_required';
    new.requested_approver_id := null;
    new.approver_name := null;
    new.approved_by := null;
    new.approved_at := null;
    new.approval_basis := null;
    new.approval_note := null;
    new.regulatory_snapshot := jsonb_build_object(
      'verification_status','not_verified',
      'source','user_reported_actual_application',
      'permit_check_required',true,
      'permit_check_attested',true,
      'permit_attested_at',now(),
      'permit_search_url','https://novenyvedoszer.nebih.gov.hu/Engedelykereso/kereso'
    );
  end if;

  if new.country_code <> 'HU' then return new; end if;
  if new.product_id is not null then
    select id,regulatory_status,withdrawal_effective_at,grace_period_until,valid_from,valid_until,active,name
      into p from public.plant_protection_products
      where id=new.product_id and country_code='HU';
  elsif nullif(trim(coalesce(new.product_name,'')),'') is not null then
    select id,regulatory_status,withdrawal_effective_at,grace_period_until,valid_from,valid_until,active,name
      into p from public.plant_protection_products
      where country_code='HU' and lower(trim(name))=lower(trim(new.product_name))
      order by source_snapshot_at desc nulls last,source_checked_at desc nulls last,created_at desc nulls last
      limit 1;
    -- Deliberately leave product_id null for unverified manual entries.
  else
    return new;
  end if;
  if not found then return new; end if;
  if p.valid_from is not null and new.operation_date < p.valid_from then
    raise exception 'A készítmény engedélye a művelet napján még nem volt hatályos.';
  end if;
  if p.regulatory_status='not_applicable' and (p.grace_period_until is null or new.operation_date > p.grace_period_until) then
    raise exception 'A(z) % készítmény a művelet napján Magyarországon már nem alkalmazható.',p.name;
  end if;
  if p.regulatory_status='withdrawn_grace' then
    if p.grace_period_until is null then
      raise exception 'A(z) % készítmény engedélye visszavont; a végső felhasználási határidő nem igazolt. Ellenőrizd a hatályos engedélyokiratot.',p.name;
    elsif new.operation_date > p.grace_period_until then
      raise exception 'A(z) % készítmény végső felhasználási türelmi ideje % napján lejárt, ezért ezen a műveleti dátumon nem alkalmazható.',p.name,p.grace_period_until;
    end if;
  end if;
  if p.regulatory_status='unknown' then
    raise exception 'A(z) % készítmény aktuális hatósági státusza nincs igazolva. Ellenőrizd a hatályos engedélyokiratot.',p.name;
  end if;
  if p.valid_until is not null and new.operation_date > p.valid_until
     and (p.grace_period_until is null or new.operation_date > p.grace_period_until) then
    raise exception 'A(z) % készítmény engedélye/türelmi ideje a művelet napján már lejárt.',p.name;
  end if;
  return new;
end $$;

-- Recheck the attestation and actual dose on every relevant edit, not just when
-- the operation date or product name changes. Ordinary status updates remain unaffected.
drop trigger if exists guard_hu_plant_protection_regulatory_status on public.field_operations;
create trigger guard_hu_plant_protection_regulatory_status
before insert or update of
  operation_date,operation_type,country_code,product_id,product_name,
  plant_protection_use_id,crop,dose,dose_unit,dose_mode,permit_check_attested
on public.field_operations for each row
execute function public.guard_hu_plant_protection_regulatory_status();

revoke all on function public.guard_hu_plant_protection_regulatory_status() from public,anon,authenticated;

-- Direct edits of server-derived metadata must not turn a manual log into an
-- officially verified or approved record. Leave unrelated legacy edits alone.
drop trigger if exists guard_hu_manual_snapshot_integrity on public.field_operations;
create trigger guard_hu_manual_snapshot_integrity
before update of catalog_mode, catalog_snapshot, regulatory_snapshot, official_dose_max, authorization_number, regulatory_category, approval_required, approval_status, requested_approver_id, approver_name, approved_by, approved_at, approval_basis, approval_note
on public.field_operations for each row
when (new.country_code='HU' and new.operation_type in ('spraying','plant_protection')
 and new.product_id is null and (
  new.catalog_mode is distinct from old.catalog_mode
  or new.catalog_snapshot is distinct from old.catalog_snapshot
  or new.regulatory_snapshot is distinct from old.regulatory_snapshot
  or new.official_dose_max is distinct from old.official_dose_max
  or new.authorization_number is distinct from old.authorization_number
  or new.regulatory_category is distinct from old.regulatory_category
  or new.approval_required is distinct from old.approval_required
  or new.approval_status is distinct from old.approval_status
  or new.requested_approver_id is distinct from old.requested_approver_id
  or new.approver_name is distinct from old.approver_name
  or new.approved_by is distinct from old.approved_by
  or new.approved_at is distinct from old.approved_at
  or new.approval_basis is distinct from old.approval_basis
  or new.approval_note is distinct from old.approval_note
 ))
execute function public.guard_hu_plant_protection_regulatory_status();

-- Clients must fail closed until the guarded trigger is actually installed.
-- This capability marker is not an authorization decision; INSERT RLS and the
-- trigger above still enforce every operation after the marker is present.
create or replace function public.hu_manual_spraying_policy_version()
returns integer language sql stable security invoker set search_path=public,pg_temp
as $$ select 2 $$;
revoke all on function public.hu_manual_spraying_policy_version() from public,anon;
grant execute on function public.hu_manual_spraying_policy_version() to authenticated;
