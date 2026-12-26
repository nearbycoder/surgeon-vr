// Stable chart keys, not array positions, identify career progress on disk.
import {cases,shop,wards,modes,rooms,species} from './catalog.js'
import {defaults} from './defaults.js'
import {loadUnits,advanceUnits} from './units.js'

const KEY='vital-error:1'
const bound=(v,lo,hi,d=lo)=>typeof v==='number'&&Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d
const whole=(v,hi=999999999)=>Math.floor(bound(v,0,hi))
const limits={gore:[0,2],quality:[0,2],precision:[.7,1.6],volume:[0,1],music:[0,1],difficulty:[0,2],height:[-.34,.34],
  yaw:[-Math.PI,Math.PI],reach:[.65,1.7],zoom:[.7,1.6],offsetX:[-.3,.3],offsetZ:[-.32,.32],
  movement:[0,3],turn:[0,2],pitch:[.42,1.52],dialogue:[0,1],effects:[0,1]}
export const prefs={...defaults,haptics:true,mute:false}
export const numberLabel=n=>String(n).padStart(2,'0')
export const money=n=>'$'+Math.floor(n).toLocaleString('en-US')
export function clock(n){
  const t=Math.max(0,Math.floor(n))
  return numberLabel(Math.floor(t/60))+':'+numberLabel(t%60)
}
export const utcDay=()=>new Date().toISOString().slice(0,10)
export function daily(day=utcDay()){
  let seed=12997
  for(const c of day)seed=(Math.imul(seed,137)+c.charCodeAt(0))&0xffffff
  seed=(seed^(seed<<9)^(seed>>>8))&0xffffff
  return {id:seed%cases.length,seed:seed||1,day}
}
export function preferences(data={}){
  const p={...prefs}
  for(const k in p){
    if(typeof p[k]==='boolean'){
      if(typeof data?.[k]==='boolean')p[k]=data[k]
    }else{
      const [a,b]=limits[k]
      p[k]=bound(data?.[k],a,b,p[k])
    }
  }
  for(const k of ['difficulty','quality','turn','movement'])p[k]=Math.round(p[k])
  return p
}
// Saves from before anyone could walk had the sticks turned off by default.
function moved(data){
  const s=data.settings
  return s&&data.oriented===undefined&&s.movement===3?{...s,movement:0}:s
}
export function profile(data={}){
  if(data==null||typeof data!=='object'||Array.isArray(data)||data.version&&data.version!==1)throw Error('Unrecognized hospital file.')
  const records={},scores={}
  for(const c of cases){
    const x=data.records?.[c.id]
    if(!x||!whole(x.stars,3))continue
    records[c.id]={stars:whole(x.stars,3),best:whole(x.best),time:bound(x.time,.01,99999,99999),count:Math.max(1,whole(x.count))}
  }
  for(const m of modes)if(data.scores?.[m.id])scores[m.id]=whole(data.scores[m.id])
  const lastDaily=data.lastDaily
  const gear=shop.map(item=>whole(data.gear?.[item.id],item.max))
  const uniform=whole(data.uniform,3)
  const units=loadUnits({records,gear},data.units)
  return {version:1,records,gear,scores,units,cash:whole(data.cash),rep:whole(data.rep),
    uniform:uniform&&gear[13+uniform]?uniform:0,room:whole(data.room,99)<rooms.length&&data.room!=null?whole(data.room):99,
    oriented:data.oriented===true,runs:whole(data.runs),wins:whole(data.wins),settings:preferences(moved(data)),
    lastDaily:/^\d{4}-\d\d-\d\d$/.test(lastDaily?.day)?{day:lastDaily.day,best:whole(lastDaily.best),time:bound(lastDaily.time,0,99999)}:null}
}

export const chapters=wards.map(w=>cases.filter(c=>c.ward===w.id))
export function cleared(p,ward){
  return (ward===undefined?cases:chapters[ward]).filter(c=>p.records[c.id]).length
}
export function needed(ward){return ward===0?0:Math.min(3,chapters[ward-1].length)}
export function unlocked(p,c){
  if(!c)return false
  if(p.records[c.id])return true
  const w=c.ward
  if(w && cleared(p,w-1)<needed(w))return false
  const rows=chapters[w],n=rows.indexOf(c)
  return n===0||!!p.records[rows[n-1].id]
}
export function nextCase(p,start=-1){
  for(let j=0;j<cases.length;j++){
    const c=cases[(start+1+j)%cases.length]
    if(!p.records[c.id]&&unlocked(p,c))return c.index
  }
  return 0
}
export function rank(p){
  const n=cleared(p)
  if(n===cases.length)return 'Hospital director'
  if(n>=30&&p.rep>=450)return 'Chief of surgery'
  if(n>=19&&p.rep>=275)return 'Department head'
  if(n>=11&&p.rep>=150)return 'Attending'
  if(n>=5&&p.rep>=70)return 'Resident'
  return n?'Junior surgeon':'Unpaid intern'
}
export function offer(p,item){
  const level=p.gear[item.id],cost=item.price*(level+1)
  const locked=cleared(p)<item.needed
  const lab=(item.id===9||item.id===10)&&!p.gear[8]
  const owned=level>=item.max
  const why=owned?'Installed':locked?'Clear '+item.needed+' cases':lab?'Build the lab':cost>p.cash?'Need '+money(cost-p.cash):''
  return {level,cost,owned,why}
}
export function purchase(p,id){
  const item=shop[id]
  if(!item)return false
  const {why,cost}=offer(p,item)
  if(why)return false
  p.cash-=cost;p.gear[id]++
  if(id>=14&&id<=16)p.uniform=id-13
  return true
}
export function roomOpen(p,i){
  return i===99||i===0||i===2&&p.gear[8]>0||cases.some(c=>c.room===i&&unlocked(p,c))
}
export function choices(mode){
  if(mode===3)return cases.filter(c=>c.region===3||c.steps.includes('saw')||c.steps.includes('staple'))
  if(mode===4||mode===5)return cases.filter(c=>species[c.species].key===(mode===4?'alien':'zombie'))
  return cases
}
export function pick(mode,p,avoid=-1,random=Math.random){
  if(mode===0)return nextCase(p,avoid)
  if(mode===10)return daily().id
  const list=choices(mode).filter(c=>c.index!==avoid)
  return list[Math.floor(random()*list.length)]?.index??0
}
// Orientation always uses Bert, a gentle clock and a plain theatre.
export function lesson(p){
  const o=options(p,{mode:0,id:0})
  return {...o,lesson:true,room:0,unit:0,settings:{...o.settings,difficulty:0,guide:true}}
}
export function options(p,setup,day=utcDay()){
  const o={id:0,mode:0,shift:0,body:99,room:99,...setup}
  const m=whole(o.mode,modes.length-1)
  let id=whole(o.id,cases.length-1)
  if(m===0&&!unlocked(p,cases[id]))id=nextCase(p)
  if(!choices(m).includes(cases[id]))id=choices(m)[0].index
  const d=daily(day)
  const room=m===2?o.room:m===0&&roomOpen(p,p.room)?p.room:99
  const settings=preferences(p.settings)
  if(m===10)settings.difficulty=1
  return {id:m===10?d.id:id,mode:m,shift:whole(o.shift,999),day,
    seed:m===10?d.seed:(whole(o.seed,0xffffff)||1+Math.floor(Math.random()*0xfffffe)),
    gear:[...p.gear],unit:m===0?p.units[cases[id].ward].tier:0,uniform:p.uniform,settings,room,body:m===2?o.body:99,lesson:false}
}

const steps=[[1,0,'Junior surgeon'],[5,70,'Resident'],[11,150,'Attending'],[19,275,'Department head'],[30,450,'Chief of surgery'],[cases.length,0,'Hospital director']]
// The nearest thing worth staying for: [what, how far]. One more patient, always.
export function ahead(p){
  const n=cleared(p),goals=[]
  const w=wards.findIndex((_,i)=>i&&cleared(p,i-1)<needed(i))
  if(w>0){const left=needed(w)-cleared(p,w-1);goals.push([left,wards[w].department+' opens',left+(left===1?' more patient':' more patients')])}
  const rung=steps.find(([c,r])=>n<c||p.rep<r)
  if(rung){
    const left=rung[0]-n
    goals.push([Math.max(left,(rung[1]-p.rep)/15),'Promotion to '+rung[2],left>0?left+(left===1?' more patient':' more patients'):rung[1]-p.rep+' more REP'])
  }
  const afford=shop.map(i=>[i,offer(p,i)]).filter(([i,o])=>!o.owned&&(!o.why||o.why.startsWith('Need'))).sort((a,b)=>a[1].cost-b[1].cost)
  const buy=afford.filter(([,o])=>!o.why).at(-1)||afford[0]
  if(buy)goals.push([buy[1].why?(buy[1].cost-p.cash)/250:.5,buy[0].name,buy[1].why?money(buy[1].cost-p.cash)+' to go':'You can afford it'])
  return goals.sort((a,b)=>a[0]-b[0]).map(([,what,far])=>[what,far])
}

// This is called once on the transition to a terminal state. Practice shifts
// record high scores but cannot buy out the career campaign.
export function settle(p,s){
  const a=s.state,{mode,id,day}=s.options,c=cases[id]
  if(s.options.lesson&&a[10]>0){
    if(a[10]===1&&a[239])p.oriented=true
    return s.settled??={win:a[10]===1,cash:0,rep:0,first:false,record:false,promotion:null}
  }
  if(mode===2||a[10]<1||a[10]>5||s.settled)return s.settled
  const win=a[10]===1,before=rank(p)
  const result=s.settled={win,cash:0,rep:0,first:false,record:false,promotion:null}
  p.runs++
  if(!win)return result
  p.wins++
  const score=a[27],time=a[7]
  result.record=score>(p.scores[mode]||0)
  p.scores[mode]=Math.max(score,p.scores[mode]||0)
  if(mode===0){
    const prev=p.records[c.id]
    result.first=!prev
    result.record=score>(prev?.best||0)
    p.records[c.id]={best:Math.max(score,prev?.best||0),time:Math.min(time,prev?.time??Infinity),
      count:1+(prev?.count||0),stars:Math.max(a[28],prev?.stars||0)}
    const factor=[.85,1,1.22][s.options.settings.difficulty]*(prev?.count ? .36 : 1)
    result.referrals=advanceUnits(p,c,a[28])
    const payout=Math.round(a[31]*factor)
    result.tips=payout-Math.round((a[31]-(a[404]||0))*factor)
    result.cash=payout+result.referrals.cash
    result.rep=Math.round(a[32]*factor)+result.referrals.rep
    p.cash+=result.cash;p.rep+=result.rep
    if(rank(p)!==before)result.promotion=rank(p)
  }else if(mode===10){
    // Retrying yesterday's chart must leave today's best intact.
    if(p.lastDaily?.day>day){result.record=false;return result}
    const last=p.lastDaily?.day===day?p.lastDaily:null
    result.record=score>(last?.best||0)
    p.lastDaily={day,best:Math.max(score,last?.best||0),time:Math.min(time,last?.time??Infinity)}
  }
  return result
}

export class Save {
  constructor(storage){
    this.ok=true
    try{
      this.storage=storage??localStorage
      const raw=this.storage.getItem(KEY)
      this.data=profile(raw?JSON.parse(raw):{})
      if(!raw&&globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)this.data.settings.reduced=true
    }catch{this.data=profile();this.ok=false}
  }
  write(){
    try{this.storage.setItem(KEY,JSON.stringify(this.data));this.ok=true}
    catch{this.ok=false}
    return this.ok
  }
  export(){return JSON.stringify(this.data,null,2)}
  import(raw){
    if(raw.length>256000)throw Error('This hospital file is too large.')
    let data
    try{data=JSON.parse(raw)}catch{throw Error('Choose a Vital Error export file.')}
    if(data?.version!==1||!data?.records||!Array.isArray(data?.gear))throw Error('This is not a Vital Error v1 save.')
    this.data=profile(data)
    this.write()
  }
}
