import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const rgb=hex=>hex.match(/../g).map(s=>parseInt(s,16)/255);
const lum=hex=>rgb(hex).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
test("shared role tokens have sufficient contrast on cream and surface",()=>{
 const css=read("app/role-design-system.css");
 const block=s=>css.slice(css.indexOf(s),css.indexOf("}",css.indexOf(s)));
 const base=block(".farmer-app,.agrar-role-ui{");
 const color=(s,t)=>s.match(new RegExp("--agrar-ui-"+t+":#([a-f0-9]{6})"))?.[1];
 for(const role of [base,block(".agrar-role-advisor{"),block(".agrar-role-system-admin{")]){
  for(const background of [color(base,"canvas"),color(base,"surface")]){
   assert.ok(ratio(color(role,"muted"),background)>=4.5,"muted text contrast");
   assert.ok(ratio(color(role,"focus"),background)>=3,"focus contrast");
  }
  assert.ok(ratio(color(role,"accent"),"ffffff")>=4.5,"accent button contrast");
 }
});
test("shared profile header uses role-appropriate labels and destinations",()=>{
 const top=read("components/FarmerTopbar.tsx"),profile=read("app/profile/page.tsx");
 assert.match(profile,/role=\{theme==="red"\?"system-admin":theme==="blue"\?"advisor":"farmer"\}/);
 assert.match(top,/\{role==="farmer"&&<form/);
 assert.match(top,/\{role==="advisor"&&<Link href="\/admin\/reports"/);
 assert.match(top,/\{role==="system-admin"&&<Link href="\/system-admin\/security"/);
 assert.match(top,/aria-label=\{\x60\$\{name\}/);
});
test("short viewport drawer and virtual tour are scrollable",()=>{
 const css=read("app/role-design-system.css");
 assert.match(css,/@media\(min-width:768px\) and \(max-height:780px\)/);
 assert.match(css,/\[data-portal-tour-welcome\]>div\{max-height:calc\(100dvh - 32px\);overflow-y:auto/);
 assert.match(read("components/ComprehensiveTour.tsx"),/data-portal-tour-welcome=""/);
});
