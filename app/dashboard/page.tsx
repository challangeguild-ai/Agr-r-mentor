import {PortalMenuIcon} from "@/components/PortalMenuIcon";
import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {Sidebar} from "@/components/Sidebar";
import {BlockHelpButton} from "@/components/GuidedTour";
import {FarmerTopbar} from "@/components/FarmerTopbar";
import {FieldMiniMap} from "@/components/FieldMiniMap";
import {dailyWorkSeverityLabel,prioritizeDailyWork,type DailyWorkInput} from "@/lib/dailyWorkPriority";
import {summarizeStationPrecipitation} from "@/lib/weather/rollingPrecipitation";
import {selectResumeCards} from "@/lib/dashboardResume";
import {requirePortalReads,isOpenPortalTask,isActionablePortalTask,awaitsTaskReview,portalDueDays,readPortalPages} from "@/lib/farmerReadModel";
import styles from "./dashboard.module.css";

function d(v:string|null|undefined){return v?new Date(v).toLocaleDateString("hu-HU"):"—"}
function conditionLabel(v:string|null|undefined){return v==="critical"?"Kritikus":v==="attention"?"Figyelmet igényel":v==="good"?"Megfelelő":"Nincs szemle"}
function isAfter(a:string|null|undefined,b:string|null|undefined){return !!a&&!!b&&new Date(a).getTime()>=new Date(b).getTime()}
function eventLabel(v:string|null){const m:Record<string,string>={inspection:"Helyszíni szemle",inspection_followup:"Visszaellenőrzés",task:"Teendő",task_completed:"Teendő elvégezve",task_submitted_review:"Végrehajtás beküldve",task_review_approved:"Végrehajtás jóváhagyva",task_review_rejected:"Végrehajtás javításra visszaküldve",farmer_report:"Bejelentés",advisor_reply:"Szaktanácsadói válasz",field_operation:"Gazdálkodási művelet",weather_observation:"Időjárási esemény"};return m[v||""]||"Gazdasági esemény"}

export default async function DashboardPage({searchParams}:{searchParams:Promise<{q?:string}>}){
 const{q:requestedQuery=""}=await searchParams;
 const q=typeof requestedQuery==="string"?requestedQuery.trim().slice(0,120):"";
 const query=q.toLocaleLowerCase("hu-HU");
 const supabase=await createClient();
 const{data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login");
 const{data:profile,error:profileError}=await supabase.from("profiles").select("full_name,role,system_role").eq("id",user.id).maybeSingle();
 requirePortalReads({error:profileError});
 if(profile?.system_role==="admin")redirect("/system-admin");if(profile?.role==="advisor")redirect("/admin");

 const[farmRead,taskRows,timelineRead,documentRead,inspectionRows,reportRead]=await Promise.all([
  supabase.from("farms").select("id,name,settlement").order("created_at"),
  readPortalPages((from,to)=>supabase.from("tasks").select("id,title,due_date,priority,status,review_status,field_id,farm_id,created_at").not("status","in","(done,cancelled)").order("due_date",{ascending:true,nullsFirst:false}).order("id").range(from,to)),
  supabase.from("timeline_events").select("id,event_type,title,description,event_at,created_at,field_id").order("event_at",{ascending:false}).limit(6),
  supabase.from("documents").select("id,title,created_at,file_size").order("created_at",{ascending:false}).limit(3),
  readPortalPages((from,to)=>supabase.from("inspections").select("id,inspected_at,field_id,condition,next_check_at,issue_status").order("inspected_at",{ascending:false}).order("id").range(from,to)),
  supabase.from("farmer_reports").select("id,title,status,field_id,advisor_reply,replied_at,created_at").order("created_at",{ascending:false}).limit(100)
 ]);
 requirePortalReads(farmRead,timelineRead,documentRead,reportRead);
 const farms=farmRead.data,tasks=taskRows,timeline=timelineRead.data,documents=documentRead.data,inspections=inspectionRows,reports=reportRead.data;
 const farmIds=(farms??[]).map(f=>f.id);
 const fields=farmIds.length?await readPortalPages((from,to)=>supabase.from("fields").select("id,name,area_ha,current_crop,crop_year,farm_id,status,center_lat,center_lng,boundary_geojson").in("farm_id",farmIds).eq("status","active").order("name").order("id").range(from,to)):[];
 const reportIds=(reports??[]).map(r=>r.id);
 const{data:receipts,error:receiptError}=reportIds.length?await supabase.from("communication_receipts").select("entity_id,last_seen_at").eq("entity_type","farmer_report").eq("viewer_id",user.id).in("entity_id",reportIds):{data:[],error:null};
 requirePortalReads({error:receiptError});
 const fieldIds=(fields??[]).map(f=>f.id);
 const since30=new Date();since30.setDate(since30.getDate()-30);
 const weather=fieldIds.length?await readPortalPages((from,to)=>supabase.from("field_weather_daily").select("field_id,weather_date,precipitation_mm,source_type,provider,station_name,distance_km,fetched_at").in("field_id",fieldIds).eq("source_type","measured").eq("provider","HungaroMet").gte("weather_date",since30.toISOString().slice(0,10)).order("weather_date",{ascending:false}).order("id").range(from,to)):[];

 const farmMap=new Map((farms??[]).map(f=>[f.id,f])),fieldMap=new Map((fields??[]).map(f=>[f.id,f])),receiptMap=new Map((receipts??[]).map(r=>[r.entity_id,r.last_seen_at]));
 const inspectionMap=new Map<string,any>();for(const i of inspections??[]){if(i.field_id&&fieldMap.has(i.field_id)&&!inspectionMap.has(i.field_id))inspectionMap.set(i.field_id,i)}
 const openTasks=(tasks??[]).filter(t=>isOpenPortalTask(t.status));
 const overdue=openTasks.filter(t=>{const x=portalDueDays(t.due_date);return isActionablePortalTask(t)&&x!==null&&x<0});
 const waitingReview=openTasks.filter(awaitsTaskReview);
 const critical=[...inspectionMap.values()].filter(i=>i.condition==="critical"),attention=[...inspectionMap.values()].filter(i=>i.condition==="attention");
 const unreadReplies=(reports??[]).filter(r=>{if(!r.advisor_reply||r.status==="closed"||!r.replied_at)return false;const seen=receiptMap.get(r.id);return !seen||!isAfter(seen,r.replied_at)});
 const totalArea=(fields??[]).reduce((sum,f)=>sum+Number(f.area_ha||0),0),name=profile?.full_name||"Gazdálkodó";
 const weatherByField=new Map<string,any[]>();
 for(const row of weather??[]){
  const group=weatherByField.get(row.field_id)||[];group.push(row);weatherByField.set(row.field_id,group);
 }
 const weatherSummary=new Map<string,{rain7:number;rain30:number;days7:number;days30:number;rainyDays7:number;rainyDays30:number;latest:any|null}>();
 for(const [fieldId,observations] of weatherByField){
  const totals=summarizeStationPrecipitation(observations);
  weatherSummary.set(fieldId,{...totals,latest:totals.recentMeasurements[0]||null});
 }

 const workItems:DailyWorkInput[]=[
  ...openTasks.filter(isActionablePortalTask).map(t=>({id:t.id,kind:"task" as const,title:t.title,dueAt:t.due_date,createdAt:t.created_at,priority:t.priority,status:t.status,farmId:t.farm_id,fieldId:t.field_id})),
  ...[...inspectionMap.values()].filter(i=>i.issue_status!=="resolved"&&(i.condition==="critical"||!!i.next_check_at)).map(i=>({id:i.id,kind:"inspection" as const,title:i.condition==="critical"?"Kritikus táblaállapot":"Visszaellenőrzés",dueAt:i.next_check_at,createdAt:i.inspected_at,condition:i.condition,status:i.issue_status,fieldId:i.field_id})),
  ...unreadReplies.map(r=>({id:r.id,kind:"report" as const,title:r.title,createdAt:r.replied_at||r.created_at,status:r.status,unread:true,fieldId:r.field_id}))
 ];
 const prioritized=prioritizeDailyWork(workItems).slice(0,4);
 const resume=selectResumeCards(openTasks,unreadReplies);

 const fieldCards=(fields??[]).map(f=>({field:f,inspection:inspectionMap.get(f.id),weather:weatherSummary.get(f.id)})).sort((a,b)=>{const rank=(v:string|undefined)=>v==="critical"?0:v==="attention"?1:v==="good"?2:3;return rank(a.inspection?.condition)-rank(b.inspection?.condition)||a.field.name.localeCompare(b.field.name,"hu")}).slice(0,3);
 const loc=(item:DailyWorkInput)=>item.fieldId?fieldMap.get(item.fieldId)?.name||"Földtábla":item.farmId?farmMap.get(item.farmId)?.name||"Gazdaság":"Gazdasági ügy";
 const href=(item:DailyWorkInput)=>item.kind==="report"?"/messages":item.kind==="inspection"&&item.fieldId?"/fields/"+item.fieldId:"/tasks?view=all#task-"+encodeURIComponent(item.id);
 const action=(item:DailyWorkInput)=>item.kind==="report"?"Üzenet":item.kind==="inspection"?"Szemle":"Feladat";
 const today=new Intl.DateTimeFormat("hu-HU",{timeZone:"Europe/Budapest",year:"numeric",month:"long",day:"numeric",weekday:"long"}).format(new Date());
 const attentionCount=critical.length+overdue.length+waitingReview.length+unreadReplies.length;
 const searchResults=query?[
  ...(fields??[]).filter(x=>[x.name,x.current_crop].some(v=>String(v||"").toLocaleLowerCase("hu-HU").includes(query))).slice(0,4).map(x=>({key:"field-"+x.id,title:x.name,meta:(x.current_crop||"Földtábla")+" · "+(x.area_ha?String(x.area_ha)+" ha":"terület"),href:"/fields/"+x.id,kind:"Tábla"})),
  ...openTasks.filter(x=>x.title.toLocaleLowerCase("hu-HU").includes(query)).slice(0,4).map(x=>({key:"task-"+x.id,title:x.title,meta:loc({id:x.id,kind:"task",title:x.title,farmId:x.farm_id,fieldId:x.field_id}),href:"/tasks?view=all#task-"+encodeURIComponent(x.id),kind:"Feladat"})),
  ...(reports??[]).filter(x=>x.title.toLocaleLowerCase("hu-HU").includes(query)).slice(0,4).map(x=>({key:"report-"+x.id,title:x.title,meta:fieldMap.get(x.field_id)?.name||"Gazdálkodói bejelentés",href:"/messages",kind:"Üzenet"}))
 ].slice(0,8):[];

 return <div className="app-shell farmer-app"><Sidebar active="dashboard" userName={name}/><main className={["dashboard",styles.page].join(" ")}>
  <FarmerTopbar userName={name} placeholder="Keresés táblák, feladatok és események között…" defaultQuery={q}/>

  <div className={styles.viewport}>
   {query&&<section className={styles.searchResults}><div className={styles.searchResultsHead}><strong>Keresési találatok</strong><Link href="/dashboard">Bezárás ×</Link></div>{searchResults.length?<div className={styles.searchResultsGrid}>{searchResults.map(r=><Link href={r.href} key={r.key}><span>{r.kind}</span><strong>{r.title}</strong><small>{r.meta}</small></Link>)}</div>:<div className={styles.searchEmpty}>Nincs találat erre: <b>{q}</b></div>}</section>}
   <section className={styles.hero} data-help-block="dashboard-alerts">
    <div>
     <div className={styles.heroTitleRow}><strong>Mai munkaközpont</strong><span>{today}</span></div>
     <h1>Ma <em>{attentionCount}</em> dolog igényel figyelmet</h1>
     <div className={styles.heroSignals}>
      <span className={critical.length?styles.signalCritical:styles.signalOk}>! <b>{critical.length}</b> kritikus tábla</span>
      <span className={overdue.length?styles.signalWarn:styles.signalOk}>◷ <b>{overdue.length}</b> lejárt feladat</span>
      <span className={waitingReview.length?styles.signalReview:styles.signalOk}>◉ <b>{waitingReview.length}</b> ellenőrzésre váró végrehajtás</span>
      {unreadReplies.length>0&&<span className={styles.signalInfo}>✉ <b>{unreadReplies.length}</b> új szakmai válasz</span>}
     </div>
     <div className={styles.heroActions}><Link className={styles.primaryCta} href="/daily-work">Mai munkám megnyitása <b>→</b></Link><Link className={styles.secondaryCta} href="/messages">Új bejelentés <b>+</b></Link></div>
    </div>
    <div className={styles.heroAside}><blockquote>„Jobb döntések.<br/>Eredményesebb gazdálkodás.”</blockquote><span className={styles.heroRule}/><small>{totalArea.toLocaleString("hu-HU",{maximumFractionDigits:2})} ha · {fields?.length??0} tábla</small></div>
   </section>

   <section className={styles.summaryGrid} data-help-block="dashboard-summary">
    <Link href="/fields" className={[styles.summaryCard,styles.summaryRed].join(" ")}><span className={styles.summaryIcon}><PortalMenuIcon symbol="!"/></span><div><small>Kritikus táblák</small><strong>{critical.length}</strong><p>{attention.length} további figyelmet igényel</p></div><b className={styles.cardArrow}>›</b></Link>
    <Link href="/tasks" className={[styles.summaryCard,styles.summaryOrange].join(" ")}><span className={styles.summaryIcon}><PortalMenuIcon symbol="◷"/></span><div><small>Lejárt feladatok</small><strong>{overdue.length}</strong><p>{openTasks.length} nyitott feladat összesen</p></div><b className={styles.cardArrow}>›</b></Link>
    <Link href="/tasks" className={[styles.summaryCard,styles.summaryGold].join(" ")}><span className={styles.summaryIcon}><PortalMenuIcon symbol="◉"/></span><div><small>Ellenőrzésre vár</small><strong>{waitingReview.length}</strong><p>Beküldött végrehajtások</p></div><b className={styles.cardArrow}>›</b></Link>
    <Link href="/messages" className={[styles.summaryCard,styles.summaryGreen].join(" ")}><span className={styles.summaryIcon}><PortalMenuIcon symbol="✉"/></span><div><small>Új szakmai válaszok</small><strong>{unreadReplies.length}</strong><p>Ténylegesen nem látott válaszok</p></div><b className={styles.cardArrow}>›</b></Link>
   </section>

   <section className={styles.commandGrid}>
    <article className={styles.panel}><div className={styles.panelHead}><div><h2>Folytasd innen</h2></div><Link href="/daily-work">Összes folyamat megtekintése →</Link></div><div className={styles.resumeGrid}>{resume.length?resume.map(item=><article className={styles.resumeCard} key={item.id}><div className={styles.resumeTitle}><span className={styles.resumeIcon}>♧</span><div><strong>{item.title}</strong><small>{item.meta}</small></div></div><div className={styles.progressMeta}><span className={styles.resumeStateLabel}>Aktuális állapot</span><b>{item.stage}</b></div><Link href={item.href}>{item.action} →</Link></article>):<div className={styles.emptyResume}><strong>Nincs félbehagyott munkafolyamat.</strong><span>Indíts új műveletet vagy ellenőrizd a mai prioritásokat.</span></div>}</div></article>
    <aside className={styles.guided}><div className={styles.guidedHead}><span className={styles.guidedMark}>◉</span><div><h2>Vezetett műveletek</h2><p>Lépésről lépésre, egyszerűen.</p></div></div><Link href="/operations"><span>✣</span><div><strong>Művelet rögzítése</strong><small>Vezetett rögzítési folyamat</small></div><b>›</b></Link><Link href="/messages"><span>✉</span><div><strong>Új bejelentés</strong><small>Szakmai jelzés küldése</small></div><b>›</b></Link><Link href="/dispatch"><span>↗</span><div><strong>Munka kiosztása</strong><small>Feladat, végrehajtó és gép</small></div><b>›</b></Link><Link href="/documents"><span>□</span><div><strong>Dokumentum kezelése</strong><small>Irat vagy bizonyíték kezelése</small></div><b>›</b></Link></aside>
   </section>

   <article className={[styles.panel,styles.priorityPanel].join(" ")}><div className={styles.panelHead}><div className={styles.sectionTitle}><span className={styles.sectionIcon}>✓</span><h2>Mai prioritások</h2></div><Link href="/daily-work">Összes teendő megtekintése →</Link></div><div className={styles.priorityHeader}><span>#</span><span>Prioritás</span><span>Feladat / Esemény</span><span>Helyszín / Ügyfél</span><span>Következő lépés</span></div><div className={styles.priorityList}>{prioritized.length?prioritized.map((item,index)=>{const tone=item.severity==="critical"?styles.priorityCritical:item.severity==="high"?styles.priorityHigh:styles.priorityNormal;return <Link className={styles.priorityRow} href={href(item)} key={item.kind+"-"+item.id}><span className={styles.priorityIndex}>{index+1}</span><span className={[styles.priorityBadge,tone].join(" ")}>{dailyWorkSeverityLabel(item.severity)}</span><div className={styles.priorityTask}><strong>{item.title}</strong><small>{item.reasons.join(" · ")||"Normál prioritás"}</small></div><div className={styles.priorityLocation}><strong>⌖ {loc(item)}</strong><small>{item.fieldId?"Földtábla":"Gazdasági ügy"}</small></div><span className={styles.priorityAction}>{action(item)} megnyitása →</span></Link>}):<div className={styles.emptyState}>Nincs kiemelt napi prioritás.</div>}</div></article>

   <article className={[styles.panel,styles.fieldPanel].join(" ")}><div className={styles.panelHead}><div className={styles.sectionTitle}><span className={styles.sectionIcon}>◇</span><h2>Táblák állapota</h2></div><Link href="/fields">Összes tábla megtekintése →</Link></div><div className={styles.fieldCards}>{fieldCards.length?fieldCards.map(({field,inspection,weather},index)=>{const tone=inspection?.condition==="critical"?styles.fieldCritical:inspection?.condition==="attention"?styles.fieldAttention:styles.fieldGood;return <Link href={"/fields/"+field.id} className={styles.fieldCard} key={field.id}><FieldMiniMap className={styles.fieldVisual} lat={field.center_lat} lng={field.center_lng} boundary={field.boundary_geojson} label={`${field.name} műholdképe és táblahatára`}/><div className={styles.fieldBody}><div className={styles.fieldTop}><div><strong>{field.name}</strong><small>{field.area_ha?String(field.area_ha)+" ha":"—"} · {field.current_crop||"Nincs kultúra"}</small></div><span className={tone}>{conditionLabel(inspection?.condition)}</span></div><dl><div><dt>7 nap csapadék</dt><dd>{weather?.days7?`${weather.rain7.toLocaleString("hu-HU",{maximumFractionDigits:1})} mm · ${weather.rainyDays7} esős nap (${weather.days7}/7 mért)`:"Nincs mérés"}</dd></div><div><dt>30 nap csapadék</dt><dd>{weather?.days30?`${weather.rain30.toLocaleString("hu-HU",{maximumFractionDigits:1})} mm · ${weather.rainyDays30} esős nap (${weather.days30}/30 mért)`:"Nincs mérés"}</dd></div><div><dt>Utolsó szemle</dt><dd>{d(inspection?.inspected_at)}</dd></div><div><dt>Forrás</dt><dd>{weather?.latest?"MÉRT · állomás · "+weather.latest.provider:"Nincs adat"}</dd></div></dl></div></Link>}):<div className={styles.emptyState}>Még nincs rögzített földtábla.</div>}</div></article>

   <section className={styles.lowerGrid}><article className={styles.panel}><div className={styles.panelHead}><div><h2>Gazdasági idővonal</h2></div><Link href="/timeline">Teljes idővonal →</Link></div><div className={styles.timeline}>{timeline?.length?timeline.map(e=><div className={styles.event} key={e.id}><time>{d(e.event_at||e.created_at)}</time><div><strong>{eventLabel(e.event_type)}</strong><p>{e.description||e.title}</p></div></div>):<div className={styles.emptyState}>Még nincs esemény.</div>}</div></article>
    <article className={styles.panel}><div className={styles.panelHead}><div><h2>Legutóbbi dokumentumok</h2></div><Link href="/documents">Összes →</Link></div><div className={styles.docs}>{documents?.length?documents.map(doc=><Link href="/documents" className={styles.doc} key={doc.id}><span>▤</span><div><strong>{doc.title}</strong><small>{d(doc.created_at)}{doc.file_size?" · "+(Number(doc.file_size)/1048576).toLocaleString("hu-HU",{maximumFractionDigits:1})+" MB":""}</small></div></Link>):<div className={styles.emptyState}>Még nincs feltöltött dokumentum.</div>}</div></article>
   </section>
  </div>
 </main></div>
}
