// New recording pass: real cursor hotspots, measured layout, original skin mesh and particles
const [ia,ib,ic,id]=VIEW.input
const inputBounds=(x,y)=>x>ia+12&&x<ia+ic-12&&y>ib+8&&y<ib+id-48
const within=(x,y,a,b,width,height)=>x>=a&&x<a+width&&y>=b&&y<b+height
const exactPointer=(x,y)=>[Math.round(x*dpr)/dpr,Math.round(y*dpr)/dpr]
function ptrKnots(){
  const p=(t,x,y)=>[t,centerX+x*ds,centerY+y*ds]
  const r=(t,x,y)=>[t,ia+x,ib+y]
  return [
   p(4,585,122),p(5.94,585,122),p(6.02,573,117),p(6.09,501,91),p(6.20,341,6),p(6.32,188,-71),
   p(6.425,134,-103),p(6.52,100,-118),p(6.61,92,-123),p(6.69,90,-125),
   p(6.75,82,-129),p(6.84,55,-156),p(6.94,1,-181),p(7.02,-27,-190),p(7.06,-37,-190),
   p(7.16,-94,-178),p(7.25,-139,-132),p(7.34,-147,-92),p(7.43,-122,-50),
   p(7.55,-46,-35),p(7.665,5,-54),p(7.8,98,-106),p(7.91,136,-122),p(7.98,149,-123),p(8.05,149,-123),
   p(8.16,164,-91),p(8.29,231,116),p(8.415,257,263),p(8.48,240,293),
   p(8.55,198,297),p(8.66,88,296),p(8.81,-137,288),p(8.91,-252,284),p(9.06,-334,291),p(9.15,-342,296),
   r(9.32,182,-36),r(9.40,150,9),r(9.49,132,27),r(9.53,131,28),r(9.73,131,28),
   r(9.84,138,29),r(9.92,181,29),r(10.03,287,22),r(10.23,ic-188,-7),r(10.36,ic-104,-38),
   r(10.50,ic-77,-45),r(10.61,ic-73,-46),r(11.2,ic-73,-46)]
}
const way=ptrKnots()
function pointer(t){
 const v=curve(t,way),a=curve(t-.008,way)
 if(t<=5.94)return exactPointer(way[0][1],way[0][2])
 const f=clamp(Math.hypot(v[0]-a[0],v[1]-a[1])/3)
 return exactPointer(v[0]+f*(.36*Math.sin(90*t)+.2*Math.sin(173*t)),v[1]+f*(.63*Math.sin(61*t)+.31*Math.sin(142*t)))
}
function cursor(x,y,t) {
 if(t<5.43)return
 const kind=inputBounds(x,y)?'ibeam':'arrow'
 const cursor=icons[kind],hot=VIEW.hot[kind]
 c.save();c.resetTransform()
 if(kind==='ibeam'&&VIEW.invertBeam)c.globalCompositeOperation='difference'
 if(kind==='arrow'&&VIEW.pointerShadow){c.shadowColor='#0006';c.shadowBlur=2;c.shadowOffsetX=1;c.shadowOffsetY=1}
 c.drawImage(cursor,Math.round(x*dpr)-hot[0],Math.round(y*dpr)-hot[1])
 c.restore()
}
const gx=Math.ceil(w/104),gy=Math.ceil(h/104)
const points=Array.from({length:(gx+1)*(gy+1)},(_,i)=>({a:i%(gx+1)*w/gx,b:Math.floor(i/(gx+1))*h/gy,x:0,y:0,d:0}))
function mesh(t,x,y){
 const follow=1-Math.exp(-(1000/60)/110)
 for(const pt of points){
  const dx=pt.a-x,dy=pt.b-y,r=Math.max(1,Math.hypot(dx,dy))
  pt.d=t<5.94?0:Math.exp(-((r/190)**2))
  pt.x+=(26*pt.d*dx/r-pt.x)*follow
  pt.y+=(26*pt.d*dy/r-pt.y)*follow
 }
 c.save();c.beginPath()
 points.forEach((pt,i)=>{
  const join=other=>{c.moveTo(pt.a+pt.x,pt.b+pt.y);c.lineTo(other.a+other.x,other.b+other.y)}
  if(i%(gx+1)<gx)join(points[i+1]);if(i<gy*(gx+1))join(points[i+gx+1])
 })
 c.strokeStyle='rgba(93,131,179,.09)';c.lineWidth=.7;c.stroke()
 for(const pt of points){
  const size=2.6+pt.d*1.2;c.globalAlpha=.18+.2*pt.d;c.fillStyle='#658bb9'
  c.fillRect(pt.a+pt.x-size/2,pt.b+pt.y-size/2,size,size)
 }
 for (const [l,b,du,delay,size] of [[.09,.08,8,0,7],[.13,.05,10,2.5,5],[.17,.1,9,5,6],[.82,.09,11,1.5,8],[.87,.06,8,4,5]]){
  const phase=((t-delay)/du)%1;if(phase<0)continue
  const f=phase**1.68
  c.strokeStyle='#a9c6ef';c.lineWidth=size/8;c.globalAlpha=.5*clamp(phase<.1?phase*10:1-((phase-.1)/.9)**1.68)
  c.beginPath();c.arc(l*w+8*f,h*(1-b)-150*f,size*3/8,0,6.2832);c.stroke()
 }
 for(const [l,v,j]of [[.42,.14,1],[.70,.32,3],[.18,.72,2],[.86,.56,4]]){
  c.globalAlpha=.1+.14*(1-Math.cos((t+j)*Math.PI*2/5));circ(l*w,v*h,1.5,'#7ea4df')
 }
 c.restore()
}
const blurred=canvas(),blur=blurred.getContext('2d')
function glass(x,y,t){
 const over=within(x,y,ia,ib,ic,id),f=S(9.35,9.49,t)*(1-S(10.12,10.31,t)),dx=clamp((x-ia)/ic-.5,-.5,.5)
 const amount=f*.009,delta=ic*amount
 const X=ia-delta*.5,Y=ib-f*.5,W=ic+delta,H=id+f
 const extra=50
 const bx=Math.round((ia-extra)*dpr),by=Math.round((ib-extra)*dpr),bw=Math.round((ic+extra*2)*dpr),bh=Math.round((id+extra*2)*dpr)
 blur.save();blur.filter='blur('+20*dpr+'px)';blur.drawImage(view,bx,by,bw,bh,bx,by,bw,bh);blur.restore()
 c.save();c.shadowColor='#02060e80';c.shadowBlur=35*dpr;c.shadowOffsetY=10*dpr;box(X,Y,W,H,26,'rgba(34,38,47,.8)');c.restore()
 c.save();p(X,Y,W,H,26);c.clip()
 c.save();c.resetTransform();c.drawImage(blurred,0,0);c.restore()
 box(X,Y,W,H,26,'rgba(34,38,47,.07)')
 if(over)wash(x,y,180,'rgba(76,239,230,.17)')
 c.restore();box(X+.5,Y+.5,W-1,H-1,26,null,'rgba(148,180,220,.32)',1)
}
function main(t){
 const [x,y]=pointer(t)
 stream.render((t+(VIEW.offset||0))*1000)
 c.drawImage(bg,0,0,w,h)
 mesh(t,x,y)
 particles(t,x,y)
 c.drawImage(topLayer,0,0,w,h)
 composer(x,y,t)
 cursor(x,y,t)
}
