import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const types = {'.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.html':'text/html; charset=utf-8',
  '.woff2':'font/woff2','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp',
  '.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg','.wav':'audio/wav','.json':'application/json',
  '.webmanifest':'application/manifest+json','.wasm':'application/wasm','.txt':'text/plain','.vtt':'text/vtt'}
export function serve(port=0, host='127.0.0.1') {
  const root=fileURLToPath(new URL('../dist/',import.meta.url))
  const server=createServer(async(req,res)=>{
    try {
      const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
      const file=resolve(root,'.'+name+(name.endsWith('/')?'index.html':''))
      if(!file.startsWith(resolve(root)+sep)) throw Error('path')
      const size=(await stat(file)).size
      const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range??'')
      const start=range?Number(range[1]):0, end=range?.[2]?Math.min(size-1,Number(range[2])):size-1
      if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return}
      const data=req.method==='HEAD'?null:await readFile(file)
      res.writeHead(range?206:200, {'Content-Type':types[extname(file)]??'application/octet-stream',
        'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Content-Length':end-start+1,
        'Permissions-Policy':'xr-spatial-tracking=(self)','Accept-Ranges':'bytes',
        ...(range?{'Content-Range':'bytes '+start+'-'+end+'/'+size}:{})})
      res.end(data?.subarray(start,end+1))
    } catch {res.writeHead(404);res.end('No such ward')}
  })
  return new Promise((resolve,reject)=>server.once('error',reject).listen(port,host,()=>resolve(server)))
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const server=await serve(Number(process.env.PORT??4173),process.env.HOST??'127.0.0.1')
  console.log('Vital Error running at http://localhost:'+server.address().port)
}
