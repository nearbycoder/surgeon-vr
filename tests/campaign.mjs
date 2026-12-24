// Every operation in the career, played with hand poses alone. One file per input
// device, so node runs them side by side.
import test from 'node:test'
import assert from 'node:assert/strict'
import {compiled} from '../tools/bench.mjs'
import {Hands} from '../tools/hands.mjs'
import {Simulation} from '../dist/app/sim.js'
import {cases} from '../dist/app/catalog.js'
import {profile,options} from '../dist/app/career.js'

export function campaign(device,fingers){
  const module=compiled()
  for(const part of [0,1,2,3])test('operations '+(part*10+1)+'–'+(part*10+10)+' can be finished by hand with '+device,()=>{
    for(const c of cases.slice(part*10,part*10+10)){
      const p=profile({settings:{left:c.index%4===3},oriented:true})
      for(const k of cases)p.records[k.id]={stars:3,best:1,time:1,count:1}
      const s=new Simulation(module,options(p,{id:c.index,mode:0,seed:77+c.index}))
      try{
        const h=new Hands(s,{fingers,rate:[72,90,120][c.index%3]})
        while(!s.get('result'))h.step()
        assert.equal(s.get('result'),1,c.name)
      }finally{s.free()}
    }
  })
}
