// Shoots the site's films from the real game: the headless surgeon plays, every frame is drawn at
// 60 a second on this machine's GPU, and the game's own mixer plays the sound back in step.
//   node tools/film.mjs trailer|uncut [sheet]     "sheet" only takes a few stills, to check the cut
//   node tools/film.mjs gallery                  refresh the four non-graphic stills in web/media
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright'
import { serve } from './serve.mjs'

const film = process.argv[2] || 'trailer', sheet = process.argv[3] === 'sheet', only = process.argv[4] || ''
const gallery = film === 'gallery'
const dir = '.local/film/' + film + (sheet ? '-sheet' : '') + '/'
if (!gallery) { rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }) }
const server = await serve(), root = 'http://127.0.0.1:' + server.address().port + '/'
const engine = await chromium.launch({ args: gallery ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--enable-gpu'] })
const hands = readFileSync('tools/hands.mjs', 'utf8').replace('../web/app/catalog.js', '/app/catalog.js').replace('../vendor/blood-xr/host/abi.js', '/bxr/host/abi.js')
const open = async () => {
  const page = await engine.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: sheet ? 1 : 4 / 3 })
  page.on('pageerror', e => console.log('ERR', e.stack)); page.on('console', m => m.type() === 'error' && console.log('ERR', m.text()))
  await page.route('**/hands.mjs', r => r.fulfill({ contentType: 'text/javascript', body: hands }))
  await page.route('**/shoot.js', r => r.fulfill({ contentType: 'text/javascript', body: readFileSync('tools/film-set.js', 'utf8') }))
  await page.goto(root + 'play.html'); await page.evaluate(() => document.fonts.ready)
  return page
}
try {
  const page = await open()
  if (gallery) {
    const files = await page.evaluate(async () => (await import('/shoot.js')).gallery())
    for (const [name, url] of Object.entries(files)) {
      const bytes = Buffer.from(url.split(',')[1], 'base64')
      writeFileSync('web/media/' + name, bytes)
      console.log(name, bytes.length, 'bytes')
    }
  } else await record(page)
} finally {
  await engine.close(); server.close()
}

async function record(page) {
  let frames = 0
  await page.exposeFunction('keep', (n, urls) => { for (const [i, u] of urls.entries()) writeFileSync(dir + String(n + i).padStart(5, '0') + '.jpg', Buffer.from(u.split(',')[1], 'base64')); frames = n + urls.length })
  await page.exposeFunction('note', s => console.log(s))
  const t0 = Date.now()
  const { log, seconds, captions } = await page.evaluate(async ([film, sheet, only]) => (await import('/shoot.js')).shoot(film, { sheet, only }), [film, sheet, only])
  await page.close()
  console.log(frames, 'frames', seconds.toFixed(2) + ' s', 'in', ((Date.now() - t0) / 1000).toFixed(0) + ' s')
  const stamp = t => new Date(t * 1000).toISOString().slice(11, 23)
  const vtt = 'WEBVTT\n\n' + captions.map(c => `${stamp(c.from)} --> ${stamp(c.to)}\n${c.text}\n`).join('\n')
  writeFileSync(dir + film + '.vtt', vtt)
  if (!sheet && log.some(e => e[1] === 'listen') && film !== 'hero') {
    const mix = await open(), score = '.local/audio/trailer.wav'
    const b64 = film === 'trailer' && existsSync(score) ? readFileSync(score).toString('base64') : ''
    const wav = await mix.evaluate(async ([log, seconds, b64]) => (await import('/shoot.js')).score(log, seconds, b64), [log, seconds, b64])
    writeFileSync(dir + 'sound.wav', Buffer.from(wav, 'base64'))
    const ff = a => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' })
    ff(['-framerate', '60', '-i', dir + '%05d.jpg', '-i', dir + 'sound.wav', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '48000', ...film === 'trailer' ? [] : ['-vf', 'scale=1280:-2:flags=lanczos,fps=30'], '-c:v', 'libx264', '-preset', 'slow', '-crf', film === 'trailer' ? '28' : '29',
      '-pix_fmt', 'yuv420p', '-tune', 'film', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', dir + film + '.mp4'])
  }
}
