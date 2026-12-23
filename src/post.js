// The city is drawn into a floating point buffer so that lit windows, signs
// and headlights can be brighter than white. Their light then blooms, and
// the whole frame gets one exposure curve and one colour grade.
const levels = 6

const screen = `#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`
const head = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D source;
uniform vec2 texel;
`
// Weigh each block by its brightness on the first pass. Single hot pixels
// would otherwise sparkle as the camera moves.
const shrink = `${head}
uniform float first;
vec3 read(vec2 d){
  vec3 c=min(texture(source,uv+d*texel).rgb,vec3(6.));
  if(first<.5)return c;
  c*=c;
  float top=max(c.r,max(c.g,c.b));
  float over=max(0.,top-.52);
  return c*over*over/(over+.3)/max(top,.001);
}
vec3 block(vec3 a,vec3 b,vec3 c,vec3 d){
  vec3 sum=(a+b+c+d)*.25;
  return first<.5?sum:sum/(1.+.35*max(sum.r,max(sum.g,sum.b)));
}
void main(){
  vec3 a=read(vec2(-2,-2)),b=read(vec2(0,-2)),c=read(vec2(2,-2));
  vec3 d=read(vec2(-2,0)),e=read(vec2(0)),f=read(vec2(2,0));
  vec3 g=read(vec2(-2,2)),h=read(vec2(0,2)),i=read(vec2(2,2));
  vec3 inner=block(read(vec2(-1,-1)),read(vec2(1,-1)),read(vec2(-1,1)),read(vec2(1,1)));
  color=vec4(inner*.5+(block(a,b,d,e)+block(b,c,e,f)+block(d,e,g,h)+block(e,f,h,i))*.125,1.);
}`
const grow = `${head}
void main(){
  vec3 c=texture(source,uv).rgb*4.;
  for(int i=0;i<4;i++){
    vec2 d=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.);
    c+=texture(source,uv+d*texel).rgb;
    c+=2.*texture(source,uv+(i<2?vec2(d.y,0.):vec2(0.,d.y))*texel).rgb;
  }
  color=vec4(c/16.,1.);
}`
const finish = `${head}
uniform sampler2D bloom;
uniform float glow,rush,time;
// Leave the midtones alone and roll the lights off toward white.
vec3 expose(vec3 c){
  const float knee=.56;
  vec3 over=max(c-knee,0.);
  return min(c,vec3(knee))+(1.-knee)*(1.-exp(-over/(1.-knee)));
}
void main(){
  vec2 out_=uv-.5;
  float edge=dot(out_,out_);
  vec3 c;
  if(rush>.01){
    // Nitro pulls the edges of the frame outward and leaves the car sharp.
    vec2 pull=out_*edge*rush*.16;
    c=vec3(0.);
    for(int i=0;i<6;i++){
      float t=float(i)/5.;
      vec3 s=texture(source,uv-pull*t).rgb;
      c+=s*vec3(1.3-.6*t,1.,.7+.6*t);
    }
    c/=6.;
  }else c=texture(source,uv).rgb;
  c=max(c,0.);
  c*=c;
  c+=texture(bloom,uv).rgb*glow;
  c=sqrt(expose(c*1.04));
  float l=dot(c,vec3(.25,.62,.13));
  c=max(mix(vec3(l),c,1.14),0.);
  // Night blue in the shadows, sodium warmth in the lights.
  c*=mix(vec3(.93,.97,1.1),vec3(1.035,1.,.95),smoothstep(.05,.62,l));
  c=mix(c,c*c*(3.-2.*c),.26);
  c*=1.-.44*smoothstep(.24,.74,length(out_));
  float grain=fract(52.98*fract(dot(gl_FragCoord.xy+time*61.,vec2(.0671,.00584))));
  color=vec4(c+(grain-.5)*.012,1.);
}`

export class Post {
  constructor(gl, program) {
    this.gl = gl
    // The packed format is half the size and nothing here reads alpha.
    // Some phones can only draw to the larger one.
    const [format, layout, type] = gl.getExtension('EXT_color_buffer_float')
      ? [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT]
      : gl.getExtension('EXT_color_buffer_half_float')
        ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT]
        : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]
    Object.assign(this, { format, layout, type })
    this.samples = Math.min(
      4,
      gl.getInternalformatParameter(
        gl.RENDERBUFFER,
        this.format,
        gl.SAMPLES,
      )?.[0] ?? 0,
    )
    this.vao = gl.createVertexArray()
    const make = (fragment, names) => {
      const shader = program(gl, screen, fragment)
      const loc = { shader }
      for (const name of ['source', 'texel', ...names])
        loc[name] = gl.getUniformLocation(shader, name)
      gl.uniform1i(loc.source, 6)
      return loc
    }
    this.shrink = make(shrink, ['first'])
    this.grow = make(grow, [])
    this.finish = make(finish, ['bloom', 'glow', 'rush', 'time'])
    gl.uniform1i(this.finish.bloom, 7)
    this.scene = gl.createFramebuffer()
    this.color = gl.createRenderbuffer()
    this.depth = gl.createRenderbuffer()
    this.flat = this.target()
    this.chain = Array.from({ length: levels }, () => this.target())
  }
  target() {
    const gl = this.gl,
      texture = gl.createTexture(),
      buffer = gl.createFramebuffer()
    return { texture, buffer, w: 0, h: 0 }
  }
  size(target, w, h) {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE6)
    gl.bindTexture(gl.TEXTURE_2D, target.texture)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      this.format,
      w,
      h,
      0,
      this.layout,
      this.type,
      null,
    )
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, name, value)
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      target.texture,
      0,
    )
    target.w = w
    target.h = h
  }
  begin(w, h) {
    const gl = this.gl
    if (this.flat.w !== w || this.flat.h !== h) {
      this.size(this.flat, w, h)
      this.chain.forEach((t, i) =>
        this.size(t, Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))),
      )
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene)
      for (const [buffer, format, slot] of [
        [this.color, this.format, gl.COLOR_ATTACHMENT0],
        [this.depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT],
      ]) {
        gl.bindRenderbuffer(gl.RENDERBUFFER, buffer)
        gl.renderbufferStorageMultisample(
          gl.RENDERBUFFER,
          this.samples,
          format,
          w,
          h,
        )
        gl.framebufferRenderbuffer(
          gl.FRAMEBUFFER,
          slot,
          gl.RENDERBUFFER,
          buffer,
        )
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene)
    gl.viewport(0, 0, w, h)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  }
  pass(loc, from, to) {
    const gl = this.gl
    gl.useProgram(loc.shader)
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.buffer ?? null)
    gl.viewport(0, 0, to?.w ?? this.flat.w, to?.h ?? this.flat.h)
    gl.activeTexture(gl.TEXTURE6)
    gl.bindTexture(gl.TEXTURE_2D, from.texture)
    gl.uniform2f(loc.texel, 1 / from.w, 1 / from.h)
  }
  end({ time, rush, bloom }) {
    const gl = this.gl,
      { flat, chain } = this,
      { w, h } = flat
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.scene)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat.buffer)
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [
      gl.COLOR_ATTACHMENT0,
      gl.DEPTH_ATTACHMENT,
    ])
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.BLEND)
    gl.bindVertexArray(this.vao)
    if (bloom) {
      chain.forEach((to, i) => {
        this.pass(this.shrink, i ? chain[i - 1] : flat, to)
        gl.uniform1f(this.shrink.first, i ? 0 : 1)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      })
      // Add each blurred level to the sharper one above it.
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      for (let i = levels - 1; i; i--) {
        this.pass(this.grow, chain[i], chain[i - 1])
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      gl.disable(gl.BLEND)
    }
    this.pass(this.finish, flat)
    gl.activeTexture(gl.TEXTURE7)
    gl.bindTexture(gl.TEXTURE_2D, chain[0].texture)
    gl.uniform1f(this.finish.glow, bloom ? 0.105 : 0)
    gl.uniform1f(this.finish.rush, rush)
    gl.uniform1f(this.finish.time, time % 1)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    // Leave nothing bound that the next frame renders into.
    for (const unit of [6, 7]) {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, null)
    }
    gl.bindVertexArray(null)
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.CULL_FACE)
    gl.activeTexture(gl.TEXTURE0)
  }
}
