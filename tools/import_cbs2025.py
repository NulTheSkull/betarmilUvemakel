"""Convert the original 2025 CBS workbook to the game dataset.
Requires artifact_tool and pyproj for development only. No browser dependencies.
The workbook uses 12-digit ITM metre pairs despite the intro's 10-digit description.
"""
import json, sys, hashlib
from pathlib import Path
from collections import Counter
from artifact_tool import Blob, SpreadsheetFile
from pyproj import Transformer
ROOT=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1]); wb=SpreadsheetFile.import_xlsx(Blob.load(str(source))); sheet=wb.worksheets.items[0]
rows=sheet.get_range('A1:AD2000').values
assert rows[0][12]=='סך הכל אוכלוסייה 2025' and rows[0][20]=='קואורדינטות'
transform=Transformer.from_crs(2039,4326,always_xy=True)
# Editorial selection of iconic kibbutzim; not a CBS classification.
iconic={57,62,79,130,147,315,358,273,885,256,89,82,397,694}
kind={310:'מושב',191:'מושב',320:'מושב שיתופי',192:'מושב שיתופי',330:'קיבוץ',193:'קיבוץ',340:'יישוב מוסדי',350:'יישוב כפרי',370:'יישוב קהילתי',440:'יישוב כפרי',450:'יישוב כפרי'}
# Preserve existing fact keys and stable IDs where they are used in tests/history.
alias={3000:'jerusalem',5000:'telaviv',4000:'haifa',8500:'ramla',62:'degania'}
result=[]; excluded=[]; codes=set()
for r in rows[1:]:
 if not isinstance(r[1],(int,float)): continue
 name,code,pop,coord=r[0],int(r[1]),r[12],r[20]
 if not isinstance(pop,(int,float)) or pop<=0 or not isinstance(coord,(int,float)) or len(str(int(coord)))!=12:
  excluded.append({'code':code,'name':name,'reason':'חסר אומדן אוכלוסייה או נקודת ציון תקפה'});continue
 c=str(int(coord)); x,y=int(c[:6]),int(c[6:]);lon,lat=transform.transform(x,y)
 if not (29.3<=lat<=33.6 and 34.0<=lon<=36.1):raise ValueError((name,coord,lat,lon))
 if code in codes:raise ValueError(('duplicate',code))
 codes.add(code); t=r[18]; municipal=r[9]; typ=kind.get(t,'יישוב')
 if r[8]==0:typ='עיר'
 elif r[8]==99:typ='מועצה מקומית'
 founded=r[17] if isinstance(r[17],(int,float)) else None
 result.append(dict(id=alias.get(code,f'cbs-{code:04d}'),cbsCode=code,name=name,lat=round(lat,6),lon=round(lon,6),population=int(pop),type=typ,municipal=municipal,localityTypeCode=t,founded=founded,foundedStatus=r[17] if isinstance(r[17],str) else None,region='territories' if r[3]==7 else 'israel',district=r[4],year=2025,source='הלמ״ס, קובץ יישובים 2025',iconic=code in iconic))
assert len(result)==1224 and len(excluded)==287
# Existing Palestinian/site demo coordinates are isolated and explicitly identified.
(ROOT/'data/cbs2025.js').write_text('window.CBS2025 = '+json.dumps(result,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
(ROOT/'data/import-report.json').write_text(json.dumps({'source':source.name,'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'year':2025,'included':len(result),'excluded':excluded,'regions':dict(Counter(r['region'] for r in result))},ensure_ascii=False,indent=2),encoding='utf-8')
print('Imported',len(result),Counter(r['region'] for r in result),'Excluded',len(excluded))
for limit in (50000,20000,5000,100):print(limit,sum(r['region']=='israel' and ((r['type']!='קיבוץ' and r['population']>limit) or (limit==100 and r['type']=='קיבוץ' and r['iconic'])) for r in result))
