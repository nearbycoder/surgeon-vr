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
      assert.deepEqual(order,Array.from({length:18},(_,i)=>i+1).filter(n=>!fingers||n!==16))
      assert.equal(presses,2,'the menu opens and closes once')
      assert.equal(s.get('result'),1)
      assert.deepEqual([settle(p,s).win,p.oriented,p.cash,p.wins,Object.keys(p.records).length],[true,true,0,0,0],'qualifies without paying')
    })
  })
}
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
