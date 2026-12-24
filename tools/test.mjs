// The browser run needs the Playwright Chromium download. Run it explicitly
// with npm run test:browser, or include it here with npm test -- --browser.
import {execFileSync} from 'node:child_process'
import {blood,build,root} from './build.mjs'

const node=(...args)=>execFileSync(process.execPath,args,{cwd:root,stdio:'inherit'})
build()
process.env.BLOOD_NO_VERDICT_CACHE='1'
blood('test','anatomy','surgery','--timeout','90')
node('--test','tests/career.test.mjs','tests/wasm.test.mjs')
if(process.argv.includes('--native'))node('native/build.mjs')
if(process.argv.includes('--browser'))node('--test','--test-timeout=240000','tests/browser.test.mjs')
