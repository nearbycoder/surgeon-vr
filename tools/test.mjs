// The browser run needs the Playwright Chromium download. Run it explicitly
// with npm run test:browser, or include it here with npm test -- --browser.
import {spawn} from 'node:child_process'
import {blood,build,root} from './build.mjs'

const headless=['career','wasm','hands','controllers','fingers','fit','bedside'].map(n=>'tests/'+n+'.test.mjs')
const node=(...args)=>new Promise((done,fail)=>spawn(process.execPath,args,{cwd:root,stdio:'inherit'})
  .on('error',fail).on('exit',code=>code?fail(Error(args.join(' ')+' failed')):done()))
build()
process.env.BLOOD_NO_VERDICT_CACHE='1'
blood('test','anatomy','surgery','--timeout','90')
await node('--test',...headless)
if(process.argv.includes('--native'))await node('native/build.mjs')
if(process.argv.includes('--browser'))await node('--test','--test-timeout=600000','tests/browser.test.mjs','tests/headset.test.mjs')
