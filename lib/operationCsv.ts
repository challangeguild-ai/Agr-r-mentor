export const operationCsvHeaders=["Dátum","Gazdaság","Földtábla","Ország","Művelet","Munkafolyamat","Anyag / készítmény","Engedélyszám","Kultúra","Célkárosító / cél","Hatóanyag","Dózis","Dózis egység","Mennyiség","Mennyiség egység","Kezelt terület (ha)","Gép","Végrehajtó","Körülmények","Megjegyzés","Adatforrás mód"];
export function operationCsvCell(value:unknown):string{
 let s=String(value??"");
 // Spreadsheet formulas must never execute user-controlled names or notes.
 if(typeof value==="string"&&/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}
export function operationCsv(rows:readonly (readonly unknown[])[]):string{
 return "\uFEFF"+[operationCsvHeaders,...rows].map(row=>row.map(operationCsvCell).join(";")).join("\r\n");
}
