// This surface is drawn to a mesh in the room. Its hit rectangles are in the
// same coordinates as the labels, shared between gaze, hands and controllers.
import {actions,parts,rooms,shop,modes,instruments,cases,incidents,species} from './catalog.js'
import {failures,obits,detail,incidentAction,response,messages} from './ui.js'
import {money,offer,numberLabel,rank,cleared} from './career.js'
import {shapes} from './tools.js'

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
    const key=mode+':'+[a[79],a[21],a[11],a[52],a[53],a[24],a[59],a[10],a[236],a[336],a[337],a[338],a[339]].join('.')
    if(!this.dirty && key===this.last && (mode!=='play'||time<this.until))return false
    this.dirty=false;this.last=key;this.until=time+(a[18]===9||a[18]===5?.045:.125)
    this.buttons.length=0
    this.rect(0,0,R,B,'#3e5557');this.rect(3,3,R-6,B-6,'#071417')
    this.rect(3,3,160,4,'#f32239')
    switch(mode){
      case 'play':this.live();break
      case 'pause':this.pause();break
      case 'comfort':case 'settings':this.options(mode);break
      case 'modes':this.modes();break
      case 'files':this.files();break
      case 'shop':this.shop();break
      case 'lab':this.lab();break
      case 'stock':this.stock();break
      case 'events':this.events();break
      case 'result':this.result();break
    }
    return true
  }
  live(){
    const s=this.s,a=s.state,d=detail(s)
    const hover=instruments[a[339]]||instruments[a[338]]
    const active=d.sandbox?d.held:d.tool
    const assist=a[236]===99?'':' · BRACED'
    this.text(d.chart.name.toUpperCase(),28,36,32,text,404,'left','Barlow')
    this.text(Math.round(a[3])+' BPM   BP '+Math.round(a[4]),455,36,23,mint,296,'left','Plex')
    this.text(d.time,801,36,27,a[9]&&a[8]<20?red:text,125,'left','Plex')
    this.button(958,15,132,53,'Center','center',0,'base',22)
    this.button(1100,15,121,53,'Pause','pause',0,'base',22)
    const fields=['Blood','Oxygen','Sleep']
    fields.forEach((name,i)=>{
      const val=i===0?3:i===1?1:2
      const x=27+i*298
      this.button(x,81,287,65,name+' '+Math.round(a[i])+'%  +', 'station',val,a[i]<27?'alert':'base')
      this.rect(x,142,a[i]*2.87,5,[red,'#50ccff','#cfaaff'][i])
    })
    this.button(921,81,300,65,d.sandbox?'Stock & lab':'Table & reach',d.sandbox?'lab':'comfort')
    if(a[11]){
      this.text(incidents[a[11]].name.toUpperCase()+'  '+Math.ceil(a[12])+'s',28,184,28,amber,765)
      this.text(incidents[a[11]].hint,28,223,22,text,815)
      this.button(867,164,353,79,incidentAction[a[11]],'fix',response[a[11]],'alert')
    }else{
      this.text(d.stage+'    '+d.heading,28,182,30,text,880)
      this.text(active.name+assist,1216,182,27,mint,295,'right')
      this.text(a[24]&&a[25]>0?messages[a[24]]:d.hint,28,225,24,a[24]?amber:dim,1188)
    }
    this.rect(28,257,1192,12,'#1a3335')
    if(a[18]===9&&!d.sandbox){
      this.rect(588,257,439,12,'#24c884')
      this.rect(28+1180*a[23],250,10,26,text)
    }else{
      const value=d.sandbox?a[44]:(a[16]+(a[21]+a[23])/Math.max(1,a[22]))/Math.max(1,a[17])
      this.rect(28,257,1192*value,12,mint)
    }
    for(let i=0;i<instruments.length;i++){
      const x=28+(i%5)*240,y=290+Math.floor(i/5)*81
      const l=!a[336]&&a[52]===i,r=!a[337]&&a[53]===i,c=this.c
      this.button(x,y,230,72,'','tool',i,l||r?'selected':'base')
      this.text(instruments[i].name,x+59,y+34,22,l||r?mint:text,147)
      c.save();c.translate(x+10,y+16);c.lineWidth=2;c.strokeStyle=l||r?mint:dim;c.stroke(tools[i]);c.restore()
      if(l||r)this.text(l&&r?'LR':l?'L':'R',x+217,y+14,16,amber,25,'right','Plex')
    }
    const hint=hover?'Grip for '+hover.name:a[336]||a[337]?'Aim at the dropped tool or rack and grip to pick up.':'Point + squeeze or pinch to equip   /   A or X drops a tool'
    this.text(hint,29,567,20,hover?mint:dim,875,'left','Plex')
    this.button(927,540,293,53,'Recall tools','station',5,'base',21)
  }
  pause(){
    this.header('On hold',detail(this.s).chart.name+'  /  '+detail(this.s).mode.name,'resume','Resume')
    const actions=[['Table & reach','comfort'],['Preferences','settings'],['Recenter','center'],
      ['Admissions','modes'],['My hospital','shop'],['Restart case','retry'],['Exit to screen','exit']]
    if(this.s.options.mode===2)actions.push(['Stock & lab','lab'])
    actions.forEach(([label,cmd],i)=>this.button(28+i%3*400,147+Math.floor(i/3)*102,390,90,label,cmd))
    this.text('Use either hand to aim at the board. Trigger, squeeze or pinch to select.',30,491,24,dim,1187)
    this.text('B / Y opens this menu. Grip near your other hand to steady a tool.',30,541,24,mint,1187)
  }
  options(mode){
    const p=this.s.settings,comfort=mode==='comfort'
    this.header(comfort?'Table & reach':'Preferences',comfort?'Seated by default   /   Adjust to keep every target in reach.':'These preferences are saved on this device.')
    const choices=comfort?[
      ['height','Table height',.04,'cm'],['reach','Reach',.1,'×'],['zoom','Magnifier',.1,'×'],['yaw','Turn patient',Math.PI/8,'°'],
      ['offsetX','Slide sideways',.05,'cm'],['offsetZ','Slide closer',.05,'cm'],
      ['movement','Movement',['Both','Smooth','Teleport','Off']],['turn','Turning',['30° snap','45° snap','Smooth']]
    ]:[
      ['gore','Blood',.25,'×'],['volume','Audio',.1,'%'],['precision','Precision',.1,'×'],
      ['auto','Auto equip'],['guide','Target hints'],['left','Left handed'],['haptics','Haptics'],['reduced','Reduce motion']
    ]
    choices.forEach(([k,label,step,unit],i)=>{
      const x=28+(i%2)*604,y=144+Math.floor(i/2)*85
      const options=Array.isArray(step)
      const v=p[k]
      const value=options?step[v]:!step?v?'On':'Off':unit==='×'?Number(v).toFixed(2)+unit:Math.round(v*(unit==='°'?180/Math.PI:100))+unit
      this.text(label,x,y+33,24,text,204)
      this.text(value,x+286,y+33,23,mint,174,'center')
      if(step)this.button(x+386,y,84,67,'−','pref',[k,-1,step],'base',31)
      this.button(x+(step?481:386),y,step?84:179,67,step?'+':'Toggle','pref',[k,1,step],'base',step?31:22)
    })
    this.button(29,505,400,77,comfort?'Reset position':'Mute / unmute',comfort?'reset':'mute')
    this.button(446,505,422,77,comfort?(p.direct?'Direct touch':'Assisted pointing'):'Table & reach',comfort?'direct':'comfort')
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
    shop.slice(h.offset,h.offset+12).forEach((item,i)=>{
      const x=28+i%3*400,y=150+Math.floor(i/3)*91
      const o=offer(p,item)
      this.button(x,y,388,80,'','buy',item.id,o.why?'muted':'base')
      this.text(item.name,x+14,y+23,23,text,360)
      this.text(o.why||'Buy for '+money(o.cost),x+14,y+55,19,o.why?dim:mint,359)
    })
    this.paging('Purchasing / Tap an available item to buy',shop.length)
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
  result(){
    const s=this.s,a=s.state,d=detail(s),v=s.settled
    this.header(v.win?'Discharged':failures[a[10]],d.chart.patient+'  /  '+d.chart.name,'exit','Exit VR')
    this.text(v.win?d.chart.discharge:obits[a[10]],30,179,26,text,1177)
    this.text(v.win?'Score '+a[27]+'   Recovery '+a[30]+'%   Satisfaction '+a[29]+'%':'Steps completed '+a[16]+' / '+a[17],30,254,29,mint)
    this.text(v.promotion?'Promoted to '+v.promotion:v.cash?'+'+money(v.cash)+'    +'+v.rep+' REP':d.mode.name,30,320,28,amber)
    this.button(30,403,382,82,'Replay','retry')
    this.button(429,403,382,82,'Admissions','modes')
    if(s.options.mode!==10)this.button(828,403,384,82,'Next patient','next',0,'hot')
    this.button(30,500,382,82,'My hospital','shop')
    this.button(429,500,382,82,'Recenter','center')
  }
}
