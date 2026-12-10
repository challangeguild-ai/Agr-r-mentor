import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {prepareNebihSnapshot} from "../lib/nebihSnapshot.ts";
const snapshot=readFileSync(new URL("../data/official/nebih/withdrawn_products.csv",import.meta.url),"utf8");
test("real versioned Nébih snapshot conservatively resolves duplicate permit names",()=>{
 const r=prepareNebihSnapshot(snapshot);
 assert.ok(r.sourceRows>=50);
 assert.equal(r.rows.length+r.sourceRows-r.rows.length,r.sourceRows);
 assert.equal(new Set(r.rows.map(x=>x.name.toLowerCase())).size,r.rows.length);
 assert.ok(r.rows.every(x=>x.regulatory_status!=="authorized"));
 assert.equal(r.rows.filter(x=>x.status_note.startsWith("Azonos névhez több engedélyrekord")).length,r.ambiguousNames);
 assert.ok(r.rows.filter(x=>x.status_note.startsWith("Azonos névhez több engedélyrekord")).every(x=>x.regulatory_status==="unknown"&&!x.grace_period_until&&!x.withdrawal_effective_at));
});
test("reject malformed or untrusted snapshots before any import",()=>{
 assert.throws(()=>prepareNebihSnapshot(snapshot.replace("country_code","country")),/fejléc/);
 assert.throws(()=>prepareNebihSnapshot(snapshot.replace(",HU,",",SK,")),/forrássor/);
 assert.throws(()=>prepareNebihSnapshot(snapshot.replace("https://portal.nebih.gov.hu/","https://invalid.example/")),/forrássor/);
 assert.throws(()=>prepareNebihSnapshot(snapshot+'\n"unclosed'),/idézőjel/);
 assert.throws(()=>prepareNebihSnapshot(snapshot.split(/\r?\n/).slice(0,3).join("\n")),/rekordszám/);
});
