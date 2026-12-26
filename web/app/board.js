// This surface is drawn to a mesh in the room. Its hit rectangles are in the
// same coordinates as the labels, shared between gaze, hands and controllers.
import {staff,benefits,tierNames,jobOffer,unitOffer} from './units.js'
import {wards,parts,rooms,shop,modes,instruments,cases,incidents,species} from './catalog.js'
import {failures,obits,detail,bonusLabel} from './ui.js'
import {money,offer,rank,cleared,clock,ahead} from './career.js'
import {shapes} from './tools.js'

const vital=['#ff5261','#50ccff','#cfaaff']
const text='#eff7ef',dim='#adc4c5',mint='#69ffcd',amber='#ffbf68',red='#ff5261'
const palette={
  base:['#152b30','#344b50',text], hot:['#c6182e','#ff5b6a','#fff'],
  selected:['#153d32','#4bdfb0',mint],alert:['#492b10','#ffba60',amber],
  muted:['#0d1d20','#172e32','#728788']
}
const tools=shapes.map(path=>new Path2D(path))
const R=1248,B=612

export class Board {
  constructor(host) {
    this.host=host
    const canvas=this.canvas=document.createElement('canvas')
    canvas.width=R;canvas.height=B
    this.c=canvas.getContext('2d',{alpha:false})
    this.buttons=[]
    this.until=0
    this.dirty=true
  }
  get s(){return this.host.game.stage.sim}
  text(str,x,y,size=24,color=text,width=R,align='left',face='Space'){
    const c=this.c
    c.font=(face==='Plex'?'500 ':face==='Anton'?'400 ':'700 ')+size+'px '+face+', sans-serif'
    c.fillStyle=color;c.textAlign=align;c.textBaseline='middle'
    c.fillText(String(str),x,y,width)
  }
  rect(x,y,w,h,col){
    this.c.fillStyle=col;this.c.fillRect(x,y,w,h)
  }
  button(x,y,w,h,label,cmd,val=0,style='base',size=25){
    const [bg,edge,fg]=palette[style]
    this.rect(x,y,w,h,edge)
    this.rect(x+2,y+2,w-4,h-4,bg)
    this.text(label,x+w*.5,y+h*.5,size,fg,w-20,'center')
    if(style!=='muted')this.buttons.push({x,y,w,h,cmd,val})
  }
  pick(u,v){
    const x=u*R,y=v*B
    return this.buttons.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)
  }
  // Largest size at which the words fit, then as many lines as they need.
  title(str,x,y,size,color,width){
    const c=this.c
    str=String(str).toUpperCase()
    do{c.font='700 '+size+'px Barlow, sans-serif'}while(c.measureText(str).width>width&&(size-=3)>30)
    this.text(str,x,y,size,color,width,'left','Barlow')
  }
  wrap(str,x,y,size,color,width,gap=1.24,limit=3){
    const c=this.c
    c.font='700 '+size+'px Space, sans-serif'
    const lines=['']
    for(const word of String(str).split(' ')){
      const next=lines.at(-1)+(lines.at(-1)?' ':'')+word
      if(c.measureText(next).width>width&&lines.at(-1))lines.push(word)
      else lines[lines.length-1]=next
    }
    lines.slice(0,limit).forEach((l,i)=>this.text(l,x,y+i*size*gap,size,color,width))
    return Math.min(limit,lines.length)
  }
  header(name,subtitle,go='back',label='Back'){
    this.text(name.toUpperCase(),30,47,41,text,710,'left','Barlow')
    this.text(subtitle,32,93,22,mint,909,'left','Plex')
    this.button(997,23,224,74,label,go)
    this.rect(29,124,1190,2,'#2e4549')
  }
  row(labels,y,cmd,value,slots=4,h=77,columns=1196){
    const ww=columns/slots
    labels.forEach((name,i)=>this.button(28+(i%slots)*ww,y+Math.floor(i/slots)*(h+10),ww-10,h,
      name,cmd,i,value===i?'selected':'base',25))
  }
  draw(time){
    const {mode,game}=this.host
    const s=this.s,a=s.state
    const p=mode==='play'?this.host.coach.prompt(s):null
    // The wall is a texture upload, so it only changes when its words do.
    const said=mode==='play'||mode==='result'?game.bedside.caption(time):''
    const since=mode==='result'?Math.min(26,Math.floor((time-this.host.shown)*10)):0
    const key=p?[p.kicker,p.title,p.body,p.urgent,p.good,p.warn,said,a[403],a[435],Math.round(p.share*150),a[348],a[16],a[17],...[0,1,2,3].map(i=>Math.round(a[i])),
      Math.floor(a[9]?a[8]:a[7])].join('|'):mode+':'+a[79]+game.terminal+said+since
    if(!this.dirty&&(key===this.last||time<this.until))return false
    this.dirty=false;this.last=key;this.until=time+.1
    this.buttons.length=0
    this.rect(0,0,R,B,'#3e5557');this.rect(3,3,R-6,B-6,'#071417')
    this.rect(3,3,160,4,'#f32239')
    switch(mode){
      case 'play':this.live(p,said);break
      case 'pause':this.pause();break
      case 'tools':this.tools();break
      case 'comfort':case 'settings':this.options(mode);break
      case 'modes':this.modes();break
      case 'files':this.files();break
      case 'shop':this.shop();break
      case 'campus':this.campus();break
      case 'unit':this.unit();break
      case 'lab':this.lab();break
      case 'stock':this.stock();break
      case 'events':this.events();break
      case 'result':this.result(said,since/10);break
    }
    return true
  }
  // One thing to do, in letters you can read from the stool. Nothing to press.
  live(p,said){
    const a=this.s.state,lesson=a[348]>0&&a[348]<19
    if(p.danger){
      this.rect(3,3,R-6,B-6,'#4b0712');this.rect(3,3,R-6,14,red)
    }else if(p.urgent!==undefined){
      this.rect(3,3,R-6,B-6,'#3a1d08');this.rect(3,3,R-6,10,amber)
    }else if(p.good)this.rect(3,3,R-6,10,mint)
    // What the patient says takes the top line for as long as it lasts.
    if(said)this.text(said,44,62,42,'#ffe9bd',lesson?700:860)
    else this.text(p.kicker.toUpperCase(),44,62,34,p.danger?'#ffb9c0':p.urgent!==undefined?amber:mint,680,'left','Plex')
    if(a[435]&&!said)this.text(bonusLabel(a),1010,62,38,mint,280,'right','Barlow')
    if(!lesson)this.text((a[9]?clock(Math.ceil(a[8])):clock(a[7])),1204,62,44,a[9]&&a[8]<20?red:text,300,'right','Plex')
    else this.text(a[351]===2?'MENU: OPEN PALM TO FACE':'MENU: B OR Y',1204,62,28,dim,460,'right','Plex')
    const wide=p.urgent!==undefined?920:1160
    this.title(p.title,42,166,112,p.good?mint:text,wide)
    if(p.urgent!==undefined)this.text(p.urgent,1204,186,176,p.danger?'#fff':amber,250,'right','Barlow')
    this.wrap(p.good?'Good.':p.body,44,270,56,p.warn?amber:'#d9e8e2',1160)
    if(!lesson)['Blood','Oxygen','Sleep'].forEach((name,i)=>{
      const x=44+i*394,v=Math.round(a[i]),low=v<27
      this.text(name,x,471,34,low?amber:dim,200)
      this.text(v+'%',x+364,471,38,low?amber:text,150,'right','Plex')
      this.rect(x,496,364,16,'#1a3335');this.rect(x,496,364*Math.min(1,a[i]/100),16,low?amber:vital[i])
    })
    const y=lesson?524:556,h=lesson?30:20
    if(lesson)for(let i=0;i<p.count;i++)this.rect(44+i*1168/p.count,y,1168/p.count-8,h,i<p.share*p.count-.01?mint:i===p.index-1?amber:'#1a3335')
    else if(this.s.options.mode!==2&&p.key!=='measure'&&a[17]){
      // Keep the step visible even when a quip replaces the chart title.
      const total=a[17],span=944/total
      this.text('STEP '+Math.min(a[16]+1,total)+' / '+total,44,y+10,30,mint,203,'left','Plex')
      for(let i=0;i<total;i++){
        const x=268+i*span
        this.rect(x,y,span-8,h,i===a[16]?'#356b64':'#1a3335')
        const done=Math.max(0,Math.min(1,p.share*total-i))
        if(done)this.rect(x,y,(span-8)*done,h,mint)
      }
    }
    else{this.rect(44,y,1160,h,'#1a3335');this.rect(44,y,1160*Math.min(1,p.share),h,mint)}
  }
  // Only for pointing play. With hands, tools come from the nurse and the racks.
  tools(){
    const a=this.s.state,c=this.c
    this.header('Instruments','Select with the hand that should hold it.')
    for(let i=0;i<instruments.length;i++){
      const x=28+(i%5)*240,y=150+Math.floor(i/5)*110
      const l=a[52]===i,r=a[53]===i
      this.button(x,y,230,98,'','tool',i,l||r?'selected':'base')
      this.text(instruments[i].name,x+64,y+49,23,l||r?mint:text,145)
      c.save();c.translate(x+12,y+29);c.lineWidth=2;c.strokeStyle=l||r?mint:dim;c.stroke(tools[i]);c.restore()
      if(l||r)this.text(l&&r?'LR':l?'L':'R',x+217,y+18,17,amber,30,'right','Plex')
    }
    ;[['Oxygen',1],['Anesthesia',2],['Blood bag',3],['Reset',4],['Recall tools',5],['Intercom',6]].forEach(([label,id],i)=>
      this.button(28+i*200,500,190,82,label,'station',id,'base',23))
  }
  pause(){
    const {game}=this.host,d=detail(this.s),lesson=this.s.options.lesson,over=game.terminal
    this.header(lesson&&!over?'This is the menu':'On hold',lesson?'Orientation':d.chart.name+'  /  '+d.mode.name,'resume',over?'Back':'Resume')
    const actions=[['Table & reach','comfort'],['Preferences','settings'],['Recenter','center']]
    if(lesson)actions.push(['Skip orientation','skip'],['Start it over','retry'],['Exit to screen','exit'])
    else actions.push(['Admissions','modes'],['My hospital','shop'],['Restart case','retry'],['Orientation','orientation'],['Exit to screen','exit'])
    if(this.s.options.mode===2)actions.push(['Stock & lab','lab'])
    else if(this.s.settings.pointing)actions.push(['Instruments','tools'])
    actions.forEach(([label,cmd],i)=>this.button(28+i%3*400,147+Math.floor(i/3)*112,390,100,label,cmd,0,'base',29))
    this.text(this.s.state[351]===2?'To move: an L, aimed at the floor. To turn: a raised thumb, leaned.':'Push the buttons with a fingertip, or point and squeeze.',30,511,28,mint,1187)
    this.text(this.s.state[351]===2?'Open palm in front of your face: back to the patient.':'B or Y: back to the patient.',30,559,28,dim,1187)
  }
  options(mode){
    const p=this.s.settings,comfort=mode==='comfort'
    this.header(comfort?'Table & reach':'Preferences',comfort?'Quicker: grab the rail at the front of the table and move it.':'These preferences are saved on this device.')
    const choices=comfort?[
      ['height','Table height',.04,'cm'],['reach','Reach',.1,'×'],['zoom','Magnifier',.1,'×'],['yaw','Turn patient',Math.PI/8,'°'],
      ['offsetX','Slide sideways',.05,'cm'],['offsetZ','Slide closer',.05,'cm'],
      ['movement','Movement',['Both','Smooth','Teleport','Off']],['turn','Turning',['30° snap','45° snap','Smooth']]
    ]:[
      ['gore','Blood',.25,'×'],['precision','Precision',.1,'×'],['auto','Auto equip'],['guide','Target hints'],
      ['left','Left handed'],['reduced','Reduce motion'],['volume','Master volume',.1,'%'],['music','Music',.25,'%'],
      ['dialogue','Voices',.25,'%'],['effects','Sound effects',.25,'%'],['voice','Nurse’s voice'],['patients','Patients talk']
    ]
    choices.forEach(([k,label,step,unit],i)=>{
      const tight=choices.length>8,h=tight?52:67
      const x=28+(i%2)*604,y=(tight?136:144)+Math.floor(i/2)*(tight?61:85)
      const options=Array.isArray(step)
      const v=p[k]
      const value=options?step[v]:!step?v?'On':'Off':unit==='×'?Number(v).toFixed(2)+unit:Math.round(v*(unit==='°'?180/Math.PI:100))+unit
      this.text(label,x,y+h/2,24,text,204)
      this.text(value,x+286,y+h/2,23,mint,174,'center')
      if(step)this.button(x+386,y,84,h,'−','pref',[k,-1,step],'base',31)
      this.button(x+(step?481:386),y,step?84:179,h,step?'+':'Toggle','pref',[k,1,step],'base',step?31:22)
    })
    if(comfort){
      this.button(29,505,280,77,'Measure my reach','measure',0,'selected',23)
      this.button(319,505,280,77,'Reset position','reset',0,'base',23)
      this.button(609,505,280,77,p.pointing?'Using: a pointer':'Using: my hands','pointing',0,'base',23)
      this.button(899,505,317,77,'Resume','resume',0,'hot')
      return
    }
    this.button(29,505,400,77,p.mute?'Unmute':'Mute all sound','mute')
    this.button(446,505,422,77,'Table & reach','comfort')
    this.button(885,505,331,77,'Resume','resume',0,'hot')
  }
  modes(){
    this.header('Admissions','Starting another case ends the current operation.')
    this.row(modes.map(m=>m.name),157,'mode',this.host.selectedMode,3,93)
  }
  paging(label,n){
    const offset=this.host.offset
    this.text(label,624,558,21,dim,425,'center','Plex')
    this.button(29,524,276,66,'Previous','page',-1,offset>0?'base':'muted')
    this.button(937,524,277,66,'Next','page',1,offset+12<n?'base':'muted')
  }
  files(){
    const h=this.host,m=h.selectedMode,list=h.admissions
    this.header(modes[m].name, m===0?'Choose an unlocked chart.':'Choose a patient to begin.')
    this.row(list.slice(h.offset,h.offset+12).map(c=>c.name),150,'file',-1,3,78)
    this.paging('Cases '+(h.offset+1)+'–'+Math.min(h.offset+12,list.length)+' / '+list.length,list.length)
  }
  shop(){
    const h=this.host,p=h.game.save.data
    this.header('My hospital',rank(p)+'  /  '+money(p.cash)+'  /  '+cleared(p)+' cases')
    this.button(750,23,230,74,'Ward plan','campus',0,'selected')
    shop.slice(h.offset,h.offset+12).forEach((item,i)=>{
      const x=28+i%3*400,y=150+Math.floor(i/3)*91
      const o=offer(p,item)
      this.button(x,y,388,80,'','buy',item.id,o.why?'muted':'base')
      this.text(item.name,x+14,y+23,23,text,360)
      this.text(o.why||'Buy for '+money(o.cost),x+14,y+55,19,o.why?dim:mint,359)
    })
    this.paging('Purchasing / Tap an available item to buy',shop.length)
  }
  campus(){
    const h=this.host,p=h.p,t=staff(p)
    this.header('Ward plan',money(p.cash)+'  /  '+t.free+' of '+t.total+' teams free   /   Pick a department','shop','Purchasing')
    wards.slice(h.offset,h.offset+12).forEach((w,j)=>{
      const x=28+j%3*400,y=151+Math.floor(j/3)*90
      const o=unitOffer(p,w.id)
      this.button(x,y,387,79,'','unit',w.id,o.busy?'selected':o.open?'base':'muted')
      this.text(w.department,x+14,y+22,24,text,354)
      this.text(o.open?tierNames[o.tier]+'  /  '+(o.busy?'On call':o.cleared+' of '+o.limit):'Finish the last department',x+14,y+54,19,o.open?mint:dim,354)
    })
    if(wards.length>12)this.paging('Departments',wards.length)
    else {
      this.button(29,484,580,74,'Uniform / '+['Teal','Midnight','Amber','Director'][p.uniform],'uniform')
      this.button(626,484,590,74,'Career room / '+(rooms[p.room]?.name||'Automatic'),'theatre')
    }
  }
  unit(){
    const h=this.host,p=h.p,i=h.ward,w=wards[i],s=p.units[i],f=unitOffer(p,i)
    this.header(w.department,money(p.cash)+'   /   '+tierNames[s.tier]+'   /   '+s.done+' referrals paid','campus','Ward plan')
    const next=Math.min(3,s.tier+1)
    this.text(tierNames[next],30,168,28,text,610)
    this.text(s.tier===0?'Open a suite and schedule your first referral.':benefits[next],30,209,21,dim,738)
    this.button(800,149,419,80,f.reason||'Fund for '+money(f.cost),'expand',i,f.reason?'muted':'hot')
    this.text('One point per career discharge. Earn more locally and on three-star cases.',30,275,22,mint,1146)
    for(const id of [1,2]){
      if(s.job&&s.job!==id)continue
      const job=jobOffer(p,i,id),y=s.job?321:321+(id-1)*120
      this.text(job.name,30,y+21,26,text,780)
      const progress=s.job?s.work+' / ':''
      this.text(progress+job.target+' points    +'+money(job.cash)+'    +'+job.rep+' REP',30,y+62,23,amber,754)
      this.button(849,y,369,83,job.reason||'Assign team','book',id,job.reason?'muted':'base')
    }
  }
  lab(){
    const h=this.host
    this.header('Sandbox lab','Grab a donor from the blue pan and release above a socket.','resume','Resume')
    const list=[['Stock donor','stock'],['Complications','events'],['Clean surfaces','sandbox',2],['Fresh tissue','sandbox',3],['Open field','sandbox',4],['Refill vitals','sandbox',6]]
    list.forEach(([label,cmd,v],i)=>this.button(29+i%3*398,151+Math.floor(i/3)*98,385,84,label,cmd,v))
    this.text('Start over with a different body or room',30,386,24,dim)
    this.button(30,433,390,106,species[h.body].name,'body')
    this.button(434,433,390,106,rooms[h.room].name,'room')
    this.button(838,433,378,106,'New sandbox','reset-lab',0,'hot')
  }
  stock(){
    this.header('Select donor','Supplies replenish automatically.')
    this.row(parts.slice(this.host.offset,this.host.offset+12).map(x=>x.name),150,'donor',-1,3,77)
    this.paging('Specimens '+(this.host.offset+1)+'–'+Math.min(this.host.offset+12,parts.length)+' / '+parts.length,parts.length)
  }
  events(){
    this.header('Trigger incident','Force a complication in this sandbox.')
    this.row(incidents.slice(1).map(x=>x.name),160,'event',-1,3,92)
  }
  // The next step is in the player's hands, on the charts in front of this.
  result(said,t){
    const s=this.s,a=s.state,d=detail(s),v=s.settled
    const lesson=s.options.lesson
    if(said)this.text(said,44,62,42,'#ffe9bd',1160)
    else this.text(lesson?'ORIENTATION':(d.chart.patient+'  /  '+d.chart.name).toUpperCase(),44,62,32,mint,1160,'left','Plex')
    this.title(lesson?'You’re qualified':v.win?'Discharged':failures[a[10]],42,166,124,v.win?text:red,v.win&&!lesson?720:1160)
    // Three stamps, one at a time. Each lands heavy and settles.
    if(v.win&&!lesson)for(let i=0;i<3;i++)this.star(860+i*142,158,58,i<a[28]&&t>=.5+i*.4,Math.max(0,1-(t-.5-i*.4)*4))
    this.wrap(lesson?'Bert is up and walking. We have let him believe that was planned.':v.win?d.chart.discharge:obits[a[10]],44,272,42,'#d9e8e2',1160,1.24,2)
    if(!lesson){
      const roll=Math.min(1,Math.max(0,(t-.3)/1.5))
      const award=v.cash?['Paid','+'+money(v.cash*roll)]:['Best streak',a[418]]
      const line=v.win?[['Score',Math.round(a[27]*roll)],['Bonus pts','+'+Math.round(a[435]*roll)],['Time',clock(a[7])],award]:
        [['Steps',a[16]+' / '+a[17]],['Mistakes',a[26]],['Blood',Math.round(a[0])+'%'],['Time',clock(a[7])]]
      line.forEach(([k,n],i)=>{
        this.text(k,44+i*294,396,29,dim,270);this.text(n,44+i*294,448,52,text,270,'left','Barlow')
      })
      const goal=s.options.mode===0&&ahead(this.host.p)[0]
      const extra=v.promotion?'Promoted to '+v.promotion:v.referrals?.completed.length?'Referrals paid '+v.referrals.completed.length:
        v.record&&s.options.mode!==0?'New best':goal?'Next: '+goal.join(' · '):''
      if(extra&&t>1.6)this.text(extra,44,505,34,v.promotion?mint:'#bfe9dc',1160)
    }
    this.text(s.state[363]?'Grab a chart and drop it on the table.':'Point at a chart, hold, and drop it on the table.',44,562,40,amber,1160)
  }
  star(x,y,r,earned,bump){
    const c=this.c,k=r*(1+bump*1.3)
    c.save();c.translate(x,y);c.rotate(-.12+bump*.5);c.beginPath()
    for(let i=0;i<10;i++){const q=i*Math.PI/5-Math.PI/2,m=i%2?k*.44:k;c.lineTo(m*Math.cos(q),m*Math.sin(q))}
    c.closePath();c.lineJoin='round'
    if(earned){c.fillStyle=amber;c.fill();c.strokeStyle='#fff1cf';c.lineWidth=5}else{c.strokeStyle='#2f4c50';c.lineWidth=5}
    c.stroke();c.restore()
  }
}

const CW=400,CH=543
// Paper charts for the clipboards. Three share one texture.
export class Charts{
  constructor(){
    const canvas=this.canvas=document.createElement('canvas')
    canvas.width=CW*3;canvas.height=CH
    this.board=Object.create(Board.prototype)
    this.board.c=canvas.getContext('2d',{alpha:false})
    this.faces=new Image()
    this.faces.src=new URL('../media/patients.webp',import.meta.url).href
    this.faces.onload=()=>{if(this.cards)this.stale=true}
    this.draw([])
  }
  draw(cards){
    const b=this.board,c=b.c,ink='#17262a'
    this.cards=cards;this.stale=false
    b.rect(0,0,CW*3,CH,'#efe9d8')
    cards.forEach((card,i)=>{
      const x=i*CW+26,w=CW-52
      b.rect(i*CW,0,CW,66,card.color||'#c6182e')
      b.text(card.tag.toUpperCase(),x,35,34,'#fff',w,'left','Barlow')
      const face=this.faces
      if(card.species!==undefined&&face.complete&&face.naturalWidth){
        const fw=face.naturalWidth/3,fh=face.naturalHeight/2,crop=fw*190/w
        c.drawImage(face,card.species%3*fw,Math.floor(card.species/3)*fh+(fh-crop)*.2,fw,crop,x,84,w,190)
      }
      const y=card.species===undefined?150:314
      b.title(card.title,x,y,58,ink,w)
      const n=b.wrap(card.line,x,y+54,27,'#33474b',w,1.24,4)
      if(card.note)b.wrap(card.note,x,y+74+n*33,21,'#5b6d70',w,1.28,3)
    })
  }
}
