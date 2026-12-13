"""Resample a USGS 3DEP bare-earth GeoTIFF onto the game's Manhattan grid.
Run from the project root with Python, Pillow, NumPy, SciPy and Shapely.
"""
import base64
import hashlib
import json
from pathlib import Path
import sys
import urllib.parse
import urllib.request

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, median_filter
from shapely import Polygon, contains_xy

SERVICE = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'
PARAMETERS = dict(bbox='-74.06,40.67,-73.90,40.84', bboxSR=4326, imageSR=4326,
                  size='1600,2125', format='tiff', pixelType='F32',
                  interpolation='RSP_BilinearInterpolation', adjustAspectRatio='false',
                  compression='LZ77', f='image')


def coordinates(x, y):
    # Invert the continuous part of districts.py. Individual intersections
    # were snapped to lanes; keep the landscape continuous across them.
    side = (x - 4800) / np.where(x < 4800, 4.235, 4.5)
    y = np.where(y < -5600, -5600 + (y + 5600) / .516, y)
    north = (7700 - y) / np.where(y < 7700, 8.668, 5.25)
    norm = .8747**2 + .4847**2
    lon = -73.981823738617 + (side * .8747 + north * .4847) / (84450 * norm)
    lat = 40.752205375223 + (north * .8747 - side * .4847) / (111060 * norm)
    return lon, lat


def compile_grid(path):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(SERVICE + '?' + urllib.parse.urlencode(PARAMETERS), path)
    with Image.open(path) as image:
        dx, dy, _ = image.tag_v2[33550]
        west, north = image.tag_v2[33922][3:5]
        dem = np.asarray(image, dtype=float)
    if not np.isfinite(dem).all() or dem.min() < -100 or dem.max() > 200:
        raise ValueError('Expected bare-earth heights in meters covering NYC')
    # Median rejects isolated excavation pits. Smooth over roughly half a
    # short block to avoid jumps at driveways, cuts and building pads.
    dem = gaussian_filter(median_filter(dem, 3), 4.5)
    step = 80
    y, x = np.mgrid[-24800:42001:step, -5200:16801:step]
    coords = json.loads(Path('src/districts.json').read_text())['shores'][0]
    island = Polygon(np.reshape(coords, (-1, 2)))
    mask = contains_xy(island, x, np.maximum(y, -23870))
    lon, lat = coordinates(x, y)
    pixels = [(north - lat) / dy - .5, (lon - west) / dx - .5]
    if any(v[mask].min() < 0 or v[mask].max() >= n for v, n in zip(pixels, dem.shape)):
        raise ValueError('DEM does not cover the island')
    meters = map_coordinates(dem, pixels, order=1)
    meters[~mask] = 0
    # Quantize to quarter meters and omit empty river cells at either end.
    if meters.max() >= 64:
        raise ValueError('Height exceeds encoding range')
    grid = np.rint(np.maximum(0, meters) * 4).astype('uint8')
    packed = []
    for row in grid:
        start = int(np.argmax(row > 0))
        data = np.trim_zeros(row[start:], 'b')
        packed.append([start, base64.b64encode(data).decode('ascii')])
    output = dict(left=int(x.min()), top=int(y.min()), pitch=step,
                  width=x.shape[1], rows=packed, sha256=hashlib.sha256(path.read_bytes()).hexdigest())
    Path('src/elevation.json').write_text(json.dumps(output, separators=(',', ':')))
    print('Manhattan elevation range (m)', np.percentile(meters[mask], [0, 5, 50, 95, 100]))
    print('Reservoir datum (m)', np.median(meters[(x>2400)&(x<4000)&(y>-17600)&(y<-16400)]))


if __name__ == '__main__':
    compile_grid(Path(sys.argv[1] if len(sys.argv)>1 else '.cache/manhattan-3dep.tif'))
