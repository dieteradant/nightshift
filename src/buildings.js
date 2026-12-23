import { flash } from './medic-render.js'
import { lift } from './camera.js'
import { surveyedHeight } from './survey.js'
import { Skyline } from './skyline.js'
import { Relief, projection, cameraUniforms } from './relief.js'
import {
  panels,
  frameWidth,
  frameHeight,
  framesPerClip,
  clipCount,
} from './billboards.js'
import { materials, wallNames, wallWidth, wallHeight } from './facades.js'
import { plans, approachPlan, outline } from './lots.js'
import { ROWS, firstRow } from './broadway.js'
import { W, H, random } from './game.js'
import { Post } from './post.js'
import { Moon, moonlight } from './moonlight.js'

const accents = [
  [0.41, 0.64, 1],
  [1, 0.59, 0.22],
  [0.74, 0.84, 0.99],
  [0.12, 0.34, 1],
  [0.43, 0.85, 1],
  [0.98, 0.66, 0.28],
  [1, 0.28, 0.16],
  [1, 0.44, 0.74],
  [0.8, 0.96, 0.46],
  [0.92, 0.1, 0.49],
  [0.16, 0.52, 1],
  [0.57, 1, 0.75],
  [0.75, 0.28, 1],
  [1, 0.47, 0.21],
]

// The city camera looks north across the car. Near Central Park, switch
// to the same tilted projection as the terrain without reshaping any lot.
const vertex = `#version 300 es
${projection}
layout(location=0) in vec3 position;
layout(location=1) in vec2 uv;
layout(location=2) in vec3 attributes;
layout(location=3) in vec3 color;
uniform vec2 origin;
out vec2 screenDelta;
out float floorHeight;
uniform float driverLift;
out float aboveEye;
out vec2 tex;
out vec3 detail,tint,world;
void main(){
  world=vec3(position.xy+origin,position.z);
  floorHeight=position.z;
  aboveEye=position.z-camera.z;
  gl_Position=project(world);
  screenDelta=gl_Position.xy*extent*vec2(.5,-.5)-(eye-focus-vec2(0.,driverLift))*gl_Position.w;
  tex=uv;
  detail=attributes;
  tint=color;
}`
const fragment = `#version 300 es
precision highp float;
in vec2 tex;
in vec2 screenDelta;
in float floorHeight;
in float aboveEye;
uniform vec2 heading;
uniform float parkBlend;
in vec3 detail,tint,world;
out vec4 outColor;
${moonlight}
uniform sampler2D groundTex;
uniform vec4 source;
uniform float wet;
uniform sampler2D rooftops;
uniform highp sampler2DArray facades;
uniform float clock;
uniform highp sampler2DArray displays;
uniform vec3 playback[${panels.length}];
float hash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
// The painted street, blurred: lamps, signs and headlights near a point.
vec3 street(vec2 p,float blur){
  vec3 c=textureLod(groundTex,.5+(p-source.xy)/source.zw,blur).rgb;
  return c*c;
}
float stains(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float band(float x,float edge,float aa){return smoothstep(0.,max(.004,aa),edge-abs(x));}
void main(){
  float mat=detail.x;
  vec3 c=tint;
  vec3 n=normalize(cross(dFdy(world),dFdx(world)));
  float moonShade=moonlit(world+n*2.);
  bool roof=mat<.5||mat>6.5;
  if(mat<.5){
    // Project the matched portion of the Aerial onto the top of each terrace.
    vec3 photo=texture(rooftops,tex).rgb;
    float noise=hash(floor(tex*vec2(4096.,2208.)));
    c=photo*.93+vec3(.021,.022,.04)*(1.-photo)+noise*.021;
  } else if(mat<1.5){
    // Each layer has its own mip chain. A broad sample brings back a
    // little of the glow from the actual lights in the footage.
    vec3 address=vec3(tex,detail.y);
    vec3 photo=texture(facades,address).rgb;
    vec3 spill=textureLod(facades,address,4.0).rgb;
    float shade=detail.z*(.85+.15*smoothstep(.0,.11,tex.y));
    c=(photo*.98+spill*spill*.22)*shade;
    // Lit rooms burn brighter than the exposure of the source image.
    float lit=max(photo.r,max(photo.g,photo.b));
    c*=.84+.95*smoothstep(.42,.95,lit);
    // Anchor the floor bands in world height even on tall, narrow crops.
    // Fade the added mullions when a bay projects to just a few pixels.
    if(mat>.9 && floorHeight>38. && tint.x>=0.){
      vec2 bay=vec2(tex.x*17.,floorHeight/19.);
      vec2 f=abs(fract(bay)-.5);
      vec2 aa=clamp(fwidth(bay)*.55,.015,.4);
      vec2 glass=1.-smoothstep(vec2(.38,.31)-aa,vec2(.38,.31)+aa,f);
      float panes=glass.x*glass.y;
      float amount=smoothstep(38.,80.,floorHeight)*(1.-smoothstep(.14,.37,max(aa.x,aa.y)));
      float room=hash(floor(bay)+detail.y*53.+tint.x*19.);
      vec3 lamp=mix(vec3(.92,.62,.27),vec3(.46,.69,.94),step(.93,room));
      c*=1.-amount*(1.-panes)*.27;
      c+=amount*panes*smoothstep(.72,.93,room)*lamp*(.42+spill*.5);
    }
    // On signed walls, tint encodes the panel index, UV centre and radius.
    // A coarse mip of the same two frames lights glass and storefronts.
    vec3 bounce=tint;
    if(tint.x<0.){
      vec3 pair=playback[int(-tint.x-.5)];
      float u=(tex.x-tint.y)/tint.z;
      vec2 uv=vec2(.5+u*.5,.5);
      vec3 a=textureLod(displays,vec3(uv,pair.x),5.).rgb;
      vec3 b=textureLod(displays,vec3(uv,pair.y),5.).rgb;
      bounce=mix(a,b,pair.z)*(1.-smoothstep(.7,1.45,abs(u)));
      c+=bounce*bounce*.35;
    }
    c+=bounce*.026*spill+vec3(.008,.01,.023);
    c+=bounce*vec3(.07,.08,.105)*smoothstep(.48,1.,tex.y);
  } else if(mat<2.5){
    float d=length(tex-.5);
    c=mix(vec3(.07,.085,.12),tint,.38);
    if(d<.42)c=vec3(.03,.036,.052)+.05*step(.6,fract(d*13.));
    if(d<.06)c=vec3(.24);
    c+=vec3(.16,.18,.21)*band(max(abs(tex.x-.5),abs(tex.y-.5))-.46,.04,.03);
    c+=hash(floor(tex*30.))*.039;
  } else if(mat<3.5){
    c=tint*(.56+.42*step(.5,fract(tex.x*5.)));
  } else if(mat<4.5){
    float d=length(tex-.5);
    float pulse=smoothstep(.72,1.,sin(clock*3.1+detail.y));
    c=tint*(.39+pulse*2.2)*(.3+1.6*exp(-d*5.));
  } else if(mat>6.5){
    // Tar seams, gravel and a metal flashing strip follow each lot's edge.
    vec2 grid=fract(tex/vec2(18.,38.));
    float speck=hash(floor(tex*1.3));
    float seam=step(min(grid.x,grid.y),.035);
    float edge=1.-smoothstep(.008,.045,detail.z);
    float gravel=hash(floor(tex/vec2(18.,38.)))*.026;
    c=tint*(.84+.22*speck)+gravel-seam*.027;
    c+=edge*vec3(.11,.12,.14);
    c*=.81+.19*smoothstep(.03,.13,detail.z);
    c+=vec3(.043,.024,.016)*smoothstep(.94,1.,grid.x);
  } else if(mat>5.5){
    vec3 pair=playback[int(detail.y+.5)];
    vec3 a=texture(displays,vec3(tex,pair.x)).rgb;
    vec3 b=texture(displays,vec3(tex,pair.y)).rgb;
    vec3 led=mix(a,b,pair.z);
    vec2 edge=min(tex,1.-tex)*vec2(2.3,1.);
    float border=smoothstep(.012,.036,min(edge.x,edge.y));
    c=mix(vec3(.032,.035,.05),led*(1.05+.75*led),border);
  }
#ifndef PLAIN
  if(roof){
    // Roofs live on moonlight. Their rims pick up the street below.
    float inside=detail.z;
    // Years of weather leave wide stains and dark runs along the seams.
    float age=stains(world.xy*.013)*.6+stains(world.xy*.047+9.)*.4;
    c=mix(vec3(dot(c,vec3(.33,.5,.17))),c,.8)*(.66+.62*age);
    c*=mix(.46,1.34,moonShade)*mix(vec3(.9,.97,1.16),vec3(1.),.25);
    // A few skylights over stairwells and top floor studios.
    vec2 plot=world.xy/vec2(118.,96.);
    float pick=hash(floor(plot)+17.);
    if(pick>.8&&inside>.24){
      vec2 room=vec2(8.+6.*fract(pick*91.),5.5+3.*fract(pick*53.));
      vec2 at=(fract(plot)-.5-.36*(vec2(fract(pick*37.),fract(pick*71.))-.5))*vec2(118.,96.);
      vec2 q=abs(at);
      float aa=max(fwidth(at.x),.05);
      float shape=1.-smoothstep(0.,aa,max(q.x-room.x,q.y-room.y));
      float curb=1.-smoothstep(0.,aa,max(q.x-room.x-1.6,q.y-room.y-1.6));
      float bars=smoothstep(.3,.3+aa,min(abs(fract(at.x/5.)-.5)*5.,abs(at.y)));
      vec3 warm=mix(vec3(1.15,.74,.34),vec3(.5,.82,1.1),step(.965,pick));
      float halo=exp(-max(max(q.x-room.x,q.y-room.y),0.)*.11);
      c+=warm*warm*halo*.1;
      c=mix(c,vec3(.16,.17,.2)*(.5+moonShade),curb);
      c=mix(c,warm*(.62+.5*stains(at*.4+pick*50.))*(.35+.65*bars),shape);
    }
    c*=.72+.28*smoothstep(0.,.16,inside);
    c+=street(world.xy,6.)*vec3(.5)*exp(-max(aboveEye,0.)*.0035)*(1.-smoothstep(0.,.3,inside));
    if(wet>.01){
      float pool=smoothstep(.5,.62,1.-age);
      c=c*(1.-.34*wet)+vec3(.075,.1,.14)*wet*pool*(.35+.65*moonShade);
    }
  }else if(mat<5.5){
    // Walls catch the lit pavement at their feet and the moon on one side.
    float up=max(aboveEye,0.);
    float facing=max(dot(n,toMoon),0.);
    float bulk=mat>.5&&mat<1.5?1.:.55;
    if(abs(n.z)<.5){
      vec3 near=street(world.xy+n.xy*34.,5.)*exp(-up*.021);
      vec3 far=street(world.xy+n.xy*70.,6.)*exp(-up*.0062);
      c+=(near*.62+far*.42)*(.35+c)*bulk;
    }else c*=mix(.55,1.1,moonShade);
    c*=mix(.84,1.,moonShade);
    c+=vec3(.05,.068,.105)*facing*moonShade*bulk*(.55+c);
  }
#endif
  // Cut away only foreground geometry that would hide the vehicle.
  vec2 offset=screenDelta*gl_FragCoord.w;
  vec2 corridor=offset-heading*clamp(dot(offset,heading),-65.,156.);
  float clearance=mix(length(offset),length(corridor),smoothstep(25.,102.,aboveEye));
  float alpha=mix(smoothstep(38.,110.,clearance),1.,parkBlend);
  outColor=vec4(c*alpha,alpha);
}`

// Mesh material IDs: aerial, photographed façade, HVAC fan, louvres, beacon, solid, LED panel.
function mesh(n, lots, signs, i, j) {
  const vertices = []
  const rng = random(n + 151)
  function quad(
    a,
    b,
    c,
    d,
    material,
    tint,
    uv = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    layerOrSeed = 0,
    light = 1,
  ) {
    const corners = [a, b, c, d]
    for (const k of [0, 1, 2, 0, 2, 3])
      vertices.push(
        ...corners[k],
        ...uv[k],
        material,
        layerOrSeed,
        light,
        ...tint,
      )
  }
  let profile, lot
  const mounts = []
  function slab(x, y, w, h, base, top, facade, cap, tint, cut = 0) {
    const plan = outline(x, y, w, h, cut)
    const seed = rng() * 90
    const roofUV = ([a, b]) => [
      ((n % 4) + (a + 701) / W) / 4,
      (Math.floor(n / 4) + (b - 75) / 552) / 4,
    ]

    for (let i = 0; i < plan.length; i++) {
      const a = plan[i],
        b = plan[(i + 1) % plan.length]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      const wall = facade === 1
      const end = i % 4 === 0
      const bevel = i % 2 === 1
      const bright =
        0.88 + (0.09 * (b[1] - a[1])) / len - (0.06 * (b[0] - a[0])) / len
      let color = wall ? tint : tint.map((v) => v * bright * 0.69)
      // Clip short walls out of the same photograph so that window
      // widths hold up on the thin ends of Broadway's triangular lots.
      const span = Math.min(1, len / (base ? 310 : 240))
      const u = (1 - span) * (0.15 + 0.7 * ((seed + i * 0.37) % 1))
      const panel =
        wall &&
        signs &&
        panels.find((p) => p.block === n && p.lot === lot && p.face === i)
      if (panel)
        color = [
          -1 - panel.id,
          u + span * (1 - (panel.start + panel.end) * 0.5),
          span * (panel.end - panel.start) * 0.5,
        ]
      const layer = wall ? profile[base ? (bevel || end ? 2 : 0) : 1] : seed
      if (!base && wall)
        quad(
          [...a, -520],
          [...b, -520],
          [...b, -6],
          [...a, -6],
          5,
          [0.19, 0.18, 0.19],
        )
      quad(
        [...a, base || -6],
        [...b, base || -6],
        [...b, top],
        [...a, top],
        wall && !base ? 0.75 : facade,
        color,
        wall
          ? [
              [u + span, 1],
              [u, 1],
              [u, 0],
              [u + span, 0],
            ]
          : undefined,
        layer,
        bright,
      )
      if (panel && base) {
        // Put the display just outside the glass, underneath the cornice.
        const point = (t, z) => [
          a[0] + (b[0] - a[0]) * t + (3 * (b[1] - a[1])) / len,
          a[1] + (b[1] - a[1]) * t - (3 * (b[0] - a[0])) / len,
          z,
        ]
        const { start, end, id } = panel
        const low = base + 6,
          high = top - 10
        mounts.push([id, vertices.length])
        quad(
          point(start, low),
          point(end, low),
          point(end, high),
          point(start, high),
          6,
          tint,
          [
            [1, 1],
            [0, 1],
            [0, 0],
            [1, 0],
          ],
          id,
        )
      }
    }
    if (cap === 0) {
      const center = [x + w / 2, y + h / 2]
      for (let i = 0; i < plan.length; i++) {
        const a = plan[i],
          b = plan[(i + 1) % plan.length]
        for (const v of [center, a, b])
          vertices.push(
            ...v,
            top,
            ...roofUV(v),
            0,
            0,
            v === center ? 1 : 0,
            ...tint,
          )
      }
    } else quad(...plan.map((p) => [...p, top]), cap, tint, undefined, seed)
  }
  function detail(x, y, w, d, z, h, color, material = 5) {
    slab(x, y, w, d, z, z + h, 5, material, color)
  }
  for (const [x, y, w, d, floors, dl = 0, dr = 0] of lots) {
    lot = x > 0 ? 'east' : n === 5 && x > -500 ? 'wedge' : 'west'
    profile = materials(n, x)
    const start = vertices.length
    const tint =
      n === 9 && x < 0
        ? [1, 0.5, 0.12]
        : n === 10 && x < 0
          ? [0.21, 0.17, 1]
          : accents[n]
    const top = floors * 19,
      step = floors >= 12 ? 19 : 10,
      lower = Math.min(84, top * 0.35)
    const cut = Math.min(16, w * 0.09)
    slab(x, y, w, d, 0, lower, 1, 0, tint, cut)
    slab(
      x + step,
      y + step,
      w - 2 * step,
      d - 2 * step,
      lower,
      top,
      1,
      0,
      tint,
      cut * 0.72,
    )
    // Projecting cornices and parapets catch light at different depths.
    for (const [level, inset] of [
      [lower, 0],
      [top, step],
    ]) {
      const light = tint.map((v) => 0.085 + v * (level === top ? 0.085 : 0.135))
      slab(
        x + inset - 2,
        y + inset - 2,
        w - 2 * inset + 4,
        d - 2 * inset + 4,
        level - 4,
        level + 1,
        5,
        0,
        light,
        cut,
      )
      const u = x + inset,
        v = y + inset,
        l = w - 2 * inset,
        h = d - 2 * inset
      for (const s of [0, 1]) {
        detail(u + cut, v + (h - 2) * s, l - 2 * cut, 2, level + 1, 3, light)
        detail(u + (l - 2) * s, v + cut, 2, h - 2 * cut, level + 1, 3, light)
      }
    }
    const steel = tint.map((v) => 0.17 + 0.19 * v)
    if (w > 135 && d > 135) {
      const a = x + step + 23 + rng() * (w - 2 * step - 112)
      const b = y + step + 21 + rng() * (d - 2 * step - 95)
      detail(a, b, 42, 24, top + 1, 7, [0.16, 0.17, 0.19])
      for (let j = 0; j < 2; j++)
        detail(a + 2 + 20 * j, b + 3, 18, 18, top + 8, 2, steel, 2)
      detail(a + 3, b + 26, 26, 6, top + 1, 3, steel, 3)
      if (w > 280) {
        detail(
          x + step + 29,
          y + d - step - 56,
          60,
          24,
          top + 1,
          9,
          [0.12, 0.15, 0.18],
          3,
        )
        detail(x + step + 41, y + d - step - 44, 5, 23, top + 1, 4, steel)
      }
    }
    if (floors > 12) {
      const a = x + step + 15,
        b = y + step + 17
      detail(a, b, 1.5, 1.5, top + 1, 38, steel)
      detail(a - 0.6, b - 0.6, 3, 3, top + 39, 2, [1, 0.07, 0.03], 4)
    }
    // Seat the entire lot at one height so roofs and windows stay level.
    // Extend only the foundation through the downhill pavement.
    const base = surveyedHeight(
      i * W + x + w / 2 + (dl + dr) / 4,
      j * H + y + d / 2,
    )
    for (let k = start; k < vertices.length; k += 11) {
      vertices[k + 2] += base
      const frac = (vertices[k] - x) / w
      vertices[k] += (((1 - frac) * dl + frac * dr) * (vertices[k + 1] - y)) / d
      if (vertices[k + 5] === 0) {
        vertices[k + 3] = ((n % 4) + (vertices[k] + 701) / W) / 4
      }
    }
  }
  // Read the ground anchors after warping the lot to the Broadway curb.
  for (const [id, k] of mounts) {
    const x = vertices[k],
      y = vertices[k + 1]
    signs.mount(
      id,
      2 * W + x,
      (n - 2) * H + y,
      vertices[k + 11] - x,
      vertices[k + 12] - y,
    )
  }
  return new Float32Array(vertices)
}
function atlas(city) {
  const canvas = document.createElement('canvas')
  canvas.width = 4096
  canvas.height = 2208
  const g = canvas.getContext('2d')
  for (let n = 0; n < plans.length; n++) {
    g.setTransform(
      1024 / W,
      0,
      0,
      1,
      (n % 4) * 1024 + (701 * 1024) / W,
      Math.floor(n / 4) * 552 - 75,
    )
    city.block(g, 0, 0, n, true)
  }
  return canvas
}
// Without a graphics card the browser draws every pixel on the processor.
// Leave out shadows, bloom and bounced light there to keep it playable.
function onProcessor(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return /swiftshader|llvmpipe|softpipe|basic render/i.test(
    info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '',
  )
}
const plainShader = (src) =>
  src.replace('#version 300 es\n', '#version 300 es\n#define PLAIN\n')
function program(gl, vs = vertex, fs = fragment) {
  const result = gl.createProgram()
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, src)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(result, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(result)
  if (!gl.getProgramParameter(result, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(result))
  gl.useProgram(result)
  return result
}
export class Buildings {
  constructor(city) {
    this.canvas = document.getElementById('towers')
    this.city = city
    const gl = (this.gl = this.canvas.getContext('webgl2', {
      alpha: true,
    }))
    if (!gl) return
    this.canvas.addEventListener('webglcontextlost', (event) =>
      event.preventDefault(),
    )
    this.canvas.addEventListener('webglcontextrestored', () => this.init())
    this.init()
  }
  init() {
    const gl = this.gl
    this.plain = onProcessor(gl)
    this.program = this.plain
      ? (gl, vs, fs) => program(gl, vs, plainShader(fs))
      : program
    const shader = this.program(gl, vertex, fragment)
    this.relief = null
    this.post = this.plain ? null : new Post(gl, program)
    this.moon = this.plain ? null : new Moon(gl, program)
    gl.useProgram(shader)
    this.shader = shader
    gl.activeTexture(gl.TEXTURE0)
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      atlas(this.city),
    )
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    )
    // Upload the stacked JPEG once, keeping the walls independent at
    // glancing angles and the original rooftop atlas on unit zero.
    const target = gl.TEXTURE_2D_ARRAY
    const upload = (unit, name, image, width, height, count) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(target, gl.createTexture())
      gl.texImage3D(
        target,
        0,
        gl.RGBA8,
        width,
        height,
        count,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        image,
      )
      gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.generateMipmap(target)
      gl.uniform1i(gl.getUniformLocation(shader, name), unit)
    }
    upload(
      1,
      'facades',
      this.city.photos.facades,
      wallWidth,
      wallHeight,
      wallNames.length,
    )
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
    if (aniso)
      gl.texParameterf(
        target,
        aniso.TEXTURE_MAX_ANISOTROPY_EXT,
        Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
      )
    upload(
      2,
      'displays',
      this.city.photos.billboards,
      frameWidth,
      frameHeight,
      framesPerClip * clipCount,
    )
    this.city.signs.mounts.clear()
    gl.activeTexture(gl.TEXTURE0)
    this.blocks = new Map()
    gl.uniform1i(gl.getUniformLocation(shader, 'groundTex'), 3)
    this.skyline = new Skyline(gl)
    const attrs = [
      ['position', 3, 0],
      ['uv', 2, 3],
      ['attributes', 3, 5],
      ['color', 3, 8],
    ].map(([name, size, offset]) => [
      gl.getAttribLocation(shader, name),
      size,
      offset,
    ])
    this.skyline.bind = () => {
      for (const [index, size, offset] of attrs) {
        gl.enableVertexAttribArray(index)
        gl.vertexAttribPointer(index, size, gl.FLOAT, false, 44, offset * 4)
      }
    }
    this.loc = {}
    for (const name of [
      'origin',
      'driverLift',
      'heading',
      'clock',
      'playback',
      'source',
      'wet',
    ])
      this.loc[name] = gl.getUniformLocation(shader, name)
    gl.enable(gl.DEPTH_TEST)
    gl.frontFace(gl.CW)
    gl.enable(gl.CULL_FACE)
  }
  // Meshes in range of the camera, built the first time they are needed.
  nearby(area) {
    const gl = this.gl,
      list = []
    for (
      let i = Math.ceil((area.x - area.w / 2 - 510) / W);
      i <= Math.floor((area.x + area.w / 2 + 710) / W);
      i++
    ) {
      for (
        let j = Math.floor((area.y - area.h / 2 - 150) / H);
        j <= Math.floor((area.y + area.h / 2 + 150) / H);
        j++
      ) {
        if (i < 0 || i > 4 || j < firstRow || j >= ROWS - 1) continue
        const key = i * 100 + j
        let block = this.blocks.get(key)
        if (!block) {
          const n = this.city.index(i, j)
          const data = mesh(
            n,
            approachPlan(n, i, j) ?? plans[n],
            n >= 5 && n <= 10 ? this.city.signs : null,
            i,
            j,
          )
          block = {
            buffer: gl.createBuffer(),
            count: data.length / 11,
            x: i * W,
            y: j * H,
          }
          gl.bindBuffer(gl.ARRAY_BUFFER, block.buffer)
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
          this.blocks.set(key, block)
        }
        list.push(block)
      }
    }
    const active = new Set(list)
    for (const [key, block] of this.blocks)
      if (!active.has(block)) {
        gl.deleteBuffer(block.buffer)
        this.blocks.delete(key)
      }
    return list
  }
  paint(blocks, origin) {
    const gl = this.gl
    for (const block of blocks) {
      gl.bindBuffer(gl.ARRAY_BUFFER, block.buffer)
      this.skyline.bind()
      gl.uniform2f(origin, block.x, block.y)
      gl.drawArrays(gl.TRIANGLES, 0, block.count)
    }
  }
  // Effects are a boolean: without them there is no bloom and no shadow map.
  draw(
    view,
    p,
    time,
    canvas,
    car,
    output,
    sky,
    { effects = true, rush = 0 } = {},
  ) {
    const gl = this.gl
    if (!gl || gl.isContextLost()) return
    const loc = this.loc
    const { width, height } = output
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width
      this.canvas.height = height
    }
    const area = view.surface
    const blocks = this.nearby(area)
    this.skyline.gather(area)
    if (effects && this.moon)
      this.moon.draw(area, (origin) => {
        this.skyline.draw(origin)
        this.paint(blocks, origin)
      })
    if (this.post) this.post.begin(width, height)
    else {
      gl.viewport(0, 0, width, height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    }
    this.relief ??= new Relief(gl, this.program, this.plain)
    this.relief.render(
      view,
      p,
      canvas,
      car,
      this.city.signs,
      (ctx) => flash(ctx, time, false),
      sky,
      time,
      (shader) => this.moon?.use(shader, effects),
    )
    gl.useProgram(this.shader)
    cameraUniforms(gl, this.shader, view, p)
    this.moon?.use(this.shader, effects)
    gl.uniform4f(loc.source, area.x, area.y, area.w, area.h)
    gl.uniform1f(loc.wet, sky?.wet ?? 0)
    gl.uniform1f(loc.driverLift, p.deck ? lift(p, p.ground) : 0)
    gl.uniform2f(loc.heading, Math.sin(p.a), -Math.cos(p.a))
    gl.uniform1f(loc.clock, time)
    gl.uniform3fv(loc.playback, this.city.signs.frames)
    // Foreground cutaways reveal terrain in this same framebuffer.
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    this.skyline.span(area, loc.origin)
    this.skyline.draw(loc.origin)
    this.paint(blocks, loc.origin)
    gl.disable(gl.BLEND)
    this.post?.end({ time, rush, bloom: effects })
    gl.useProgram(this.shader)
  }
}
