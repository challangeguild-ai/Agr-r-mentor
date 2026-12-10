import test from "node:test";
import assert from "node:assert/strict";
import {operationCsv,operationCsvCell} from "../lib/operationCsv.ts";
test("operation CSV protects user-controlled formula fields without changing numeric values",()=>{
 for(const value of ["=SUM(1,2)","+cmd","-text","@name","  =1","\ttext"])assert.ok(operationCsvCell(value).startsWith("\"'"));
 assert.equal(operationCsvCell(-2),'"-2"');
 assert.equal(operationCsvCell('a;"b"'),'"a;""b"""');
 assert.ok(operationCsv([["2026-12-10","gazdaság"]]).startsWith("\uFEFF"));
});
