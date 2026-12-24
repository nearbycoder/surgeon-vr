import {icon,icons,portrait} from './icons.js'
import {cases,species,modes,wards} from './catalog.js'
import {audio} from './audio.js'

const $=q=>document.querySelector(q)
const $$=q=>[...document.querySelectorAll(q)]
icons()

const menu=$('.burger')
function toggle(on){
  menu.setAttribute('aria-expanded',on)
  $('.mast').classList.toggle('open',on)
  menu.innerHTML=icon(on?'close':'menu')
}
menu.onclick=()=>toggle(menu.getAttribute('aria-expanded')!=='true')
$('#nav').onclick=()=>toggle(false)
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)})
const links=$$('nav a')
const sections=links.map(a=>$(a.hash))
function active(){
  $('.mast').classList.toggle('scrolled',scrollY>25)
  const at=sections.findLastIndex(s=>s.getBoundingClientRect().top<=innerHeight*.38)
  for(let j=0;j<links.length;j++){
    const a=links[j]
    if(at===j)a.setAttribute('aria-current','location')
    else a.removeAttribute('aria-current')
  }
}
window.addEventListener('scroll',active,{passive:true})
active()

let sound=false
$('#sound').onclick=()=>{
  sound=!sound
  audio.enable(sound)
  if(sound)audio.loaded?.then(()=>audio.play(30,.55))
  const btn=$('#sound')
  btn.setAttribute('aria-pressed',sound)
  btn.setAttribute('aria-label',sound?'Turn sound off':'Turn sound on')
  btn.innerHTML=icon(sound?'volume':'mute')+'<span>Sound '+(sound?'on':'off')+'</span>'
}
const player=$('#trailer'),video=$('video')
function trailer(id){
  for(const btn of $$('[data-film]'))btn.setAttribute('aria-pressed',+btn.dataset.film===id)
  const name='./media/'+['trailer','uncut'][id]
  video.src=name+'.mp4'
  $('track').src=name+'.vtt'
  video.setAttribute('aria-label',id?'One whole operation, uncut':'Vital Error trailer')
  video.play().catch(()=>{})
}
$('#watch').onclick=()=>{
  player.showModal()
  audio.enable(false)
  trailer(0)
}
for(const btn of $$('[data-film]')) btn.onclick=()=>trailer(+btn.dataset.film)
$('#close-film').onclick=()=>player.close()
player.onclick=e=>{if(e.target===player)player.close()}
player.onclose=()=>{video.pause();video.removeAttribute('src');video.load();audio.enable(sound)}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){audio.enable(false);video.pause()}
  else if(sound&&!player.open)audio.enable(true)
})

$('#modes').innerHTML=modes.map(m=>`<a href="./play.html?mode=${m.id}">${icon(m.icon,24)}<b>${m.name}</b><small>${m.description}</small></a>`).join('')
$('#show-modes').onclick=e=>{
  const list=$('#modes')
  list.hidden=!list.hidden
  e.currentTarget.setAttribute('aria-expanded',!list.hidden)
  e.currentTarget.innerHTML=(list.hidden?'See game modes ':'Hide game modes ')+icon(list.hidden?'add':'minus')
}
const admissions=[0,20,34,25,38,39].map(i=>cases[i])
$('#lineup').innerHTML=admissions.map((c,i)=>`<button data-patient="${i}" aria-label="Read ${c.patient}’s record">${portrait(c.species)}<small>${['Near-human','Undead','Alien','Robot','Monster','Apparition'][i]}</small></button>`).join('')
function openFile(i){
  const c=admissions[i]
  for(const button of $$('[data-patient]'))button.setAttribute('aria-pressed',+button.dataset.patient===i)
  $('#file').innerHTML=`<div><small>File VE-${String(c.index+1).padStart(3,'0')} / ${species[c.species].name}</small><h3>${c.patient}</h3>
  <strong>${c.name} · ${c.plan.length} tasks</strong></div>
  <p>${c.note}</p>
  <a class="plain" href="./play.html?mode=2&amp;case=${c.id}">Open in sandbox ${icon('arrow')}</a>`
}
for(const btn of $$('[data-patient]'))btn.onclick=()=>{openFile(+btn.dataset.patient);audio.play(28)}
openFile(0)
$('#departments').innerHTML=wards.map(w=>`<details name="ward" ${!w.id?'open':''}><summary><small>0${w.id+1}</small>${w.department}${icon('add')}</summary><p>${w.blurb}</p></details>`).join('')
const ads=[
  ['Buy one lung.<br>Get one free.','Limited to two per customer. Extra lungs sold separately on presentation of an alien passport.'],
  ['Come back<br>to life.','Ask about our loyalty program. Your fifth resurrection is free with four matching death certificates.'],
  ['We want<br>your body.','St. Mercy’s is hiring. Apply in person. If unavailable, send a small but representative sample.'],
  ['Lost a<br>kidney?','Call Lost & Found between 9 and 11. Please describe the kidney without looking in the bin.']
]
let ad=0
function offer(){
  const [title,copy]=ads[ad++%ads.length]
  $('#ad').innerHTML=`<h3>${title}</h3><p>${copy}</p>`
}
$('#another-ad').onclick=offer
offer()

// Keep the 3D and audio paths out of the critical path for the cover.
const bench=$('#viewer')
let preview
const observer=new IntersectionObserver(([e])=>{
  if(!e.isIntersecting)return
  observer.disconnect()
  preview=import('./bench.js').then(({createBench})=>createBench()).catch(()=>{
    $('#boot').textContent='This preview requires WebGL 2. The gameplay videos are available above.'
  })
},{rootMargin:'360px'})
observer.observe(bench)
for(const btn of $$('[data-page]')) btn.onclick=async()=>{
  const controls=await preview
  controls?.select(+btn.dataset.page,0)
}
