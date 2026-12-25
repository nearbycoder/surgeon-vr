// The room fits the player: table height, arm length, walking and a menu that follows.
import test from 'node:test'
import assert from 'node:assert/strict'
import {compiled} from '../tools/bench.mjs'
import {Hands} from '../tools/hands.mjs'
import {Simulation} from '../dist/app/sim.js'
import {options,profile,preferences} from '../dist/app/career.js'

const module=compiled()
const near=(a,b,e=.012)=>assert.ok(Math.abs(a-b)<e,a+' is not '+b)
const play=(extra,settings,run)=>{
  const p=profile({settings,oriented:true}),s=new Simulation(module,options(p,{id:0,mode:0,seed:3}))
  try{return run(s,new Hands(s,extra),s.state)}finally{s.free()}
}
for(const fingers of [false,true])test('the rail lifts, lowers and slides the table with '+(fingers?'a pinch':'the grip'),()=>{
  play({fingers},{},(s,h,a)=>{
    const y=a[61]
    h.lift(.12);near(a[382],.12);near(a[61]-y,.12);assert.equal(a[391],0)
    h.lift(-.09,-.06);near(a[382],.03);near(a[383],-.06)
    h.lift(-.9);near(a[382],-.34,1e-4)
    // What the player set survives being saved and sent back, and a slider still wins.
    s.configure({height:a[382],offsetZ:a[383]});h.run(2);near(a[382],-.34,1e-4)
    s.configure({height:.1});h.run(2);near(a[382],.1,1e-4);near(a[383],-.06)
  })
})
test('every body gets the same table: seated, standing, short arms and long ones',()=>{
  for(const eye of [.98,1.25,1.62])for(const [ahead,least,most] of [[-.35,1.2,1.7],[-.62,1,1.01]])play({eye},{},(s,h,a)=>{
    near(eye-a[61],Math.max(eye-1.42,.44),.13)
    s.measure();h.run(2);assert.ok(a[385]>0)
    for(const i of [0,1])h.hand[i].at=[i?.18:-.18,eye-.22,ahead]
    h.run(Math.round(72*(ahead>-.5?9:2)))
    assert.equal(a[385],0,'finished measuring')
    assert.ok(a[384]>=least&&a[384]<=most,'reach '+a[384])
    assert.equal(a[384],Math.fround(preferences({reach:a[384]}).reach))
  })
})
test('the left stick walks all the way round the table, and never through it',()=>{
  play({},{},(s,h,a)=>{
    const inside=()=>Math.abs(a[387])<.5&&a[388]<-.36&&a[388]>-1.1
    h.capture=()=>assert.ok(!inside(),'inside the table at '+a[387]+', '+a[388])
    for(const [x,z] of [[1.45,.1],[1.45,-1.45],[0,-1.5],[-1.45,-1.45],[-1.45,.1],[0,0]])h.stroll(x,z)
    assert.equal(a[386],1,'back at the stool')
    // Leaning on the stick stops at the edge.
    h.stick=[0,-1];h.run(72*4);h.stick=null
    assert.ok(a[388]>-.36)
    assert.ok(s.x.input.every(Number.isFinite)&&a.every(Number.isFinite))
  })
})
test('movement can be turned off',()=>{
  play({},{movement:3},(s,h,a)=>{h.stick=[1,0];h.run(72*2);near(a[387],0)})
  assert.equal(profile({settings:{movement:3}}).settings.movement,0,'an old save learns to walk')
  assert.equal(profile({oriented:false,settings:{movement:3}}).settings.movement,3,'a choice made since is kept')
})
test('the menu opens in front of the player, wherever they have got to',()=>{
  play({},{},(s,h,a)=>{
    for(const [x,z] of [[1.45,.1],[1.45,-.95]]){
      h.stroll(x,z)
      s.pause(true);h.run(6)
      const d=[a[352]-a[387],a[354]-a[388]]
      assert.ok(Math.hypot(...d)<.62,'the board is within arm’s length')
      // Push a fingertip through the middle of it.
      const n=[Math.sin(a[390]),0,Math.cos(a[390])],mid=[a[352],a[353],a[354]]
      const at=k=>mid.map((v,i)=>v+n[i]*k)
      let hit=null
      h.capture=()=>{if(a[72])hit=[a[70],a[71]]}
      h.hand[1].point=true
      h.reach(1,at(.08),{finger:true,near:.01});h.reach(1,at(-.004),{finger:true,near:.004,stop:()=>hit})
      h.capture=null;h.hand[1].point=false
      assert.ok(hit,'a finger can push it')
      near(hit[0],.5,.05);near(hit[1],.5,.08)
      h.reach(1,at(.15),{near:.03,speed:2})
      s.pause(false);h.run(4)
      assert.equal(a[386],0)
    }
  })
})
test('the view goes dark before a patient is changed and clears afterwards',()=>{
  play({},{},(s,h,a)=>{
    assert.ok(a[389]>.5,'a new room starts dark')
    h.run(72);assert.equal(a[389],0)
    s.dark();h.run(20);assert.equal(a[389],1)
  })
})
test('a loaded table is visible within the first quarter second at every refresh rate',()=>{
  for(const rate of [60,72,90,120])play({rate},{},(s,h,a)=>{
    assert.ok(a[389]>.8,'the rig starts behind the veil')
    let last=a[389]
    h.capture=()=>{assert.ok(a[389]<=last);last=a[389]}
    h.run(Math.ceil(rate*.22)-h.frames)
    assert.equal(a[389],0,rate+' Hz')
  })
})
