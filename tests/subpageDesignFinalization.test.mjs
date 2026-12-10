import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("shared profile root inherits the correct role palette",()=>{
 const profile=read("app/profile/page.tsx");
 assert.match(profile,/agrar-role-ui agrar-role-system-admin/);
 assert.match(profile,/agrar-role-ui agrar-role-advisor/);
 assert.match(profile,/farmer-app \$\{roleClass\}/);
});
test("shared maps and forms adopt role tokens without changing safety controls",()=>{
 const css=read("app/role-design-system.css"),map=read("components/FieldMapEditor.tsx");
 assert.match(map,/ref=\{mapRef\} className="portal-map-canvas"/);
 assert.match(map,/className="portal-map-form"/);
 assert.equal((map.match(/className="portal-map-tools"/g)||[]).length,2);
 assert.match(map,/onSubmit=\{proposalMode\?handleProposalSubmit:undefined\}/);
 assert.match(css,/\.portal-map-canvas\{[\s\S]*?isolation:isolate/);
 assert.match(css,/input\[type="checkbox"\],input\[type="radio"\]/);
 assert.match(css,/min-height:20px!important/);
});
test("wizard identifies current step and keeps regulatory attestation and submission controls",()=>{
 const op=read("components/OperationForm.tsx"),plan=read("components/OperationTaskPlanForm.tsx");
 assert.equal((op.match(/aria-current=\{step===\d\?"step":undefined\}/g)||[]).length,4);
 assert.match(op,/manual_permit_checked/);
 assert.match(op,/action=\{submit\}/);
 assert.match(plan,/portal-form-section-heading/);
 assert.match(plan,/action=\{submit\}/);
 assert.match(plan,/requested_approver_id/);
 assert.match(read("app/fields/fields.module.css"),/\.fieldCard\.fieldCritical\{border:2px solid #d84b50\}/);
});
test("major local subpages inherit shared scale tokens",()=>{
 for(const path of ["app/fields/fields.module.css","app/operations/operations.module.css","app/tasks/tasks.module.css","app/messages/messages.module.css","app/documents/documents.module.css","app/profile/profile.module.css","app/profit/profit.module.css","app/notifications/notifications.module.css","components/DocumentLibrary.module.css","app/admin/clients/[id]/client-workspace.module.css","app/system-admin/users/users.module.css","app/system-admin/backup/backup.module.css"]){
  const source=read(path);
  assert.match(source,/Final subpage component scale/);
  assert.match(source,/--agrar-ui-/);
 }
});
