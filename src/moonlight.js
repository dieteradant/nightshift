// Moonlight comes from the south west, the side the terrain is already lit
// from. Slide every wall along the light onto the plane at sea level and
// keep the highest one: anything below it on the same ray is in shadow.
const size = 2048
const slope = [0.34, -0.32]
const bottom = 600,
  span = 3000

export const moonlight = `
#ifdef PLAIN
float moonlit(vec3 p){return .8;}
#else
uniform highp sampler2DShadow moonMap;
uniform vec4 moonArea;
uniform float moon;
const vec3 toMoon=vec3(${-slope[0]},${-slope[1]},1.)/${Math.hypot(...slope, 1).toFixed(4)};
// 1 in the open, 0 behind a tower.
float moonlit(vec3 p){
  if(moon<.5)return .8;
  vec2 q=(p.xy+p.z*vec2(${slope})-moonArea.xy)/moonArea.zw*.5+.5;
  if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return 1.;
  float depth=1.-(p.z+3.+${bottom}.)/${span}.;
  float sum=0.;
  for(int i=0;i<6;i++){
    float a=float(i)*2.4;
    sum+=texture(moonMap,vec3(q+vec2(cos(a),sin(a))*sqrt(float(i)+.5)*.00062,depth));
  }
  return sum/6.;
}
#endif`
const vertex = `#version 300 es
layout(location=0) in vec3 position;
uniform vec2 origin;
uniform vec4 moonArea;
void main(){
  vec2 q=position.xy+origin+position.z*vec2(${slope});
  gl_Position=vec4((q-moonArea.xy)/moonArea.zw,1.-2.*(position.z+${bottom}.)/${span}.,1.);
}`
const fragment = `#version 300 es
precision lowp float;
void main(){}`

export class Moon {
  constructor(gl, program) {
    this.gl = gl
    this.shader = program(gl, vertex, fragment)
    this.origin = gl.getUniformLocation(this.shader, 'origin')
    this.area = gl.getUniformLocation(this.shader, 'moonArea')
    this.texture = gl.createTexture()
    gl.activeTexture(gl.TEXTURE5)
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size)
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
      [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
    ])
      gl.texParameteri(gl.TEXTURE_2D, name, value)
    this.buffer = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.buffer)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.TEXTURE_2D,
      this.texture,
      0,
    )
    gl.drawBuffers([gl.NONE])
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.activeTexture(gl.TEXTURE0)
  }
  // Leave room on the lit side for towers just outside the frame, and move
  // in whole texels so that shadow edges hold still while driving.
  cover({ x, y, w, h }) {
    const half = [w, h].map((v) => Math.ceil((v / 2 + 260) / 64) * 64)
    const centre = [x + 150, y - 140].map((v, i) => {
      const step = (half[i] * 2) / size
      return Math.round(v / step) * step
    })
    return (this.covered = [...centre, ...half])
  }
  draw(view, paint) {
    const gl = this.gl
    const area = this.cover(view)
    gl.useProgram(this.shader)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.buffer)
    gl.viewport(0, 0, size, size)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.uniform4f(this.area, ...area)
    gl.disable(gl.CULL_FACE)
    paint(this.origin)
    gl.enable(gl.CULL_FACE)
  }
  // Point another shader at the finished map.
  use(shader, on) {
    const gl = this.gl
    const loc =
      (this.users ??= new Map()).get(shader) ??
      this.users
        .set(
          shader,
          ['moonMap', 'moonArea', 'moon'].map((n) =>
            gl.getUniformLocation(shader, n),
          ),
        )
        .get(shader)
    gl.uniform1i(loc[0], 5)
    gl.uniform4f(loc[1], ...(this.covered ?? [0, 0, 1, 1]))
    gl.uniform1f(loc[2], on ? 1 : 0)
  }
}
