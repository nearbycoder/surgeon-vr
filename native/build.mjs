// SPDX-License-Identifier: MIT
import {readFileSync,writeFileSync,closeSync,openSync,writeSync,mkdirSync,readdirSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve,join,delimiter} from 'node:path'
import {fileURLToPath} from 'node:url'
import {homedir} from 'node:os'
import {Simulation} from '../dist/app/sim.js'
import {pilot} from '../tools/pilot.mjs'
import {compiled,stereoFrame} from '../tools/bench.mjs'

const root=fileURLToPath(new URL('..',import.meta.url))
export const out=join(root,'.build/native')
const run=(tool,args,env={})=>execFileSync(tool,args,{cwd:root,stdio:'inherit',env:{...process.env,
  PATH:[join(homedir(),'.blood/bin'),process.env.PATH].join(delimiter),...env}})
const flags=['-std=c11','-Wall','-Wextra','-Werror','-O2','-I'+out,'native/replay.c']

export function header(){
  // This ABI is shared by the WebXR and native hosts.
  mkdirSync(out,{recursive:true})
  const src=readFileSync(join(root,'vendor/blood-xr/engine/abi/abi.blood'),'utf8')
  const decls=Array.from(src.matchAll(/^pub const (\w+): (u32|u64|f32) = (-?[\d.]+)$/gm),
    ([,name,t,n])=>'#define '+name+' '+n+(t==='f32'?'f':n[0]==='-'?'':'u'))
  writeFileSync(join(out,'abi.h'),'#pragma once\n'+decls.join('\n')+'\n')
}

function record(module,id,mode){
  const file=join(out,'case-'+id+'-'+mode+'.bin')
  const fd=openSync(file,'w')
  const s=new Simulation(module,{id,mode,seed:1143+id,settings:{gore:1.4,quality:1}})
  try{
    writeSync(fd,s.config.slice(0,42))
    const tick=s.frame.bind(s)
    s.frame=(t,dt)=>{
      const buf=s.x.input
      buf[0]=t;buf[1]=dt
      writeSync(fd,s.commands)
      writeSync(fd,buf)
      tick(t,dt)
      writeSync(fd,s.state.subarray(0,384))
    }
    if(mode===2){
      s.tool(1,4)
      for(let i=0;i<360;i++){stereoFrame(s,i/90);s.frame(i/90,1/90)}
    }else{
      const p=pilot(s,72)
      for(let i=0;i<s.get('length');i++)p.task()
    }
    return file
  }finally{closeSync(fd);s.free()}
}
export function ndkBin(){
  const path=process.env.ANDROID_NDK_HOME
  if(!path)throw Error('Set ANDROID_NDK_HOME to an installed Android NDK.')
  const toolchains=join(path,'toolchains/llvm/prebuilt')
  return join(toolchains,readdirSync(toolchains).find(name=>existsSync(join(toolchains,name,'bin/clang'))),'bin')
}
export function library(android){
  const dest=android?join(out,'android'):out
  mkdirSync(dest,{recursive:true})
  const file=join(dest,android||process.platform!=='darwin'?'libvital.so':'libvital.dylib')
  run('blood',['--db',join(out,'blood-store'),'build','surgery','--release','--opt','3','--emit','cdylib',
    ...(android?['--target','android-arm64']:[]),'-o',file],android?{
    BLOOD_CC:join(root,'native/cc-android.sh'),BXR_NDK_CLANG:join(ndkBin(),'clang')
  }:{})
  return file
}
export function buildNative(android=false){
  header()
  const lib=library(android)
  const dest=android?join(out,'android'):out
  const host=join(dest,'replay')
  if(android){
    const bin=ndkBin()
    run(join(bin,'clang'),[...flags,'--target=aarch64-linux-android29','-Wl,-z,max-page-size=16384',
      '-L'+dest,'-lvital','-lm','-o',host])
    const elf=execFileSync(join(bin,'llvm-readelf'),['-lW',lib],{encoding:'utf8'})
    const segments=elf.split('\n').filter(s=>s.trimStart().startsWith('LOAD'))
    if(!segments.length||segments.some(row=>Number(row.trim().split(/\s+/).at(-1))<16384))throw Error('Check 16 KiB load segment alignment')
    console.log('Android ARM64 library and replay executable built with 16 KiB ELF alignment.')
  }else{
    run(process.env.CC||'cc',[...flags,'-L'+out,'-lvital','-lm','-Wl,-rpath,'+out,'-o',host])
  }
  const module=compiled()
  const scripts=[[0,0],[12,0],[34,0],[39,10],[34,2]].map(pair=>record(module,...pair))
  if(!android)run(host,scripts)
  return {lib,host,scripts}
}
if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url))buildNative(process.argv.includes('--android'))
