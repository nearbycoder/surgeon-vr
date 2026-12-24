// Every sound comes from an edited recording. The mixer positions the original
// clips at the Blood XR contact point and rate-limits coalesced strokes.
import {cues} from '../audio/cues.js'
import {nurse} from '../audio/nurse.js'
import {IN_HEAD} from '../bxr/host/abi.js'

const levels=[.66,.79,.68,.33,.31,.28,.49,.58,.51,.29,.29,.35,.53,.46,.49,.6,.73,.73,.78,.55,.28,.19,.49,.32,.21,.45,.42,.39,.48,.74,.52,.75,.54,.44,.4,.5]

export class WardAudio {
  constructor() {
    this.volume=.7
    this.last=new Float64Array(cues.length).fill(-3)
    this.voices=new Set()
    this.active=false
    this.ambience=false
  }
  unlock() {
    if(!globalThis.AudioContext) return
    if(!this.ctx) {
      const ctx=this.ctx=new AudioContext({latencyHint:'interactive'})
      const bus=this.bus=ctx.createGain()
      bus.gain.value=this.volume
      const cap=ctx.createDynamicsCompressor()
      cap.threshold.value=-15;cap.ratio.value=6
      bus.connect(cap).connect(ctx.destination)
      const load=async name=>{
        const r=await fetch(new URL('../audio/'+name+'.mp3',import.meta.url))
        if(!r.ok) throw Error('Could not load '+name)
        return ctx.decodeAudioData(await r.arrayBuffer())
      }
      this.loaded=Promise.all([
        load('nurse').then(b=>{this.nurse=b}),
        load('foley').then(b=>{this.sounds=b}),
        load('ward').then(b=>{
          const loop=ctx.createBufferSource(),g=this.room=ctx.createGain()
          loop.buffer=b;loop.loop=true;g.gain.value=0
          loop.connect(g).connect(bus)
          loop.start()
          this.update()
        })
      ]).catch(e=>console.warn('Audio is unavailable',e))
    }
    if(this.ctx.state==='suspended') this.ctx.resume().catch(()=>{})
  }
  enable(on,ambience=on) {
    this.active=on;this.ambience=ambience
    if(on) this.unlock()
    this.update()
    if(!on) {
      for(const src of this.voices) src.stop()
      this.voices.clear()
      this.talking=null
    }
  }
  set(value) {
    this.volume=Math.max(0,Math.min(value,1))
    this.update()
  }
  update() {
    if(!this.ctx) return
    const now=this.ctx.currentTime
    this.bus.gain.setTargetAtTime(this.active?this.volume:0,now,.017)
    if(this.room) this.room.gain.setTargetAtTime(this.ambience?.34:0,now,.2)
  }
  play(id,gain=1,pos=null) {
    if(!this.active||!this.sounds||this.volume===0||!cues[id]) return
    const ctx=this.ctx,now=ctx.currentTime
    const wait=id===4||id===5?.51:id===6?.89:id===9||id===12?.58:.066
    if(now-this.last[id]<wait||this.voices.size>=18) return
    this.last[id]=now
    const source=ctx.createBufferSource(),g=ctx.createGain()
    const [at,duration]=cues[id]
    source.buffer=this.sounds
    g.gain.value=gain*levels[id]
    source.connect(g)
    if(pos) {
      const p=ctx.createPanner()
      p.panningModel='equalpower'
      p.refDistance=.82;p.maxDistance=8;p.rolloffFactor=.56
      p.positionX.value=pos[0];p.positionY.value=pos[1];p.positionZ.value=pos[2]
      g.connect(p).connect(this.bus)
    } else g.connect(this.bus)
    this.voices.add(source)
    source.onended=()=>{this.voices.delete(source);source.disconnect();g.disconnect()}
    source.start(now,at,duration)
  }
  // One line at a time, from wherever the nurse is hanging.
  speak(key,pos,delay=.35) {
    const line=nurse[key]
    if(!line||!this.active||!this.nurse||this.volume===0) return false
    this.hush()
    const ctx=this.ctx,at=ctx.currentTime+delay
    const source=ctx.createBufferSource(),g=ctx.createGain(),p=ctx.createPanner()
    source.buffer=this.nurse
    g.gain.value=1.05
    p.panningModel='equalpower';p.refDistance=1.1;p.maxDistance=8;p.rolloffFactor=.4
    p.positionX.value=pos[0];p.positionY.value=pos[1];p.positionZ.value=pos[2]
    source.connect(g).connect(p).connect(this.bus)
    this.voices.add(source)
    this.talking=source
    source.onended=()=>{
      this.voices.delete(source);source.disconnect();g.disconnect();p.disconnect()
      if(this.talking===source)this.talking=null
    }
    source.start(at,line[0],line[1])
    return true
  }
  hush() {
    if(!this.talking) return
    const source=this.talking
    this.talking=null
    source.stop()
  }
  listen(x) {
    if(!this.ctx||!this.active) return
    const l=this.ctx.listener
    if(!l.positionX) return
    const a=x.input,h=IN_HEAD
    l.positionX.value=a[h];l.positionY.value=a[h+1];l.positionZ.value=a[h+2]
    const q=a[h+3],y=a[h+4],z=a[h+5],w=a[h+6]
    l.forwardX.value=-2*(q*z+w*y);l.forwardY.value=-2*(y*z-w*q);l.forwardZ.value=-1+2*(q*q+y*y)
    l.upX.value=2*(q*y-w*z);l.upY.value=1-2*(q*q+z*z);l.upZ.value=2*(y*z+w*q)
  }
  events(s,pulse) {
    this.listen(s.x)
    const a=s.state
    for(let i=0;i<a[46];i++) {
      const j=240+i*8,id=a[j],pos=a.subarray(j+1,j+4),hand=a[j+4]
      if(hand<2 && pulse) pulse(hand,a[j+5],a[j+6])
      this.play(id,a[j+7],pos)
      if((id===0||id===1||id===4||id===5||id===14)&&s.settings.gore>0) this.play(id===4?35:16,.53,pos)
      if(id===18 && a[36]>0) this.play(31,.86,pos)
      if(id===17&&a[18]===2&&a[20]===17) this.play(33,.9,pos)
      if(id===23&&a[11]===7) this.play(32,.88,pos)
      if(id===23&&a[11]===1) this.play(34,.85,pos)
    }
  }
}

export const audio=new WardAudio()
