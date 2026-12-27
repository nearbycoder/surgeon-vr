import { cpSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { delimiter, join } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { generate } from './content.mjs'

export const root = fileURLToPath(new URL('../',import.meta.url))
export function blood(...args) {
  const PATH = [join(homedir(),'.blood/bin'), process.env.PATH, '/opt/homebrew/opt/lld/bin'].join(delimiter)
  const p = spawnSync('blood', args, {cwd:root,stdio:'inherit',env:{...process.env,PATH}})
  if (p.error) throw new Error('Install Blood 0.0.24 first. See README.md.', {cause:p.error})
  if (p.status) process.exit(p.status)
}
export function build() {
  process.chdir(root)
  generate()
  mkdirSync('.build',{recursive:true})
  if (!process.argv.includes('--stage')) {
    const lock = readFileSync('package.lock','utf8')
    // --frozen refuses the first download. The comparison below keeps the lock honest.
    blood('pkg','fetch')
    const debug = process.argv.includes('--debug')
    // IDs of Blood types can depend on the store's edit history. A fresh
    // compiler store gives the same module from clean and long-lived trees.
    const store = debug ? null : mkdtempSync(join(root,'.build/compile-'))
    try {
      blood(...(store ? ['--db',store] : []),'build','surgery','--release','--opt','3',
        '--target','wasm32-unknown-unknown','--emit','cdylib',
        ...(debug ? ['--symbols'] : []),'-o','.build/vital.wasm')
    } finally { if(store) rmSync(store,{recursive:true,force:true}) }
    if (readFileSync('package.lock','utf8') !== lock) throw Error('Dependency lock changed during build')
  }
  rmSync('dist',{recursive:true,force:true})
  cpSync('web','dist',{recursive:true})
  copyFileSync('.build/vital.wasm','dist/vital.wasm')
  cpSync('vendor/blood-xr/host','dist/bxr/host',{recursive:true,filter:path=>!path.endsWith('.test.mjs')})
  cpSync('vendor/blood-xr/assets/font','dist/bxr/assets/font',{recursive:true})
  for(const [dir, face] of [
    ['@fontsource/anton','anton-latin-400-normal'],
    ['@fontsource/ibm-plex-mono','ibm-plex-mono-latin-500-normal'],
    ['@fontsource/barlow-condensed','barlow-condensed-latin-700-normal'],
    ['@fontsource-variable/space-grotesk','space-grotesk-latin-wght-normal']
  ]) {
    mkdirSync('dist/fonts',{recursive:true})
    copyFileSync('node_modules/'+dir+'/files/'+face+'.woff2','dist/fonts/'+face+'.woff2')
    copyFileSync('node_modules/'+dir+'/LICENSE','dist/fonts/'+face+'.txt')
  }
  copyFileSync('vendor/blood-xr/LICENSE','dist/bxr/LICENSE.txt')
  copyFileSync('LICENSE','dist/LICENSE.txt')
  const kb = Math.round(statSync('dist/vital.wasm').size/1024)
  console.log('Built dist/ · Blood XR '+kb+' KiB · '+readdirSync('dist',{recursive:true}).length+' entries')
}
if(process.argv[1]===fileURLToPath(import.meta.url)) build()
