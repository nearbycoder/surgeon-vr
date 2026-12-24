// Plays the headset version with poses alone: no pointers, commands or menus.
import test from 'node:test'
import assert from 'node:assert/strict'
import {compiled} from '../tools/bench.mjs'
import {Hands} from '../tools/hands.mjs'
import {pilot} from '../tools/pilot.mjs'
import {Simulation} from '../dist/app/sim.js'
import {cases,incidents} from '../dist/app/catalog.js'
import {settle,profile,options,lesson} from '../dist/app/career.js'

const module=compiled(),BARE=15
const devices=[['controllers',false],['tracked fingers',true]]
const veteran=(settings={})=>{
  const p=profile({settings,oriented:true})
  for(const c of cases)p.records[c.id]={stars:3,best:1,time:1,count:1}
  return p
}
const play=(o,extra,run)=>{
  const s=new Simulation(module,o)
  // The page always draws a frame or two before the headset takes over.
  s.flat(0,0);s.flat(0,0)
  try{return run(s,new Hands(s,extra))}finally{s.free()}
}

for(const [name,fingers] of devices)for(const left of [false,true]){
  test('orientation teaches every lesson in order with '+name+(left?', left-handed':''),()=>{
    const p=profile({settings:{left}})
    assert.equal(p.oriented,false)
    play(lesson(p),{fingers},(s,h)=>{
      assert.deepEqual([s.get('leftTool'),s.get('rightTool')],[BARE,BARE],'starts with empty hands')
      const toggled=()=>{assert.equal(s.state[59],0)}
      let presses=0
      const capture=h.capture;h.capture=(s,x)=>{capture?.(s,x);if(s.state[59]===1){presses++;s.pause(presses%2===1)}}
      const order=h.orientation({pause:toggled})
      assert.deepEqual(order,Array.from({length:18},(_,i)=>i+1))
      assert.equal(presses,2,'the menu opens and closes once')
      assert.equal(s.get('result'),1)
      assert.deepEqual([settle(p,s).win,p.oriented,p.cash,p.wins,Object.keys(p.records).length],[true,true,0,0,0],'qualifies without paying')
    })
  })
}
test('bare hands can leave the table, turn round and come back without a thumbstick',()=>{
  const p=profile({settings:{turn:0}})
  play(options(p,{id:0,seed:4}),{fingers:true},(s,h)=>{
    h.run(30)
    const a=()=>s.state,from=[a()[387],a()[388]]
    h.leap(1.45,.3)
    assert.ok(Math.hypot(a()[387]-1.45,a()[388]-.3)<.3,'lands where the finger pointed, not at '+[a()[387],a()[388]])
    // A thumb leaned to one side turns the room, once.
    const turned=()=>a()[425]!==undefined&&a()[434]
    const yaw=turned();h.lean(1);assert.ok(Math.abs(turned()-yaw)>.4,'a leaning thumb turns')
    h.lean(-1);assert.ok(Math.abs(turned()-yaw)<.05,'and turns back')
    h.leap(...from)
    assert.ok(Math.hypot(a()[387]-from[0],a()[388]-from[1])<.3,'and gets back')
    // A hand at work over the patient never moves anybody, whatever shape it makes.
    const still=[a()[387],a()[388]]
    h.reach(1,h.world(.05,.12,0));h.shape(1,{index:0,rest:1,thumb:1,q:h.upright(1,0,-.5)},.2);h.run(40)
    h.shape(1,{index:1,rest:1,thumb:0,q:h.upright(1,0,-.5)},.12);h.run(20);h.hand[1].sign=null;h.run(10)
    assert.ok(Math.hypot(a()[387]-still[0],a()[388]-still[1])<.02)
  })
})
test('orientation waits. Doing nothing never finishes a lesson, harms Bert or ends the case',()=>{
  play(lesson(profile()),{},(s,h)=>{
    h.reach(0,h.world(-.3,-.1,.3));h.reach(1,h.world(.3,-.1,.3))
    h.run(72*45)
    assert.equal(s.state[348],1)
    assert.equal(s.get('result'),0)
    assert.ok(s.get('blood')>60&&s.get('oxygen')>60&&s.get('sleep')>60)
  })
})
test('on a flat screen orientation skips whatever needs arms, and can still be finished',()=>{
  const p=profile(),s=new Simulation(module,lesson(p))
  try{
    const seen=Array(20).fill(0),game=pilot(s,60,()=>seen[s.state[348]]++)
    while(!s.get('result'))game.task()
    assert.equal(s.get('result'),1)
    for(const id of [1,2,3,4,16])assert.ok(seen[id]<=1,'passes straight over lesson '+id)
    for(const id of [6,18])assert.ok(seen[id]>10,'teaches lesson '+id)
    settle(p,s)
    assert.equal(p.oriented,false,'the headset lessons are still to come')
  }finally{s.free()}
})
for(const [name,fingers] of devices)test('every emergency has an answer you can do with '+name,()=>{
  for(const {id,name} of incidents.slice(1))play({mode:2,id:0,seed:5},{fingers},(s,h)=>{
    h.take=(i=h.main)=>{
      // Sandbox has no scrub nurse. The suction hangs in the left rack.
      h.reach(i,h.world(-.687,.061,.179),{near:.01,speed:2});h.hold(i,true);h.hold(i,false)
      assert.equal(s.state[52+i],6)
    }
    s.sandbox(5,id);h.run(3)
    assert.equal(s.get('incident'),id)
    h.fix()
    assert.equal(s.get('incident'),0,name)
  })
})
test('throwing, floor pickup, bracing and pointing from afar',()=>{
  play(options(veteran(),{id:1,mode:0,seed:4}),{},(s,h)=>{
    h.take()
    const held=s.get('rightTool');assert.notEqual(held,BARE)
    const hand=h.hand[1]
    hand.grab=1;h.run(3)
    for(let i=0;i<9;i++){hand.at=[hand.at[0]-.004,hand.at[1]+.02,hand.at[2]-.03];h.run()}
    hand.grab=0;h.run(2)
    assert.equal(s.get('rightTool'),BARE)
    assert.equal(s.state[340],1,'the thrown tool stays in the room')
    h.run(150)
    assert.ok(s.state.every(Number.isFinite))
    // Switching to pointing puts a tool back in the hand. Switching back empties it.
    s.configure({pointing:true});h.run(3)
    assert.equal(s.get('rightTool'),s.get('action'))
    assert.equal(s.state[363],0)
    s.configure({pointing:false});h.run(3)
    assert.equal(s.get('rightTool'),BARE)
    // Leaving the headset does the same for the mouse.
    s.flat(h.t+1,1/60)
    assert.notEqual(s.get('rightTool'),BARE)
  })
})
for(const [name,fingers] of devices)test('a crashing patient can be beaten back to life with '+name,()=>{
  for(const [drain,kind] of [['blood',1],['sleep',2]])play(options(veteran(),{id:22,mode:0,seed:8}),{fingers},(s,h)=>{
    // Do nothing until something gives.
    h.away(0);h.away(1)
    for(let i=0;i<72*400&&!s.state[400]&&!s.get('result');i++)h.run()
    assert.ok(s.state[400]>0,'neglect stops the patient before it ends the case')
    assert.equal(s.get('result'),0)
    const need=s.state[402];assert.ok(need>=3)
    h.pound()
    assert.equal(s.state[400],0,'fists bring them back')
    assert.equal(s.get('result'),0)
    assert.ok(Math.min(s.get('blood'),s.get('oxygen'),s.get('sleep'))>=20)
    assert.ok(drain&&kind)
  })
})
test('waving over the patient is not a rescue, and time does run out',()=>{
  play(options(veteran(),{id:22,mode:0,seed:8}),{},(s,h)=>{
    h.away(0);h.away(1)
    while(!s.state[400])h.run()
    const need=s.state[402]
    for(let k=0;k<4;k++){h.reach(1,h.world(.15,.22,.02),{speed:.4});h.reach(1,h.world(-.15,.22,.02),{speed:.4})}
    assert.equal(s.state[402],need)
    h.run(72*18)
    assert.ok(s.get('result')>1)
  })
})
for(const [name,fingers] of devices)test('a burst artery closes under a finger with '+name+', and costs blood without one',()=>{
  const lost=[]
  for(const help of [true,false]){
    let seen=0,after=0
    for(let seed=1;seed<12&&!seen;seed++)play(options(veteran(),{id:18,mode:0,seed}),{fingers},(s,h)=>{
      const plug=h.plug.bind(h);h.plug=()=>false
      while(!s.get('result')&&!s.state[405])h.step()
      if(s.get('result'))return
      seen=1;h.fix()
      const before=s.get('blood')
      if(help){plug();assert.equal(s.state[405],0)}
      else h.run(72*6)
      h.run(72*2)
      after=before-s.get('blood')
    })
    assert.ok(seen,'some patient bursts something')
    lost.push(after)
  }
  assert.ok(lost[1]>lost[0]+3,'ignoring it costs '+lost)
})
