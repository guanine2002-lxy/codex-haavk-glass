import http from 'node:http'
import fs from 'node:fs'
const server=http.createServer((q,r)=>{
  const match = /^\/(0.8|2.5|3.2|4.5|test)?$/.exec(q.url)
  if(!match){r.writeHead(404);return r.end()}
  r.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
  let page=fs.readFileSync(new URL('../outputs/哈夫克预览.html',import.meta.url),'utf8')
  if(match[1] && match[1]!=='test') page=page.replace('const t = (now - start) * 1e-3;', 'const t = '+match[1]+';').replace('setTimeout(remove, 6800)','setTimeout(remove, 95000)')
  if(match[1]) page+='<output id="qaRender" style="position:fixed;z-index:2147483647;bottom:2px;left:5px;color:#99bafd;background:black;font:13px monospace"></output><script>setInterval(()=>{const s=window.__CODEX_GLASS__?.getStatus();document.getElementById("qaRender").textContent=[s?.intro.mode,s?.intro.count,s?.intro.visible,s?.centerIcon,s?.markMounted].join(" ")},240)</script>'
  r.end(page)
}).listen(0,'127.0.0.1',()=>console.log(server.address()))
setTimeout(()=>server.close(),300000)
