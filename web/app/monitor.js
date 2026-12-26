// The physical screen doubles as a sonogram. Its echoes come from the live
// component centres, condition and shape, including hidden obstructions.
import {parts} from './catalog.js'
import {Camera} from './sim.js'
import {IN_WORDS,MATF_PROBE} from '../bxr/host/abi.js'

export function trace(c,x,y,w,h,phase,tint='#61f0b6',flat=false) {
  c.save()
  c.beginPath()
  for(let i=0;i<=w;i+=1.5){
    const a=(i/w*2.3-phase+3)%1
    const wave=(p,width)=>Math.max(0,1-Math.abs(a-p)*width)
    const amplitude=.09*wave(.10,17)-.15*wave(.236,38)+.86*wave(.28,32)-.38*wave(.317,25)+.19*wave(.51,10)
    c.lineTo(x+i,y-(flat?0:amplitude*h))
  }
  c.strokeStyle=tint;c.lineWidth=Math.max(1.25,h*.044)
  c.stroke();c.restore()
}

export class Monitor {
  constructor(){
    const canvas=this.canvas=document.createElement('canvas')
    canvas.width=448;canvas.height=288
    this.c=canvas.getContext('2d',{alpha:false})
    this.input=new Float32Array(IN_WORDS)
    this.lens=new Camera()
    this.lens.automatic=false
    this.lens.minWidth=0
    this.last=-10
    this.lastSensor=-1
    this.captures=0
  }
  // A second perspective camera follows the tool within the same field.
  // The material mask excludes the outer drape, the probe and its own screen.
  capture(s,index,gl) {
    if(!gl)return 0
    const a=s.state,at=73+index*3,lens=this.lens
    const scale=a[63],yaw=s.settings.yaw,co=Math.cos(yaw),si=Math.sin(yaw)
    const x=a[at],z=a[at+2]
    lens.pitch=1.247
    lens.yaw=yaw
    lens.distance=.147*scale
    lens.span=.086*scale
    lens.target[0]=a[60]+scale*(x*co+z*si)
    lens.target[1]=a[61]+scale*.037
    lens.target[2]=a[62]+scale*(z*co-x*si)
    lens.write(this.input,1)
    const size=gl.drawInset(s.x,this.input,[160,236,288][s.settings.quality],MATF_PROBE)
    if(size)this.captures++
    return size
  }
  draw(s,time,force=false,gl){
    const a=s.state,c=this.c
    // Freeze the monitor with the patient. In particular, don't render a
    // second camera or upload the same texture throughout the pause menu.
    const still=!!s.commands[0]||a[10]>0&&a[10]<6
    if(!force&&still&&this.still)return false
    const changed=this.still!==still
    this.still=still
    const index=this.sensor(s)
    const key=index<0?-1:index*16+a[52+index]
    const gap=index<0?.095:[.084,.055,.042][s.settings.quality]
    if(!force&&!changed&&key===this.lastSensor&&time-this.last<gap&&time>=this.last)return false
    this.last=time
    this.lastSensor=key
    c.fillStyle='#02110f';c.fillRect(0,0,448,288)
    c.fillStyle='#0b211d';c.fillRect(0,0,448,34)
    c.fillStyle='#c4ffe7'; c.font='500 17px Plex'
    c.fillText('ST. MERCY’S    /    '+(index<0?'MONITOR 03':a[52+index]===10?'ULTRASOUND':'ENDOSCOPE'),12,24)
    c.fillStyle=a[11]||a[400]?'#fa2435':'#47daa2';c.fillRect(415,12,17,9)
    if(index>=0) {
      const size=a[52+index]===11?this.capture(s,index,gl):0
      scope(c,s,index,0,35,448,251,size,gl?.gl.canvas)
      return true
    }
    for(let j=0;j<3;j++) {
      const y=47+j*81,col=['#61f0b6','#6cddff','#ff6969'][j]
      c.strokeStyle='#102622';c.lineWidth=1
      c.beginPath()
      for(let i=15;i<309;i+=16) { c.moveTo(i,y);c.lineTo(i,y+63) }
      for(let i=0;i<5;i++){ c.moveTo(15,y+i*16);c.lineTo(303,y+i*16) }
      c.stroke()
      if(j===0) trace(c,16,y+40,283,44,a[10]===6||!a[7]?time*1.106:a[5],a[3]===0?'#ff4b52':col,a[3]===0)
      else{
        c.beginPath()
        for(let i=0;i<284;i+=2) {
          const t=i*.043-time*(j===1?4:1.65)
          const height=j===1?Math.sin(t)+.43*Math.cos(2*t):Math.sin(t*.71)*.85
          c.lineTo(16+i,y+29-height*(a[10]>1&&a[10]<6||a[400]===1?0:17))
        }
        c.strokeStyle=col;c.lineWidth=2.5;c.stroke()
      }
      c.fillStyle=col;c.font='500 16px Plex';c.fillText(['BPM','O₂ %','PRESS'][j],332,y+11)
      c.font='700 51px Barlow, sans-serif';c.fillText(Math.round([a[3],a[1],a[4]][j]),332,y+60)
    }
    return true
  }
  sensor(s) {
    const a=s.state
    if(s.commands[0]||a[10]||a[400])return -1
    for(let i=0;i<2;i++) if((a[52+i]===10||a[52+i]===11) && a[237+i]) return i
    const main=Number(!s.settings.left)
    if((a[18]===10||a[18]===11)&&s.xr&&a[52+main]===a[18])return main
    return -1
  }
}

function scope(c,s,index,x,y,w,h,size,frame) {
  const a=s.state
  const sonic=a[52+index]===10
  const at=73+index*3
  const dx=a[at],dz=a[at+2]
  c.save()
  c.translate(x+w/2,y+h/2)
  c.beginPath();c.rect(-w/2,-h/2,w,h);c.clip()
  c.fillStyle='#020605';c.fillRect(-w/2,-h/2,w,h)
  c.beginPath()
  if(sonic) { c.moveTo(0,-h/2);c.arc(0,-h/2,h*.96,.6,Math.PI-.6) }
  else c.arc(0,0,h*.48,0,Math.PI*2)
  c.clip()
  c.fillStyle=sonic?'#192f36':'#3f0a11';c.fillRect(-w/2,-h/2,w,h)
  if(!sonic&&size) {
    c.drawImage(frame,0,0,size,size,-h*.49,-h*.49,h*.98,h*.98)
    const vignette=c.createRadialGradient(0,0,h*.19,0,0,h*.48)
    vignette.addColorStop(0,'#fdb97f0a');vignette.addColorStop(.78,'#30000433');vignette.addColorStop(1,'#090308e8')
    c.fillStyle=vignette;c.fillRect(-h/2,-h/2,h,h)
  }
  let nearest=null,distance=.079
  for(let i=0;i<9;i++) {
    const o=140+i*6
    if(!a[o+1]||a[o+1]===4)continue
    const part=parts[a[o]],ux=a[o+2]-dx,uz=a[o+4]-dz
    const radius=part.radius*.001,rate=h*3.3
    const phase=a[47]*(part.shape==='heart'?7:2)+i
    const px=ux*rate,py=uz*rate
    const d=Math.hypot(ux,uz)
    if(d<distance){distance=d;nearest=part}
    if(!sonic)continue
    const r=radius*rate*(1+.04*Math.sin(phase))
    c.beginPath()
    for(let k=0;k<34;k++) {
      const angle=k/33*Math.PI*2,n=r*(.87+.11*Math.sin(3*angle+phase*.3)+.08*Math.sin(7*angle))
      c.lineTo(px+n*Math.cos(angle),py+n*Math.sin(angle))
    }
    const g=c.createRadialGradient(px-r*.16,py-r*.31,0,px,py,r)
    g.addColorStop(0,'#91bdc7');g.addColorStop(.37,'#466568')
    g.addColorStop(1,'#092022')
    c.fillStyle=g;c.fill()
    c.strokeStyle='#daffff';c.lineWidth=2;c.stroke()
  }
  c.fillStyle='#0004'
  for(let j=-h/2;j<h/2;j+=4) c.fillRect(-w/2,j,w,1.3)
  c.fillStyle='#d7ffee'
  c.fillRect(-12,-1,24,2);c.fillRect(-1,-12,2,24)
  c.restore()
  c.fillStyle='#e0fffd';c.font='500 '+Math.max(11,h*.073)+'px Plex'
  c.fillText(nearest?nearest.name.toUpperCase():'SEARCHING',x+8,y+h-11,w-14)
}
