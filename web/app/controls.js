import {instruments} from './catalog.js'

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const mod=(a,n)=>(a%n+n)%n

class PointerQueue {
  constructor(index){
    this.poses=[]
    this.index=index
    this.angle=0
    this.id=null
    this.visible=false
    this.held=false
    this.x=index===0?-.22:.22
    this.z=.08
  }
  pose(x,z,held,visible=true){
    const q=this.poses,last=q.at(-1)
    // Preserve down/up transitions and corners. Replace redundant samples so
    // an 8000 Hz gaming mouse cannot make a tool progressively fall behind.
    const pose={x,z,held,visible}
    if(last&&last.held===held&&last.visible===visible){
      if(!held||q.length>=4||Math.hypot(x-last.x,z-last.z)<.023){
        q[q.length-1]=pose
        return
      }
      const prev=q.at(-2)
      if(prev&&prev.held&&Math.abs((last.x-prev.x)*(z-last.z)-(last.z-prev.z)*(x-last.x))<.00023){
        q[q.length-1]=pose
        return
      }
    }
    if(q.length<16)q.push(pose)
    else q[q.length-1]=pose
  }
  flush(s){
    if(this.poses.length)Object.assign(this,this.poses.shift())
    if(this.visible)s.point(this.index,this.x,.054,this.z,this.held,this.angle)
    else s.hide(this.index)
  }
}

export class Controls {
  constructor(game){
    this.g=game
    this.canvas=game.stage.canvas
    this.keys=new Set()
    this.cancel()
    this.bind()
  }
  get s(){return this.g.stage.sim}
  get live(){return this.g.playing&&!this.g.paused&&!this.g.xr&&!this.g.transition&&!this.g.terminal}
  get main(){return Number(!this.s?.settings.left)}
  get team(){return this.s?.options.mode===11}
  cancel(){
    this.keys.clear()
    this.hands=[new PointerQueue(0),new PointerQueue(1)]
    this.held=new Map()
    this.equip=this.main
    this.rotate=null
    if(this.s){this.s.hide(0);this.s.hide(1)}
  }
  map(e) {
    const cam=this.s.camera,b=this.canvas.getBoundingClientRect()
    const x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height
    let p=cam.unproject(x,y,this.s.settings,.068)
    if(Math.abs(p[0])>.26)p=cam.unproject(x,y,this.s.settings,.04)
    return [clamp(p[0],-.82,.82),clamp(p[2],-.62,.62)]
  }
  down(e) {
    if(!this.live)return
    if(e.button===2){this.rotate=e.pointerId;this.canvas.setPointerCapture(e.pointerId);return}
    if(e.button!==0||this.held.has(e.pointerId))return
    let i=this.main
    if(this.hands[i].id!==null||e.shiftKey)i=1-i
    if(this.hands[i].id!==null)return
    const hand=this.hands[i]
    this.canvas.setPointerCapture(e.pointerId)
    hand.id=e.pointerId;this.held.set(e.pointerId,hand)
    hand.pose(...this.map(e),true)
    if(this.s.settings.mute===false)this.g.resumeAudio()
  }
  move(e) {
    if(!this.live)return
    const hand=this.held.get(e.pointerId)
    if(e.pointerId===this.rotate||(e.buttons&2)!==0) {
      this.hands[this.main].angle+=e.movementX*.017
      return
    }
    if(hand)hand.pose(...this.map(e),true)
    else if(e.pointerType==='mouse'&&this.hands[this.main].id===null)this.hands[this.main].pose(...this.map(e),false)
  }
  up(e,cancelled=false){
    if(e.buttons&1&&e.button===2){this.rotate=null;return}
    const hand=this.held.get(e.pointerId)
    if(e.pointerId===this.rotate)this.rotate=null
    if(!hand)return
    this.held.delete(e.pointerId);hand.id=null
    if(cancelled)hand.pose(hand.x,hand.z,false,false)
    else {
      const [x,z]=this.map(e)
      hand.pose(x,z,false)
      if(e.pointerType!=='mouse')hand.pose(x,z,false,false)
    }
  }
  tool(id,index=this.equip) {
    if(!instruments[id]||!this.s)return
    this.s.tool(index,id)
  }
  applyView(delta,remember=false){
    const {settings:p}=this.s
    if(delta.zoom!=null)delta.zoom=clamp(delta.zoom,.7,1.6)
    if(delta.yaw!=null)delta.yaw=mod(delta.yaw+Math.PI,2*Math.PI)-Math.PI
    this.s.configure(delta)
    Object.assign(this.g.save.data.settings,delta)
    if(remember)this.g.save.write()
    this.g.hud.viewLabel(p)
  }
  view(cmd){
    const p=this.s.settings
    if(cmd==='home')this.applyView({pitch:.995,zoom:1,yaw:0,height:0,offsetX:0,offsetZ:0,reach:1},true)
    if(cmd==='left'||cmd==='right')this.applyView({yaw:p.yaw+(cmd==='left'?-1:1)*Math.PI/8},true)
    if(cmd==='plus'||cmd==='minus')this.applyView({zoom:p.zoom+(cmd==='plus'?.12:-.12)},true)
  }
  keysDown(e){
    if(!this.live||e.altKey||e.ctrlKey||e.metaKey)return
    const key=e.code
    if(key==='Escape'||key==='KeyP'||(key==='Space'&&!this.team)){
      e.preventDefault()
      if(!e.repeat)this.g.pause()
      return
    }
    if(key==='Tab'&&this.team){
      e.preventDefault()
      if(!e.repeat)this.equip=1-this.equip
      return
    }
    if(this.team&&['KeyW','KeyA','KeyS','KeyD','Space'].includes(key)){
      e.preventDefault()
      this.keys.add(key)
      if(key==='Space'&&!e.repeat){
        const h=this.hands[1-this.main];h.pose(h.x,h.z,true)
      }
    }
    if(e.repeat)return
    if(key.startsWith('Digit'))this.tool((Number(key.at(-1))+9)%10)
    if(key==='KeyQ')this.view('left')
    if(key==='KeyE')this.view('right')
    if(key==='Equal')this.view('plus')
    if(key==='Minus')this.view('minus')
    if(key==='KeyR')this.view('home')
    if(key==='KeyF')this.g.hud.triggerIncident()
    if(key==='KeyH')this.g.pause('help')
    if(key==='BracketLeft'||key==='BracketRight')this.hands[this.main].angle+=key==='BracketLeft'?-.4:.4
    if(key==='KeyT')this.tool(this.g.hud.suggested,this.main)
  }
  frame(dt){
    if(!this.live)return
    if(this.team) {
      const h=this.hands[1-this.main]
      if(h.id===null&&h.poses.length===0){
        const dir=key=>Number(this.keys.has(key))
        const x=dir('KeyD')-dir('KeyA'),z=dir('KeyS')-dir('KeyW')
        const angle=this.s.settings.yaw,co=Math.cos(angle),si=Math.sin(angle)
        h.x=clamp(h.x+(co*x-si*z)*dt*.33,-.49,.49)
        h.z=clamp(h.z+(si*x+co*z)*dt*.33,-.4,.4)
        h.held=this.keys.has('Space')
        h.visible=true
      }
    }
    for(const h of this.hands)h.flush(this.s)
  }
  bind(){
    const el=this.canvas
    el.oncontextmenu=e=>e.preventDefault()
    el.onpointerdown=e=>this.down(e)
    el.onpointermove=e=>this.move(e)
    el.onpointerup=e=>this.up(e)
    el.onpointercancel=el.onlostpointercapture=e=>this.up(e,true)
    el.onpointerleave=e=>{
      if(!this.live||this.held.has(e.pointerId)||e.pointerType!=='mouse')return
      const h=this.hands[this.main]
      h.pose(h.x,h.z,false,false)
    }
    el.addEventListener('wheel',e=>{
      if(!this.live||e.ctrlKey)return
      e.preventDefault()
      this.applyView({zoom:this.s.settings.zoom*Math.exp(-clamp(e.deltaY,-150,150)*.0014)})
    },{passive:false})
    document.addEventListener('keydown',e=>this.keysDown(e))
    document.addEventListener('keyup',e=>{
      this.keys.delete(e.code)
      if(this.live&&this.team&&e.code==='Space'){
        const h=this.hands[1-this.main]
        if(h.id===null)h.pose(h.x,h.z,false)
      }
    })
    window.addEventListener('blur',()=>{if(this.live)this.g.pause()})
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&this.live)this.g.pause()})
  }
}
