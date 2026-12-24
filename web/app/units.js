// Department logistics run on successful career discharges. No timers, network
// calls, clock changes or time away can finish a job. A job reserves one team.
import {cases,wards} from './catalog.js'

const units=wards.map(w=>cases.filter(c=>c.ward===w.id))
const count=(x,max)=>Number.isInteger(x)&&x>=0?Math.min(x,max):0
export const tierNames=['Unfunded','Outpatient suite','Blood bank','Specialist wing']
export const benefits=[
  'Fund a local team to take referrals during your career shifts.',
  'Schedule referrals for extra funding and reputation.',
  'Adds a reserve bag to procedures in this department.',
  'Teams work faster and vitals fall 12% slower here.'
]

export function staff(p){
  const total=Math.min(wards.length,1+p.gear[11]+[5,6,7].filter(i=>p.gear[i]).length)
  const busy=p.units?.filter(s=>s.job).length||0
  return {total,busy,free:total-busy}
}
function discharged(p,i){return units[i].filter(c=>p.records[c.id]).length}
function earned(p,i){return Math.min(3,discharged(p,i))}
export function loadUnits(p,stored) {
  let available=staff(p).total
  return wards.map((w,i)=>{
    const v=stored?.[i],tier=count(v?.tier,earned(p,i))
    const d=count(v?.job,2)
    const job=tier&&d&&available>0?d:0
    if(job)available--
    return {tier,job,done:tier?count(v?.done,999999):0,work:job?count(v?.work,job===1?1:3):0}
  })
}

export function unitOffer(p,i) {
  const {tier,job}=p.units[i]
  const cleared=discharged(p,i)
  const cost=tier===3?0:[225,465,850][tier]+i*40
  const open=cleared>0||i===0||discharged(p,i-1)>=Math.min(3,units[i-1].length)
  const need=1+tier-cleared
  const reason=tier>=3?'Fully funded':need>0?'Clear '+need+' more here':cost>p.cash?'Need $'+(cost-p.cash):''
  return {cost,reason,tier,open,cleared,busy:!!job,limit:units[i].length}
}
export function expand(p,i) {
  if(!Number.isInteger(i)||!p.units[i])return false
  const status=unitOffer(p,i)
  if(status.reason)return false
  p.cash-=status.cost
  p.units[i].tier++
  return true
}

export function jobOffer(p,i,id) {
  const s=p.units[i]
  const name=wards[i].referrals[id-1]
  const target=id===1?2:4
  const funding=95+i*20+45*s.tier
  const cash=id===1?funding:Math.round(funding*1.85)
  const rep=id===1?1:5+s.tier
  const reason=!s.tier?'Fund the suite':s.job?'Team assigned':staff(p).free<=0?'All teams busy':''
  return {name,id,target,cash,rep,reason}
}

export function book(p,i,id) {
  if(!Number.isInteger(i)||!p.units[i]||![1,2].includes(id)||jobOffer(p,i,id).reason)return false
  p.units[i].job=id
  p.units[i].work=0
  return true
}

export function advanceUnits(p,c,grade) {
  const report={cash:0,rep:0,active:0,completed:[]}
  for(const [i,unit] of p.units.entries()){
    if(!unit.job)continue
    report.active++
    // Extra progress is capped so a quick local case cannot instantly clear
    // the longest booking even in a fully staffed department.
    unit.work+=Math.min(3,1+Number(c.ward===i)+Number(grade===3)+Number(unit.tier===3))
    const job=jobOffer(p,i,unit.job)
    if(unit.work<job.target)continue
    report.cash+=job.cash
    report.rep+=job.rep
    report.completed.push(job.name)
    unit.done++;unit.job=0;unit.work=0
  }
  return report
}
