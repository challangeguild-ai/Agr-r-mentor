import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {canAdminRepairTask,financeGrantEffective} from "../lib/systemAdminSafety.ts";
test("support cannot overwrite professional completion or pending review",()=>{
 assert.equal(canAdminRepairTask({status:"open",review_status:"not_required"}),true);
 for(const t of [{status:"done"},{status:"submitted"},{status:"cancelled"},{status:"open",review_status:"pending"},{status:"open",review_status:"none"},{status:"open",review_status:"not_required",reviewed_by:"x"},{status:"in_progress",linked_operation_id:"x"},{status:"open",completed_at:"x"}])assert.equal(canAdminRepairTask(t),false);
});
test("financial access becomes invalid with owner or role changes",()=>{
 const g={owner_id:"a",revoked_at:null},p={role:"advisor",system_role:"user"};
 assert.equal(financeGrantEffective(g,"a",p),true);
 assert.equal(financeGrantEffective(g,"b",p),false);
 assert.equal(financeGrantEffective(g,"a",{...p,system_role:"admin"}),false);
 assert.equal(financeGrantEffective({...g,revoked_at:"x"},"a",p),false);
});
test("repair is RPC-only and draft SQL keeps mutation and audit in same transaction",()=>{
 const source=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const action=source("app/system-admin/actions.ts");
 assert.match(action,/admin\.rpc\("system_admin_repair_task"/);
 assert.doesNotMatch(action,/admin\.from\("tasks"\)\.update/);
 const sql=source("scripts/sql/system-admin-task-repair-draft.sql");
 assert.match(sql,/for update/);
 assert.match(sql,/v_before\.updated_at is distinct from p_expected_updated_at/);
 assert.match(sql,/insert into public\.admin_audit_events/);
 assert.match(sql,/revoke all on function public\.system_admin_repair_task.*from public,anon,authenticated/);
 const gate=source("lib/supabase/systemAdminData.ts");
 assert.match(gate,/aal\?\.currentLevel!=="aal2"/);
});
