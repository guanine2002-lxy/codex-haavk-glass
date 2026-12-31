// SPDX-License-Identifier: AGPL-3.0-only
// The intro is computed from the two emblem outlines and the segmented wordmark.
// One signed-distance atlas, a moving camera and a pair of studio light sweeps.
import {pieces} from './haavk-shape.ts'

const total=5.35
let atlas:Float32Array|undefined
export function signedField():Float32Array {
  if(atlas)return atlas
  const dim=1024, data=new Float32Array(dim*dim).fill(116*116)
  const inside=new Uint8Array(data.length)
  for(const poly of pieces){
    for(let j=0;j<poly.length;j+=2){
      const x=poly[j]+161, y=poly[j+1]+152
      const u=poly[(j+2)%poly.length]+161,v=poly[(j+3)%poly.length]+152
      const dx=u-x,dy=v-y,len=dx*dx+dy*dy
      // Even-odd scanline fill. The contours do not overlap.
      for(let b=Math.min(y,v);b<Math.max(y,v);b++){
        const h=Math.ceil(x+(b+.5-y)*dx/dy-.5)
        for(let a=0;a<h;a++)inside[b*dim+a]^=1
      }
      const l=Math.max(0,Math.min(x,u)-116),r=Math.min(dim,Math.max(x,u)+116)
      const t=Math.max(0,Math.min(y,v)-116),d=Math.min(dim,Math.max(y,v)+116)
      for(let b=t;b<d;b++){
        const q=b+.5-y
        for(let a=l;a<r;a++){
          const p=a+.5-x,f=Math.max(0,Math.min(1,(p*dx+q*dy)/len))
          const xx=p-f*dx,yy=q-f*dy,sq=xx*xx+yy*yy,idx=b*dim+a
          if(sq<data[idx])data[idx]=sq
        }
      }
    }
  }
  for(let i=0;i<data.length;i++)data[i]=Math.sqrt(data[i])*(inside[i]?-1:1)
  atlas=data;return data
}
const vs=`#version 300 es
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(p*2.-1.,0.,1.);
}`
const fs=`#version 300 es
precision highp float;
uniform vec2 res;
uniform float t;
uniform highp sampler2D field;
out vec4 pixel;
float D(vec2 p){return texture(field,p/1024.+.5).r;}
float sat(float v){return clamp(v,0.,1.);}
float bell(float x){return exp(-x*x);}
float light(vec2 p,vec2 dir,float width){return exp(-abs(dot(p,dir))/width);}
vec3 pigment(vec2 p) {
  p+=vec2(351.,360.);
  if(p.y>540.){
    float f=max(0.,1.-p.x/610.);
    return vec3(163.*f*f-.35*(p.y-604.)*f+5.,153.+72.*f-.10*(p.y-650.)+20.*max(0.,(p.x-570.)/120.),253.)/255.;
  }
  float f=sat((.47*p.x+.90*p.y-165.)/500.);
  return vec3(247.-205.*f,250.-58.*f,251.+4.*f)/255.;
}
void main(){
 vec2 k=gl_FragCoord.xy-.5*res;k.y=-k.y;
 float landing=smoothstep(2.68,4.4,t);
 float zoom=1.+1.43*exp(-1.40*t)+.27*(1.-smoothstep(1.63,4.29,t));
 float scale=min(res.y*.685/720.,res.x*.795/702.)*zoom;
 vec2 p=k/scale+vec2(9.,-2.)*(1.-landing);
 float tilt=-.018*pow(1.-smoothstep(.0,1.6,t),2.);
 p=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p;
 float dist=D(p),a=abs(dist),aa=clamp(.63/scale,.45,4.);
 float mask=1.-smoothstep(-aa,aa,dist);
 vec3 base=pigment(p);
 float u=p.x+p.y,v=p.x-p.y;
 vec3 pearl=vec3(.97,.987,1.);
 vec3 cyan=vec3(.13,.74,1.);
 float arrival=smoothstep(-.08,.47,t);
 float baseLight=smoothstep(.22,2.31,t);
 float band=bell((p.x-.36*p.y+184.-162.*t)/115.)+.82*bell((u-47.+t*59.)/84.)
       +.42*bell((p.y-235.+133.*t)/83.);
 float word=smoothstep(131.,211.,p.y);
 float gate=mix(1.,smoothstep(.72,1.86,t),word);
 float flicker=.48+.52*cos(.018*p.y+.032*p.x+3.2*t);
 float led=(.064+.92*band+.57*baseLight+.45*flicker)*gate;
 float trail=exp(-a/2.3)+.37*exp(-a/8.5)+.155*exp(-a/27.)+.071*exp(-a/63.);
 vec2 g=vec2(D(p+vec2(1.,0.))-D(p-vec2(1.,0.)),D(p+vec2(0.,1.))-D(p-vec2(0.,1.)))*.5;
 float bevel=pow(abs(dot(g,vec2(cos(t*1.7),sin(t*1.7)))),3.);
 float lineGain=1.-smoothstep(2.94,4.23,t);
 vec3 silver=mix(pearl,cyan,smoothstep(1.9,3.8,t)*(.24+.33*sin(.012*u)));
 vec3 c=silver*led*lineGain*(trail*(.73+.40*bevel)+.055*band*mask);
 // Thin projected beams aligned to the upright edges and the diagonal cuts.
 float cross1=exp(-min(min(abs(p.x+39.),abs(p.x-45.)),min(abs(p.x+80.),abs(p.x-85.)))/1.7);
 float cross2=exp(-min(min(abs(u+34.),abs(u+8.)),abs(v-262.))/1.83);
 float cross3=exp(-min(abs(p.y-225.),abs(p.y-355.))/1.5);
 float rays=(cross1+cross2+cross3)*(.18+.82*band)*exp(-length(p)*.002);
 c+=pearl*(.19*rays+.013*band)*lineGain*gate;
 vec2 sun=p-vec2(-92.+52.*t,45.-74.*t);
 float spoke=light(sun,vec2(1,0),5.)+.80*light(sun,vec2(.707,.707),3.3);
 c+=pearl*(.31*spoke+.15)*exp(-length(sun)*.011)*bell((t-.72)/.79);
 float blue=smoothstep(2.03,2.86,t)*(1.-smoothstep(3.37,4.2,t));
 float sep=pow(1.-smoothstep(2.32,3.93,t),1.6);
 for(int i=0;i<3;i++){
    float j=float(i+1);
    vec2 b=p-vec2(1.,-.98)*(14.+j*27.)*sep;
    if(i==1)b=p+vec2(.75,-1.)*37.*sep;
    float e=abs(D(b));
    c+=blue*vec3(.04,.46,.96)*(.88*exp(-e/1.58)+.24*exp(-e/8.3))*
       (.17+.83*bell((b.y+168.-151.*cos(.014*b.x+j+t*2.)) / 187.));
 }
 float wave=t-.00083*p.x-.00053*p.y-.11*word;
 float painted=smoothstep(2.62,3.86,wave);
 float wick=bell((wave-3.3)/.23);
 vec3 body=base*mix(.72,1.,smoothstep(2.8,4.3,t));
 float sheen=bell((p.x+.15*p.y-358.*(t-3.52))/42.);
 float sheen2=bell((p.x+.25*p.y-280.*(t-3.21))/79.);
 vec3 steel=mix(vec3(.032,.085,.145),vec3(.77,.88,.97),sat(.17+.42*cos(.019*u+t*3.7)+.54*sheen2+.32*bevel));
 vec3 metal=mix(steel,body,smoothstep(3.02,4.12,wave));
 c+=mask*(metal*painted+pearl*(.33*sheen+.16*sheen2+.29*wick)*blue);
 c+=mask*lineGain*gate*(.12+.18*bevel)*exp(-a/14.);
 // A small moving anamorphic flare crosses the intersection of the two plates.
 vec2 l=p-vec2((t-3.22)*724.,62.-50.*(t-3.22));
 float r=length(l),f=bell((t-3.2)/.50);
 vec3 glow=vec3(.095,.55,1.)*exp(-r*.009)+vec3(.22,.85,1.)*exp(-r*.024);
 glow+=vec3(.75,.95,1.)*(exp(-r*.067)+.40*exp(-abs(l.y)*.35-abs(l.x)*.005));
 c+=f*glow;
 c+=vec3(.025,.123,.21)*blue*exp(-a/34.);
 c=mix(c,base*mask,smoothstep(3.96,4.45,t));
 pixel=vec4(c*arrival,1.);
}`

function scene(canvas:HTMLCanvasElement){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'})
  if(!gl)throw new Error('webgl2')
  const program=gl.createProgram()!
  for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]] as const){
    const shader=gl.createShader(kind)!
    gl.shaderSource(shader,source);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader)||'shader')
    gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('link')
  gl.useProgram(program)
  const texture=gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D,texture)
  for(const param of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR)
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R16F,1024,1024,0,gl.RED,gl.FLOAT,signedField())
  if(gl.getError()!==gl.NO_ERROR)throw new Error('atlas')
  const time=gl.getUniformLocation(program,'t'), res=gl.getUniformLocation(program,'res')
  return {
    render(t:number){gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(res,canvas.width,canvas.height);gl.uniform1f(time,t);gl.drawArrays(gl.TRIANGLES,0,3)},
    dispose(){gl.deleteTexture(texture);gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext()}
  }
}
function flat(canvas:HTMLCanvasElement){
  const ctx=canvas.getContext('2d')!
  return {render(t:number){
    const w=canvas.width,h=canvas.height,k=Math.min(w*.795/702,h*.685/720)*(1+1.36*Math.exp(-t*1.26))
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.translate(w/2,h/2);ctx.scale(k,k);ctx.translate(-351,-360)
    const grad=ctx.createLinearGradient(246,32,600,660)
    grad.addColorStop(0,'#fcffff');grad.addColorStop(.6,'#7dd8ff');grad.addColorStop(1,'#019afa')
    for(const poly of pieces){
      ctx.beginPath();ctx.moveTo(poly[0],poly[1])
      for(let i=2;i<poly.length;i+=2)ctx.lineTo(poly[i],poly[i+1])
      ctx.closePath();ctx.strokeStyle=grad;ctx.lineWidth=2.6;ctx.shadowColor='#72d7ff'
      ctx.shadowBlur=Math.max(0,14*(1-Math.max(0,t-3.3)));ctx.globalAlpha=Math.min(1,t)
      ctx.setLineDash([t*1000,9000]);ctx.stroke()
      ctx.fillStyle=grad;ctx.globalAlpha=Math.max(0,Math.min(1,(t-2.7)*.85));ctx.fill()
    }
  },dispose(){}}
}

export function makeIntro(){
  let stop:(()=>void)|null=null
  let mode='pending',count=0
  function play(){
    stop?.()
    const wrap=document.createElement('div')
    wrap.setAttribute('aria-hidden','true');wrap.className='cg-haavk-intro'
    wrap.style.cssText='position:fixed;inset:0;z-index:2147483646;pointer-events:auto;overflow:hidden;background:#000;user-select:none;cursor:pointer;-webkit-app-region:no-drag'
    let canvas=document.createElement('canvas')
    let r:ReturnType<typeof scene>
    try{r=scene(canvas);mode='webgl2'}catch{canvas=document.createElement('canvas');r=flat(canvas);mode='canvas2d'}
    canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none'
    wrap.append(canvas);document.body.append(wrap);count++
    let raf=0,start=-1,last=-1,closed=false
    function remove(){
      if(closed)return
      closed=true;cancelAnimationFrame(raf);clearTimeout(watchdog)
      for(const name of events)window.removeEventListener(name,skip,true)
      document.removeEventListener('visibilitychange',hidden)
      wrap.remove();stop=null;r.dispose()
    }
    function hidden(){if(document.hidden)remove()}
    function skip(e:Event){
      // The first click belongs to the intro. Never click a control hidden underneath it.
      if(e.type!=='keydown' || ['Escape','Enter',' '].includes((e as KeyboardEvent).key)){
        e.preventDefault()
        e.stopImmediatePropagation()
      }
      remove()
    }
    function draw(now:number){
      if(closed)return
      if(start<0)start=now
      const t=(now-start)*.001
      if(t>=total){remove();return}
      raf=requestAnimationFrame(draw)
      if(last>=0&&now-last<15)return
      last=now
      const ar=Math.min(devicePixelRatio||1,Math.sqrt(2250000/(Math.max(1,innerWidth*innerHeight))))
      const w=Math.max(1,Math.round(innerWidth*ar)),h=Math.max(1,Math.round(innerHeight*ar))
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      const fade=Math.min(1,Math.max(0,(t-4.73)/.62))
      wrap.style.opacity=String(1-fade*fade*(3-2*fade))
      try{r.render(t)}catch{remove()}
    }
    const events=['keydown','pointerdown','wheel'] as const
    const watchdog=window.setTimeout(remove,6800)
    for(const name of events)window.addEventListener(name,skip,{capture:true,passive:false})
    document.addEventListener('visibilitychange',hidden)
    stop=remove;raf=requestAnimationFrame(draw)
  }
  return {play,stop(){stop?.()},status(){return {mode,count,visible:!!stop}}}
}
