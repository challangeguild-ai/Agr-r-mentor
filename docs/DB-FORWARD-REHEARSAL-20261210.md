# 2026-12-10 – adatbázis-kiadási előkészítés

Az élő ellenőrzésben a GPS RPC törzse egyezik az ellenőrzött forrással, de a capability marker nincs telepítve. A HU v2 guard és az attesztációs mező hiányzik. Három régi HU manuális műveletet nem szabad utólag igazoltnak jelölni. Öt korábbi migrációt nem szabad újrafuttatni, a GPS történeti hash eltér a marker miatt.

## Kötelező helyi sorrend

1. Friss, biztonságosan tárolt adatbázismentés: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/Backup-AgrarMentor-Predeploy.ps1`. Ellenőrizd mind az öt fájl SHA-256 lenyomatát és a manifestet; a migrációtörténet külön schema/data fájlban szerepel. A szkript nem titkosítja a fájlokat; titkosított meghajtó vagy tároló szükséges. a Storage objektumok bájtjait külön mentsd. Ne tölts fel SQL dumpot vagy titkokat a repositoryba.
2. A friss mentést állítsd vissza egy külön helyi Supabase Docker-adatbázisba, amelynek konténerneve pontosan `supabase_db_AgrarMentor-friss-proba`. A korábbi november 19-i mentés nem megfelelő ehhez a próbához. Ellenőrizd a helyi visszaállítás teljességét, a history_schema.sql és history_data.sql visszaállítását, az auth/storage egyedi RLS szabályait és triggerjeit is. A dumpok több külön olvasási műveletből készülnek; a végleges mentéshez írásmentes karbantartási ablak szükséges.
3. Node 22: `node scripts/rehearse-current-db.mjs`. Ez kizárólag a rögzített helyi Docker-konténert éri el. A GPS marker, a külön forward HU SQL-tervezet, a hét release gate, a rendszeradminisztrátori javítás atomi auditja és a korábbi műveleti sorok változatlansága egy visszagörgetett tranzakcióban ellenőrződik. Eltérő előállapot esetén megáll. A GPS RPC-t nem írja felül.
4. A sikeres helyi próba után külön, új forward migráció generálandó a CLI-val a GPS markerhez, a javított HU guardhoz (`scripts/sql/manual_hu_spraying_forward-draft.sql`) és a rendszeradminisztrátori javító RPC-hez; a történeti napló összehangolását külön jóvá kell hagyni. A helyi próba a három forrást együtt futtatja, szintetikus tesztfeladattal. Nem szabad automatikusan `db push`-t futtatni a régi fájlverziókon. A valós szerepkörös műveleti próbák és a kiadási audit továbbra is szükségesek.

Nincs éles írás, nincs új éles migráció, nincs GitHub Actions-függőség. A dokumentum és a script nem igazolja a mentés létét vagy a helyreállítás sikerét.

Az eredeti 20261120110000 migráció történeti Git-blobja helyreállítva. A plusz integritási védelem külön SQL-tervezetben van; a helyi próba ezt használja. A tervezetet még nem alkalmaztuk éles adatbázison.
