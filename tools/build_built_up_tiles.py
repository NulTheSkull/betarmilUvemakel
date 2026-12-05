"""Tint the original atlas tiles with ESA WorldCover 2021 class 50."""

import argparse
from contextlib import ExitStack
import io
import json
import math
from pathlib import Path
import re
from zipfile import ZipFile

import numpy as np
from PIL import Image
import rasterio
from rasterio.enums import MergeAlg
from rasterio.features import rasterize
from rasterio.transform import Affine
from rasterio.windows import Window


ROOT = Path(__file__).resolve().parents[1]
CELLS_PER_DEGREE = 12000
INK = (157, 117, 93)


def read_config(name):
    return json.loads((ROOT / 'data' / name).read_text().split('=', 1)[1].strip().rstrip(';'))


def index_sources(folder, stack):
    sources = []
    for path in sorted(folder.glob('WorldCover-*.tif')):
        source = stack.enter_context(rasterio.open(path))
        if (source.crs.to_epsg() != 4326 or source.res != (1 / CELLS_PER_DEGREE,) * 2
                or source.transform.b != 0 or source.transform.d != 0):
            raise ValueError(f'Unexpected WorldCover grid: {path}')
        left = round(source.bounds.left * CELLS_PER_DEGREE)
        top = round(-source.bounds.top * CELLS_PER_DEGREE)
        sources.append((source, left, top))
    return sources


def israel_shapes(atlas):
    path = read_config('regions.js')['israel']
    # The atlas stores closed M/L rings. Use the same even-odd rule as Canvas.
    number = r'-?\d+(?:\.\d+)?'
    point = rf'({number}),({number})'
    rings = re.findall(rf'M{point}(?:L{number},{number}){{2,}}Z', path)
    segments = re.findall(r'M[^M]+Z', path)
    if not segments or len(rings) != len(segments) or ''.join(segments) != path:
        raise ValueError('Unexpected format for the atlas Israel mask')
    shapes = []
    for segment in segments:
        ring = [
            ((atlas['left'] + float(x) / atlas['xscale']) * CELLS_PER_DEGREE,
             (float(y) / atlas['yscale'] - atlas['top']) * CELLS_PER_DEGREE)
            for x, y in re.findall(point, segment)
        ]
        if ring[0] != ring[-1]:
            ring.append(ring[0])
        shapes.append({'type': 'Polygon', 'coordinates': [ring]})
    return shapes


def coverage(sources, israel, box, size):
    left, top, right, bottom = box
    x0, y0, x1, y1 = math.floor(left), math.floor(top), math.ceil(right), math.ceil(bottom)
    shape = (y1 - y0, x1 - x0)
    inside = rasterize(israel, out_shape=shape, transform=Affine.translation(x0, y0),
                       merge_alg=MergeAlg.add, dtype='uint8') % 2 != 0
    if not inside.any():
        return Image.new('L', size)
    mask = np.zeros(shape, dtype=np.uint8)
    covered = 0
    for source, sx, sy in sources:
        a, b = max(x0, sx), max(y0, sy)
        c, d = min(x1, sx + source.width), min(y1, sy + source.height)
        if a >= c or b >= d:
            continue
        native = source.read(1, window=Window(a - sx, b - sy, c - a, d - b))
        section = np.s_[b - y0:d - y0, a - x0:c - x0]
        mask[section] = ((native == 50) & inside[section]) * 255
        covered += (c - a) * (d - b)
    if covered != mask.size:
        raise ValueError(f'WorldCover source tiles do not fully cover {box}')
    # Average the binary built-up mask, rather than resampling class codes.
    return Image.fromarray(mask).resize(size, Image.Resampling.BOX,
                                        box=(left - x0, top - y0, right - x0, bottom - y0))


def build(archive, folder):
    atlas = read_config('map-regions.js')
    raster = read_config('raster-map.js')
    israel = israel_shapes(atlas)
    tile_size = raster['tileSize']
    with ExitStack() as stack:
        sources = index_sources(folder, stack)
        base = stack.enter_context(ZipFile(archive))
        prefix, = [name.removesuffix('data/raster-map.js') for name in base.namelist()
                   if name.endswith('/data/raster-map.js')]
        west = atlas['left'] + raster['x'] / atlas['xscale']
        north = atlas['top'] - raster['y'] / atlas['yscale']
        for level in raster['levels']:
            painted = 0
            dx = level['stepX'] / atlas['xscale']
            dy = level['stepY'] / atlas['yscale']
            for y in range(level['rows']):
                for x in range(level['cols']):
                    px, py = x * tile_size, y * tile_size
                    w = min(tile_size, level['nx'] - px)
                    h = min(tile_size, level['ny'] - py)
                    bounds = west + px * dx, py * dy - north, west + (px + w) * dx, (py + h) * dy - north
                    mask = coverage(sources, israel, tuple(v * CELLS_PER_DEGREE for v in bounds), (w, h))
                    name = f"assets/tiles/{level['meters']}/{x}_{y}.webp"
                    original = base.read(prefix + name)
                    target = ROOT / name
                    if not mask.getbbox():
                        target.write_bytes(original)
                        continue
                    with Image.open(io.BytesIO(original)) as image:
                        if image.size != (w, h):
                            raise ValueError(f'Unexpected atlas tile size: {name}')
                        # Make partial coverage readable at overview scale, with a cap for dense cores.
                        opacity = mask.point([round(76 * (i / 255) ** 0.65) for i in range(256)])
                        tinted = Image.composite(Image.new('RGB', (w, h), INK), image.convert('RGB'), opacity)
                        tinted.save(target, quality=82, method=4)
                    painted += 1
            print(f"{level['meters']} m: {painted} tinted tiles", flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('original_atlas_zip', type=Path)
    parser.add_argument('worldcover_folder', type=Path)
    args = parser.parse_args()
    build(args.original_atlas_zip, args.worldcover_folder)
