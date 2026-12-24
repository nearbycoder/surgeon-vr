// Vital Error extension. A single orthographic light volume follows the table.
// Only the opaque instrument and patient batches cast, and both eyes reuse the
// same depth image. The mobile fallback still has the soft contact decals.
import * as abi from '../abi.js'
import {pointInstances} from './meshes.js'

const vertex = `#version 300 es
layout(location=0) in vec3 a_pos;
layout(location=3) in vec3 i_pos;
layout(location=5) in vec4 i_rot;
layout(location=6) in vec4 i_scale;
uniform vec4 u_light;
void main() {
  vec3 p = a_pos*i_scale.xyz;
  p += 2.0*cross(i_rot.xyz, cross(i_rot.xyz,p) + i_rot.w*p);
  p += i_pos-u_light.xyz;
  gl_Position = vec4((p.xz + vec2(0.22,0.26)*p.y)*u_light.w, -p.y*1.75, 1.0);
}`
const fragment = `#version 300 es
precision mediump float;
void main() {}`

export const lampGLSL = `
#if SHADE == WARD || SHADE == FLESH || SHADE == SPLASH || SHADE == BLOOD
uniform highp sampler2DShadow u_surgical;
float castShade(highp vec3 world) {
  highp float texel = e_horizon.w;
  if(texel<=0.0)return 1.0;
  highp vec3 p = world - e_lamp.xyz + vec3(-0.096,0.724,-0.069);
  highp vec2 q = (p.xz + vec2(0.22,0.26)*p.y)*e_ground.w;
  highp float edge = max(max(abs(q.x), abs(q.y)),abs(1.75*p.y));
  if(edge>0.995)return 1.0;
  highp vec2 uv = 0.5+0.5*q;
  highp float z = 0.5-0.875*p.y-texel*1.19;
  highp float lit = texture(u_surgical,vec3(uv,z));
  // A rotated, bilinear-filtered four-tap pattern on the larger depth map.
  if(texel<0.0015){
    highp vec2 d = vec2(0.9,1.6)*texel;
    highp vec2 e = vec2(d.y,-d.x);
    lit = lit*0.24+0.19*(
      texture(u_surgical,vec3(uv+d,z))+texture(u_surgical,vec3(uv-d,z))+
      texture(u_surgical,vec3(uv+e,z))+texture(u_surgical,vec3(uv-e,z)));
  }
  return 1.0-0.62*(1.0-lit)*(1.0-smoothstep(0.87,0.995,edge));
}
// The lamp seen in something wet: a ring of eight bulbs. Soft is how blurred the mirror
// is, in metres. Tight draws the ring smaller than it is, for things as small as a drop.
float bulbsIn(highp vec3 at, vec3 ray, float soft, float tight) {
  if(ray.y<0.12)return 0.0;
  soft += min(0.12,length(fwidth(ray))*0.35);
  highp vec2 q = at.xz + ray.xz*((e_lamp.y-at.y)/ray.y) - e_lamp.xz;
  q *= tight;
  highp float far = length(q);
  highp float turn = (fract(atan(q.y,q.x)*1.2732395+0.5)-0.5)*0.7853982;
  highp float d = length(vec2(far-0.200,turn*0.200));
  float ring = 1.0-smoothstep(0.052-soft*0.3,0.062+soft,d);
  return ring + 0.35*(1.0-smoothstep(0.03,0.05+soft,far));
}
#endif`

function depthProgram(gl) {
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    const error=gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw Error(error||'Depth shader unavailable')
  }
  return program
}

export class LampMap {
  constructor(gl) {
    this.gl=gl
    this.depth=null
    this.size=0
    this.texel=0
    this.scale=0
    this.broken=false
    this.fbo=gl.createFramebuffer()
    this.resize(1)
  }
  resize(size) {
    if(this.size===size||this.broken)return
    const {gl}=this
    this.size=size
    gl.activeTexture(gl.TEXTURE2)
    if(this.depth)gl.deleteTexture(this.depth)
    const image=this.depth=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,image)
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT16,size,size)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,image,0)
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
    this.broken=gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }
  bind() {
    const {gl}=this
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D,this.depth)
  }
  draw(renderer,x,slot,size,scale) {
    const {gl,flags,stats,baseInstance,meshes,instances}=renderer
    this.texel=0
    stats.shadowDraws=0
    stats.shadowTriangles=0
    if(!size||x.blank||this.broken||gl.isContextLost())return
    this.resize(size)
    if(this.broken)return
    if(!this.program) {
      try{
        this.program=depthProgram(gl)
        this.light=gl.getUniformLocation(this.program,'u_light')
      }catch(e){
        this.broken=true
        console.warn('Using contact decals only.',e.message)
        return
      }
    }
    this.texel=1/size
    this.scale=1/(.669*scale)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo)
    gl.viewport(0,0,size,size)
    gl.disable(gl.SCISSOR_TEST)
    gl.disable(gl.STENCIL_TEST)
    gl.disable(gl.BLEND)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(1.5,2)
    gl.depthMask(true)
    gl.colorMask(false,false,false,false)
    gl.clearDepth(1)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.useProgram(this.program)
    const {env,draws}=x,j=abi.ENV_LAMP
    gl.uniform4f(this.light,env[j]+.096,env[j+1]-.724,env[j+2]+.069,this.scale)
    gl.bindBuffer(gl.ARRAY_BUFFER,instances[slot])
    const count=x.out[abi.OUT_DRAWS]
    for(let i=0,d=0;i<count;i++,d+=abi.DRAW_STRIDE) {
      if(!(flags[draws[d+abi.DRAW_MATERIAL]]&abi.MATF_CASTER))continue
      const mesh=meshes[draws[d+abi.DRAW_MESH]]
      const n=draws[d+abi.DRAW_COUNT],first=draws[d+abi.DRAW_FIRST]
      if(!mesh||!mesh.count||!n)continue
      gl.bindVertexArray(mesh.vaos[slot])
      if(baseInstance)baseInstance.drawElementsInstancedBaseVertexBaseInstanceWEBGL(gl.TRIANGLES,mesh.count,mesh.type,0,n,0,first)
      else {
        if(mesh.firsts[slot]!==first){
          pointInstances(gl,first)
          mesh.firsts[slot]=first
        }
        gl.drawElementsInstanced(gl.TRIANGLES,mesh.count,mesh.type,0,n)
      }
      stats.shadowDraws++
      stats.shadowTriangles+=mesh.count*n/3
    }
    gl.disable(gl.POLYGON_OFFSET_FILL)
    gl.colorMask(true,true,true,true)
    gl.bindVertexArray(null)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }
}
