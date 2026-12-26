// Every sound comes from an edited recording. The mixer positions the original
// clips at the Blood XR contact point and rate-limits coalesced strokes.
import {cues} from '../audio/cues.js'
import {nurse} from '../audio/nurse.js'
import {patients} from '../audio/patients.js'
import {motors,radio} from '../audio/loops.js'
import {partner,touch} from '../audio/theatre.js'
import {IN_HEAD} from '../bxr/host/abi.js'

const levels=[.66,.79,.68,.33,.31,.28,.49,.58,.51,.29,.29,.35,.53,.46,.49,.6,.73,.73,.78,.55,.28,.19,.49,.32,.21,.45,.42,.39,.48,.74,.52,.75,.54,.44,.4,.5]
const tactile={tray:.58,glove:.82,button:.39,monitor:.32}
const GRIP=36,HANDOFF=37,RELEASE=38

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
    this.last={}
    this.voices=new Set()
    this.warnings=new Map()
    this.active=false
    this.ambience=false
    this.motors=[null,null]
    this.level=0
    this.music=.5
    this.dialogue=1
    this.effects=1
    this.opening=null
    this.tempo=1
  }
  get ready(){return this.active&&(this.ctx?.state==='running'||!!this.ctx?.startRendering)}
  unlock() {
    if(!globalThis.AudioContext) return
    if(!this.ctx) {
      try{this.ctx=new AudioContext({latencyHint:'interactive'})}catch{return}
      const ctx=this.ctx
      ctx.onstatechange=()=>{
        if(!this.ready)this.stopVoices()
        this.update()
      }
      const bus=this.bus=ctx.createGain()
      bus.gain.value=0
      const cap=ctx.createDynamicsCompressor()
      cap.threshold.value=-15;cap.ratio.value=6
      // Very short impacts can slip through the compressor's attack. Round
      // just the loudest peaks and leave headroom for speaker conversion.
      const output=this.output=ctx.createWaveShaper()
      output.curve=Float32Array.from({length:1025},(_,i)=>{
        const x=i/512-1,v=Math.abs(x)
        return v<=.66?x:Math.sign(x)*(.66+.22*Math.tanh((v-.66)/.22))
      })
      bus.connect(cap).connect(output).connect(ctx.destination)
      // Three desks: what is done, what is said, and the radio. Speech presses the other two down,
      // and a stopped heart puts them behind glass.
      const glass=this.glass=ctx.createBiquadFilter()
      glass.type='lowpass';glass.frequency.value=20000;glass.Q.value=.4
      this.work=ctx.createGain();this.speech=ctx.createGain();this.band_=ctx.createGain()
      this.fx=ctx.createGain();this.alert=ctx.createGain()
      this.work.connect(this.fx).connect(glass);this.alert.connect(bus)
      this.band_.connect(glass);glass.connect(bus);this.speech.connect(bus)
      const dial=this.dial=ctx.createGain(),p=this.station=ctx.createPanner()
      dial.gain.value=0
      p.panningModel='equalpower';p.refDistance=1.4;p.maxDistance=9;p.rolloffFactor=.5
      p.positionX.value=1.35;p.positionY.value=1.55;p.positionZ.value=-1.7
      p.connect(dial).connect(this.band_)
      // Tile on every side of the room, and all of it answers back.
      const hall=ctx.createConvolver(),wet=ctx.createGain()
      hall.normalize=false;hall.buffer=tiles(ctx);wet.gain.value=.36
      glass.connect(hall);this.speech.connect(hall);hall.connect(wet).connect(bus)
      // A missing recording only loses its own part. There is no queue of
      // impacts or remarks to catch up on when a download finishes.
      const load=async(name,key=name)=>{
        try{
          const signal=globalThis.AbortSignal?.timeout?.(name==='count'?6000:20000)
          const r=await fetch(new URL('../audio/'+name+'.mp3',import.meta.url),{signal})
          if(!r.ok)throw Error(r.status)
          this[key]=await ctx.decodeAudioData(await r.arrayBuffer())
        }catch(e){this[key]=null;console.warn('Audio unavailable: '+name,e)}
        this.update()
      }
      this.loaded=Promise.all([load('partner'),load('touch'),load('count'),load('foley','sounds'),
        load('nurse'),load('patients'),load('motors','engines'),load('ward'),load('radio')])
    }
    if(this.ctx.state==='suspended'||this.ctx.state==='interrupted')this.ctx.resume().catch(()=>{})
  }
  // A fresh chart, even if the last one was still being read out.
  begin(){
    this.enable(false)
    this.last={};this.opening=0;this.tempo=1;this.ducked=false;this.urgent=false
    this.desk(0)
  }
  enable(on,ambience=on) {
    this.active=on;this.ambience=ambience
    if(on) this.unlock()
    if(!on)this.stopVoices()
    this.update()
  }
  stopVoices(){
    for(const src of this.voices)src.stop()
    this.voices.clear();this.warnings.clear()
    this.talking=null;this.mouth=null;this.level=0;this.ducked=false
    this.motor(0,null);this.motor(1,null);this.tone(false)
  }
  configure(p) {
    this.volume=p.mute?0:p.volume
    this.music=p.music
    this.dialogue=p.dialogue
    this.effects=p.effects
    if(!this.dialogue||!this.volume||!p.voice)this.hush()
    if(!this.dialogue||!this.volume||!p.patients)this.shush()
    if(!this.effects){this.motor(0,null);this.motor(1,null);this.tone(false)}
    this.update()
  }
  // Instrument Count plays through once, then the radio takes over. A
  // paused opening resumes in place. Stopping a source never starts another.
  soundtrack(on) {
    const ctx=this.ctx,now=ctx.currentTime
    if(this.record&&!on){
      if(!this.record.loop)this.opening+=now-this.started
      this.record.stop();this.record.disconnect();this.record=null
    }
    if(!on||this.record)return
    if(this.count===null||this.count&&this.opening>=this.count.duration)this.opening=null
    const intro=this.opening!==null,b=intro?this.count:this.radio
    if(!b)return
    const src=this.record=ctx.createBufferSource()
    src.buffer=b
    src.onended=()=>{
      if(this.record!==src)return
      src.disconnect();this.record=null;this.opening=null
      this.update()
    }
    if(intro){
      this.started=now
      src.connect(this.dial);src.start(0,this.opening)
    }else{
      src.loop=true;[src.loopStart,src.loopEnd]=radio
      src.playbackRate.value=Math.max(.0001,this.tempo)
      src.connect(this.station);src.start(0,radio[0])
    }
  }
  update() {
    if(!this.ctx) return
    const ctx=this.ctx,now=ctx.currentTime,live=this.ready&&this.ambience&&this.volume>0
    const audible=this.active&&this.volume>0&&(this.music>0||this.dialogue>0||this.effects>0)
    if(live&&this.effects&&this.ward&&!this.room){
      const loop=this.room=ctx.createBufferSource(),g=ctx.createGain()
      loop.buffer=this.ward;loop.loop=true;g.gain.value=.34
      loop.connect(g).connect(this.fx);loop.start()
    }else if(this.room&&(!live||!this.effects)){
      this.room.stop();this.room.disconnect();this.room=null
    }
    this.soundtrack(live&&this.music>0)
    // Cut even the tile reflections on pause, with a short release to avoid a click.
    this.bus.gain.setTargetAtTime(audible?this.volume:0,now,audible?.017:.003)
    this.speech.gain.setTargetAtTime(this.dialogue,now,.015)
    this.fx.gain.setTargetAtTime(this.effects,now,.015)
    this.alert.gain.setTargetAtTime(this.effects,now,.015)
    const level=this.tempo<.05?0:this.urgent?.16:this.ducked?.38:.85
    this.dial.gain.setTargetAtTime(this.record?this.music*level:0,now,level<.85?.04:.12)
  }
  // The radio hurries with the patient, drags as they drift off and stops when they do.
  band(tempo,ducked=false,urgent=false) {
    // On a quick reset, don't finish the alarm under “Power’s back”.
    if(!urgent&&this.warnings.size){
      const now=this.ctx.currentTime
      for(const [source,gain] of this.warnings){
        gain.setTargetAtTime(0,now,.007)
        source.stop(now+.04)
      }
      this.warnings.clear()
    }
    if(Math.abs(tempo-this.tempo)<.004&&ducked===this.ducked&&urgent===this.urgent)return
    const stop=tempo<.05||this.tempo<.05
    this.tempo=tempo
    if(stop||ducked!==this.ducked||urgent!==this.urgent){this.ducked=ducked;this.urgent=urgent;this.update()}
    if(this.record?.loop)this.record.playbackRate.setTargetAtTime(Math.max(.0001,tempo),this.ctx.currentTime,stop?.22:.7)
  }
  // One continuous motor for each hand, bent by what it is cutting.
  motor(i,name,pitch=1,gain=0,pos=null) {
    let m=this.motors[i]
    if(m&&m.name!==name) {
      const {src,g}=m,t=this.ctx.currentTime
      g.gain.setTargetAtTime(0,t,.035);src.stop(this.ready?t+.22:t)
      m=this.motors[i]=null
    }
    if(!name||!this.ready||!this.engines||!this.volume||!this.effects) return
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
    if(on===!!this.flat||on&&(!this.ready||!this.effects)) return
    const ctx=this.ctx,t=ctx.currentTime
    if(!on){
      this.flat.g.gain.cancelScheduledValues(t).setTargetAtTime(0,t,.03)
      this.flat.osc.stop(this.ready?t+.2:t);this.flat=null;return
    }
    const osc=ctx.createOscillator(),g=ctx.createGain()
    osc.frequency.value=988;g.gain.value=0
    g.gain.setTargetAtTime(.055,t+.25,.05)
    osc.connect(g).connect(this.alert);osc.start()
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
  // One voice at a time, including any line scheduled a fraction ahead.
  say(buffer,line,pos,delay,patient) {
    if(!line||!buffer||!this.ready||!this.volume||!this.dialogue)return false
    this.hush();this.shush()
    const ctx=this.ctx,at=ctx.currentTime+delay
    const source=ctx.createBufferSource(),g=ctx.createGain(),p=ctx.createPanner()
    source.buffer=buffer
    g.gain.value=patient?1.4:buffer===this.partner?1.25:1.12
    p.panningModel='HRTF';p.refDistance=patient?.9:1.1;p.maxDistance=8;p.rolloffFactor=patient?.45:.4
    p.positionX.value=pos[0];p.positionY.value=pos[1];p.positionZ.value=pos[2]
    source.connect(g).connect(p).connect(this.speech)
    this.voices.add(source)
    if(patient)this.mouth={source,at,line}
    else this.talking=source
    source.onended=()=>{
      this.voices.delete(source);source.disconnect();g.disconnect();p.disconnect()
      if(this.mouth?.source===source)this.mouth=null
      if(this.talking===source)this.talking=null
    }
    source.start(at,line[0],line[1])
    return true
  }
  groan(key,pos,delay=0) {
    return this.say(this.patients,patients[key],pos,delay,true)
  }
  speak(key,pos,delay=.35) {
    return partner[key]?this.say(this.partner,partner[key],pos,delay,false):
      this.say(this.nurse,nurse[key],pos,delay,false)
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
  play(id,gain=1,pos=null,detail=null) {
    if(!this.ready||!this.volume||!this.effects||!cues[id])return
    const effect=this.touch&&touch[detail],buffer=effect?this.touch:this.sounds
    if(!buffer)return
    const ctx=this.ctx,now=ctx.currentTime
    const wait=id===4||id===5?.51:id===6?.89:id===9||id===12?.58:.066
    const key=detail||id,priority=id===23||id===24||id===26||id===27
    if(now-(this.last[key]??-3)<wait||this.voices.size>=(priority?18:16))return
    this.last[key]=now
    const source=ctx.createBufferSource(),g=ctx.createGain()
    const [at,duration]=effect||cues[id]
    source.buffer=buffer
    g.gain.value=gain*(effect?tactile[detail]:levels[id])
    source.connect(g)
    const dest=priority?this.alert:this.work
    if(pos) {
      const p=ctx.createPanner()
      p.panningModel='equalpower'
      p.refDistance=.82;p.maxDistance=8;p.rolloffFactor=.56
      p.positionX.value=pos[0];p.positionY.value=pos[1];p.positionZ.value=pos[2]
      g.connect(p).connect(dest)
    } else g.connect(dest)
    this.voices.add(source)
    if(id===23||id===27||id===32||id===34)this.warnings.set(source,g.gain)
    source.onended=()=>{this.voices.delete(source);this.warnings.delete(source);source.disconnect();g.disconnect()}
    source.start(now,at,duration)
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
    let reply=''
    for(let i=0;i<a[46];i++) {
      const j=240+i*8,event=a[j],pos=a.subarray(j+1,j+4),hand=a[j+4]
      // Keep the original pulse and fallback recording for each contact.
      const grip=event===GRIP||event===HANDOFF,id=grip?22:event===RELEASE?29:event
      if(event===HANDOFF)reply='pass'
      if(event===RELEASE&&!reply&&a[52+hand]===15)reply='spare'
      if(hand<2 && pulse) feel?feel.knock(hand,id,a[j+5],a[j+6],pulse,now):pulse(hand,a[j+5],a[j+6])
      // A running motor already has its own voice.
      if(hand<2 && this.motors[hand] && id===a[52+hand] && id!==9) continue
      // Nobody hears a heart until there is something wrong with it.
      const gain=id===30&&hand>1?a[j+7]*(.45+2.3*a[425]):a[j+7]
      const detail=grip?'glove':id===22?'tray':id===28?'button':
        id===21&&!a[11]&&!a[400]&&!a[405]&&a[425]<.6?'monitor':null
      this.play(id,gain,pos,detail)
      if((id===0||id===1||id===4||id===5||id===14)&&s.settings.gore>0) this.play(id===4?35:16,.53,pos)
      if(id===18 && a[36]>0) this.play(31,.86,pos)
      if(id===17&&a[18]===2&&a[20]===17) this.play(33,.9,pos)
      if(id===23&&a[11]===7) this.play(32,.88,pos)
      if(id===23&&a[11]===1) this.play(34,.85,pos)
    }
    return reply
  }
}

export const audio=new WardAudio()
