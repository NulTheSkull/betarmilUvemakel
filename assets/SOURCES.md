# מקורות המפה — 0.5

- Basemap-data 2.0.0: https://pypi.org/project/basemap-data/2.0.0/ . קווי חוף, אגמים, נהרות וגבולות מוכללים, לפי תיעוד החבילה נגזרו מ־GSHHG 2.3.6: https://www.soest.hawaii.edu/pwessel/gshhg/ . רישיון LGPL-3.0-or-later; ראו COPYING.LESSER ו־COPYING.
- תבליט: shadedrelief.jpg מתוך Basemap-data 2.0.0, רישיון MIT לפי תיעוד החבילה (LICENSE.mit). חיתוך אזורי וצביעה מחדש בשמנת וירוק מתוך הצבעים הקיימים ברסטר. התבליט ברזולוציה עולמית של כ־2 דקות קשת (~3–4 ק״מ לפיקסל), לא מודל גובה מפורט. אין שכבת צמחייה מדודה בנפרד.
- מסכות אזורי המשחק נגזרו בחלקן מקווי הגבול המוכללים; מסכת הגולן נותרה משוערת. אינן גבולות מדיניים מאומתים ל־2026 ואינן מקור לקביעה משפטית. אין עדיין שכבת כבישים או נתונים מקומיים מפורטים.
- המפה מקומית לחלוטין; לא נשלחות בקשות אריחים או API. קוד הבנייה: tools/build_map.py. שחזור המקורות דורש את גרסת basemap-data האמורה.
- מאגר העובדות: data/facts.js, עם קישור למקור של כל עובדה. מאגר היישובים: data/cbs2025.js מבוסס על הלמ״ס 2025; data/settlements.js מוסיף רשומות הדגמה מסומנות.

- שכבות DEM מפורטות אינן כלולות בגרסה 0.5. כשייובאו יש להוסיף את פרטי הרישיון והייחוס של המקור.


## v0.6
OpenStreetMap / Geofabrik (2026-11-30), ODbL 1.0, https://www.openstreetmap.org/copyright. Extracted vector layers and OSM place records distributed in data/. Copernicus GLO-30 source provided by user; derived hillshade WebP assets. See README for source terms and limits. Local WAVs are original synthetic Foley designs.


## v0.7
Raster atlas produced from the v0.6 Copernicus relief and supplied Geofabrik OSM data. See root README for simplified features and attribution.

## v0.8
Local 512px raster tiles derived from validated v0.6 Copernicus hillshade assets and the supplied Geofabrik OSM layers (2026-11-30). Boundary masks and site locations are OSM-derived. See README for limits and attribution.
- Ashdod coastline refinement uses © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright), from an Overpass coastline extract with the OSM base timestamp 2026-06-01.
- Hadera and Haifa coastline refinements trace the water boundary from the terrestris OpenStreetMap WMS (https://terrestris.de/produkte/free-osm-wms/). © OpenStreetMap contributors, ODbL 1.0. The coastlines are generalized for the atlas.
