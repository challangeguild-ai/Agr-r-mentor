import test from "node:test";
import assert from "node:assert/strict";
import {requirePortalReads,isOpenPortalTask,isActionablePortalTask,awaitsTaskReview,portalDueDays,readPortalPages,portalPage} from "../lib/farmerReadModel.ts";
test("cancelled and submitted tasks cannot be shown as overdue actionable work",()=>{
 assert.equal(isOpenPortalTask("cancelled"),false);
 assert.equal(isOpenPortalTask("done"),false);
 assert.equal(isActionablePortalTask({status:"submitted",review_status:"pending"}),false);
 assert.equal(awaitsTaskReview({status:"done",review_status:"pending"}),false);
 assert.equal(isActionablePortalTask({status:"in_progress",review_status:"rejected"}),true);
});
test("due dates follow Budapest calendar and reject impossible dates",()=>{
 const now=new Date("2026-12-10T23:30:00Z");
 assert.equal(portalDueDays("2026-12-10",now),-1);
 assert.equal(portalDueDays("2026-12-11",now),0);
 assert.equal(portalDueDays("2026-02-30",now),null);
 assert.equal(portalDueDays(null,now),null);
});
test("failed data reads cannot silently show empty lists",()=>{
 assert.doesNotThrow(()=>requirePortalReads({error:null},{}));
 assert.throws(()=>requirePortalReads({error:{message:"internal database error"}}),/nem tölthetők be/);
});
test("paging preserves all records and stops on a failed page",async()=>{
 const expected=Array.from({length:1201},(_,i)=>i);
 assert.deepEqual(await readPortalPages(async(from,to)=>({data:expected.slice(from,to+1),error:null})),expected);
 await assert.rejects(readPortalPages(async(from)=>from===0?{data:expected.slice(0,500),error:null}:{data:null,error:{message:"network"}}),/nem tölthetők be/);
 assert.equal(portalPage("2"),2);assert.equal(portalPage("0"),1);assert.equal(portalPage("1e4"),1);assert.equal(portalPage(["2"]),1);
});
