import {cases,wards,rooms,shop,modes,species,actions,instruments} from './catalog.js'
import {icon,portrait} from './icons.js'
import {$,$$,select,active,choicesHTML,button,square,stars,task,toast} from './ui.js'
import {lesson,rank,cleared,chapters,money,options,offer,pick,purchase,unlocked,needed,numberLabel,clock,daily,choices,roomOpen,utcDay} from './career.js'
import {supportedModes} from '../bxr/host/xr/session.js'
import {audio} from './audio.js'
import {campus} from './campus.js'
import {book,expand,tierNames,staff} from './units.js'

const link=(k,v)=>`data-${k}="${v}"`
export const uniforms=['Surgical teal','Midnight','Containment','Director']
const today=(p)=>p.lastDaily?.day===utcDay()?p.lastDaily:null
const presets=['Use chart',...species.map(x=>x.name)]

export class Lobby {
  constructor(game){
    this.game=game
    this.category='Ward plan'
    this.bay=0
    this.page='admit'
    this.vr=undefined
    const params=new URLSearchParams(location.search)
    this.mode=modes[Number(params.get('mode'))]?.id??0
    const req=cases.find(c=>c.id===params.get('case'))
    this.id=req&&this.allowed(req)?req.index:pick(this.mode,this.p)
    this.room=params.has('room')&&rooms[params.get('room')]?Number(params.get('room')):99
    this.body=99
    this.bind()
    this.refresh()
    supportedModes().then(({vr})=>{this.vr=vr;if(vr)this.admission();this.xrState();this.game.hud?.xrState()})
  }
  get p(){return this.game.save.data}
  allowed(c){return this.mode===0?unlocked(this.p,c):choices(this.mode).includes(c)}
  bind(){
    $('#shifts').innerHTML=modes.map(m=>`<button data-mode="${m.id}">${icon(m.icon,19)}<span>${m.name}</span>${icon('arrow',15)}</button>`).join('')
    $('#shift').innerHTML=choicesHTML(modes.map(m=>[m.id,m.name]),this.mode)
    $('#shift').onchange=e=>this.modeSelect(Number(e.target.value))
    $('#lobby').onclick=e=>{
      const b=e.target.closest('button')
      if(!b||b.disabled)return
      const d=b.dataset
      if(d.view)this.tab(d.view)
      if(d.mode!==undefined)this.modeSelect(+d.mode)
      if(d.cmd)this.command(d.cmd,b)
      if(b.id==='lobby-settings')this.game.settings()
      if(d.cat){this.category=d.cat;this.hospital()}
      if(d.bay!==undefined){
        this.bay=+d.bay
        this.hospital()
        const card=$('.ward-file')
        if(card.getBoundingClientRect().top>innerHeight-160)card.scrollIntoView({block:'start'})
        else $('[data-bay="'+this.bay+'"]').focus({preventScroll:true})
      }
      if((d.expand!==undefined&&expand(this.p,this.bay))||(d.book!==undefined&&book(this.p,this.bay,+d.book))){
        this.game.save.write();this.header();this.hospital()
        toast(d.book?'Team assigned.':tierNames[this.p.units[this.bay].tier]+' ready.')
      }
      if(d.buy!==undefined){
        if(purchase(this.p,+d.buy)){
          this.game.save.write();this.header();this.hospital()
          toast(shop[+d.buy].name+' installed.')
        }
      }
    }
    $('#lobby').onchange=e=>{
      const name=e.target.dataset.pick
      if(name==='body'||name==='room'){this[name]=+e.target.value;this.admission()}
      if(name==='uniform'||name==='theatre'){
        this.p[name==='uniform'?'uniform':'room']=+e.target.value
        this.game.save.write();this.hospital()
      }
    }
  }
  tab(page){
    this.page=page
    $('#admissions').hidden=page!=='admit'
    $('#shop').hidden=page!=='shop'
    for(const btn of $$('[data-view]'))btn.setAttribute('aria-pressed',btn.dataset.view===page)
    if(page==='shop')this.hospital()
    else this.admission()
    scrollTo(0,0)
  }
  modeSelect(mode){
    this.mode=mode;this.id=pick(mode,this.p)
    if(mode===2)this.id=0
    this.admission()
  }
  refresh(){
    this.header()
    this.tab(this.page)
  }
  header(){
    const p=this.p
    $('#wallet').innerHTML=`<span>${money(p.cash)}</span><span>${icon('star',16)} ${p.rep} <i>REP</i></span>`
    $('#save-note').textContent=this.game.save.ok?'Career saved on this device':'Storage unavailable · Export your save before leaving'
  }
  xrState(){
    const btn=$('#admit [data-cmd="vr"]')
    if(!btn)return
    btn.innerHTML=icon('xr',23)+(this.vr?'Start in VR':'WebXR info')
    btn.disabled=this.vr===undefined||!!(this.vr&&!this.game.stage.gl&&!this.game.error)
  }
  admission(){
    const p=this.p,m=this.mode,mode=modes[m]
    if(m===10)this.id=daily().id
    if(!this.allowed(cases[this.id]))this.id=pick(m,p)
    const c=cases[this.id],w=wards[c.ward],record=m===0?p.records[c.id]:null
    const chain=m===1||m===3,d=m===10?today(p):null
    const sandbox=m===2
    const body=sandbox&&this.body<species.length?this.body:c.species
    const best=record||d
    const group=choices(m).filter(k=>this.allowed(k))
    const next=m!==10&&group.length>1
    $('#shift').value=String(m)
    for(const b of $$('[data-mode]'))b.setAttribute('aria-pressed',+b.dataset.mode===m)
    const tools=[...new Set(c.plan.map(t=>instruments[actions[t.action].tool].name))]
    const subtitle=m===0?rank(p)+' · '+cleared(p)+' / '+cases.length+' cleared':m===10?utcDay()+' UTC':p.scores[m]?'Best · '+p.scores[m]+' pts':'St. Mercy’s Hospital'
    $('#admit').innerHTML=`<div class="mode-head">
      <div><div class="overline">${subtitle}</div><h1>${mode.name}</h1></div>
      ${m===0?button('files','Case files','chart','glass compact'):''}
    </div>
    <p class="mode-intro">${mode.description}</p>
    <div class="dossier">
      <div class="admit-photo">
        ${portrait(body,species[body].name)}
        <div class="photo-id"><span>${icon('pulse',17)} VE-${String(this.id+1).padStart(3,'0')}</span>${record?stars(record.stars):''}</div>
        <div class="patient-bio"><span>${species[body].name}</span><strong>${c.patient}</strong></div>
      </div>
      <div class="record">
        <div class="overline"><span>${m===10?'Daily admission':w.department}</span>
        <span>${!sandbox?c.plan.length+(chain||m===9||m===10?'+':'')+' steps':'No timer'}</span></div>
        <h2>${c.name}</h2>
        <p>${c.note}</p>
        ${sandbox?`<div class="configure">${select('Patient','body',[[99,presets[0]],...species.map(x=>[x.id,x.name])],this.body)}${select('Theatre','room',[[99,'Use chart'],...rooms.map(x=>[x.id,x.name])],this.room)}</div>`:
          `<div class="required"><b>Instrument list</b><p>${tools.join(' · ')}</p></div>`}
        ${m===0&&(p.units[c.ward].tier||staff(p).busy)?`<div class="unit-block">${tierNames[p.units[c.ward].tier]} · ${staff(p).busy} active referrals</div>`:''}
        ${m===11?'<p class="co-op">Player 1 uses the pointer. Player 2 uses WASD and Space, or a second touch.</p>':''}
        ${best?`<div class="best">Personal best · ${best.best} pts · ${clock(best.time)}</div>`:''}
        <div class="choose-file" ${m===0&&!next?"hidden":""}>
          ${next?square('prev','back','Previous patient'):''}
          ${m===10?'<span>Daily file · Standard difficulty</span>':chain?button('random','New admission','right','plain'):button('files','Select patient','chart','plain')}
          ${next?square('next','arrow','Next patient'):''}
        </div>
      </div>
    </div>
    <div class="admit-actions">
      <div class="learn"><button class="plain" data-cmd="orientation">${icon('bone',17)}Orientation</button>
      <button class="plain" data-cmd="help">${icon('info',17)}How to play</button></div>
      <div class="buttons">
        ${button('start',sandbox?'Enter sandbox':'Start operation','play',this.vr?'glass':'hot')}
        ${button('vr','WebXR','xr',this.vr?'hot':'glass','disabled')}
      </div>
    </div>`
    this.xrState()
  }
  command(cmd){
    const {mode,id,room,body}=this
    switch(cmd){
      case 'prev': case 'next':{
        const list=choices(mode).filter(c=>this.allowed(c))
        const pos=list.findIndex(c=>c.index===id)
        this.id=list[(pos+(cmd==='prev'?-1:1)+list.length)%list.length].index
        this.admission()
        break
      }
      case 'files':this.files();break
      case 'random':this.id=pick(mode,this.p,id);this.admission();break
      case 'help':this.game.help();break
      case 'orientation':this.game.start(lesson(this.p),!!(this.vr&&this.game.stage.gl));break
      case 'vr':
        if(!this.vr){this.game.xrInfo();break}
        // Everybody's first shift starts with orientation.
        if(!this.p.oriented){this.game.start(lesson(this.p),true);break}
      // fall through. Enter VR and Start use the same chart.
      case 'start':this.game.start(options(this.p,{mode,id,room,body}),cmd==='vr');break
    }
  }
  files(){
    const p=this.p,m=this.mode,game=this.game
    const list=choices(m)
    let html=''
    for(const w of wards){
      const files=chapters[w.id].filter(c=>list.includes(c))
      if(!files.length)continue
      const locked=m===0&&!unlocked(p,files[0])
      html+=`<div class="files-header"><h3>${w.department}</h3><span>${locked?'Clear '+needed(w.id)+' in '+wards[w.id-1].department:w.specialty}</span></div>
        <div class="file-list">${files.map(c=>{
          const ok=this.allowed(c),r=m===0?p.records[c.id]:null
          return `<button data-cmd="case" data-file="${c.index}" ${active(this.id===c.index)} ${ok?'':'disabled'}>
          <span>${numberLabel(c.index+1)}</span>${portrait(c.species)}<span><strong>${c.name}</strong>${c.patient}</span>
          ${ok?r?stars(r.stars):icon('arrow',17):icon('lock',17)}</button>`
        }).join('')}</div>`
    }
    game.dialog.show('files','Case files',html,()=>game.dialog.hide(),(cmd,b)=>{
      this.id=+b.dataset.file
      game.dialog.hide();this.admission()
    },m===0?'Finish a case to open the next · Clear three per department':modes[m].name)
    $('[data-file="'+this.id+'"]')?.scrollIntoView({block:'nearest'})
  }
  hospital(){
    const p=this.p,n=cleared(p)
    const categories=['Ward plan',...new Set(shop.map(x=>x.category))]
    const plan=this.category===categories[0]
    const staff=[5,6,7].filter(id=>p.gear[id]).length
    const unlockedWards=chapters.filter(row=>unlocked(p,row[0])).length
    const time=Object.values(p.records).reduce((sum,v)=>sum+v.time,0)
    const clothes=uniforms.map((u,i)=>[i,u]).filter(([i])=>i===0||p.gear[13+i])
    const locations=[[99,'Match department'],...rooms.filter(r=>roomOpen(p,r.id)).map(r=>[r.id,r.name])]
    $('#shop').innerHTML=`<div class="mode-head">
      <div><div class="overline">${rank(p)} · ${n} / ${cases.length} cleared</div><h1>St. Mercy’s</h1></div>
      ${button('export','Save & settings','cog','glass compact')}
    </div>
    <div class="hospital-numbers">${[['Departments',unlockedWards+' / '+wards.length],['Operating rooms',1+p.gear[11]],['Assistants',staff],['Laboratory',p.gear[8]?'Open':'Closed'],['Top-case time',clock(time)]].map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    <div class="manage${plan?' map-open':''}">
      <div class="shop-menu"><div class="overline">Management</div>
        <div class="categories">${categories.map(k=>`<button ${link('cat',k)} ${active(k===this.category)}>${k}</button>`).join('')}</div>
        <div class="customize">
          ${select('Uniform','uniform',clothes,p.uniform)}
          ${select('Career theatre','theatre',locations,p.room)}
        </div>
      </div>
      ${plan?`<div class="department">${campus(p,this.bay)}</div>`:`<div class="purchases">
        ${shop.filter(item=>item.category===this.category).map(item=>{
          const v=offer(p,item)
          return `<article><div><div class="overline">${item.category} · ${v.level}/${item.max}</div><h3>${item.name}</h3><p>${item.description}</p></div>
            <button class="buy ${v.owned?'equipped':''}" ${link('buy',item.id)} ${v.why?'disabled':''}>${v.owned?icon('check'):money(v.cost)}<span>${v.why||'Purchase'}</span></button></article>`
        }).join('')}
      </div>`}
    </div>
    <p class="shop-note">Clear three cases per department to open the next. Finish every case to become director. Equipment upgrades apply to career operations.</p>`
    $('[data-cmd="export"]').onclick=()=>this.game.settings()
  }
}
