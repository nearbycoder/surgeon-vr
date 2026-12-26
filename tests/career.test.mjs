import test from 'node:test'
import assert from 'node:assert/strict'
import {cases,wards,instruments,parts,species,actions,modes,rooms,shop} from '../web/app/catalog.js'
import {campaign} from '../content/cases.mjs'
import {catalog,checkCase} from '../tools/content.mjs'
import {Save,cleared,daily,preferences,profile,purchase,rank,roomOpen,settle,unlocked,choices,options,nextCase,pick} from '../web/app/career.js'

const fake=(p,id,mode=0,score=990)=>{
  const state=new Float32Array(464)
  state[7]=22;state[10]=1;state[27]=score;state[28]=3;state[31]=510;state[32]=27
  return {state,options:options(p,{mode,id},'2026-01-02')}
}

test('compiled content agrees with both source tables and every action is exercised',()=>{
  const data=catalog()
  assert.deepEqual(data.cases,cases)
  assert.ok(cases.length>=36&&wards.length>=8&&species.length>=6&&instruments.length>=15)
  const used=new Set(cases.flatMap(c=>c.plan.map(s=>s.action)))
  for(const a of actions)assert.ok(used.has(a.id),a.key)
  for(const c of cases){
    assert.ok(rooms[c.room]&&species[c.species]&&wards[c.ward])
    for(const {action,slot,part} of c.plan)assert.ok(actions[action]&&instruments[actions[action].tool]&&parts[part]&&slot<9)
  }
})
test('the chart compiler rejects impossible treatments at authoring time',()=>{
  const c=campaign[0][0]
  const fail=(over,what)=>assert.throws(()=>checkCase({...c,...over},0,0),what)
  fail({steps:'trace lift4 sew'},/no access/)
  fail({steps:'set1 sew'},/no fracture/)
  fail({steps:'lift4 lift4 sew'},/empty slot/)
  fail({steps:'graft2:nova sew'},/occupied/)
  fail({steps:'scan2 sew close'},/after closure/)
  fail({steps:'lift4'},/length and closure/)
  fail({steps:'lift9 sew'},/malformed/)
  fail({steps:'graft4 sew'},/donor/)
  fail({swap:{3:'spleenphone'}},/Unknown key/)
  fail({swap:{10:'duck'}},/invalid slot/)
  fail({steps:'scan4 '.repeat(24)+'sew'},/length and closure/)
})
test('a fresh hospital reaches director, with exactly one settlement per surgery',()=>{
  const p=profile()
  assert.equal(rank(p),'Unpaid intern')
  assert.deepEqual(cases.filter(c=>unlocked(p,c)),[cases[0]])
  assert.equal(options(p,{mode:0,id:39}).id,0)
  for(let n=0;n<cases.length;n++){
    const i=nextCase(p)
    assert.equal(i,n)
    assert.ok(unlocked(p,cases[i]))
    const s=fake(p,i),before=p.cash
    const receipt=settle(p,s)
    assert.equal(receipt.first,true)
    assert.equal(settle(p,s),receipt)
    assert.equal(p.cash,before+510)
    assert.equal(cleared(p),n+1)
    if(n===2)assert.ok(unlocked(p,cases[5]))
  }
  assert.equal(rank(p),'Hospital director')
  assert.equal(p.wins,cases.length)
  const repeat=settle(p,fake(p,0,0,780))
  assert.ok(!repeat.first&&!repeat.record&&repeat.cash<510)
  assert.equal(p.records[cases[0].id].best,990)
  for(const r of rooms)assert.ok(roomOpen(p,r.id))
  assert.deepEqual(profile(JSON.parse(JSON.stringify(p))),p)
})
test('shop enforces prerequisites, stock limits and research dependencies',()=>{
  const p=profile({cash:1e6})
  assert.ok(!purchase(p,5))
  for(let n=0;n<18;n++)settle(p,fake(p,n))
  assert.ok(!purchase(p,9))
  for(const item of shop){
    for(let n=1;n<=item.max;n++){
      const before=p.cash
      assert.ok(purchase(p,item.id),item.name)
      assert.equal(p.cash,before-n*item.price)
    }
    assert.equal(purchase(p,item.id),false)
  }
  assert.equal(p.uniform,3)
  assert.equal(profile(p).uniform,3)
  assert.equal(profile({uniform:3}).uniform,0)
})
test('daily challenges have stable seeds and keep practice earnings separate',()=>{
  const p=profile()
  p.settings.difficulty=2
  const day='2026-01-02'
  const a=options(p,{id:1,mode:10,seed:12},day)
  const b=options(p,{id:4,mode:10,seed:5},day)
  assert.deepEqual(a,b)
  assert.equal(a.settings.difficulty,1)
  assert.notEqual(daily('2026-01-03').seed,a.seed)
  for(const m of modes.slice(1)){
    assert.ok(choices(m.id).length)
    for(const r of [0,.49,.99])assert.ok(choices(m.id).includes(cases[pick(m.id,p,-1,()=>r)]))
    settle(p,fake(p,1,m.id))
  }
  assert.equal(p.cash,0)
  assert.equal(cleared(p),0)
  assert.equal(p.lastDaily.best,990)
  const yesterday=fake(p,3,10,1234)
  yesterday.options=options(p,{mode:10},'2026-01-01')
  assert.equal(settle(p,yesterday).record,false)
  assert.deepEqual(p.lastDaily,{day,best:990,time:22})
  const fail=fake(p,0);fail.state[10]=3
  assert.ok(!settle(p,fail).win)
  assert.ok(!unlocked(p,cases[1]))
})
test('a repeated discharge only reports the tip actually paid, once',()=>{
  const p=profile()
  p.settings.difficulty=0
  for(const factor of [.85,.85*.36]){
    const s=fake(p,0),before=p.cash
    s.state[404]=45
    const receipt=settle(p,s)
    assert.equal(receipt.tips,Math.round(510*factor)-Math.round(465*factor))
    assert.equal(settle(p,s),receipt)
    assert.equal(p.cash-before,Math.round(510*factor))
  }
  const restored=profile(JSON.parse(JSON.stringify(p)))
  assert.equal(restored.records[cases[0].id].count,2)
  assert.equal(restored.cash,p.cash)
})
test('save recovery, round trips and malformed input',()=>{
  const store=new Map(),storage={getItem:key=>store.get(key),setItem:(key,v)=>store.set(key,v)}
  const s=new Save(storage)
  settle(s.data,fake(s.data,0))
  s.write()
  const restored=new Save(storage)
  assert.deepEqual(restored.data,s.data)
  restored.data=profile();restored.import(s.export())
  assert.deepEqual(restored.data,s.data)
  assert.throws(()=>restored.import('not json'))
  assert.throws(()=>restored.import('{"version":6}'))
  assert.throws(()=>restored.import(' '.repeat(256001)))
  assert.throws(()=>profile('bad'))
  assert.deepEqual(preferences({gore:300,zoom:-5,difficulty:13}),preferences({gore:2,zoom:.7,difficulty:2}))
  assert.equal(profile({cash:-100}).cash,0)
  assert.ok(!new Save({getItem(){throw Error()}}).ok)
  const broken=new Save({getItem:()=>'{',setItem(){throw Error()}})
  assert.equal(broken.write(),false)
  assert.equal(broken.data.runs,0)
})
