import {Stage} from './stage.js'
import {parts,instruments,rooms} from './catalog.js'
import {icon} from './icons.js'
import {audio} from './audio.js'

const groups=[
  [
    [0,'Every beat expands the mesh. Pull it out with forceps and the tissue stretches against the grip.'],
    [1,'Soft folds, sharp memories. Squeeze this one too hard and it starts remembering your childhood.'],
    [2,'Inflates in time with its host. The warranty only covers the left one.'],
    [4,'A springy little filter with surprisingly strong opinions about who gets to keep it.'],
    [5,'Part stomach, part storage unit. Do a scan before you reach for the cutlery.'],
    [6,'Follow the optic nerve before the optic nerve follows you home.'],
    [7,'This model comes pre-tangled. The corners are where the patient tends to keep spare keys.'],
    [16,'An unstable alien heart that glows in the dark. Never store more than two in a single rib cage.']
  ].map(([id,copy])=>({...parts[id],copy})),instruments,rooms
]
const $=sel=>document.querySelector(sel)
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))

export function createBench(){
  const canvas=$('#inspect'),boot=$('#boot'),selectBox=$('#models'),stage=new Stage(canvas)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let page=0,selected=0,drag=null,yaw=0,tilt=0,grip=0,slice=false,room=-1,t=0
  let playing=false,active=false,lastTime=0,frame=0,dirty=true
  const start=()=>{
    if(!active||playing||document.hidden)return
    playing=true
    frame=requestAnimationFrame(loop)
  }
  function loop(now){
    if(!active||document.hidden){playing=false;return}
    frame=requestAnimationFrame(loop)
    if(!stage.sim||stage.compiling||now-lastTime<32)return
    const dt=Math.min(.065,(now-lastTime)*.001)
    lastTime=now
    const s=stage.sim,entry=groups[page][selected]
    if(reduced&&!dirty&&!drag&&!grip)return
    t+=dt
    if(page!==2){
      Object.assign(s.camera,{pitch:1.39,yaw:0,automatic:false,target:[6,1,0],span:page===0?.154:.122,distance:.48,minWidth:page===0?.30:.325})
      const glide=reduced||drag?0:Math.sin(t*.73)*.14
      s.commands.set([page===0?2:1,entry.id,yaw+glide,tilt,grip,slice?1:0],37)
    }else{
      Object.assign(s.camera,{pitch:tilt,yaw:yaw+(reduced||drag?0:.061*Math.cos(t*.58)),automatic:false,target:[0,1.054,-.72],span:.617,distance:1.53,minWidth:1.63})
      s.commands[37]=0
    }
    stage.flat(t,dt)
    dirty=false
    if(boot.textContent!==''&&!boot.dataset.failed)boot.hidden=true
    if(reduced&&t<.44)dirty=true
  }
  const seen=new IntersectionObserver(([e])=>{
    active=e.isIntersecting
    if(active){dirty=true;start()}
    else{cancelAnimationFrame(frame);playing=false}
  })
  seen.observe(canvas)
  new ResizeObserver(()=>{dirty=true;start()}).observe(canvas)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)start()})
  const move=(x,y)=>{
    yaw=page===2?clamp(yaw+x,-1.22,1.22):yaw+x
    tilt=page===2?clamp(tilt+y,.07,1.16):tilt+y
    dirty=true
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e;grip=1;dirty=true}
  canvas.onpointermove=e=>{if(drag){move((e.clientX-drag.clientX)*.012,(e.clientY-drag.clientY)*.012);drag=e}}
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;grip=0;dirty=true}
  canvas.onkeydown=e=>{
    if(!e.key.startsWith('Arrow'))return
    e.preventDefault()
    move(e.key==='ArrowLeft'?-.22:e.key==='ArrowRight'?.22:0,e.key==='ArrowDown'?.2:e.key==='ArrowUp'?-.2:0)
  }
  for(const btn of document.querySelectorAll('[data-step]'))btn.onclick=()=>select(page,(selected+Number(btn.dataset.step)+groups[page].length)%groups[page].length)
  selectBox.onchange=()=>select(page,Number(selectBox.value))
  const select=async(p,index)=>{
    page=p;selected=index
    const entries=groups[p],entry=entries[index]
    for(const btn of document.querySelectorAll('[data-page]'))btn.setAttribute('aria-pressed',+btn.dataset.page===p)
    $('#sample-id').textContent=['Specimen','Instrument','Theatre'][p]+' / '+String(index+1).padStart(2,'0')
    selectBox.innerHTML=entries.map((v,i)=>`<option value="${i}">${String(i+1).padStart(2,'0')} · ${v.name}</option>`).join('')
    selectBox.value=String(index)
    const subtitle=[entry.mass+' g / Elastic response '+entry.softness,Math.round(entry.kg*1000)+' g / '+entry.short,'Operating theatre / 0'+(index+1)][p]
    $('#sample').innerHTML=`<small>${subtitle}</small><h3>${entry.name}</h3><p>${entry.pitch||entry.copy}</p>${p===2?
      '<a class="plain" href="./play.html?mode=2&amp;room='+index+'">Operate here '+icon('north')+'</a>':
      '<button id="try" aria-pressed="false" class="plain">'+icon(p?'pulse':'eye')+(p?'Try instrument':'Show cutaway')+'</button>'}`
    if(p!==2)$('#try').onclick=e=>{
      const btn=e.currentTarget
      if(p===0){
        slice=!slice
        btn.setAttribute('aria-pressed',slice)
        btn.innerHTML=icon('eye')+(slice?'Show exterior':'Show cutaway')
        audio.play(slice?0:17,.63)
      }else{
        grip=1
        btn.setAttribute('aria-pressed',true)
        audio.play(entry.id,.72)
        setTimeout(()=>{if(btn.isConnected){grip=0;dirty=true;btn.setAttribute('aria-pressed',false)}},900)
      }
      dirty=true
    }
    yaw=[.29,.25,-.41][p];tilt=[.10,.15,.38][p]
    grip=0;slice=false;t=0;dirty=true
    const desiredRoom=p===2?index:0
    if(room!==desiredRoom){
      room=desiredRoom
      boot.hidden=false
      try{
        await stage.load({id:[0,6,25,20,34,36][room],demo:true,room,settings:{quality:1,guide:false,reduced}})
        dirty=true;start()
      }catch(err){
        boot.hidden=false;boot.dataset.failed='1'
        boot.textContent='Live preview needs WebGL 2. You can still watch the gameplay trailer.'
        console.warn(err)
      }
    }
  }
  select(0,0)
  return {select}
}
