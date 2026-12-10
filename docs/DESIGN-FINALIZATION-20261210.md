# Design finalization – 2026-12-10

A jóváhagyott arculat (zöld gazdálkodó, kék szaktanácsadó, bordó rendszeradmin, eredeti logó és mezőgazdasági fotó) változatlan. A közös navigációs geometria, 244 px oldalsáv, 44 px érintési cél, egységes SVG ikonok, szerepkörös aktív menüállapot, közös billentyűzetkezelés és mobilfiók-görgetés egységesítve. A gazdálkodó elfogadott mobil fejlécének görgetési viselkedése a minta; szaktanácsadó/admin felső fejléce is normál dokumentumfolyamban van, a szaktanácsadó alsó tab bar megszűnik, a súgó a menüből továbbra is elérhető. A farmerek saját keresése/profilja és a szerepkör-specifikus menüpontok, admin biztonsági jelzések megmaradnak. A három dashboard közös 4/2/1 oszlopos metrikarácsot, kártyaméreteket, és a szakmai szerephez illő hero tartalmat kapott.

## Még nem vizuálisan igazolt
- Bejelentkezett 1280/1440/1920 px desktop és 360/390/430 px mobil; hosszú nevek, 200% zoom, összes menüpont, térkép, wizard, táblázat, súgó, oktató túra, fókusz és billentyűzet.
- Az egyes aloldalak lokális CSS moduljai és Android Compose képernyők további összehangolása.
- A statikus tesztek és a Vercel build nem helyettesítik a bejelentkezett vizuális QA-t. Nincs éles telepítés vagy adatbázismódosítás.
