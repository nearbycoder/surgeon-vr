import {readFileSync} from 'node:fs'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {serve} from '../tools/serve.mjs'

export async function browser(){
  const server=process.env.VITAL_URL?null:await serve()
  const root=process.env.VITAL_URL||'http://127.0.0.1:'+server.address().port+'/'
  const engine=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  return {
    async page(t,{url='play.html',width=1080,height=705,touch=false,init,scale=.75}={}){
      const page=await engine.newPage({
        viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:scale,reducedMotion:'reduce'
      })
      page.setDefaultTimeout(process.env.CI?60000:18000)
      const errors=[]
      t.after(async()=>{
        if(!t.passed||errors.length){
          await mkdir('test-results',{recursive:true})
          const path='test-results/'+t.name.replace(/[^a-z0-9]/gi,'-')+'.png'
          await page.screenshot({path,timeout:5000}).catch(()=>{})
        }
        await page.close()
        assert.deepEqual(errors,[])
      })
      page.on('pageerror',error=>errors.push(error.stack))
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
      if(init)await page.addInitScript({content:init})
      await page.goto(new URL(url,root).href)
      await page.evaluate(()=>document.fonts.ready)
      if(url.startsWith('play.html'))await page.evaluate(async()=>{
        window.game=(await import('./app/game.js')).game
        await game.stage.ready
      })
      return page
    },
    async close(){await engine.close();server?.close()}
  }
}
export async function start(page){
  await page.locator('#admit [data-cmd=start]').click()
  await page.waitForFunction(()=>game.playing&&!game.transition&&game.stage.frames>0)
}
// Observe the real graph after its compressor. Keep a source ledger to
// distinguish a louder sound from two copies of the same recording.
export async function hear(page){
  await page.evaluate(async()=>{
    window.ward=(await import('./app/audio.js')).audio
    window.played=[];window.sounding=new Set()
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      const name=Object.keys(ward).find(k=>ward[k]===this.buffer)
      played.push([name,args[1]||0,args[2]])
      sounding.add(this)
      this.addEventListener('ended',()=>sounding.delete(this))
      return start.apply(this,args)
    }
    window.copies=key=>[...sounding].filter(s=>s.buffer===ward[key]).length
    window.peak=async()=>{
      const meter=ward.ctx.createAnalyser()
      meter.fftSize=8192
      ward.output.connect(meter)
      const signal=new Float32Array(meter.fftSize)
      let top=0
      for(let i=0;i<6;i++){
        await new Promise(done=>setTimeout(done,55))
        meter.getFloatTimeDomainData(signal)
        for(const v of signal)top=Math.max(top,Math.abs(v))
      }
      ward.output.disconnect(meter)
      return top
    }
  })
}
export async function touchInput(page){
  const cdp=await page.context().newCDPSession(page)
  let point,pressed=false
  const send=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pressed?[{...point,id:1}]:[]})
  return {
    async move(x,y){point={x,y};if(pressed)await send('touchMove')},
    async down(){pressed=true;await send('touchStart')},
    async up(){pressed=false;await send('touchEnd')}
  }
}

const iwer=readFileSync(new URL('../node_modules/iwer/build/iwer.min.js',import.meta.url),'utf8')
// The controller and hand profiles emulate the API surface. They say nothing
// about the tracking accuracy, thermal budget or comfort on a physical device.
function runtime(kind){
  const android=kind==='Android XR'
  const cfg=android?{
    name:kind,supportedSessionModes:['inline','immersive-vr','immersive-ar'],
    supportedFeatures:['viewer','local','local-floor','unbounded','hand-tracking','layers','hit-test'],
    supportedFrameRates:[],internalNominalFrameRate:72,isSystemKeyboardSupported:true,
    environmentBlendModes:{'immersive-vr':'opaque','immersive-ar':'alpha-blend'},interactionMode:'world-space',
    userAgent:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'
  }:{...IWER.metaQuest3,name:kind}
  const d=window.device=new IWER.XRDevice(cfg)
  d.installRuntime({forceInstall:true})
  d.position.set(0,1.6,0)
  d.quaternion.set(-Math.sin(.24),0,0,Math.cos(.24))
  if(android){
    d.primaryInputMode='hand'
    for(const h of Object.values(d.hands)){
      h.inputSource.profiles.splice(0,9,'generic-hand-select-grasp','generic-hand-select','generic-hand','generic-trigger-squeeze')
    }
    for(const key of ['frameRate','supportedFrameRates','updateTargetFrameRate'])delete XRSession.prototype[key]
    Object.defineProperty(navigator,'userAgentData',{value:{getHighEntropyValues:async()=>({formFactors:['Desktop','XR']})},configurable:true})
  }
  const actor=side=>d.primaryInputMode==='hand'?d.hands[side]:d.controllers[side]
  window.pose=(x,y,z,tilt=0,side='right')=>{
    const a=actor(side)
    a.position.set(x,y,z)
    a.quaternion.set(-Math.sin(tilt/2),0,0,Math.cos(tilt/2))
  }
  // Pointing from afar, with the ray landing on this spot of the table.
  window.aim=(x,z,side='right')=>{const a=game.stage.sim.state;pose(a[60]+x,a[61]+.26,a[62]+z+.21,Math.PI/4,side)}
  window.press=(value,key='trigger',side='right')=>{
    if(d.primaryInputMode==='hand')actor(side).updatePinchValue(value)
    else actor(side).updateButtonValue(key,value)
  }
  window.onBoard=(cmd,val,side='right')=>{
    const b=game.xr.board.buttons.find(b=>b.cmd===cmd&&(val===undefined||b.val===val))
    if(!b)throw Error('Missing button '+cmd+' on '+game.xr.mode)
    const a=game.stage.sim.state
    pose(a[352]+((b.x+b.w/2)/1248-.5)*a[355],a[353]+(.5-(b.y+b.h/2)/612)*a[356],a[354]+.3,0,side)
  }
  window.atGuide=()=>{const s=game.stage.sim.state;aim(s[64],s[66])}
  window.tick=(n=1)=>new Promise(done=>{
    const xr=game.xr,at=xr?.frames+n
    const look=()=>!game.xr||game.xr!==xr||xr.frames>=at?done():setTimeout(look,6)
    look()
  })
  window.until=async(test,what='',seconds=12)=>{
    const end=performance.now()+seconds*1000
    while(!test()){
      if(performance.now()>end){const a=game.stage.sim.state;throw Error('Waited for '+(what||test)+' at lesson '+a[348]+', step '+a[16]+', tools '+a[52]+' '+a[53]+', page '+game.xr?.mode)}
      await tick()
    }
  }
  // Move a hand until its pinch, its fingertip or the tip of its tool is there.
  window.seek=async(side,goal,{tip=false,finger=false,near=.012,step=.11,stop,limit=60}={})=>{
    const i=side==='left'?0:1
    for(let n=0;n<limit&&!stop?.();n++){
      const a=game.stage.sim.state,to=typeof goal==='function'?goal():goal
      const now=tip?[a[60]+a[73+i*3],a[61]+a[74+i*3],a[62]+a[75+i*3]]:[...a.slice((finger?374:368)+3*i,(finger?377:371)+3*i)]
      const d=to.map((v,k)=>v-now[k]),l=Math.hypot(...d)
      if(l<near)return
      const p=actor(side).position,k=Math.min(tip?.6:1,step/l)
      p.set(p.x+d[0]*k,p.y+d[1]*k,p.z+d[2]*k)
      await tick(1)
    }
  }
  window.spot=(x,y,z)=>{const a=game.stage.sim.state;return [a[60]+x,a[61]+y,a[62]+z]}
  window.squeeze=async(value,side='right')=>{press(value,'squeeze',side);await tick(3)}
  window.stick=(x,y,side='left')=>d.controllers[side].updateAxes('thumbstick',x,y)
  window.read=key=>game.stage.sim.get(key)
}
export const headset=(kind='Meta Quest 3')=>iwer+';('+runtime.toString()+')('+JSON.stringify(kind)+');'
// Someone who has done orientation, optionally one who prefers to point from afar.
export const veteran=(page,settings={})=>page.evaluate(settings=>{
  game.save.data.oriented=true
  Object.assign(game.save.data.settings,settings)
  game.lobby.refresh?.()
},settings)
export async function enter(page){
  await page.getByRole('button',{name:'Start in VR'}).click()
  // Software rendering takes a quarter of a second per stereo frame. Drawing
  // every sixth one, or fewer on a small build machine, still runs the whole renderer, and leaves the game a playable rate.
  await page.evaluate(every=>{
    const draw=game.stage.draw;let n=0
    game.stage.draw=function(...a){if(!(n++%every))draw.apply(this,a)}
  },process.env.CI?24:6)
  await page.waitForFunction(()=>game.xr?.frames>=4,null,{polling:40,timeout:35000})
}
export async function frames(page,n=3){
  const seq=await page.evaluate(()=>game.xr.frames)
  await page.waitForFunction(seq=>game.xr?.frames>=seq,seq+n,{polling:45})
}
export async function tap(page,cmd,val,hand='right'){
  await page.evaluate(([cmd,id,h])=>onBoard(cmd,id===null?undefined:id,h),[cmd,val??null,hand])
  await frames(page)
  await page.evaluate(h=>press(1,'trigger',h),hand)
  await frames(page,2)
  await page.evaluate(h=>press(0,'trigger',h),hand)
  await frames(page)
}
