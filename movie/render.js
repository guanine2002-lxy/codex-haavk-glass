function draw(t){
 c.setTransform(dpr,0,0,dpr,0,0)
 if(t>=4.57) main(t)
 if(t<4.57){open.render(t);c.drawImage(intro,0,0,w,h)}
 else if(t<5.55){
   // Bring the two marks to exactly the same scale and position before dissolving.
   const u=S(4.57,5.27,t),zoom=mix(1,span/Math.min(h*.685*702/720,w*.795),u)
   const dx=mix(w*.5,centerX,u),dy=mix(h*.5,centerY,u)
   box(0,0,w,h,0,'rgba(0,0,0,'+(1-S(4.57,5.45,t))+')')
   open.render(t)
   c.save();c.globalCompositeOperation='screen';c.globalAlpha=1-S(5.03,5.55,t)
   c.drawImage(intro,dx-w*zoom*.5,dy-h*zoom*.5,w*zoom,h*zoom)
   c.restore()
 }
}
async function init(){
 for(const [n,d] of Object.entries({...VIEW.icons,sendBlack:VIEW.icons.send})){
  const color=n==='sendBlack'?'#081b2a':'#eaf5ff'
  const s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" stroke="'+color+'" fill="'+(['home','bolt'].includes(n)?color:'none')+'" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>'
  const im=new Image();im.src='data:image/svg+xml,'+encodeURIComponent(s)
  await im.decode();icons[n]=im
 }
 await document.fonts.ready
 for(const [name,url] of Object.entries(VIEW.imgs)){const im=new Image;im.src=url;await im.decode();icons[name]=im}
 top()
 let n=0,future=Promise.resolve(),lastFrame=-1
 for(const i of VIEW.queue){
   if(VIEW.mode==='pilot'&&i>=300)for(let k=Math.max(300,lastFrame+1);k<i;k++){const t=k/60;particles(t,...pointer(t))}
   draw(i/60)
   const buf=await new Promise(done=>view.toBlob(done,'image/png'))
   if(!buf)throw Error('PNG frame failed')
   await future
   future=fetch(location.pathname+'/'+i,{method:'POST',body:buf}).then(r=>{if(!r.ok)throw Error(r.status)})
   n++;lastFrame=i;info.textContent=VIEW.mode+'   '+n+' / '+VIEW.queue.length
 }
 await future;info.textContent='Export complete   '+n+' frames';open.dispose();stream.dispose()
}
init().catch(e=>{info.textContent=e.stack||e.message})
