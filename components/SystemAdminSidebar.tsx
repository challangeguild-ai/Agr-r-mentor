"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {usePortalDrawer} from "@/components/usePortalDrawer";
import {PortalMenuIcon} from "@/components/PortalMenuIcon";
import {AgrarMentorLogo} from "@/components/AgrarMentorLogo";
import {LogoutButton} from "@/components/LogoutButton";
import {ComprehensiveTour,ComprehensiveTourRestart} from "@/components/ComprehensiveTour";
import styles from "./SystemAdminSidebar.module.css";

const items=[
 ["/system-admin","⌂","Rendszeráttekintés","admin-home"],
 ["/system-admin/support","⌘","Támogatási központ","admin-support"],
 ["/system-admin/users","♙","Felhasználók","admin-users"],
 ["/system-admin/finance","▥","Pénzügyi jogosultságok","admin-finance"],
 ["/system-admin/security","⚠","Biztonsági események","admin-security"],
 ["/system-admin/weather","☁","HungaroMet kapcsolat","admin-weather"],
 ["/system-admin/backup","▤","Biztonsági mentés","admin-backup"],
] as const;

export function SystemAdminSidebar(){
 const pathname=usePathname();
 const{open,setOpen}=usePortalDrawer("system-admin-drawer");
 return <>
  <ComprehensiveTour role="system-admin"/>
  <div className={styles.mobileHeader} data-portal-mobile-header="">
   <Link href="/system-admin" className={styles.mobileBrand}>
    <AgrarMentorLogo className={styles.mobileBrandLogo} priority/>
    <small>RENDSZERADMIN</small>
   </Link>
  </div>
  <button className={styles.launch} data-portal-launch="" type="button" onClick={()=>setOpen(true)} aria-label="Admin menü megnyitása" aria-expanded={open} aria-controls="system-admin-drawer"><span/><span/><span/></button>
  {open&&<button className={styles.overlay} data-portal-overlay="" type="button" onClick={()=>setOpen(false)} aria-label="Oldalsáv bezárása"/>}
  <aside id="system-admin-drawer" data-portal-drawer="system-admin" data-open={open} className={`${styles.sidebar} ${open?styles.open:""}`} onKeyDown={event=>{if(event.key==="Escape")setOpen(false)}}>
   <div className={styles.brand} data-portal-brand="">
    <div className={styles.brandIdentity}><AgrarMentorLogo className={styles.brandLogo} priority/><small>RENDSZERADMINISZTRÁTOR</small></div>
    <button className={styles.close} data-portal-close="" type="button" onClick={()=>setOpen(false)} aria-label="Oldalsáv bezárása"><span/><span/><span/></button>
   </div>
   <div className={styles.warning}>ADMIN MÓD<br/><small>Minden beavatkozás naplózható.</small></div>
   <nav className={styles.nav} data-portal-nav="" aria-label="Rendszeradmin menüpontok">{items.map(([href,icon,label,tour])=>{
    const active=href==="/system-admin"?pathname===href:pathname.startsWith(href);
    return <Link data-admin-tour={tour} onClick={()=>setOpen(false)} key={href} aria-current={active?"page":undefined} className={active?styles.active:""} href={href}><span><PortalMenuIcon symbol={icon}/></span><b>{label}</b></Link>
   })}</nav>
   <div className={styles.help} data-portal-help="">
    <strong>Támogatási szabály</strong>
    <small>Admin beavatkozás csak indokkal történjen. Kritikus műveletnél friss MFA szükséges.</small>
    <ComprehensiveTourRestart role="system-admin"/>
   </div>
   <div className={styles.landscape} aria-hidden="true"/>
   <div className={styles.account} data-portal-account="">
    <div className={styles.user}><span className={styles.avatar}>RA</span><div><strong>Rendszeradmin</strong><small>Emelt jogosultság</small></div></div>
    <LogoutButton className={styles.logout}/>
   </div>
  </aside>
 </>;
}
