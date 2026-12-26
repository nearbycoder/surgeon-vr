import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {browser,start,touchInput,headset} from './harness.mjs'

let web
before(async()=>{web=await browser()})
after(async()=>{await web?.close()})
const focus=page=>page.locator('#focus').evaluate(e=>{const b=e.getBoundingClientRect();return [b.left,b.top]})
const widthOk=page=>page.evaluate(()=>document.body.scrollWidth<=innerWidth+1)
const state=(page,field)=>page.evaluate(k=>game.stage.sim.get(k),field)

test('hospital website, live models, records, ads and direct play links',async t=>{
  const p=await web.page(t,{url:''})
  assert.ok(await widthOk(p))
  assert.equal(await p.locator('h1').innerText().then(s=>s.toLowerCase().replace(/\s/g,'')),'vitalerror')
  assert.ok((await p.locator('.hero a.button').first().getAttribute('href')).includes('play.html'))
  const stills=await p.locator('.gallery img').evaluateAll(images=>Promise.all(images.map(async img=>{
    img.loading='eager';await img.decode()
    return [img.src,img.naturalWidth,img.naturalHeight,img.alt.trim()]
  })))
  assert.equal(new Set(stills.map(row=>row[0])).size,4)
  for(const [src,w,h,alt] of stills){
    assert.deepEqual([w,h],src.endsWith('/cover.jpg')?[1200,630]:[1280,720])
    assert.ok(alt)
  }
  // Both films and their captions have to be there when somebody asks for them.
  await p.locator('#watch').click()
  for(const film of ['0','1']){
    await p.locator(`[data-film="${film}"]`).click()
    const files=await p.evaluate(()=>Promise.all([document.querySelector('video').src,document.querySelector('track').src].map(async u=>{
      const r=await fetch(u,{headers:{range:'bytes=0-15'}});return [r.ok,(await r.text()).length>8]})))
    assert.deepEqual(files,[[true,true],[true,true]])
  }
  await p.locator('#close-film').click()
  await p.getByRole('link',{name:'Gameplay'}).click()
  await p.waitForFunction(()=>document.querySelector('#boot').hidden)
  await p.locator('#try').click()
  assert.equal(await p.locator('#try').getAttribute('aria-pressed'),'true')
  await p.locator('[data-page="1"]').click()
  assert.equal(await p.locator('#models option').count(),15)
  await p.locator('#models').selectOption('4')
  assert.match(await p.locator('#sample').innerText(),/saw/i)
  await p.locator('#try').click()
  await p.locator('#inspect').press('ArrowRight')
  await p.locator('[data-page="2"]').click()
  await p.locator('#models').selectOption('3')
  await p.waitForFunction(()=>document.querySelector('#boot').hidden)
  assert.match(await p.locator('#sample a').getAttribute('href'),/room=3/)
  await p.locator('#show-modes').click()
  assert.equal(await p.locator('#modes a').count(),12)
  await p.locator('[data-patient="2"]').click()
  assert.match(await p.locator('#file small').innerText(),/extraterrestrial/i)
  const ad=await p.locator('#ad').textContent()
  await p.locator('#another-ad').click()
  assert.notEqual(await p.locator('#ad').textContent(),ad)
  await p.setViewportSize({width:360,height:740})
  assert.ok(await widthOk(p))
  await p.locator('#file a').click()
  await p.waitForFunction(()=>document.querySelector('#admit h2')?.textContent)
  assert.ok(p.url().includes('mode=2'))
  assert.ok(await widthOk(p))
})

test('flat orientation teaches the five tasks without claiming a career discharge',async t=>{
  const p=await web.page(t,{width:1024,height:720})
  await p.locator('#admit [data-cmd=orientation]').click()
  await p.waitForFunction(()=>game.input.live)
  assert.equal(await p.locator('.case-head strong').textContent(),'Orientation')
  await p.locator('.case-head').click()
  assert.equal(await p.locator('#dialog .steps li').count(),5)
  await p.getByRole('button',{name:'Resume'}).click()
  for(let step=0;step<5;step++){
    if(step===4){
      await p.locator('#incident').click()
      await p.waitForFunction(()=>!game.stage.sim.get('incident'))
    }
    const count=await state(p,'nodes')
    await p.mouse.move(...await focus(p));await p.mouse.down()
    for(let n=1;n<count;n++){
      await p.waitForFunction(n=>game.stage.sim.get('node')===n,n)
      await p.mouse.move(...await focus(p),{steps:4})
    }
    if(step===2)await p.mouse.up()
    await p.waitForFunction(step=>game.stage.sim.get('progress')>step,step)
    if(step!==2)await p.mouse.up()
  }
  await p.getByText('Orientation complete',{exact:true}).waitFor()
  assert.doesNotMatch(await p.locator('#dialog').innerText(),/discharge|\$|REP\b/i)
  assert.deepEqual(await p.evaluate(()=>[game.save.data.wins,game.save.data.cash,game.save.data.oriented]),[0,0,false])
  await p.getByRole('button',{name:'Start career'}).click()
  await p.waitForFunction(()=>game.input.live&&!game.stage.sim.options.lesson)
  assert.equal(await state(p,'length'),3)
})

for(const touch of [false,true])test((touch?'Touch':'Mouse')+' completes a full case and persists earnings',async t=>{
  const p=await web.page(t,touch?{width:390,height:844,touch:true,scale:1}:{width:1200,height:760})
  assert.ok(await widthOk(p))
  const original=await p.locator('#admit h2').textContent()
  await start(p)
  assert.ok(await widthOk(p))
  await p.waitForFunction(()=>document.querySelector('#task').textContent.includes('duck'))
  const tool=touch?await touchInput(p):p.mouse
  await tool.move(...await focus(p))
  await tool.down()
  await p.waitForFunction(()=>document.querySelector('#focus').classList.contains('cargo'))
  await tool.move(...await focus(p),{steps:6})
  await tool.up()
  await p.waitForFunction(()=>document.querySelector('#task').textContent.includes('spill'))
  await tool.move(...await focus(p));await tool.down()
  await p.waitForFunction(()=>document.querySelector('#task').textContent.includes('Stitch'))
  await tool.up()
  await tool.move(...await focus(p));await tool.down()
  for(let i=1;i<=6;i++){
    await p.waitForFunction(n=>document.querySelector('#task-count').textContent.startsWith(n+''),i+1)
    await tool.move(...await focus(p),{steps:3})
  }
  await tool.up()
  await p.getByText('Discharged',{exact:true}).waitFor()
  const cash=await p.evaluate(()=>game.save.data.cash)
  assert.ok(cash>0)
  assert.equal(await state(p,'result'),1)
  assert.equal(await p.locator('#task-index').textContent(),'3 / 3 steps')
  assert.equal(await p.locator('.task-progress i').evaluate(e=>e.style.width),'100%')
  assert.equal(await p.locator('#incident').isVisible(),false)
  assert.match(await p.locator('#dialog').textContent(),/bonus points · Pay includes \$\d+ in tips/)
  await p.reload()
  await p.waitForFunction(()=>document.querySelector('#admit h2')?.textContent)
  assert.match(await p.locator('#wallet').textContent(),new RegExp(String(cash)))
  assert.notEqual(await p.locator('#admit h2').textContent(),original)
  assert.ok(await widthOk(p))
})

test('an expired daily chart retries the same patient and a rescue keeps its place',async t=>{
  const p=await web.page(t,{width:960,height:640,scale:.5})
  const patient=()=>p.evaluate(()=>{
    const {day,id,seed}=game.stage.sim.options
    return {day,id,seed}
  })
  await p.evaluate(async()=>{
    const {options}=await import('./app/career.js')
    await game.start(options(game.save.data,{mode:10},'2020-01-01'))
  })
  const previous=await patient()
  // Pass idle time in the real simulation. The game still handles the
  // transition, dialog, retry button and browser storage on its own.
  await p.evaluate(()=>{
    const s=game.stage.sim
    for(let i=0;i<6000&&!s.get('result');i++)s.flat(i/30,1/30)
  })
  await p.locator('#dialog.result').waitFor()
  assert.equal(await p.locator('#incident').isVisible(),false)
  assert.equal(await p.locator('#focus').isVisible(),false)
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('vital-error:1')).runs),1)
  await p.getByRole('button',{name:'Try again'}).click()
  await p.waitForFunction(()=>game.input.live)
  assert.deepEqual(await patient(),previous)
  assert.deepEqual(await p.evaluate(()=>{
    const s=game.stage.sim
    return [s.get('progress'),s.get('incident'),s.state[400],s.state[435],game.save.data.cash]
  }),[0,0,0,0,0])
  await p.evaluate(async()=>{
    const {options}=await import('./app/career.js')
    await game.start(options(game.save.data,{mode:5,id:20,seed:423}))
    const s=game.stage.sim
    for(let i=0;i<5000&&!s.state[400];i++)s.flat(i/30,1/30)
  })
  await p.waitForFunction(()=>game.stage.sim.state[400]===2)
  await p.locator('#incident').click()
  await p.waitForFunction(()=>game.stage.sim.state[400]===0)
  await p.locator('#notice').filter({hasText:'Resume the same step'}).waitFor()
  assert.equal(await state(p,'progress'),0)
  assert.equal(await state(p,'saves'),1)
  assert.equal(await state(p,'bonus'),0)
  assert.equal(await p.locator('#tips').textContent(),'+110 pts')
})

test('sandbox supplies, triggerable events, pause, restart and entrance',async t=>{
  const p=await web.page(t,{url:'play.html?mode=2&room=3'})
  await start(p)
  assert.equal(await state(p,'room'),3)
  await p.locator('#hud [data-cmd=lab]').click()
  await p.locator('#donor').selectOption('17')
  await p.locator('#dialog [data-cmd=stock]').click()
  await p.waitForFunction(()=>game.stage.sim.get('donor')===17)
  await p.locator('#hud [data-cmd=lab]').click()
  await p.locator('#fault').selectOption('1')
  await p.locator('#dialog [data-cmd=fault]').click()
  await p.waitForFunction(()=>game.stage.sim.get('incident')===1)
  const reset=await p.evaluate(()=>{
    const s=game.stage.sim,b=game.stage.canvas.getBoundingClientRect()
    const [x,y]=s.camera.project(.295,.048,-.331,s.settings)
    return [b.left+x*b.width,b.top+y*b.height]
  })
  await p.mouse.click(...reset)
  await p.waitForFunction(()=>!game.stage.sim.get('incident'))
  await p.keyboard.press('p')
  await p.locator('#dialog [data-cmd=retry]').click()
  await p.waitForFunction(()=>game.serial===2&&!game.transition&&!game.paused)
  assert.equal(await state(p,'room'),3)
  await p.keyboard.press('p')
  await p.locator('#dialog [data-cmd=leave]').click()
  assert.ok(await p.locator('#lobby').isVisible())
})

test('live inspection camera follows the right probe and hands the monitor back on release',async t=>{
  const p=await web.page(t,{url:'play.html?mode=2&case=duck'})
  await start(p)
  await p.locator('#tools [data-tool="11"]').click()
  const aim=async x=>p.mouse.move(...await p.evaluate(x=>{
    const s=game.stage.sim,b=game.stage.canvas.getBoundingClientRect()
    const [u,v]=s.camera.project(x,.068,0,s.settings)
    return [b.left+u*b.width,b.top+v*b.height]
  },x))
  const image=()=>p.evaluate(()=>{
    const {c}=game.stage.monitor
    const data=c.getImageData(150,90,148,132).data
    let r=0,g=0,b=0
    for(let i=0;i<data.length;i+=4){r+=data[i];g+=data[i+1];b+=data[i+2]}
    return [r,g,b].map(n=>n*4/data.length)
  })
  await aim(0);await p.mouse.down()
  await p.waitForFunction(()=>game.stage.monitor.captures>=2)
  const duck=await image()
  await aim(.127)
  await p.waitForFunction(()=>game.stage.sim.state[76]>.119)
  await p.waitForFunction(n=>game.stage.monitor.captures>n,await p.evaluate(()=>game.stage.monitor.captures))
  const wall=await image()
  assert.ok(duck[1]>wall[1]+8,'the yellow duck leaves the lens as it crosses the muscle wall')
  assert.equal(await p.evaluate(()=>game.stage.gl.gl.getError()),0)
  await p.mouse.up()
  await p.locator('#scanner').waitFor({state:'hidden'})
})

test('co-op has two independently held tools and can change the partner tool',async t=>{
  const p=await web.page(t,{url:'play.html?mode=11&case=duck'})
  await start(p)
  await p.keyboard.press('Tab')
  await p.keyboard.press('Digit7')
  await p.waitForFunction(()=>game.stage.sim.get('leftTool')===6)
  assert.equal(await state(p,'rightTool'),2)
  await p.keyboard.down('Space')
  await p.mouse.move(...await focus(p));await p.mouse.down()
  await p.waitForFunction(()=>game.stage.sim.state[237]&&game.stage.sim.state[238])
  assert.equal(await state(p,'rightCargo'),4)
  await p.keyboard.up('Space')
  await p.mouse.move(...await focus(p))
  await p.mouse.up()
  await p.waitForFunction(()=>game.stage.sim.get('progress')===1)
  await p.keyboard.press('p')
  assert.ok(await p.locator('#dialog').isVisible())
})

test('declining headset access during play leaves desktop controls active',async t=>{
  const p=await web.page(t,{init:headset(),url:'play.html?mode=2'})
  await start(p)
  await p.evaluate(()=>{navigator.xr.requestSession=async()=>{throw new DOMException('Test denial','NotAllowedError')}})
  await p.locator('#hud [data-cmd=vr]').click()
  await p.waitForFunction(()=>!game.connecting&&game.input.live&&document.querySelector('#toast').hidden===false)
  const elapsed=await state(p,'clock')
  await p.waitForFunction(prev=>game.stage.sim.get('clock')>prev+.1,elapsed)
  await p.keyboard.press('Digit5')
  await p.waitForFunction(()=>game.stage.sim.get('rightTool')===4)
})
