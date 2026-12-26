import test from 'node:test'
import assert from 'node:assert/strict'
import {compiled,run,MeshCounter,stereoFrame} from '../tools/bench.mjs'
import {pilot} from '../tools/pilot.mjs'
import {Simulation,Camera,defaults} from '../dist/app/sim.js'
import {cases,parts,shop} from '../dist/app/catalog.js'
import {settle,profile,options,purchase,rank} from '../dist/app/career.js'
import {Coach} from '../dist/app/coach.js'
import * as abi from '../dist/bxr/host/abi.js'

const module=compiled()

test('the distributable is a self-contained Blood XR experience',()=>{
  assert.deepEqual(WebAssembly.Module.imports(module),[])
  const e=WebAssembly.Module.exports(module)
  for(const name of ['bxr_boot','bxr_frame','bxr_free','ve_start','ve_report','ve_control']){
    assert.ok(e.some(f=>f.name===name),name)
  }
  const s=new Simulation(module)
  assert.equal(s.x.targetHz,90)
  assert.ok((s.x.wants&abi.WANT_HANDS)&&(s.x.wants&abi.WANT_VR))
  assert.equal(s.get('length'),cases[0].plan.length)
  s.free()
})

test('Wasm career, 40 consecutive admissions, equipment upgrades and settlements',()=>{
  const p=profile(),events=new Set(),rates=[30,60,72,90,120]
  for(const c of cases){
    const index=c.index
    p.settings.left=!!(index%2);p.settings.auto=index%3!==0
    p.settings.gore=[0,1,2][index%3]
    const s=new Simulation(module,options(p,{id:index,mode:0,seed:1313+index}))
    const r=new MeshCounter()
    try{
      assert.equal(s.options.id,index)
      const game=pilot(s,rates[index%rates.length],s=>{
        for(let i=0;i<s.get('events');i++)events.add(s.state[240+i*8])
        if(s.x.out[abi.OUT_DRAWS]>=384||s.x.out[abi.OUT_INSTANCES]>=4096)throw Error('Draw capacity exceeded')
      })
      for(const [i,step] of c.plan.entries()){
        assert.equal(s.get('action'),step.action,c.name)
        assert.equal(s.get('item'),step.part,c.name)
        assert.equal(s.get('progress'),i)
        game.task()
        s.x.sync(r);s.refresh()
        assert.ok(s.state.every(Number.isFinite))
        assert.ok(s.x.inst.subarray(0,s.x.out[abi.OUT_INSTANCES]*abi.INSTANCE_STRIDE).every((v,j)=>
          Number.isFinite(v)||j%abi.INSTANCE_STRIDE===abi.INST_COLOR))
      }
      assert.equal(s.get('result'),1)
      assert.equal(s.get('closure'),1)
      const outcome=settle(p,s)
      assert.ok(outcome.first&&outcome.win&&s.get('score')>0)
      for(const item of shop)purchase(p,item.id)
      assert.ok(r.meshes>45)
    }finally{s.free()}
  }
  assert.equal(rank(p),'Hospital director')
  assert.equal(p.wins,cases.length)
  for(let id=0;id<15;id++)assert.ok(events.has(id),'missing instrument sound '+id)
})
test('a fault while charging releases the objective to the other hand',()=>{
  const s=new Simulation(module,{mode:9,id:20,seed:6}),d=pilot(s,30),coach=new Coach()
  try{
    for(let i=0;i<3;i++)d.task()
    assert.equal(s.get('action'),9)
    const x=d.guide()
    while(d.elapsed<4.7)d.step(x)
    d.step(x,true,7)
    assert.ok(s.get('meter')>0)
    d.step(x,true,9)
    assert.equal(coach.prompt(s).key,'alarm2')
    d.step(x,false,2)
    s.station(4);d.step(x,false,4)
    assert.deepEqual([s.get('incident'),s.get('meter'),s.get('mistakes')],[0,0,0])
    s.tool(0,9);s.point(0,...x,true);d.step(x,false,26)
    s.point(0,...x,false);d.step(x)
    assert.equal(s.get('progress'),4)
    while(!s.get('result'))d.task()
    assert.equal(s.get('result'),1)
    assert.equal(s.state[435],s.get('saves')*35+s.state[404]*3)
  }finally{s.free()}
})

test('the coach recognises a backup tool and the actual drop target',()=>{
  const s=new Simulation(module,{id:0}),d=pilot(s),coach=new Coach()
  try{
    s.tool(0,1);s.tool(1,12);d.step(d.guide())
    assert.deepEqual([...s.state.slice(436,438)],[0,1])
    assert.match(coach.prompt(s).body,/trigger.*red pan/)
    const original=d.guide()
    d.step(original,true,3)
    d.step(original,false)
    assert.match(coach.prompt(s).body,/Missed/)
    d.step(d.guide(),true,3)
    assert.match(coach.prompt(s).body,/Let go over the red pan/)
    d.step(d.guide(),false)
    assert.equal(s.get('progress'),1)
    assert.match(coach.prompt(s).body,/trigger.*spill|ring.*spill/i)
  }finally{s.free()}
})

test('zero gore clears the current field, and all donors can be swapped into a single sandbox',()=>{
  const s=new Simulation(module,{mode:2,id:4,settings:{gore:2}})
  try{
    s.tool(1,4)
    s.point(1,0,.048,0,true)
    for(let i=0;i<90;i++)s.flat(i/90,1/90)
    assert.ok(s.get('drops')>0&&s.get('wet')>0)
    s.hide(1)
    s.configure({gore:0})
    for(const [i,part] of parts.entries()){
      s.sandbox(1,part.id)
      s.flat(1+i*.02,.02)
      assert.equal(s.get('donor'),part.id)
      assert.equal(s.get('wet'),0)
      assert.equal(s.get('active'),0)
    }
  }finally{s.free()}
})
test('desktop input inverts the camera after turning, sliding, lifting or zooming',()=>{
  const c=new Camera(),input=new Float32Array(1024)
  for(const aspect of [.46,1,1.34,1.77,2.23]){
    for(const yaw of [-2,-.3,.6,2.1]){
      const settings={...defaults,yaw,zoom:1.41,height:.13,offsetX:-.11,offsetZ:.07}
      c.write(input,aspect,settings)
      for(const [x,y,z] of [[.369,.03,.04],[-.369,.05,0],[.11,.13,-.16]]){
        const at=c.project(x,y,z,settings)
        const point=c.unproject(...at,settings,y)
        assert.ok(Math.hypot(x-point[0],z-point[2])<.0001)
      }
    }
  }
})
test('physical inputs can change handedness and brace, with a clean return to flat play',()=>{
  const s=new Simulation(module,{settings:{pointing:true}})
  try{
    s.flat(0,0)
    s.configure({left:true})
    for(let frame=0;frame<8;frame++){
      stereoFrame(s,frame/90)
      const p=s.x.input,j=abi.IN_HANDS+abi.HAND_STRIDE
      p.copyWithin(j,abi.IN_HANDS,abi.IN_HANDS+abi.HAND_STRIDE)
      p[j+abi.HAND_SQUEEZE]=1
      s.frame(frame/90,1/90)
    }
    assert.equal(s.state[236],0)
    assert.equal(s.state[239],1)
    s.flat(.1,1/60)
    assert.equal(s.state[239],0)
    assert.ok(Math.abs(s.get('y')-.92)<1e-5)
  }finally{s.free()}
})
test('stereo stress has bounded memory, draw counts, droplets and deposits',()=>{
  for(const q of [0,1,2]){
    const result=run(module,q,600)
    const a=result.peak
    assert.ok(a.active>0&&a.active<=[96,224,400][q]&&a.stains<=184)
    assert.ok(a.draws>1&&a.draws<160&&a.instances<1800)
    assert.ok(result.wasmMiB<72&&result.growthKiB<=512)
  }
})
