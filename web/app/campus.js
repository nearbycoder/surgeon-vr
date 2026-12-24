import {wards} from './catalog.js'
import {numberLabel,money} from './career.js'
import {active} from './ui.js'
import {icon} from './icons.js'
import {tierNames,benefits,jobOffer,unitOffer,staff} from './units.js'

const symbols=['heart','bone','bag','bulb','skull','bolt','alien','eye']
const bay=(p,w,n)=>{
  const s=p.units[w.id],f=unitOffer(p,w.id),current=n===w.id
  const booking=s.job?jobOffer(p,w.id,s.job):null
  const status=!f.open?'Locked':booking?'On call':s.tier?'Available':f.cleared?'Fund suite':'Clear a case'
  // Reusable plan marks for a cot, a cabinet, an overhead lamp and three
  // bed-side subunits. The doors face the central passage.
  return `<button class="bay ${!f.open?'closed':booking?'on-call':''}" data-bay="${w.id}" ${active(current)}>
    <span class="bay-id">${numberLabel(w.id+1)} ${icon(!f.open?'lock':symbols[w.id]||'hospital',17)}</span>
    <b>${w.specialty}</b>
    <svg aria-hidden="true" class="bay-plan" viewBox="0 0 128 68" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.65">
      <path d="M1 66V2H127V66H86m-85 0h42m-26-46H1m16 22H1M9 10v4m0 14v4m0 19v4M17 2v64M86 66v-22a22 22 0 0 0-22 22H43" />
      <path d="M102 2v22h25M109 12h11m-6-5v11M51 4v12m-9-5 18 0" />
      <g transform="translate(26,23)">
        <rect x="0" y="2" width="62" height="18" rx="4"/>
        <rect x="4" y="5" width="10" height="12" rx="2"/>
        <path d="M16 3v16m28-16v16m-36 1v4m49-4v4M6 3V0m53 3V0"/>
        ${booking?'<circle cx="10" cy="11" r="4" fill="currentColor"/><rect x="18" y="8" width="34" height="6" rx="3" fill="currentColor"/>':''}
      </g>
      ${[1,2,3].map((x,i)=>`<rect x="99" y="${29+i*11}" width="20" height="7" rx="1" fill="${s.tier>=x?'currentColor':'none'}"/>`).join('')}
    </svg>
    <span class="bay-status">${status}</span></button>`
}
function referral(p,i,id) {
  const j=jobOffer(p,i,id),s=p.units[i],booked=s.job===id
  return `<button class="referral" data-book="${id}" ${j.reason?'disabled':''}>
    <span class="overline">${id===1?'Routine':'Complex'} · ${booked?s.work+'/':''}${j.target} points</span>
    <b>${j.name}</b>
    <span>+${money(j.cash)} · +${j.rep} REP <strong>${booked?'In progress':j.reason||'Assign team →'}</strong></span>
  </button>`
}
export function campus(p,i) {
  const w=wards[i],s=p.units[i],f=unitOffer(p,i),team=staff(p)
  const next=s.tier+1
  const label=!f.open?'Clear three cases in '+wards[i-1].department+'.':w.blurb
  return `<section class="campus">
    <div class="plan">
      <div class="overline">${icon('hospital',19)} Department plan <b>${team.free} / ${team.total} teams free</b></div>
      <div class="bays">${wards.map(w=>bay(p,w,i)).join('')}</div>
      <div class="overline">${icon('team',20)} ${p.units.reduce((sum,u)=>sum+u.done,0)} referrals completed</div>
    </div>
    <article class="ward-file">
      <span class="overline">Unit ${numberLabel(i+1)}  /  ${f.cleared} of ${f.limit} cases · ${tierNames[s.tier]}</span>
      <h3>${w.department}</h3><p>${label}</p>
      ${f.open?`<div class="fund">
        <div><b>${s.tier===3?'Fully funded':tierNames[next]}</b>
        <p>${next===1?'Assign teams to referrals here.':benefits[Math.min(3,next)]}</p></div>
        ${s.tier<3?`<button class="buy" data-expand="${i}" ${f.reason?'disabled':''}>${money(f.cost)}<span>${f.reason||'Fund'}</span></button>`:icon('check',25)}
      </div>
      ${s.tier?
        (s.job?referral(p,i,s.job):referral(p,i,1)+referral(p,i,2)):
        '<p class="referral-intro">Fund the suite to open this ward’s referral list. Your first team is on the house.</p>'}`:''}
    </article>
  </section>
  <div class="dispatch-help"><p><b>Earn referral points.</b> Each career discharge adds a point to every booking. Earn an extra point for a three-star rating, for working in the same department, or for building a specialist wing. Each booking earns up to three points per discharge.</p>
  <p><b>Grow your team.</b> Hire assistants and build satellite theatres to accept more referrals at once. A completed referral pays automatically and releases the team.</p></div>`
}
