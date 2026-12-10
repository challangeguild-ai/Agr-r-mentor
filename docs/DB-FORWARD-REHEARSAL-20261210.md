# 2026-12-10 – adatbázis-kiadási előkészítés

Az élő ellenőrzésben a GPS RPC törzse egyezik az ellenőrzött forrással, de a capability marker nincs telepítve. A HU v2 guard és az attesztációs mező hiányzik. Három régi HU manuális műveletet nem szabad utólag igazoltnak jelölni. Öt korábbi migrációt nem szabad újrafuttatni, a GPS történeti hash eltér a marker miatt.

## Kötelező helyi sorrend

1. Friss, biztonságosan tárolt adatbázismentés: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/Backup-AgrarMentor-Predeploy.ps1`. Ellenőrizd a manifestet; a Storage objektumok bájtjait külön mentsd. Ne tölts fel SQL dumpot vagy titkokat a repositoryba.
2. A friss mentést állítsd vissza egy külön helyi Supabase Docker-adatbázisba, amelynek konténerneve pontosan `supabase_db_AgrarMentor-friss-proba`. A korábbi november 19-i mentés nem megfelelő ehhez a próbához. Ellenőrizd a helyi visszaállítás teljességét.
3. Node 22: `node scripts/rehearse-current-db.mjs`. Ez kizárólag a rögzített helyi Docker-konténert éri el. A GPS marker, a meglévő HU migráció, a hét release gate és a korábbi műveleti sorok változatlansága egy visszagörgetett tranzakcióban ellenőrződik. Eltérő előállapot esetén megáll. A GPS RPC-t nem írja felül.
4. A sikeres helyi próba után külön, új forward migráció generálandó a CLI-val a GPS markerhez; a HU meglévő migráció alkalmazását és a történeti napló összehangolását külön jóvá kell hagyni. Nem szabad automatikusan `db push`-t futtatni a régi fájlverziókon. A valós szerepkörös műveleti próbák és a kiadási audit továbbra is szükségesek.

Nincs éles írás, nincs új éles migráció, nincs GitHub Actions-függőség. A dokumentum és a script nem igazolja a mentés létét vagy a helyreállítás sikerét.
