// Test and film driver. Sends ordinary pose, tool and station commands to a
// running game. Reads the same aim and progress words as the HUD.
import {actions} from '../web/app/catalog.js'
const lerp=(a,b,f)=>a.map((v,i)=>v+f*(b[i]-v))
const response=[0,4,4,5,4,2,4,7,6,6,1,6]

export function pilot(s,rate=60,capture=null){
  let t=0
  const main=s.settings.left?0:1
  const guide=()=>Array.from(s.state.slice(64,67))
  const step=(p,held=false,n=1)=>{
    for(let i=0;i<n;i++){
      s.point(main,...p,held)
      t+=1/rate
      s.flat(t,1/rate,16/9)
      capture?.(s,t)
    }
  }
  const frames=sec=>Math.max(1,Math.round(sec*rate))
  function task(){
    const a=s.get('action'),id=s.get('progress')
    const active=()=>s.get('progress')===id&&s.get('result')===0
    const count=s.get('nodes')
    const path=Array.from({length:count},(_,i)=>Array.from(s.state.slice(80+i*3,83+i*3)))
    const tool=actions[a].tool
    while(s.state[400]&&!s.get('result')){
      // The patient has stopped, or got up. Either way, hit them.
      const p=s.state[400]===2?[0,.05,-.40]:[0,.05,0]
      step(p,true,frames(.1));step(p,false,frames(.12))
    }
    if(s.get('incident')){
      const key=response[s.get('incident')]
      if(key===7){
        s.tool(main,6)
        step([-.21,.075,.12],true,frames(.69))
        step([-.21,.075,.12])
      }else s.station(key)
    }
    s.tool(main,tool)
    const first=guide()
    step(first,false,frames(.085))
    if([2,12,15,16].includes(a)){
      step(first,true,frames(.14))
      const final=path[1]
      const length=frames(.41)
      for(let j=1;j<=length;j++)step(lerp(first,final,j/length),true)
      step(final)
    }else if([1,7,17].includes(a)){
      for(const p of path)if(active()){
        step(p,true,frames(.062))
        step(p,false,frames(.08))
      }
    }else if([5,6].includes(a)){
      for(const [i,p] of path.entries())if(active()){
        for(let j=0;j<frames(1.55)&&active()&&s.get('node')<=i;j++)step(p,true)
        step(p,false,frames(a===5?.48:.07))
      }
    }else if(a===9){
      step(first,true,frames(.886))
      step(first)
    }else{
      step(first,true,frames(.068))
      let p=first
      for(const q of path.slice(1)){
        const n=frames(a===4?.153:.114)
        for(let i=1;i<=n&&active();i++)step(lerp(p,q,i/n),true)
        p=q
      }
      step(p)
    }
    step(guide(),false,frames(.055))
    if(s.get('progress')!==id+1){
      throw Error('Case '+s.options.id+', mode '+s.options.mode+', action '+a+', progress '+id+
        ', node '+s.get('node')+', result '+s.get('result')+', incident '+s.get('incident')+', message '+s.get('message'))
    }
  }
  return {step,task,guide,get elapsed(){return t}}
}
