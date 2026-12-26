import {icon} from './icons.js'
import {cases,parts,actions,modes,rooms,species,instruments} from './catalog.js'
import {clock,numberLabel} from './career.js'

export const $=(q,where=document)=>where.querySelector(q)
export const $$=(q,where=document)=>[...where.querySelectorAll(q)]
export const escapeText=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const cap=t=>t[0].toUpperCase()+t.slice(1)
export const active=(value)=>value?' aria-pressed="true"':' aria-pressed="false"'
export const choicesHTML=(items,value)=>items.map(([v,t])=>`<option value="${v}" ${v===value?'selected':''}>${t}</option>`).join('')
export const select=(title,field,items,value)=>`<label class="pick"><span>${title}</span><select data-pick="${field}">${choicesHTML(items,value)}</select></label>`
export const button=(action,text,img='',variant='glass',extra='')=>`<button class="button ${variant}" data-cmd="${action}" ${extra}>${img?icon(img,21):''}${text}</button>`
export const square=(action,img,label,extra='')=>`<button class="square" title="${label}" aria-label="${label}" data-cmd="${action}" ${extra}>${icon(img)}</button>`
export function stars(n){
  return `<span aria-label="${n} of 3 stars" class="stars">${[1,2,3].map(i=>`<i class="${i<=n?'earned':''}">${icon('star',16)}</i>`).join('')}</span>`
}
export const task=(a,item)=>actions[a].label+([2,9,12,14,15].includes(a)?' '+parts[item].name:'')
export const targetLabel=(a,item,step)=>[2,12,15,16].includes(a)&&step>0?(a===2?'Drop in red tray':'Release here'):({
  0:'Hold & trace',1:'Snip',2:'Grab '+parts[item].name,3:'Pull',4:'Saw',5:'Hold',6:'Hold suction',7:'Press',8:'Stitch',
  9:'Hold & charge',10:'Scan',11:'Scope',12:'Grab implant',13:'Trace',14:'Pull',15:'Grab donor',16:'Grab bone',17:'Press',18:'Sweep',19:'Cut'
})[a]
export const stationNames=['','Oxygen','Anesthesia','Blood','Reset','Recall','Intercom','Bail out']
export const response=[0,4,4,5,4,2,4,7,6,6,1,6]
export const messages=[
  '','Start inside the glowing ring.','Missed the mark. Try that grip again.','Motor overheated. Release to cool it.',
  'Wrong charge. Release in the green zone.','Check the instrument in your hand.','This organ has filed a complaint.',
  'Clear the equipment fault first.','Complication resolved.','Out of blood bags.','Station unavailable.',
  'Scan complete.','Transplant accepted.','Release before the next step.','Back in business. Resume the same step.'
]
export const goodMessage=id=>[8,11,12,14].includes(id)
export const chartProgress=a=>a[17]?Math.min(1,(a[16]+(a[21]+a[23])/Math.max(1,a[22]))/a[17]):0
export const bonusLabel=(a,join=' · ')=>'+'+a[435]+' pts'+(a[403]>1?join+a[403]+' clean':'')
export const failures=['','','Blood ran out','Out of oxygen','Time of death','Patient woke up']
export const obits=['','','The cafeteria would like its mop back.','The patient has left a one-breath review.','The hospital clock is now the attending physician.','The patient took one look at your work and checked out.']
export const incidentAction=['','Reset breaker','Unlock tools','Recall tool','Reboot arm','Use anesthesia','Reset breaker','Equip suction','Stamp invoice','Trap ghost','Use oxygen','Lock door']
let toastTimer
export function toast(msg,duration=2800){
  clearTimeout(toastTimer)
  const box=$('#toast')
  box.textContent=msg;box.hidden=false
  toastTimer=setTimeout(()=>{box.hidden=true},duration)
}
export function detail(s){
  const a=s.state
  const chart=cases[s.options.id]
  const step=actions[a[18]]
  const held=instruments[a[52+Number(!s.settings.left)]]||{id:15,name:'Bare hand',guide:'Grab, pull, poke or throw.'}
  const part=parts[a[20]]
  const tool=instruments[step.tool]
  const mode=modes[s.options.mode]
  const left=s.settings.left
  const sandbox=mode.id===2
  const time=clock(a[9]?Math.ceil(a[8]):a[7])
  return {chart,mode,step,part,tool,held,left,sandbox,time,room:rooms[a[50]],body:species[a[48]],
    heading:sandbox?held.name:task(a[18],a[20]),hint:sandbox?held.guide:step.hint,stage:sandbox?'Free play':numberLabel(Math.min(a[16]+1,a[17]))+' / '+numberLabel(a[17])}
}

export class Dialog {
  constructor(){
    this.el=$('#dialog')
    this.body=$('#sheet')
    this.el.addEventListener('cancel',e=>{e.preventDefault();this.back?.()})
    this.el.addEventListener('click',e=>{if(e.target===this.el&&this.back)this.back()})
  }
  show(id,title,html,back,action,subtitle='St. Mercy’s Hospital'){
    this.id=id
    this.el.className=id
    this.back=back
    this.body.innerHTML=`<header><div><div class="overline">${subtitle}</div><h2 id="dialog-title">${title}</h2></div>${back?square('back','close','Close'):''}</header>${html}`
    this.body.onclick=e=>{
      const btn=e.target.closest('[data-cmd]')
      if(!btn||btn.disabled)return
      if(btn.dataset.cmd==='back')this.back?.()
      else action?.(btn.dataset.cmd,btn,e)
    }
    if(!this.el.open)this.el.showModal()
    this.el.scrollTop=0
  }
  hide(){
    this.back=null
    this.id=''
    this.el.close()
    this.body.replaceChildren()
    this.body.onclick=null
  }
}
