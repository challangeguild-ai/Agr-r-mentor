-- READ ONLY. Run through the authorized Supabase SQL editor/MCP, not in the APK.
-- Target project: qkezhvtwirdsvhzjyvfi. Do not apply migrations here.
-- A release is blocked if ANY `ready` value is false.
BEGIN READ ONLY;

WITH checks AS (
 SELECT 'GPS-igazolt feladat szervervédelme'::text AS gate,
  EXISTS(
   SELECT 1 FROM pg_proc p
   WHERE p.oid=to_regprocedure('public.verified_task_proof_policy_version()')
    AND p.prosecdef=false
    AND has_function_privilege('authenticated',p.oid,'EXECUTE')
    AND NOT has_function_privilege('anon',p.oid,'EXECUTE')
    AND p.prorettype='integer'::regtype
    AND p.provolatile='s'
    AND p.prosrc ~* '^[[:space:]]*select[[:space:]]+1[[:space:]]*;?[[:space:]]*$'
  ) AS ready
 UNION ALL
 SELECT 'GPS szerverfüggvény tényleges kódja és jogosultsága',
  EXISTS(
   SELECT 1 FROM pg_proc p
   WHERE p.oid=to_regprocedure('public.submit_verified_task_execution(uuid,text,date,numeric,text,numeric,numeric,text,text,text,numeric,numeric)')
    AND p.prosecdef
    AND has_function_privilege('authenticated',p.oid,'EXECUTE')
    AND NOT has_function_privilege('anon',p.oid,'EXECUTE')
    AND p.proconfig=ARRAY['search_path=""']::text[]
    -- Body verified against the staged November 19 migration; update only after review.
    AND md5(btrim(p.prosrc,E' \n\r\t'))='9f69f64e14f662982d76c8429933c6d8'
  )
 UNION ALL
 SELECT 'HU kézi növényvédelmi napló v2 szervervédelme',
  EXISTS(
   SELECT 1 FROM pg_proc p
   WHERE p.oid=to_regprocedure('public.hu_manual_spraying_policy_version()')
    AND p.prosecdef=false
    AND has_function_privilege('authenticated',p.oid,'EXECUTE')
    AND NOT has_function_privilege('anon',p.oid,'EXECUTE')
    AND p.prorettype='integer'::regtype
    AND p.provolatile='s'
    AND p.prosrc ~* '^[[:space:]]*select[[:space:]]+2[[:space:]]*;?[[:space:]]*$'
  )
 UNION ALL
 SELECT 'HU engedélyokirat-ellenőrzési nyilatkozat',
  EXISTS(
   SELECT 1 FROM information_schema.columns
   WHERE table_schema='public' AND table_name='field_operations'
    AND column_name='permit_check_attested' AND is_nullable='NO'
  )
 UNION ALL
 SELECT 'HU naplózás triggerének védelme',
  EXISTS(
   SELECT 1 FROM pg_trigger t
   WHERE t.tgrelid=to_regclass('public.field_operations')
    AND t.tgname='guard_hu_plant_protection_regulatory_status'
    AND NOT t.tgisinternal
    AND t.tgenabled IN ('O','A')
    AND t.tgfoid=to_regprocedure('public.guard_hu_plant_protection_regulatory_status()')
    AND pg_get_triggerdef(t.oid) LIKE '%permit_check_attested%'
  ) AND EXISTS(
   SELECT 1 FROM pg_trigger t
   WHERE t.tgrelid=to_regclass('public.field_operations')
    AND t.tgname='guard_hu_manual_snapshot_integrity'
    AND NOT t.tgisinternal AND t.tgenabled IN ('O','A')
    AND t.tgfoid=to_regprocedure('public.guard_hu_plant_protection_regulatory_status()')
    AND pg_get_triggerdef(t.oid) LIKE '%regulatory_snapshot%'
    AND pg_get_triggerdef(t.oid) LIKE '%catalog_snapshot%'
  )
 UNION ALL
 SELECT 'Szemle és látogatás RLS',
  (SELECT count(*)=2 FROM pg_class c
    WHERE c.oid IN (to_regclass('public.inspections'),to_regclass('public.timeline_events'))
     AND c.relrowsecurity)
 UNION ALL
 SELECT 'Szerepkörös táblahozzáférés RLS',
  (SELECT count(*)=2 FROM pg_class c
    WHERE c.oid IN (to_regclass('public.farms'),to_regclass('public.fields'))
     AND c.relrowsecurity)
)
SELECT gate,ready FROM checks ORDER BY ready,gate;

ROLLBACK;
