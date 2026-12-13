"""Compile the two NYC Open Data extracts described in README into game coordinates.
Requires shapely 2.x. Run at project root with paths to centerline and coast GeoJSON."""
import math,json,random,sys,collections
from shapely.geometry import Polygon,LineString,box,Point
from shapely import unary_union,make_valid
from shapely.geometry.polygon import orient

def xy(lon,lat):
    e=(lon+73.981823738617)*84450
    n=(lat-40.752205375223)*111060
    d=n*.8747+e*.4847
    side=e*.8747-n*.4847
    x=4800+side*(4.235 if side<0 else 4.5)
    y=7700-d*(8.668 if d>=0 else 5.25)
    if y<-5600:y=-5600+(y+5600)*.516
    if y<8500:
        t=min(1,(8500-y)/750)
        if abs(x-round(x/1200)*1200)<140 and 0<=round(x/1200)<=4:
            x+=(round(x/1200)*1200-x)*t
        if abs(x-2740)<130:x+=380*t
        if y>-5900 and abs(y-round(y/700)*700)<110 and y<7900:
            y=round(y/700)*700
    return round(x),round(y)

def parts(p,kind='Polygon'):
    if p.is_empty:return
    if p.geom_type==kind: yield p
    elif hasattr(p,'geoms'):
        for g in p.geoms:yield from parts(g,kind)

def ring(p):
    return [round(v) for xy in list(orient(p).exterior.coords)[:-1] for v in xy]

land={}
for f in json.load(open(sys.argv[2]))['features']:
    b=f['properties']['borocode']
    if b not in ['1','3']:continue
    polys=[Polygon([xy(*v) for v in a[0]]) for a in f['geometry']['coordinates'] if len(a[0])>100]
    p=max(polys,key=lambda p:p.area).buffer(0)
    # Keep the broad piers while smoothing little wharves and inlets.
    p=p.buffer(95).buffer(-160).buffer(65)
    bounds=box(-11000,-23876,20000,43000) if b=='1' else box(10100,32100,19000,41200)
    p=max(parts(p.intersection(bounds)),key=lambda p:p.area)
    land[b]=Polygon(p.exterior).simplify(28)
    print(b,p.bounds,len(ring(land[b]))//2)
core=box(-91,-24000,4891,7776)
bridge=[6750,32920,15200,36076]
span=LineString([bridge[:2],bridge[2:]])
streets=[]
def add(a,b,w,name):
    x,y=map(round,a);u,v=map(round,b)
    if math.hypot(u-x,v-y)>5:streets.append([x,y,u,v,w,name.title()])
margins={k:v.buffer(-70) for k,v in land.items()}
for f in json.load(open(sys.argv[1]))['features']:
    meta=f['properties']
    b=meta['boroughcode']
    name=' '.join(meta['full_street_name'].split())
    if b not in land or meta['rw_type'] not in ['1','2','9'] or any(c in name for c in [' BRG',' TUN',' EXIT',' RAMP',' ENTRANCE','UNNAMED']):continue
    w=max(35,min(72,int(float(meta.get('streetwidth') or 32)*.86+12)))
    if 'BROADWAY'==name or name in ['W ST','WEST ST','BOWERY','CANAL ST','PARK ROW']:w=66
    for coords in f['geometry']['coordinates']:
        line=LineString([xy(*v) for v in coords])
        if not line.length or core.contains(line):continue
        for g in parts(line.intersection(margins[b]).difference(core),'LineString'):
            a=list(g.simplify(14).coords)
            for x,y in zip(a,a[1:]):add(x,y,w,name)
# Link the grid to the compressed cross streets by the park.
for y in range(-23800,7701,700):
    for x,d in [(4891,1),(-91,-1)]:
        near=[(a,b) for a,b,*_ in streets if -10<(a-x)*d<300 and abs(b-y)<250]
        near+=[(a,b) for _,_,a,b,*_ in streets if -10<(a-x)*d<300 and abs(b-y)<250]
        if near:add((x,y),min(near,key=lambda q:math.hypot(q[0]-x,q[1]-y)),43,'Crosstown')
# Gaps between actual roadway buffers become individual buildable blocks.
print('streets',len(streets))
mask=unary_union([LineString([(x,y),(u,v)]).buffer(w+29,quad_segs=2) for x,y,u,v,w,_ in streets]+[core,span.buffer(129)])
rng=random.Random(479)
lots=[]
greens=[]
superblocks=[]
court_width,court_depth=360,288
def split(p,n=0):
    if p.area<3400 or n>12:return
    rect=p.minimum_rotated_rectangle
    a,b,c=map(complex_pair,list(rect.exterior.coords)[:3])
    if abs(b-a)<abs(c-b):a,b=b,c
    if abs(a-b)<45 or rect.area/abs(a-b)<42:return
    # Defer large blocks so adding their buildings preserves existing lot IDs.
    if n==0 and p.area>790000:
        greens.append(ring(p.simplify(8)))
        superblocks.append(p)
        return
    if abs(a-b)>rng.uniform(186,325) or p.area>54000 or p.area<p.convex_hull.area*.89:
        u=(b-a)/abs(b-a)
        mid=a+(b-a)*rng.uniform(.39,.61)
        v=u*5000j
        def at(z):return z.real,z.imag
        q=Polygon([at(mid-v),at(mid+v),at(mid+v+u*5000),at(mid-v+u*5000)])
        for k in [p.intersection(q),p.difference(q)]:
            for z in parts(k):split(z,n+1)
        return
    hull=p.convex_hull.buffer(-rng.uniform(3,8),join_style=2).simplify(6)
    if hull.area<2700 or not p.buffer(10).contains(hull):return
    x,y=hull.centroid.coords[0]
    east=x>7800 and y>21000 and y<32000
    floors=rng.randint(3,6) if east else rng.randint(4,9) if x>10800 and y>32000 else rng.randint(3,8) if 17300<y<31500 else rng.randint(6,18)
    if (31500<y<39100 and x<8900 or 0<y<15700) and rng.random()<.28:floors=rng.randint(14,22)
    lots.append([floors,*ring(hull)])
def complex_pair(p):return complex(*p)
for b,p in land.items():
    for g in parts(p.buffer(-171).difference(mask)):
        split(g.simplify(5))
# Keep the waterfront greenways, Washington Square and the Battery open.
# Subdivide the remaining superblocks around the paths painted by courtyardTile.
for p in superblocks:
    left,top,right,bottom=p.bounds
    if bottom-top>8000 or (right < -2800 and bottom < -12500):continue
    if p.contains(Point(4841,21943)) or p.contains(Point(5340,40050)):continue
    interior=p.buffer(-20)
    for x in range(math.floor(left/court_width)*court_width,math.ceil(right),court_width):
        for y in range(math.floor(top/court_depth)*court_depth,math.ceil(bottom),court_depth):
            if rng.random()<.14:continue
            parcel=box(x+38,y+34,x+court_width-38,y+court_depth-34)
            for section in parts(interior.intersection(parcel)):
                split(section,1)
print('lots',len(lots),'greens',len(greens))
with open('src/districts.json','w') as f:
    json.dump(dict(shores=[ring(land[b]) for b in ['1','3']],bridge=bridge,roads=streets,lots=lots,greens=greens,courtSize=[court_width,court_depth]),f,separators=(',',':'))
