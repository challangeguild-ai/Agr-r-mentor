import {NextRequest,NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {readPortalPages,requirePortalReads} from "@/lib/farmerReadModel";
import {operationCsv} from "@/lib/operationCsv";
import {operationLabel} from "@/lib/operations";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const types=new Set(["all","spraying","plant_protection","fertilizing","sowing","soil_work","harvest","irrigation","mowing","other"]);
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
export async function GET(req:NextRequest){
 try{
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:"Bejelentkezés szükséges."},{status:401,headers});
 const profile=await supabase.from("profiles").select("role,system_role").eq("id",user.id).maybeSingle();
 requirePortalReads(profile);
 if(!profile.data||profile.data.role==="advisor"||profile.data.system_role==="admin")
 return NextResponse.json({error:"Nincs gazdálkodói hozzáférés."},{status:403,headers});
 const type=req.nextUrl.searchParams.get("type")||"all",field=req.nextUrl.searchParams.get("field")||"";
 if(!types.has(type))return NextResponse.json({error:"Érvénytelen művelettípus."},{status:400,headers});
 const [owned,members]=await Promise.all([
 readPortalPages((from,to)=>supabase.from("farms").select("id,name").eq("owner_id",user.id).order("id").range(from,to)),
 readPortalPages((from,to)=>supabase.from("farm_members").select("farm_id").eq("user_id",user.id).eq("active",true).in("member_role",["manager","agronomist"]).order("farm_id").range(from,to))
 ]);
 const ownedIds=new Set(owned.map(f=>f.id)),managedIds=[...new Set(members.map(m=>m.farm_id))].filter(id=>!ownedIds.has(id));
 const managed=managedIds.length?await readPortalPages((from,to)=>supabase.from("farms").select("id,name").in("id",managedIds).order("id").range(from,to)):[];
 const farms=[...owned,...managed],farmIds=farms.map(f=>f.id);
 const fields=farmIds.length?await readPortalPages((from,to)=>supabase.from("fields").select("id,name,farm_id").in("farm_id",farmIds).order("id").range(from,to)):[];
 if(field&&!fields.some(f=>f.id===field))return NextResponse.json({error:"A földtábla nem elérhető."},{status:403,headers});
 const ids=field?[field]:fields.map(f=>f.id);
 const rows=ids.length?await readPortalPages((from,to)=>{
 let q=supabase.from("field_operations").select("id,farm_id,field_id,operation_date,operation_type,country_code,subtype,product_name,authorization_number,crop,target,active_ingredient,dose,dose_unit,dose_mode,official_dose_max,quantity,quantity_unit,treated_area,machine_name,operator_name,weather,notes,catalog_mode,created_by,regulatory_category,approval_required,approval_status,approver_name,approved_at").in("field_id",ids);
 if(type!=="all")q=q.eq("operation_type",type);
 return q.order("operation_date",{ascending:false}).order("id").range(from,to);
 }):[];
 const farmMap=new Map(farms.map(f=>[f.id,f.name])),fieldMap=new Map(fields.map(f=>[f.id,f.name]));
 const data=operationCsv(rows.map(r=>[r.operation_date,farmMap.get(r.farm_id),fieldMap.get(r.field_id),r.country_code,operationLabel(r.operation_type),r.subtype,r.product_name,r.authorization_number,r.crop,r.target,r.active_ingredient,r.dose,r.dose_unit,r.quantity,r.quantity_unit,r.treated_area,r.machine_name,r.operator_name,r.weather,r.notes,r.catalog_mode]));
 return new Response(data,{headers:{...headers,"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="agrar-mentor-muveleti-naplo.csv"'}});
 }catch{return NextResponse.json({error:"A teljes export nem készült el. Próbáld újra."},{status:503,headers})}
}
