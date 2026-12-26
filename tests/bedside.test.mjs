import test from 'node:test'
import assert from 'node:assert/strict'
import {script,Patient,bodies} from '../dist/app/voices.js'
import {script as nurseScript} from '../dist/app/coach.js'
import {patients} from '../dist/audio/patients.js'
import {nurse} from '../dist/audio/nurse.js'
import {partner,touch} from '../dist/audio/theatre.js'
import {WardAudio} from '../dist/app/audio.js'
import {Bedside} from '../dist/app/bedside.js'
import {Feel} from '../dist/app/feel.js'
import {ahead,profile,cleared} from '../dist/app/career.js'
import {parts,cases} from '../dist/app/catalog.js'

const blank=()=>{const a=new Float32Array(464);a.fill(0);a[2]=100;for(const i of [56,57,426,427,357])a[i]=99;a[52]=a[53]=15;return a}

test('everything anybody says has been recorded, and nothing else has',()=>{
  assert.deepEqual(Object.keys(patients).sort(),Object.keys(script()).sort())
  assert.deepEqual(Object.keys(nurse).sort(),Object.keys(nurseScript()).sort())
})
test('the new mix defaults preserve old saves and clamp imported levels',()=>{
  const old=profile({settings:{volume:.2,music:.4,voice:false,mute:true}}).settings
  assert.deepEqual([old.volume,old.music,old.voice,old.mute,old.dialogue,old.effects],[.2,.4,false,true,1,1])
  const p=profile({settings:{dialogue:-1,effects:2}}).settings
  assert.deepEqual([p.dialogue,p.effects],[0,1])
})
test('a bare hand, a tray and a switch sound different and emergency beeps keep priority',()=>{
  const w=new WardAudio(),state=blank(),s={state,settings:{gore:0}},played=[],pulse=[]
  w.play=(id,gain,pos,detail)=>played.push([id,detail])
  const cue=(id,hand=99)=>{
    state[46]=1;state[240]=id;state[244]=hand;state[245]=.6;state[246]=20;state[247]=1
    return w.events(s,(i,v,d)=>pulse.push([i,d]))
  }
  assert.equal(cue(36,0),'')
  assert.equal(cue(37,1),'pass')
  assert.equal(cue(38,1),'spare')
  state[53]=6
  assert.equal(cue(38,1),'','a swap finishes with a tool')
  cue(22);cue(28);cue(21);state[11]=1;cue(21);cue(23)
  assert.deepEqual(played,[[22,'glove'],[22,'glove'],[29,null],[29,null],[22,'tray'],[28,'button'],
    [21,'monitor'],[21,null],[23,null],[34,undefined]])
  assert.deepEqual(pulse,[[0,20],[1,20],[1,20],[1,20]])
  assert.deepEqual([...new Set(played.map(x=>x[1]).filter(Boolean))].sort(),Object.keys(touch).sort())
})
test('silent cues follow the live chart, including a drop while the handoff caption is up',()=>{
  const b=new Bedside(),a=blank(),s={state:a,settings:{mute:true,patients:false},options:{},talk(){}}
  const seen=new Set()
  const say=(t,event='',urgent=false)=>{
    b.converse(s,t,event,urgent)
    if(!b.line)return ''
    const key=b.line.key
    seen.add(key)
    assert.ok(b.caption(t).includes(partner[key][2]))
    return key
  }
  b.begin(s);a[53]=0
  assert.equal(say(0,'pass'),'pass')
  a[53]=15;a[340]=1
  assert.equal(say(.2,'spare'),'')
  assert.equal(say(1),'spare')
  a[52]=0;a[436]=1
  assert.equal(say(1.1,'pass'),'','a replacement needs no second handoff or rack reminder')
  a[52]=15;a[436]=0
  say(4,'spare');assert.equal(say(5),'')
  a[11]=1;say(6,'',true);a[11]=0
  assert.equal(say(8),'','a timeout is not a rescue')
  a[11]=1;say(10,'',true);a[11]=0;a[33]++
  assert.equal(say(11),'reset')
  assert.equal(say(12,'',true),'','an alarm interrupts the joke')
  a[10]=1
  assert.equal(say(14),'clear')
  assert.equal(say(19),'')
  assert.match(b.closing,/receipt/)
  a[10]=0;a[18]=2;a[20]=17;b.begin(s)
  assert.equal(say(20),'pan');a[18]=6;a[16]=1
  assert.equal(say(20.1),'')
  a[10]=1;assert.equal(say(27),'duck')
  assert.deepEqual([...seen].sort(),Object.keys(partner).sort())
  b.begin(s);a[10]=2;assert.equal(say(34),'');assert.equal(b.closing,'')
  b.begin(s);s.settings.voice=false;a[10]=1;assert.equal(say(45),'')
})
test('the original patients get the next close when the joke would repeat',()=>{
  const b=new Bedside(),a=blank(),s={state:a,settings:{},options:{mode:0},talk(){}}
  const win=()=>{
    a[10]=0;b.begin(s);b.converse(s,0,'',false)
    a[10]=1;b.converse(s,1,'',false)
    return b.closing
  }
  assert.match(win(),/receipt/)
  assert.match(win(),/Do I get to keep the bits/)
  assert.match(win(),/receipt/)
  a[26]=1
  assert.match(win(),/Do I get to keep the bits/)
})
test('patients answer what is done to them, and wait their turn',()=>{
  for(let i=0;i<bodies.length;i++){
    const p=new Patient(),a=blank(),s={state:a,options:{mode:0}}
    p.begin(i,parts);let t=0
    assert.equal(p.listen(s,t),undefined)
    a[26]=1;assert.equal(p.listen(s,t+=5).key,bodies[i]+'.hurt.0')
    a[26]=2;assert.equal(p.listen(s,t+=1),undefined,'not twice in a second')
    a[56]=4;assert.match(p.listen(s,t+=20).key,/\.(lift|heart)\./)
    a[400]=2;const up=p.listen(s,t+=.5);assert.equal(up.key,bodies[i]+'.awake.0');assert.ok(up.urgent)
    a[400]=0;assert.equal(p.listen(s,t+=8).key,bodies[i]+'.back.0')
    a[10]=1;assert.equal(p.listen(s,t+=8).key,bodies[i]+'.won.0')
  }
})
test('no two instruments feel the same in the hand',()=>{
  const seen=new Map()
  for(const tool of [0,4,5,6,9,10,11,12,13]){
    const f=new Feel(),a=blank(),out=[];a[53]=tool;a[238]=1;a[411]=1;a[413]=.7
    for(let ms=0;ms<1500;ms+=11)f.step({state:a,commands:[0]},ms,(i,v,d)=>{assert.equal(i,1);assert.ok(v>0&&v<=1&&d>0);out.push([ms,v])},()=>[0,0,0])
    assert.ok(out.length>8,'tool '+tool+' can be felt')
    const gap=1500/out.length,strength=out.reduce((n,[,v])=>n+v,0)/out.length
    for(const [other,[g,v]] of seen)assert.ok(Math.abs(g-gap)/gap>.12||Math.abs(v-strength)>.05,tool+' feels like '+other)
    seen.set(tool,[gap,strength])
    const still=[];a[411]=0;a[238]=0;a[413]=0;f.reset()
    for(let ms=2000;ms<2500;ms+=11)f.step({state:a,commands:[0]},ms,()=>still.push(1),()=>[0,0,0])
    assert.equal(still.length,0,'tool '+tool+' rests when it is put to rest')
  }
})
test('there is always a reason to take one more patient',()=>{
  const p=profile()
  for(const c of cases){
    const goals=ahead(p)
    assert.ok(goals.length>0,'after '+cleared(p)+' patients')
    for(const g of goals)assert.ok(g.length===2&&g.every(t=>typeof t==='string'&&t&&!/undefined|NaN|-\d/.test(t)),String(g))
    p.records[c.id]={stars:3,best:1,time:1,count:1};p.cash+=300;p.rep+=20
  }
})
