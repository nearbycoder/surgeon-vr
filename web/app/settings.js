import {prefs,preferences,profile,rank,cleared} from './career.js'
import {audio} from './audio.js'
import {button,choicesHTML,$,toast} from './ui.js'

const groups=[
  ['Simulation',[
    ['difficulty','Difficulty',['Relaxed','Standard','Nightmare']],
    ['gore','Blood and splatter',0,2,.05,'×'],
    ['quality','Effects budget',['Low','Balanced','High']],
    ['volume','Master volume',0,1,.01,'%'],
    ['music','Music',0,1,.05,'%'],
    ['dialogue','Voices',0,1,.05,'%'],
    ['effects','Sound effects',0,1,.05,'%'],
    ['mute','Mute all sound'],
    ['voice','Scrub nurse’s voice'],
    ['patients','Patients talk back'],
    ['reduced','Reduce motion and flicker'],
    ['performance','Show frame statistics']
  ]],
  ['Operating controls',[
    ['left','Left-hand dominant'],
    ['auto','Equip the next tool automatically'],
    ['guide','Highlight targets and paths'],
    ['precision','Precision assist',.7,1.6,.05,'×'],
    ['zoom','Magnification',.7,1.6,.05,'×'],
    ['pitch','Overhead angle',.42,1.52,.01,'°'],
    ['yaw','Patient rotation',-Math.PI,Math.PI,.01,'°']
  ]],
  ['Seated and standing XR',[
    ['pointing','Point from a distance instead of reaching in'],
    ['haptics','Controller haptics'],
    ['height','Table height',-.34,.34,.01,'cm'],
    ['offsetX','Slide left / right',-.3,.3,.01,'cm'],
    ['offsetZ','Slide away / closer',-.32,.32,.01,'cm'],
    ['reach','Reach multiplier',.65,1.7,.05,'×'],
    ['movement','Locomotion',['Walk + teleport','Smooth walk','Teleport','Stationary']],
    ['turn','Turning',['Snap 30°','Snap 45°','Smooth']]
  ]]
]
const measurement=(v,unit)=>(unit==='×'?Number(v).toFixed(2):Math.round(v*(unit==='°'?180/Math.PI:100)))+unit
function control(p,[key,label,type,end,step,unit]){
  const id='pref-'+key
  const name=`<span>${label}</span>`
  let el=''
  if(!type&&type!==0)el=`<input id="${id}" type="checkbox" ${p[key]?'checked':''} data-setting="${key}">`
  else if(Array.isArray(type))el=`<select data-setting="${key}" id="${id}">${choicesHTML(type.map((n,i)=>[i,n]),p[key])}</select>`
  else el=`<span class="slider"><input data-setting="${key}" data-unit="${unit}" type="range" id="${id}" min="${type}" max="${end}" step="${step}" value="${p[key]}"><output for="${id}">${measurement(p[key],unit)}</output></span>`
  return `<label class="control" for="${id}">${name}${el}</label>`
}
export function preferencesDialog(game,returnTo){
  const {save,dialog}=game
  const p=save.data.settings
  const apply=()=>{
    save.data.settings=preferences(p)
    if(game.playing){
      const s=game.stage.sim
      const {difficulty,quality}=s.settings
      s.configure({...save.data.settings,difficulty,quality})
      game.input.cancel()
      game.hud.refresh()
    }
    audio.configure(save.data.settings)
    save.write()
    if(!game.playing)game.lobby.header()
    returnTo()
  }
  const sections=groups.map(([title,rows],i)=>`<section class="pref-list"><h3>${title}</h3>
    ${rows.map(row=>control(p,row)).join('')}
    ${i===0?'<p>Zero blood hides fluid effects. Fictional organs and wounds remain visible. Difficulty and effects budget apply to the next case.</p>':''}
    ${i===2?'<p>Stationary is the default. The table follows your seated or standing height when you recenter. You operate with your own hands: grab, poke, pull and throw. If reaching is uncomfortable, turn on pointing to work the whole table from your lap.</p>':''}
    </section>`).join('')
  const sync=game.playing?'':`<section class="pref-list"><h3>Hospital file</h3>
    <p id="file-status">${save.ok?'Saved locally in this browser. Export a copy before changing devices or clearing site data.':'Local storage is unavailable. Export before leaving the game.'}</p>
    <div class="buttons">${button('download','Export save','down','glass compact')}${button('upload','Import save','chart','glass compact')}</div>
    <input id="file-input" type="file" accept="application/json,.json" hidden></section>`
  dialog.show('settings','Settings',sections+sync+`<div class="sheet-actions sticky">${button('reset','Defaults','left')}${button('apply','Done','check','hot')}</div>`,apply,cmd=>{
    if(cmd==='apply')apply()
    if(cmd==='reset'){
      Object.assign(p,prefs)
      preferencesDialog(game,returnTo)
    }
    if(cmd==='download'){
      const a=document.createElement('a'),url=URL.createObjectURL(new Blob([save.export()],{type:'application/json'}))
      a.href=url;a.download='vital-error-save.json';a.click()
      setTimeout(()=>URL.revokeObjectURL(url),5000)
    }
    if(cmd==='upload')$('#file-input').click()
  })
  for(const el of dialog.body.querySelectorAll('[data-setting]')) el.oninput=()=>{
    const key=el.dataset.setting
    p[key]=el.type==='checkbox'?el.checked:Number(el.value)
    if(el.type==='range')el.nextElementSibling.textContent=measurement(p[key],el.dataset.unit)
    if(['volume','mute','music','effects','dialogue'].includes(key))audio.configure(p)
  }
  const input=$('#file-input')
  if(input)input.onchange=async()=>{
    const file=input.files[0]
    if(!file)return
    try{
      if(file.size>256000)throw Error('Choose a smaller Vital Error save file.')
      const raw=await file.text()
      const data=JSON.parse(raw)
      if(data?.version!==1||!data?.records||!Array.isArray(data?.gear))throw Error()
      const restored=profile(data)
      dialog.show('restore','Replace hospital file?',`<p class="prose">This replaces the current save with a ${rank(restored).toLowerCase()}’s hospital with ${cleared(restored)} completed cases. Export your current save first if you want to keep it.</p>
        <div class="sheet-actions">${button('back','Cancel')}${button('restore','Restore file','chart','hot')}</div>`,
        ()=>preferencesDialog(game,returnTo),cmd=>{
          if(cmd==='restore'){
            save.import(raw);game.lobby.refresh()
            returnTo();toast('Hospital records restored.')
          }
        })
    }catch{
      $('#file-status').textContent='Cannot read this file. Choose a Vital Error v1 JSON export.'
      input.value=''
    }
  }
}
export function instructions(game,done){
  game.dialog.show('help','How to play',`<div class="prose">
    <p><strong>Follow the chart.</strong> The current task names the tool. The green ring shows where to start. Hold to trace a path or carry an object. Lift between individual snips and staples.</p>
    <p><strong>First patient?</strong> Hold the duck, drag it to the red tray on the right and release. Hold suction on the spill. With the suture hook, drag through each lit ring. Donors come from the blue tray on the left.</p>
    <p><strong>Manage the monitors.</strong> Top up oxygen and anesthesia. Reserve blood bags are limited. Answer the orange incident alert before it expires. During a flood, run suction.</p>
    <p><strong>Bedside switches.</strong> Press O2, GAS or BAG beside the pillow to refill a meter. RST resets machines. KIT retrieves dropped equipment. CALL summons help with visitors and ghosts. The matching button flashes during an incident.</p>
    <p><strong>Desktop and touch.</strong> Press and drag to operate. Choose tools in the tray or use 1–9 and 0. Scroll to zoom. Q and E turn the patient. Right-drag rotates a held tool. Space or Escape pauses. In co-op, player two steers with WASD and holds Space, or uses a second finger. Tab switches which hand the tray equips.</p>
    <p><strong>In a headset.</strong> Use your hands. Orientation teaches everything with one patient, and you can repeat it from Admissions.</p>
    <p>Take a tool from the scrub nurse, a side rack or the floor by grabbing its handle. Blades, hooks, probes and suction work by touch. Saws, drills, lasers and staplers need the trigger or a pinch. With empty hands, grab organs directly, pull a cut open from both sides and poke switches with a fingertip. To let go of a tool, squeeze and release the grip, or open your hand. Swing first to throw it.</p>
    <p><strong>Make it fit.</strong> Grab the rail at the front of the table to lift, lower or slide it. For arm length, choose Measure my reach under Table &amp; reach, then hold both arms straight out.</p>
    <p><strong>Walk around.</strong> The left stick walks. The right stick turns, and pushing it forward teleports. A ring on the floor marks your stool. With bare hands, make an L with finger and thumb, point it at the floor and close your hand to go there. Raise a thumb and lean it to turn. Movement and turning can be changed or switched off under Table &amp; reach.</p>
    <p>B or Y opens the menu in front of you. With tracked hands, hold an open palm in front of your face. When a case ends, grab a chart and drop it on the table to admit the next patient.</p>
    <p><strong>Sandbox.</strong> Pick a specimen from Stock, grab it from the donor tray, and release above a socket. Run suction over a dirty surface to clean it. Use the lab controls to trigger incidents and reset the field.</p>
    <p>For players 18+. This is a fictional arcade game. Its procedures and meters provide no medical guidance.</p>
    </div><div class="sheet-actions">${button('back','Got it','check','hot')}</div>`,done)
}
