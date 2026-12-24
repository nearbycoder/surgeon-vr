// What each instrument does to the hand holding it, and what it sounds like while
// it is doing it. The simulation reports motor speed and resistance every frame.
import {audio} from './audio.js'

const NONE=99
// tool: which loop, how loud, its pitch when free and how far the work drags it down
const motors={
  4:{loop:'saw',gain:.62,pitch:1.12,drag:.34},
  5:{loop:'drill',gain:.55,pitch:1.18,drag:.40},
  6:{loop:'suction',gain:.60,pitch:.86,drag:-.30},
  13:{loop:'laser',gain:.42,pitch:1.0,drag:-.10},
  9:{loop:'charge',gain:.44,pitch:.55,drag:0}
}
// A single action is rarely a single knock. [after ms, strength, length]
const knocks={
  1:[[0,.30,9],[38,.85,14]],               // snips: blades meet, then cut
  2:[[0,.35,10]],
  7:[[0,1,22],[78,.50,12]],                // stapler: fires, then resets
  8:[[0,.22,8],[60,.40,22]],               // hook: in, then the pull of the thread
  9:[[0,1,110],[150,.45,60]],              // paddles
  12:[[0,.35,14],[70,.8,30]],
  14:[[0,.25,40],[50,.55,40],[100,1,46]],  // plunger: it lets go all at once
  17:[[0,.9,18],[52,.45,14]],
  18:[[0,1,38]],
  19:[[0,.35,16],[90,.55,20]],             // something went right
  20:[[0,.7,40],[70,.7,40]],               // something did not
  29:[[0,.5,22]]
}

export class Feel{
  constructor(){this.queue=[];this.next=[0,0];this.grit=0}
  reset(){this.queue.length=0;audio.motor(0,null);audio.motor(1,null)}
  knock(hand,id,strength,ms,pulse,now){
    const pattern=knocks[id]
    if(!pattern){pulse(hand,strength,ms);return}
    const k=Math.min(1,.45+strength*.8)
    for(const [after,amp,long] of pattern)this.queue.push([now+after,hand,Math.min(1,amp*k),long])
  }
  // Every frame, in milliseconds. pulse is absent on a flat screen.
  step(s,now,pulse,place){
    const a=s.state
    if(pulse){
      for(let n=this.queue.length-1;n>=0;n--){
        const q=this.queue[n]
        if(q[0]>now)continue
        pulse(q[1],q[2],q[3]);this.queue.splice(n,1)
      }
    }
    const still=a[10]>0||s.commands[0]>0
    for(let i=0;i<2;i++){
      const tool=a[52+i],run=still?0:a[410+i],load=a[412+i],m=motors[tool]
      if(m&&run>.05){
        const charge=tool===9?a[23]:0
        const pitch=(m.pitch+charge*.75)*(.45+.55*run)*(1-m.drag*load)
        audio.motor(i,m.loop,pitch,m.gain*run*(.55+.45*load+charge*.3),place(73+i*3))
      }else audio.motor(i,null)
      if(!pulse||still||now<this.next[i])continue
      const feel=this.texture(a,i,tool,run,load,now)
      if(feel){pulse(i,Math.min(1,feel[0]),feel[1]);this.next[i]=now+feel[2]}
    }
  }
  // [strength, length, until the next one]. The rhythm tells tools apart more than the strength does.
  texture(a,i,tool,run,load,now){
    if(tool!==NONE&&a[424]&&a[405]&&(a[237+i]||tool===15)&&a[409]>0)return [.25+.6*a[409],22,60000/Math.max(50,a[3])*.5]
    if(tool===4&&run>.1){this.grit^=1;return load>.05?[(this.grit?.95:.45)*(.35+.65*load),18,31]:[.16*run,12,34]}
    if(tool===5&&run>.1)return [.14*run+.75*load,24,25]
    if(tool===6&&run>.1)return load>.05?[.12+.5*Math.random()*load,14+Math.random()*24,38+Math.random()*34]:[.07,20,42]
    if(tool===13&&run>.1)return [.10+.12*load,8,22]
    if(tool===9&&run>.1){
      const ready=a[23]>=.47&&a[23]<=.84
      return ready?[.75,26,64]:[.10+.4*a[23],12,150-96*a[23]]
    }
    if(tool===10&&a[237+i])return [.32+.2*load,10,150]
    if(tool===12&&run>.1)return [.2+.3*load,16,48]
    // A blade in skin: fine, uneven and faster when the hand is.
    if((tool===0||tool===19)&&a[237+i]&&load>.05)return [.09+.26*Math.random()*load,10,26+Math.random()*16]
    if(tool===11&&a[237+i])return [.08,16,90]
    return null
  }
}
export const looped=id=>id in motors
