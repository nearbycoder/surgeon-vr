import {cases,instruments,actions,incidents,parts,modes} from './catalog.js'
import {button,detail,task,stars,failures,obits,choicesHTML,escapeText,$} from './ui.js'
import {clock,money,rank,numberLabel,ahead} from './career.js'
import {toolIcon} from './tools.js'
import {icon} from './icons.js'
import {audio} from './audio.js'

export function checklist(g,done){
  const s=g.stage.sim,a=s.state,d=detail(s)
  if(d.sandbox)return lab(g,done)
  const steps=Array.from({length:a[17]},(_,i)=>{
    const w=a[116+i],act=w&255,item=(w>>16)&255,t=instruments[actions[act].tool]
    return `<li class="${i<a[16]?'finished':i===a[16]?'current':''}">${i<a[16]?icon('check'):toolIcon(t.id)}<span>${numberLabel(i+1)} · ${task(act,item)}</span><small>${t.name}</small></li>`
  }).join('')
  const title=s.options.lesson?'Orientation':d.chart.name
  const note=s.options.lesson?'Practice on Bert at your own pace. This rehearsal leaves your career and earnings untouched.':d.chart.note
  g.dialog.show('chart',title,`<p class="prose">${note}</p><ol class="steps">${steps}</ol><div class="sheet-actions">${button('back','Resume','play','hot')}</div>`,done,null,d.chart.patient+' / '+d.body.name)
}
export function lab(g,done){
  const s=g.stage.sim,a=s.state
  const stock=choicesHTML(parts.map(p=>[p.id,p.name]),a[58])
  const faults=choicesHTML(incidents.slice(1).map(x=>[x.id,x.name]),a[11]||1)
  const buttons=[['clean','Clean up','drop'],['open','Expose field','eye'],['seal','Fresh tissue','add'],['revive','Refill vitals','pulse']]
  g.dialog.show('lab','Stock & lab',`<div class="prose"><p>Pick a donor for the blue tray. Hold it with the forceps, then release it over a socket to swap parts. Unwanted cargo goes in the red tray.</p></div>
    <div class="stock-line"><select id="donor" aria-label="Donor part">${stock}</select>${button('stock','Stock donor','flask','hot')}</div>
    <div class="stock-line"><select id="fault" aria-label="Complication">${faults}</select>${button('fault','Trigger','bolt')}</div>
    <div class="menu-grid">${buttons.map(v=>button(...v)).join('')}</div>
    <div class="sheet-actions">${button('back','Return to surgery','play','hot')}</div>`,done,cmd=>{
      if(cmd==='stock'){s.sandbox(1,+$('#donor').value);g.input.tool(2,g.input.main)}
      else if(cmd==='fault')s.sandbox(5,+$('#fault').value)
      else s.sandbox({clean:2,seal:3,open:4,revive:6}[cmd])
      done()
    },'Sandbox / Unlimited supplies')
}
export function instrumentList(g,done){
  const s=g.stage.sim,a=s.state,hand=g.input.equip
  const list=instruments.map(t=>`<button data-cmd="choose" data-equip="${t.id}" aria-pressed="${a[52+hand]===t.id}">
      ${toolIcon(t.id)}<div><b>${t.name}</b><small>${t.guide}</small></div><em>${Math.round(t.kg*1000)}g</em>
    </button>`).join('')
  g.dialog.show('supplies','Instruments',`<div class="tool-guide">${list}</div>`,done,(cmd,b)=>{
    g.input.tool(+b.dataset.equip,hand)
    done()
  },(hand?'Right':'Left')+' hand / Select to equip')
}
export function paused(g) {
  const s=g.stage.sim,a=s.state,d=detail(s)
  g.dialog.show('pause','On hold',`<div class="prose"><p><strong>${s.options.lesson?'Orientation':d.chart.name} · ${clock(a[7])}</strong><br>${d.sandbox?d.held.guide:d.heading+'. '+d.hint}</p></div>
    <div class="sheet-actions">${button('back','Resume','play','hot')}</div>
    <div class="menu-grid">
      ${button('chart',d.sandbox?'Stock & lab':'Checklist','chart')}${button('settings','Settings','cog')}
      ${button('tray','Instruments','bag')}${button('help','Controls','info')}
      ${button('retry','Restart case','left')}${button('leave','Admissions','exit')}
    </div>`,()=>g.resume(),cmd=>{
      if(cmd==='retry')g.retry()
      else if(cmd==='leave')g.leave()
      else g.sheet(cmd,()=>paused(g))
    },(s.options.lesson?'Practice':d.mode.name)+' / '+d.chart.patient)
}
export function discharge(g) {
  const s=g.stage.sim,a=s.state,d=detail(s),v=s.settled
  if(s.options.lesson)return g.dialog.show('result','Orientation complete',`<p class="prose">Bert is up and walking. We have let him believe that was planned.</p>
    <div class="sheet-actions">${button('leave','Admissions','exit')}${button('next','Start career','arrow','hot')}</div>
    <div class="result-links">${button('retry','Repeat orientation','left','plain')}</div>`,null,cmd=>{
      if(cmd==='retry')g.retry()
      if(cmd==='next')g.next()
      if(cmd==='leave')g.leave()
    },'Practice / '+d.chart.patient)
  const title=v.win?'Discharged':failures[a[10]]
  const line=v.win?d.chart.discharge:obits[a[10]]
  const career=s.options.mode===0
  const stats=v.win?[
    ['Time',clock(a[7])],['Score',a[27]],['Recovery',a[30]+'%'],['Satisfaction',a[29]+'%']
  ]:[['Time',clock(a[7])],['Steps',a[16]+'/'+a[17]],['Mistakes',a[26]],['Blood',Math.round(a[0])+'%']]
  const chain=[1,3].includes(s.options.mode)
  const win=v.win&&s.options.mode!==10
  const main=chain?'Next emergency':career?'Next operation':'New patient'
  g.dialog.show('result',title,`<div class="result-heading"><strong>${d.chart.patient}</strong>${v.win?stars(a[28]):icon('skull',26)}</div>
    <p class="prose">${line}</p>
    ${g.bedside.closing?`<p class="unit-block">${escapeText(g.bedside.closing)}</p>`:''}
    <div class="result-stats">${stats.map(([key,num])=>`<div><b>${num}</b><small>${key}</small></div>`).join('')}</div>
    ${v.win&&career?`<div class="receipt"><span>${v.first?'First discharge':'Repeat discharge'}</span><b>+${money(v.cash)}</b><b>+${v.rep} REP</b></div>`:''}
    ${v.referrals?.active?`<p class="unit-block">${v.referrals.completed.length?
       `${v.referrals.completed.length} referrals paid · Includes ${money(v.referrals.cash)} and ${v.referrals.rep} REP`:`${v.referrals.active} referrals in progress`}</p>`:''}
    ${v.win&&a[435]?`<p class="unit-block">${a[435]} bonus points${v.tips?` · Pay includes ${money(v.tips)} in tips`:''}${a[418]>1?` · ${a[418]} clean steps in a row`:''}${a[417]?` · Brought back ${a[417]===1?'once':a[417]+' times'}`:''}</p>`:''}
    ${v.win&&career&&ahead(g.save.data)[0]?`<p class="unit-block next-goal"><span>Next</span> ${ahead(g.save.data)[0].join(' · ')}</p>`:''}
    ${v.promotion?`<div class="promotion">Promoted to ${rank(g.save.data)}</div>`:''}
    <div class="sheet-actions">${button('leave','Admissions','exit')}${win?button('next',main,'arrow','hot'):button('retry','Try again','left','hot')}</div>
    <div class="result-links">${win?button('retry','Replay case','left','plain'):''}${career?button('shop','My hospital','hospital','plain'):''}</div>`,
    null,cmd=>{
      if(cmd==='retry')g.retry()
      if(cmd==='next')g.next()
      if(cmd==='leave'||cmd==='shop')g.leave(cmd==='shop')
    },d.mode.name+' / '+(chain?'Shift '+numberLabel(s.options.shift+1):d.chart.name)+(v.record?' / New best':''))
}
