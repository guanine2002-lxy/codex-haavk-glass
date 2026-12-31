// Offline composition of a fictional, privacy-safe Codex window using the skin's shaders.
'use strict';
const view=document.querySelector('canvas'), info=document.querySelector('output')
const c=view.getContext('2d',{alpha:false,willReadFrequently:false})
const w=VIEW.w,h=VIEW.h,dpr=VIEW.dpr,canvas=(x=view.width,y=view.height)=>Object.assign(document.createElement('canvas'),{width:x,height:y})
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
function S(a,b,t){let f=clamp((t-a)/(b-a));return f*f*(3-2*f)}
const mix=(a,b,t)=>a+(b-a)*t
const intro=canvas(),bg=canvas(),topLayer=canvas()
const open=HV.scene(intro),stream=FLOW.attachFluidShader(bg,{...FLOW.SITE_FLUID_PARAMS,...FLOW.fluidToneColors(true,VIEW.hue||320,25)})
if(!stream.available||!stream.render)throw Error('WebGL2 unavailable')
const icons={},colors=['#edf7ff','#bad1de','#93b4c3']
const mk=(path)=>new Path2D(path)
const centerX=VIEW.cx,centerY=VIEW.cy,span=VIEW.size
const dot=HV.sample(VIEW.pitch||6,true),ds=span/702
let g=c
const p=(x,y,b,a,r)=>{g.beginPath();g.roundRect(x,y,b,a,r)}
const box=(x,y,b,a,r,col,line,weight=1)=>{p(x,y,b,a,r);if(col){g.fillStyle=col;g.fill()}if(line){g.strokeStyle=line;g.lineWidth=weight;g.stroke()}}
const circ=(x,y,r,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
const line=(x,y,x2,y2,color='#e7f3ff26',weight=1)=>{g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.strokeStyle=color;g.lineWidth=weight;g.stroke()}
function text(s,x,y,sz=14,col=colors[0],wt=400,align='left'){
  g.textRendering='geometricPrecision';g.fillStyle=col;g.textAlign=align;g.textBaseline='middle';g.font=wt+' '+sz+'px "Segoe UI","Microsoft YaHei","Microsoft YaHei UI",sans-serif'
  g.fillText(s,x,y)
}
function icon(name,x,y,sz=19,alpha=1){g.save();g.globalAlpha*=alpha;g.drawImage(icons[name],x-sz/2,y-sz/2,sz,sz);g.restore()}
const wash=(x,y,r,color)=>{const k=g.createRadialGradient(x,y,0,x,y,r);k.addColorStop(0,color);k.addColorStop(1,'rgba(30,112,179,0)');g.fillStyle=k;g.fillRect(x-r,y-r,r*2,r*2)}
function plate(x,y,a,b,r,opacity){
  g.save();g.shadowColor='#040a1b49';g.shadowBlur=26;g.shadowOffsetY=7;
  box(x,y,a,b,r,'rgba(12,31,45,'+opacity+')')
  g.restore()
  let m=g.createLinearGradient(x,y,x+a,y+b)
  m.addColorStop(0,'#efffff66');m.addColorStop(.2,'#ccedff28');m.addColorStop(.7,'#d2efff17');m.addColorStop(1,'#9adaff50')
  let s=g.createLinearGradient(x,y,x+a*.55,y+b)
  s.addColorStop(0,'#bde9ff0c');s.addColorStop(.43,'#9ebbeb04');s.addColorStop(1,'#a3caff08')
  box(x,y,a,b,r,s,m,1.04)
}
const dots3=(x,y,a=1)=>{g.save();g.globalAlpha=a;for(let k=-1;k<2;k++)circ(x+k*5.5,y,1.4,colors[0]);g.restore()}

function curve(t,knots) {
  let i=0;while(i+1<knots.length-1 && t>knots[i+1][0])i++
  const a=knots[Math.max(0,i-1)],b=knots[i],d=knots[i+1],e=knots[Math.min(knots.length-1,i+2)]
  const u=clamp((t-b[0])/(d[0]-b[0]))
  return [1,2].map(k=>{
   const p=b[k],q=d[k],m=(d[k]-a[k])*(d[0]-b[0])/(d[0]-a[0]),n=(e[k]-b[k])*(d[0]-b[0])/(e[0]-b[0])
   return p+u*(m+u*(3*(q-p)-2*m-n+u*(2*(p-q)+m+n)))
  })
}

function particles(t,x,y){
 const dx=(x-centerX)/ds+351,dy=(y-centerY)/ds+360
 g.save();g.translate(centerX,centerY);g.scale(ds,ds);g.translate(-351,-360)
 g.globalAlpha=(VIEW.opacity||.55)*S(5.17,5.56,t)
 let col=''
 for(const d of dot){
  let tx=0,ty=0
  const a=d.x-dx,b=d.y-dy,rr=Math.sqrt(a*a+b*b)
  if(t>5.5 && rr<153 && rr>0){
   const kick=105*(1-rr/153)**1.5
   tx=(a-d.twist*b)*kick/rr;ty=(b+d.twist*a)*kick/rr
  }
  const k=tx||ty?630:220,z=tx||ty?36:19
  d.vx+=((tx-d.dx)*k-z*d.vx)/60;d.vy+=((ty-d.dy)*k-z*d.vy)/60
  d.dx+=d.vx/60;d.dy+=d.vy/60;if(Math.abs(d.dx)+Math.abs(d.dy)<.05&&Math.abs(d.vx)+Math.abs(d.vy)<.6)d.dx=d.dy=d.vx=d.vy=0
  if(col!==d.color)g.fillStyle=col=d.color
  g.fillRect(d.x+d.dx-(VIEW.pitch||6)*.325,d.y+d.dy-(VIEW.pitch||6)*.325,(VIEW.pitch||6)*.65,(VIEW.pitch||6)*.65)
 }
 g.restore()
}
