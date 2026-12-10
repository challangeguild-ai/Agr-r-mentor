// Forward-only migration rehearsal on a CURRENT, locally restored database.
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
export const containerName="supabase_db_AgrarMentor-friss-proba";
const huPath="scripts/sql/manual_hu_spraying_forward-draft.sql";
const proofPath="supabase/migrations/20261119110000_verified_task_proof_rpc_guard.sql";
const gatePath="scripts/check-android-production-gates.sql";
const behaviorPath="scripts/rehearse-hu-trigger-behavior.sql";
const adminPath="scripts/sql/system-admin-task-repair-draft.sql";
const adminBehaviorPath="scripts/rehearse-admin-repair-behavior.sql";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

export function buildRehearsal(readFile=read){
 const hu=readFile(huPath), proof=readFile(proofPath), gates=readFile(gatePath), behavior=readFile(behaviorPath), admin=readFile(adminPath), adminBehavior=readFile(adminBehaviorPath);
 const start=proof.indexOf("create or replace function public.verified_task_proof_policy_version()");
 if(start<0)throw Error("Missing GPS capability marker");
 const marker=proof.slice(start).trim();
 if(!marker.includes("select 1;")||!marker.includes("grant execute on function public.verified_task_proof_policy_version() to authenticated;")
 ||!hu.includes("permit_check_attested boolean not null default false")
 ||!hu.includes("public.hu_manual_spraying_policy_version()"))throw Error("Unexpected patch source");
 const gateBody=gates.match(/^BEGIN READ ONLY;\s*([\s\S]*?)\s*ROLLBACK;\s*$/m)?.[1];
 if(!gateBody||!gateBody.includes("GPS szerverfüggvény")||!gateBody.endsWith("ORDER BY ready,gate;"))throw Error("Unexpected gate source");
 const gateQuery=gateBody.slice(0,-1);
 for(const sql of [hu,marker,gateQuery,behavior,admin,adminBehavior]){
  if(/^\s*(BEGIN(?:\s+TRANSACTION)?|COMMIT|ROLLBACK|END TRANSACTION)\s*;/im.test(sql)||/^\s*\\/m.test(sql))
   throw Error("Unexpected transaction or psql command in source");
 }
 return [
 "\\set ON_ERROR_STOP on","BEGIN;","SET LOCAL lock_timeout='5s';","SET LOCAL statement_timeout='60s';",
 `DO $pre$
BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations WHERE
  (name,md5(statements[1])) IN (
   ('20261119080000_general_task_attestation_review','7f60b7f4018323530e8945c799ada086'),
   ('20261119093000_authorized_advisor_notifications','be28338395ca2df5c7c1d86e78f09d8f'),
   ('20261119110000_verified_task_proof_rpc_guard','da4aebf859b3e1c16a963d656d5cfbe2'),
   ('20261119123000_field_boundary_proposals','c2b4755d681fd94b113dbf0be1508d1f'),
   ('20261119211340_notification_email_send_quota','f8678a27cd0c1fd0448689c464cb91e1')
  ))<>5 OR (SELECT count(*) FROM supabase_migrations.schema_migrations WHERE name IN ('20261119080000_general_task_attestation_review','20261119093000_authorized_advisor_notifications','20261119110000_verified_task_proof_rpc_guard','20261119123000_field_boundary_proposals','20261119211340_notification_email_send_quota'))<>5 OR (SELECT count(DISTINCT name) FROM supabase_migrations.schema_migrations WHERE name IN ('20261119080000_general_task_attestation_review','20261119093000_authorized_advisor_notifications','20261119110000_verified_task_proof_rpc_guard','20261119123000_field_boundary_proposals','20261119211340_notification_email_send_quota'))<>5 THEN RAISE EXCEPTION 'Unexpected migration history'; END IF;
 IF EXISTS(SELECT 1 FROM supabase_migrations.schema_migrations WHERE name='20261120110000_manual_hu_spraying_log_guard')
 OR to_regprocedure('public.verified_task_proof_policy_version()') IS NOT NULL
 OR to_regprocedure('public.hu_manual_spraying_policy_version()') IS NOT NULL
 OR to_regprocedure('public.system_admin_task_repair_version()') IS NOT NULL
 OR to_regprocedure('public.system_admin_repair_task(uuid,uuid,text,timestamptz,text,text)') IS NOT NULL
 OR EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='field_operations' AND column_name='permit_check_attested')
 THEN RAISE EXCEPTION 'Already changed or incompatible restore'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('public.submit_verified_task_execution(uuid,text,date,numeric,text,numeric,numeric,text,text,text,numeric,numeric)')
 AND md5(btrim(p.prosrc,E' \\n\\r\\t'))='9f69f64e14f662982d76c8429933c6d8'
 AND p.prosecdef AND p.proconfig=ARRAY['search_path=""']::text[]
 AND has_function_privilege('authenticated',p.oid,'EXECUTE')
 AND NOT has_function_privilege('anon',p.oid,'EXECUTE'))
 THEN RAISE EXCEPTION 'GPS body differs; do not activate marker'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('public.guard_hu_plant_protection_regulatory_status()')
 AND md5(btrim(p.prosrc,E' \\n\\r\\t'))='a137c57839b89380dc66558c9152e11e')
 THEN RAISE EXCEPTION 'Unexpected HU guard'; END IF;
END;
$pre$;`,
 "CREATE TEMP TABLE rehearsal_operations ON COMMIT DROP AS SELECT id,to_jsonb(o) AS old_row FROM public.field_operations o;",
 marker,hu,admin,
 "CREATE TEMP TABLE rehearsal_gates ON COMMIT DROP AS "+gateQuery+";",
 "TABLE rehearsal_gates;",
 `DO $post$
BEGIN
 IF (SELECT count(*) FROM rehearsal_gates)<>7 OR EXISTS(SELECT 1 FROM rehearsal_gates WHERE ready IS DISTINCT FROM true)
 THEN RAISE EXCEPTION 'Database release gates failed'; END IF;
 IF EXISTS(SELECT 1 FROM rehearsal_operations a FULL JOIN public.field_operations b USING(id)
 WHERE a.id IS NULL OR b.id IS NULL OR a.old_row IS DISTINCT FROM (to_jsonb(b)-'permit_check_attested')
 OR b.permit_check_attested IS DISTINCT FROM false)
 THEN RAISE EXCEPTION 'Legacy operations changed or retroactively attested'; END IF;
 IF has_function_privilege('anon','public.guard_hu_plant_protection_regulatory_status()','EXECUTE')
 OR has_function_privilege('authenticated','public.guard_hu_plant_protection_regulatory_status()','EXECUTE')
 THEN RAISE EXCEPTION 'Direct trigger execution exposed'; END IF;
END;
$post$;`,
 behavior,adminBehavior,
 "ROLLBACK;","\\echo LOCAL_FORWARD_REHEARSAL_PASS_ROLLBACK"
 ].join("\n")+"\n";
}
export function isLocalDockerEndpoint(endpoint){
 if(typeof endpoint!=="string")return false;
 // Only local named pipes and Unix-domain sockets; no TCP, SSH or remote contexts.
 return /^npipe:\/\/\/[./]+\/pipe\/[^/\\]+$/i.test(endpoint)
  || /^unix:\/\/\/[^\r\n]+\.sock$/.test(endpoint);
}
function requireLocalDocker(){
 // The active context and DOCKER_HOST must both be local when provided.
 if(process.env.DOCKER_HOST&&!isLocalDockerEndpoint(process.env.DOCKER_HOST))
  throw Error("Remote DOCKER_HOST is forbidden for the rehearsal");
 const current=spawnSync("docker",["context","show"],{encoding:"utf8"});
 const name=current.stdout?.trim();
 if(current.status!==0||!name||/[\r\n]/.test(name))throw Error("Docker context cannot be verified");
 const inspect=spawnSync("docker",["context","inspect",name,"--format","{{.Endpoints.docker.Host}}"],{encoding:"utf8"});
 if(inspect.status!==0||!isLocalDockerEndpoint(inspect.stdout?.trim()))
  throw Error("Only a local Docker socket is allowed for the rehearsal");
}
export function runLocal(){
 requireLocalDocker();
 const check=spawnSync("docker",["inspect","--format","{{.Name}}|{{.State.Running}}",containerName],{encoding:"utf8"});
 if(check.status!==0||check.stdout?.trim()!=="/"+containerName+"|true")
 throw Error("Required restored local Docker container is not running: "+containerName);
 const run=spawnSync("docker",["exec","-i",containerName,"psql","-X","-h","/var/run/postgresql","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],{input:buildRehearsal(),encoding:"utf8",maxBuffer:2*1024*1024});
 if(run.stdout)process.stdout.write(run.stdout);
 if(run.stderr)process.stderr.write(run.stderr);
 if(run.status!==0||!run.stdout?.includes("LOCAL_FORWARD_REHEARSAL_PASS_ROLLBACK"))
 throw Error("Local rehearsal failed; production was not targeted");
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{if(process.argv.length!==2)throw Error("No remote target or arguments accepted");runLocal();}
 catch(error){console.error(error.message);process.exitCode=1;}
}
