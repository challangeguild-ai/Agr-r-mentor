"use client";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import {NotificationBell} from "@/components/NotificationBell";
import {LogoutButton} from "@/components/LogoutButton";
import {createClient} from "@/lib/supabase/client";
import styles from "./FarmerTopbar.module.css";

type ProfileState={full_name:string|null;avatar_url:string|null};

export function FarmerTopbar({
 userName="Gazdálkodó",
 placeholder="Keresés táblák, feladatok és események között…",
 defaultQuery="",
 searchAction="/dashboard",
 preserveSearchParams={},
 role="farmer"
}:{userName?:string;placeholder?:string;defaultQuery?:string;searchAction?:string;preserveSearchParams?:Record<string,string>;role?:"farmer"|"advisor"|"system-admin"}){
 const supabase=useMemo(()=>createClient(),[]);
 const[profile,setProfile]=useState<ProfileState>({full_name:userName,avatar_url:null});
 const[open,setOpen]=useState(false);
 const wrap=useRef<HTMLDivElement|null>(null);

 useEffect(()=>{let alive=true;(async()=>{
  const{data:{user}}=await supabase.auth.getUser();if(!user)return;
  const{data}=await supabase.from("profiles").select("full_name,avatar_url").eq("id",user.id).maybeSingle();
  if(alive&&data)setProfile(data as ProfileState);
 })();return()=>{alive=false}},[supabase]);

 useEffect(()=>{function outside(e:MouseEvent){if(open&&wrap.current&&!wrap.current.contains(e.target as Node))setOpen(false)}
  function esc(e:KeyboardEvent){if(e.key==="Escape")setOpen(false)}
  document.addEventListener("mousedown",outside);document.addEventListener("keydown",esc);
  return()=>{document.removeEventListener("mousedown",outside);document.removeEventListener("keydown",esc)}
 },[open]);

 const name=profile.full_name?.trim()||userName||"Gazdálkodó";
 const initial=name.slice(0,1).toUpperCase()||"G";
 const roleLabel=role==="advisor"?"Szaktanácsadó":role==="system-admin"?"Rendszeradminisztrátor":"Gazdálkodó";
 const profileLabel=role==="advisor"?"Szaktanácsadói profil":role==="system-admin"?"Rendszeradminisztrátori profil":"Gazdálkodói profil";
 return <header className={`${styles.bar} ${role!=="farmer"?styles.professionalBar:""}`} data-tour="farmer-topbar">
  {role==="farmer"&&<form className={styles.search} action={searchAction} method="get" data-tour="farmer-global-search">
   <span aria-hidden="true">⌕</span>
   <input name="q" type="search" defaultValue={defaultQuery} placeholder={placeholder} aria-label={placeholder} title={placeholder}/>
   {Object.entries(preserveSearchParams).map(([name,value])=><input type="hidden" name={name} value={value} key={name}/>)}
   <button type="submit">Keresés</button>
  </form>}
  <div className={styles.actions}>
   {role==="farmer"&&<div data-tour="farmer-notification-bell"><NotificationBell/></div>}
   <div className={styles.profileWrap} ref={wrap}>
    <button className={styles.profile} type="button" onClick={()=>setOpen(v=>!v)} aria-label={`${name} – ${roleLabel} profilmenü`} aria-expanded={open} aria-haspopup="menu" data-tour="farmer-profile-menu">
     {profile.avatar_url?<img className={styles.avatarImage} src={profile.avatar_url} alt="Profilkép"/>:<span className={styles.avatar}>{initial}</span>}
     <span className={styles.profileText}><strong>{name}</strong><small>{roleLabel}</small></span>
     <span className={styles.chevron} aria-hidden="true">⌄</span>
    </button>
    {open&&<div className={styles.menu} role="menu">
      <div className={styles.menuHead}>
       {profile.avatar_url?<img className={styles.menuAvatar} src={profile.avatar_url} alt="Profilkép"/>:<span className={styles.menuFallback}>{initial}</span>}
       <div><strong>{name}</strong><small>{profileLabel}</small></div>
      </div>
      <Link href="/profile" role="menuitem" onClick={()=>setOpen(false)}>Profil és profilkép <span>→</span></Link>
      {role==="farmer"&&<><Link href="/notifications" role="menuitem" onClick={()=>setOpen(false)}>Értesítési központ <span>→</span></Link>
      <Link href="/team" role="menuitem" onClick={()=>setOpen(false)}>Munkatársak <span>→</span></Link></>}
      {role==="advisor"&&<Link href="/admin/reports" role="menuitem" onClick={()=>setOpen(false)}>Gazdálkodói jelzések <span>→</span></Link>}
      {role==="system-admin"&&<Link href="/system-admin/security" role="menuitem" onClick={()=>setOpen(false)}>Biztonsági események <span>→</span></Link>}
      <div className={styles.logoutRow}><LogoutButton className={styles.logout}/></div>
    </div>}
   </div>
  </div>
 </header>;
}
