// Strict input boundary for the public withdrawn/expired snapshot (not a use catalogue).
export const NEBIH_SOURCE="https://portal.nebih.gov.hu/visszavont-es-lejart-ervenyessegu-novenyvedo-szerek";
const columns=["name","country_code","regulatory_status","withdrawal_effective_at","grace_period_until","status_note","source_url","source_snapshot_at","source_grace_text","source_permit_type"] as const;
type Row=Record<typeof columns[number],string>;
const statuses=new Set(["unknown","not_applicable","withdrawn_grace"]);
const badName=/maxhidefiltersindex|showexpansion|colheaders|function\s*\(|<script|javascript:|var\s/i;
function fail(message:string):never {throw new Error("Nébih snapshot: "+message)}
function csv(text:string):string[][]{
 const out:string[][]=[];let row:string[]=[],value="",quoted=false,closed=false;
 const cell=()=>{row.push(value);value="";closed=false};
 const line=()=>{cell();if(row.some(v=>v.trim()))out.push(row);row=[]};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){value+='"';i++}else{quoted=false;closed=true}}else value+=c;continue}
  if(c===','){cell();continue}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;line();continue}
  if(closed)fail("hibás CSV idézőjel");
  if(c==='"'){if(value.length)fail("hibás CSV mező");quoted=true;continue}
  value+=c;
 }
 if(quoted)fail("lezáratlan idézőjel");
 if(value.length||row.length||closed)line();
 return out;
}
function date(value:string):boolean{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+"T00:00:00Z");
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
export function prepareNebihSnapshot(text:string){
 if(text.length>2_000_000)fail("túl nagy forrás");
 const [header,...raw]=csv(text.replace(/^\uFEFF/,""));
 if(!header||header.length!==columns.length||columns.some((c,i)=>header[i].trim()!==c))fail("ismeretlen CSV fejléc");
 if(raw.length<50||raw.length>5000)fail("gyanús rekordszám: "+raw.length);
 const groups=new Map<string,Row[]>();let stamp="";
 for(const [i,values] of raw.entries()){
  if(values.length!==columns.length)fail("hibás mezőszám: "+(i+2));
  const r=Object.fromEntries(columns.map((c,j)=>[c,values[j].trim()])) as Row;
  if(!r.name||r.name.length>250||badName.test(r.name)||r.country_code!=="HU"||!statuses.has(r.regulatory_status)||r.source_url!==NEBIH_SOURCE)fail("érvénytelen forrássor: "+(i+2));
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|\+00:00)$/.test(r.source_snapshot_at)||!date(r.source_snapshot_at.slice(0,10))||!Number.isFinite(Date.parse(r.source_snapshot_at)))fail("érvénytelen snapshot időpont");
  if(stamp&&stamp!==r.source_snapshot_at)fail("kevert snapshot időpontok");stamp=r.source_snapshot_at;
  for(const d of [r.withdrawal_effective_at,r.grace_period_until])if(d&&!date(d))fail("hibás dátum: "+(i+2));
  if(r.regulatory_status==="withdrawn_grace"&&!r.grace_period_until)fail("hiányzó türelmi idő");
  const key=r.name.toLowerCase();const group=groups.get(key)??[];group.push(r);groups.set(key,group);
 }
 let ambiguousNames=0;
 const rows=[...groups.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,group])=>{
  // The DB key is product NAME, not permit ID. Never select one of several
  // permit rows as authoritative. Keep the source details and fail closed.
  if(group.length===1)return group[0];
  ambiguousNames++;
  const sorted=[...group].sort((a,b)=>{const x=JSON.stringify(a),y=JSON.stringify(b);return x<y?-1:x>y?1:0});
  return {...sorted[0],regulatory_status:"unknown",withdrawal_effective_at:"",grace_period_until:"",
   source_grace_text:"",source_permit_type:"",
   status_note:"Azonos névhez több engedélyrekord tartozik; engedélyokirati azonosítás szükséges. "+sorted.map(r=>r.status_note+" [forrásstátusz: "+r.regulatory_status+"; lejárat: "+r.withdrawal_effective_at+"; türelmi idő: "+r.grace_period_until+"]").join(" | ")};
 });
 return {rows,sourceRows:raw.length,ambiguousNames,snapshotAt:stamp};
}
