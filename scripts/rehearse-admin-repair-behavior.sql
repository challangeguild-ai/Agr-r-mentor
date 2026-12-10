-- Run only on an isolated local restored database inside the rollback rehearsal.
DO $admin_test$
DECLARE actor uuid; farm uuid; fixture uuid:=gen_random_uuid(); stamp timestamptz:=now()-interval '1 minute'; changed boolean; rejected boolean;
BEGIN
 SELECT id INTO actor FROM public.profiles WHERE role='advisor' AND system_role='admin' ORDER BY id LIMIT 1;
 SELECT id INTO farm FROM public.farms ORDER BY id LIMIT 1;
 IF actor IS NULL OR farm IS NULL THEN RAISE EXCEPTION 'Missing fixture prerequisites'; END IF;
 IF has_function_privilege('anon','public.system_admin_repair_task(uuid,uuid,text,timestamptz,text,text)','EXECUTE') OR has_function_privilege('authenticated','public.system_admin_repair_task(uuid,uuid,text,timestamptz,text,text)','EXECUTE') OR NOT has_function_privilege('service_role','public.system_admin_repair_task(uuid,uuid,text,timestamptz,text,text)','EXECUTE') THEN RAISE EXCEPTION 'Admin repair RPC grants incorrect'; END IF;
 INSERT INTO public.tasks(id,farm_id,title,created_by,status,review_status,updated_at)
 VALUES(fixture,farm,'__LOCAL_REHEARSAL_ONLY__',actor,'open','not_required',stamp);
 changed:=public.system_admin_repair_task(actor,fixture,'open',stamp,'in_progress','local regression test');
 IF changed IS DISTINCT FROM true OR NOT EXISTS(SELECT 1 FROM public.tasks WHERE id=fixture AND status='in_progress')
 OR (SELECT count(*) FROM public.admin_audit_events WHERE target_id=fixture::text AND action='task_status_repair' AND actor_user_id=actor AND before_state->>'status'='open' AND after_state->>'status'='in_progress')<>1
 THEN RAISE EXCEPTION 'Admin repair mutation/audit not confirmed'; END IF;
 rejected:=false;
 BEGIN
 PERFORM public.system_admin_repair_task(actor,fixture,'open',stamp,'in_progress','local regression test');
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='Stale task state' THEN rejected:=true; ELSE RAISE; END IF;
 END;
 IF NOT rejected THEN RAISE EXCEPTION 'Stale task repair was accepted'; END IF;
 rejected:=false;
 BEGIN
 PERFORM public.system_admin_repair_task(actor,fixture,'in_progress',now(),'done','local regression test');
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='Invalid repair' THEN rejected:=true; ELSE RAISE; END IF;
 END;
 IF NOT rejected THEN RAISE EXCEPTION 'Professional completion bypass accepted'; END IF;
 UPDATE public.tasks SET status='submitted',review_status='pending',updated_at=now() WHERE id=fixture;
 rejected:=false;
 BEGIN
 PERFORM public.system_admin_repair_task(actor,fixture,'submitted',now(),'in_progress','local regression test');
 EXCEPTION WHEN raise_exception THEN IF SQLERRM='Invalid repair' THEN rejected:=true; ELSE RAISE; END IF;
 END;
 IF NOT rejected THEN RAISE EXCEPTION 'Submitted task repair was accepted'; END IF;
END;
$admin_test$;
