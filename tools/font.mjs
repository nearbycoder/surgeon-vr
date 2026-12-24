// Redraws the in-world letters in Barlow Condensed Bold, the face the wall board and the menus use.
// Anything the face lacks (arrows, ticks) keeps the engine's own drawing.
// Writes vendor/blood-xr/assets/font/atlas.png and the metrics in engine/ui/font.blood.
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright'
const image = 'vendor/blood-xr/assets/font/atlas.png', code = 'vendor/blood-xr/engine/ui/font.blood'
const read = f => execFileSync('git', ['show', '4401d0f:' + f], { maxBuffer: 1e8 })
const old = read(code).toString(), png = read(image).toString('base64')
const list = name => { const m = old.match(new RegExp(`${name}: \\[\\w+; \\d+\\] = \\[([^\\]]*)\\]`)); return m[1].split(',').map(s => s.trim()).filter(Boolean).map(Number) }
const codes = [...Array(94).keys()].map(i => i + 33).concat(list('CODES'))
const woff = readFileSync('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2').toString('base64')
const page = await (await chromium.launch()).newPage()
const out = await page.evaluate(async ({ codes, woff, png, CELL }) => {
  const face = new FontFace('B', `url(data:font/woff2;base64,${woff})`); document.fonts.add(await face.load())
  const plain = document.createElement('canvas').getContext('2d')
  const has = c => { const s = String.fromCodePoint(c); return ['serif', 'monospace', 'sans-serif'].every((f, i, a) => { plain.font = `100px B,${f}`; const w = plain.measureText(s).width; plain.font = `100px B,${a[(i + 1) % 3]}`; return w === plain.measureText(s).width }) }
  const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode()
  const sheet = new OffscreenCanvas(2048, 2048).getContext('2d'); sheet.drawImage(img, 0, 0)
  const S = 4, N = 128 * S, cap = 128 / CELL * S
  const pen = new OffscreenCanvas(N, N).getContext('2d', { willReadFrequently: true })
  pen.font = '1000px B'; const size = cap / (pen.measureText('H').actualBoundingBoxAscent / 1000)
  pen.font = `${size}px B`; pen.fillStyle = '#fff'
  // Exact distances, a row at a time and then a column at a time.
  const line = (f, n) => { const d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1); let k = 0; z[0] = -1e20; z[1] = 1e20
    for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r) } while (s <= z[k] && k-- > 0); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20 }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]] } return d }
  const field = on => { const g = new Float64Array(N * N); for (let i = 0; i < N * N; i++) g[i] = on(i) ? 0 : 1e9
    const t = new Float64Array(N); for (let y = 0; y < N; y++) g.set(line(g.subarray(y * N, y * N + N), N), y * N)
    for (let x = 0; x < N; x++) { for (let y = 0; y < N; y++) t[y] = g[y * N + x]; const r = line(t, N); for (let y = 0; y < N; y++) g[y * N + x] = r[y] } return g }
  const made = {}
  codes.forEach((c, cell) => {
    if (!has(c)) return
    const s = String.fromCodePoint(c), m = pen.measureText(s)
    const cx = (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, cy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
    pen.clearRect(0, 0, N, N); pen.fillText(s, N / 2 - cx, N / 2 + cy)
    const a = pen.getImageData(0, 0, N, N).data, inn = field(i => a[i * 4 + 3] < 128), ex = field(i => a[i * 4 + 3] >= 128)
    const px = sheet.createImageData(128, 128)
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      let d = 0; for (const [i, j] of [[1, 1], [2, 1], [1, 2], [2, 2]]) { const at = (y * S + j) * N + x * S + i; d += Math.sqrt(inn[at]) - Math.sqrt(ex[at]) }
      const v = Math.round(255 * Math.min(1, Math.max(0, 0.5 + d / 4 / S / 24))); px.data.set([v, v, v, 255], (y * 128 + x) * 4)
    }
    sheet.putImageData(px, cell % 16 * 128, (cell >> 4) * 128)
    made[cell] = [m.width / cap + 0.045, cx / cap + 0.0225, cy / cap]
  })
  const blob = await sheet.canvas.convertToBlob({ type: 'image/png' }), b = new Uint8Array(await blob.arrayBuffer())
  let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768))
  return { made, space: pen.measureText(' ').width / cap + 0.045, png: btoa(s) }
}, { codes, woff, png, CELL: 1.5595 })
await page.context().browser().close()
writeFileSync(image, Buffer.from(out.png, 'base64'))
try { execFileSync('magick', [image, '-colorspace', 'gray', '-depth', '8', '-define', 'png:color-type=0', '-define', 'png:compression-level=9', '-strip', image]) } catch {}
let text = old.replace(/^\/\/\/ Written by[^\n]*\n/, '/// Written by `tools/font.mjs` from Barlow Condensed Bold, over B612 for what it lacks. Lengths are in capital heights: a glyph\'s\n').replace(/SPACE: f32 = [\d.]+/, `SPACE: f32 = ${out.space.toFixed(4)}`)
const num = n => { const s = String(+n.toFixed(4)); return s.includes('.') ? s : s + '.0' }
const put = (name, k) => { const a = list(name); for (const [c, m] of Object.entries(out.made)) a[c] = m[k]; const n = a.length, rows = []; let row = '   '; for (const x of a) { const w = ' ' + num(x) + ','; if (row.length + w.length > 100) { rows.push(row); row = '   ' } row += w } rows.push(row)
  text = text.replace(new RegExp(`(${name}: \\[f32; ${n}\\] = \\[)[^\\]]*\\]`), `$1\n${rows.join('\n')}\n]`) }
put('ADVANCE', 0); put('CENTER_X', 1); put('CENTER_Y', 2)
// The old pairs were measured on the old letters.
const pairs = list('KERN_PAIRS'), by = list('KERN_BY').map((k, i) => out.made[pairs[i] >> 8] || out.made[pairs[i] & 255] ? 0 : k)
const rows = []; let row = '   '; for (const x of by) { const w = ' ' + num(x) + ','; if (row.length + w.length > 100) { rows.push(row); row = '   ' } row += w } rows.push(row)
text = text.replace(/(KERN_BY: \[f32; \d+\] = \[)[^\]]*\]/, `$1\n${rows.join('\n')}\n]`)
writeFileSync(code, text)
console.log(Object.keys(out.made).length, 'letters redrawn,', codes.length - Object.keys(out.made).length, 'kept')
