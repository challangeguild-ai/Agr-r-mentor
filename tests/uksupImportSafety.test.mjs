import test from "node:test";
import assert from "node:assert/strict";
import {carryUksupIdentity,officialUksupUrl,fetchOfficialUksup,assertUksupProgress} from "../lib/uksupImportSafety.ts";
test("product identity cannot inherit a different product's permit or ingredient",()=>{
 const carry={};
 const first={name:"A",authorization_number:"123",ingredient:"X",crop:"wheat"};
 assert.equal(carryUksupIdentity(first,carry),true);
 const continuation={crop:"corn"};
 assert.equal(carryUksupIdentity(continuation,carry),true);
 assert.equal(continuation.authorization_number,"123");
 const next={name:"B",crop:"wheat"};
 assert.equal(carryUksupIdentity(next,carry),false);
 assert.equal(next.authorization_number,undefined);
 assert.equal(next.ingredient,undefined);
 const newPermit={name:"B",authorization_number:"456",crop:"corn"};
 assert.equal(carryUksupIdentity(newPermit,carry),true);
 assert.equal(carryUksupIdentity({},carry),false);
 assert.equal(carryUksupIdentity({crop:"wheat"},carry),false);
});
test("official HTTPS origin only, including redirects",async()=>{
 assert.equal(officialUksupUrl("/a.xlsx","https://www.uksup.sk"),"https://www.uksup.sk/a.xlsx");
 for(const u of ["http://www.uksup.sk/a","https://www.uksup.sk.evil.example/a","https://www.uksup.sk@evil.example/a","https://www.uksup.sk:123/a","https://localhost/a"])assert.throws(()=>officialUksupUrl(u),/URL/);
 let requests=0;
 await assert.rejects(fetchOfficialUksup("https://www.uksup.sk/a",{},async()=>{requests++;return new Response(null,{status:302,headers:{location:"https://evil.example/x"}})}),/URL/);
 assert.equal(requests,1);
});
test("incomplete or invalid progress must not display success",()=>{
 assert.doesNotThrow(()=>assertUksupProgress({status:"completed",done:true,total_rows:100,processed_rows:100}));
 assert.throws(()=>assertUksupProgress({status:"completed",done:true,total_rows:100,processed_rows:50}),/Hiányos/);
 assert.throws(()=>assertUksupProgress({done:true,total_rows:0,processed_rows:0}),/számláló/);
});
