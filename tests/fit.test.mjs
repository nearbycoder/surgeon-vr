// The room fits the player: table height, arm length, walking and a menu that follows.
import test from 'node:test'
import assert from 'node:assert/strict'
import {compiled} from '../tools/bench.mjs'
import {Hands} from '../tools/hands.mjs'
import {TRACKED_AIM,TRACKED_GRIP} from '../vendor/blood-xr/host/abi.js'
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
test('a pause stops walking and turning until both sticks have been released',()=>{
  for(const turn of [0,1])play({},{turn},(s,h,a)=>{
    h.run(24)
    const still=()=>{near(a[387],0);near(a[388],0);near(a[434],0)}
    s.pause();h.stick=[1,0];h.turnStick=[1,0];h.run(50);still()
    s.pause(false);h.run(18);still()
    h.stick=h.turnStick=null;h.run(8);still()
    h.stick=[1,0];h.turnStick=[1,0];h.run(24)
    assert.ok(Math.hypot(a[387],a[388])>.15&&Math.abs(a[434])>.12)
  })
})
test('swinging hands with intermittent tracking never walks the player away from the stool',()=>{
  for(const movement of [0,1,2,3])play({fingers:true},{movement},(s,h,a)=>{
    for(let n=0;n<180;n++){
      h.hand[0].connected=n%64<49
      for(const i of [0,1]){
        const side=i?1:-1
        h.hand[i].at=[side*.39,1.07+side*.12*Math.sin(n*.21),-.1+side*.19*Math.cos(n*.21)]
      }
      h.frame()
      near(a[387],0);near(a[388],0)
    }
  })
})
for(const gap of ['disconnect','loss of both poses'])test('a '+gap+' stops an old walk or turn until the stick comes back to centre',()=>{
  for(const side of [0,1])play({},{turn:2},(s,h,a)=>{
    const stick=side?'turnStick':'stick',axis=side?434:387
    h.run(30);h[stick]=[1,0];h.run(24)
    assert.ok(Math.abs(a[axis])>.15)
    if(gap==='disconnect')h.hand[side].connected=false
    else h.hand[side].tracked=0
    h.run(2)
    const stopped=a[axis]
    h.run(42);assert.equal(a[axis],stopped)
    h.hand[side].connected=true;h.hand[side].tracked=TRACKED_AIM
    h.run(42);assert.equal(a[axis],stopped)
    h[stick]=null;h.run(6);h[stick]=[-1,0];h.run(24)
    assert.ok(Math.abs(a[axis]-stopped)>.15)
    h.hand[side].tracked=TRACKED_GRIP
    const moving=a[axis]
    h.run(24);assert.ok(Math.abs(a[axis]-moving)>.15)
  })
})
test('a transient pointer works alone and cannot rearm an unseen controller',()=>{
  for(const left of [false,true])for(const connected of [false,true])play({},{left,pointing:true,turn:2},(s,h,a)=>{
    const side=h.main,hand=h.hand[side],stick=left?'stick':'turnStick'
    const guide=()=>h.world(a[64],.26,a[66]+.21),q=[-Math.sin(Math.PI/8),0,0,Math.cos(Math.PI/8)]
    h.run(30)
    hand.connected=connected;hand.tracked=0;hand.trigger=1;hand.primary=true;h[stick]=[1,0];h.run(12)
    h.pointer={side,at:guide(),q};h.run(5)
    assert.equal(a[56+side],4)
    h.pointer.at=guide();h.run(16);h.pointer=null;h.frame()
    assert.equal(a[16],1)
    // The stick, drop button and trigger are all still held when the controller returns.
    hand.at=guide();hand.q=q;hand.connected=true;hand.tracked=TRACKED_AIM;h.run(42)
    assert.equal(a[52+side],6)
    assert.equal(a[23],0)
    near(a[387],0);near(a[434],0)
    h[stick]=null;hand.primary=false;hand.trigger=0;h.run(6)
    hand.trigger=1;h.run(12)
    assert.ok(a[23]>.1)
  })
})
for(const fingers of [false,true])test('pause and tracking gaps release the rail without moving it, '+(fingers?'fingers':'controllers'),()=>{
  for(const paused of [false,true])play({fingers,eye:1.14},{},(s,h,a)=>{
    h.run(36);h.away(0)
    h.reach(1,h.world(0,.075,.39),{near:.015});h.reach(1,h.world(0,-.015,.35),{near:.008})
    h.hold(1,true);h.run(6);assert.equal(a[391],1)
    if(paused)s.pause();else h.hand[1].connected=false
    h.run(8)
    h.hand[1].at[1]+=.24;h.hand[1].at[2]-=.16
    h.hand[1].connected=true;s.pause(false);h.run(10)
    assert.equal(a[391],0);near(a[382],0);near(a[383],0)
    h.hold(1,false);h.lift(.09);near(a[382],.09)
  })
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
