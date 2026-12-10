// Read-model integrity for farmer pages. Never confuse a failed read with empty data.
export function requirePortalReads(...results:readonly {error?:{message:string}|null;data?:unknown;count?:number|null}[]):void{
 for(const result of results)if(result.error)throw new Error("A gazdálkodói adatok nem tölthetők be. Próbáld újra később.");
}
export function isOpenPortalTask(status:string|null|undefined):boolean{
 return status!=="done"&&status!=="cancelled";
}
export function awaitsTaskReview(task:{status?:string|null;review_status?:string|null}):boolean{
 return isOpenPortalTask(task.status)&&(task.status==="submitted"||task.review_status==="pending");
}
export function isActionablePortalTask(task:{status?:string|null;review_status?:string|null}):boolean{
 return isOpenPortalTask(task.status)&&!awaitsTaskReview(task);
}
export function portalDueDays(value:string|null|undefined,now:Date=new Date()):number|null{
 if(!value)return null;
 const dateOnly=/^\d{4}-\d{2}-\d{2}$/.test(value);
 const due=new Date(dateOnly?value+"T12:00:00Z":value);
 if(!Number.isFinite(due.getTime())||(dateOnly&&due.toISOString().slice(0,10)!==value))return null;
 const key=(d:Date)=>{
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Budapest",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(d);
  return ["year","month","day"].map(type=>parts.find(p=>p.type===type)?.value).join("-");
 };
 return Math.round((Date.parse(key(due)+"T12:00:00Z")-Date.parse(key(now)+"T12:00:00Z"))/86400000);
}
export async function readPortalPages<T>(fetchPage:(from:number,to:number)=>PromiseLike<{data:T[]|null;error:{message:string}|null}>,pageSize=500):Promise<T[]>{
 if(!Number.isInteger(pageSize)||pageSize<1||pageSize>1000)throw new Error("Invalid page size");
 const all:T[]=[];
 for(let from=0;;from+=pageSize){
  const result=await fetchPage(from,from+pageSize-1);
  requirePortalReads(result);
  const rows=result.data??[];
  all.push(...rows);
  if(rows.length<pageSize)return all;
 }
}
export function portalPage(value:unknown):number{
 if(typeof value!=="string"||!/^[1-9]\d{0,5}$/.test(value))return 1;
 return Number(value);
}
