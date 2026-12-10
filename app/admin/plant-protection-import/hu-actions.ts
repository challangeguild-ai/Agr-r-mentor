"use server";

import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {prepareNebihSnapshot} from "@/lib/nebihSnapshot";

export type HuSyncResult={ok:boolean;error?:string;rows?:number;inserted_products?:number;updated_products?:number;source_url?:string;source_rows?:number;ambiguous_names?:number};

const SNAPSHOT_URL="https://raw.githubusercontent.com/challangeguild-ai/Agr-r-mentor/main/data/official/nebih/withdrawn_products.csv";

async function advisor(){
 const supabase=await createClient();
 const{data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
 const{data:profile}=await supabase.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(profile?.role!=="advisor")throw new Error("Csak szaktanácsadó/admin indíthat Nébih snapshot-frissítést.");
 return supabase;
}

export async function syncNebihWithdrawnSnapshot():Promise<HuSyncResult>{
 try{
  const supabase=await advisor();
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),15000);
  let prepared:ReturnType<typeof prepareNebihSnapshot>;
  try{
   const res=await fetch(SNAPSHOT_URL,{cache:"no-store",signal:controller.signal,headers:{"user-agent":"Agrar-Mentor/1.0 official-nebih-snapshot"}});
   if(!res.ok)return{ok:false,error:`A Nébih GitHub snapshot nem érhető el: HTTP ${res.status}.`};
   prepared=prepareNebihSnapshot(await res.text());
  }finally{clearTimeout(timer)}
  // A single database transaction: a later chunk cannot leave a partial import.
  const{data,error}=await supabase.rpc("import_hu_nebih_regulatory_snapshot",{p_rows:prepared.rows,p_source_name:"Nébih – visszavont és lejárt szerek"});
  if(error)throw new Error(error.message);
  revalidatePath("/admin/plant-protection-import");revalidatePath("/operations");
  return{ok:true,rows:prepared.rows.length,source_rows:prepared.sourceRows,ambiguous_names:prepared.ambiguousNames,inserted_products:Number(data?.inserted_products||0),updated_products:Number(data?.updated_products||0),source_url:SNAPSHOT_URL};
 }catch(e){return{ok:false,error:e instanceof Error?e.message:"A Nébih snapshot frissítése ismeretlen hiba miatt megszakadt."}}
}
