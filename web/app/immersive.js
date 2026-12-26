import {createXRInput} from '../bxr/host/xr/input.js'
import {createQuality} from '../bxr/host/xr/adapt.js'
import {audio} from './audio.js'
import {nursePosition} from './bedside.js'
import {Board,Charts} from './board.js'
import {Coach} from './coach.js'
import {cases,modes,species,rooms} from './catalog.js'
import {expand,book} from './units.js'
import {choices,purchase,options,lesson,preferences,pick,unlocked,roomOpen} from './career.js'

export class Immersive {
  constructor(game,xr){
    this.game=game
    this.xr=xr
    this.input=createXRInput(xr.session,xr.space,xr)
    this.quality=createQuality(xr,game.stage.gl)
    this.board=new Board(this)
    this.charts=new Charts()
    this.coach=new Coach()
    this.cards=[]
    this.mode='play'
    this.frame=this.frame.bind(this)
    this.pulse=this.pulse.bind(this)
    this.offset=0;this.selectedMode=0;this.frames=0
    this.last=0;this.shown=0;this.stamped=0;this.production=false
    this.xr.session.requestAnimationFrame(this.frame)
  }
  get s(){return this.game.stage.sim}
  get p(){return this.game.save.data}
  admit(){
    this.s.xr=true
    this.s.commands[14]=1
    this.room=this.s.get('room')
    this.body=this.s.get('species')
    this.selectedMode=this.s.options.mode
    this.last=0
    this.lostAt=null
    this.mode='play'
    this.line=null
    audio.hush()
    this.coach.begin()
    this.s.charts(0)
    this.board.buttons.length=0
    this.board.dirty=true
    this.s.pause(false)
    this.quality.reading=false
    this.production=true
    this.game.resumeAudio()
  }
  page(mode){
    if(mode==='play')this.game.resumeAudio()
    else if(mode!=='result'){
      this.game.bedside.interrupt()
      this.game.bedside.feel.reset()
      this.line=null
      audio.enable(false)
    }else this.game.resumeAudio(false)
    this.mode=mode;this.offset=0
    this.s.pause(mode!=='play')
    this.quality.reading=mode!=='play'
    this.board.dirty=true
    this.board.buttons.length=0
    this.s.charts(mode==='result'?this.cards.length:0)
  }
  pause(){
    if(!this.game.terminal&&!this.game.transition)this.page('pause')
  }
  result(){this.deal();this.shown=this.last*.001;this.stamped=0;this.page('result')}
  // The stars go on one at a time, and each lands in both hands.
  stamp(time){
    const s=this.s,due=Math.min(s.state[28],Math.floor((time-this.shown-.5)/.4)+1)
    if(!s.settled?.win||s.options.lesson||due<=this.stamped)return
    this.stamped=due
    audio.play(22,.9);audio.play(due===3?26:19,due===3?.8:.5)
    for(let i=0;i<2;i++)this.pulse(i,.5+.16*due,50)
  }
  // What the clipboards offer, at most three. The middle one is the way forward.
  deal(){
    const g=this.game,s=this.s,o=s.options,p=this.p,won=s.settled.win
    const chart=(tag,m,id,act,color)=>{
      const c=cases[id]
      return {tag,color,species:c.species,title:c.name,line:c.patient,note:modes[m].name+' · '+c.plan.length+' steps',act}
    }
    const again=chart(won?'Once more':'Try again',o.mode,o.id,()=>g.retry(),won?'#48585b':undefined)
    again.note=modes[o.mode].name+' · '+s.get('length')+' steps'
    if(o.lesson){
      const id=pick(0,p)
      this.cards=[{tag:'Again',color:'#48585b',title:'Orientation',line:'Another go with Bert.',act:()=>g.retry()},
        chart('First patient',0,id,()=>this.start(0,id))]
    }else{
      const next=o.mode===10?-1:pick(o.mode,p,o.id)
      const other=choices(o.mode).filter(c=>c.index!==o.id&&c.index!==next&&(o.mode!==0||unlocked(p,c)))
      const walk=other[Math.floor(Math.random()*other.length)]
      const go=id=>()=>{
        g.lobby.id=id
        g.start(options(p,{mode:o.mode,id,shift:[1,3].includes(o.mode)?o.shift+1:0}))
      }
      if(!won)this.cards=[again]
      else{
        this.cards=[again]
        if(next>=0)this.cards.push(chart('Next patient',o.mode,next,go(next)))
      }
      if(walk&&o.mode!==10)this.cards.push(chart('Walk-in',o.mode,walk.index,go(walk.index),'#1d5a68'))
    }
    this.charts.draw(this.cards)
    this.game.stage.gl.setTexture(11,this.charts.canvas)
  }
  // The original rehearsal and chart prompts have the same lifetime as
  // the matching board instructions, even while the reel is loading.
  talk(time){
    const s=this.s,a=s.state,bed=this.game.bedside
    if(s.settings.voice===false||!audio.active||!audio.dialogue||!audio.volume){
      audio.hush()
      this.line=null;return
    }
    // The brief scalpel acceptance can outlast the lesson's gold flash.
    // Wait for it before asking the coach for the next instruction.
    if(s.options.lesson&&bed.line?.key==='pass'){this.line=null;return}
    const key=this.coach.listen(s,time,this.mode)
    const old=this.line
    if(old&&(old.mode!==this.mode||old.lesson!==a[348]||!old.source&&time>old.until||
      this.mode==='play'&&(a[349]||old.step!==a[16]||old.incident!==a[11]||old.code!==a[400]||
        old.key==='artery'&&!a[405]||old.key==='take'&&a[357]===99))){
      if(old.source&&old.source===audio.talking)audio.hush()
      this.line=null
    }
    if(key&&/^(flatline|awake|artery|alarm)/.test(key))bed.interrupt()
    if(bed.line?.key||bed.closing){this.line=null;return}
    if(key)this.line={key,until:time+(s.options.lesson?5:2),lesson:a[348],mode:this.mode,step:a[16],incident:a[11],code:a[400]}
    const line=this.line
    if(!line||line.source||audio.mouth||audio.talking)return
    if(audio.speak(line.key,nursePosition(s),.08))line.source=audio.talking
  }
  pulse(i,v,d){
    if(this.s.settings.haptics)this.input.pulse(i,v,d)
  }
  // Dims the lights, then lets the next room load behind them. Resolves either way.
  fade(){
    return new Promise(resolve=>{
      const done=()=>{clearTimeout(late);this.fading=null;resolve()}
      const late=setTimeout(done,700)
      this.fading=done
      this.s.dark()
    })
  }
  // The table was moved, or the arms measured, by hand. Keep what they chose.
  fitted(){
    const a=this.s.state,p=this.s.settings
    if(a[391]||a[385])return
    const next={height:a[382],offsetZ:a[383],reach:a[384]}
    if(Object.keys(next).some(k=>Math.abs(next[k]-p[k])>.0005))this.change(next)
  }
  end(){this.production=false;audio.enable(false);this.fading?.();this.xr.end()}
  change(values){
    Object.assign(this.p.settings,preferences({...this.p.settings,...values}))
    this.s.configure(valuesFrom(this.p,this.s))
    audio.configure(this.p.settings)
    this.game.save.write()
    this.board.dirty=true
  }
  start(m,id){
    this.game.lobby.id=id;this.game.lobby.mode=m
    this.selectedMode=m
    this.game.start(options(this.p,{mode:m,id}))
  }
  button({cmd,val},i) {
    const g=this.game,s=this.s
    this.pulse(i,.42,28)
    audio.play(28,.52,null,'button')
    this.board.dirty=true
    switch(cmd){
      case 'resume':this.page(g.terminal?'result':'play');return
      case 'skip':this.p.oriented=true;g.save.write();this.start(0,pick(0,this.p));return
      case 'orientation':g.start(lesson(this.p));return
      case 'tools':this.page(cmd);return
      case 'back':this.page(['stock','events'].includes(this.mode)?'lab':this.mode==='files'?'modes':'pause');return
      case 'center':s.commands[14]=1;return
      case 'measure':s.measure();this.page('play');return
      case 'pause':case 'shop':case 'modes':case 'lab':case 'stock':case 'events':case 'comfort':case 'settings':
        this.page(cmd);return
      case 'pref':{
        const [key,n,step]=val,cur=s.settings[key]
        const next=Array.isArray(step)?(cur+step.length+n)%step.length:step?cur+n*step:!cur
        this.change({[key]:key==='yaw'?Math.atan2(Math.sin(next),Math.cos(next)):next})
        return
      }
      case 'pointing':this.change({pointing:!s.settings.pointing});return
      case 'reset':this.change({zoom:1,height:0,yaw:0,reach:1,offsetX:0,offsetZ:0});return
      case 'mute':g.mute();return
      case 'room':this.room=(this.room+1)%rooms.length;return
      case 'body':this.body=(this.body+1)%species.length;return
      case 'reset-lab':g.start(options(this.p,{mode:2,id:s.options.id,room:this.room,body:this.body}));return
      case 'tool':s.tool(i,val);return
      case 'station':s.station(val);return
      case 'sandbox':s.sandbox(val);this.page('play');return
      case 'donor':s.sandbox(1,val+this.offset);s.tool(i,2);this.page('play');return
      case 'event':s.sandbox(5,val+1);this.page('play');return
      case 'retry':g.retry();return
      case 'next':g.next();return
      case 'exit':this.end();return
      case 'page':this.offset=Math.max(0,this.offset+12*val);return
      case 'mode':{
        this.selectedMode=val
        if([1,3,10].includes(val))this.start(val,pick(val,this.p))
        else{
          this.admissions=val===0?cases.filter(c=>unlocked(this.p,c)):choices(val)
          this.page('files')
        }
        return
      }
      case 'file':this.start(this.selectedMode,this.admissions[this.offset+val].index);return
      case 'campus':this.page('campus');return
      case 'unit':this.ward=val;this.page('unit');return
      case 'uniform':{
        const available=[0,1,2,3].filter(j=>!j||this.p.gear[13+j])
        this.p.uniform=available[(available.indexOf(this.p.uniform)+1)%available.length]
        g.save.write();return
      }
      case 'theatre':{
        const available=[99,...rooms.filter(r=>roomOpen(this.p,r.id)).map(r=>r.id)]
        this.p.room=available[(available.indexOf(this.p.room)+1)%available.length]
        g.save.write();return
      }
      case 'book':if(book(this.p,this.ward,val)){g.save.write();audio.play(19)}return
      case 'expand':if(expand(this.p,val)){g.save.write();audio.play(19)}return
      case 'buy':if(purchase(this.p,val)){g.save.write();audio.play(19)}return
    }
  }
  frame(now,frame){
    const g=this.game
    if(this.xr.ended||g.xr!==this)return
    this.xr.session.requestAnimationFrame(this.frame)
    if(!this.production||g.transition&&!this.fading||!this.xr.visible)return
    try{
      const stage=g.stage,s=this.s,pose=frame.getViewerPose(this.xr.space)
      if(!pose){
        if(this.last&&this.mode==='play'){
          this.lostAt=now
          s.interrupt()
          g.bedside.interrupt()
          g.bedside.feel.reset()
          this.line=null
          audio.enable(false)
        }
        this.last=0
        return
      }
      if(this.lostAt!==null){
        if(now-this.lostAt>=350&&this.mode==='play')this.pause()
        else if(this.mode==='play')g.resumeAudio()
        this.lostAt=null
      }
      const dt=this.last?Math.max(.001,(now-this.last)*.001):1/90
      this.last=now
      this.quality.update(now,pose)
      this.input.write(frame,pose,s.x.input)
      s.frame(now*.001,dt)
      const a=s.state
      this.frames++
      if(this.fading){
        stage.draw(now*.001,frame,pose)
        if(a[389]>=1)this.fading()
        return
      }
      this.fitted()
      if(this.mode==='play'||this.mode==='result')g.bedside.step(s,now*.001,this.pulse)
      if(a[10]&&!g.terminal)g.finish()
      else if(a[59]===1){
        if(this.mode==='play')this.pause()
        else if(this.mode==='result')this.page('pause')
        else this.page(g.terminal?'result':'play')
      }else if(this.mode==='result'){
        const card=this.cards[a[350]-1]
        if(card)card.act()
      }else{
        for(let i=0;i<2;i++){
          const j=67+i*3
          if(!a[j+2])continue
          const action=this.board.pick(a[j],a[j+1])
          if(action){this.button(action,i);break}
        }
      }
      if(g.transition||this.xr.ended)return
      if(this.mode==='result')this.stamp(now*.001)
      this.talk(now*.001)
      if(this.charts.stale){
        this.charts.draw(this.cards)
        stage.gl.setTexture(11,this.charts.canvas)
      }
      if(this.board.draw(now*.001))stage.gl.setTexture(10,this.board.canvas)
      stage.pressure=Math.min(2,this.quality.level)
      stage.draw(now*.001,frame,pose)
    }catch(err){
      this.production=false;this.end()
      g.fail(err)
    }
  }
}

function valuesFrom(p,s){
  return {...p.settings,difficulty:s.settings.difficulty,quality:s.settings.quality}
}
