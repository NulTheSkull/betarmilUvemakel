"""Import a normalized official locality export, WITHOUT guessing coordinates or population.
See data/README.md for the required CSV fields. This adapter expects already-normalized input,
not a raw CBS workbook, and is never called by the browser.
"""
import argparse,csv,json,math
from pathlib import Path

def load(path):
    rows=[]; ids=set(); years=set()
    with open(path,encoding='utf-8-sig',newline='') as f:
        reader=csv.DictReader(f)
        required={'id','name','lat','lon','population','type','founded','region','year','source'}
        if not required.issubset(reader.fieldnames or []): raise ValueError('Required columns: '+', '.join(sorted(required)))
        for i,r in enumerate(reader,2):
            try:
                key=r['id'].strip(); name=r['name'].strip(); lat=float(r['lat']);lon=float(r['lon']);pop=int(r['population']);year=int(r['year']);region=r['region'].strip();source=r['source'].strip();kind=r['type'].strip()
                if not key or key in ids or not name or not kind or not source.startswith('https://') or not 29.3<=lat<=33.5 or not 34.0<=lon<=36.0 or pop<0 or region not in ('israel','territories') or not 1900<=year<=2100: raise ValueError('invalid or duplicate locality')
                ids.add(key);years.add(year);rows.append(dict(id=key,name=name,lat=lat,lon=lon,population=pop,type=kind,founded=r['founded'].strip(),region=region,year=year,source=source,iconic=r.get('iconic','').strip().lower() in ('1','true','yes')))
            except (ValueError,TypeError) as e: raise ValueError(f'CSV line {i}: {e}') from e
    if not rows or len(years)!=1: raise ValueError('Input must contain one declared data year')
    return rows

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('csv');parser.add_argument('output');args=parser.parse_args();rows=load(args.csv)
    Path(args.output).write_text('window.SETTLEMENTS = '+json.dumps(rows,ensure_ascii=False,indent=2)+';\n',encoding='utf-8')
    print(f'Imported {len(rows)} localities, data year {rows[0]["year"]}; verify completeness before replacing the demo.')
