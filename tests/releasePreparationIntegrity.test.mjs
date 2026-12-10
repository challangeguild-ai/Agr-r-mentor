import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {buildRehearsal,isLocalDockerEndpoint} from "../scripts/rehearse-current-db.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("backup has a single complete history validation and manifest writer",()=>{
 const s=read("scripts/Backup-AgrarMentor-Predeploy.ps1");
 assert.equal((s.match(/\$manifest = \[ordered\]@\{/g)||[]).length,1);
 assert.equal((s.match(/\$fileChecks = @\(\)/g)||[]).length,1);
 assert.match(s,/FROM stdin;\\s\*\$' -or\r?\n\s+\$historyText -notmatch '20261119110000_verified_task_proof_rpc_guard'\)/);
 assert.match(s,/migration_history_included = \$true/);
 assert.match(s,/encrypted_by_script = \$false/);
 assert.match(s,/restore_verified = \$false/);
});
test("historical HU migration is immutable and rehearsal uses a separate draft",()=>{
 const path="supabase/migrations/20261120110000_manual_hu_spraying_log_guard.sql",bytes=Buffer.from(read(path));
 const blob=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
 assert.equal(blob,"b22a29d00f858c0aac0265cf8d15f67c89db7be2");
 assert.doesNotMatch(read(path),/guard_hu_manual_snapshot_integrity/);
 const sql=buildRehearsal(read);
 assert.match(sql,/create trigger guard_hu_manual_snapshot_integrity/);
 assert.match(sql,/^ROLLBACK;$/m);
});

test("rehearsal refuses remote Docker endpoints",()=>{
 for(const value of ["npipe:////./pipe/docker_engine","npipe:////./pipe/dockerDesktopLinuxEngine","unix:///var/run/docker.sock","unix:///home/test/.docker/desktop/docker.sock"])assert.equal(isLocalDockerEndpoint(value),true,value);
 for(const value of ["ssh://remote","tcp://127.0.0.1:2375","tcp://remote:2376","https://example.com","npipe:////remote/pipe/docker_engine","unix:///not-a-socket",undefined])assert.equal(isLocalDockerEndpoint(value),false,value);
});
