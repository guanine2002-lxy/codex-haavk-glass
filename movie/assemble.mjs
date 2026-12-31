import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const r=f=>readFileSync(f,'utf8')
const output=['draw.js','motion.js','shell.js','render.js'].map(r).join('\n')
writeFileSync('ui.js',output)
const pf=JSON.parse(r('layout.json')),hot=JSON.parse(r('pointer/hotspots.json'))
const px=pf.cursorSize
pf.images={...pf.images,arrow:'pointer/arrow-'+px+'.png',ibeam:'pointer/ibeam-'+px+'.png',hand:'pointer/hand-'+px+'.png'}
pf.hot={}
for(const n of ['arrow','ibeam','hand']){
 const at=hot[n][px];pf.hot[n]=[at.x,at.y]
}
writeFileSync('profile.json',JSON.stringify(pf,null,2))
