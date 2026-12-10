type Inspection={field_id?:string|null;inspected_at?:string|null;issue_status?:string|null;next_check_at?:string|null};
export function latestAdvisorInspections<T extends Inspection>(rows:readonly T[]):Map<string,T>{
 const latest=new Map<string,T>();
 for(const row of rows){if(!row.field_id)continue;const old=latest.get(row.field_id);
 if(!old||String(row.inspected_at||"")>String(old.inspected_at||""))latest.set(row.field_id,row)}
 return latest;
}
export function advisorDueCheck(row:Inspection,today:string):boolean{
 return row.issue_status!=="resolved"&&!!row.next_check_at&&row.next_check_at.slice(0,10)<=today;
}
export function advisorTaskView(task:{status?:string|null;review_status?:string|null;due_date?:string|null},view:string,now=new Date()):boolean{
 const open=task.status!=="done"&&task.status!=="cancelled",pending=open&&(task.status==="submitted"||task.review_status==="pending");
 if(view==="all")return true;
 if(view==="done")return task.status==="done";
 if(view==="submitted")return pending;
 if(!open||pending)return false;
 const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Budapest",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
 const today=["year","month","day"].map(type=>parts.find(p=>p.type===type)?.value).join("-");
 const diff=(Date.parse((task.due_date||"").slice(0,10)+"T12:00:00Z")-Date.parse(today+"T12:00:00Z"))/86400000;
 if(view==="overdue")return diff<0;
 if(view==="upcoming")return diff>=0&&diff<=7;
 return true;
}
