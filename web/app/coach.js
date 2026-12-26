// What the scrub nurse says, and what the wall behind the patient says with her.
// Captions change with the input in use. The recorded lines suit either one.
import {actions,incidents,instruments,parts,cases} from './catalog.js'
import {messages,response,goodMessage,chartProgress} from './ui.js'

const EMPTY=15
// Pointing uses the same rehearsal chart. The rail, handoffs and gestures
// only make sense with free hands. Only play recordings that still fit.
const pointingLessons=[6,8,10,11,13,14,15,18]
const pointAt={
  6:'Aim at the first ring. {hold} and follow the line.',
  8:'{hold} on the middle ring. Follow the dots out to the side.',
  10:'Point at the duck. {hold} to pick it up.',
  11:'Keep holding. Point at the red pan and release.',
  13:'Aim at the ring. {hold} until the spill clears.',
  14:'Point at the flashing RST switch. {tap} to bring the lights back.',
  18:'{hold} and move from ring to ring in order.'
}
// [title, with controllers, with tracked hands, spoken]
export const lessons=[null,
  ['Show me your hands','Hold both hands up in front of you.','',
    'Welcome to Saint Mercy’s. I am your scrub nurse. Show me your hands. Both of them. We count them every shift.'],
  ['How long are your arms?','Reach both arms straight out in front of you. Hold still.','',
    'Now reach straight out in front of you, as far as is comfortable, and hold still. I am measuring you for the table. Not for a coffin.'],
  ['Set the table height','Hold the rail at the front of the table with a grip. Lift it, lower it, or slide it.','Pinch the rail at the front of the table. Lift it, lower it, or slide it.',
    'Take hold of the rail in front of you, and move the table until it is comfortable. Your back is the one thing we cannot replace.'],
  ['Get the lights','Hold the grip to point a finger. Push it through the flashing switch.','Push a fingertip through the flashing switch.',
    'Somebody forgot the electric bill. Push the flashing switch with your finger.'],
  ['Take the scalpel','Reach for the handle I’m holding out. Squeeze the grip to take it.','Reach for the handle I’m holding out. Pinch to take it.',
    'There you are. This is Bert. He signed something. Take the scalpel from me.'],
  ['Make the cut','Touch the blade to the glowing ring. Draw it along the line.','',
    'Touch the blade to the ring, and draw it along the line. No button. It is a knife.'],
  ['Throw it away','Squeeze the grip, then let go. Swing your arm to really throw it.','Open your hand wide, or flick it away.',
    'Lovely. Now get rid of it. Throw it anywhere. We bill him for a new one.'],
  ['Open the patient','Grab both sides of the cut with the grips. Pull your hands apart.','Pinch both sides of the cut. Pull your hands apart.',
    'Now grab both sides of the cut, and pull. Like a stubborn bag of crisps.'],
  ['Have a feel','Touch the beating heart with a bare finger.','',
    'Go on. Touch the heart. That thumping is how we know he is still a customer.'],
  ['Grab the duck','Reach in. Squeeze the grip on the rubber duck.','Reach in and pinch the rubber duck.',
    'There is a duck in there. Reach in, and grab it.'],
  ['Get rid of the duck','Pull it out. Let go over the red pan, or throw it across the room.','',
    'Pull it out, and drop it in the red pan. Over your shoulder also counts.'],
  ['Take the suction','Squeeze the grip on the handle I’m holding out.','Pinch the handle I’m holding out.',
    'He is leaking. Take the suction from me.'],
  ['Clean him up','Dip the nozzle in the spill. Hold it there until it clears.','',
    'Dip the nozzle in the spill, and hold it there. Try not to listen.'],
  ['The power tripped','Push the flashing switch beside the patient.','',
    'That happens. When something goes wrong, find the flashing switch, and push it.'],
  ['Take a break','Press B or Y for the menu. Press it again to come back.','Hold an open palm in front of your face for the menu. Do it again to come back.',
    'If you need a minute, call for the menu. Then come straight back. He is still open.'],
  ['Stretch your legs','Push the left stick to walk to the glowing ring. The right stick turns you.','Make an L with finger and thumb. Point it at the ring on the floor, then close your hand.',
    'You have legs. Go to the glowing ring, and then come back to me. You can also turn around. Nobody here will judge you for it.'],
  ['Take the hook','Squeeze the grip on the handle I’m holding out.','Pinch the handle I’m holding out.',
    'Last job. Take the suture hook from me.'],
  ['Sew him shut','Touch the hook to each glowing ring, in order.','',
    'Touch the hook to each ring, in order. Neatness is optional.'],
  ['Qualified','','','']
]
// {hold} and {tap} become the trigger or a pinch.
export const moves={
  trace:['Touch the blade to the ring. Follow the line.','Cut along the line.'],
  snip:['{tap} at each tether.','Those strings should not be there. Snip them.'],
  lift:['Grab it with your bare hand. Drop it in the red pan.','That should not be in there. Grab it, and drop it in the red pan.'],
  spread:['Grab both sides of the cut. Pull your hands apart.','Grab both sides, and pull.'],
  saw:['{hold}. Saw back and forth across the line.','Saw it. Back and forth. Think of the overtime.'],
  drill:['{hold} over each ring. Lift off to cool the motor.','Drill each ring. Let it cool between holes.'],
  drain:['Dip the nozzle in the spill until it clears.','We have a leak again. Suction, please.'],
  staple:['{tap} once on each point.','Staple every point.'],
  sew:['Touch the hook to each ring, in order.','Stitch it up. Follow the rings.'],
  pulse:['{hold} to charge. Let go in the green.','Charge it, and let go in the green. Clear.'],
  scan:['Touch the probe down. Sweep along the line.','Touch the probe down, and sweep. Something is hiding.'],
  scope:['Steer the camera along the lit bends.','Follow the lit tunnel with the camera.'],
  implant:['Grab the new part from the blue pan. Set it in the socket.','The new part is in the blue pan. Put it where the hole is.'],
  laser:['{hold}. Follow the bright outline.','Seal the leak. Keep the beam on the outline.'],
  plunge:['{hold} on the target. Yank it toward the arrow.','It is blocked. Plunge it, then yank.'],
  graft:['Grab the donor part from the blue pan. Set it in the socket.','The donor is in the blue pan. Hands first.'],
  set:['Grab the loose bone. Line it up with its outline.','Grab the loose bone, and put it back where it lives.'],
  close:['{tap} once on each clasp.','Close it up. One squeeze on every clasp.'],
  flush:['Pull the nozzle through every marker.','Vacuum every corner.'],
  trim:['Touch the blade down. Follow the curve.','Carve around it. Follow the curve.']
}
export const alarms=[null,
  ['Push the flashing RST switch.','The power is out. Push reset.'],
  ['Push the flashing RST switch.','The tools are locked. Push reset.'],
  ['Pick up any tool to replace it.','You dropped it. Take another one.'],
  ['Push the flashing RST switch.','The arm is on strike. Push reset.'],
  ['Push the flashing GAS switch.','The organs are walking about. Push gas.'],
  ['Push the flashing RST switch.','The implant is overloading. Push reset.'],
  ['Take the suction and hold it over the flood.','The basement is up here now. Use the suction.'],
  ['Push CALL, or throw something at them.','Accounting is here. Push call. Or throw something.'],
  ['Slap the ghost.','There is a ghost. Slap it.'],
  ['Push the flashing O2 switch.','It has more than one heart. Push oxygen.'],
  ['Push CALL, or throw something at them.','Visiting hours. They brought cutlery. Push call. Or throw something.']
]
export const remarks={
  graduate:'That is every bone we needed you to know. Pick up a chart, and slap it on the table.',
  return:'Good. Now come back to the table.',
  measure:'Reach straight out in front of you, and hold still.',
  won:'Still breathing. I had money on the other thing. Pick up the next chart.',
  lost:'We will call that a learning day. Pick up a chart.',
  oxygen:'Oxygen is low. Push the O two switch.',
  sleep:'Somebody is waking up. Push the gas switch.',
  blood:'We are running out of blood. Push the bag switch.',
  full:'Your hand is full. Let go of the tool first.',
  back:'You were missed.',
  take:'Take this from me.',
  flatline:'We have a flatline. Hit the chest. Hard. It is allowed.',
  awake:'The patient is awake. Push gas, or throw a punch. Legally, that is a nap.',
  artery:'That is an artery. Put your finger on it.',
  alive:'And we are back. Nobody write that down.'
}
// Every recorded line, keyed the way the reel's manifest is.
export function script(){
  const all={...remarks}
  lessons.forEach((l,i)=>{if(l?.[3])all['lesson'+i]=l[3]})
  alarms.forEach((l,i)=>{if(l)all['alarm'+i]=l[1]})
  for(const k in moves)all[k]=moves[k][1]
  return all
}

export class Coach {
  constructor(){this.heard={};this.begin()}
  // Another patient. What she has already explained stays explained.
  begin(){this.coded=false;this.key='';this.said=0;this.wait=0;this.full=false}
  phrase(text,hands){
    return text.replace('{hold}',hands?'Pinch and hold':'Hold the trigger').replace('{tap}',hands?'Pinch':'Squeeze the trigger')
  }
  // The single most useful thing to know right now.
  prompt(s){
    const a=s.state,hands=a[351]===2,lesson=a[348],id=a[11]
    this.full=false
    if(lesson>0&&lesson<19){
      const l=lessons[lesson],pointing=!a[363]&&pointingLessons.includes(lesson)
      const count=pointing?pointingLessons.length:18,index=pointing?pointingLessons.indexOf(lesson)+1:lesson
      const back=lesson===16&&a[392]
      let body=hands&&l[2]||l[1]
      if(back)body=hands?'Now do it again, to the ring by the stool.':'Now walk back to the table.'
      if(pointing&&pointAt[lesson]){
        const tool=actions[a[18]].tool
        body=lesson!==14&&a[52]!==tool&&a[53]!==tool?'Open Instruments in the menu. Choose '+instruments[tool].name+'.':this.phrase(pointAt[lesson],hands)
      }
      if(!pointing&&[5,12,17].includes(lesson)&&a[367]>5)
        body=hands?'Point at the handle and pinch to take it from here.':'Point at the handle and squeeze the grip to take it from here.'
      return {key:back?'return':'lesson'+lesson,kicker:'Orientation  '+index+' / '+count,title:l[0],body,index,count,
        share:(index-1+(a[349]?1:0))/count,good:!!a[349],quiet:pointing&&lesson!==14&&lesson!==15}
    }
    if(a[385]>0)return {key:'measure',kicker:'Table & reach',title:'Reach straight out',body:'Both arms in front of you, as far as is comfortable. Hold still.',share:a[385]-1}
    const share=chartProgress(a)
    const kicker=cases[s.options.id].name
    if(a[400]){
      const left=Math.ceil(a[402]),awake=a[400]===2
      return {key:awake?'awake':'flatline',kicker,title:awake?'Awake!':'Flatline!',share,urgent:Math.ceil(a[401]),danger:true,
        body:a[363]?(awake?'Push GAS, or punch the head. ':'Make a fist. Pound the chest. ')+(left===1?'Once more.':left+' more.')
          :awake?'Press GAS, or hit the head.':'Hit the chest. '+(left===1?'Once more.':left+' more.')}
    }
    if(a[405]&&!id)return {key:'artery',kicker,title:'Artery!',share,danger:true,body:a[424]?'Hold it. Do not let go.':a[363]?'Put a bare finger on it, or press any tool into it.':'Press and hold on the red ring.'}
    if(id){
      const key=response[id]
      const body=a[363]?alarms[id][0]:key===7?'Take the suction and hold it over the flood.':'Push the flashing switch.'
      return {key:'alarm'+id,kicker,title:incidents[id].name,body,share,urgent:Math.ceil(a[12])}
    }
    if(s.options.mode===2){
      const t=instruments[a[53-Number(s.settings.left)]]
      return {key:'sandbox',kicker:'Sandbox',title:t?t.name:'Bare hands',body:t?t.guide:'Take a tool from either rack. Grab anything that moves.',share:a[44]}
    }
    const step=actions[a[18]],part=parts[a[20]]
    const title=step.label+([2,9,12,14,15].includes(a[18])?' '+part.name:'')
    const message=a[24]&&a[25]>0?messages[a[24]]:''
    let body=this.phrase(moves[step.key][0],hands),key=step.key
    // Use the same alternate instruments and upgrades as the action itself.
    const tool=a[436]&&a[52]!==EMPTY?a[52]:a[437]&&a[53]!==EMPTY?a[53]:EMPTY
    const carry=[2,12,15,16].includes(a[18]),spread=a[18]===3
    const name=instruments[step.tool].name
    if(carry&&a[21])body=a[18]===2?'Let go over the red pan.':'Line it up with the ring and let go.'
    else if(!a[363]&&tool===EMPTY)body='Open Instruments in the menu. Choose '+name+'.'
    else if(carry&&tool!==EMPTY)body=this.phrase('{hold} at the ring. Move it to the '+(a[18]===2?'red pan.':'outline.'),hands)
    else if(spread&&tool!==EMPTY)body=this.phrase('{hold} at the middle ring. Follow the dots out to the side.',hands)
    else if(carry||spread){
      if(spread?a[52]!==EMPTY||a[53]!==EMPTY:!a[436]&&!a[437]){
        body=hands?'Open your hand to let go of the tool first.':'Squeeze and release the grip to let go of the tool first.'
        this.full=true
      }
    }else if(tool===EMPTY)body='Take the '+name.toLowerCase()+' from the nurse or the rack.'
    else if(!a[363]&&[0,6,8,10,11,18,19].includes(a[18]))
      body=this.phrase(a[18]===6?pointAt[13]:'{hold} at the first ring. Follow the marked path.',hands)
    return {key,kicker,title,body:message||body,share,warn:!!message&&!goodMessage(a[24]),quiet:spread&&tool!==EMPTY}
  }
  // Called every frame. Returns a line worth saying, or nothing.
  listen(s,time,mode){
    const a=s.state
    if(mode==='result'){
      if(this.key===mode)return
      this.key=mode;this.said=time
      return s.options.lesson?'graduate':a[10]===1?'won':'lost'
    }
    if(mode!=='play'||a[10])return
    const p=this.prompt(s)
    if(p.key==='sandbox'||p.good||p.quiet)return
    const count=this.heard[p.key]||0,lesson=p.key.startsWith('lesson')
    const alarm=p.key.startsWith('alarm')||p.key==='flatline'||p.key==='awake'||p.key==='artery'&&count<3
    const coded=p.key==='flatline'||p.key==='awake'
    if(this.coded&&!coded){this.coded=false;this.key=p.key;return this.say('alive',time)}
    this.coded=coded
    if(p.key!==this.key){
      // Hearing every step of every patient would get old. Alarms never do.
      this.key=p.key;this.said=time
      if(lesson||alarm||count<2)return this.say(p.key,time)
      return
    }
    if(this.full&&time-this.said>3.2&&(this.heard.full||0)<3)return this.say('full',time)
    // Say it again, more slowly each time, if nothing has happened for a while.
    if(a[367]>(lesson?13:20)&&time-this.said>(lesson?15:26))return this.say(p.key,time)
    if(a[357]!==99&&!lesson&&a[367]>8&&time-this.said>8&&(this.heard.take||0)<3)return this.say('take',time)
    if(lesson||time-this.wait<24)return
    const low=['blood','oxygen','sleep'].find((_,i)=>a[i]<26)
    if(low&&time-this.said>3.5){this.wait=time;return this.say(low,time)}
  }
  say(key,time){
    this.heard[key]=(this.heard[key]||0)+1
    this.said=time
    return key
  }
}
