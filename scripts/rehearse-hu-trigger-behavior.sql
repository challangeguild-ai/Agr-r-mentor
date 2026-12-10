-- Only executed inside the local rollback rehearsal, never against production.
-- Use a temporary clone with actual trigger definitions; no customer rows/IDs.
CREATE TEMP TABLE rehearsal_hu_operations
 (LIKE public.field_operations INCLUDING DEFAULTS INCLUDING CONSTRAINTS) ON COMMIT DROP;
INSERT INTO rehearsal_hu_operations(farm_id,field_id,created_by,operation_date,operation_type,country_code,notes)
 VALUES ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',
 '00000000-0000-0000-0000-000000000001',current_date,'plant_protection','HU','legacy fixture');
DO $attach$
DECLARE t record; ddl text;
BEGIN
 FOR t IN SELECT tgname,pg_get_triggerdef(oid) AS def FROM pg_trigger
 WHERE tgrelid='public.field_operations'::regclass
 AND tgname IN ('field_operations_prepare_snapshot','guard_hu_plant_protection_regulatory_status','guard_hu_manual_snapshot_integrity')
 LOOP
  ddl:=regexp_replace(t.def,' ON (public\.)?field_operations ',' ON pg_temp.rehearsal_hu_operations ');
  IF ddl=t.def THEN RAISE EXCEPTION 'Cannot safely retarget fixture trigger'; END IF;
  EXECUTE ddl;
 END LOOP;
 IF (SELECT count(*) FROM pg_trigger WHERE tgrelid='pg_temp.rehearsal_hu_operations'::regclass AND NOT tgisinternal)<>3
 THEN RAISE EXCEPTION 'Fixture missing required triggers'; END IF;
END;
$attach$;
DO $behavior$
DECLARE fixture uuid:='00000000-0000-0000-0000-000000000001';
        manual_id uuid; bad record; rejection text;
BEGIN
 IF EXISTS(SELECT 1 FROM public.plant_protection_uses u JOIN public.plant_protection_products p ON p.id=u.product_id WHERE p.country_code='HU')
 THEN RAISE EXCEPTION 'HU official uses now present; review manual fixture expectations'; END IF;
 -- No retrospective attestation, but unrelated legacy notes remain editable.
 UPDATE rehearsal_hu_operations SET notes='legacy note changed' WHERE notes='legacy fixture';
 IF NOT FOUND THEN RAISE EXCEPTION 'Legacy note update failed'; END IF;
 IF EXISTS(SELECT 1 FROM rehearsal_hu_operations WHERE permit_check_attested)
 THEN RAISE EXCEPTION 'Legacy attestation fabricated'; END IF;
 -- Negative cases must fail for the intended guard, not a random SQL error.
 FOR bad IN SELECT * FROM (VALUES
   ('HU',false,1::numeric,'custom','l/ha'),
   ('HU',true,0::numeric,'custom','l/ha'),
   ('HU',true,1::numeric,'official_max','l/ha'),
   ('HU',true,1::numeric,'custom',''),
   ('SK',true,1::numeric,'custom','l/ha')
 ) AS x(country,attested,dose,mode,unit)
 LOOP
  rejection:=null;
  BEGIN
   INSERT INTO rehearsal_hu_operations(farm_id,field_id,created_by,operation_date,operation_type,country_code,product_name,crop,dose,dose_mode,dose_unit,permit_check_attested)
   VALUES(fixture,fixture,fixture,current_date,'plant_protection',bad.country,'__AGRARMENTOR_SYNTHETIC_TEST__','test crop',bad.dose,bad.mode,bad.unit,bad.attested);
  EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS rejection=MESSAGE_TEXT;
  END;
  IF rejection IS NULL OR (bad.country='HU' AND rejection NOT LIKE 'Kézi növényvédelmi naplózáshoz%')
    OR (bad.country='SK' AND rejection NOT LIKE 'Növényvédelmi műveletnél ebben az országban%')
  THEN RAISE EXCEPTION 'Incorrect rejection for %',bad; END IF;
 END LOOP;
 INSERT INTO rehearsal_hu_operations(farm_id,field_id,created_by,operation_date,operation_type,country_code,product_name,crop,dose,dose_mode,dose_unit,permit_check_attested)
 VALUES(fixture,fixture,fixture,current_date,'plant_protection','HU','__AGRARMENTOR_SYNTHETIC_TEST__','test crop',1,'custom','l/ha',true)
 RETURNING id INTO manual_id;
 UPDATE rehearsal_hu_operations SET catalog_mode='official',catalog_snapshot='{"official":true}',regulatory_snapshot='{"verification_status":"verified"}',authorization_number='forged'
 WHERE id=manual_id;
 IF NOT EXISTS(SELECT 1 FROM rehearsal_hu_operations WHERE id=manual_id AND catalog_mode='manual' AND catalog_snapshot='{}'::jsonb
  AND regulatory_snapshot->>'verification_status'='not_verified' AND product_id IS NULL AND authorization_number IS NULL AND permit_check_attested)
 THEN RAISE EXCEPTION 'Manual metadata spoofing was not neutralized'; END IF;
 rejection:=null;
 BEGIN
  UPDATE rehearsal_hu_operations SET permit_check_attested=false WHERE id=manual_id;
 EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS rejection=MESSAGE_TEXT;
 END;
 IF rejection IS NULL OR rejection NOT LIKE 'Kézi növényvédelmi naplózáshoz%'
 THEN RAISE EXCEPTION 'Attestation removal not rejected'; END IF;
END;
$behavior$;
