"use server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {extractFunctionError} from "@/lib/edgeFunctionError";

async function requireSystemAdmin(){
 const userClient=await createClient();const{data:{user}}=await userClient.auth.getUser();if(!user)throw new Error("Nincs bejelentkezve.");
 const{data:aal}=await userClient.auth.mfa.getAuthenticatorAssuranceLevel();if(aal?.currentLevel!=="aal2")throw new Error("Kétfaktoros hitelesítés szükséges.");
 const{data:p}=await userClient.from("profiles").select("role,system_role").eq("id",user.id).maybeSingle();if(p?.role!=="advisor"||p?.system_role!=="admin")throw new Error("Nincs rendszeradminisztrátori jogosultság.");
 return{userClient,admin:createAdminClient(),user};
}

export async function inviteAdvisor(formData:FormData){
 const{userClient}=await requireSystemAdmin();
 const email=String(formData.get("email")||"").trim().toLowerCase();
 const fullName=String(formData.get("full_name")||"").trim();
 if(email.length>254||fullName.length>150||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error("Érvényes e-mail cím szükséges.");
 const{data,error}=await userClient.functions.invoke("invite-advisor",{body:{email,full_name:fullName||email}});
 if(error)throw new Error(`A szaktanácsadói meghívás sikertelen: ${await extractFunctionError(error)}`);
 if(!data?.invited||data?.role!=="advisor")throw new Error(data?.error||"A meghívó szolgáltatás nem igazolta vissza a sikeres szaktanácsadói meghívást.");
 try{revalidatePath("/system-admin/users");}catch(error){console.error("Meghívás utáni frissítés sikertelen",error)}
 redirect("/system-admin/users?invite=sent");
}

export async function adminUpdateTaskStatus(formData:FormData){
 const{admin,user}=await requireSystemAdmin();
 const id=String(formData.get("task_id")||""),status=String(formData.get("status")||""),expected=String(formData.get("expected_status")||""),updated=String(formData.get("expected_updated_at")||""),reason=String(formData.get("reason")||"").trim();
 if(!financeUuid.test(id)||!["open","in_progress"].includes(status)||!["open","in_progress"].includes(expected)||!Number.isFinite(Date.parse(updated))||reason.length<8||reason.length>400)throw new Error("Érvénytelen állapotjavítás vagy indoklás.");
 const {data,error}=await admin.rpc("system_admin_repair_task",{p_actor:user.id,p_task:id,p_expected_status:expected,p_expected_updated_at:updated,p_status:status,p_reason:reason});
 if(error||data!==true)throw new Error("Az auditált állapotjavítás nem igazolható. Frissítsd az adatokat; közvetlen módosítás nem történt ebből az alkalmazásból.");
 try{for(const path of ["/system-admin","/system-admin/support","/admin/tasks","/tasks","/work","/dashboard"])revalidatePath(path)}catch(error){console.error("Állapotjavítás utáni frissítés sikertelen",error)}
}

const financeUuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function grantAdvisorFinance(form:FormData){
 const farmId=String(form.get("farm_id")??""),advisorId=String(form.get("advisor_id")??""),basis=String(form.get("authorization_reference")??"").trim();
 if(!financeUuid.test(farmId)||!financeUuid.test(advisorId)||basis.length<8||basis.length>400||form.get("basis_ack")!=="yes")throw new Error("Érvényes gazdaság, szaktanácsadó és igazolt adatkezelési felhatalmazás szükséges.");
 const{admin,user}=await requireSystemAdmin();
 const[{data:farm,error:farmError},{data:advisor,error:advisorError}]=await Promise.all([admin.from("farms").select("id,owner_id").eq("id",farmId).maybeSingle(),admin.from("profiles").select("id,role,system_role").eq("id",advisorId).maybeSingle()]);
 if(farmError||advisorError||!farm||!advisor||advisor.role!=="advisor"||(advisor.system_role??"user")!=="user")throw new Error("Csak létező gazdasághoz és szaktanácsadóhoz adható jogosultság.");
 const existing=await admin.from("farm_advisor_finance_grants").select("owner_id,revoked_at,updated_at").eq("farm_id",farmId).eq("advisor_id",advisorId).maybeSingle();
 if(existing.error)throw new Error("A meglévő hozzáférés nem ellenőrizhető.");
 if(existing.data&&!existing.data.revoked_at)throw new Error("Van már vissza nem vont hozzárendelés. Új felhatalmazás előtt vond vissza a régit.");
 const stamp=new Date().toISOString(),values={farm_id:farm.id,owner_id:farm.owner_id,advisor_id:advisor.id,granted_by:user.id,authorization_reference:basis,granted_at:stamp,revoked_at:null,revoked_by:null,revocation_reason:null,updated_at:stamp};
 const result=existing.data?await admin.from("farm_advisor_finance_grants").update(values).eq("farm_id",farmId).eq("advisor_id",advisorId).eq("updated_at",existing.data.updated_at).not("revoked_at","is",null).select("farm_id"):await admin.from("farm_advisor_finance_grants").insert(values).select("farm_id");
 if(result.error||result.data?.length!==1)throw new Error("A hozzárendelés nem igazolható. Ellenőrizd a jogosultságlistát.");
 revalidatePath("/system-admin/finance");revalidatePath("/admin/profit");redirect("/system-admin/finance?result=granted");
}
export async function revokeAdvisorFinance(form:FormData){
 const farmId=String(form.get("farm_id")??""),advisorId=String(form.get("advisor_id")??""),reason=String(form.get("reason")??"").trim();
 if(!financeUuid.test(farmId)||!financeUuid.test(advisorId)||reason.length<8||reason.length>400)throw new Error("Érvényes azonosító és legalább 8 karakteres visszavonási indok szükséges.");
 const{admin,user}=await requireSystemAdmin();
 const{data,error}=await admin.from("farm_advisor_finance_grants").update({revoked_at:new Date().toISOString(),revoked_by:user.id,revocation_reason:reason,updated_at:new Date().toISOString()}).eq("farm_id",farmId).eq("advisor_id",advisorId).is("revoked_at",null).select("farm_id");
 if(error||!data?.length)throw new Error("A visszavonás nem sikerült vagy nincs aktív hozzáférés.");
 revalidatePath("/system-admin/finance");revalidatePath("/admin/profit");redirect("/system-admin/finance?result=revoked");
}
