"use client";
import {useEffect,useState} from "react";

/** Common responsive drawer lifecycle, independent of role permissions. */
export function usePortalDrawer(id:string){
 const[open,setOpen]=useState(false);
 useEffect(()=>{
  if(!open)return;
  const media=window.matchMedia("(max-width:1199px)");
  if(!media.matches){setOpen(false);return}
  const drawer=document.getElementById(id);
  if(!drawer){setOpen(false);return}
  const launcher=document.querySelector<HTMLElement>('[aria-controls="'+id+'"]');
  const oldOverflow=document.body.style.overflow;
  document.body.style.overflow="hidden";
  const controls=()=>Array.from(drawer.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')).filter(el=>el.getClientRects().length>0);
  const frame=requestAnimationFrame(()=>controls()[0]?.focus());
  const resize=()=>{if(!media.matches)setOpen(false)};
  const keyboard=(event:KeyboardEvent)=>{
   if(event.key==="Escape"){event.preventDefault();setOpen(false);return}
   if(event.key!=="Tab")return;
   // The guided tour owns its controls above the drawer while it is active.
   if(document.querySelector("[data-portal-tour-controls]"))return;
   const items=controls(),first=items[0],last=items.at(-1);
   if(!first||!last){event.preventDefault();return}
   if(!drawer.contains(document.activeElement)){event.preventDefault();(event.shiftKey?last:first).focus()}
   else if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
  };
  media.addEventListener("change",resize);
  document.addEventListener("keydown",keyboard);
  return()=>{
   cancelAnimationFrame(frame);media.removeEventListener("change",resize);
   document.removeEventListener("keydown",keyboard);
   document.body.style.overflow=oldOverflow;
   if(media.matches&&(drawer.contains(document.activeElement)||document.activeElement===document.body))launcher?.focus({preventScroll:true});
  }
 },[open,id]);
 return {open,setOpen};
}
