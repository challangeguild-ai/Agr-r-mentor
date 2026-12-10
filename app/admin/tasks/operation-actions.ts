"use server";

import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {parseDecimalOrNull,validDateOnly,licenseCoversDate,validatePlannedArea} from "@/lib/operationInput";
import {operationTypes} from "@/lib/operations";
import {productUseBlockingReason} from "@/lib/productUseStatus";
import {budapestCalendarDate} from "@/lib/weather/rollingPrecipitation";
import {createTaskOnce} from "@/lib/taskCreateIdempotency";
import {ensureOperationPlanOnce,ensureOperationMachineOnce} from "@/lib/operationPlanPersistence";

function num(v:FormDataEntryValue|null){const n=parseDecimalOrNull(String(v??""));if(n!==null&&n<0)throw new Error("A mennyiségi érték nem lehet negatív.");return n}
function date(v:string){return !v||validDateOnly(v)}
function licenceAllows(level:string,category:string|null|undefined){
 const c=(category||"").trim().toUpperCase().replace(/\.$/,"");
 return c==="I"?level==="I":c==="II"?level==="I"||level==="II":true;
}

export async function createPlannedOperationTask(formData:FormData){
 const supabase=await createClient();const{data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
 const{data:me}=await supabase.from("profiles").select("role,system_role").eq("id",user.id).maybeSingle();if(me?.role!=="advisor"||me?.system_role==="admin")throw new Error("Szaktanácsadói jogosultság szükséges.");
 const farmId=String(formData.get("farm_id")||""),fieldId=String(formData.get("field_id")||""),assignedRaw=String(formData.get("assigned_to")||""),operationType=String(formData.get("operation_type")||""),subtype=String(formData.get("subtype")||"").trim(),dueDate=String(formData.get("due_date")||""),priority=String(formData.get("priority")||"normal"),notes=String(formData.get("notes")||"").trim(),machineId=String(formData.get("machine_id")||""),requestedApproverId=String(formData.get("requested_approver_id")||"");
 if(!farmId||!fieldId||!operationType)throw new Error("Gazdaság, földtábla és művelettípus kötelező.");
 if(!operationTypes.some(([key])=>key===operationType))throw new Error("Érvénytelen művelettípus.");
 if(!date(dueDate))throw new Error("Érvénytelen határidő.");
 const[{data:farm},{data:field}]=await Promise.all([supabase.from("farms").select("id,name,owner_id,country_code").eq("id",farmId).maybeSingle(),supabase.from("fields").select("id,name,farm_id,current_crop,area_ha").eq("id",fieldId).maybeSingle()]);if(!farm||!field||field.farm_id!==farmId)throw new Error("A gazdaság vagy földtábla nem található.");
 const assignedTo=assignedRaw||farm.owner_id;if(assignedTo!==farm.owner_id){const{data:m}=await supabase.from("farm_members").select("id").eq("farm_id",farmId).eq("user_id",assignedTo).eq("active",true).maybeSingle();if(!m)throw new Error("A végrehajtó nem aktív tagja a gazdaságnak.")}
 if(machineId){const{data:m}=await supabase.from("machines").select("id,farm_id,active").eq("id",machineId).eq("active",true).maybeSingle();if(!m||m.farm_id!==farmId)throw new Error("A kiválasztott gép nem aktív vagy nem ehhez a gazdasághoz tartozik.")}
 const country=farm.country_code==="SK"?"SK":"HU",productId=String(formData.get("product_id")||""),useId=String(formData.get("use_id")||""),manualProduct=String(formData.get("product")||"").trim();let productName=manualProduct,authorizationNumber:string|null=null,crop=String(formData.get("crop")||field.current_crop||"").trim()||null,target=String(formData.get("target")||"").trim()||null,activeIngredient=String(formData.get("active_ingredient")||"").trim()||null,applicationMethod:string|null=null,phiDays:number|null=null,bbchMin:number|null=null,bbchMax:number|null=null,maxApplications:number|null=null,interval:number|null=null,waterMin:number|null=null,waterMax:number|null=null,waterUnit:string|null=null,applicationTiming:string|null=null,restrictions:string|null=null,sourceReference:string|null=null,doseMin:number|null=null,doseMax:number|null=null,doseUnit=String(formData.get("dose_unit")||"").trim()||null,approvalRequired=false,regulatorySnapshot:Record<string,unknown>={},catalogSnapshot:Record<string,unknown>={};
 const plannedDose=num(formData.get("planned_dose")),plannedArea=num(formData.get("planned_area")),plannedQuantity=num(formData.get("planned_quantity")),quantityUnit=String(formData.get("quantity_unit")||"").trim()||null;
 const areaError=validatePlannedArea(plannedArea,field.area_ha==null?null:Number(field.area_ha));
 if(areaError)throw new Error(areaError);
 const spraying=operationType==="spraying"||operationType==="plant_protection";
 if(spraying){if(!productId||!useId)throw new Error("Növényvédelmi tervnél hivatalos készítmény és engedélyezett felhasználás kiválasztása kötelező.");const[{data:p},{data:u},{data:ings}]=await Promise.all([supabase.from("plant_protection_products").select("id,country_code,name,authorization_number,regulatory_category,professional_use_only,prescription_required,approval_required,active,regulatory_status,grace_period_until,valid_from,valid_until,source_name,source_url,source_snapshot_at").eq("id",productId).maybeSingle(),supabase.from("plant_protection_uses").select("id,product_id,crop,target,dose_min,dose_max,dose_unit,application_method,phi_days,bbch_min,bbch_max,max_applications,application_interval_days,water_volume_min,water_volume_max,water_volume_unit,application_timing,restrictions,source_reference,metadata").eq("id",useId).maybeSingle(),supabase.from("plant_protection_ingredients").select("ingredient,concentration,concentration_unit").eq("product_id",productId)]);if(!p||!u||u.product_id!==p.id||p.country_code!==country||!p.active)throw new Error("A kiválasztott hivatalos felhasználás nem érvényes ehhez a gazdasághoz.");
 const permitError=productUseBlockingReason({
  country,operationDate:dueDate||budapestCalendarDate(),
  active:p.active,validFrom:p.valid_from,validUntil:p.valid_until,
  regulatoryStatus:p.regulatory_status,gracePeriodUntil:p.grace_period_until
 });
 if(permitError)throw new Error(permitError);
 if(plannedDose==null||plannedDose<=0)throw new Error("A tervezett dózis kötelező és pozitív érték legyen.");if(u.dose_max!=null&&plannedDose>Number(u.dose_max))throw new Error("A tervezett dózis meghaladja a hivatalos maximumot.");if(u.dose_min!=null&&plannedDose<Number(u.dose_min))throw new Error("A tervezett dózis kisebb a hivatalos minimum értéknél.");if(u.dose_unit&&doseUnit&&u.dose_unit!==doseUnit)throw new Error("A dózisegység nem egyezik a hivatalos felhasználással.");productName=p.name;authorizationNumber=p.authorization_number;crop=u.crop;target=u.target;activeIngredient=(ings??[]).map(i=>`${i.ingredient}${i.concentration==null?"":` ${i.concentration}${i.concentration_unit?` ${i.concentration_unit}`:""}`}`).join(", ")||null;doseMin=u.dose_min==null?null:Number(u.dose_min);doseMax=u.dose_max==null?null:Number(u.dose_max);doseUnit=u.dose_unit||doseUnit;applicationMethod=u.application_method;phiDays=u.phi_days;bbchMin=u.bbch_min;bbchMax=u.bbch_max;maxApplications=u.max_applications;interval=u.application_interval_days;waterMin=u.water_volume_min==null?null:Number(u.water_volume_min);waterMax=u.water_volume_max==null?null:Number(u.water_volume_max);waterUnit=u.water_volume_unit;applicationTiming=u.application_timing;restrictions=u.restrictions;sourceReference=u.source_reference;approvalRequired=!!(p.approval_required||p.professional_use_only||p.prescription_required||(country==="HU"&&["I","II"].includes(String(p.regulatory_category||"").trim().replace(/\.$/,""))));if(approvalRequired&&!requestedApproverId)throw new Error("A készítményhez gazdasági növényvédelmi jóváhagyó kijelölése szükséges.");if(requestedApproverId){
  const[{data:assignment},{data:licence},{data:approverProfile}]=await Promise.all([
   supabase.from("farm_plant_protection_approvers").select("user_id,active").eq("farm_id",farmId).eq("user_id",requestedApproverId).eq("active",true).maybeSingle(),
   supabase.from("profile_plant_protection_licenses").select("authorization_level,valid_until,active").eq("user_id",requestedApproverId).eq("active",true).maybeSingle(),
   supabase.from("profiles").select("role").eq("id",requestedApproverId).maybeSingle()
  ]);
  if(!assignment||!licence||!licenseCoversDate(licence.valid_until,dueDate,budapestCalendarDate()))
   throw new Error("A kijelölt növényvédelmi jóváhagyó nem rendelkezik érvényes gazdasági jogosultsággal.");
  if(!approverProfile||approverProfile.role==="advisor")
   throw new Error("Szaktanácsadó nem lehet gazdasági kijuttatási jóváhagyó.");
  if(!licenceAllows(licence.authorization_level,p.regulatory_category))
   throw new Error("A kijelölt jóváhagyó jogosultsági szintje nem elegendő ehhez a készítményhez.");
 }
 regulatorySnapshot={country_code:country,authorization_number:p.authorization_number,regulatory_category:p.regulatory_category,regulatory_status:p.regulatory_status,grace_period_until:p.grace_period_until,valid_from:p.valid_from,valid_until:p.valid_until,approval_required:approvalRequired,source_name:p.source_name,source_url:p.source_url,source_snapshot_at:p.source_snapshot_at};catalogSnapshot={product:p,use:u,ingredients:ings??[]};}
 const label=operationType==="spraying"||operationType==="plant_protection"?"Növényvédelmi kezelés":operationType==="fertilizing"?"Tápanyag-kijuttatás":operationType==="soil_work"?"Talajmunka":operationType==="sowing"?"Vetés":operationType==="harvest"?"Betakarítás":operationType==="irrigation"?"Öntözés":operationType==="mowing"?"Kaszálás":"Munkaművelet";const title=String(formData.get("title")||"").trim()||`${label}${productName?` – ${productName}`:""}`;if(title.length>180||notes.length>3000)throw new Error("A terv szövege túl hosszú.");
 const safePriority=["normal","high","urgent"].includes(priority)?priority:"normal";
 const{id:taskId}=await createTaskOnce(supabase,{
  farm_id:farmId,field_id:fieldId,title,description:notes||null,
  due_date:dueDate||null,priority:safePriority,status:"open",
  assigned_to:assignedTo,created_by:user.id,task_kind:"operation",review_status:"not_required"
 },String(formData.get("request_id")||""));
 const{alreadyExists:planAlreadyExists}=await ensureOperationPlanOnce(supabase,{
  task_id:taskId,country_code:country,operation_type:operationType,subtype:subtype||null,
  product_id:productId||null,plant_protection_use_id:useId||null,
  product_name:productName||null,authorization_number:authorizationNumber,crop,target,
  active_ingredient:activeIngredient,planned_dose:plannedDose,dose_min:doseMin,
  dose_max:doseMax,dose_unit:doseUnit,planned_area:plannedArea,
  planned_quantity:plannedQuantity,quantity_unit:quantityUnit,
  application_method:applicationMethod,phi_days:phiDays,bbch_min:bbchMin,
  bbch_max:bbchMax,max_applications:maxApplications,
  application_interval_days:interval,water_volume_min:waterMin,
  water_volume_max:waterMax,water_volume_unit:waterUnit,
  application_timing:applicationTiming,restrictions,source_reference:sourceReference,
  approval_required:approvalRequired,requested_approver_id:requestedApproverId||null,
  regulatory_snapshot:regulatorySnapshot,catalog_snapshot:catalogSnapshot
 });
 const warnings:string[]=[];
 // Even after the plan is saved, a previously failed machine assignment can be
 // safely completed on a retry without creating another task or notification.
 if(machineId){
  try{
   const machineStatus=await ensureOperationMachineOnce(supabase,taskId,machineId,user.id);
   if(machineStatus==="missing")warnings.push("A gép hozzárendelése nem igazolt; ellenőrizd a munkalistában.");
   if(machineStatus==="conflict")warnings.push("A feladathoz másik gép tartozik; ellenőrizd a gépkiosztást a munkalistában.");
  }catch(e){console.error("Műveleti terv gépkiosztási hiba",e);warnings.push("A gép hozzárendelését nem sikerült igazolni.")}
 }
 if(planAlreadyExists){
  warnings.unshift("A műveleti terv már korábban létrejött; nem küldtünk újabb értesítést. Ellenőrizd a munkalistában.");
  return{ok:true,id:taskId,warnings};
 }
 // The plan was just inserted. Notification failures cannot make it unsaved.
 try{
  const{error:timelineError}=await supabase.from("timeline_events").insert({
   farm_id:farmId,field_id:fieldId,event_type:"operation_plan_created",
   title:`Műveleti terv: ${title}`,
   description:[productName,crop,target,plannedDose!=null?`${plannedDose} ${doseUnit||""}`:""].filter(Boolean).join(" · "),
   event_at:new Date().toISOString(),created_by:user.id,source_id:taskId
  });
  if(timelineError)warnings.push("Az idővonal nem frissült.");
 }catch(e){console.error("Műveleti terv idővonalhíba",e);warnings.push("Az idővonal frissítését nem sikerült igazolni.")}
 const href=assignedTo===farm.owner_id?"/tasks":"/work";
 try{
  const{error:notificationError}=await supabase.from("notifications").insert({
   user_id:assignedTo,kind:"operation_plan",title:"Új műveleti terv",
   message:`${field.name} · ${title}${dueDate?` · határidő: ${dueDate}`:""}`,href,
   event_key:`task:${taskId}:operation-plan`
  });
  if(notificationError)warnings.push("A belső értesítés nem sikerült.");
 }catch(e){console.error("Műveleti terv belső értesítési hiba",e);warnings.push("A belső értesítés nem igazolt.")}
 try{
  const{error:emailError}=await supabase.functions.invoke("send-notification-email",{body:{
   target_user_id:assignedTo,event_key:`task:${taskId}:operation-plan`,subject:safePriority==="urgent"?"Sürgős műveleti terv":"Új műveleti terv",
   message:`${field.name}\n${title}${plannedDose!=null?`\nTervezett dózis: ${plannedDose} ${doseUnit||""}`:""}${dueDate?`\nHatáridő: ${dueDate}`:""}`,
   href
  }});
  if(emailError)warnings.push("Az e-mail küldése nem sikerült.");
 }catch(e){console.error("Műveleti terv e-mail hiba",e);warnings.push("Az e-mail küldését nem sikerült igazolni.")}

 try{revalidatePath("/admin/tasks");revalidatePath("/admin/workday");revalidatePath("/tasks");revalidatePath("/work");revalidatePath(`/fields/${fieldId}`)}
 catch(error){console.error("Műveleti terv nézetfrissítési hiba",error);warnings.push("A műveleti terv létrejött, de a listák frissülése késhet.")}
 return{ok:true,id:taskId,warnings};
}

export async function reviewTaskExecution(formData:FormData){const taskId=String(formData.get("task_id")||""),decision=String(formData.get("decision")||""),note=String(formData.get("review_note")||"").trim();if(!taskId||!["approve","reject"].includes(decision))throw new Error("Érvénytelen ellenőrzési döntés.");const supabase=await createClient();const{data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");const{data:me}=await supabase.from("profiles").select("role,system_role").eq("id",user.id).maybeSingle();if(me?.role!=="advisor"||me?.system_role==="admin")throw new Error("Szaktanácsadói jogosultság szükséges.");if(decision==="reject"&&!note)throw new Error("Visszaküldésnél add meg, mit kell javítani.");if(note.length>1500)throw new Error("Az ellenőrzési megjegyzés legfeljebb 1500 karakter.");const{data:task}=await supabase.from("tasks").select("id,title,assigned_to,field_id,farm_id,status,review_status").eq("id",taskId).maybeSingle();if(!task)throw new Error("A teendő nem található.");if(task.status!=="submitted"||task.review_status!=="pending")throw new Error("Ez a teljesítés már nem vár ellenőrzésre.");const{data:execution,error:executionError}=await supabase.from("task_execution_reports").select("task_id,review_status").eq("task_id",taskId).maybeSingle();if(executionError||!execution||execution.review_status!=="pending")throw new Error("A beküldött riport nem ellenőrizhető.");const{error}=await supabase.rpc("review_task_execution",{p_task_id:taskId,p_approve:decision==="approve",p_note:note||null});if(error)throw new Error(error.message);if(task.assigned_to){try{const{error:notificationError}=await supabase.from("notifications").insert({user_id:task.assigned_to,kind:decision==="approve"?"task_verified":"task_revision",title:decision==="approve"?"Munka visszaigazolva":"Munka javításra visszaküldve",message:decision==="approve"?`${task.title} – a szaktanácsadó visszaigazolta.`:`${task.title} – ${note}`,href:"/tasks"});if(notificationError)console.error("Végrehajtás-ellenőrzés értesítési hiba",notificationError)}catch(error){console.error("Végrehajtás-ellenőrzés értesítésének hálózati hibája",error)}}try{revalidatePath("/admin/tasks");revalidatePath("/admin/operations");revalidatePath("/admin/daily-work");revalidatePath("/admin");revalidatePath("/dashboard");revalidatePath("/tasks");revalidatePath("/work");if(task.field_id)revalidatePath(`/fields/${task.field_id}`);}catch(error){console.error("A visszaigazolás mentése utáni frissítés nem sikerült",error)}}
