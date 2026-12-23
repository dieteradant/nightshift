import { position, runUp } from './jumps.js'
import { atlas } from './models.js'
import { cameraHeight, lean } from './camera.js'
import { elevation, lakeLevels } from './terrain.js'
import { nearbyProps, buildings, rockFaces } from './park-objects.js'
import { parkTop, parkBottom, W } from './broadway.js'
import { lakes } from './park.js'
import { random } from './random.js'
import { moonlight } from './moonlight.js'

// Everything, including street markings, uses one perspective transform.
// At sea level this is the off-axis bridge camera. Inside the park, ease
// into the original low camera without separating walls from the ground.
export const projection = `
uniform vec4 camera;
uniform vec2 focus,extent,eye;
uniform float parkBlend,cityDistance,cityLean;
vec4 project(vec3 p){
  vec3 r=p-vec3(focus,camera.z);
  float dz=r.z/cityDistance;
  float w=1.-dz;
  vec2 flatXY=(p.xy-eye)-vec2(0.,r.z*cityLean)+(eye-focus)*w;
  vec2 scale=vec2(2.,-2.)/extent;
  vec4 city=vec4(flatXY*scale,-.64*dz,w);
  float depth=dot(r.yz,camera.yx)/camera.w;
  vec2 plane=vec2(r.x,r.y*camera.x-r.z*camera.y);
  vec4 park=vec4(plane*scale,-.64*depth,1.-depth);
  return mix(city,park,parkBlend);
}`

export function cameraUniforms(gl, shader, view, p) {
  const { x, y, w, h, angle, level, distance, blend } = view
  gl.uniform2f(gl.getUniformLocation(shader, 'extent'), w, h)
  gl.uniform2f(gl.getUniformLocation(shader, 'focus'), x, y)
  gl.uniform2f(gl.getUniformLocation(shader, 'eye'), p.x, p.y)
  gl.uniform1f(gl.getUniformLocation(shader, 'cityDistance'), cameraHeight(p))
  gl.uniform1f(gl.getUniformLocation(shader, 'parkBlend'), blend)
  gl.uniform1f(gl.getUniformLocation(shader, 'cityLean'), view.cityLean ?? lean)
  gl.uniform4f(
    gl.getUniformLocation(shader, 'camera'),
    Math.cos(angle),
    Math.sin(angle),
    level,
    distance,
  )
}
// Ease toward an overhead view at the street grid. Keep the camera
// steeper longer along the cross streets, where a tower south of the
// player could otherwise hide the car. All vertices share this camera.
function ramp(d, span) {
  const t = Math.max(0, Math.min(1, d / span))
  return t * t * (3 - 2 * t)
}
export function parkView(view, p) {
  const side = Math.min(p.x - W, 4 * W - p.x)
  const end = Math.min(p.y - parkTop, parkBottom - p.y)
  const edge = Math.min(side + 360, end + 340)
  if (edge <= 0) return
  const angle = 0.88 * ramp(side + 130, 440) * ramp(end + 60, 500)
  const level = p.ground + 0.2 * p.air
  const blend = ramp(edge, 230)
  const { x, y, w, h } = view,
    distance = Math.max(1500, h * 2.35)
  // Overscan the source pavement on the far side of the tilted frustum.
  const far =
    (h * 0.5 +
      Math.min(level, 270) * (Math.sin(angle) + (h * 0.5) / distance)) /
    (Math.cos(angle) - (Math.sin(angle) * h * 0.5) / distance)
  const near = (0.5 * h) / Math.cos(angle) + 60
  const surface = {
    x,
    y: y + (near - far) / 2,
    w: w * (1.11 + (far * Math.sin(angle) + Math.min(level, 270)) / distance),
    h: far + near + 180,
    relief: true,
  }
  return { ...view, angle, level, distance, surface, blend }
}

export function terrainView(view, p) {
  const park = parkView(view, p)
  if (park?.blend === 1) return park
  const { x, y, w, h } = view
  const level = p.deck || p.boat ? 0 : p.ground + p.air * 0.2
  // On a crest, more pavement is visible down the far side. Overscan with
  // a fixed-size texture so resizing never stalls the car mid-climb.
  const spread = Math.min(360, level + 30)
  const pad = ((Math.max(w, h) * 0.5 + 155) * spread) / cameraHeight(p)
  const slope = Math.hypot(
    elevation(p.x + 245, p.y) - elevation(p.x - 245, p.y),
    elevation(p.x, p.y + 245) - elevation(p.x, p.y - 245),
  )
  const cityLean =
    lean +
    (p.deck || p.boat ? 0 : 0.32 * ramp(slope - 21, 65) * ramp(level, 82))
  const surface = {
    x,
    y: y - cityLean * spread * 0.5,
    w: w + 2 * pad + 72,
    h: h + 2 * pad + cityLean * spread + 200,
    relief: true,
  }
  return {
    ...view,
    cityLean,
    angle: 0,
    distance: Math.max(1500, h * 2.35),
    level,
    surface,
    blend: park?.blend ?? 0,
  }
}

const vert = `#version 300 es
in vec3 position;
in vec3 tint;
in vec3 detail;
out vec3 world,paint,extra;
${projection}
void main(){
 world=position;paint=tint;extra=detail;
 gl_Position=project(position);
}`
const frag = `#version 300 es
precision highp float;
in vec3 world,paint,extra;
out vec4 color;
uniform sampler2D groundTex,autoTex;
uniform vec4 source;
uniform vec2 focus;
uniform vec3 driver;
uniform float parkBlend;
uniform float wet,rain,clock;
${moonlight}
float cell(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float pools(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(cell(i),cell(i+vec2(1,0)),f.x),mix(cell(i+vec2(0,1)),cell(i+vec2(1,1)),f.x),f.y);
}
// Expanding rings from single drops, returned as a slope.
vec2 ripple(vec2 p){
 vec2 i=floor(p),f=fract(p)-.5;
 float seed=cell(i),t=fract(clock*(.8+seed*.5)+seed*7.);
 f+=vec2(cell(i+floor(clock+seed)),cell(i-floor(clock+seed)))*.4-.2;
 float d=length(f),ring=d-t*.42;
 return f/max(d,.001)*sin(ring*70.)*exp(-ring*ring*420.)*(1.-t);
}
float hash(vec3 p){
 p=fract(p*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
void main(){
 vec3 c=paint;
 float moonShade=moonlit(world);
 if(extra.z<.5){
   vec2 uv=.5+(world.xy-source.xy)/source.zw;
   vec3 base=texture(groundTex,uv,-.6).rgb;
   // Painted light pools stack up to plain white. Hold them back so that
   // cars, labels and markers stay readable once the bloom is added.
   float high=max(base.r,max(base.g,base.b));
   base*=1.-.2*smoothstep(.45,1.,high);
   base=max(mix(vec3(dot(base,vec3(.3,.59,.11))),base,1.+.22*smoothstep(.2,.7,high)),0.);
   vec3 n=normalize(paint);
   float slope=dot(n.xy,vec2(-.73,.69));
   float sun=clamp(slope*mix(2.55,1.36,parkBlend),-.51,.57);
   float rim=max(0.,sun)*.12;
   c=base*(1.+sun)+rim*vec3(.72,.84,1.)+vec3(.016,.023,.032)*smoothstep(35.,330.,world.z);
   c+=max(-sun,0.)*vec3(.007,.018,.036);
   c*=mix(vec3(.74,.77,.84),vec3(1.04),mix(1.,moonShade,.85*(1.-smoothstep(.3,.75,high))));
#ifndef PLAIN
   if(parkBlend>.01){
     // Tufts and mown patches on the lawns, with mist lying in the hollows.
     float grass=smoothstep(.004,.035,base.g-max(base.r,base.b*.94))*parkBlend;
     float tuft=cell(floor(world.xy*.42))*.5+cell(floor(world.xy*vec2(.9,.62)))*.5;
     float patchy=pools(world.xy*.007)*.6+pools(world.xy*.031)*.4;
     c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.86,1.12,.92),grass*.34);
     c*=1.+grass*((tuft-.42)*.75+(patchy-.4)*1.5);
     c+=grass*vec3(.017,.021,.012)*(.4+patchy+.9*smoothstep(.8,1.,tuft));
     vec2 drift=world.xy*.0034+vec2(clock*.011,-clock*.007);
     float haze=smoothstep(.42,.8,pools(drift)*.65+pools(drift*2.7+5.)*.35);
     c=mix(c,vec3(.12,.155,.2)+base*.5,haze*.32*parkBlend);
   }
#endif
   if(wet>.01){
     // Wet asphalt darkens and smears the lights above it toward the
     // camera. Standing water between the crowns gives sharper mirrors.
     float pool=smoothstep(.5,.72,pools(world.xy*.011)*.7+pools(world.xy*.043)*.3)*wet;
     vec2 bend=(ripple(world.xy*.085)+ripple(world.xy*.13+7.3))*rain*(.35+pool);
     bend+=(vec2(pools(world.xy*.31),pools(world.xy*.31+41.))-.5)*(1.-pool)*.9;
     vec2 unit=1./source.zw;
     vec3 light=vec3(0.);
     float total=0.;
     // Shift each pixel's samples so signs smear instead of repeating.
     float grain=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
     for(int i=0;i<9;i++){
       float k=.4+(float(i)+grain)*.8;
       float w=exp(-k*mix(.30,.17,pool));
       vec2 q=uv+(vec2(0.,-k*mix(9.,14.,pool))+bend*(3.+k*2.2))*unit;
       vec3 s=texture(groundTex,q).rgb;
       light+=s*s*w;
       total+=w;
     }
     light/=total;
     c*=1.-wet*mix(.24,.42,pool)*(1.-.75*smoothstep(.35,.7,high));
     // Bright signs roll off, and already lit ground takes less of them.
     light*=mix(.62,1.4,pool)/(1.+1.3*max(light.r,max(light.g,light.b)));
     c+=light*wet*max(vec3(0.),1.-c*1.05);
     c+=vec3(.012,.02,.036)*pool+vec3(.06,.08,.11)*wet*max(0.,bend.x+bend.y)*pool;
   }
 }else if(extra.z<1.5){
   float grain=hash(floor(world*.54))*.35+hash(floor(world*.17))*.65;
   c*=.64+grain*.69;
 }else if(extra.z>4.5){
   float grain=hash(floor(world*.75));
   float vein=dot(world,vec3(.18,.12,.43))+.34*sin(world.x*.21)+.22*grain;
   c*=.77+.34*grain+.14*smoothstep(.72,1.,sin(vein));
   c+=vec3(.12,.068,.015)*smoothstep(.15,.55,texture(groundTex,.5+(world.xy-source.xy)/source.zw).r);
 }else if(extra.z>3.5){
   // Dappled foliage with cut-out edges. Thin only the leaves between
   // the camera and the car, leaving the trunk and ground shadow visible.
   vec2 toCar=world.xy-driver.xy;
   toCar.y-=max(0.,world.z-driver.z)*1.02;
   float leaves=hash(floor(world*.29));
   float small=hash(floor(world*.65));
   float density=smoothstep(12.,57.,length(toCar));
   if(min(density,1.-.4*smoothstep(.72,1.,extra.x))<small)discard;
   c*=.49+.54*leaves+.44*small;
   c+=vec3(.024,.037,.046)*small;
   // The crown takes the moon, the skirt falls into its own shade.
   c=c*(1.34-.5*extra.x)+vec3(.035,.06,.075)*(1.-extra.x)*smoothstep(.45,1.,leaves);
   float street=texture(groundTex,.5+(world.xy-source.xy)/source.zw).r;
   c+=smoothstep(.15,.6,street)*vec3(.22,.105,.032);
 }else if(extra.z>2.5){
   vec4 surface=texture(autoTex,extra.xy);
   if(surface.a<.2)discard;
   c=surface.rgb*paint;
 }
 float mist=smoothstep(380.,1400.,focus.y-world.y)*parkBlend;
 c=mix(c,vec3(.14,.20,.27),mist*.52);
 color=vec4(c,1.);
}`

// Interleaved geometry stores a normal on the ground, lit colours on
// solid objects, and UVs for the photographed car and building roofs.
function vertex(out, p, col, kind = 2, u = 0, v = 0) {
  out.push(...p, ...col, u, v, kind)
}
function tri(out, a, b, c, color, kind) {
  for (const p of [a, b, c]) vertex(out, p, color, kind)
}
function quad(out, a, b, c, d, color, kind) {
  tri(out, a, b, c, color, kind)
  tri(out, a, c, d, color, kind)
}
const tint = (color, k) => color.map((x) => x * k)
function post(out, x, y, z, height, r, color) {
  const corners = [
    [-r, -r],
    [r, -r],
    [r, r],
    [-r, r],
  ].map(([u, v]) => [x + u, y + v, z])
  const top = corners.map(([a, b]) => [a, b, z + height])
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    quad(
      out,
      corners[i],
      corners[j],
      top[j],
      top[i],
      tint(color, [0.5, 0.75, 1, 0.6][i]),
    )
  }
  quad(out, ...top, color)
}
function clump(out, x, y, z, size, h, color, rng, count) {
  const top = [x - size * 0.17, y, z + h],
    base = [x, y, z - h * 0.73],
    ring = []
  for (let i = 0; i < count; i++) {
    const a = (i * 2 * Math.PI) / count,
      r = size * (0.78 + 0.32 * rng())
    ring.push([
      x + r * Math.cos(a),
      y + r * Math.sin(a),
      z + h * (rng() - 0.6) * 0.58,
    ])
  }
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count,
      a = ((i + 0.5) * Math.PI * 2) / count
    const k = 0.95 + Math.sin(a - 0.88) * 0.37 + rng() * 0.16

    const paint = tint(color, k)
    vertex(out, top, paint, 4, 0)
    vertex(out, ring[i], paint, 4, 1)
    vertex(out, ring[j], paint, 4, 1)
    vertex(out, base, tint(paint, 0.46), 4, 0)
    vertex(out, ring[j], tint(paint, 0.54), 4, 1)
    vertex(out, ring[i], tint(paint, 0.54), 4, 1)
  }
}
function prop(out, p) {
  const { x, y, height, size, kind, seed } = p,
    z = elevation(x, y)
  if (kind === 'lamp') {
    post(out, x, y, z - 4, height + 3, 1.8, [0.3, 0.26, 0.18])
    post(out, x, y, z + height - 2, 6, 3.8, [1.45, 1.15, 0.62])
    post(out, x, y, z + height + 4, 2, 4.7, [0.42, 0.34, 0.22])
    return
  }
  const rng = random(seed)
  if (kind === 'rock') {
    rockFaces(p, elevation, (a, b, c, color) => tri(out, a, b, c, color, 5))
    return
  }
  post(out, x, y, z - 12, height * 0.71 + 12, p.r * 0.65, [0.25, 0.18, 0.124])
  const foliage = [
    [0.09, 0.255, 0.19],
    [0.17, 0.3, 0.15],
    [0.095, 0.2, 0.17],
    [0.24, 0.32, 0.15],
    [0.34, 0.27, 0.112],
    [0.12, 0.255, 0.22],
  ][seed % 6]
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      r = i ? size * (0.35 + 0.32 * rng()) : 0
    clump(
      out,
      x + r * Math.cos(a),
      y + r * Math.sin(a),
      z + height * (i ? 0.54 + rng() * 0.21 : 0.79),
      size * (0.44 + rng() * 0.22),
      size * 0.55,
      tint(foliage, 0.71 + 0.4 * rng()),
      rng,
      7,
    )
  }
}
function rails(out, x0, y0, edge) {
  for (const [index, lake] of lakes.entries())
    for (let i = 0; i < lake.length; i++) {
      const water = lakeLevels[index]
      const a = lake[i],
        b = lake[(i + 1) % lake.length],
        n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 43)
      for (let j = 0; j < n; j++) {
        const x = a.x + ((b.x - a.x) * j) / n,
          y = a.y + ((b.y - a.y) * j) / n
        if (x < x0 || x >= x0 + edge || y < y0 || y >= y0 + edge) continue
        const u = x + (b.x - a.x) / n,
          v = y + (b.y - a.y) / n
        post(out, x, y, water - 2, 18, 2.1, [0.58, 0.5, 0.34])
        for (const z of [water + 1, water + 11])
          quad(
            out,
            [x, y, z],
            [u, v, z],
            [u, v, z + 3],
            [x, y, z + 3],
            z === water + 1 ? [0.15, 0.18, 0.2] : [0.67, 0.61, 0.49],
          )
      }
    }
}
function museum(out, b) {
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => [b.x + (i * b.w) / 2, b.y + (j * b.h) / 2, 0])
  const h =
    b.z +
    Math.max(...corners.map(([x, y]) => elevation(x, y)), elevation(b.x, b.y))
  const top = corners.map(([x, y]) => [x, y, h])
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    quad(out, corners[i], corners[j], top[j], top[i], [0.31, 0.27, 0.24], 1)
    if (b.z > 20) {
      const n = Math.floor((i % 2 ? b.h : b.w) / 25)
      for (let k = 1; k < n; k++) {
        const t = k / n,
          x = top[i][0] * (1 - t) + top[j][0] * t,
          y = top[i][1] * (1 - t) + top[j][1] * t
        post(out, x, y, h - 21, 13, 3.8, [0.99, 0.74, 0.36])
      }
    }
  }
  quad(out, ...top, [0, 0, 1], 0)
}
const tile = 400
function chunk(x0, y0) {
  if (
    x0 + tile < W - 100 ||
    x0 > 4 * W + 100 ||
    y0 + tile < parkTop - 100 ||
    y0 > parkBottom + 100
  )
    return new Float32Array()
  const out = []
  nearbyProps(
    x0 + tile / 2,
    y0 + tile / 2,
    tile / 2 + 0.1,
    tile / 2 + 0.1,
    (p) => {
      if (p.x >= x0 && p.x < x0 + tile && p.y >= y0 && p.y < y0 + tile)
        prop(out, p)
    },
  )
  rails(out, x0, y0, tile)
  for (const b of buildings)
    if (b.x >= x0 && b.x < x0 + tile && b.y >= y0 && b.y < y0 + tile)
      museum(out, b)
  return new Float32Array(out)
}
function ground(x0, y0) {
  const park =
    x0 + tile >= W && x0 <= 4 * W && y0 + tile >= parkTop && y0 <= parkBottom
  const out = [],
    grid = [],
    n = park ? 25 : 10,
    step = tile / n
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * step,
        y = y0 + j * step
      grid.push([
        x,
        y,
        elevation(x, y),
        elevation(x - step, y) - elevation(x + step, y),
        elevation(x, y - step) - elevation(x, y + step),
        step * 2,
        0,
        0,
        0,
      ])
      if (!i || !j) continue
      const k = grid.length - 1
      for (const v of [k - n - 2, k - n - 1, k, k, k - 1, k - n - 2])
        out.push(...grid[v])
    }
  return new Float32Array(out)
}

// The rising plate samples its painted surface from the street texture.
function launchPlate(out, { site, scale }) {
  const at = (x, d, h) => {
    const p = position(site, d, x)
    return [p.x, p.y, elevation(p.x, p.y) + h]
  }
  const rise = runUp * site.slope * scale
  const a = at(-22, -runUp, 0),
    b = at(22, -runUp, 0)
  const c = at(22, 0, rise),
    d = at(-22, 0, rise)
  const left = at(-22, 0, 0),
    right = at(22, 0, 0)
  const wall = [0.12, 0.15, 0.22]
  quad(out, a, b, c, d, [-site.sin * site.slope, site.cos * site.slope, 1], 0)
  quad(out, d, c, right, left, wall)
  tri(out, a, d, left, wall)
  tri(out, b, c, right, wall)
}
function vehicle(p, car, ramp) {
  const { paint, dw, dh } = car
  const out = []
  if (ramp) launchPlate(out, ramp)
  const s = Math.sin(p.a),
    c = Math.cos(p.a)
  const z = p.ground + p.air + 2
  const slope = (x, y) =>
    (elevation(p.x + x, p.y + y) - elevation(p.x - x, p.y - y)) / 34
  const pitch =
    p.air > 0
      ? Math.max(-0.32, Math.min(0.32, p.vz / 550))
      : slope(s * 17, -c * 17)
  const bank = p.air > 0 ? 0 : slope(c * 17, s * 17)
  function point(x, y, h) {
    return [
      p.x + c * x - s * y,
      p.y + s * x + c * y,
      z + h - y * pitch + x * bank,
    ]
  }
  const dark = [0.105, 0.056, 0.055]
  for (const d of [-1, 1]) {
    const x = d * 10.4
    quad(
      out,
      point(x, -22, 2),
      point(x, 22, 2),
      point(x, 22, 9),
      point(x, -22, 9),
      paint,
    )
    for (const y of [-15, 15])
      quad(
        out,
        point(x * 1.04, y - 4, -1),
        point(x * 1.04, y + 4, -1),
        point(x * 1.04, y + 4, 6),
        point(x * 1.04, y - 4, 6),
        dark,
      )
    const y = d * 24
    quad(
      out,
      point(-9, y, 0),
      point(9, y, 0),
      point(9, y, 8),
      point(-9, y, 8),
      paint,
    )
    for (const t of [-1, 1])
      quad(
        out,
        point(t * 4, y * 1.01, 4),
        point(t * 9, y * 1.01, 4),
        point(t * 9, y * 1.01, 7),
        point(t * 4, y * 1.01, 7),
        d > 0 ? [1, 0.13, 0.06] : [0.86, 0.94, 1],
      )
  }
  const profile =
    p.style === 10 || p.style === 14 || p.style === atlas
      ? [
          [-24, 8, 9],
          [-17, 10, 10],
          [-10, 16, 10],
          [-8, 20, 10.5],
          [22, 20, 10.5],
          [24, 18, 10],
        ]
      : [
          [-24, 7, 9],
          [-14, 9, 10.6],
          [-7, 14, 9],
          [8, 14, 9],
          [16, 9, 10.5],
          [24, 8, 9],
        ]
  for (let i = 1; i < profile.length; i++) {
    const [a, h, r] = profile[i - 1],
      [b, k, q] = profile[i]
    for (const [x, y, t] of [
      [-r, a, h],
      [r, a, h],
      [q, b, k],
      [q, b, k],
      [-q, b, k],
      [-r, a, h],
    ])
      vertex(
        out,
        point(x, y, t),
        [1.12, 1.12, 1.12],
        3,
        0.5 + (x * dw) / 1120,
        0.5 + (y * dh) / 4116,
      )
    for (const d of [-1, 1])
      quad(
        out,
        point(d * r, a, h),
        point(d * q, b, k),
        point(d * 10, b, 7),
        point(d * 10, a, 7),
        i > 1 &&
          i < (p.style === 10 || p.style === 14 || p.style === atlas ? 3 : 5)
          ? [0.13, 0.14, 0.19]
          : paint,
      )
  }
  return new Float32Array(out)
}
export class Relief {
  constructor(gl, program, plain) {
    this.gl = gl
    this.plain = plain
    const shader = (this.shader = program(gl, vert, frag))
    this.vao = gl.createVertexArray()
    this.cache = new Map()
    this.dynamic = gl.createBuffer()
    gl.activeTexture(gl.TEXTURE3)
    this.map = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.map)
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      plain ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR,
    )
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.uniform1i(gl.getUniformLocation(shader, 'groundTex'), 3)
    gl.activeTexture(gl.TEXTURE4)
    this.auto = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.auto)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.uniform1i(gl.getUniformLocation(shader, 'autoTex'), 4)
    this.attributes = ['position', 'tint', 'detail'].map((name) =>
      gl.getAttribLocation(shader, name),
    )
  }
  render(view, p, canvas, car, signs, light, sky, time, moon) {
    const gl = this.gl,
      shader = this.shader
    gl.bindVertexArray(this.vao)
    gl.useProgram(shader)
    gl.disable(gl.CULL_FACE)
    const { x, y, w, h } = view.surface
    cameraUniforms(gl, shader, view, p)
    moon(shader)
    gl.uniform3f(
      gl.getUniformLocation(shader, 'driver'),
      p.x,
      p.y,
      p.ground + p.air,
    )
    gl.uniform4f(gl.getUniformLocation(shader, 'source'), x, y, w, h)
    this.weather ??= ['wet', 'rain', 'clock'].map((name) =>
      gl.getUniformLocation(shader, name),
    )
    gl.uniform1f(this.weather[0], sky?.wet ?? 0)
    gl.uniform1f(this.weather[1], sky?.rain ?? 0)
    gl.uniform1f(this.weather[2], (time ?? 0) % 3600)
    gl.activeTexture(gl.TEXTURE3)
    gl.bindTexture(gl.TEXTURE_2D, this.map)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
    // Walls read these smaller copies as the light coming off the street.
    if (!this.plain) gl.generateMipmap(gl.TEXTURE_2D)
    const draw = (buf, count) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      this.attributes.forEach((a, i) => {
        gl.enableVertexAttribArray(a)
        gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 36, i * 12)
      })
      gl.drawArrays(gl.TRIANGLES, 0, count)
    }
    const visible = new Set()
    for (
      let i = Math.floor((x - w / 2 - 350) / tile);
      i <= Math.floor((x + w / 2 + 350) / tile);
      i++
    )
      for (
        let j = Math.floor((y - h / 2 - 300) / tile);
        j <= Math.floor((y + h / 2 + 300) / tile);
        j++
      ) {
        const key = i + 512 * j
        let mesh = this.cache.get(key)
        if (!mesh) {
          const a = ground(i * tile, j * tile),
            b = chunk(i * tile, j * tile)
          const buf = gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER, buf)
          gl.bufferData(
            gl.ARRAY_BUFFER,
            a.byteLength + b.byteLength,
            gl.STATIC_DRAW,
          )
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, a)
          gl.bufferSubData(gl.ARRAY_BUFFER, a.byteLength, b)
          mesh = { buf, count: (a.length + b.length) / 9 }
          this.cache.set(key, mesh)
        }
        visible.add(key)
        draw(mesh.buf, mesh.count)
      }
    for (const [key, mesh] of this.cache)
      if (!visible.has(key)) {
        gl.deleteBuffer(mesh.buf)
        this.cache.delete(key)
      }
    if (this.paint !== car || signs.visible || p.beacon) {
      let source = car.canvas
      if (signs.visible || p.beacon) {
        const ctx = (this.reflection ??= document
          .createElement('canvas')
          .getContext('2d'))
        if (ctx.canvas.width !== 216) {
          ctx.canvas.width = 216
          ctx.canvas.height = 320
        }
        ctx.resetTransform()
        ctx.clearRect(0, 0, 216, 320)
        ctx.drawImage(source, 0, 0)
        ctx.setTransform(4, 0, 0, 4, 108, 160)
        signs.reflect(ctx, p, car.finish)
        if (p.beacon) light(ctx)
        source = ctx.canvas
      }
      gl.activeTexture(gl.TEXTURE4)
      gl.bindTexture(gl.TEXTURE_2D, this.auto)
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source,
      )
      this.paint = signs.visible || p.beacon ? null : car
    }
    if (!p.deck && !p.under && !p.onFoot && !p.boat) {
      const body = vehicle(p, car, view.ramp)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynamic)
      gl.bufferData(gl.ARRAY_BUFFER, body, gl.DYNAMIC_DRAW)
      draw(this.dynamic, body.length / 9)
    }
    gl.bindVertexArray(null)
    gl.enable(gl.CULL_FACE)
    gl.activeTexture(gl.TEXTURE0)
  }
}
