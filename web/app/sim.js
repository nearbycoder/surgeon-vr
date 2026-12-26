// The browser only supplies controls, storage, and the Blood XR device interface.
// Numbered fields shared with surgery/exports.blood are kept in one adapter.
import { Experience, compile } from '../bxr/host/core.js'
import * as abi from '../bxr/host/abi.js'

import {defaults} from "./defaults.js"
export {defaults}
export const STAT=Object.freeze(Object.fromEntries((
  'blood oxygen sleep bpm pressure phase leak elapsed timer timed result incident eventTime bags airWait gasWait '+
  'progress length action slot item node nodes meter message ttl mistakes score stars satisfaction recovery '+
  'cash rep saves missed bonus shock removed active wet drops spray spread closure reservoir selection events clock '+
  'species chapter room zone leftTool rightTool leftHeat rightHeat leftCargo rightCargo donor panel x y z zoom'
).split(' ').map((key,i)=>[key,i])))

let compiled
export function loadGame(){
  return compiled ??= compile(fetch(new URL('../vital.wasm',import.meta.url))).catch(e=>{compiled=null;throw e})
}
export class Simulation {
  constructor(module, options={}) {
    this.options={ id:0, mode:0, seed:1, shift:0, room:99, uniform:0, demo:false, body:99, gear:[], ...options }
    const o=this.options
    const s=this.settings={...defaults,...o.settings}
    const x=this.x=Experience.of(module)
    this.base=x.at.scratch+128
    // The host scratch area has 1024 words. Mesh transfers use only its first few.
    this.commands=new Float32Array(64)
    this.refresh()
    this.config.set([o.id,o.mode,o.seed&0xffffff,o.shift,s.difficulty,s.gore,s.quality,s.precision,
      o.room,o.uniform,Number(o.demo),o.body,Number(s.auto),Number(s.left),Number(s.reduced),99])
    for(let i=0;i<24;i++) this.config[16+i]=o.gear[i]??0
    this.config[40]=o.unit??0
    this.config[41]=Number(!!o.lesson)
    x.e.ve_start(x.h,this.base,42)
    this.refresh()
    this.configure(s)
    this.camera=new Camera()
    this.read()
  }
  refresh() {
    const buffer=this.x.e.memory.buffer
    if (this.buffer===buffer) return
    this.buffer=buffer
    this.x.refreshViews()
    this.config=new Float32Array(buffer,this.base,64)
    this.state=new Float32Array(buffer,this.base+256,464)
  }
  configure(s) {
    Object.assign(this.settings,s)
    const a=this.commands, p=this.settings
    a[6]=p.height;a[7]=p.yaw;a[8]=p.reach;a[9]=p.zoom
    a[10]=p.offsetX;a[11]=p.offsetZ;a[12]=p.movement;a[13]=p.turn
    a[15]=p.precision;a[16]=Number(p.auto);a[17]=Number(p.pointing)
    a[18]=p.gore;a[19]=Number(p.reduced)
    a[36]=Number(p.guide);a[43]=Number(p.left)
  }
  read() {
    this.x.e.ve_report(this.x.h,this.base+256,464)
    this.refresh()
  }
  get(key){return this.state[STAT[key]]}
  tool(hand,id){this.commands[1+hand]=id+1}
  charts(n){this.commands[44]=n}
  // Close the player's eyes for them, before the room changes.
  dark(on=true){this.commands[45]=Number(on)}
  measure(){this.commands[46]=1}
  // How far a spoken word opens the patient's mouth, 0 to 1.
  talk(level){this.commands[47]=level}
  station(id){this.commands[3]=id}
  sandbox(id,item=0){this.commands[4]=id;this.commands[5]=item}
  pause(on=true){this.commands[0]=Number(on)}
  interrupt(){this.commands[48]=1}
  point(index, x, y, z, down=false, angle=0, direct=false) {
    const a=this.commands, i=20+8*index
    a[i]=1+(down?2:0)+(direct?8:0)
    a[i+1]=x;a[i+2]=y;a[i+3]=z
    a[i+4]=0;a[i+5]=Math.sin(angle*0.5);a[i+6]=0;a[i+7]=Math.cos(angle*0.5)
  }
  hide(index){this.commands[20+8*index]=0}
  frame(seconds,dt) {
    const x=this.x
    this.refresh()
    this.config.set(this.commands)
    x.e.ve_control(x.h,this.base,64)
    this.commands.fill(0,1,6)
    this.commands[14]=0;this.commands[46]=0;this.commands[48]=0
    x.input[abi.IN_TIME]=seconds
    x.input[abi.IN_DT]=dt
    x.frame()
    this.read()
  }
  flat(seconds,dt,aspect=1.6) {
    const a=this.state,carrying=[2,12,15,16].includes(a[18])||this.options.mode===2
    this.camera.minWidth=carrying&&!this.options.demo?Math.max(1.135,1.02*this.settings.zoom):this.camera.minWidth
    if(!carrying&&!this.options.demo)this.camera.minWidth=1.135
    this.camera.write(this.x.input,aspect,this.settings)
    this.frame(seconds,dt)
  }
  free(){this.x.free()}
}

export class Camera {
  constructor(){
    this.target=[0,0.933,-0.545]
    this.pitch=0.995;this.yaw=0;this.distance=1.115;this.span=0.426;this.minWidth=1.135
    this.eye=[0,0,0];this.right=[1,0,0];this.up=[0,1,0];this.back=[0,0,1]
    this.ray=[0,0,0]
    this.automatic=true
  }
  write(input,aspect,settings={}) {
    const t=this.target, y=this.yaw, p=this.pitch
    if(this.automatic) {
      t[0]=settings.offsetX??0;t[1]=0.932+(settings.height??0);t[2]=-0.599+(settings.offsetZ??0)
    }
    const cy=Math.cos(y),sy=Math.sin(y),cp=Math.cos(p),sp=Math.sin(p)
    const e=this.eye,r=this.right,u=this.up,b=this.back
    r[0]=cy;r[1]=0;r[2]=-sy
    u[0]=-sy*sp;u[1]=cp;u[2]=-cy*sp
    b[0]=sy*cp;b[1]=sp;b[2]=cy*cp
    for(let i=0;i<3;i++) e[i]=t[i]+b[i]*this.distance
    const tan=this.tan=Math.max(this.span,this.minWidth*0.5/aspect)/this.distance
    this.aspect=aspect
    input.fill(0)
    input[abi.IN_VIEW_COUNT]=1
    input[abi.IN_MODE]=abi.MODE_FLAT
    input[abi.IN_DEVICE]=abi.DEVICE_DESKTOP
    input[abi.IN_REFRESH_HZ]=60
    const at=abi.IN_HEAD
    input[at]=e[0];input[at+1]=e[1];input[at+2]=e[2]
    input[at+3]=-Math.sin(p/2)*Math.cos(y/2)
    input[at+4]=Math.sin(y/2)*Math.cos(p/2)
    input[at+5]=Math.sin(p/2)*Math.sin(y/2)
    input[at+6]=Math.cos(p/2)*Math.cos(y/2)
    const j=abi.IN_VIEWS
    for(let i=0;i<3;i++) {
      input[j+i*4]=r[i]; input[j+i*4+1]=u[i]; input[j+i*4+2]=b[i]
      input[j+12]-=e[i]*r[i]; input[j+13]-=e[i]*u[i]; input[j+14]-=e[i]*b[i]
    }
    const n=0.012,f=18
    input[j+15]=1
    input[j+16]=1/(tan*aspect);input[j+21]=1/tan
    input[j+26]=-(f+n)/(f-n);input[j+27]=-1;input[j+30]=-2*f*n/(f-n)
    input.copyWithin(j+32,j,j+32)
  }
  // Local point on a table-parallel plane, from top-left normalized screen space.
  unproject(x,y,s,level=0.051) {
    const e=this.eye,r=this.right,u=this.up,b=this.back,d=this.ray
    for(let i=0;i<3;i++) d[i]=r[i]*(2*x-1)*this.tan*this.aspect+u[i]*(1-2*y)*this.tan-b[i]
    const depth=(0.92+s.height+level*s.zoom-e[1])/Math.min(-0.01,d[1])
    const dx=(e[0]+d[0]*depth-s.offsetX)/s.zoom, dz=(e[2]+d[2]*depth+0.54-s.offsetZ)/s.zoom
    const co=Math.cos(s.yaw),si=Math.sin(s.yaw)
    d[0]=co*dx-si*dz;d[1]=level;d[2]=si*dx+co*dz
    return d
  }
  project(x,y,z,s) {
    const co=Math.cos(s.yaw),si=Math.sin(s.yaw),e=this.eye
    const dx=s.offsetX+(co*x+si*z)*s.zoom-e[0]
    const dy=0.92+s.height+y*s.zoom-e[1]
    const dz=s.offsetZ-0.54+(-si*x+co*z)*s.zoom-e[2]
    const dot=a=>dx*a[0]+dy*a[1]+dz*a[2]
    const k=-0.5/(dot(this.back)*this.tan)
    return [0.5+k*dot(this.right)/this.aspect,0.5-k*dot(this.up)]
  }
}
