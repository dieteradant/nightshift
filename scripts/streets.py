"""Bake the expanded city's shared curb outlines and clear road sections.
Run after districts.py with Shapely 2.x. Coordinates are in game units.
"""
from pathlib import Path
import json
import math
from collections import Counter
from shapely import LineString, STRtree, union_all, get_parts
from shapely.geometry.polygon import orient

root = Path(__file__).resolve().parents[1] / 'src'
roads = json.loads((root / 'districts.json').read_text())['roads']
ends = Counter()
lanes = []
for x, y, u, v, w, _ in roads:
    ends[x, y] += 1
    ends[u, v] += 1
    lanes.append(LineString([(x, y), (u, v)]).buffer(w, quad_segs=6))

# Merge all approaches before rounding the inside corners. Closing the
# narrow wedges at forks leaves room for a continuous sidewalk and curb.
surface = union_all(lanes).buffer(15, quad_segs=4).buffer(-15, quad_segs=4)
rings = []
for poly in get_parts(surface.simplify(1.2)):
    poly = orient(poly)
    for edge in [poly.exterior, *poly.interiors]:
        rings.append([round(n) for pt in list(edge.coords)[:-1] for n in pt])

# Probe just beyond both curbs, in the local coordinates of each road.
# Short links, acute forks and offset T-junctions can overlap several
# other approaches. A crosswalk only fits once *both* sides are clear.
tree = STRtree(lanes)
sections = []
for i, (x, y, u, v, w, _) in enumerate(roads):
    length = math.hypot(u-x, v-y)
    dx, dy = (u-x)/length, (v-y)/length
    blocked = []
    divided = []
    for sign in (-1, 1):
        side = sign * (w+5)
        a, b = x-dy*side, y+dx*side
        probe = LineString([(a, b), (u-dy*side, v+dx*side)])
        for k in tree.query(probe, predicate='intersects'):
            if k == i:
                continue
            overlap = probe.intersection(lanes[k])
            t = [(px-a)*dx+(py-b)*dy for px, py in overlap.coords]
            ox, oy, ex, ey, _, name = roads[k]
            parallel = abs(dx*(ey-oy) - dy*(ex-ox)) < 0.16 * math.hypot(ex-ox, ey-oy)
            if parallel and max(t)-min(t) > 85 and name == roads[i][5]:
                # On a divided avenue the far curb belongs to the other
                # carriageway. Retain the outer sidewalk of each side.
                divided.append((min(t), max(t), -sign))
            else:
                blocked.append((min(t)-12, max(t)+12))
    runs = []
    start = 0
    for lo, hi in sorted(blocked) + [(length, length)]:
        first, last = math.ceil(start), math.floor(lo)
        split = [(max(first, math.ceil(a)), min(last, math.floor(b)), side)
                 for a, b, side in divided if b > first and a < last]
        if split:
            cuts = sorted({t for a, b, _ in split for t in (a, b)})
            outer = []
            for a, b in zip(cuts, cuts[1:]):
                sides = {s for l, r, s in split if l < b and r > a}
                if len(sides) != 1:
                    continue
                side = sides.pop()
                if outer and outer[-1][1] == a and outer[-1][3] == side:
                    outer[-1][1] = b
                else:
                    outer.append([a, b, 0, side])
            runs.extend(run for run in outer if run[1]-run[0] > 60)
        elif last-first >= 40:
            # There is no junction at a simple bend or a dead end.
            left = first > 0 and (ends[x, y] >= 3 or first > w+30)
            right = last < math.floor(length) and (ends[u, v] >= 3 or length-last > w+30)
            runs.append([first, last, int(left)+2*int(right)])
        start = max(start, hi)
    sections.append(runs)

print(len(rings), 'rings,', sum(map(len, rings))//2, 'points,',
      max(map(len, rings))//2, 'longest,', sum(map(len, sections)), 'sections')
(root / 'streets.json').write_text(json.dumps(dict(rings=rings, sections=sections), separators=(',', ':')))
