// A headless surgeon with two real hands. Feeds head, controller or finger-joint
// poses to the game and reads back what a player would see. No pointers, no menus.
import {actions} from '../web/app/catalog.js'
import * as abi from '../vendor/blood-xr/host/abi.js'

const add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),sub=(a,b)=>a.map((v,i)=>v-b[i]),len=a=>Math.hypot(...a)
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const spin=([x,y,z,w],[a,b,c])=>{
  const u=[2*(y*c-z*b),2*(z*a-x*c),2*(x*b-y*a)]
  return [a+w*u[0]+y*u[2]-z*u[1],b+w*u[1]+z*u[0]-x*u[2],c+w*u[2]+x*u[1]-y*u[0]]
}
const tilt=t=>[-Math.sin(t/2),0,0,Math.cos(t/2)]
const response=[0,4,4,0,4,2,4,7,6,9,1,6]
const BARE=15

export class Hands{
  constructor(s,{fingers=false,rate=72,eye=1.25,capture=null}={}){
    this.s=s;this.fingers=fingers;this.rate=rate;this.eye=eye;this.capture=capture
    this.t=0;this.frames=0
    // How far down the head is tipped, in radians.
    this.look=.588
    s.xr=true;s.commands[14]=1
    this.hand=[-1,1].map(k=>({at:[k*.24,eye-.42,-.24],q:tilt(.5),grab:0,trigger:0,menu:0,flat:false,point:false,last:null}))
    this.run(3)
  }
  // Wasm memory can grow in the middle of a step, which replaces the state array.
  get a(){return this.live??=new Proxy({},{get:(_,k)=>k==='slice'?(...r)=>this.s.state.slice(...r):this.s.state[k]})}
  get main(){return this.s.settings.left?0:1}
  world(x,y,z){const a=this.a;return [a[60]+x,a[61]+y,a[62]+z]}
  pose(p,j,at,q){p.set(at,j);p.set(q,j+3)}
  frame(){
    const s=this.s,p=s.x.input,c=s.camera,dt=1/this.rate
    c.automatic=false;c.target=[0,this.eye-.54*Math.tan(this.look),-.54];c.distance=.54/Math.cos(this.look);c.pitch=this.look
    c.span=c.distance;c.minWidth=0;c.write(p,1,s.settings)
    p[abi.IN_MODE]=abi.MODE_VR;p[abi.IN_DEVICE]=abi.DEVICE_QUEST;p[abi.IN_VIEW_COUNT]=2;p[abi.IN_REFRESH_HZ]=this.rate
    this.hand.forEach((h,i)=>{
      const j=abi.IN_HANDS+i*abi.HAND_STRIDE
      if(h.connected===false){p.fill(0,j,j+abi.HAND_STRIDE);h.last=null;return}
      this.pose(p,j+abi.HAND_GRIP,h.at,h.q)
      if(h.last)p.set(sub(h.at,h.last).map(v=>v*this.rate),j+abi.HAND_LINEAR_VEL)
      h.last=[...h.at]
      if(this.fingers)this.joints(p,j,h,i?1:-1)
      else{
        p[j+abi.HAND_KIND]=abi.HAND_CONTROLLER;p[j+abi.HAND_TRACKED]=h.tracked??(abi.TRACKED_GRIP|abi.TRACKED_AIM)
        p[j+abi.HAND_TRIGGER]=h.trigger;p[j+abi.HAND_SQUEEZE]=h.point?1:h.grab
        p[j+abi.HAND_BUTTONS]=(h.menu?abi.BTN_SECONDARY:0)|(h.primary?abi.BTN_PRIMARY:0)
        const stick=i?this.turnStick:this.stick
        if(stick){p[j+abi.HAND_STICK_X]=stick[0];p[j+abi.HAND_STICK_Y]=stick[1]}
        p.copyWithin(j+abi.HAND_AIM,j+abi.HAND_GRIP,j+abi.HAND_GRIP+7)
      }
    })
    if(this.pointer){
      const {side,at,q}=this.pointer
      p[abi.IN_POINTERS]=side?abi.POINTER_RIGHT:abi.POINTER_LEFT
      this.pose(p,abi.IN_POINTERS+1,at,q)
    }
    this.t+=dt;this.frames++
    s.frame(this.t,dt)
    this.capture?.(s,this)
  }
  // The same synthetic hand Blood XR tests its own gesture recognizer with.
  joints(p,j,h,side){
    p[j+abi.HAND_KIND]=abi.HAND_TRACKED_HAND;p[j+abi.HAND_TRACKED]=abi.TRACKED_GRIP|abi.TRACKED_JOINTS
    if(h.sign){this.signing(p,j,h,side);return}
    const shut=h.grab||h.trigger
    const index=h.flat?0:h.point?.02:.4,rest=h.flat?0:h.point?.95:.3,gap=h.flat?.8:shut?.08:.6
    // For the menu the fingers point up and the palm faces the player.
    const q=h.menu?[0,Math.SQRT1_2,-Math.SQRT1_2,0]:h.q
    const put=(k,v)=>{const at=j+abi.HAND_JOINTS+k*abi.JOINT_STRIDE;this.pose(p,at,add(h.at,spin(q,[v[0]*side,v[1],v[2]])),q);p[at+7]=.008}
    const flat=h.flat||h.menu
    put(0,[0,0,0])
    let tip
    ;[-.03,0,.02,.04].forEach((x,i)=>{
      const curl=flat?0:i?rest:index,first=5+i*5
      let v=[x,0,-.095],angle=0
      put(first,[x,0,-.03]);put(first+1,v)
      ;[[1.4,.045],[1.7,.027],[.8,.022]].forEach(([bend,length],k)=>{
        angle+=bend*curl;v=add(v,[0,-Math.sin(angle)*length,-Math.cos(angle)*length]);put(first+2+k,v)
      })
      if(!i)tip=v
    })
    const base=[-.03,-.01,-.02],end=flat?[-.075,-.01,-.09]:add(tip,[0,-gap*.095,0])
    for(let k=0;k<4;k++)put(1+k,lerp(base,end,k/3))
  }
  // An L or a raised thumb: how curled the index and the rest are, and how far out the thumb is.
  signing(p,j,h,side){
    const {index,rest,thumb,q}=h.sign
    const put=(k,v)=>{const at=j+abi.HAND_JOINTS+k*abi.JOINT_STRIDE;this.pose(p,at,add(h.at,spin(q,[v[0]*side,v[1],v[2]])),q);p[at+7]=.008}
    put(0,[0,0,0])
    ;[-.03,0,.02,.04].forEach((x,i)=>{
      let v=[x,0,-.095],angle=0
      put(5+i*5,[x,0,-.03]);put(6+i*5,v)
      ;[[1.4,.045],[1.7,.027],[.8,.022]].forEach(([bend,length],k)=>{
        angle+=bend*(i?rest:index);v=add(v,[0,-Math.sin(angle)*length,-Math.cos(angle)*length]);put(7+i*5+k,v)
      })
    })
    const end=lerp([-.022,-.03,-.085],[-.115,0,-.05],thumb)
    for(let k=0;k<4;k++)put(1+k,lerp([-.02,-.01,-.02],end,k/3))
  }
  // Ease a hand from one sign to another, the way fingers move.
  shape(i,to,seconds=.2){
    const h=this.hand[i],from=h.sign||{index:.25,rest:.3,thumb:.1,q:to.q},n=Math.round(seconds*this.rate)
    for(let k=1;k<=n;k++){
      const t=k/n,u=t*t*(3-2*t)
      h.sign={index:from.index+(to.index-from.index)*u,rest:from.rest+(to.rest-from.rest)*u,thumb:from.thumb+(to.thumb-from.thumb)*u,q:to.q}
      this.frame()
    }
  }
  // Palm inward, thumb on top. Points along yaw and pitch, rolled clockwise by roll.
  upright(i,yaw,pitch,roll=0){
    const mul=([x,y,z,w],[a,b,c,d])=>[w*a+x*d+y*c-z*b,w*b-x*c+y*d+z*a,w*c+x*b-y*a+z*d,w*d-x*a-y*b-z*c]
    const about=(axis,t)=>[0,1,2].map(k=>k===axis?Math.sin(t/2):0).concat(Math.cos(t/2))
    return mul(mul(about(1,yaw),about(0,pitch)),about(2,-(i?1:-1)*Math.PI/2-roll))
  }
  // Bare hands have no stick. Make an L, point it at the floor and close the hand.
  leap(x,z,i=1-this.main){
    const h=this.hand[i],a=this.a,back=[...h.at]
    this.reach(i,add(this.world(i?.34:-.34,.30,.32),[a[387]-a[60],0,a[388]-a[62]-.455]),{near:.03,speed:2})
    let yaw=0,pitch=0
    for(let n=0;n<12;n++){
      const tip=[...a.slice(374+3*i,377+3*i)],dx=x-tip[0],dz=z-tip[2],far=Math.hypot(dx,dz)
      yaw=Math.atan2(-dx,-dz)
      let best=9
      for(let t=-1.35;t<.4;t+=.01){
        const up=7*Math.sin(t),time=(up+Math.sqrt(up*up+19.6*tip[1]))/9.8,miss=Math.abs(7*Math.cos(t)*time-far)
        if(miss<best){best=miss;pitch=t}
      }
      this.shape(i,{index:0,rest:1,thumb:1,q:this.upright(i,yaw,pitch)},n?.05:.25)
    }
    this.run(Math.round(.3*this.rate))
    this.shape(i,{index:1,rest:1,thumb:0,q:this.upright(i,yaw,pitch)},.12);this.run(10)
    h.sign=null;h.at=back;this.run(20)
  }
  // Raise a thumb, then lean it to turn that way.
  lean(way,i=1-this.main){
    const h=this.hand[i],back=[...h.at],a=this.a
    this.reach(i,add(this.world(i?.34:-.34,.30,.32),[a[387]-a[60],0,a[388]-a[62]-.455]),{near:.03,speed:2})
    this.shape(i,{index:1,rest:1,thumb:1,q:this.upright(i,0,0)},.2);this.run(Math.round(.3*this.rate))
    this.shape(i,{index:1,rest:1,thumb:1,q:this.upright(i,0,0,way*.9)},.15);this.run(12)
    h.sign=null;h.at=back;this.run(12)
  }
  run(n=1){for(let i=0;i<n;i++)this.frame()}
  wait(test,seconds=5,what='condition'){
    for(let i=0;i<seconds*this.rate;i++){if(test())return;this.frame()}
    throw Error('Gave up waiting for '+what+'. '+this.report())
  }
  report(){
    const a=this.a
    return 'lesson '+a[348]+', case '+this.s.options.id+', action '+a[18]+', step '+a[16]+'/'+a[17]+', node '+a[21]+'/'+a[22]+', tools '+a[52]+' '+a[53]+
      ', offered '+a[357]+', incident '+a[11]+', result '+a[10]+', message '+a[24]+', cargo '+a[56]+' '+a[57]+', guide '+[a[64],a[65],a[66]].map(v=>v.toFixed(3))+
      ', tips '+[...a.slice(73,79)].map(v=>v.toFixed(3))+', t '+this.t.toFixed(1)
  }
  pinch(i){return [...this.a.slice(368+3*i,371+3*i)]}
  tip(i){const a=this.a;return this.world(a[73+3*i],a[74+3*i],a[75+3*i])}
  // Move until the pinch, or the held tool's tip, is where it should be.
  reach(i,goal,{tip=false,finger=false,speed=1.1,near=.005,stop=null,limit=3}={}){
    // Instruments have weight and lag the hand, so close in gently like a person would.
    const h=this.hand[i],most=speed/this.rate,gain=1-Math.exp(-(tip?11:16)/this.rate)
    let calm=0
    for(let k=0;k<limit*this.rate;k++){
      const d=sub(typeof goal==='function'?goal():goal,tip?this.tip(i):finger?[...this.a.slice(374+3*i,377+3*i)]:this.pinch(i)),l=len(d)
      calm=l<near?calm+1:0
      if(calm>(near<.01?3:0)||stop?.())return
      if(l>1.6)throw Error('A hand has lost its tool. '+this.report())
      h.at=add(h.at,d,Math.min(gain,most/l))
      this.frame()
    }
  }
  hold(i,on){this.hand[i].grab=Number(on);this.run(this.fingers?6:2)}
  release(i){
    if(this.a[52+i]===BARE)return
    const h=this.hand[i]
    if(this.fingers){h.grab=h.trigger=0;h.flat=true;this.wait(()=>this.a[52+i]===BARE,2.5,'the tool to leave an open hand');h.flat=false;this.run(4)}
    else{this.hold(i,true);this.hold(i,false)}
    if(this.a[52+i]!==BARE)throw Error('Could not let go. '+this.report())
  }
  away(i){this.reach(i,this.world(i?.30:-.30,.30,.24),{near:.03,speed:2})}
  take(i=this.main){
    // A flood can start between one look and the next. She only passes tools once it is dealt with.
    const flood=()=>this.a[11]===7&&this.a[52+i]===6
    this.wait(()=>this.a[357]!==99||flood(),4,'the nurse')
    if(flood()){this.fix();this.wait(()=>this.a[357]!==99,4,'the nurse again')}
    const tool=this.a[357]
    // The arm is still on its way, so follow the handle rather than where it was.
    this.reach(i,()=>[...this.a.slice(358,361)],{near:.02,speed:1.6})
    this.hold(i,true);this.hold(i,false)
    if(this.a[52+i]!==tool)throw Error('Could not take '+tool+'. '+this.report())
  }
  // Push a switch with the end of the index finger.
  push(id,i=1){
    const x=[0,-.453,-.374,-.295,.295,.374,.453][id],a=this.a,h=this.hand[i]
    const top=this.world(x,.048+a[380],-.331+a[381])
    h.point=true;this.run(8)
    this.reach(i,add(top,[0,.07,0]),{finger:true,speed:2,near:.008})
    this.reach(i,add(top,[0,-.012,0]),{finger:true,speed:.5,stop:()=>this.fixed?.()})
    h.point=false
    this.reach(i,add(this.pinch(i),[0,.12,.05]),{speed:2,near:.02})
  }
  fix(){
    const id=this.a[11],key=response[id]
    if(!id)return
    this.fixed=()=>this.a[11]!==id
    // Nearest hand, unless it's the one with the knife in it.
    const side=Number(key>3),free=this.a[52+side]===BARE?side:1-side
    if(id===3){this.run(4);this.take();return}
    if(key===7){const i=this.main;if(this.a[52+i]!==6)this.take();this.reach(i,this.world(0,.05,.05),{tip:true});this.wait(this.fixed,4,'the flood');return}
    if(key===9){
      const p=this.world(0,.24,-.273)
      this.reach(free,add(p,[.34,0,0]),{speed:2,near:.03})
      this.reach(free,add(p,[-.2,0,0]),{speed:2.4,stop:this.fixed})
      return
    }
    this.push(key,free)
  }
  // A fingertip on a burst artery, for as long as it takes. Whichever hand is empty.
  plug(){
    const a=this.a
    if(!a[405])return false
    const i=a[52+1-this.main]===BARE?1-this.main:this.main
    if(a[52+i]!==BARE)this.release(i)
    this.reach(i,()=>this.world(a[406],a[407]+.01,a[408]),{near:.012,speed:1.6,stop:()=>!a[405]})
    this.wait(()=>!a[405],3,'the artery to close')
    this.away(i)
    return true
  }
  // Fists. On the chest of anyone who has stopped, or the head of anyone who has started.
  pound(){
    const a=this.a,i=a[52+this.main]===BARE?this.main:1-this.main
    if(!a[400])return false
    for(let k=0;k<24&&a[400]&&!a[10];k++){
      const p=a[400]===2?[0,.10,-.38]:[0,.06,.02]
      this.reach(i,this.world(p[0],p[1]+.20,p[2]),{near:.02,speed:1.8})
      this.run(3)
      this.reach(i,this.world(p[0],p[1]-.04,p[2]),{near:.03,speed:1.5})
    }
    this.away(i)
    return true
  }
  // One step of the chart, the way a person would do it.
  step(again=true){
    const a=this.a,act=a[18],id=a[16],m=this.main,o=1-m
    const live=()=>a[16]===id&&!a[10]
    const path=Array.from({length:a[22]},(_,i)=>[...a.slice(80+3*i,83+3*i)])
    const guide=()=>[a[64],a[65],a[66]]
    if(a[400])this.pound()
    if(a[11])this.fix()
    if(a[405])this.plug()
    if([2,12,15,16].includes(act)){
      this.release(m)
      for(let k=0;k<3&&live();k++){
        this.reach(m,this.world(...guide()),{near:.008});this.hold(m,true)
        const goal=path[1]
        this.reach(m,add(this.pinch(m),[0,.09,0]),{speed:.6})
        this.reach(m,this.world(goal[0],goal[1]+.05,goal[2]),{near:.012});this.run(4);this.hold(m,false);this.run(6)
      }
    }else if(act===3){
      this.release(m);this.release(o)
      for(let k=0;k<3&&live();k++){
        this.reach(o,this.world(o?.03:-.03,.06,.02));this.reach(m,this.world(m?.03:-.03,.06,-.02))
        this.hand[o].grab=1;this.hold(m,true)
        for(let j=0;j<this.rate&&live();j++){for(const i of [0,1])this.hand[i].at=add(this.hand[i].at,[(i?1:-1)*.0035,.0004,0]);this.frame()}
        this.hand[o].grab=0;this.hold(m,false)
      }
      this.away(o)
    }else{
      const tool=actions[act].tool
      if(a[52+m]!==tool)this.take(m)
      const h=this.hand[m],pull=on=>{h.trigger=Number(on)}
      const touch=[0,8,6,10,11].includes(tool)
      const at=(p,y=.058)=>this.world(p[0],y,p[2])
      this.reach(m,at(guide(),.13),{tip:true,speed:1.6})
      if([1,7,17].includes(act))for(const p of path){
        if(!live())break
        this.reach(m,at(p),{tip:true});pull(1);this.run(6);pull(0);this.run(6)
      }else if([5,6].includes(act))for(const [i,p] of path.entries()){
        if(!live())break
        this.reach(m,at(p),{tip:true})
        if(!touch)pull(1)
        for(let k=0;k<4*this.rate&&live()&&a[21]<=i;k++)this.reach(m,at(p),{tip:true,limit:.05}),this.frame()
        pull(0);this.reach(m,at(p,.14),{tip:true});this.run(act===5?this.rate*.4:2)
      }else if(act===9){
        this.reach(m,at(guide()),{tip:true});pull(1)
        this.wait(()=>a[23]>.55||!live(),4,'the charge');pull(0);this.run(8)
      }else{
        this.reach(m,at(path[0]),{tip:true});if(!touch)pull(1)
        this.run(4)
        for(let j=0;j<path.length*3&&live();j++){
          const n=a[21]
          this.reach(m,at(guide()),{tip:true,near:.006,speed:.75,stop:()=>!live()||a[21]!==n,limit:1.2})
        }
        pull(0)
      }
      if(!a[10])this.reach(m,add(this.pinch(m),[0,.09,.03]),{speed:1.6,near:.02})
    }
    this.run(4)
    // Trouble may have locked the tools halfway through. Nobody finishes on the first try every time.
    if(a[16]===id&&!a[10]&&again)return this.step(false)
    if(a[16]===id&&!a[10])throw Error('Stuck. '+this.report())
  }
  menu(i=1-this.main){
    const h=this.hand[i],face=[h.at[0]*.35,this.eye-.03,-.36],back=[...h.at]
    if(this.fingers){h.at=face;h.menu=1;this.run(this.rate);h.menu=0;h.at=back;this.run(12)}
    else{h.menu=1;this.run(3);h.menu=0;this.run(3)}
  }
  // Take the rail and move the table by this much.
  lift(up,back=0,i=this.main){
    const rail=[0,-.015,.350]
    this.reach(i,add(this.world(...rail),[0,.07,.05]),{near:.02,speed:2})
    this.reach(i,()=>this.world(...rail),{near:.01});this.hold(i,true)
    const goal=add(this.pinch(i),[0,up,back])
    this.reach(i,goal,{near:.006,speed:.6});this.hold(i,false)
    this.reach(i,add(this.pinch(i),[0,.14,.04]),{near:.02,speed:2})
  }
  // Walk there on the left stick. The real head stays on the stool; the rig moves.
  stroll(x,z,{limit=12,near=.2}={}){
    const a=this.a
    let k=0
    for(;k<limit*this.rate;k++){
      const d=[x-a[387],z-a[388]],l=Math.hypot(...d)
      if(l<near)break
      this.stick=[d[0]/l,d[1]/l].map(v=>v*Math.min(1,.4+l))
      this.frame()
    }
    this.stick=null
    if(k===limit*this.rate)throw Error('Walked into something at '+[a[387],a[388]].map(v=>v.toFixed(2))+' on the way to '+[x,z])
    this.run(3)
  }
  // The same, by the open floor behind the stool.
  walk(x,z){
    const a=this.a,side=Math.sign(x||a[387])||1
    if(Math.abs(x-a[387])>.3)this.stroll(side*1.4,.05)
    this.stroll(x,z)
  }
  // Orientation, doing only what each lesson asks. Returns the lessons in order.
  orientation({pause,resume,seen=()=>{}}={}){
    const a=this.a,m=this.main,o=1-m,order=[]
    const lesson=id=>{
      this.wait(()=>a[348]===id&&!a[349],6,'lesson '+id)
      order.push(id);seen(id,this)
    }
    const passed=(id,sec=3)=>this.wait(()=>a[348]!==id||a[349]||a[10],sec,'lesson '+id+' to pass')
    const out=()=>{for(const i of [0,1])this.hand[i].point=false;this.reach(o,this.world(o?.18:-.18,.24,-.17),{near:.02});this.reach(m,this.world(m?.18:-.18,.24,-.17),{near:.02})}
    lesson(1);this.reach(m,this.world(m?.2:-.2,.30,.1));this.reach(o,this.world(o?.2:-.2,.30,.1));passed(1)
    lesson(2);out();passed(2)
    lesson(3);this.lift(.05);passed(3)
    lesson(4);this.fixed=()=>a[348]!==4||!!a[349];this.push(4,1);passed(4)
    lesson(5);this.take();passed(5)
    lesson(6);this.step();passed(6)
    lesson(7);this.release(m);passed(7)
    lesson(8);this.step();passed(8)
    lesson(9)
    const at=()=>this.world(a[184],a[185],a[186])
    this.hand[m].point=!this.fingers
    this.reach(m,at,{finger:true,stop:()=>!!a[349],limit:2});this.hand[m].point=false;passed(9)
    lesson(10);this.reach(m,()=>this.world(a[64],a[65],a[66]),{near:.008});this.hold(m,true);passed(10)
    lesson(11);this.reach(m,add(this.pinch(m),[0,.09,0]),{speed:.6})
    this.reach(m,this.world(.369,.09,.024),{near:.012});this.hold(m,false);passed(11)
    lesson(12);this.take();passed(12)
    lesson(13);this.step();passed(13)
    lesson(14);this.fix();passed(14)
    lesson(15);this.menu();pause?.();this.run(6);resume?.();this.menu();passed(15)
    lesson(16)
    const go=(x,z)=>this.fingers?this.leap(x,z):this.walk(x,z)
    this.fingers?go(1.4,.25):go(1.52,-.92);this.wait(()=>a[392],2,'the far mark');go(a[60],a[62]+.455);passed(16)
    lesson(17);this.take();passed(17)
    lesson(18);this.step()
    return order
  }
}
