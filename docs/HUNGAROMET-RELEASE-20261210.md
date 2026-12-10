# HungaroMet – 2026-12-10 kiadási ellenőrzés

Az éles main ág vercel.json fájljában nincs időjárási cron, és az app/api/cron/weather-sync/route.ts sem található. Az egyesített fejlesztési ág tartalmazza mindkettőt, napi 10:30 UTC ütemezéssel. A 2026.11.23-i utolsó rögzített futás 7/7 táblát, 4 állomást és 315 mérést dolgozott fel; későbbi futás nem volt naplózva a 2026.12.10-i lekérdezéskor. Az adatbázis korábbi szüneteltetése további lehetséges ok, de nem bizonyított kizárólagos ok.

Kiadáskor: a teljes egyesített ág ellenőrzött éles telepítése, CRON_SECRET és admin kliens konfiguráció meglétének ellenőrzése értékek felfedése nélkül, kézi szinkron ellenőrzött környezetben, majd az éles időzítés és a mérési nap frissességének igazolása. A preview nem bizonyítja az automatikus időzítést. Az aktuális fejlesztési csomag nem indít szinkront és nem módosít éles adatot.
