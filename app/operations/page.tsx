import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {Sidebar} from "@/components/Sidebar";
import {FarmerTopbar} from "@/components/FarmerTopbar";
import {BlockHelpButton} from "@/components/GuidedTour";
import {OperationForm} from "@/components/OperationForm";
import {OperationDeleteButton} from "@/components/OperationDeleteButton";
import {OperationExportButton} from "@/components/OperationExportButton";
import {operationLabel} from "@/lib/operations";
import {requirePortalReads,portalPage} from "@/lib/farmerReadModel";
import styles from "./operations.module.css";

type SP=Promise<{type?:string;field?:string;page?:string}>;
const PAGE_SIZE=100;
const operationTypes=["all","spraying","plant_protection","fertilizing","sowing","soil_work","harvest","irrigation","mowing","other"];
function dateHu(v:string){return new Date(`${v}T12:00:00`).toLocaleDateString("hu-HU")}
function opIcon(type:string){if(type==="spraying"||type==="plant_protection")return"✦";if(type==="fertilizing")return"◈";if(type==="sowing")return"✣";if(type==="harvest")return"▥";if(type==="irrigation")return"≈";return"●"}

export default async function OperationsPage({searchParams}:{searchParams:SP}){
 const{type:requestedType="all",field:requestedField="",page:requestedPage}=await searchParams;
 const type=operationTypes.includes(requestedType)?requestedType:"all",field=typeof requestedField==="string"?requestedField:"";
 const page=portalPage(requestedPage);
 const supabase=await createClient();
 const{data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
 const{data:profile,error:profileError}=await supabase.from("profiles").select("role,system_role,full_name").eq("id",user.id).maybeSingle();
 requirePortalReads({error:profileError});
 if(profile?.system_role==="admin")redirect("/system-admin");
 if(profile?.role==="advisor")redirect(field?`/admin/operations?field=${encodeURIComponent(field)}`:"/admin/operations");

 // Managers and agronomists may record operations on assigned farms, not just owned ones.
 // Match the server-side createFieldOperation authorization and /dispatch behavior.
 const[{data:owned,error:ownedError},{data:managedMemberships,error:membershipError}]=await Promise.all([
  supabase.from("farms").select("id,name,country_code,owner_id").eq("owner_id",user.id).order("name"),
  supabase.from("farm_members").select("farm_id,member_role").eq("user_id",user.id).eq("active",true).in("member_role",["manager","agronomist"])
 ]);
 if(ownedError)throw new Error(ownedError.message);
 if(membershipError)throw new Error(membershipError.message);
 const ownedIds=new Set((owned??[]).map(f=>f.id));
 const managedIds=[...new Set((managedMemberships??[]).map(m=>m.farm_id))].filter(id=>!ownedIds.has(id));
 const{data:managedFarms,error:managedError}=managedIds.length
  ?await supabase.from("farms").select("id,name,country_code,owner_id").in("id",managedIds).order("name")
  :{data:[],error:null};
 if(managedError)throw new Error(managedError.message);
 const farms=[...(owned??[]),...(managedFarms??[])];
 const farmIds=farms.map(f=>f.id);
 const[fieldRead,machineRead]=farmIds.length?await Promise.all([
  supabase.from("fields").select("id,name,farm_id,area_ha").in("farm_id",farmIds).order("name"),
  supabase.from("machines").select("id,farm_id,name,machine_type,manufacturer,model").in("farm_id",farmIds).eq("active",true).order("name")
 ]):[{data:[],error:null},{data:[],error:null}];
 requirePortalReads(fieldRead,machineRead);
 const fields=fieldRead.data,machines=machineRead.data;

 const fieldIds=(fields??[]).map(f=>f.id),safeField=fieldIds.includes(field)?field:"";
 const base=()=>supabase.from("field_operations").select("id,farm_id,field_id,operation_date,operation_type,country_code,subtype,product_name,authorization_number,crop,target,active_ingredient,dose,dose_unit,dose_mode,official_dose_max,quantity,quantity_unit,treated_area,machine_name,operator_name,weather,notes,catalog_mode,created_by,regulatory_category,approval_required,approval_status,approver_name,approved_at",{count:"exact"}).in("field_id",safeField?[safeField]:fieldIds);
 const load=(p:number)=>{
  let query=base();if(type!=="all")query=query.eq("operation_type",type);
  return query.order("operation_date",{ascending:false}).order("id").range((p-1)*PAGE_SIZE,p*PAGE_SIZE-1);
 };
 const initial=fieldIds.length?await load(page):{data:[],error:null,count:0};
 requirePortalReads(initial);
 const count=initial.count??0,totalPages=Math.max(1,Math.ceil(count/PAGE_SIZE)),currentPage=Math.min(page,totalPages);
 const result=currentPage===page?initial:await load(currentPage);
 requirePortalReads(result);
 const visible=result.data??[];
 const fieldMap=new Map((fields??[]).map(f=>[f.id,f])),farmMap=new Map((farms??[]).map(f=>[f.id,f]));
 const options=(fields??[]).map(f=>{const fm=farmMap.get(f.farm_id);return{id:f.id,farmId:f.farm_id,name:f.name,farmName:fm?.name||"Gazdaság",areaHa:f.area_ha,countryCode:(fm?.country_code==="SK"?"SK":"HU") as "HU"|"SK"}});
 const machineOptions=(machines??[]).map(m=>({id:m.id,farmId:m.farm_id,name:m.name,detail:[m.machine_type,m.manufacturer,m.model].filter(Boolean).join(" · ")}));
 const tabs=[["all","Összes"],["spraying","Permetezés"],["plant_protection","Növényvédelem"],["fertilizing","Tápanyag"],["sowing","Vetés"],["soil_work","Talajmunka"],["harvest","Betakarítás"],["irrigation","Öntözés"],["mowing","Kaszálás"],["other","Egyéb"]] as const;
 const href=(t=type,f=safeField,p=1)=>`/operations?type=${t}${f?`&field=${encodeURIComponent(f)}`:""}${p>1?`&page=${p}`:""}`;
 const exportRows=visible.map(e=>{const fr=fieldMap.get(e.field_id),fm=farmMap.get(e.farm_id);return{date:dateHu(e.operation_date),farm:fm?.name||"",field:fr?.name||"",country:e.country_code,type:operationLabel(e.operation_type),subtype:e.subtype,product:e.product_name,authorizationNumber:e.authorization_number,crop:e.crop,target:e.target,activeIngredient:e.active_ingredient,dose:e.dose,doseUnit:e.dose_unit,quantity:e.quantity,quantityUnit:e.quantity_unit,treatedArea:e.treated_area,machine:e.machine_name,operator:e.operator_name,weather:e.weather,notes:e.notes,catalogMode:e.catalog_mode}});

 return <div className="app-shell farmer-app">
  <Sidebar active="operations" userName={profile?.full_name||"Gazdálkodó"}/>
  <main className={`dashboard ${styles.page}`}>
   <FarmerTopbar userName={profile?.full_name||"Gazdálkodó"} placeholder="Keresés táblák, feladatok és események között…"/>
   <section className={styles.titleRow}>
    <div><h1>Műveleti napló</h1><p>Rögzítsd és kövesd a mezőgazdasági műveleteidet egy egységes naplóban.</p></div>
    <div className={styles.titleActions}><div><OperationExportButton rows={exportRows}/><small style={{display:"block"}}>Az aktuális oldal exportja</small></div><a className={styles.primary} href="#uj-muvelet">+ Új művelet</a></div>
   </section>

   <section className={styles.toolbar}>
    <div className={styles.filters}>{tabs.map(([k,l])=><Link key={k} className={type===k?styles.active:""} href={href(k)}>{l}</Link>)}</div>
    <div className={styles.toolbarMeta}><span>{count} bejegyzés · {currentPage}/{totalPages}. oldal</span><BlockHelpButton label="A gazdálkodási napló magyarázata" content={{title:"Műveleti napló",body:"A napló a korábban mentett műveleteket mutatja dátummal, táblával, anyaggal, dózissal, végrehajtóval és jóváhagyási állapottal.",important:"A jóváhagyásra váró tétel még nem lezárt végrehajtási állapot."}}/></div>
   </section>

   <section className={styles.tablePanel} data-help-block="operations-journal">
    <div className={styles.tableHead}><span>Dátum</span><span>Tábla</span><span>Művelet</span><span>Input / Anyag</span><span>Mennyiség</span><span>Megjegyzés</span><span>Státusz</span><span/></div>
    <div className={styles.tableBody}>
     {visible.length?visible.map(e=>{const fr=fieldMap.get(e.field_id);const input=e.product_name||e.subtype||"—";const amount=e.dose!=null?`${e.dose} ${e.dose_unit||""}`:e.quantity!=null?`${e.quantity} ${e.quantity_unit||""}`:e.treated_area!=null?`${e.treated_area} ha`:"—";const status=e.approval_status==="pending"?"Jóváhagyásra vár":e.approval_status==="approved"?"Jóváhagyva":"Bejegyezve";return <article className={styles.row} key={e.id}>
      <time>{dateHu(e.operation_date)}</time>
      <Link href={`/fields/${e.field_id}`}><strong>{fr?.name||"Földtábla"}</strong><small>{fr?.area_ha?`${fr.area_ha} ha`:""}</small></Link>
      <div className={styles.op}><span>{opIcon(e.operation_type)}</span><strong>{operationLabel(e.operation_type)}</strong></div>
      <div className={styles.input}>{input}</div>
      <div className={styles.amount}>{amount}</div>
      <div className={styles.note}>{e.notes||e.target||e.crop||"—"}</div>
      <span className={`${styles.status} ${e.approval_status==="pending"?styles.pending:styles.done}`}>{status}</span>
      <div className={styles.more}><Link href={`/operations/${e.id}`}>•••</Link>{e.created_by===user.id&&<OperationDeleteButton id={e.id}/>}</div>
     </article>}):<div className={styles.empty}>Ebben a kategóriában még nincs rögzített művelet.</div>}
    </div>
   </section>

   {totalPages>1&&<nav aria-label="Műveleti napló oldalak" style={{display:"flex",gap:12,alignItems:"center",justifyContent:"center",flexWrap:"wrap",padding:"12px 0"}}>{currentPage>1&&<Link href={href(type,safeField,currentPage-1)}>← Előző oldal</Link>}<span>{currentPage} / {totalPages}</span>{currentPage<totalPages&&<Link href={href(type,safeField,currentPage+1)}>Következő oldal →</Link>}</nav>}
   <section id="uj-muvelet" className={styles.formPanel} data-help-block="operations-create">
    <div className={styles.formHead}><div><span>ÚJ BEJEGYZÉS</span><h2>Művelet rögzítése</h2></div><BlockHelpButton label="A művelet rögzítésének magyarázata" content={{title:"Új gazdálkodási művelet",body:"Válaszd ki a földtáblát és a művelettípust, majd add meg a végrehajtási adatokat.",important:"Növényvédelemnél a hivatalos dóziskorlát és az esetleges gazdasági jóváhagyás külön ellenőrzendő."}}/></div>
    <OperationForm fields={options} machines={machineOptions} defaultFieldId={safeField} draftOwnerId={user.id}/>
   </section>
  </main>
 </div>;
}
