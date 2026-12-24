// What the patients say while they are being operated on. One voice for each body
// plan. The keys match the manifest that tools/voice.py writes.
export const bodies=['human','zombie','alien','robot','beast','wraith']
export const lines={
  human:{
    hurt:['Ow.','That was attached.','I felt that.'],
    lift:['I was using that.','Oh. That is where that went.'],
    poke:['That tickles.','Buy me dinner first.'],
    heart:'You are touching my heart. Literally.',
    drowsy:'Is it morning?',
    awake:'Excuse me. Excuse me! What are you doing in there?',
    back:'I saw my uncle. He still owes me money.',
    throw:'Was that mine?',
    won:'Do I get to keep the bits?'
  },
  zombie:{
    hurt:['Meh. I have had worse.','Missed the good part.'],lift:'Keep it. I have not used it in years.',poke:'Colder. Colder. Warmer.',
    heart:'That stopped in nineteen eighty six.',drowsy:'Do I smell brains?',awake:'Good morning. Brains, please.',
    back:'Dead again? Fine.',throw:'That was my lunch.',won:'I have never felt deader.'
  },
  alien:{
    hurt:['That was rude.','Noted. For the invasion.'],lift:'Take it. I have nine more.',poke:'On my planet, we are now married.',
    heart:'Wrong heart.',drowsy:'Your ceiling is very boring.',awake:'This is not how we do it on the ship.',
    back:'I have met your god. It is a duck.',throw:'That was the navigator.',won:'Five stars. I will spare your planet.'
  },
  robot:{
    hurt:['Ouch. Dot exe.','That voids the warranty.'],lift:'Part not found.',poke:'Please use the other port.',
    heart:'Do not press that button.',drowsy:'Low battery.',awake:'Restarting. Why are you inside me?',
    back:'Restored from last Tuesday.',throw:'That was load bearing.',won:'Satisfaction. Four hundred and four percent.'
  },
  beast:{
    hurt:['Bad doctor.','I will bite.'],lift:'Mine. Give it back.',poke:'Lower. Left. Yes. Scratch there.',
    heart:'Good hands. Good hands.',drowsy:'Dreaming about the postman.',awake:'Who is a bad boy? You are.',
    back:'I chased the light. It was a car.',throw:'Go on, then. Fetch it.',won:'I only bit one person.'
  },
  wraith:{
    hurt:['I felt that. Spiritually.','Boo to you, too.'],lift:'I was haunting that.',poke:'Cold hands. Respect.',
    heart:'You can touch that? How forward.',drowsy:'I can see through you, too.',awake:'You can see me? How embarrassing.',
    back:'I was already dead, you know.',throw:'It has gone to a better place.',won:'I will haunt you. Fondly.'
  }
}
// Every recorded line under its own key: body, moment, take.
export function script(){
  const all={}
  for(const body of bodies)for(const [k,v] of Object.entries(lines[body]))[v].flat().forEach((t,i)=>{all[body+'.'+k+'.'+i]=t})
  return all
}
// How long to leave between remarks, in seconds, and how much each one matters.
const weight={poke:1,hurt:2,throw:3,lift:3,heart:3,drowsy:4,back:6,awake:7,won:8}

export class Patient{
  constructor(){this.begin(0)}
  begin(species,organs=[]){
    this.body=bodies[species]||'human'
    this.count={};this.last=-20;this.rank=0;this.seen=null;this.dozing=false
    this.organs=organs
  }
  // Watches one frame. Returns the key of a line, or nothing.
  listen(s,time){
    const a=s.state,was=this.seen
    const now={slips:a[26],said:a[416],praise:a[414],codes:a[417],code:a[400],cargo:[a[56],a[57]],feel:[a[426],a[427]],result:a[10],reaction:a[419]}
    this.seen=now
    if(!was||s.options.mode===2&&a[400])return
    const heart=i=>i<16&&this.organs[a[140+i*6]]?.shape==='heart'
    let key=''
    if(now.result!==was.result)key=now.result===1?'won':''
    else if(now.code===2&&was.code!==2)key='awake'
    else if(!now.code&&was.code)key='back'
    else if(now.code)return
    else if(a[2]<30&&!this.dozing)key='drowsy'
    else if(now.said!==was.said&&now.praise>=6&&now.praise<=7)key='throw'
    else if(now.cargo.some((c,i)=>c!==was.cargo[i]&&c<9))key=now.cargo.some((c,i)=>c!==was.cargo[i]&&heart(c))?'heart':'lift'
    else if(now.slips>was.slips||now.reaction>was.reaction+.2)key='hurt'
    else if(now.feel.some((c,i)=>c<99&&was.feel[i]===99))key=now.feel.some((c,i)=>c!==was.feel[i]&&heart(c))?'heart':'poke'
    this.dozing=a[2]<30||this.dozing&&a[2]<55
    if(key)return this.say(key,time)
  }
  // Somebody has to be the calm one. Small remarks wait their turn, big ones do not.
  say(key,time){
    const n=this.count[key]||0,since=time-this.last,w=weight[key]
    if(w<6&&since<(w>this.rank?3.5:7+3*n))return
    if(key==='poke'&&n>1||key==='heart'&&n>1||key==='lift'&&n>2)return
    this.count[key]=n+1;this.last=time;this.rank=w
    const takes=[lines[this.body][key]].flat()
    const i=n%takes.length
    return {key:this.body+'.'+key+'.'+i,text:takes[i],urgent:w>5}
  }
}
