"use client";

import {useEffect,useMemo,useRef,useState} from "react";
import {createPlannedOperationTask} from "@/app/admin/tasks/operation-actions";
import {operationTypes} from "@/lib/operations";
import {fertilizerCatalog,soilWork,type CountryCode} from "@/lib/operationCatalog";
import {PlantProtectionUseDetails} from "@/components/PlantProtectionUseDetails";
import {productUseBlockingReason} from "@/lib/productUseStatus";
import {licenseCoversDate,parseDecimalOrNull,validatePlannedArea} from "@/lib/operationInput";
import {budapestCalendarDate} from "@/lib/weather/rollingPrecipitation";
import {requiresPlantProtectionApprover,licenseAllowsCategory,regulatoryCategory} from "@/lib/plantProtectionApproval";
import {matchingCatalogCrop} from "@/lib/plantRecommendationCrop";

type Field={id:string;farmId:string;farmName:string;name:string;areaHa:number|null;crop:string|null;countryCode:CountryCode};
type Person={id:string;farmId:string;name:string;roleLabel:string};
type Machine={id:string;farmId:string;name:string;detail?:string};
type CatalogItem={id:string;name:string;category:string;metadata?:Record<string,unknown>};
type Product={id:string;name:string;authorization_number:string|null;function_type:string|null;regulatory_category:string|null;professional_use_only:boolean;prescription_required:boolean;approval_required:boolean;active:boolean;regulatory_status:string|null;grace_period_until:string|null;valid_from:string|null;valid_until:string|null};
type Use={id:string;product_id:string;crop:string;target:string|null;dose_min:number|null;dose_max:number|null;dose_unit:string|null;application_method:string|null;phi_days:number|null;bbch_min?:number|null;bbch_max?:number|null;max_applications?:number|null;application_interval_days?:number|null;water_volume_min?:number|null;water_volume_max?:number|null;water_volume_unit?:string|null;application_timing?:string|null;restrictions?:string|null;source_reference?:string|null};
type Approver={id:string;full_name:string|null;authorization_level:"I"|"II"|"III";permit_number:string|null;valid_until:string|null;role:string|null};
type CatalogResponse={catalog:CatalogItem[];products:Product[];uses:Use[];approvers?:Approver[];error?:string};
const methodTypes=new Set(["soil_work","sowing","harvest","irrigation","mowing","other"]);

export function OperationTaskPlanForm({fields,people,machines,defaultFieldId=""}:{fields:Field[];people:Person[];machines:Machine[];defaultFieldId?:string}){
 const submitting=useRef(false),saved=useRef(false);
 const requestIdRef=useRef<string|null>(null);
 const[catalogRetry,setCatalogRetry]=useState(0),[catalogError,setCatalogError]=useState("");
 const[savedWarning,setSavedWarning]=useState("");
 const[fieldId,setFieldId]=useState(fields.some(f=>f.id===defaultFieldId)?defaultFieldId:""),[type,setType]=useState("spraying"),[catalog,setCatalog]=useState<CatalogItem[]>([]),[products,setProducts]=useState<Product[]>([]),[uses,setUses]=useState<Use[]>([]),[approvers,setApprovers]=useState<Approver[]>([]),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const[productId,setProductId]=useState(""),[useId,setUseId]=useState(""),[crop,setCrop]=useState(""),[productName,setProductName]=useState(""),[customProduct,setCustomProduct]=useState(""),[dose,setDose]=useState(""),[machineId,setMachineId]=useState(""),[dueDate,setDueDate]=useState("");
 const field=fields.find(f=>f.id===fieldId),farmId=field?.farmId||"",country=field?.countryCode||"HU",spraying=type==="spraying"||type==="plant_protection",fert=type==="fertilizing",method=methodTypes.has(type);
 useEffect(()=>{if(!field){setCatalog([]);setProducts([]);setUses([]);setApprovers([]);setLoading(false);setCatalogError("");return}let live=true;setLoading(true);setError("");setCatalogError("");setCatalog([]);setProducts([]);setUses([]);setApprovers([]);setProductId("");setUseId("");setCrop("");setProductName("");setCustomProduct("");setDose("");fetch(`/api/operation-catalog?country=${country}&type=${encodeURIComponent(type)}&farm=${encodeURIComponent(farmId)}`,{cache:"no-store"}).then(async r=>{const b=await r.json() as CatalogResponse;if(!r.ok)throw new Error(b.error||"A katalógus betöltése sikertelen.");return b}).then(b=>{if(!live)return;setCatalog(b.catalog||[]);setProducts(b.products||[]);setUses(b.uses||[]);setApprovers(b.approvers||[]);if(type==="spraying"||type==="plant_protection")setCrop(matchingCatalogCrop(field.crop,(b.uses||[]).map(u=>u.crop)));else setCrop(field.crop||"")}).catch(e=>{if(live){const message=e instanceof Error?e.message:"A katalógus betöltése sikertelen.";setCatalogError(message);setError(message)}}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[fieldId,type,country,farmId,catalogRetry]);
 const cropOptions=useMemo(()=>Array.from(new Set(uses.map(u=>u.crop).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"hu")),[uses]),filteredProducts=useMemo(()=>!spraying||!crop?products:products.filter(p=>uses.some(u=>u.product_id===p.id&&u.crop===crop)),[products,uses,crop,spraying]),productUses=useMemo(()=>uses.filter(u=>u.product_id===productId&&(!crop||u.crop===crop)),[uses,productId,crop]),selectedUse=productUses.find(u=>u.id===useId),selectedProduct=products.find(p=>p.id===productId);
 const permitBlock=selectedProduct?productUseBlockingReason({
  country,operationDate:dueDate||budapestCalendarDate(),
  active:selectedProduct.active,validFrom:selectedProduct.valid_from,
  validUntil:selectedProduct.valid_until,regulatoryStatus:selectedProduct.regulatory_status,
  gracePeriodUntil:selectedProduct.grace_period_until
 }):null;
 const category=regulatoryCategory(selectedProduct?.regulatory_category),
  approvalNeeded=!!selectedProduct&&requiresPlantProtectionApprover(country,selectedProduct),
  eligibleApprovers=approvers.filter(a=>a.role!=="advisor"&&licenseAllowsCategory(a.authorization_level,category)&&licenseCoversDate(a.valid_until,dueDate,budapestCalendarDate()));
 const availablePeople=people.filter(p=>p.farmId===farmId),availableMachines=machines.filter(m=>m.farmId===farmId),fertOptions=catalog.length?catalog.map(x=>x.name):fertilizerCatalog.map(x=>x.name),methodOptions=catalog.length?catalog.map(x=>x.name):(type==="soil_work"?soilWork:[]),effectiveProduct=productName==="Egyéb"?customProduct:productName;
 function chooseUse(id:string){setUseId(id);setDose("")}
 async function submit(fd:FormData){
  if(submitting.current||saved.current)return;
  if(!field||loading||(spraying&&catalogError)){setError("A hivatalos adatok még nem ellenőrizhetők.");return}
  if(spraying&&(!selectedUse||!selectedProduct||selectedUse.product_id!==selectedProduct.id)){setError("Válassz ellenőrzött engedélyezett felhasználást.");return}
  if(permitBlock){setError(permitBlock);return}
  submitting.current=true;setBusy(true);setError("");
  try{
   const areaError=validatePlannedArea(parseDecimalOrNull(String(fd.get("planned_area")??"")),field?.areaHa??null);
   if(areaError){setError(areaError);setBusy(false);return}
   if(!requestIdRef.current)requestIdRef.current=crypto.randomUUID();
   fd.set("request_id",requestIdRef.current);
   const result=await createPlannedOperationTask(fd);
   saved.current=true;
   requestIdRef.current=null;
   if(result.warnings.length){
    setSavedWarning(result.warnings.join(" "));
    setBusy(false);
   }else window.location.reload();
  }catch(e){
   setError(`${e instanceof Error?e.message:"A műveleti terv mentése nem igazolt."} Ha a kapcsolat megszakadt, az űrlap újraküldése ugyanazt a mentési azonosítót használja; a már rögzített adatokat nem töröljük.`);
   setBusy(false);
  }finally{submitting.current=false}
 }
 return <form action={submit} className="admin-form operation-form" style={{marginTop:14}}>
  <div className="operation-wide portal-form-section-heading"><h3>Alapadatok és végrehajtás</h3><p>Válaszd ki a földtáblát, a műveletet és a munkavégzés feltételeit.</p></div>
  <label>Földtábla<select name="field_id" value={fieldId} onChange={e=>{setFieldId(e.target.value);setMachineId("")}} required><option value="">Válassz földtáblát</option>{fields.map(f=><option key={f.id} value={f.id}>{f.farmName} — {f.name}{f.crop?` · ${f.crop}`:""}</option>)}</select></label><input type="hidden" name="farm_id" value={farmId}/>
  <label>Ország<div className="portal-catalog-reference" style={{minHeight:44,display:"flex",alignItems:"center",fontWeight:800}}> {country==="HU"?"🇭🇺 Magyarország":"🇸🇰 Szlovákia"}</div></label>
  <label>Művelet<select name="operation_type" value={type} onChange={e=>setType(e.target.value)}>{operationTypes.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
  <label>Végrehajtó<select name="assigned_to"><option value="">Gazdaság tulajdonosa</option>{availablePeople.map(p=><option key={p.id} value={p.id}>{p.name} · {p.roleLabel}</option>)}</select></label>
  <label>Határidő<input name="due_date" type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)}/></label><label>Prioritás<select name="priority" defaultValue="normal"><option value="normal">Normál</option><option value="high">Fontos</option><option value="urgent">Sürgős</option></select></label>
  {method&&<label>Munkafolyamat<select name="subtype"><option value="">Válassz</option>{methodOptions.map(x=><option key={x}>{x}</option>)}<option value="Egyéb">Egyéb</option></select></label>}
  {fert&&<><label>Műtrágya / anyag<select value={productName} onChange={e=>setProductName(e.target.value)}><option value="">Válassz</option>{fertOptions.map(x=><option key={x}>{x}</option>)}<option value="Egyéb">Egyéb / saját</option></select><input type="hidden" name="product" value={effectiveProduct}/></label>{productName==="Egyéb"&&<label>Saját termék<input value={customProduct} onChange={e=>setCustomProduct(e.target.value)} required/></label>}</>}
  {catalogError&&<div className="operation-wide" role="alert">{catalogError} <button type="button" className="ghost-btn" onClick={()=>setCatalogRetry(x=>x+1)}>Újrapróbálás</button></div>}
  {fields.length===0&&<div className="error-box operation-wide" role="status">Nem érhető el egyetlen ügyfélföldtábla sem. Ellenőrizd a szaktanácsadói gazdaság-hozzárendelést és a táblák hozzáférését.</div>}
  {spraying&&!loading&&fieldId&&uses.length===0&&!error&&<div className="error-box operation-wide" role="status">Nincs betöltött hivatalos növényvédelmi felhasználás ehhez az országhoz. Ellenőrizd a katalógus szinkronját; engedélyadat nélkül nem adható ki készítményes terv.</div>}
  {spraying&&!loading&&uses.length>0&&!crop&&field?.crop&&<p className="operation-wide" role="status">A tábla kultúrája: <strong>{field.crop}</strong>. Válaszd ki a hivatalos katalógusban szereplő megfelelő kultúrát, majd a készítményt és az engedélyezett felhasználást.</p>}
  {spraying&&<>{uses.length>0&&<label>Kultúra<select name="crop" value={crop} onChange={e=>{setCrop(e.target.value);setProductId("");setUseId("");setDose("")}} required><option value="">Válassz kultúrát</option>{cropOptions.map(c=><option key={c}>{c}</option>)}</select></label>}<label>Készítmény<select name="product_id" value={productId} onChange={e=>{setProductId(e.target.value);setUseId("");setDose("")}} disabled={loading||!crop} required><option value="">{loading?"Betöltés…":crop?"Válassz készítményt":"Előbb kultúrát válassz"}</option>{filteredProducts.map(p=><option key={p.id} value={p.id}>{p.name}{p.regulatory_category?` · ${p.regulatory_category}. kategória`:""}</option>)}</select></label>{productId&&<label>Engedélyezett felhasználás<select name="use_id" value={useId} onChange={e=>chooseUse(e.target.value)} required><option value="">Válassz célt / felhasználást</option>{productUses.map(u=><option key={u.id} value={u.id}>{u.target||u.application_method||u.crop}{u.dose_max!=null?` · max. ${u.dose_max} ${u.dose_unit||""}`:""}</option>)}</select></label>}{selectedUse&&<PlantProtectionUseDetails use={selectedUse} country={country}/>} {permitBlock&&<div className="error-box operation-wide" role="alert">{permitBlock}</div>}</>}
  {(spraying||fert)&&<><label>Tervezett dózis<input name="planned_dose" value={dose} onChange={e=>setDose(e.target.value)} inputMode="decimal" required={spraying}/>{selectedUse?.dose_min!=null||selectedUse?.dose_max!=null?<small>Engedélyezett: {selectedUse.dose_min??"—"}–{selectedUse.dose_max??"—"} {selectedUse.dose_unit||""}</small>:null}</label><label>Dózis egysége{selectedUse?.dose_unit?<><input value={selectedUse.dose_unit} readOnly/><input type="hidden" name="dose_unit" value={selectedUse.dose_unit}/></>:<select name="dose_unit" defaultValue={fert?"kg/ha":"l/ha"}><option>l/ha</option><option>kg/ha</option><option>g/ha</option><option>ml/ha</option></select>}</label></>}
  <label>Tervezett terület (ha)<input key={fieldId} name="planned_area" inputMode="decimal" defaultValue={field?.areaHa??""}/></label><label>Tervezett összes mennyiség<input name="planned_quantity" inputMode="decimal"/></label><label>Mennyiség egysége<select name="quantity_unit" defaultValue={fert?"kg":"l"}><option>l</option><option>kg</option><option>g</option><option>db</option><option>m³</option><option>t</option></select></label>
  <label>Gép / eszköz<select name="machine_id" value={machineId} onChange={e=>setMachineId(e.target.value)}><option value="">Nincs hozzárendelve</option>{availableMachines.map(m=><option key={m.id} value={m.id}>{m.name}{m.detail?` · ${m.detail}`:""}</option>)}</select></label>
  {approvalNeeded&&<div className="operation-wide" style={{padding:14,border:"1px solid #e1b95d",borderRadius:12,background:"#fffaf0"}}><b>⚠ Gazdasági növényvédelmi jóváhagyás szükséges</b>{eligibleApprovers.length?<label style={{marginTop:8}}>Jóváhagyó<select name="requested_approver_id" required><option value="">Válassz jogosult személyt</option>{eligibleApprovers.map(a=><option key={a.id} value={a.id}>{a.full_name||"Jogosult személy"} · {a.authorization_level}. kategória{a.valid_until?` · ${a.valid_until}-ig`:""}</option>)}</select></label>:<div className="error-box" style={{marginTop:8}}>Nincs olyan jóváhagyó, akinek az engedélye a tervezett időpontig érvényes.</div>}</div>}
  <label className="operation-wide">Végrehajtási utasítás / megjegyzés<textarea name="notes" rows={3} placeholder="Mikor, milyen körülmények között, mire figyeljen a végrehajtó?"/></label>
  {spraying&&selectedProduct&&selectedUse&&<div className="operation-wide portal-catalog-reference"><b>Hivatalos tervalap</b><br/>{selectedProduct.name}{selectedProduct.authorization_number?` · ${selectedProduct.authorization_number}`:""} · {selectedUse.crop}{selectedUse.target?` · ${selectedUse.target}`:""}{selectedUse.bbch_min!=null?` · BBCH ${selectedUse.bbch_min}${selectedUse.bbch_max!=null?`–${selectedUse.bbch_max}`:""}`:""}{selectedUse.phi_days!=null?` · ÉVI ${selectedUse.phi_days} nap`:""}</div>}
  {error&&<div className="error-box operation-wide" role="alert">{error}</div>}
  {savedWarning&&<div className="operation-wide am-draft-notice" role="status">
    <strong>A műveleti terv létrejött.</strong>
    <span>{savedWarning} Újraküldés helyett ellenőrizd a feladatlistát.</span>
    <button type="button" onClick={()=>window.location.reload()}>Feladatlista frissítése</button>
   </div>}<button className="btn btn-primary" disabled={busy||!!savedWarning||loading||!fieldId||!!permitBlock||(approvalNeeded&&eligibleApprovers.length===0)||(spraying&&(!crop||!productId||!useId||!dose.trim()))}>{busy?"Terv mentése…":"Műveleti terv kiadása"}</button>
 </form>
}
