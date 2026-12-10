import "server-only";
import {createClient as createUserClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";

export async function createSystemAdminDataClient(){
 const userClient=await createUserClient();
 const{data:{user}}=await userClient.auth.getUser();
 if(!user)throw new Error("Nincs bejelentkezve.");
 const{data:aal,error:aalError}=await userClient.auth.mfa.getAuthenticatorAssuranceLevel();
 if(aalError||aal?.currentLevel!=="aal2")throw new Error("Kétfaktoros hitelesítés szükséges.");
 const{data:profile,error:profileError}=await userClient.from("profiles").select("role,system_role").eq("id",user.id).maybeSingle();
 if(profileError||profile?.role!=="advisor"||profile?.system_role!=="admin")throw new Error("Nincs rendszeradminisztrátori jogosultság.");
 return createAdminClient();
}
