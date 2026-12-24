// Every sound comes from an edited recording. The mixer positions the original
// clips at the Blood XR contact point and rate-limits coalesced strokes.
import {cues} from '../audio/cues.js'
import {nurse} from '../audio/nurse.js'
import {patients} from '../audio/patients.js'
import {motors,radio} from '../audio/loops.js'
import {IN_HEAD} from '../bxr/host/abi.js'

const levels=[.66,.79,.68,.33,.31,.28,.49,.58,.51,.29,.29,.35,.53,.46,.49,.6,.73,.73,.78,.55,.28,.19,.49,.32,.21,.45,.42,.39,.48,.74,.52,.75,.54,.44,.4,.5]

// A small hard room, made of noise: a few early slaps off the walls and a short bright tail.
function tiles(ctx) {
  const n=Math.floor(ctx.sampleRate*.62),b=ctx.createBuffer(2,n,ctx.sampleRate)
  for(let c=0;c<2;c++) {
    const x=b.getChannelData(c);let low=0,seed=c?77771:31337
    const noise=()=>{seed=seed*16807%2147483647;return seed/1073741823.5-1}
    for(let i=0;i<n;i++) {
      const t=i/ctx.sampleRate
      low+=(noise()-low)*(.62-.42*t/.62)
      x[i]=low*.028*Math.exp(-t*8.6)*Math.min(1,t/.012)
    }
    for(const [ms,g] of c?[[9.1,.17],[15.7,.12],[23.9,.09],[37,.05]]:[[7.4,.18],[17.3,.11],[27.1,.08],[33,.06]])x[Math.floor(ms*ctx.sampleRate/1000)]+=g
  }
  return b
}

export class WardAudio {
  constructor() {
    this.volume=.7
    this.last=new Float64Array(cues.length).fill(-3)
    this.voices=new Set()
    this.active=false
    this.ambience=false
    this.motors=[null,null]
    this.level=0
    this.music=.5
    this.tempo=1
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
      // Three desks: what is done, what is said, and the radio. Speech presses the other two down,
      // and a stopped heart puts them behind glass.
      const glass=this.glass=ctx.createBiquadFilter()
      glass.type='lowpass';glass.frequency.value=20000;glass.Q.value=.4
      this.work=ctx.createGain();this.speech=ctx.createGain();this.band_=ctx.createGain()
      this.work.connect(glass);this.band_.connect(glass);glass.connect(bus);this.speech.connect(bus)
      // Tile on every side of the room, and all of it answers back.
      const hall=ctx.createConvolver(),wet=ctx.createGain()
      hall.normalize=false;hall.buffer=tiles(ctx);wet.gain.value=.36
      glass.connect(hall);this.speech.connect(hall);hall.connect(wet).connect(bus)
      const load=async name=>{
        const r=await fetch(new URL('../audio/'+name+'.mp3',import.meta.url))
        if(!r.ok) throw Error('Could not load '+name)
        return ctx.decodeAudioData(await r.arrayBuffer())
      }
      this.loaded=Promise.all([
        load('nurse').then(b=>{this.nurse=b}),
        load('patients').then(b=>{this.patients=b}),
        load('motors').then(b=>{this.engines=b}),
        load('radio').then(b=>{
          const set=this.record=ctx.createBufferSource(),g=this.dial=ctx.createGain(),p=ctx.createPanner()
          set.buffer=b;set.loop=true;[set.loopStart,set.loopEnd]=radio
          g.gain.value=0
          p.panningModel='equalpower';p.refDistance=1.4;p.maxDistance=9;p.rolloffFactor=.5
          p.positionX.value=1.35;p.positionY.value=1.55;p.positionZ.value=-1.7
          set.connect(g).connect(p).connect(this.band_)
          set.start(0,radio[0])
          this.update()
        }),
        load('foley').then(b=>{this.sounds=b}),
        load('ward').then(b=>{
          const loop=ctx.createBufferSource(),g=this.room=ctx.createGain()
          loop.buffer=b;loop.loop=true;g.gain.value=0
          loop.connect(g).connect(this.band_)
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
      this.talking=null;this.mouth=null
      this.motor(0,null);this.motor(1,null);this.tone(false)
    }
  }
  set(value) {
    this.volume=Math.max(0,Math.min(value,1))
    this.update()
  }
  tune(value) {this.music=value;this.update()}
  update() {
    if(!this.ctx) return
    const now=this.ctx.currentTime
    this.bus.gain.setTargetAtTime(this.active?this.volume:0,now,.017)
    if(this.room) this.room.gain.setTargetAtTime(this.ambience?.34:0,now,.2)
    if(this.dial) this.dial.gain.setTargetAtTime(this.ambience?this.music*(this.ducked?.38:.85):0,now,.12)
  }
  // The radio hurries with the patient, drags as they drift off and stops when they do.
  band(tempo,ducked=false) {
    if(!this.record||(Math.abs(tempo-this.tempo)<.004&&ducked===this.ducked)) return
    const stop=tempo<.05||this.tempo<.05
    this.tempo=tempo
    if(ducked!==this.ducked){this.ducked=ducked;this.update()}
    this.record.playbackRate.setTargetAtTime(Math.max(.0001,tempo),this.ctx.currentTime,stop?.22:.7)
  }
  // One continuous motor for each hand, bent by what it is cutting.
  motor(i,name,pitch=1,gain=0,pos=null) {
    let m=this.motors[i]
    if(m&&m.name!==name) {
      const {src,g}=m,t=this.ctx.currentTime
      g.gain.setTargetAtTime(0,t,.035);src.stop(t+.22)
      m=this.motors[i]=null
    }
    if(!name||!this.active||!this.engines||this.volume===0) return
    const ctx=this.ctx
    if(!m) {
      const src=ctx.createBufferSource(),g=ctx.createGain(),p=ctx.createPanner()
      src.buffer=this.engines;src.loop=true;[src.loopStart,src.loopEnd]=motors[name]
      g.gain.value=0
      p.panningModel='equalpower';p.refDistance=.82;p.maxDistance=8;p.rolloffFactor=.56
      src.connect(g).connect(p).connect(this.work)
      src.onended=()=>{src.disconnect();g.disconnect();p.disconnect()}
      src.start(0,motors[name][0]+Math.random())
      m=this.motors[i]={name,src,g,p}
    }
    const t=ctx.currentTime
    m.src.playbackRate.setTargetAtTime(Math.max(.1,pitch),t,.03)
    m.g.gain.setTargetAtTime(gain,t,.025)
    if(pos){m.p.positionX.value=pos[0];m.p.positionY.value=pos[1];m.p.positionZ.value=pos[2]}
  }
  // The one note nobody in a hospital wants to hear.
  tone(on) {
    if(on===!!this.flat||on&&(!this.active||!this.ctx)) return
    const ctx=this.ctx,t=ctx.currentTime
    if(!on){this.flat.g.gain.setTargetAtTime(0,t,.03);this.flat.osc.stop(t+.2);this.flat=null;return}
    const osc=ctx.createOscillator(),g=ctx.createGain()
    osc.frequency.value=988;g.gain.value=0
    g.gain.setTargetAtTime(.055,t+.25,.05)
    osc.connect(g).connect(this.bus);osc.start()
    osc.onended=()=>{osc.disconnect();g.disconnect()}
    this.flat={osc,g}
  }
  // Called every frame. `far` is how far away the world sounds, 0 to 1.
  desk(far=0) {
    if(!this.ctx) return
    const t=this.ctx.currentTime,line=this.mouth||this.talking,down=line?.62:1
    if(down!==this.down){this.down=down;this.work.gain.setTargetAtTime(down,t,down<1?.04:.22)}
    if(far!==this.far){this.far=far;this.glass.frequency.setTargetAtTime(20000*Math.pow(.034,far),t,far?.35:.12)}
  }
  // A patient's line, from the patient's mouth.
  groan(key,pos,delay=0) {
    const line=patients[key]
    if(!line||!this.active||!this.patients||this.volume===0) return false
    this.shush()
    const ctx=this.ctx,at=ctx.currentTime+delay
    const source=ctx.createBufferSource(),g=ctx.createGain(),p=ctx.createPanner()
    source.buffer=this.patients
    g.gain.value=1.4
    p.panningModel='HRTF';p.refDistance=.9;p.maxDistance=8;p.rolloffFactor=.45
    p.positionX.value=pos[0];p.positionY.value=pos[1];p.positionZ.value=pos[2]
    source.connect(g).connect(p).connect(this.speech)
    this.voices.add(source)
    const mouth=this.mouth={source,at,line}
    source.onended=()=>{
      this.voices.delete(source);source.disconnect();g.disconnect();p.disconnect()
      if(this.mouth===mouth)this.mouth=null
    }
    source.start(at,line[0],line[1])
    return true
  }
  shush() {
    const m=this.mouth
    this.mouth=null
    m?.source.stop()
  }
  // How wide the word being spoken right now opens a mouth.
  jaw() {
    const m=this.mouth
    if(!m) return this.level*=.6
    const t=this.ctx.currentTime-m.at
    let sum=0
    if(t>0&&t<m.line[1]) {
      const b=this.patients,x=b.getChannelData(0),from=Math.floor((m.line[0]+t)*b.sampleRate)
      for(let i=0;i<480;i+=4) sum+=Math.abs(x[from+i]||0)
    }
    return this.level+=(Math.min(1,sum/120*6.5)-this.level)*.5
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
      g.connect(p).connect(this.work)
    } else g.connect(this.work)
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
    g.gain.value=1.12
    p.panningModel='HRTF';p.refDistance=1.1;p.maxDistance=8;p.rolloffFactor=.4
    p.positionX.value=pos[0];p.positionY.value=pos[1];p.positionZ.value=pos[2]
    source.connect(g).connect(p).connect(this.speech)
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
  events(s,pulse,feel,now=0) {
    this.listen(s.x)
    const a=s.state
    for(let i=0;i<a[46];i++) {
      const j=240+i*8,id=a[j],pos=a.subarray(j+1,j+4),hand=a[j+4]
      if(hand<2 && pulse) feel?feel.knock(hand,id,a[j+5],a[j+6],pulse,now):pulse(hand,a[j+5],a[j+6])
      // A running motor already has its own voice.
      if(hand<2 && this.motors[hand] && id===a[52+hand] && id!==9) continue
      // Nobody hears a heart until there is something wrong with it.
      const gain=id===30&&hand>1?a[j+7]*(.45+2.3*a[425]):a[j+7]
      this.play(id,gain,pos)
      if((id===0||id===1||id===4||id===5||id===14)&&s.settings.gore>0) this.play(id===4?35:16,.53,pos)
      if(id===18 && a[36]>0) this.play(31,.86,pos)
      if(id===17&&a[18]===2&&a[20]===17) this.play(33,.9,pos)
      if(id===23&&a[11]===7) this.play(32,.88,pos)
      if(id===23&&a[11]===1) this.play(34,.85,pos)
    }
  }
}

export const audio=new WardAudio()
