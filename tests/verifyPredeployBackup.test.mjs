import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {verifyPredeployBackup} from "../scripts/verify-predeploy-backup.mjs";
test("fresh backup verifies all five files, rejects tampering and stale history",async()=>{
 const root=await mkdtemp(join(tmpdir(),"agrar-backup-test-"));
 try{
 const now=Date.parse("2026-12-10T12:00:00Z");
 const files=[];
 for(const file of ["roles.sql","schema.sql","data.sql","history_schema.sql","history_data.sql"]){
 const data=Buffer.from("synthetic fixture "+file);
 await writeFile(join(root,file),data);
 files.push({file,bytes:data.length,sha256:createHash("sha256").update(data).digest("hex")});
 }
 const manifest={project_ref:"qkezhvtwirdsvhzjyvfi",captured_at_utc:"2026-12-10T11:00:00Z",production_modified:false,migration_history_included:true,files};
 await writeFile(join(root,"manifest.json"),JSON.stringify(manifest));
 assert.deepEqual(await verifyPredeployBackup(root,{now}),{verifiedFiles:5,restoreVerified:false,storageBytesVerified:false});
 await assert.rejects(verifyPredeployBackup(root,{now:now+48*3600_000}),/friss/);
 await writeFile(join(root,"history_data.sql"),"x".repeat(files[4].bytes));
 await assert.rejects(verifyPredeployBackup(root,{now}),/SHA-256/);
 }finally{await rm(root,{recursive:true,force:true})}
});
