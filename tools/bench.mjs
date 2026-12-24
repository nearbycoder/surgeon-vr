// Headless Wasm CPU workload with actual Blood XR packets, draw lists and
// streaming mesh copies. No GPU, audio, compositor or browser timings here.
import {readFileSync} from 'node:fs'
import {cpus} from 'node:os'
import {fileURLToPath} from 'node:url'
import {Simulation} from '../dist/app/sim.js'
import * as abi from '../dist/bxr/host/abi.js'

export function compiled(){
  return new WebAssembly.Module(readFileSync(new URL('../dist/vital.wasm',import.meta.url)))
}

export class MeshCounter {
  upload=0
  static=0
  meshes=0
  setMesh(id,v,i){this.static+=(v.length+i.length)*4;this.meshes++}
  setMaterials(){}
  streamMesh(id,v,n,i,m){this.upload+=(n+m)*4}
}

export function stereoFrame(s,t) {
  const p=s.x.input,e=s.camera
  // Aim a pair of tracked controllers at the tissue from a seated position.
  e.automatic=false
  e.target=[0,1.24,-.54];e.distance=Math.hypot(.36,.54)
  e.pitch=Math.atan2(.36,.54);e.span=e.distance;e.minWidth=0
  e.write(p,1,s.settings)
  p[abi.IN_MODE]=abi.MODE_VR
  p[abi.IN_DEVICE]=abi.DEVICE_QUEST
  p[abi.IN_VIEW_COUNT]=2
  p[abi.IN_REFRESH_HZ]=90
  p[abi.IN_VIEWS+12]=.032
  p[abi.IN_VIEWS+abi.VIEW_STRIDE+12]=-.032
  for(let i=0;i<2;i++){
    const j=abi.IN_HANDS+i*abi.HAND_STRIDE
    p[j+abi.HAND_KIND]=abi.HAND_CONTROLLER
    p[j+abi.HAND_TRACKED]=abi.TRACKED_GRIP|abi.TRACKED_AIM
    p[j+abi.HAND_TRIGGER]=Number(t%.81>.06)
    const x=(i?1:-1)*(.082+.044*Math.sin(4*t)),z=-.39+.14*Math.cos(6.2*t+i)
    p.set([x,1.451,z,-.38268344,0,0,.92387950],j+abi.HAND_GRIP)
    p.copyWithin(j+abi.HAND_AIM,j+abi.HAND_GRIP,j+abi.HAND_GRIP+7)
  }
}

const rounded=x=>Math.round(x*1000)/1000
export function run(module,quality=1,count=900,vr=true){
  const start=performance.now()
  const s=new Simulation(module,{mode:2,id:34,seed:12345,settings:{quality,gore:2,guide:true}})
  const r=new MeshCounter()
  s.flat(0,0)
  s.x.sync(r);s.refresh()
  s.tool(0,0);s.tool(1,4)
  const startup=performance.now()-start
  const x=s.x,durations=[],peak={draws:0,triangles:0,instances:0,active:0,stains:0,streamKiB:0}
  let base=0
  try{
    for(let i=0;i<count+180;i++){
      const t=i/90
      if(i%320===220)s.sandbox(5,9)
      r.upload=0
      const a=performance.now()
      if(vr){stereoFrame(s,t);s.frame(t,1/90)}
      else{
        for(let h=0;h<2;h++)s.point(h,(h?1:-1)*(.082+.044*Math.sin(4*t)),.061,.14*Math.cos(6.2*t+h),t%.81>.06)
        s.flat(t,1/90)
      }
      x.sync(r);s.refresh()
      const elapsed=performance.now()-a
      if(i===179)base=x.buffer.byteLength
      if(i<180)continue
      durations.push(elapsed)
      peak.draws=Math.max(peak.draws,x.out[abi.OUT_DRAWS])
      peak.triangles=Math.max(peak.triangles,x.out[abi.OUT_TRIANGLES])
      peak.instances=Math.max(peak.instances,x.out[abi.OUT_INSTANCES])
      peak.streamKiB=Math.max(peak.streamKiB,r.upload/1024)
      peak.active=Math.max(peak.active,s.get('active'))
      peak.stains=Math.max(peak.stains,s.get('wet'))
    }
    peak.streamKiB=Math.round(peak.streamKiB)
    durations.sort((a,b)=>a-b)
    const p=f=>rounded(durations[Math.floor(count*f)])
    return {scenario:vr?'stereo':'flat',quality,frames:count,startupMs:Math.round(startup),
      p50Ms:p(.50),p95Ms:p(.95),p99Ms:p(.99),peak,
      staticMiB:rounded(r.static/1048576),wasmMiB:rounded(x.buffer.byteLength/1048576),
      growthKiB:(x.buffer.byteLength-base)/1024,totalDrops:s.get('drops')}
  }finally{s.free()}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const module=compiled()
  console.log(cpus()[0].model,process.version)
  console.log('Simulation and draw list CPU only. Counts are per frame, excluding compositor and GPU.')
  for(const [q,vr] of [[0,true],[1,true],[2,true],[1,false]]){
    console.log(JSON.stringify(run(module,q,Number(process.env.FRAMES)||900,vr)))
  }
}
