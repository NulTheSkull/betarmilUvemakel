"""Build the achievement groups from the original CBS 2025 locality workbook."""

import json
from pathlib import Path
import sys

from openpyxl import load_workbook


ROOT = Path(__file__).resolve().parents[1]
# CBS natural regions used for the game. The Haifa and Hadera regions include
# upland localities, so retain only their lowland localities in the coastal group.
COAST = {245, 246, 321, 411, 412, 421, 422, 432, 441, 442, 511, 512, 513, 611, 613, 614}
NEGEV = {621, 622, 623, 625, 626, 627}
LAKE_NEIGHBORS = {'אמנון', 'כחל', 'לבנים', 'חד-נס', 'כרכום', 'רמות'}
# Tekuma Directorate, published list of eligible communities, Aug 2024.
OTEF = set((
    'שדרות|אור הנר|איבים|ארז|גבים|כפר עזה|יכיני|מפלסים|נחל עוז|ניר עם|'
    'גברעם|זיקים|יד מרדכי|כרמייה|מבקיעים|נתיב העשרה|זמרת|כפר מימון|סעד|'
    'עלומים|שובה|שוקדה|תושייה|תקומה|אבשלום|בארי|דקל|חולית|יבול|ישע|יתד|'
    'כיסופים|כרם שלום|מבטחים|מגן|ניר יצחק|ניר עוז|נירים|סופה|עין השלושה|'
    'עין הבשור|עמיעוז|פרי גן|רעים|שדי אברהם|שלומית|תלמי יוסף'
).split('|'))


def build(workbook):
    book = load_workbook(workbook, read_only=True, data_only=True)
    try:
        rows = {r[1]: (r[7], r[21]) for r in book.worksheets[0].values if isinstance(r[1], int)}
    finally:
        book.close()
    source = (ROOT / 'data/cbs2025.js').read_text(encoding='utf-8')
    places = json.loads(source.split('=', 1)[1].strip().removesuffix(';'))
    groups = {name: [] for name in ('negev', 'kinneret', 'coast', 'otef')}
    missing = OTEF - {p['name'] for p in places}
    if missing:
        raise ValueError(f'Unknown Tekuma localities: {sorted(missing)}')
    for place in places:
        if place['region'] != 'israel':
            continue
        if not (place['iconic'] if place['type'] == 'קיבוץ' else place['population'] > 100):
            continue
        area, elevation = rows[place['cbsCode']]
        name = place['name']
        belongs = {
            'negev': area in NEGEV or name in OTEF,
            'kinneret': area == 221 or name in LAKE_NEIGHBORS,
            'coast': area in COAST or (area in (311, 324) and elevation is not None and elevation <= 120),
            'otef': name in OTEF,
        }
        for group, member in belongs.items():
            if member:
                groups[group].append(place['id'])

    output = ['// Generated from the CBS 2025 workbook by tools/build_achievement_regions.py.',
              'window.ATLAS_ACHIEVEMENT_REGIONS = {']
    for name, ids in groups.items():
        output.append(f'  {name}: [')
        ids.sort()
        for start in range(0, len(ids), 8):
            output.append('    ' + ', '.join(json.dumps(id_) for id_ in ids[start:start + 8]) + ',')
        output.append('  ],')
    output.append('};\n')
    (ROOT / 'data/achievement-regions.js').write_text('\n'.join(output), encoding='utf-8')
    print({name: len(ids) for name, ids in groups.items()})


if __name__ == '__main__':
    build(Path(sys.argv[1]))
