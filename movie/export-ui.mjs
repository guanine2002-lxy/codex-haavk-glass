// Deterministic desktop mock capture; no network requests outside this loopback server.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import http from 'node:http'
import {randomBytes} from 'node:crypto'
import {stripTypeScriptTypes} from 'node:module'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const src='../work/liquid-src/'
const read=(name)=>readFileSync(src+name,'utf8').replaceAll('\r\n','\n')
const ts=(name)=>read('src/'+name+'.ts')
const moduleSource=(src,ret)=>'(()=>{'+stripTypeScriptTypes(src.replace(/^import .*$/gm,'').replace(/^export /gm,''))+'\nreturn {'+ret+'}})();\n'
const icons=Object.fromEntries([...read('web/index.html').matchAll(/<symbol id="i-([^"]+)" viewBox="0 0 24 24">(.*?)<\/symbol>/g)].map(m=>[m[1],m[2]]))
const etc=moduleSource(ts('decorations/haavk-shape')+ts('decorations/haavk-mark')+ts('decorations/opening'),'pieces,sample,scene')
let fluid=ts('core/fluid-shader').replace(/const start = performance.now\(\)/,'const start = 0').replace('const step = 1000 / 30','const step = 0.001')
 .replace('if (!disposed && raf === 0) raf = requestAnimationFrame(frame)','return')
 .replace('  const handle: FluidShaderHandle = {','  const handle: FluidShaderHandle = { render:frame,')
 .replace(/window.devicePixelRatio \|\| 1/g,'VIEW.dpr').replaceAll('canvas.clientWidth','VIEW.w').replaceAll('canvas.clientHeight','VIEW.h')
 .replace("const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches","const reduced = false")
const flow=moduleSource(ts('core/fluid-tones')+fluid,'fluidToneColors,SITE_FLUID_PARAMS,attachFluidShader')
const id=randomBytes(16).toString('hex')
const root='/' + id
const readOpts=()=>JSON.parse(readFileSync('profile.json','utf8'))
const ffmpeg=process.argv[2] || 'ffmpeg'
const withAudio=existsSync('relink.m4a')
console.log(withAudio ? 'Using local relink.m4a' : 'Rendering silent video')
const css="body{margin:0;font:16px system-ui;background:#071925;color:white}canvas{width:100vw;max-height:89vh;object-fit:contain}output{display:block;text-align:center;padding:10px}"
const respond=(r,status,body='',ty='text/plain')=>{r.writeHead(status,{'Content-Type':ty+'; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; img-src data:; style-src 'unsafe-inline'; frame-ancestors 'none'"});r.end(body)}
let pos=0,queue=[],host,enc,opts,finished,mode,job=0
mkdirSync('proof',{recursive:true})
function prepare(full){
  job++;pos=0;opts=readOpts();mode=full?'full':'pilot'
  queue=full?Array.from({length:opts.frames},(_,i)=>i):opts.samples
  const imgs=Object.fromEntries(Object.entries(opts.images??{}).map(([name,file])=>[name,'data:image/png;base64,'+readFileSync(file).toString('base64')]))
  return '(()=>{const VIEW='+JSON.stringify({...opts,imgs,queue,icons,mode})+';\nconst HV='+etc+'const FLOW='+flow+'\n'+readFileSync('ui.js','utf8')+'\n})();'
}
function begin(){
 const audio=withAudio ? ['-i','relink.m4a','-map','0:v:0','-map','1:a:0','-c:a','copy'] : ['-map','0:v:0','-an']
 enc=spawn(ffmpeg,[
  '-hide_banner','-loglevel','error','-nostdin','-n','-framerate','60','-f','image2pipe','-vcodec','png','-i','pipe:0',
  ...audio,'-c:v','libx264','-threads','7','-profile:v','high','-pix_fmt','yuv420p',
  '-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd,format=yuv420p',
  '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
  '-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1',
  '-crf','13','-preset','medium','-movflags','+faststart','-t',String(opts.frames/60),
  '-metadata','title=Codex × HAAVK  ·  Relink','-metadata','comment=模拟录屏',opts.dest
 ],{windowsHide:true,stdio:['pipe','ignore','inherit']})
 enc.stdin.on('error',e=>console.log('FFmpeg stdin',e.message))
 finished=once(enc,'close')
}
const server=http.createServer(async(q,r)=>{
 try{
  if(q.headers.host!==host)return respond(r,403)
  const url=q.url
  const full=url===root+'/full.js'
  if(q.method==='GET' && [root+'/full',root+'/pilot'].includes(url)){
   const o=readOpts()
   return respond(r,200,'<!doctype html><meta charset=utf-8><title>Codex · HAAVK</title><style>'+css+'</style><canvas width="'+Math.round(o.w*o.dpr)+'" height="'+Math.round(o.h*o.dpr)+'"></canvas><output>WebGL2</output><script src="'+url+'.js"></script>','text/html')
  }
  if(q.method==='GET' && (full||url===root+'/pilot.js')){
   if(enc)return respond(r,409)
   const js=prepare(full)
   if(full&&existsSync(opts.dest))return respond(r,409)
   return respond(r,200,js,'application/javascript')
  }
  if(q.method!=='POST'||q.headers.origin!=='http://'+host||url!==root+'/'+mode+'/'+queue[pos]||pos>=queue.length)return respond(r,404)
  let parts=[],size=0
  for await(const chunk of q){size+=chunk.length;if(size>20e6)return respond(r,413);parts.push(chunk)}
  const b=Buffer.concat(parts)
  if(b.length<32||b.toString('hex',0,8)!=='89504e470d0a1a0a'||b.readUInt32BE(16)!==Math.round(opts.w*opts.dpr)||b.readUInt32BE(20)!==Math.round(opts.h*opts.dpr))return respond(r,422)
  if(mode==='full'){
   if(!enc)begin()
   if(!enc.stdin.write(b))await once(enc.stdin,'drain')
  }
  if(mode==='pilot'||opts.samples.includes(pos))writeFileSync('proof/'+('0000'+queue[pos]).slice(-4)+'.png',b)
  pos++;if(pos%120===0||pos===queue.length)console.log(mode,pos,queue.length)
  if(mode==='full'&&pos===queue.length){
   enc.stdin.end()
   const [code]=await finished
   if(code)throw Error('encode error '+code)
   console.log('ready '+opts.dest)
   clearTimeout(deadline);server.close()
  }
  respond(r,200,'ok')
 }catch(e){console.error(e);respond(r,500)}
})
const deadline=setTimeout(()=>{if(enc)enc.stdin.end();server.close()},1800000)
server.listen(0,'127.0.0.1',()=>{host='127.0.0.1:'+server.address().port;console.log('http://'+host+root+'/pilot','http://'+host+root+'/full')})
