# Agrár Mentor 2.1 – egységes kiadási kapu (2026-12-10)

Fejlesztési ág: dev/agrarmentor-local-20261210. Az éles main ág és adatbázis módosítása nincs engedélyezve pusztán a preview build alapján.

## Kötelező bizonyítékok

| Kapu | Igazolás |
|---|---|
| Web | Az aktuális commit Vercel preview build és npm test eredménye |
| Mentés | Friss öt fájlos dump, ellenőrzött SHA-256, külön tárolófájl-mentés, titkosított tárolás |
| Helyi helyreállítás | Elkülönített Docker adatbázis, migrációtörténettel és egyedi auth/storage szabályokkal |
| Forward migráció | GPS marker, HU guard, admin javító RPC egy visszagörgetett próbában |
| Jogosultság | Három szerepkörös pozitív és negatív műveleti próbák; a 43 RLS-es tábla önmagában nem elegendő |
| Android | Helyi unit test, lint, assembleDebug, APK hash, valós készülékes MFA/GPS/fotó teszt |
| Kiadás | Új CLI-val generált, ellenőrzött forward migráció; éles visszaellenőrzés; védett telepítés |

## Helyi sorrend

1. A mentést titkosított meghajtóra készítsd az írásmentes karbantartási ablakban. `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/Backup-AgrarMentor-Predeploy.ps1 -DestinationRoot <titkosított-mappa>`
2. `node scripts/verify-predeploy-backup.mjs "<új mentési mappa>"`. Ez csak a fájlokat ellenőrzi, a visszaállíthatóságot nem.
3. A friss mentést állítsd helyre a dokumentált külön helyi konténerben: [DB-FORWARD-REHEARSAL-20261210.md](DB-FORWARD-REHEARSAL-20261210.md).
4. `node scripts/rehearse-current-db.mjs`. Csak a helyi konténeren fut, a próba végén rollback kötelező.
5. Android Studio SDK/JDK és a már jóváhagyott nyilvános klienskonfiguráció beállítása után: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/Build-AgrarMentor-AndroidLocal.ps1`. Éles szolgáltatói kulcs tilos az APK-ban.
6. A PASS naplókat ellenőrizd. Az Android helyi teszt APK nem aláírt végleges release. Az éles migráció és telepítés külön döntés; a régi migrációk tömeges újrafuttatása tilos.

Hivatkozás: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore (a migrációtörténet külön exportja és az auth/storage egyedi sémaelemek kezelése).

## 2026-12-10 élő olvasási audit

A korábbi 7 adatbáziskapuból 3 PASS, 4 blokkolt (GPS marker, HU attesztáció, HU v2 marker és HU trigger). Az admin javító RPC még nincs telepítve. A public séma 43/43 normál tábláján aktív az RLS; ez nem funkcionális jogosultságigazolás. Az éles oldalt és adatbázist nem módosítottuk. Nincs Actions-futtatás.
