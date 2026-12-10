import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildRehearsal,containerName} from "../scripts/rehearse-current-db.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("current restore rehearses the missing guards and admin repair and rolls back",()=>{
 const sql=buildRehearsal(read);
 assert.match(sql,/^BEGIN;$/m);
 assert.match(sql,/^ROLLBACK;$/m);
 assert.doesNotMatch(sql,/^COMMIT;$/m);
 assert.doesNotMatch(sql,/create or replace function public.submit_verified_task_execution\(/i);
 assert.match(sql,/9f69f64e14f662982d76c8429933c6d8/);
 assert.match(sql,/a137c57839b89380dc66558c9152e11e/);
 assert.match(sql,/Legacy operations changed or retroactively attested/);
 assert.match(sql,/Database release gates failed/);
 assert.equal(containerName,"supabase_db_AgrarMentor-friss-proba");
});
test("reject transaction control and missing capability markers",()=>{
 assert.throws(()=>buildRehearsal(path=>path.includes("manual_hu_spraying")?read(path)+"\nCOMMIT;\n":read(path)),/Unexpected transaction/);
 assert.throws(()=>buildRehearsal(path=>path.includes("verified_task_proof_rpc_guard")?read(path).replace("create or replace function public.verified_task_proof_policy_version()","missing"):read(path)),/Missing GPS/);
});

test("HU trigger behavioral rehearsal uses temporary fixtures and tests metadata spoofing",()=>{
 const sql=buildRehearsal(read);
 assert.match(sql,/CREATE TEMP TABLE rehearsal_hu_operations/);
 assert.match(sql,/guard_hu_manual_snapshot_integrity/);
 assert.match(sql,/Manual metadata spoofing was not neutralized/);
 assert.match(sql,/Attestation removal not rejected/);
 assert.match(sql,/Legacy attestation fabricated/);
 assert.ok(sql.indexOf("$behavior$;")<sql.lastIndexOf("ROLLBACK;"));
});

test("integrated rehearsal uses valid schema enums and tests admin audit before rollback",()=>{
 const sql=buildRehearsal(read);
 assert.match(sql,/INCLUDING DEFAULTS INCLUDING CONSTRAINTS/);
 assert.match(sql,/'HU',true,1::numeric,'custom'/);
 assert.match(sql,/v_before.review_status is distinct from 'not_required'/);
 assert.match(sql,/Admin repair mutation\/audit not confirmed/);
 assert.match(sql,/Professional completion bypass accepted/);
 assert.ok(sql.indexOf("$admin_test$;")<sql.lastIndexOf("ROLLBACK;"));
 assert.match(sql,/count\(DISTINCT name\)/);
});
