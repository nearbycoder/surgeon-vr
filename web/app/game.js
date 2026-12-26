import {Lobby} from './lobby.js'
import {Save,settle,options,lesson,pick} from './career.js'
import {Dialog,$,button,toast,escapeText} from './ui.js'
import {icons,icon} from './icons.js'
import {Stage} from './stage.js'
import {Controls} from './controls.js'
import {Hud} from './hud.js'
import {audio} from './audio.js'
import {Bedside} from './bedside.js'
import {preferencesDialog,instructions} from './settings.js'
import {checklist,lab,instrumentList,paused,discharge} from './sheets.js'
import {openSession} from '../bxr/host/xr/session.js'
import {WANT_HANDS,WANT_VR} from '../bxr/host/abi.js'

export class Game {
  constructor(){
    icons()
    this.save=new Save()
    this.dialog=new Dialog()
    this.playing=false
    this.transition=false
    this.paused=false
    this.terminal=false
    this.xr=null
    this.serial=0
    this.stage=new Stage($('#room'))
    this.stage.ready.then(()=>this.lobby.xrState(),error=>{this.error=error;this.lobby.xrState()})
    this.bedside=new Bedside()
    this.lobby=new Lobby(this)
    this.input=new Controls(this)
    this.hud=new Hud(this)
    this.tick=this.tick.bind(this)
    this.stage.canvas.addEventListener('webglcontextlost',()=>{
      if(this.playing&&!this.terminal)this.pause()
    })
    window.addEventListener('pagehide',()=>{this.save.write();audio.enable(false)})
    const quiet=()=>{if(!this.xr&&this.terminal)audio.enable(false)}
    window.addEventListener('blur',quiet)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)quiet()})
    this.lobby.xrState()
  }
  settings(back=()=>this.dialog.hide()){preferencesDialog(this,back)}
  help(back=()=>this.dialog.hide()){instructions(this,back)}
  xrInfo(){
    this.dialog.show('xr-info','Enter WebXR',`<div class="prose">
      <p>This browser hasn’t reported an immersive VR session. Open this page in your headset’s WebXR browser over HTTPS. Allow immersive access when prompted. <strong>Start in VR</strong> will appear beside Start operation.</p>
      <p>Play seated with motion controllers or tracked hands on supported devices. You can play the same game here with a mouse or touch.</p></div>
      <div class="sheet-actions">${button('back','Got it','check','hot')}</div>`,()=>this.dialog.hide())
  }
  resumeAudio(ambience=true){
    const p=this.save.data.settings
    audio.configure(p)
    audio.enable(!p.mute&&p.volume>0,ambience&&!p.mute)
  }
  mute(){
    const p=this.save.data.settings
    p.mute=!p.mute
    this.stage.sim.settings.mute=p.mute
    if(p.mute)audio.enable(false)
    else if(!this.paused&&(!this.xr||this.xr.mode==='play'))this.resumeAudio()
    this.save.write()
    $('[data-cmd="mute"]').innerHTML=icon(p.mute?'mute':'volume')
  }
  async start(o,immersive=false){
    if(this.transition)return
    this.transition=true
    this.terminal=false;this.paused=false
    const serial=++this.serial
    cancelAnimationFrame(this.raf)
    this.dialog.hide()
    audio.begin()
    this.resumeAudio(false)
    const vr=immersive?this.enter(true):null
    $('#lobby').hidden=true
    $('#operation').hidden=false
    $('#loading').hidden=false
    document.body.classList.add('operating')
    try{
      if(this.xr)await this.xr.fade()
      const s=await this.stage.load(o)
      if(!s||this.serial!==serial)return
      this.playing=true
      this.input.cancel()
      this.input.equip=this.input.main
      this.bedside.begin(s)
      this.hud.refresh()
      this.stage.sim.camera.pitch=s.settings.pitch
      this.stage.flat(0,0)
      if(vr)await vr
      this.transition=false
      $('#loading').hidden=true
      if(this.xr){
        s.xr=true
        this.xr.admit()
      }else{
        this.resumeAudio()
        this.last=0
        this.raf=requestAnimationFrame(this.tick)
        this.stage.canvas.focus({preventScroll:true})
      }
    }catch(err){
      this.transition=false
      this.xr?.end()
      this.fail(err)
    }
  }
  async enter(boot=false){
    if(this.xr||this.connecting)return
    if(!this.stage.gl){toast('The renderer is still loading. Enter VR from the operating room.');return}
    this.connecting=true
    if(!boot){this.paused=true;this.bedside.interrupt();audio.enable(false);cancelAnimationFrame(this.raf)}
    let opened
    try{
      // requestSession runs inside the user's click, before any network awaits.
      const result=openSession({
        mode:'immersive-vr',renderer:this.stage.gl,wants:WANT_HANDS|WANT_VR,targetHz:90,
        onVisibility:visible=>{if(!visible&&this.xr){this.xr.pause();audio.enable(false)}},
        onEnd:()=>{if(this.xr?.xr===opened)this.exitHeadset()}
      })
      opened=await result
      const {Immersive}=await import('./immersive.js')
      if(opened.ended)throw Error('The headset session ended during startup.')
      if(!boot&&!this.playing){opened.end();return}
      this.xr=new Immersive(this,opened)
      this.paused=false
      this.input.cancel()
      cancelAnimationFrame(this.raf)
      if(!boot){this.stage.sim.xr=true;this.xr.admit()}
    }catch(err){
      opened?.end()
      this.paused=false
      if(!boot&&this.playing&&!this.xr)this.resume()
      toast(err.message,5500)
    }finally{this.connecting=false}
  }
  exitHeadset(){
    audio.enable(false)
    this.xr=null
    const s=this.stage.sim
    if(s){s.xr=false;s.pause(false)}
    if(!this.playing||this.transition||!s)return
    this.last=0;this.paused=false
    this.input.cancel()
    s.hide(0);s.hide(1)
    this.stage.size()
    this.stage.flat(s.get('clock'),0)
    this.hud.refresh()
    if(this.terminal)discharge(this)
    else this.pause()
  }
  tick(now){
    if(!this.playing||this.transition||this.xr)return
    if(this.paused||this.terminal)return
    try{
      const dt=this.last?Math.max(.001,(now-this.last)/1000):1/60
      const t=now*.001
      this.last=now
      const {sim:s}=this.stage
      this.input.frame(Math.min(.06,dt))
      s.camera.pitch=s.settings.pitch
      this.stage.flat(t,dt)
      this.bedside.step(s,t)
      this.hud.update(t)
      if(s.get('result')>0)this.finish()
      else this.raf=requestAnimationFrame(this.tick)
    }catch(error){this.fail(error)}
  }
  finish(){
    if(this.terminal)return
    this.terminal=true
    audio.ambience=false;audio.update()
    const s=this.stage.sim
    settle(this.save.data,s)
    this.save.write()
    if(this.xr){this.xr.result();return}
    const id=this.serial
    setTimeout(()=>{
      if(this.serial===id&&!this.xr&&this.playing){
        discharge(this)
      }
    },this.save.data.settings.reduced?30:470)
  }
  fail(err){
    console.error(err)
    this.playing=false
    $('#loading').hidden=true
    audio.enable(false)
    this.dialog.show('error','Room unavailable',`<p class="prose">${escapeText(err.message)}</p>
      <div class="sheet-actions">${button('leave','Admissions','exit')}${button('reload','Reload','right','hot')}</div>`,null,cmd=>{
        if(cmd==='leave')this.leave()
        else location.reload()
      })
  }
  retry(){
    const {mode,id,shift,room,body,seed,day}=this.stage.sim.options
    if(this.stage.sim.options.lesson){this.start(lesson(this.save.data));return}
    this.start(options(this.save.data,{mode,id,shift,room,body,seed},day))
  }
  next(){
    const o=this.stage.sim.options,mode=o.mode
    if(o.lesson){this.start(options(this.save.data,{mode:0,id:pick(0,this.save.data)}));return}
    const shift=[1,3].includes(mode)?o.shift+1:0
    const id=pick(mode,this.save.data,o.id)
    this.lobby.id=id
    this.start(options(this.save.data,{mode,id,shift}))
  }
  leave(shop=false){
    this.serial++
    this.playing=false
    this.terminal=false;this.paused=false
    cancelAnimationFrame(this.raf)
    this.dialog.hide()
    if(this.xr)this.xr.end()
    this.input.cancel()
    audio.enable(false)
    document.body.classList.remove('operating')
    $('#operation').hidden=true
    $('#lobby').hidden=false
    this.lobby.page=shop?'shop':'admit'
    this.lobby.refresh()
    this.save.write()
  }
  pause(sheet='pause'){
    if(!this.playing||this.transition||this.xr||this.terminal||this.paused)return
    this.paused=true
    this.input.cancel()
    this.stage.sim.interrupt()
    this.bedside.interrupt()
    cancelAnimationFrame(this.raf)
    audio.enable(false)
    this.sheet(sheet,()=>this.resume())
  }
  sheet(key,back){
    switch(key){
      case 'chart':checklist(this,()=>this.resume());break
      case 'tray':instrumentList(this,()=>this.resume());break
      case 'lab':lab(this,()=>this.resume());break
      case 'help':this.help(back);break
      case 'settings':this.settings(back);break
      default:paused(this)
    }
  }
  resume(){
    this.dialog.hide()
    this.paused=false
    this.last=0
    this.resumeAudio()
    this.stage.size()
    this.raf=requestAnimationFrame(this.tick)
    this.stage.canvas.focus({preventScroll:true})
  }
}
export const game=new Game()
