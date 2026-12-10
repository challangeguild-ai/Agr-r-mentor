import test from "node:test";
import assert from "node:assert/strict";
import {latestAdvisorInspections,advisorDueCheck,advisorTaskView} from "../lib/advisorReadModel.ts";
test("a resolved later inspection supersedes an old critical due check",()=>{
 const rows=[{field_id:"a",inspected_at:"2026-11-01",condition:"critical",next_check_at:"2026-11-05",issue_status:"open"},{field_id:"a",inspected_at:"2026-11-08",condition:"good",issue_status:"resolved"},{field_id:"b",inspected_at:"2026-11-01",next_check_at:"2026-11-07",issue_status:"monitoring"}];
 const latest=latestAdvisorInspections(rows);
 assert.equal(latest.size,2);assert.equal(latest.get("a").condition,"good");
 assert.deepEqual([...latest.values()].filter(x=>advisorDueCheck(x,"2026-12-10")).map(x=>x.field_id),["b"]);
});
test("advisor queues distinguish approval, active, cancelled, and overdue states",()=>{
 const now=new Date("2026-12-10T23:30:00Z");
 assert.equal(advisorTaskView({status:"cancelled",due_date:"2026-12-01"},"overdue",now),false);
 assert.equal(advisorTaskView({status:"submitted",due_date:"2026-12-01"},"overdue",now),false);
 assert.equal(advisorTaskView({status:"in_progress",review_status:"pending"},"submitted",now),true);
 assert.equal(advisorTaskView({status:"open",due_date:"2026-12-10"},"overdue",now),true);
 assert.equal(advisorTaskView({status:"open",due_date:"2026-12-11"},"upcoming",now),true);
});
