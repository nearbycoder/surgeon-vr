// An emulated headset runs the real page: session, input, board textures and cards.
import {describe,before,after,test} from 'node:test'
import assert from 'node:assert/strict'
import {availableParallelism} from 'node:os'
import {browser,headset,enter,frames,tap,veteran,hear} from './harness.mjs'

let web
before(async()=>{web=await browser()})
after(async()=>{await web?.close()})
const small={width:760,height:420,scale:.5}
const state=(page,field)=>page.evaluate(k=>game.stage.sim.get(k),field)
const waitXR=(page,condition)=>page.waitForFunction(condition,null,{polling:55,timeout:24000})

// Each page is its own patient, so a big machine can see them all at once.
describe('emulated headsets',{concurrency:Math.max(1,Math.min(4,availableParallelism()>>2))},()=>{
test('the scrub nurse answers once across both hands and XR menus silence the whole room',async t=>{
  const p=await web.page(t,{init:headset(),...small})
  await hear(p)
  await veteran(p,{left:true,gore:0})
  await p.evaluate(()=>{
    game.save.data.records.duck={stars:3,best:100,time:10,count:1}
    game.lobby.id=1;game.lobby.refresh()
  })
  await enter(p)
  await p.evaluate(async()=>{
    await ward.loaded
    const {partner,touch}=await import('./audio/theatre.js')
    window.heard=(name,key)=>played.filter(([k,at])=>k===name&&at===(name==='partner'?partner:touch)[key][0]).length
    window.take=async side=>{
      const a=game.stage.sim.state
      await until(()=>a[357]===0,'scalpel')
      for(let n=0;n<4&&a[side==='left'?52:53]!==0;n++){
        await tick(6);await seek(side,()=>[...a.slice(358,361)],{near:.02})
        await squeeze(1,side);await squeeze(0,side)
      }
    }
    await take('left')
  })
  assert.deepEqual(await p.evaluate(()=>[read('leftTool'),heard('partner','pass'),heard('touch','glove')]),[0,1,1])
  assert.ok(await p.evaluate(()=>peak())>.001)
  await p.evaluate(async()=>{
    await seek('left',spot(-.27,.27,.22))
    await squeeze(1,'left');await squeeze(0,'left')
    await until(()=>heard('partner','spare'),'rack reminder')
    await take('right')
  })
  assert.deepEqual(await p.evaluate(()=>[read('rightTool'),heard('partner','pass'),heard('partner','spare'),game.bedside.line?.key||'']),[0,1,1,''])
  await p.evaluate(()=>game.xr.pause())
  await waitXR(p,()=>!ward.active&&!sounding.size&&ward.bus.gain.value<.00001&&game.xr.board.buttons.length>0)
  assert.ok(await p.evaluate(()=>peak())<.0001)
  await tap(p,'settings')
  await p.evaluate(async()=>{
    for(const key of ['effects','dialogue']){
      const b=game.xr.board.buttons.find(b=>b.cmd==='pref'&&b.val[0]===key&&b.val[1]===-1)
      onBoard('pref',b.val);await tick(4);press(1);await tick(3);press(0);await tick(4)
    }
  })
  await tap(p,'mute')
  await tap(p,'mute')
  assert.deepEqual(await p.evaluate(()=>[ward.effects,ward.dialogue,game.save.data.settings.mute,ward.active,sounding.size]),[.75,.75,false,false,0])
  await tap(p,'resume')
  await waitXR(p,()=>copies('count')===1&&copies('ward')===1)
  assert.ok(await p.evaluate(()=>peak())>.001)
  await p.evaluate(()=>game.xr.end())
  await p.waitForFunction(()=>!game.xr&&game.paused&&!sounding.size&&ward.bus.gain.value<.00001)
  assert.ok(await p.evaluate(()=>peak())<.0001)
})

test('a first visit goes through orientation by hand, then grabs the first patient’s chart',async t=>{
  const p=await web.page(t,{init:headset(),...small})
  // Hands in the lap. Held up, they would pass the first lesson before it could be read.
  await p.evaluate(()=>{pose(.2,1.0,-.2,.5);pose(-.2,1.0,-.2,.5,'left')})
  await enter(p)
  const seen=await p.evaluate(async()=>{
    const a=()=>game.stage.sim.state,seen=[]
    const lesson=async id=>{await until(()=>a()[348]===id&&!a()[349],'lesson '+id);seen.push(game.xr.coach.prompt(game.stage.sim).title)}
    const passed=id=>until(()=>a()[348]!==id||a()[349]||a()[10],'lesson '+id+' to pass')
    const guide=()=>spot(a()[64],a()[65],a()[66])
    const take=async(side='right')=>{
      await until(()=>a()[357]!==99,'the nurse');const tool=a()[357]
      // The arm may still be swinging over, so a first grab can close on nothing.
      for(let n=0;n<4&&a()[side==='left'?52:53]!==tool;n++){
        await tick(6);await seek(side,()=>[...a().slice(358,361)],{near:.02});await squeeze(1,side);await squeeze(0,side)
      }
      if(a()[side==='left'?52:53]!==tool)throw Error('Could not take '+tool)
    }
    const trace=async()=>{const n=a()[16];await seek('right',()=>{const g=guide();return [g[0],a()[61]+.055,g[2]]},{tip:true,near:0,limit:160,stop:()=>a()[16]!==n||a()[10]})}
    const push=async(x,side,stop)=>{
      const at=y=>spot(x,.048+a()[380]+y,-.331+a()[381])
      // A long frame can swallow a poke. Anyone would poke again.
      for(let n=0;n<4&&!stop();n++){
        press(1,'squeeze',side);await tick(4)
        await seek(side,()=>at(.07),{finger:true});await seek(side,()=>at(-.012),{finger:true,step:.02,near:.003,stop});await seek(side,()=>at(.12),{finger:true})
        await squeeze(0,side);await tick(6)
      }
    }
    await lesson(1);await seek('right',spot(.2,.3,.1));await seek('left',spot(-.2,.3,.1));await passed(1)
    await lesson(2);await seek('right',spot(.18,.24,-.17));await seek('left',spot(-.18,.24,-.17));await passed(2)
    await lesson(3);await seek('right',()=>spot(0,-.015,.35));await squeeze(1);await seek('right',spot(0,.035,.35));await squeeze(0);await seek('right',()=>spot(.2,.2,.2));await passed(3)
    await lesson(4);await push(.295,'right',()=>a()[349]);await passed(4)
    await lesson(5);await take();await lesson(6);await trace()
    await lesson(7);await squeeze(1);await squeeze(0);await passed(7)
    await lesson(8);await seek('right',spot(.03,.06,0));await seek('left',spot(-.03,.06,0));press(1,'squeeze','left');await squeeze(1)
    for(let k=1;k<14&&a()[348]===8&&!a()[349];k++){await seek('right',spot(.03+k*.015,.06,0));await seek('left',spot(-.03-k*.015,.06,0))}
    press(0,'squeeze','left');await squeeze(0);await passed(8)
    await lesson(9);await seek('left',spot(-.3,.2,.2));await seek('right',()=>spot(a()[184],a()[185],a()[186]),{finger:true,step:.04,near:.004,stop:()=>a()[349]});await passed(9)
    await lesson(10);await seek('right',guide);await squeeze(1);await passed(10)
    await lesson(11);await seek('right',spot(0,.16,0));await seek('right',spot(.369,.09,.024));await squeeze(0);await passed(11)
    await lesson(12);await take();await lesson(13);await trace()
    await lesson(14);await seek('right',spot(.2,.25,.2));await push(.295,'left',()=>!a()[11]);await passed(14)
    await lesson(15);press(1,'b-button');await tick(3);press(0,'b-button');await tick(3)
    if(game.xr.mode!=='pause')throw Error('No menu')
    press(1,'b-button');await tick(3);press(0,'b-button')
    await lesson(16)
    const walk=async(x,z)=>{for(let n=0;n<400;n++){const dx=x-a()[387],dz=z-a()[388],l=Math.hypot(dx,dz);if(l<.24)break;stick(dx/l,dz/l);await tick()}stick(0,0);await tick()}
    await walk(1.4,.05);await walk(1.52,-.92);await until(()=>a()[392],'the far ring')
    await walk(1.4,.05);await walk(a()[60],a()[62]+.455);await passed(16)
    await lesson(17);await take();await lesson(18);await trace()
    await until(()=>game.xr.mode==='result','the result')
    return seen
  })
  assert.equal(seen.length,18);assert.equal(new Set(seen).size,18)
  assert.equal(await p.evaluate(()=>game.bedside.said.has('pass')),true)
  const after=await p.evaluate(()=>({oriented:game.save.data.oriented,wins:game.save.data.wins,height:game.save.data.settings.height,reach:game.save.data.settings.reach,cards:game.xr.cards.length}))
  assert.equal(after.oriented,true);assert.equal(after.wins,0);assert.equal(after.cards,2)
  assert.ok(Math.abs(after.height-.05)<.02,'the table height is kept')
  assert.ok(after.reach>=1&&after.reach<1.7)
  // The right-hand chart is the way forward. Put it on the table.
  await p.evaluate(async()=>{
    await tick(30);const a=game.stage.sim.state
    pose(-.4,1.2,.1,.5,'left')
    await seek('right',()=>[...game.stage.sim.state.slice(364,367)]);await squeeze(1)
    await seek('right',spot(0,.10,-.05));await squeeze(0)
  })
  await waitXR(p,()=>!game.transition&&!game.stage.sim.options.lesson&&game.xr?.mode==='play')
  await frames(p,20)
  assert.equal(await p.evaluate(()=>game.stage.sim.state[389]),0,'the lights come back up')
  assert.ok(Math.abs(await p.evaluate(()=>game.stage.sim.state[382])-after.height)<.001,'the table stays where it was put')
  await p.evaluate(()=>game.xr.end())
  await p.waitForFunction(()=>!game.xr&&game.paused)
})

test('seated pointing teaches the playable lessons on a fresh profile',async t=>{
  const p=await web.page(t,{init:headset(),...small})
  await p.evaluate(()=>{game.save.data.settings.pointing=true;device.position.set(0,1.08,0)})
  await enter(p)
  const result=await p.evaluate(async()=>{
    const prompts=[],a=()=>game.stage.sim.state
    const lesson=async id=>{
      await until(()=>a()[348]===id&&!a()[349],'lesson '+id)
      prompts.push(game.xr.coach.prompt(game.stage.sim))
    }
    const sweep=async next=>{
      atGuide();await tick(4);press(1)
      while(read('progress')<next){
        const n=a()[21];atGuide()
        await until(()=>a()[21]!==n||read('progress')===next,'node '+n)
      }
      press(0);await tick(4)
    }
    await lesson(6);await sweep(1);await lesson(8);await sweep(2);await lesson(10)
    atGuide();await tick(4);press(1);await lesson(11)
    atGuide();await tick(15);press(0);await lesson(13);await sweep(4)
    await lesson(14);aim(.295,-.331);await tick(5);press(1);await tick(5);press(0)
    await lesson(15)
    for(const page of ['pause','play']){
      press(1,'b-button');await until(()=>game.xr.mode===page,page);press(0,'b-button');await tick(3)
    }
    await lesson(18);await sweep(5);await until(()=>game.xr.mode==='result','result')
    return {prompts,qualified:game.save.data.oriented,wins:game.save.data.wins}
  })
  assert.deepEqual(result.prompts.map(p=>p.index),[1,2,3,4,5,6,7,8])
  assert.match(result.prompts[0].body,/trigger/)
  assert.ok(result.prompts.every(p=>p.count===8&&!/rail|reach for/i.test(p.body)))
  assert.deepEqual([result.qualified,result.wins],[true,0])
})

test('pointing from afar with Quest 3 controllers completes surgery, settles and leaves VR',async t=>{
  const p=await web.page(t,{init:headset(),...small})
  await veteran(p,{pointing:true})
  await enter(p)
  assert.equal(await p.evaluate(()=>game.stage.sim.state[239]),1)
  await p.evaluate(()=>atGuide());await frames(p)
  await p.evaluate(()=>press(1))
  await waitXR(p,()=>read('rightCargo')===4)
  await p.evaluate(()=>atGuide());await frames(p,5)
  await p.evaluate(()=>press(0))
  await waitXR(p,()=>read('progress')===1)
  await p.evaluate(()=>atGuide());await frames(p)
  await p.evaluate(()=>press(1))
  await waitXR(p,()=>read('progress')===2)
  await p.evaluate(()=>press(0));await frames(p,3)
  await p.evaluate(()=>atGuide());await frames(p)
  await p.evaluate(()=>press(1))
  for(let n=1;n<=6;n++){
    await p.waitForFunction(n=>read('node')===n,n,{polling:45})
    await p.evaluate(()=>atGuide())
  }
  await waitXR(p,()=>game.xr?.mode==='result')
  await p.evaluate(()=>press(0));await frames(p,3)
  assert.equal(await p.evaluate(()=>game.save.data.wins),1)
  // Whatever was played and however it went, there is a chart to pick up.
  const dealt=await p.evaluate(()=>{
    const x=game.xr,{options,settled}=x.s,out=[]
    for(let mode=0;mode<12;mode++)for(const win of [true,false])for(const lesson of mode?[false]:[false,true]){
      x.s.options={...options,mode,lesson};x.s.settled={...settled,win}
      x.deal();out.push(x.cards.length>0&&x.cards.length<4&&x.cards.every(c=>c.title&&c.tag&&c.act))
    }
    x.s.options=options;x.s.settled=settled;x.deal()
    return out
  })
  assert.ok(dealt.length===26&&dealt.every(Boolean))
  const menu=async()=>{await p.evaluate(()=>press(1,'b-button'));await frames(p);await p.evaluate(()=>press(0,'b-button'));await frames(p)}
  await menu()
  await tap(p,'shop')
  assert.equal(await p.evaluate(()=>game.xr.mode),'shop')
  await tap(p,'back')
  await tap(p,'orientation')
  await waitXR(p,()=>!game.transition&&game.xr?.mode==='play'&&game.stage.sim.options.lesson)
  await menu()
  assert.equal(await p.evaluate(()=>game.xr.mode),'pause')
  await tap(p,'skip')
  await waitXR(p,()=>!game.transition&&game.xr?.mode==='play'&&!game.stage.sim.options.lesson)
  await p.evaluate(()=>game.xr.end())
  await p.waitForFunction(()=>!game.xr&&game.paused)
  await p.locator('#dialog [data-cmd=back]').last().click()
  await p.waitForFunction(()=>game.input.live&&game.stage.sim.get('elapsed')>.3)
})

test('connected Quest controllers without poses cannot walk or keep suction running',async t=>{
  const p=await web.page(t,{init:headset(),...small})
  await veteran(p,{pointing:true,voice:false,gore:0})
  await enter(p)
  const sample=await p.evaluate(async()=>{
    const abi=await import('./bxr/host/abi.js')
    const get=XRFrame.prototype.getPose
    const spaces=Object.values(device.controllers).flatMap(({inputSource:s})=>[s.gripSpace,s.targetRaySpace])
    let missing=false
    XRFrame.prototype.getPose=function(space,...args){
      if(missing&&spaces.includes(space))return null
      return get.call(this,space,...args)
    }
    const raw=(i,k)=>game.xr.s.x.input[abi.IN_HANDS+i*abi.HAND_STRIDE+k]
    const state=()=>[game.xr.s.state[387],read('progress'),read('rightCargo'),read('meter')]
    atGuide();await tick(7)
    missing=true;press(1);await tick(6)
    const unseen=read('rightCargo')
    missing=false;await tick(6)
    const held=read('rightCargo')
    press(0);await tick(6);press(1);await until(()=>read('rightCargo')===4,'the duck')
    atGuide();await tick(14);press(0);await until(()=>read('progress')===1,'delivery')
    atGuide();await tick(7);press(1);await until(()=>read('meter')>.04,'suction')
    const before=state(),start=read('clock')
    missing=true;stick(1,0);await until(()=>read('clock')>start+.55,'tracking gap')
    const input=[raw(0,abi.HAND_KIND),raw(0,abi.HAND_TRACKED),raw(0,abi.HAND_STICK_X),
                 raw(1,abi.HAND_KIND),raw(1,abi.HAND_TRACKED),raw(1,abi.HAND_TRIGGER)]
    const during=state()
    missing=false;await tick(10)
    return {unseen,held,input,before,during,back:state()}
  })
  assert.deepEqual(sample.input,[1,0,1,1,0,1])
  assert.deepEqual([sample.unseen,sample.held],[99,99])
  assert.deepEqual(sample.during,sample.before)
  assert.deepEqual(sample.back,sample.before)
  await p.evaluate(async()=>{stick(0,0);press(0);await tick(6);atGuide();await tick(6);press(1)})
  await waitXR(p,()=>read('progress')===2)
  await p.evaluate(()=>{press(0);stick(1,0)})
  await waitXR(p,()=>game.xr.s.state[387]>.12)
})

test('loss of the viewer pose pauses a delivery and freezes the monitor until a deliberate retry',async t=>{
  const p=await web.page(t,{init:headset(),...small})
  await hear(p)
  await veteran(p,{pointing:true,voice:false,patients:true,gore:0})
  await enter(p)
  await p.evaluate(async()=>{
    const {audio}=await import('./app/audio.js')
    await until(()=>!audio.active||audio.patients,'the patient reel')
    const board=game.xr.board,draw=board.text.bind(board)
    window.steps=[]
    board.text=(label,...rest)=>{
      if(String(label).startsWith('STEP '))steps.push(label)
      draw(label,...rest)
    }
    board.dirty=true
    const read=XRFrame.prototype.getViewerPose
    XRFrame.prototype.getViewerPose=function(...args){
      if(window.lost){window.missing++;return null}
      return read.apply(this,args)
    }
    atGuide()
  })
  await frames(p,5);await p.evaluate(()=>press(1))
  await waitXR(p,()=>read('rightCargo')===4&&game.bedside.line)
  assert.equal(await p.evaluate(()=>steps[0]),'STEP 1 / 3')
  await p.evaluate(()=>game.xr.change({patients:false}));await frames(p,2)
  assert.equal(await p.evaluate(()=>game.bedside.line),null)
  await p.evaluate(()=>{window.missing=0;window.lost=true;atGuide();press(0)})
  await waitXR(p,()=>missing>=3&&performance.now()-game.xr.lostAt>450)
  assert.equal(await p.evaluate(()=>!ward.active&&!ward.record&&!ward.room&&!ward.mouth),true)
  await p.evaluate(()=>{window.lost=false})
  await waitXR(p,()=>game.xr.mode==='pause'&&game.stage.monitor.still)
  const clock=await state(p,'clock')
  const last=await p.evaluate(()=>game.stage.monitor.last)
  await frames(p,52)
  assert.deepEqual(await p.evaluate(()=>[read('progress'),read('rightCargo'),read('clock'),game.stage.monitor.last]),[0,99,clock,last])
  await tap(p,'resume')
  await waitXR(p,()=>copies('count')===1&&copies('ward')===1)
  await p.evaluate(()=>{device.primaryInputMode='hand';atGuide()});await frames(p,8)
  await p.evaluate(()=>press(1));await waitXR(p,()=>read('rightCargo')===4)
  await p.evaluate(()=>atGuide());await frames(p,24)
  await p.evaluate(()=>press(0));await waitXR(p,()=>steps.includes('STEP 2 / 3')&&!game.stage.monitor.still)
  assert.equal(await state(p,'progress'),1)
})

test('Quest 3S style controller session handles trays, drops, recall, comfort and admissions',async t=>{
  const p=await web.page(t,{init:headset('Meta Quest 3S'),...small})
  await veteran(p,{pointing:true})
  await enter(p)
  await p.evaluate(()=>aim(-.618,-.247+.071*4));await frames(p)
  await p.evaluate(()=>press(1,'squeeze'));await frames(p)
  await p.evaluate(()=>press(0,'squeeze'));await frames(p)
  assert.equal(await state(p,'rightTool'),4)
  await p.evaluate(()=>aim(-.04,-.08));await frames(p,4)
  await p.evaluate(()=>press(1,'a-button'));await frames(p,2)
  await p.evaluate(()=>press(0,'a-button'));await frames(p)
  assert.deepEqual(await p.evaluate(()=>[game.stage.sim.state[337],game.stage.sim.state[340]]),[1,1])
  const menu=async()=>{await p.evaluate(()=>press(1,'b-button'));await frames(p);await p.evaluate(()=>press(0,'b-button'));await frames(p)}
  await menu()
  await tap(p,'tools')
  await tap(p,'station',5)
  assert.equal(await p.evaluate(()=>game.stage.sim.state[340]),0)
  await tap(p,'tool',11,'left')
  assert.equal(await state(p,'leftTool'),11)
  await tap(p,'back')
  await tap(p,'comfort')
  await tap(p,'pointing')
  assert.equal(await p.evaluate(()=>game.stage.sim.settings.pointing),false)
  await tap(p,'resume')
  await waitXR(p,()=>read('rightTool')===15&&read('leftTool')===15)
  await menu()
  await tap(p,'comfort')
  await tap(p,'measure')
  await p.evaluate(async()=>{await seek('right',spot(.18,.24,-.17));await seek('left',spot(-.18,.24,-.17));await until(()=>!game.stage.sim.state[385],'a measured reach')})
  await menu()
  await tap(p,'modes')
  await tap(p,'mode',2)
  await tap(p,'file',3)
  await waitXR(p,()=>!game.transition&&game.xr?.mode==='play'&&game.stage.sim.options.mode===2)
  await menu()
  await tap(p,'lab')
  await tap(p,'events')
  await tap(p,'event',0)
  await waitXR(p,()=>read('incident')===1)
})

test('hands-only Android XR profile aims and pinches, including after tracking loss',async t=>{
  const p=await web.page(t,{init:headset('Android XR'),...small})
  await veteran(p,{pointing:true})
  await enter(p)
  // Let relaxed hands rest for longer than an open-palm release.
  await waitXR(p,()=>read('clock')>1)
  assert.deepEqual(await p.evaluate(()=>[read('leftTool'),read('rightTool'),game.stage.sim.state[340]]),[2,2,0])
  await p.evaluate(()=>aim(-.374,-.331));await frames(p,4)
  await p.evaluate(()=>press(1))
  await waitXR(p,()=>read('gasWait')>0)
  await p.evaluate(()=>atGuide());await frames(p,6)
  assert.equal(await state(p,'rightCargo'),99,'holding a button does not start an extraction')
  await p.evaluate(()=>press(0));await frames(p,3)
  await p.evaluate(()=>atGuide());await frames(p,5)
  await p.evaluate(()=>press(1))
  await waitXR(p,()=>read('rightCargo')===4)
  await p.evaluate(()=>device.hands.right.connected=false)
  await waitXR(p,()=>read('rightCargo')===99)
  assert.equal(await state(p,'progress'),0)
  await p.evaluate(()=>{press(0);device.hands.right.connected=true;atGuide()})
  await frames(p,6)
  await p.evaluate(()=>press(1))
  await waitXR(p,()=>read('rightCargo')===4)
  // Long frames are capped, so a slow machine needs more of them to swing the arm over the pan.
  await p.evaluate(()=>atGuide());await frames(p,24)
  await p.evaluate(()=>press(0))
  await waitXR(p,()=>read('progress')===1)
})
})
