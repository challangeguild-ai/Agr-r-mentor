-- DRAFT ONLY: generate a new migration with Supabase CLI after backup and local verification.
-- Service-role RPC; direct authenticated/anonymous execution explicitly forbidden.
create or replace function public.system_admin_task_repair_version()
returns integer language sql stable security invoker set search_path='' as $$ select 1 $$;
revoke all on function public.system_admin_task_repair_version() from public,anon,authenticated;
grant execute on function public.system_admin_task_repair_version() to service_role;
create or replace function public.system_admin_repair_task(p_actor uuid,p_task uuid,p_expected_status text,p_expected_updated_at timestamptz,p_status text,p_reason text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare v_before public.tasks%rowtype; v_after public.tasks%rowtype;
begin
 if not exists(select 1 from public.profiles where id=p_actor and role='advisor' and system_role='admin') then raise exception 'Admin role required'; end if;
 if p_status is null or p_status not in ('open','in_progress') or p_expected_status is null or p_expected_status not in ('open','in_progress') or p_expected_updated_at is null or char_length(btrim(coalesce(p_reason,''))) not between 8 and 400 then raise exception 'Invalid repair'; end if;
 select * into v_before from public.tasks where id=p_task for update;
 if not found or v_before.status is distinct from p_expected_status or v_before.updated_at is distinct from p_expected_updated_at then raise exception 'Stale task state'; end if;
 if v_before.status not in ('open','in_progress') or v_before.review_status is distinct from 'not_required' or v_before.linked_operation_id is not null or v_before.completed_at is not null or v_before.reviewed_at is not null or v_before.reviewed_by is not null or exists(select 1 from public.task_execution_reports where task_id=p_task) then raise exception 'Professional workflow cannot be bypassed'; end if;
 if p_status=v_before.status then return true; end if;
 update public.tasks set status=p_status,updated_at=now() where id=p_task returning * into v_after;
 insert into public.admin_audit_events(actor_user_id,action,target_type,target_id,reason,before_state,after_state,metadata)
 values(p_actor,'task_status_repair','task',p_task::text,btrim(p_reason),to_jsonb(v_before),to_jsonb(v_after),jsonb_build_object('source','system-admin/support','policy_version',1));
 return true;
end;
$$;
revoke all on function public.system_admin_repair_task(uuid,uuid,text,timestamptz,text,text) from public,anon,authenticated;
grant execute on function public.system_admin_repair_task(uuid,uuid,text,timestamptz,text,text) to service_role;
