import test from 'node:test'
import assert from 'node:assert/strict'
import {script,Patient,bodies} from '../dist/app/voices.js'
import {script as nurseScript} from '../dist/app/coach.js'
import {patients} from '../dist/audio/patients.js'
import {nurse} from '../dist/audio/nurse.js'
import {Feel} from '../dist/app/feel.js'
import {ahead,profile,cleared} from '../dist/app/career.js'
import {parts,cases} from '../dist/app/catalog.js'

const blank=()=>{const a=new Float32Array(464);a.fill(0);a[2]=100;for(const i of [56,57,426,427,357])a[i]=99;a[52]=a[53]=15;return a}

test('everything anybody says has been recorded, and nothing else has',()=>{
  assert.deepEqual(Object.keys(patients).sort(),Object.keys(script()).sort())
  assert.deepEqual(Object.keys(nurse).sort(),Object.keys(nurseScript()).sort())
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
