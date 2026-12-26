// Everything around the operation that answers to it: the hum of the tools, what
// the patient has to say, and a radio that can tell how things are going.
import {audio} from './audio.js'
import {Feel} from './feel.js'
import {Patient} from './voices.js'
import {parts} from './catalog.js'

export class Bedside{
  constructor(){this.feel=new Feel();this.patient=new Patient();this.line=null}
  begin(s){
    this.feel.reset()
    audio.shush()
    this.patient.begin(s.state[48],parts)
    this.line=null;this.busy=0
    s.talk(0)
  }
  // What is being said, for as long as it takes to read.
  caption(time){return this.line&&time<this.line.until?this.line.text:''}
  // Once a frame, on a flat screen or in a headset.
  step(s,time,pulse=null){
    const a=s.state,now=time*1000
    audio.events(s,pulse,this.feel,now)
    const world=i=>[a[60]+a[i],a[61]+a[i+1],a[62]+a[i+2]]
    this.feel.step(s,now,pulse,world)
    const over=a[10]>0
    audio.tone(a[400]===1&&!over)
    audio.desk(a[400]===1&&!over?.8:a[10]>1?.55:0)
    // Slower as they go under, faster as they come round.
    const pace=.94+Math.max(0,a[3]-74)/210+a[425]*.12-Math.max(0,34-a[0])*.006
    audio.band(over?a[10]===1?1:.0001:a[400]===1?.0001:a[400]===2?1.5:Math.min(1.45,pace),!!audio.talking||!!audio.mouth)
    if(s.settings.patients===false){
      if(audio.mouth)audio.shush()
      this.line=null;this.patient.seen=null
      s.talk(0);return
    }
    const said=s.options.demo||s.options.lesson&&a[10]===0&&a[348]<9?null:this.patient.listen(s,time)
    if(said){
      // The nurse goes first, unless somebody has just woken up.
      if(audio.talking&&!said.urgent)return
      if(said.urgent)audio.hush()
      if(audio.groan(said.key,[a[420],a[421],a[422]],.12)||!audio.active)this.line={text:'“'+said.text+'”',until:time+1.6+said.text.length*.055}
    }
    s.talk(audio.jaw())
  }
}
