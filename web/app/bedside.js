// Everything around the operation that answers to it: the hum of the tools, what
// the patient has to say, and a radio that can tell how things are going.
import {audio} from './audio.js'
import {Feel} from './feel.js'
import {Patient} from './voices.js'
import {parts} from './catalog.js'
import {partner} from '../audio/theatre.js'

const duck=a=>a[18]===2&&a[20]===17
const missing=a=>a[340]>0&&!a[436]&&!a[437]
export const nursePosition=s=>{
  const a=s.state
  return [a[60]+(s.settings.left?-.55:.55),a[61]+.48,a[62]-.3]
}

export class Bedside{
  constructor(){this.feel=new Feel();this.patient=new Patient();this.line=null}
  begin(s){
    this.feel.reset()
    this.interrupt()
    this.patient.begin(s.state[48],parts)
    this.said=new Set();this.closing='';this.duck=false
    this.blackout=false;this.over=false;this.urgent=false
    s.talk(0)
  }
  interrupt(){
    audio.hush();audio.shush()
    this.line=null;this.dropped=null
  }
  // What is being said, for as long as it takes to read.
  caption(time){return this.line&&time<this.line.until?this.line.text:''}
  // The rack is only useful if the player still needs a tool after the
  // initial fumble. Count actual rescues, not blackouts that ran out of time.
  reply(s,time,event,urgent){
    const a=s.state,reset=this.blackout&&a[33]>this.saves
    this.blackout=a[11]===1;this.saves=a[33]
    if(duck(a))this.duck=true
    if(s.options.demo||s.settings.voice===false||urgent||this.over)return
    if(s.options.lesson)return event==='pass'&&a[348]===5&&a[349]?'pass':null
    if(a[10]){
      if(a[10]!==1)return
      // Let the patient get the last word instead of repeating a punchline.
      const closing=this.duck?'duck':!a[26]?'clear':''
      this.lastClose=closing===this.lastClose?'':closing
      return this.lastClose
    }
    if(reset)return 'reset'
    if(event==='pass')return 'pass'
    if(event==='spare'&&missing(a))this.dropped=time
    if(!missing(a))this.dropped=null
    if(this.dropped!==null&&time-this.dropped>.65){
      this.dropped=null
      return 'spare'
    }
    if(s.options.mode!==2&&!a[16]&&duck(a)&&!a[21])return 'pan'
  }
  // Captions also work when sound is muted, unavailable or still loading.
  converse(s,time,event,urgent){
    const a=s.state,over=!!a[10],first=over&&!this.over
    const current=this.line?.key
    // Retire the old caption before registering a new drop on this frame.
    if(first||urgent&&!this.urgent||current&&(s.settings.voice===false||
      current==='spare'&&!missing(a)||current==='pan'&&!duck(a)||
      current==='pass'&&a[52]===15&&a[53]===15))this.interrupt()
    const key=this.reply(s,time,event,urgent)
    this.over=over;this.urgent=urgent
    if(this.line&&time>=this.line.until)this.line=null
    const quiet=s.options.demo||s.options.lesson&&!over&&a[348]<9
    const said=s.settings.patients===false||quiet?null:this.patient.listen(s,time)
    if(s.settings.patients===false){
      this.patient.seen=null
      if(!this.line?.key){audio.shush();this.line=null}
    }
    if(key&&!this.said.has(key)){
      this.said.add(key)
      this.interrupt()
      const [,length,words]=partner[key],text='Nurse “'+words+'”'
      if(over)this.closing=text
      this.line={key,text,until:time+length+.6,pending:true,since:time}
    }
    const line=this.line
    if(line?.pending){
      // Only the opening cue can wait briefly for the first download.
      if(!audio.active||!audio.volume||!audio.dialogue||!audio.ctx||time-line.since>1.2)line.pending=false
      else if(audio.partner!==undefined||line.key!=='pan'){
        line.pending=false
        const delay=over?.26:line.key==='reset'?.08:0
        if(audio.speak(line.key,nursePosition(s),delay))line.until=time+partner[line.key][1]+.6
      }
    }
    if(!said||line?.key||urgent&&!said.urgent||audio.talking&&!said.urgent)return
    audio.groan(said.key,[a[420],a[421],a[422]],.12)
    this.line={text:'“'+said.text+'”',until:time+1.6+said.text.length*.055}
    if(over&&!s.options.lesson)this.closing='Patient '+this.line.text
  }
  // Once a frame, on a flat screen or in a headset.
  step(s,time,pulse=null){
    const a=s.state,now=time*1000
    const event=audio.events(s,pulse,this.feel,now)
    const world=i=>[a[60]+a[i],a[61]+a[i+1],a[62]+a[i+2]]
    this.feel.step(s,now,pulse,world)
    const over=a[10]>0,urgent=!over&&!!(a[11]||a[400]||a[405])
    this.converse(s,time,event,urgent)
    audio.tone(a[400]===1&&!over)
    audio.desk(a[400]===1&&!over?.8:a[10]>1?.55:0)
    // Slower as they go under, faster as they come round.
    const pace=.94+Math.max(0,a[3]-74)/210+a[425]*.12-Math.max(0,34-a[0])*.006
    audio.band(over?a[10]===1?1:.0001:a[400]===1?.0001:a[400]===2?1.5:Math.min(1.45,pace),!!audio.talking||!!audio.mouth,urgent)
    s.talk(audio.jaw())
  }
}
