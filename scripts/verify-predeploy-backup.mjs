// Read-only integrity check for the five files of the fresh local backup.
import {createHash} from "node:crypto";
import {createReadStream} from "node:fs";
import {readFile,lstat,realpath} from "node:fs/promises";
import {resolve,dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
const expected=["roles.sql","schema.sql","data.sql","history_schema.sql","history_data.sql"];
export async function verifyPredeployBackup(directory,{now=Date.now(),maxAgeHours=24}={}){
 const root=await realpath(directory);
 const manifest=JSON.parse((await readFile(join(root,"manifest.json"),"utf8")).replace(/^\uFEFF/,""));
 if(manifest.project_ref!=="qkezhvtwirdsvhzjyvfi"||manifest.production_modified!==false||manifest.migration_history_included!==true)
 throw Error("A mentés nem a jóváhagyott projekthez tartozik, vagy hiányzik a migrációtörténet.");
 const time=Date.parse(manifest.captured_at_utc);
 if(!Number.isFinite(time)||time>now+60_000||now-time>maxAgeHours*3600_000)throw Error("A mentés időpontja hibás vagy nem elég friss.");
 const files=manifest.files;
 if(!Array.isArray(files)||files.length!==expected.length||new Set(files.map(f=>f.file)).size!==expected.length||!expected.every(name=>files.some(f=>f.file===name)))throw Error("A mentési fájllista hiányos.");
 for(const file of files){
  const path=join(root,file.file),info=await lstat(path);
  if(!info.isFile()||info.isSymbolicLink()||!Number.isSafeInteger(file.bytes)||file.bytes<=0||info.size!==file.bytes||!/^[a-f0-9]{64}$/i.test(file.sha256??""))throw Error("Hibás fájlméret vagy metaadat: "+file.file);
  const digest=createHash("sha256");
  for await(const chunk of createReadStream(path))digest.update(chunk);
  if(digest.digest("hex")!==file.sha256.toLowerCase())throw Error("SHA-256 eltérés: "+file.file);
 }
 return {verifiedFiles:expected.length,restoreVerified:false,storageBytesVerified:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
 if(process.argv.length!==3)throw Error("Használat: node scripts/verify-predeploy-backup.mjs <mentési mappa>");
 const result=await verifyPredeployBackup(process.argv[2]);
 console.log("BACKUP_INTEGRITY_PASS: "+result.verifiedFiles+" fájl; visszaállítás és Storage-fájlok külön ellenőrzendők.");
 }catch(error){console.error(error.message);process.exitCode=1}
}
