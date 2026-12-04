"""Build optional local multiresolution hillshade tiles from GeoTIFF DEMs.
Usage: python tools/build_relief.py /path/to/dem/*.tif
Dependencies: rasterio, numpy, Pillow. Input DEMs must have known CRS and vertical units in meters.
No downloads. The browser only requests packaged local image files.
"""
import argparse, json, math
from pathlib import Path
from contextlib import ExitStack
import numpy as np
from PIL import Image
import rasterio
from rasterio.warp import reproject, Resampling, transform_bounds
from rasterio.transform import from_bounds

ROOT=Path(__file__).resolve().parents[1]
TILE=256
METERS_PER_DEG=111200

def build(paths, bounds, levels, root=ROOT):
    atlas=json.loads((root/'data/map-regions.js').read_text().split('=',1)[1].strip().rstrip(';'))
    west,south,east,north=bounds
    xs,ys=atlas['xscale'],atlas['yscale']
    x=(west-atlas['left'])*xs; y=(atlas['top']-north)*ys
    manifest=dict(x=x,y=y,tileSize=TILE,levels=[])
    with ExitStack() as stack:
        sources=[]
        for p in paths:
            ds=stack.enter_context(rasterio.open(p))
            if not ds.crs: raise ValueError(f'No CRS: {p}')
            sources.append((ds,transform_bounds(ds.crs,'EPSG:4326',*ds.bounds)))
        for meters in sorted(levels,reverse=True):
            step=meters/METERS_PER_DEG*ys
            dx=step/xs;dy=step/ys
            cols=math.ceil((east-west)/(dx*TILE));rows=math.ceil((north-south)/(dy*TILE))
            out=root/'assets/relief'/str(meters);out.mkdir(parents=True,exist_ok=True)
            available=[]
            for r in range(rows):
                for c in range(cols):
                    l=west+c*dx*TILE; t=north-r*dy*TILE
                    # One extra sample on every edge avoids seams in the hillshade gradient.
                    b=(l-dx,t-(TILE+1)*dy,l+(TILE+1)*dx,t+dy)
                    z=np.full((TILE+2,TILE+2),np.nan,dtype='float32')
                    for ds,(sl,sb,sr,st) in sources:
                        if sr<=b[0] or sl>=b[2] or st<=b[1] or sb>=b[3]:continue
                        a=np.full_like(z,np.nan)
                        reproject(source=rasterio.band(ds,1),destination=a,src_transform=ds.transform,src_crs=ds.crs,src_nodata=ds.nodata,dst_transform=from_bounds(*b,TILE+2,TILE+2),dst_crs='EPSG:4326',dst_nodata=np.nan,resampling=Resampling.average if meters>=120 else Resampling.bilinear)
                        valid=np.isfinite(a);z[valid]=a[valid]
                    valid=np.isfinite(z[1:-1,1:-1])
                    if not valid.any():continue
                    # Neutral shading, transparent where the source has missing data.
                    gz=np.where(np.isfinite(z),z,0)
                    sy,sx=np.gradient(gz,meters,meters)
                    # North-west illumination, 45-degree elevation. Pale atlas-style contrast.
                    light=(1+.7071*sx-.7071*sy)/np.sqrt(2*(1+sx*sx+sy*sy))
                    shade=np.clip((light-.7071)*.23,-.13,.045)[1:-1,1:-1]
                    rgb=np.clip(np.array([238,230,205],dtype=float)[None,None,:]+shade[:,:,None]*255,0,255).astype('uint8')
                    alpha=(valid*255).astype('uint8');rgba=np.dstack((rgb,alpha))
                    Image.fromarray(rgba).save(out/f'{c}_{r}.png',optimize=True)
                    available.append(f'{c}_{r}')
            manifest['levels'].append(dict(meters=meters,step=step,cols=cols,rows=rows,available=available))
            print(f'{meters} m: {len(available)} tiles')
    manifest['levels']=[l for l in manifest['levels'] if l['available']]
    if not manifest['levels']:raise ValueError('No DEM coverage within requested bounds')
    (root/'data/relief.js').write_text('window.ATLAS_RELIEF = '+json.dumps(manifest,separators=(',',':'))+';\n')
    return manifest

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('dem',nargs='+',type=Path)
    p.add_argument('--bounds',nargs=4,type=float,default=[33.8,29.35,36.1,33.55],metavar=('W','S','E','N'))
    p.add_argument('--levels',nargs='+',type=int,default=[960,480,240,120,60,30])
    args=p.parse_args()
    build(args.dem,args.bounds,args.levels)
