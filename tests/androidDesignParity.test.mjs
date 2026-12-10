import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const root="android/app/src/main/java/hu/agrarmentor/android/";
test("native accent, canvas and surface match the web design tokens",()=>{
 const css=read("app/role-design-system.css"), app=read(root+"ui/AgrarMentorApp.kt"), design=read(root+"ui/PortalDesign.kt");
 for(const [role,hex] of [["FARMER","12613F"],["ADVISOR","286F9C"],["SYSTEM_ADMIN","94323D"]]){
  assert.ok(css.includes("--agrar-ui-accent:#"+hex.toLowerCase()));
  assert.ok(app.includes("PortalRole."+role+"->PortalPalette(Color(0xFF"+hex+")"));
 }
 for(const [token,hex] of [["canvas","F5F3ED"],["surface","FFFDF8"]]){
  assert.ok(css.includes("--agrar-ui-"+token+":#"+hex.toLowerCase()));
  assert.ok(design.includes("Color(0xFF"+hex+")"));
 }
 assert.match(design,/val cardRadius=13\.dp/);
 assert.match(design,/val controlRadius=9\.dp/);
 assert.match(design,/val touch=48\.dp/);
 assert.match(app,/shapes=AgrarDesign\.shapes,typography=AgrarDesign\.typography/);
});
test("all roles retain the shared native navigation and adaptive hero",()=>{
 const app=read(root+"ui/AgrarMentorApp.kt"), design=read(root+"ui/PortalDesign.kt");
 assert.match(app,/bottomBar=\{RoleBottomBar\(role,route,colors/);
 assert.match(app,/portalRouteIcon\(destination\.route\)/);
 assert.match(design,/Modifier\.matchParentSize\(\)/);
 assert.match(design,/heightIn\(min=164\.dp\)/);
 assert.doesNotMatch(design,/height\(154\.dp\)/);
 assert.match(design,/minimumHeight=96\.dp/);
});
test("wizard presentation does not replace professional validation or proof submission",()=>{
 const wizard=read(root+"ui/OperationCreateDialog.kt"), proof=read(root+"ui/FieldTaskProofDialog.kt");
 assert.match(wizard,/PortalSteps\(listOf\("Alapadatok","Végrehajtási adatok","Gép és ellenőrzés"\),step\)/);
 assert.match(wizard,/error=validate\(\)/);
 assert.match(wizard,/repository\.create\(session,draft\)/);
 assert.match(wizard,/permitAcknowledged/);
 assert.match(proof,/position\?\.isFresh\(\)==true&&imageBytes!=null/);
 assert.match(proof,/repository\.submit\(session,FieldProofInput/);
});
