"""Build the local small-scale atlas from bundled Basemap datasets.
Not a surveyed map: Golan game mask is provisional and boundaries are generalized.
Run with Python + matplotlib basemap + Pillow + numpy.
"""
from pathlib import Path
from mpl_toolkits.basemap import Basemap
from PIL import Image
import numpy as np, random, math
ROOT=Path(__file__).resolve().parents[1]
L,R,B,T=26,45,26.5,36.5
S=180; X=S*math.cos(math.radians(31.5)); W=(R-L)*X; H=(T-B)*S
m=Basemap(projection='cyl',llcrnrlon=L,llcrnrlat=B,urcrnrlon=R,urcrnrlat=T,resolution='i')
def pt(lon,lat):return ((lon-L)*X,(T-lat)*S)
def path(coords,close=True):return 'M'+' L'.join(f'{x:.2f},{y:.2f}' for x,y in (pt(*p) for p in coords))+(' Z' if close else '')
land=[]; lakes=[]
for (xs,ys),typ in zip(m.coastpolygons,m.coastpolygontypes):
 (land if typ==1 else lakes).append(path(zip(xs,ys)))
# Approximate game regions for the design prototype; not official boundaries.
israel=[(35.10,33.08),(35.21,33.09),(35.42,33.23),(35.53,33.27),(35.57,33.30),(35.61,33.18),(35.67,33.25),(35.76,33.28),(35.85,33.15),(35.81,32.96),(35.74,32.80),(35.65,32.68),(35.58,32.69),(35.56,32.42),(35.55,32.0),(35.47,31.76),(35.47,31.45),(35.39,31.15),(35.30,30.78),(35.19,30.37),(35.05,29.95),(34.96,29.55),(34.90,29.49),(34.30,30.42),(34.24,30.80),(34.19,31.22),(34.26,31.31),(34.48,31.59),(34.56,31.67),(34.68,31.94),(34.75,32.12),(34.83,32.34),(34.88,32.58),(34.94,32.76),(35.03,32.82),(35.08,32.93)]
wb=[(35.56,32.39),(35.35,32.45),(35.20,32.55),(35.04,32.49),(35.03,32.25),(34.99,32.16),(35.05,32.03),(34.98,31.88),(35.11,31.82),(35.22,31.75),(35.16,31.69),(35.05,31.59),(34.95,31.44),(35.02,31.35),(35.17,31.37),(35.30,31.47),(35.47,31.49),(35.49,31.77),(35.56,32.05)]
gaza=[(34.22,31.22),(34.30,31.28),(34.37,31.42),(34.51,31.54),(34.56,31.59),(34.51,31.60),(34.42,31.52),(34.34,31.40),(34.26,31.31)]
# Real, locally installed small-scale cartography. No procedural vegetation.
# The boundary data is generalized and may be historical. Golan remains a provisional game mask.
from mpl_toolkits import basemap_data
import base64, io
from PIL import ImageOps
segments,_=m._readboundarydata('countries')
# The installed DCW-derived boundary segments include the 1949 armistice lines.
# Indices are specific to this data version and viewport.
assert len(segments[4])==39 and len(segments[18])==18 and len(segments[9])==12
wb=list(segments[4][6:30])+list(segments[3][:21])+list(reversed(segments[18]))
gaza=list(segments[9])+[(34.49,31.65),(34.10,31.33),(34.16,31.22)]
# Egypt and Arava boundaries from the installed dataset; north/east Golan outline is still provisional.
israel=list(segments[16][:16])+[(35.67,33.25),(35.76,33.28),(35.85,33.15),(35.81,32.96),(35.74,32.80),(35.6441,32.69)]+list(segments[4][1:7])+list(segments[18])+list(segments[3][21:])+list(reversed(segments[2]))+[(34.05,31.32),(34.05,33.10)]
# Source raster: Basemap's bundled global shaded relief, at 2 arcminutes per pixel.
source=Image.open(Path(basemap_data.__path__[0])/'shadedrelief.jpg').convert('RGB')
ww,hh=source.size
crop=source.crop((round((L+180)/360*ww),round((90-T)/180*hh),round((R+180)/360*ww),round((90-B)/180*hh)))
a=np.asarray(crop,dtype=float)/255
lum=a@np.array([.299,.587,.114]); shade=np.clip((lum-.76)*.23,-.10,.035)
# Recolor only by the raster's existing green signal, not invented patches.
green=np.clip((a[:,:,1]-a[:,:,0]+.025)*2,0,.30)
base=np.array([.94,.905,.80]); veg=np.array([.65,.70,.53]); rgb=(base+(veg-base)*green[:,:,None]+shade[:,:,None]).clip(0,1)
buf=io.BytesIO();Image.fromarray((rgb*255).astype('uint8')).save(buf,format='PNG');relief=base64.b64encode(buf.getvalue()).decode('ascii')
river_segs,_=m._readboundarydata('rivers'); rivers=[path(seg,False) for seg in river_segs if len(seg)>1]
borders=[path(seg,False) for seg in segments if len(seg)>1]
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<defs><clipPath id="land">{''.join(f'<path d="{d}"/>' for d in land)}</clipPath></defs>
<rect width="100%" height="100%" fill="#8da5a4"/>
<g fill="#eee6cd">{''.join(f'<path d="{d}"/>' for d in land)}</g>
<image xlink:href="data:image/png;base64,{relief}" x="0" y="0" width="{W}" height="{H}" preserveAspectRatio="none" clip-path="url(#land)"/>
</svg>'''
lines=f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs><clipPath id="land">{''.join(f'<path d="{d}"/>' for d in land)}</clipPath></defs>
<g clip-path="url(#land)" fill="none" stroke="#778c8a" stroke-width=".7" opacity=".75">{''.join(f'<path d="{d}"/>' for d in rivers)}</g>
<g fill="none" stroke="#79684f" stroke-width=".75" stroke-opacity=".7">{''.join(f'<path d="{d}"/>' for d in borders)}</g>
<g fill="#8da5a4" stroke="#687b75" stroke-width=".8">{''.join(f'<path d="{d}"/>' for d in lakes)}</g>
<g fill="none" stroke="#687b75" stroke-width=".9">{''.join(f'<path d="{d}"/>' for d in land)}</g>
</svg>'''
(ROOT/'assets/map.svg').write_text(svg)
(ROOT/'assets/map-lines.svg').write_text(lines)
import json
(ROOT/'data/map-regions.js').write_text('window.ATLAS = '+json.dumps(dict(left=L,top=T,xscale=X,yscale=S,width=W,height=H,israel=path(israel),westBank=path(wb),gaza=path(gaza),land=" ".join(land),lakes=" ".join(lakes)))+';\n')
# Tiny tiled, neutral paper grain. Low opacity is controlled by CSS.
a=np.random.default_rng(42).integers(0,256,(180,180),dtype=np.uint8); Image.fromarray(a).save(ROOT/'assets/grain.png')
