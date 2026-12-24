import {createXRInput} from '../bxr/host/xr/input.js'
import {createQuality} from '../bxr/host/xr/adapt.js'
import {audio} from './audio.js'
import {Board} from './board.js'
import {cases,species,rooms} from './catalog.js'
import {choices,purchase,options,preferences,pick,unlocked} from './career.js'

export class Immersive {
  constructor(game,xr){
    this.game=game
    this.xr=xr
    this.input=createXRInput(xr.session,xr.space,xr)
    this.quality=createQuality(xr,game.stage.gl)
    this.board=new Board(this)
    this.mode='play'
    this.frame=this.frame.bind(this)
    this.pulse=this.pulse.bind(this)
    this.offset=0;this.selectedMode=0;this.frames=0
    this.last=0;this.production=false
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
    this.mode='play'
    this.board.buttons.length=0
    this.board.dirty=true
    this.s.pause(false)
    this.quality.reading=false
    this.production=true
    this.game.resumeAudio()
  }
  page(mode){
    this.mode=mode;this.offset=0
    this.s.pause(mode!=='play')
    this.quality.reading=mode!=='play'
    this.board.dirty=true
    this.board.buttons.length=0
  }
  pause(){
    if(!this.game.terminal&&!this.game.transition)this.page('pause')
  }
  result(){this.page('result')}
  pulse(i,v,d){
    if(this.s.settings.haptics)this.input.pulse(i,v,d)
  }
  end(){this.production=false;this.xr.end()}
  change(values){
    Object.assign(this.p.settings,preferences({...this.p.settings,...values}))
    this.s.configure(valuesFrom(this.p,this.s))
    audio.set(this.p.settings.mute?0:this.p.settings.volume)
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
    audio.play(28,.52)
    this.board.dirty=true
    switch(cmd){
      case 'resume':this.page('play');return
      case 'back':this.page(['stock','events'].includes(this.mode)?'lab':this.mode==='files'?'modes':g.terminal?'result':'pause');return
      case 'center':s.commands[14]=1;return
      case 'pause':case 'shop':case 'modes':case 'lab':case 'stock':case 'events':case 'comfort':case 'settings':
        this.page(cmd);return
      case 'pref':{
        const [key,n,step]=val,cur=s.settings[key]
        const next=Array.isArray(step)?(cur+step.length+n)%step.length:step?cur+n*step:!cur
        this.change({[key]:key==='yaw'?Math.atan2(Math.sin(next),Math.cos(next)):next})
        return
      }
      case 'direct':this.change({direct:!s.settings.direct});return
      case 'reset':this.change({zoom:1,height:0,yaw:0,reach:1,offsetX:0,offsetZ:0});return
      case 'mute':g.mute();return
      case 'room':this.room=(this.room+1)%rooms.length;return
      case 'body':this.body=(this.body+1)%species.length;return
      case 'reset-lab':g.start(options(this.p,{mode:2,id:s.options.id,room:this.room,body:this.body}));return
      case 'tool':s.tool(i,val);return
      case 'station':s.station(val);return
      case 'sandbox':s.sandbox(val);this.page('play');return
      case 'fix':if(val===7)s.tool(i,6);else s.station(val);return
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
      case 'buy':if(purchase(this.p,val)){g.save.write();audio.play(19)}return
    }
  }
  frame(now,frame){
    const g=this.game
    if(this.xr.ended||g.xr!==this)return
    this.xr.session.requestAnimationFrame(this.frame)
    if(!this.production||g.transition||!this.xr.visible)return
    try{
      const stage=g.stage,s=this.s,pose=frame.getViewerPose(this.xr.space)
      if(!pose){this.last=0;return}
      const dt=this.last?Math.max(.001,(now-this.last)*.001):1/90
      this.last=now
      this.quality.update(now,pose)
      this.input.write(frame,pose,s.x.input)
      s.frame(now*.001,dt)
      const a=s.state
      this.frames++
      audio.events(s,this.pulse)
      if(a[10]&&!g.terminal)g.finish()
      else if(a[59]===1){
        if(this.mode==='play'){this.pause();s.commands[14]=1}
        else this.page(g.terminal?'result':'play')
      }else{
        for(let i=0;i<2;i++){
          const j=67+i*3
          if(!a[j+2])continue
          const action=this.board.pick(a[j],a[j+1])
          if(action){this.button(action,i);break}
        }
      }
      if(g.transition||this.xr.ended)return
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
