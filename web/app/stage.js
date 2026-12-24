import {createGLRenderer} from '../bxr/host/gl/renderer.js'
import {Simulation,loadGame} from './sim.js'
import {Monitor} from './monitor.js'

export class Stage {
  constructor(canvas) {
    this.canvas=canvas
    this.monitor=new Monitor()
    this.compiling=false
    this.version=0
    this.frames=0
    this.rate=0
    this.prev=0
    this.ready=this.init()
  }
  async init(){
    const [gl,module]=await Promise.all([createGLRenderer(this.canvas),loadGame()])
    if(!gl)throw Error('WebGL 2 is unavailable. Enable hardware graphics in your browser to enter the operating room.')
    this.gl=gl;this.module=module
    this.observer=new ResizeObserver(()=>this.size())
    this.observer.observe(this.canvas)
    this.size()
    return this
  }
  size(){
    const {canvas,sim}=this
    const width=canvas.clientWidth||1,height=canvas.clientHeight||1
    const q=sim?.settings.quality??1
    const scale=Math.min(devicePixelRatio||1,[1,1.6,2][q],Math.sqrt([950000,2100000,3700000][q]/(width*height)))
    this.aspect=width/height
    const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale))
    if(w!==canvas.width||h!==canvas.height) {canvas.width=w;canvas.height=h}
  }
  async load(options,setup){
    const n=++this.version
    this.compiling=true
    await this.ready
    if(this.version!==n)return null
    if(this.sim){this.sim.free();this.sim=null;this.gl.reset()}
    const s=this.sim=new Simulation(this.module,options)
    this.size()
    setup?.(s)
    // Prime the mesh streams without consuming a frame of the operation timer.
    s.flat(0,0,this.aspect)
    s.x.sync(this.gl);s.refresh()
    this.monitor.draw(s,0,true)
    this.gl.setTexture(9,this.monitor.canvas)
    this.gl.prepare(s.x)
    await this.gl.ready()
    if(this.version!==n)return null
    this.compiling=false
    return s
  }
  draw(time,xrFrame,xrPose) {
    const {sim:s,gl}=this
    s.x.sync(gl);s.refresh()
    // Lower the shadow budget first when the headset asks for cheaper frames.
    const quality=Math.max(0,s.settings.quality-(xrFrame?this.pressure||0:0))
    gl.begin(s.x,s.commands[37]?0:[0,512,1024][quality],s.get('zoom'))
    if(!s.commands[37] && this.monitor.draw(s,time,false,gl))gl.setTexture(9,this.monitor.canvas)
    if(xrFrame) gl.drawXR(s.x,xrFrame,xrPose)
    else gl.drawFlat(s.x)
    this.frames++
    if(time-this.prev>.64) {this.rate=this.frames/(time-this.prev);this.prev=time;this.frames=0}
  }
  flat(time,dt) {
    if(!this.sim||this.compiling)return
    this.sim.flat(time,dt,this.aspect)
    this.draw(time)
  }
  release(){
    this.version++
    if(this.sim){ this.sim.free();this.gl.reset();this.sim=null }
    this.observer?.disconnect()
  }
}
