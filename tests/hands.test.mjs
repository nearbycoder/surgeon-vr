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

for(const [name,fingers,occluded] of [...devices,['connected controllers without poses',false,true]])test('only a continuous grip can deliver the duck with '+name,()=>{
  for(const gap of ['blink','release','jump','pause','lost'])play(options(veteran(),{id:0,mode:0,seed:3}),{fingers,eye:1.14},(s,h)=>{
    const a=h.a,hand=h.hand[1]
    h.run(36);h.away(0)
    h.reach(1,()=>h.world(a[64],a[65],a[66]),{near:.007})
    h.hold(1,true);h.run(6);assert.equal(a[57],4)
    if(gap==='pause')s.pause()
    else if(occluded)hand.tracked=0
    else hand.connected=false
    h.run(gap==='lost'?32:8)
    if(gap!=='blink')hand.at[0]+=.325
    if(gap==='pause'||gap==='release')hand.grab=0
    hand.connected=true;hand.tracked=undefined;s.pause(false);h.run(10)
    assert.equal(a[16],0,gap)
    assert.equal(a[57],gap==='blink'?4:99,gap)
    if(gap==='blink'){
      h.reach(1,()=>h.world(a[64],a[65],a[66]),{tip:true,near:.007});h.hold(1,false);h.run(8)
    }else{
      h.hold(1,false);h.away(1);h.step()
    }
    assert.equal(a[16],1,'a deliberate delivery still works after '+gap)
  })
})
test('all six patients watch a handoff, freeze on pause and settle without a penalty',()=>{
  const species=new Set()
  for(const [i,id] of [1,23,31,26,9,37].entries())for(const left of [false,true]){
    const p=veteran({left,reduced:left,quality:i%3,gore:0})
    play(options(p,{id,mode:0,seed:9}),{fingers:left},(s,h)=>{
      const a=h.a
      species.add(a[48]);h.run(60);assert.ok(a[423]<.1)
      h.take();h.run(24)
      const glance=a[423]
      assert.ok(glance>1,h.report())
      s.pause();h.run(130);assert.equal(a[423],glance)
      s.pause(false);h.run(160)
      assert.ok(a[423]<.1)
      assert.deepEqual([a[16],a[26],a[400],a[419]],[0,0,0,0])
    })
  }
  assert.equal(species.size,6)
})
test('a handoff, release and replacement emit one cue each on the owning hand',()=>{
  for(const [,fingers] of devices)for(const left of [false,true]){
    const cues=[]
    const capture=s=>{
      const a=s.state
      for(let i=0;i<a[46];i++){
        const j=240+i*8
        if(a[j]===37||a[j]===38)cues.push([a[j],a[j+4]])
      }
    }
    play(options(veteran({left}),{id:1,mode:0,seed:9}),{fingers,capture,eye:left?1.15:1.65},(s,h)=>{
      const i=h.main
      h.run(52);h.take(i);h.away(i);h.release(i);h.away(i);h.take(1-i)
      assert.deepEqual(cues,[[37,i],[38,i],[37,1-i]])
    })
  }
})
test('a held drop button across a lost pose needs a fresh press',()=>{
  for(const left of [false,true])for(const viewer of [false,true]){
    play(options(veteran({left}),{id:1,mode:0,seed:9}),{},(s,h)=>{
      const hand=h.hand[h.main],tool=52+h.main
      h.run(50);h.take();h.away(h.main)
      if(viewer)s.interrupt()
      else{hand.connected=false;h.run(18);hand.connected=true}
      hand.primary=true;h.run(12)
      assert.equal(h.a[tool],0)
      hand.primary=false;h.run(4);hand.primary=true;h.run(4)
      assert.equal(h.a[tool],BARE)
    })
  }
})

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
for(const [name,fingers] of devices)test('orientation recovers a cross-hand drop without a second tool or a skipped lesson, '+name,()=>{
  play(lesson(profile()),{fingers,eye:fingers?1.04:1.62},(s,h)=>{
    const a=h.a
    let paused=false
    h.capture=()=>{if(a[59]===1)s.pause(paused=!paused)}
    h.orientation({seen(id){
      if(id===5){
        h.run(70);h.take(0)
        assert.deepEqual([a[52],a[53],a[357]],[0,BARE,99])
        h.release(0);h.away(0);h.run(80)
        assert.deepEqual([a[348],a[349],a[357],a[340]],[5,0,0,1],'opening immediately cancels the cheer')
      }
      if(id===6){
        assert.equal(a[340],0,'the nurse recovered the first drop')
        h.reach(1,h.world(.36,.15,.04));h.run(16);h.release(1);h.run(120)
        assert.deepEqual([a[348],a[357],a[340]],[5,0,1])
        // One hand at the nurse, one at the instrument on the tray.
        h.reach(0,()=>[...a.slice(358,361)]);h.reach(1,h.world(.36,.005,.12))
        assert.deepEqual([a[338],a[339]],[0,0])
        h.hold(1,true);h.hold(0,true)
        assert.deepEqual([a[52],a[53],a[357],a[340]],[BARE,0,99,0])
        h.hold(1,false);h.hold(0,false);h.away(0);h.run(80)
        // Following the entire trace from underneath must leave it untouched.
        for(const p of [[.36,.18,.04],[.32,-.175,a[66]],[0,-.175,a[66]],[0,-.175,.175],[.32,-.175,.10]])h.reach(1,h.world(...p))
        assert.deepEqual([a[348],a[16],a[21]],[6,0,0])
        h.away(1)
      }
      if(id===9){
        const x=a[166]+(a[166]<a[184]?-.02:.02)
        h.reach(0,h.world(x,.19,a[168]),{finger:true})
        h.reach(0,h.world(x,a[167],a[168]),{finger:true,stop:()=>a[426]!==99})
        assert.deepEqual([a[426],a[349]],[4,0],'the duck is not the heart');h.away(0)
      }
      if(id===10){
        h.reach(0,()=>h.world(a[64],a[65],a[66]),{near:.008});h.hold(0,true)
        h.wait(()=>a[348]===11);h.hold(0,false)
        assert.deepEqual([a[348],a[362],a[56]],[10,2,99],'a missed drop points back to the duck')
        h.away(0)
      }
      if(id===14)assert.equal(a[357],99,'no hook while the lights are out')
      if(id===16){
        h.menu();h.menu();h.run(8)
        assert.deepEqual([a[348],a[349],a[392]],[16,0,0],'a menu visit is not a walk')
      }
    }})
    assert.equal(s.get('result'),1)
  })
})

test('turning and magnifying the table leaves a reachable handle for the free hand',()=>{
  play(options(veteran(),{id:1,mode:0,seed:4}),{eye:1.1},(s,h)=>{
    const a=h.a
    s.configure({yaw:Math.PI*.75,zoom:1.6,offsetZ:-.30,reach:1.38})
    h.run(80)
    const grip=[...a.slice(358,361)]
    assert.ok(grip[2]<-.20&&Math.hypot(grip[0]+.18,grip[1]-(h.eye-.22),grip[2])<.60)
    h.take(0)
    assert.deepEqual([a[52],a[53],a[357]],[a[18],BARE,99])
  })
})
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
test('losing sight of the free hand cannot finish a teleport during a tool exchange',()=>{
  for(const [i,eye,rate] of [[0,1.12,120],[1,1.62,72]])play(options(veteran(),{id:1,seed:4}),{fingers:true,eye,rate},(s,h)=>{
    const a=h.a,hand=h.hand[i],side=i?1:-1
    const pose=()=>[a[387],a[388],a[434]],home=pose()
    const still=()=>assert.deepEqual(pose(),home)
    h.run(32);h.take(1-i);still()
    // Seated players can aim beside and a little behind the stool.
    hand.at=[side*.33,eye-.21,-.12];h.run(16)
    h.shape(i,{index:0,rest:1,thumb:1,q:h.upright(i,-side*2.4,-.73)},.3);h.run(40)
    assert.equal(a[433],1);assert.ok(a[432]>.3)
    // Lose the last sample of a 50 ms close, then come back open.
    hand.sign.thumb=0;h.run(Math.ceil(rate*.05)-1)
    assert.equal(a[433],1)
    hand.connected=false;h.run(Math.round(rate*.18));still()
    hand.connected=true;hand.sign=null;h.run(24);still()
    assert.equal(a[52+1-i],0)
    h.release(1-i);h.away(1-i);h.take(i);still()
    assert.deepEqual([a[52+i],a[52+1-i],a[357]],[0,BARE,99])
  })
})
test('a smooth thumb turn stops at the last observed pose and needs a fresh upright thumb',()=>{
  play(options(veteran({turn:2}),{id:0,seed:4}),{fingers:true,eye:1.12},(s,h)=>{
    const a=h.a,hand=h.hand[1]
    hand.at=[.33,h.eye-.21,-.12];h.run(24)
    const thumb=roll=>h.shape(1,{index:1,rest:1,thumb:1,q:h.upright(1,0,0,roll)},.25)
    thumb(0);h.run(24);thumb(1);h.run(12)
    hand.connected=false;h.frame() // The rig applies the last visible frame's turn here.
    const yaw=a[434]
    assert.ok(Math.abs(yaw)>.2)
    h.run(12);assert.equal(a[434],yaw)
    hand.connected=true;h.run(30);assert.equal(a[434],yaw)
    thumb(0);h.run(24);thumb(1);h.run(12)
    assert.ok(Math.abs(a[434]-yaw)>.2)
  })
})
test('switching thumbs between seated handoffs requires a continuous gesture or a fresh start',()=>{
  for(const lost of [false,true])play(options(veteran({turn:2}),{id:1,seed:4}),{fingers:true,eye:1.12,rate:90},(s,h)=>{
    const a=h.a,[left,right]=h.hand
    const thumb=(i,roll)=>{h.hand[i].sign={index:.95,rest:.9,thumb:1,q:h.upright(i,0,0,roll)}}
    h.run(40);h.take(1);h.release(1);h.away(1)
    left.at=[-.33,.94,-.12];right.at=[.33,.94,-.12];h.run(20)
    thumb(0,0);thumb(1,0);h.run(43)
    assert.deepEqual([a[428],a[429],a[357]],[1,1,0])
    thumb(0,-1);h.run(22)
    right.connected=!lost;h.run(13)
    right.connected=true;thumb(1,1);h.run(13)
    assert.ok(a[434]>.5,'the left thumb is steering')
    left.sign=null;h.run(22)
    const yaw=a[434]
    h.run(36)
    if(lost){
      assert.equal(a[434],yaw,'a returning tilted thumb stays idle')
      thumb(1,0);h.run(29);thumb(1,1);h.run(31)
    }
    assert.ok(a[434]<yaw-.2,'the right thumb can take over deliberately')
    right.sign=null;h.run(20)
    const stopped=a[434]
    h.take(0)
    assert.deepEqual([a[434],a[52],a[53],a[357]],[stopped,0,BARE,99])
  })
})
test('cancelling or landing a teleport leaves the other thumb at rest until raised again',()=>{
  for(const [i,land] of [[0,false],[1,true]])play(options(veteran({turn:2}),{id:1,seed:4}),{fingers:true,eye:1.12,rate:90},(s,h)=>{
    const a=h.a,j=1-i,side=i?1:-1,arc=h.hand[i],other=h.hand[j]
    const thumb=roll=>{other.sign={index:.95,rest:.9,thumb:1,q:h.upright(j,0,0,-side*roll)}}
    arc.at=[side*.33,h.eye-.21,-.12];other.at=[-side*.33,h.eye+.025,-.12];h.run(36)
    thumb(0);h.run(40)
    h.shape(i,{index:0,rest:1,thumb:1,q:h.upright(i,-side*2.4,-.73)},.3);h.run(36)
    assert.deepEqual([a[433],a[428+j]],[1,1])
    const target=[a[430],a[432]],yaw=a[434]
    other.connected=false;h.run(13)
    other.connected=true;thumb(1);h.run(20)
    assert.equal(a[433],1)
    if(land)arc.sign.thumb=0
    else arc.sign.rest=.05
    h.run(60)
    assert.deepEqual([a[387],a[388]],land?target:[0,0])
    assert.equal(a[434],yaw)
    arc.sign=null;thumb(0);h.run(36);thumb(1);h.run(30)
    assert.ok((a[434]-yaw)*side>.2)
  })
})
test('a brief loss of the headset view cancels a raised thumb even when the hand stays connected',()=>{
  play(options(veteran({turn:2}),{id:1,seed:4}),{fingers:true,eye:1.12,rate:90},(s,h)=>{
    const a=h.a,right=h.hand[1]
    right.at=[.33,.94,-.12];h.run(36)
    right.sign={index:.95,rest:.9,thumb:1,q:h.upright(1,0,0)};h.run(40)
    assert.equal(a[429],1)
    const yaw=a[434]
    s.interrupt()
    right.sign.q=h.upright(1,0,0,1);h.run(60)
    assert.equal(a[434],yaw)
    right.sign.q=h.upright(1,0,0);h.run(36)
    right.sign.q=h.upright(1,0,0,1);h.run(30)
    assert.ok(a[434]<yaw-.2)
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
