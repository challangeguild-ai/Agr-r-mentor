// Trust boundary and product identity handling for official ÚKSÚP workbook imports.
type Row=Record<string,string>;
const fields=["name","authorization_number","function_type","ingredient","authorization_holder"];
export function carryUksupIdentity(row:Row,carry:Row):boolean{
 if(!Object.values(row).some(v=>v.trim())){for(const key of fields)delete carry[key];return false}
 // A new name OR explicit changed permit is a new identity, even if names match.
 const newIdentity=(!!row.name&&row.name!==carry.name)||
  (!!row.authorization_number&&row.authorization_number!==carry.authorization_number);
 if(newIdentity){
  const name=row.name||carry.name;
  for(const key of fields)delete carry[key];
  if(name)carry.name=name;
 }
 for(const key of fields){if(row[key])carry[key]=row[key];else if(carry[key])row[key]=carry[key]}
 return !!row.name&&!!row.crop&&!!row.authorization_number;
}
const hosts=new Set(["uksup.sk","www.uksup.sk","beta.uksup.sk"]);
export function officialUksupUrl(input:string,base?:string):string{
 const url=new URL(input,base);
 if(url.protocol!=="https:"||!hosts.has(url.hostname)||url.username||url.password||url.port)
  throw new Error("Nem engedélyezett ÚKSÚP forrás URL.");
 return url.href;
}
export async function fetchOfficialUksup(input:string,init:RequestInit,request:typeof fetch=fetch):Promise<Response>{
 let url=officialUksupUrl(input);
 for(let i=0;i<4;i++){
  const res=await request(url,{...init,redirect:"manual"});
  if(![301,302,303,307,308].includes(res.status))return res;
  const next=res.headers.get("location");if(!next)throw new Error("Hiányzó ÚKSÚP átirányítás.");
  await res.body?.cancel();
  url=officialUksupUrl(next,url);
 }
 throw new Error("Túl sok ÚKSÚP átirányítás.");
}
export function assertUksupProgress(state:{done?:boolean;status?:string;total_rows?:number;processed_rows?:number}):void{
 const total=state.total_rows,processed=state.processed_rows;
 if(typeof total!=="number"||typeof processed!=="number"||!Number.isSafeInteger(total)||!Number.isSafeInteger(processed)||total<=0||processed<0||processed>total)
  throw new Error("Érvénytelen ÚKSÚP szinkron számláló.");
 if(state.done&&(state.status!=="completed"||processed!==total))
  throw new Error("Hiányos ÚKSÚP szinkron: nem tekinthető befejezettnek.");
}
