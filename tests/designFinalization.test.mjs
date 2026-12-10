import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("all role drawers share geometry, icon and focus contract without removing tour routes",()=>{
 const css=read("app/role-design-system.css");
 assert.match(css,/--agrar-ui-sidebar-width:244px/);
 assert.match(css,/--agrar-ui-menu-font:13px/);
 assert.match(css,/--agrar-ui-menu-height:44px/);
 assert.match(css,/\[data-portal-drawer\]\[data-open="true"\]\{visibility:visible\}/);
 for(const [name,role] of [["Sidebar","farmer"],["AdvisorSidebar","advisor"],["SystemAdminSidebar","system-admin"]]){
 const source=read("components/"+name+".tsx");
 assert.ok(source.includes('data-portal-drawer="'+role+'" data-open={open}'));
 assert.match(source,/usePortalDrawer\("/);
 assert.match(source,/<PortalMenuIcon symbol=\{icon\}\/>/);
 assert.match(source,/aria-current=/);
 assert.match(source,/data-portal-nav=""/);
 assert.doesNotMatch(source,/<nav className=\{styles\.mobileNav\}/);
 }
 const hook=read("components/usePortalDrawer.ts");
 assert.match(hook,/document\.body\.style\.overflow="hidden"/);
 assert.match(hook,/event\.key!=="Tab"/);
 assert.match(hook,/document\.body\.style\.overflow=oldOverflow/);
});
test("role dashboard metrics use the same responsive column and size tokens",()=>{
 for(const file of ["app/dashboard/dashboard.module.css","app/admin/admin-dashboard.module.css","app/system-admin/system-admin-dashboard.module.css"]){
 const css=read(file);
 assert.match(css,/repeat\(var\(--agrar-ui-metric-columns\),minmax\(0,1fr\)\)/);
 assert.match(css,/min-height:var\(--agrar-ui-metric-height\)/);
 assert.match(css,/width:var\(--agrar-ui-metric-icon\)/);
 }
 assert.match(read("app/admin/page.tsx"),/Mai szakmai munkaközpont/);
});
test("mobile headers scroll and do not reserve former fixed-bar space",()=>{
 const css=read("app/role-design-system.css");
 assert.match(css,/\[data-portal-mobile-header\]\{\s*position:relative/);
 assert.match(css,/\[data-portal-launch\]\{position:absolute!important/);
 for(const file of ["app/admin/AdminLayout.module.css","app/system-admin/SystemAdminLayout.module.css","app/admin/admin-dashboard.module.css","app/system-admin/system-admin-dashboard.module.css"]){
 assert.doesNotMatch(read(file),/padding:70px 12px 86px/);
 }
 assert.match(read("components/FarmerTopbar.module.css"),/position:relative;top:auto;gap:6px/);
});

test("dashboard icons and tour retain the shared visual language",()=>{
 for(const path of ["app/dashboard/page.tsx","app/admin/page.tsx","app/system-admin/page.tsx"])assert.match(read(path),/<PortalMenuIcon symbol=/);
 assert.match(read("app/system-admin/page.tsx"),/cards\.slice\(0,4\)/);
 assert.match(read("components/ComprehensiveTour.tsx"),/data-portal-tour-controls/);
 assert.match(read("components/usePortalDrawer.ts"),/data-portal-tour-controls/);
});
