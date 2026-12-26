import {instruments,actions,incidents,parts,cases,modes} from './catalog.js'
import {icon} from './icons.js'
import {toolIcon} from './tools.js'
import {$,$$,square,targetLabel,incidentAction,response,stationNames,messages,detail,button,task,choicesHTML,toast,goodMessage,chartProgress,bonusLabel} from './ui.js'
import {numberLabel,clock} from './career.js'
import {trace} from './monitor.js'
import {audio} from './audio.js'

const vitals=[['Blood','drop',0,3],['Oxygen','pulse',1,1],['Anesthesia','flask',2,2]]
const put=(el,txt)=>{if(el.textContent!==String(txt))el.textContent=txt}
const label=(name,key)=>`<span>${icon(key,15)}${name}</span>`
const meterHTML=vitals.map(([name,key,id,station])=>`<button data-station="${station}" class="meter meter-${id}" aria-label="Replenish ${name.toLowerCase()}" title="Replenish ${name.toLowerCase()}">
  <span class="meter-top">${label(name,key)}<strong></strong></span><i><b></b></i><span class="meter-add"></span></button>`).join('')
const pointer=(el,cmd)=>el.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(b&&!b.disabled)cmd(b.dataset,b)
})
const fullScreen=async()=>{
  try {
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{toast('Full screen is unavailable in this browser.')}
}

export class Hud {
  constructor(game){
    this.g=game
    this.focus=$('#focus')
    this.partner=$('#partner')
    this.box=$('#hud')
    this.gauge=$('#gauges')
    this.fill=$('#gauge-fill')
    this.field=$('#field')
    this.last=-1
    this.next=0
    this.lastTool=-1
    this.lastIncident=-1
    this.suggested=2
    this.box.innerHTML=`<div class="hud-top">
        <button class="case-head" data-cmd="chart" title="Operation checklist"><img src="./media/cross.svg" width="34" height="34" alt=""><span><small></small><strong></strong></span></button>
        <div class="telemetry"><div class="wave"><canvas height="54" width="132"></canvas><span id="bpm"></span><small id="pressure"></small></div>${meterHTML}</div>
        <div class="hud-controls"><span id="tips" hidden></span><span id="clock"></span>${square('vr','xr','Enter VR')}${square('help','info','Controls')}${square('pause','pause','Pause operation')}</div>
      </div>
      <div class="objective">
        <button class="order" data-cmd="chart"><div class="overline"><span id="task-index"></span><span id="task-count"></span></div>
          <h2 id="task"></h2><p id="hint"></p><div class="task-progress"><i></i></div></button>
        <button id="suggest" data-cmd="suggest"></button>
      </div>
      <button id="incident" hidden data-cmd="fix"><span>${icon('alert',18)}<b></b><strong></strong></span><p></p><em></em></button>
      <div id="notice" hidden role="status"></div>
      <div id="caption" role="status" hidden></div>
      <div class="tray">
        <div class="tray-status"><button id="active-tool" data-cmd="tray"></button><span id="tray-info"></span><div id="extras"></div></div>
        <div id="tools">${instruments.map(t=>`<button data-tool="${t.id}" aria-label="${t.name}" title="${t.name} · ${t.guide}">${toolIcon(t.id)}<span>${t.short}</span></button>`).join('')}</div>
      </div>
      <canvas id="scanner" width="448" height="288" hidden></canvas>
      <div id="perf" hidden></div>`
    $('#view-controls').innerHTML=`${square('plus','add','Magnify')}<span id="zoom-value">1×</span>${square('minus','minus','Zoom out')}
      ${square('left','left','Turn patient left')}${square('right','right','Turn patient right')}${square('home','fit','Reset view')}
      ${document.fullscreenEnabled?square('expand','expand','Full screen'):''}`
    this.el={}
    for(const el of $$('#hud [id],#view-controls [id]'))this.el[el.id]=el
    this.progress=$('.task-progress i')
    this.meters=$$('.meter').map(el=>({el,num:$('strong',el),bar:$('i b',el),tip:$('.meter-add',el)}))
    this.tools=$$('[data-tool]',this.box)
    this.ecg=$('.wave canvas').getContext('2d')
    this.scope=this.el.scanner.getContext('2d',{alpha:false})
    pointer(this.box,d=>this.act(d))
    pointer($('#view-controls'),d=>this.act(d))
    this.xrState()
  }
  get s(){return this.g.stage.sim}
  xrState(){
    const vr=$('[data-cmd=vr]',this.box)
    vr.hidden=!this.g.lobby.vr
  }
  viewLabel(p){
    put(this.el['zoom-value'],Math.round(p.zoom*100)+'%')
  }
  act({tool,cmd,station}){
    if(!this.g.input.live)return
    if(tool!==undefined){this.g.input.tool(+tool);return}
    if(station!==undefined){this.s.station(+station);return}
    if(['plus','minus','home','right','left'].includes(cmd)){this.g.input.view(cmd);return}
    switch(cmd){
      case 'expand':fullScreen();break
      case 'suggest':this.g.input.tool(this.suggested);break
      case 'fix':this.triggerIncident();break
      case 'vr':this.g.enter();break
      case 'switch':this.g.input.equip=1-this.g.input.equip;break
      case 'mute':this.g.mute();break
      default:this.g.pause(cmd)
    }
  }
  refresh(){
    this.last=-1;this.next=0;this.lastTool=-1;this.lastIncident=-1
    const o=this.s.options,team=o.mode===11
    $('.case-head strong').textContent=o.lesson?'Orientation':cases[o.id].name
    $('.case-head small').textContent=o.lesson?'Practice':modes[o.mode].name+([1,3].includes(o.mode)?' '+numberLabel(o.shift+1):'')
    const extra=o.mode===2?`<button class="lab-tools" data-cmd="lab">${icon('flask',16)} Stock & lab</button>`:team?'<button class="lab-tools" data-cmd="switch">Switch player</button>':''
    this.el.extras.innerHTML=extra+square('mute',this.s.settings.mute?'mute':'volume','Toggle sound')+square('settings','cog','Settings')
    this.viewLabel(this.s.settings)
    this.el.perf.hidden=!this.s.settings.performance
    this.focus.hidden=true
    this.partner.hidden=!team
    this.gauge.hidden=true
    this.el.incident.hidden=true
    this.el.notice.hidden=true
    this.el.scanner.hidden=true
    this.box.classList.toggle('sandbox',o.mode===2)
    this.xrState()
    this.update(0)
  }
  // Something worse than an incident, in the words for a mouse or a finger.
  crisis(){
    const a=this.s.state
    if(a[400]){
      const awake=a[400]===2,left=Math.ceil(a[402])
      return {key:'code'+a[400],name:awake?'Awake':'Flatline',time:a[401],focus:awake?'Hit':'Pound here',at:awake?[0,.05,-.37]:[0,.09,-.02],
        hint:awake?'Your patient has questions. Push anesthesia, or hit the head.':'Hit the chest. Keep hitting.',
        action:awake?'Use anesthesia':left+(left===1?' more hit':' more hits')}
    }
    if(a[405])return {key:'artery',name:'Artery',time:-1,focus:'Hold',at:[a[406],a[407],a[408]],
      hint:'Press on the red ring and hold it shut.',action:a[424]?'Holding '+Math.round(a[409]*100)+'%':'Plug it'}
    return null
  }
  triggerIncident(){
    const a=this.s.state
    if(a[400]){if(a[400]===2)this.s.station(2);return}
    if(a[405]&&!a[11])return
    const id=this.s.get('incident'),action=response[id]
    if(action===7){
      this.g.input.tool(6,this.g.input.main)
      toast('Hold suction over the field to bail out.')
    }else if(action)this.s.station(action)
  }
  task(){
    const s=this.s,a=s.state,e=this.el,sandbox=s.options.mode===2
    if(a[10]){
      put(e['task-index'],a[16]+' / '+a[17]+' steps')
      put(e.task,a[10]===1?'Chart complete':'Case closed')
      put(e.hint,'')
      this.focus.hidden=e.suggest.hidden=this.partner.hidden=true
      return
    }
    const d=detail(s)
    if(Math.abs(s.settings.yaw)>.23 && a[18]===2)d.hint="Move the target into the red discard pan and release."
    this.suggested=d.tool.id
    put(e['task-index'],sandbox?'Sandbox':('Step '+d.stage))
    put(e.task,d.heading)
    put(e.hint,d.hint)
    this.focus.firstElementChild.textContent=targetLabel(a[18],a[20],a[21])
    this.focus.classList.toggle('cargo',[2,12,15,16].includes(a[18])&&a[21]>0)
    this.focus.hidden=sandbox||!s.settings.guide||a[10]!==0
    e.suggest.hidden=sandbox||!!a[436+this.g.input.equip]
    if(!e.suggest.hidden)put(e.suggest,'Equip '+d.tool.name+'  [T]')
  }
  project(el,x,y,z){
    const [u,v]=this.s.camera.project(x,y,z,this.s.settings)
    el.style.left=100*u+'%';el.style.top=100*v+'%'
  }
  update(time){
    const s=this.s,a=s.state,e=this.el,inp=this.g.input
    const m=s.options.mode,hand=inp.equip,tool=a[52+hand],current=tool+hand*32
    const i=a[11],sandbox=m===2
    const taskId=a[10]?-2:a[79]*100000+a[21]*1000+current
    if(this.last!==taskId){
      this.last=taskId;this.task()
    }
    const crisis=this.crisis()
    if(crisis){
      this.focus.hidden=false
      put(this.focus.firstElementChild,crisis.focus)
      this.project(this.focus,...crisis.at)
      this.crisisOn=true
    }else if(this.crisisOn){this.crisisOn=false;this.task()}
    this.focus.classList.toggle('danger',!!crisis)
    if(!crisis&&!this.focus.hidden){
      const level=Math.abs(a[64])>.27?.04:a[18]===2&&!a[21]?Math.min(.073,a[65]+.003):.073
      this.project(this.focus,a[64],level,a[66])
    }
    if(!this.partner.hidden){
      const p=inp.hands[1-inp.main]
      this.project(this.partner,p.x,.064,p.z)
    }
    const pulse=a[18]===9,measuring=(pulse||[5,6].includes(a[18]))&&!sandbox&&!a[10]&&!a[400]&&i!==2&&i!==3
    this.gauge.hidden=!measuring
    if(measuring){
      this.gauge.classList.toggle('charge',pulse)
      this.fill.style.width=a[23]*100+'%'
      this.gauge.classList.toggle('ready',pulse&&a[23]>=.47&&a[23]<=.84)
      this.project(this.gauge,a[64],.073,a[66])
    }
    if(this.lastTool!==current){
      this.lastTool=current
      for(const b of this.tools){
        const id=+b.dataset.tool
        b.setAttribute('aria-pressed',tool===id)
        b.classList.toggle('other',m===11&&a[53-hand]===id)
      }
      const tray=e.tools,b=this.tools[tool]
      if(b.offsetLeft<tray.scrollLeft||b.offsetLeft+b.offsetWidth>tray.scrollLeft+tray.clientWidth)
        tray.scrollLeft=b.offsetLeft-tray.clientWidth*.42
      e['active-tool'].innerHTML=`<small>${m===11?'P'+(hand===inp.main?1:2)+' · ':''}${hand?'R':'L'}</small> ${instruments[tool].name}${icon('info',15)}`
    }
    const trouble=crisis&&(a[400]||!i)?crisis.key:i
    if(trouble!==this.lastIncident){
      this.lastIncident=trouble
      e.incident.hidden=!trouble
      e.incident.classList.toggle('danger',trouble!==i)
      if(trouble!==i){
        $('b',e.incident).textContent=crisis.name
        $('p',e.incident).textContent=crisis.hint
      }else if(i){
        $('b',e.incident).textContent=incidents[i].name
        $('p',e.incident).textContent=incidents[i].hint
        $('em',e.incident).textContent=incidentAction[i]
      }
    }
    if(time<this.next&&time>0&&!a[10])return
    this.next=time+.056
    if(trouble!==i){
      put($('strong',e.incident),crisis.time>=0?Math.ceil(crisis.time)+'s':'')
      put($('em',e.incident),crisis.action)
    }else if(i)put($('strong',e.incident),s.options.lesson?'':Math.ceil(a[12])+'s')
    e.tips.hidden=!a[435]
    if(a[435])put(e.tips,bonusLabel(a,'\n'))
    const words=this.g.bedside.caption(time)
    e.caption.hidden=!words
    if(words)put(e.caption,words)
    put(e.clock,clock(a[9]?Math.ceil(a[8]):a[7]))
    e.clock.classList.toggle('urgent',!!a[9]&&a[8]<15)
    put(e.bpm,Math.round(a[3])+' bpm')
    put(e.pressure,'BP '+Math.round(a[4]))
    this.ecg.clearRect(0,0,132,54)
    trace(this.ecg,0,31,132,28,!a[7]?time*1.16:a[5],a[3]===0?'#ff5261':undefined,a[3]===0)
    this.meters.forEach(({el,num,bar,tip},j)=>{
      put(num,Math.round(a[j])+'%')
      bar.style.width=a[j]+'%'
      el.classList.toggle('urgent',a[j]<24)
      const wait=a[13+j]
      put(tip,!j?(sandbox?'∞':wait)+' bags':wait>0?Math.ceil(wait)+'s':'+ Refill')
      el.disabled=!j?(a[0]>=99||!a[13]):wait>0&&response[i]!==j
    })
    put(e['task-count'],a[10]?'':sandbox?a[37]+' removed':a[22]>1?Math.min(a[21]+1,a[22])+' / '+a[22]:'')
    this.progress.style.width=(sandbox?a[44]:chartProgress(a))*100+'%'
    const msg=a[400]?'':a[24]&&a[25]>0?messages[a[24]]:a[35]>.035?'Step complete':''
    e.notice.hidden=!msg
    if(msg){put(e.notice,msg);e.notice.classList.toggle('good',!a[24]||goodMessage(a[24]))}
    const status=tool===5?'Heat '+Math.round(a[54+hand]*100)+'%':tool===6?'Tank '+Math.round(a[44]*100)+'%':
      m===11?'P2 · WASD + Space':a[56+hand]!==99?'Release to drop':(s.settings.auto&&!sandbox?'Auto equip on':'Manual tools')
    put(e['tray-info'],status)
    const sensor=this.g.stage.monitor.sensor(s)
    e.scanner.hidden=sensor<0
    if(sensor>=0)this.scope.drawImage(this.g.stage.monitor.canvas,0,0)
    if(s.settings.performance){
      const st=this.g.stage
      put(e.perf,Math.round(st.rate)+' fps · '+st.gl.stats.draws+' draws · '+Math.round(st.gl.stats.triangles/1000)+'k triangles')
    }
  }
}
