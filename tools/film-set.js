// The camera, the script and the sound desk for tools/film.mjs. Runs inside the page.
import {game} from '/app/game.js'
import {audio,WardAudio} from '/app/audio.js'
import {Board} from '/app/board.js'
import {Coach,script} from '/app/coach.js'
import {Bedside} from '/app/bedside.js'
import {script as sayings} from '/app/voices.js'
import * as career from '/app/career.js'
import {cases} from '/app/catalog.js'
import {nurse} from '/audio/nurse.js'
import {patients} from '/audio/patients.js'
import * as A from '/bxr/host/abi.js'
import {Hands} from '/hands.mjs'

const FPS=60,W=1920,H=1080,TAN=Math.tan(29*Math.PI/180)
const F={n:0,t:0,roll:false,log:[],captions:[],shots:[],from:0,sheet:false,coach:true,talk:true,skip:[],next:null,left:1e9}
const CUT=Error('cut')
const nap=()=>new Promise(r=>setTimeout(r))

// ---- sound: nothing is heard while filming. Every call is written down and played afterwards.
function wire(reel){
  audio.active=true;audio.volume=1;audio.sounds=audio.patients_=true;audio.unlock=audio.update=()=>{}
  const note=(name,...args)=>{if(F.roll)F.log.push([F.n,name,args.map(a=>a?.length&&typeof a!=='string'?[...a]:a)])}
  audio.play=(...a)=>{if(F.roll)note('play',...a)}
  audio.motor=(i,name,...r)=>{audio.motors[i]=name&&F.roll?{name}:null;note('motor',i,name,...r)}
  audio.tone=on=>{if(on!==!!audio.flat){audio.flat=on;note('tone',on)}}
  audio.band=(...a)=>note('band',...a)
  audio.desk=far=>note('desk',far)
  audio.listen=x=>note('listen',x.input.slice(A.IN_HEAD,A.IN_HEAD+7))
  const line=(name,key,pos,delay,table,text)=>{
    if(!F.roll)return false
    note(name,key,pos,delay)
    const at=F.t+delay,old=F.captions.at(-1)
    if(old&&old.to>at)old.to=Math.max(old.from+.2,at-.05)
    F.captions.push({from:at,to:at+table[key][1]+.25,text})
    return {at,line:table[key]}
  }
  const said=script(),quips=sayings()
  audio.speak=(key,pos,delay=.35)=>{const l=line('speak',key,pos,delay,nurse,said[key]);if(l)audio.talking=l;return !!l}
  audio.groan=(key,pos,delay=0)=>{const l=line('groan',key,pos,delay,patients,quips[key]);if(l)audio.mouth=l;return !!l}
  audio.hush=()=>{if(audio.talking)note('hush');audio.talking=null}
  audio.shush=()=>{if(audio.mouth)note('shush');audio.mouth=null}
  audio.jaw=()=>{
    const m=audio.mouth
    if(!m)return audio.level*=.6
    const t=F.t-m.at,x=reel.getChannelData(0),from=Math.floor((m.line[0]+t)*reel.sampleRate)
    let sum=0
    if(t>0&&t<m.line[1])for(let i=0;i<480;i+=4)sum+=Math.abs(x[from+i]||0)
    return audio.level+=(Math.min(1,sum/120*6.5)-audio.level)*.5
  }
  F.tick=()=>{for(const k of ['talking','mouth'])if(audio[k]&&F.t>audio[k].at+audio[k].line[1])audio[k]=null}
}

// ---- picture
const stage=game.stage,plate=new OffscreenCanvas(W,H),ink=plate.getContext('2d')
let kept=[],first=0
async function flush(){while(kept.length){const some=kept.splice(0,40);await keep(first,some);first+=some.length}}
const read=new FileReaderSync_()
function FileReaderSync_(){const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');this.url=()=>{g.drawImage(plate,0,0);return c.toDataURL('image/jpeg',.94)}}
function expose(){
  if(!F.sheet){kept.push(read.url())}
  else if(F.n%F.every===0)kept.push(read.url())
  F.n++;F.t=F.n/FPS
}
const ease=(t,a,b)=>{t=Math.max(0,Math.min(1,(t-a)/(b-a)));return t*t*(3-2*t)}
// Letters that land.
function words(lines,t,{size=230,y=.5,color='#f4f7f2',x=.5,align='center'}={}){
  const hit=1+.55*Math.pow(1-Math.min(1,t/.11),2),shake=Math.max(0,.24-t)*46
  ink.save();ink.translate(W*x+Math.sin(t*160)*shake,H*y+Math.cos(t*131)*shake);ink.scale(hit,hit);ink.textAlign=align;ink.textBaseline='middle'
  lines.forEach((l,i)=>{const [text,c]=Array.isArray(l)?l:[l,color];ink.font=`${size}px Anton`;ink.shadowColor='#000a';ink.shadowBlur=34;ink.fillStyle=c;ink.fillText(text.toUpperCase(),0,(i-(lines.length-1)/2)*size*1.1)})
  ink.restore()
}
// A card over the last thing seen, held still.
function card(seconds,draw,sound){
  const back=new OffscreenCanvas(W,H).getContext('2d');back.filter='blur(9px) saturate(.6)';back.drawImage(plate,-20,-12,W+40,H+24)
  F.roll=true
  if(sound)sound()
  for(let i=0;i<seconds*FPS;i++){
    const t=i/FPS
    ink.drawImage(back.canvas,0,0);ink.fillStyle='rgba(4,9,10,.78)';ink.fillRect(0,0,W,H)
    draw(t);expose()
  }
  F.roll=false
}
const thud=(id=17,g=1)=>()=>F.log.push([F.n,'play',[id,g]])

const save=career.profile({oriented:true})
for(const c of cases)save.records[c.id]={stars:3,best:1,time:1,count:1}
let host,board,s,h,bed,coach,cam
class Actor extends Hands{
  reach(i,goal,o={}){return super.reach(i,goal,{...o,speed:(o.speed??1.1)*(F.pace||1),limit:(o.limit??3)/(F.pace||1)})}
  // Nobody's hands are ever quite still.
  frame(){
    const keep_=this.hand.map(q=>q.at),t=this.t
    this.hand.forEach((q,i)=>{q.at=q.at.map((v,k)=>v+.0016*Math.sin(t*(1.7+k*.6)+i*2+k)+.0008*Math.sin(t*(4.1+k)+i))})
    try{super.frame()}finally{this.hand.forEach((q,i)=>{const j=keep_[i],a=q.at;q.last=a;q.at=j})}
  }
}
async function open(o,{eye=1.28}={}){
  Object.assign(save.settings,{quality:2,gore:F.gore??2,reduced:false})
  s=await stage.load(o);stage.size()
  Object.assign(stage.canvas.style,{position:'fixed',left:0,top:0,width:W+'px',height:H+'px',zIndex:99});document.body.append(stage.canvas);stage.size()
  bed=new Bedside();coach=new Coach();bed.begin(s)
  host={mode:'play',shown:-9,game:{stage,terminal:false,bedside:bed,save:{data:save}},coach,p:save,offset:0,selectedMode:0,room:0,body:0};board=new Board(host)
  cam={yaw:0,pitch:.46,to:null,eye:[0,eye,-.03],tan:TAN}
  const c=s.camera,write=c.write
  c.write=function(input){
    const t=F.t+h?.t*.2||0,a=s.state
    let goal=[0,.46]
    if(cam.to)goal=cam.to(h)
    else if(h){const m=h.main,x=a[73+3*m],z=a[75+3*m];goal=[Math.max(-.16,Math.min(.16,-x*.32)),.47+Math.max(-.08,Math.min(.08,z*.2))]}
    const k=cam.fast?1:.045
    cam.yaw+=(goal[0]-cam.yaw)*k;cam.pitch+=(goal[1]-cam.pitch)*k
    this.automatic=false;this.minWidth=0;this.distance=1;this.span=cam.tan
    this.yaw=cam.yaw+.006*Math.sin(t*.9);this.pitch=cam.pitch+.005*Math.sin(t*1.3+1)
    const y=this.yaw,p=this.pitch,e=cam.eye
    this.target=[e[0]+.008*Math.sin(t*.7)-Math.sin(y)*Math.cos(p),e[1]+.005*Math.sin(t*1.1)-Math.sin(p),e[2]+.01*Math.sin(t*.53)-Math.cos(y)*Math.cos(p)]
    return write.call(this,input,W/H,s.settings)
  }
  h=null;h=new Actor(s,{rate:FPS,eye,capture});h.look=.5
  return h
}
function capture(){
  if(!F.roll||!h)return
  F.tick()
  bed.patient.quiet=!F.talk
  if(!F.talk)bed.patient.seen=null
  bed.step(s,F.t)
  let key=F.coach&&!s.state[10]?coach.listen(s,F.t,'play'):null
  // She lets the patient finish, and only says what the cut has time for.
  if(key&&!F.skip.includes(key))F.next=key
  key=F.next
  if(key&&(!audio.mouth||/flatline|awake|artery|alarm/.test(key))&&(F.next=null,1))audio.speak(key,[s.state[60]+.55,s.state[61]+.48,s.state[62]-.3])
  board.dirty=true
  if(!F.sheet||F.n%F.every===0){
    if(board.draw(h.t))stage.gl.setTexture(10,board.canvas)
    stage.draw(h.t);ink.drawImage(stage.canvas,0,0,W,H)
  }
  if(F.over)F.over((F.n-F.from)/FPS)
  expose()
  if(--F.left<=0){F.roll=false;throw CUT}
}
function roll(seconds=1e6){
  bed.patient.seen=null;F.left=Math.round(seconds*FPS);F.from=F.n;F.roll=true
}
function cut(){F.roll=false;for(const i of [0,1])if(audio.motors[i])F.log.push([F.n,'motor',[i,null]]);audio.motors=[null,null];F.over=null}
async function act(fn){try{await fn()}catch(e){if(e!==CUT)throw e}cut();await flush();await nap()}

// Some of one step of one patient. Rolls once the tool is where it is wanted.
async function clip(id,step,seconds,{after=0,when=null,eye,to,over,room,talk=false,coach:c=false,seed=9,tan}={}){
  const name='case '+id+' step '+step
  await open(career.options(save,{id,mode:0,seed,...room!==undefined?{room}:{}}),{eye})
  F.coach=c;F.talk=talk
  h.run(30)
  while(s.state[16]<step&&!s.state[10])h.step()
  if(to)cam.to=to
  if(tan)cam.tan=tan
  let n=0,on=false
  const old=h.capture
  h.capture=(...k)=>{if(!on&&(when?when(s.state,h):true)&&n++>=after*FPS){on=true;cam.fast=false;roll(seconds);F.over=over}old(...k)}
  F.shots.push([F.t,name])
  await act(async()=>{h.step();h.run(600)})
  if(!on)note('NEVER ROLLED '+name)
}
export {F,open,act,clip,card,words,roll,cut,thud,save,career,cases,ease}
const state=()=>s.state

const RED='#ff2f42',PALE='#f4f7f2'
const music=(at,from,seconds)=>F.log.push([Math.round(at),'score',[from,seconds]])
// Something goes wrong in the lab, with somebody on the table to see it.
async function trouble(id,event,seconds,{body,room,after=.5,then}={}){
  await open(career.options(save,{id,mode:2,seed:4,room,body}))
  F.coach=true;F.talk=false
  h.run(60);coach.key=coach.prompt(s).key
  F.shots.push([F.t,'event '+event])
  await act(async()=>{s.sandbox(5,event);h.run(4);roll(seconds);h.run(after*FPS);h.fix();if(then)then(h);h.run(600)})
}
// A look around from somewhere else in the room, over a shoulder that is standing up.
async function wander(id,seconds,at,yaw,pitch){
  await open(career.options(save,{id,mode:0,seed:9}),{eye:1.55})
  F.coach=F.talk=false
  h.run(40);h.stroll(...at);h.run(40)
  cam.tan=Math.tan(31*Math.PI/180);cam.fast=true
  let n=0
  cam.to=()=>{const a=s.state,x=a[60]-a[387],z=a[62]-.12-a[388],t=ease(n++/FPS,0,seconds);return [Math.atan2(-x,-z)+yaw[0]+(yaw[1]-yaw[0])*t,pitch[0]+(pitch[1]-pitch[0])*t]}
  F.shots.push([F.t,'room '+id])
  await act(async()=>{h.run(2);n=0;roll(seconds);h.run(600)})
}
const films={
  async trailer(){
    // Bert.
    F.skip=['lesson7','lesson9','lesson11','lesson12','alive','oxygen','blood','sleep']
    await open(career.lesson(save))
    F.coach=true;F.talk=false
    await act(async()=>h.orientation({pause:()=>{s.pause(true);h.run(20)},resume:()=>s.pause(false),seen:(id,p)=>{
      if(id===5){p.reach(0,p.world(-.31,.13,.16),{speed:2,near:.02});p.reach(1,p.world(.31,.13,.16),{speed:2,near:.02});coach.begin();roll();p.run(2.9*FPS)}
      if(id===6)p.run(2.1*FPS)
      if(id===7)cut()
      if(id===8){roll();p.run(2.2*FPS)}
      if(id===9)cut()
      if(id===10){roll();p.run(1.3*FPS)}
      if(id===12)throw CUT
    }}))
    const drop=F.n
    music(drop-6*FPS,0,30.5)
    card(1.3,t=>words([['You’re the',PALE],['surgeon.',PALE]],t,{size:270}),thud(17))
    await flush()
    await clip(22,0,1.7,{after:1.25})
    await clip(28,4,1.45,{when:a=>a[21]+a[23]>.35})
    await clip(10,1,1.9,{after:1.0})
    await clip(31,3,1.4,{when:a=>a[21]>=1})
    await wander(33,2.3,[1.45,-.5],[-.75,.12],[.02,.3])
    card(1.2,t=>words([['That’s the',RED],['emergency.',RED]],t,{size:270}),thud(17))
    await flush()
    await clip(9,1,2.1,{after:.3})
    await trouble(20,9,3.1,{after:1.5})
    await trouble(4,5,2.6,{after:1.4,room:5,body:4})
    // Zib doesn't make it. Then Zib does.
    await open(career.options(save,{id:30,mode:0,seed:9}))
    F.coach=true;F.talk=true
    h.step()
    for(let n=0;n<900&&!s.state[400]&&!s.state[10];n++)h.run(30)
    F.shots.push([F.t,'flatline'])
    await act(async()=>{
      coach.key='';roll();h.run(2.7*FPS)
      const was=h.capture
      h.capture=(...k)=>{if(!s.state[400]&&!F.back)F.back=F.n;was(...k)}
      h.pound();h.capture=was
      h.run(Math.max(0,Math.round(3.3*FPS-(F.n-F.back))))
    })
    F.log.find(e=>e[1]==='score').at(2)[1]=(F.back-(drop-6*FPS))/FPS
    music(F.n-.12*FPS,31.38,4.6)
    F.log.push([F.n,'fade',[.05]])
    card(5,t=>{
      ink.fillStyle='rgba(4,9,10,.55)';ink.fillRect(0,0,W,H)
      words([['Vital',PALE],['Error',RED]],t,{size:330,y:.43})
      ink.globalAlpha=ease(t,.7,1.1);ink.textAlign='center';ink.fillStyle='#d5e1de'
      ink.font='700 46px Barlow';ink.fillText('PLAY FREE IN YOUR BROWSER, OR IN A HEADSET',W/2,H*.845)
      ink.font='27px Plex';ink.fillStyle='#8fa6a3';ink.fillText('nearbycoder.github.io/surgeon-vr   ·   18+',W/2,H*.9)
      ink.globalAlpha=1
      if(t>4.5){ink.fillStyle=`rgba(0,0,0,${ease(t,4.5,5)})`;ink.fillRect(0,0,W,H)}
    })
    await flush()
  }
}
films.uncut=async()=>{
  await open(career.options(save,{id:3,mode:0,seed:9}))
  F.coach=true;F.talk=true;F.pace=.34
  await act(async()=>{roll();h.run(1.8*FPS);while(!s.state[10]){h.step();h.run(.7*FPS)}h.run(3.5*FPS)})
}
// The cover: something held up to the light, and the wall board out of the way.
// "case:step:yaw:pitch:x:y:z"
films.hero=async only=>{
  for(const p of (only||'34:4').split(',')){
    const [id,step,yaw=.3,pitch=.12,x=.03,y=1.13,z=-.42]=p.split(':').map(Number)
    await open(career.options(save,{id,mode:0,seed:9}),{eye:1.2})
    F.coach=F.talk=false
    h.run(30);while(s.state[16]<step)h.step();h.release(1)
    h.reach(1,()=>h.world(s.state[64],s.state[65],s.state[66]),{near:.008});h.hold(1,true)
    h.reach(1,h.world(.1,.2,0),{near:.03});h.reach(0,h.world(-.4,.0,.4),{near:.03})
    cam.to=()=>[yaw,pitch];cam.tan=Math.tan(26*Math.PI/180);cam.fast=true
    const draw=stage.draw
    stage.draw=function(...a){
      const v=s.x
      for(let i=0;i<v.out[A.OUT_DRAWS];i++){const d=i*A.DRAW_STRIDE;if(v.materials[v.draws[d+A.DRAW_MATERIAL]*A.MATERIAL_STRIDE+A.MAT_TEXTURE]===10)v.draws[d+A.DRAW_COUNT]=0}
      return draw.apply(this,a)
    }
    h.reach(1,[x,y,z],{near:.01,limit:4})
    for(let k=0;k<6;k++){h.run(24);roll(.02);try{h.run(2)}catch(e){if(e!==CUT)throw e};cut()}
    stage.draw=draw
  }
  await flush()
}
// Anything: "id:step" pairs, a second each.
films.look=async only=>{for(const p of only.split(',')){const [id,step,after]=p.split(':').map(Number);await clip(id,step,2,{after:after||0})}}

async function prepare(){
  await game.stage.ready;await Promise.all(['100px Anton','700 40px Barlow','27px Plex'].map(f=>document.fonts.load(f)))
  document.querySelector('#operation').hidden=false
}

// Four single exposures from the same renderer and hand poses as the films.
// Each case starts with an intact cover. Stop before the first contact.
export async function gallery(){
  await prepare()
  F.gore=0
  Object.assign(save.settings,{quality:2,gore:0,mute:true})
  const files={}
  const admit=async(id,eye)=>{
    await open(career.options(save,{id,mode:0,seed:9}),{eye})
    h.run(65)
  }
  const aim=(yaw,tilt)=>{
    const cy=Math.cos(yaw/2),sy=Math.sin(yaw/2),cx=Math.cos(tilt/2),sx=Math.sin(tilt/2)
    h.hand[1].q=[-cy*sx,sy*cx,sy*sx,cy*cx]
  }
  const still=(name,frames,yaw,pitch,tan,eye,holding=false)=>{
    cam.to=()=>[yaw,pitch];cam.fast=true;cam.tan=tan;cam.eye=eye
    h.run(frames)
    const a=s.state
    if(!cases[s.options.id].covered||s.settings.gore||a[10]||a[16]||a[21]||a[389]||
       (holding?a[53]!==0||a[423]<1:a[357]!==0))throw Error(name+' missed the shot. '+h.report())
    if(board.draw(h.t))stage.gl.setTexture(10,board.canvas)
    stage.draw(h.t)
    const src=stage.canvas,out=document.createElement('canvas'),cover=name==='cover'
    out.width=cover?1200:1280;out.height=cover?630:720
    if(src.width<out.width*2)throw Error('Capture needs a full resolution render')
    const c=out.getContext('2d'),height=src.width*out.height/out.width
    c.imageSmoothingQuality='high'
    c.drawImage(src,0,(src.height-height)/2,src.width,height,0,0,out.width,out.height)
    files[cover?'cover.jpg':'shot-'+name+'.webp']=out.toDataURL(cover?'image/jpeg':'image/webp',cover?.90:.86)
  }
  await admit(31,1.72)
  h.take();aim(1.29,.525)
  h.reach(1,h.world(.053,.109,-.157),{tip:true,near:.01})
  still('cover',8,-.196,.30,.413,[-.021,1.506,-.36],true)

  await admit(1,1.28)
  aim(.01,-.11)
  h.reach(1,()=>[s.state[358]-.01,s.state[359]-.004,s.state[360]+.104],{near:.007,speed:1.25})
  still('handoff',6,-1.361,.038,.393,[-.322,1.193,-.241])

  await admit(26,1.29)
  h.hand[0].point=true
  h.reach(0,h.world(-.138,.106,-.09),{finger:true,near:.009})
  h.take();aim(1.35,.59)
  h.reach(1,h.world(.043,.107,-.079),{tip:true,near:.009})
  still('automaton',2,.002,.652,.424,[-.029,1.316,-.189],true)

  await admit(9,1.52)
  h.stroll(-1.31,.69);h.run(43)
  still('emergency-bay',33,-.666,.11,.524,[0,1.635,-.03])
  return files
}

export async function shoot(name,{sheet,only}){
  F.sheet=sheet;F.every=sheet?20:1
  await prepare()
  const off=new OfflineAudioContext(1,44100,44100)
  wire(await off.decodeAudioData(await (await fetch('/audio/patients.mp3')).arrayBuffer()))
  await films[name](only);await flush()
  for(const [t,n] of F.shots)note(t.toFixed(2)+' '+n)
  return {log:F.log,seconds:F.t,captions:F.captions}
}

// ---- the same mixer the game uses, on a clock that waits for it.
export async function score(log,seconds,b64){
  const rate=48000;let off,go
  globalThis.AudioContext=function(){off=new OfflineAudioContext(2,Math.ceil(seconds*rate),rate);go=off.resume.bind(off);off.resume=async()=>{};return off}
  const w=new WardAudio();w.active=true;w.ambience=true;w.volume=1;w.music=1;w.unlock();await w.loaded;w.update();w.band_.gain.value=1.5
  const by=new Map();for(const e of log){if(!by.has(e[0]))by.set(e[0],[]);by.get(e[0]).push(e)}
  const head=new Float32Array(A.IN_HEAD+7)
  const run=e=>{
    const [,name,a]=e
    if(name==='listen'){head.set(a[0],A.IN_HEAD);w.listen({input:head})}
    else if(name==='fade'){w.dial.gain.cancelScheduledValues(off.currentTime);w.dial.gain.setTargetAtTime(0,off.currentTime,a[0]);w.update=()=>{}}
    else if(name!=='score')w[name](...a)
  }
  const tracks=log.filter(e=>e[1]==='score'&&e[0]<1e8)
  if(b64&&tracks.length){
    const raw=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),g=off.createGain(),tape=await off.decodeAudioData(raw.buffer)
    g.gain.value=1
    // It leans back a little when somebody is speaking.
    for(const e of log)if(e[1]==='speak'||e[1]==='groan'){const l=(e[1]==='speak'?nurse:patients)[e[2][0]][1],t=e[0]/FPS+(e[2][2]||0);g.gain.setTargetAtTime(.24,t,.05);g.gain.setTargetAtTime(1,t+l,.15)}
    g.connect(off.destination)
    for(const [n,,[from,long]] of tracks){
      const src=off.createBufferSource(),e=off.createGain(),at=n/FPS
      src.buffer=tape;src.connect(e).connect(g);src.start(at,from,long)
      e.gain.setValueAtTime(1,at+long-.12);e.gain.linearRampToValueAtTime(0,at+long-.01)
    }
  }
  for(const [n,list] of by){
    if(n<=0||n/FPS>=seconds-.02){if(n<=0)list.forEach(run);continue}
    off.suspend(n/FPS).then(()=>{try{list.forEach(run)}catch(e){console.error(e)}go()})
  }
  const b=await off.startRendering(),L=b.getChannelData(0),R=b.getChannelData(1),out=new DataView(new ArrayBuffer(44+L.length*4))
  const str=(o,t)=>[...t].forEach((c,i)=>out.setUint8(o+i,c.charCodeAt(0)))
  str(0,'RIFF');out.setUint32(4,36+L.length*4,true);str(8,'WAVEfmt ');out.setUint32(16,16,true);out.setUint16(20,1,true);out.setUint16(22,2,true);out.setUint32(24,rate,true);out.setUint32(28,rate*4,true);out.setUint16(32,4,true);out.setUint16(34,16,true);str(36,'data');out.setUint32(40,L.length*4,true)
  let peak=0
  for(let i=0;i<L.length;i++){peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]))}
  const k=Math.min(1,.97/peak)
  for(let i=0;i<L.length;i++){out.setInt16(44+i*4,L[i]*k*32767,true);out.setInt16(46+i*4,R[i]*k*32767,true)}
  const u=new Uint8Array(out.buffer);let s2='';for(let i=0;i<u.length;i+=32768)s2+=String.fromCharCode(...u.subarray(i,i+32768))
  return btoa(s2)
}
