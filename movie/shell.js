// App framing and sample content for this desktop mockup.
function top(){
 const hi=canvas(view.width*2,view.height*2)
 g=hi.getContext('2d');g.setTransform(dpr*2,0,0,dpr*2,0,0)
 const ink='#edf4fb',mid='#cae0ef',sub='#adc2d7'
 icon('arrow-left',25,20,18,.88);icon('arrow-right',57,20,18,.39);icon('sidebar',89,20,18,.93)
 ;['文件','编辑','视图','帮助'].forEach((t,i)=>text(t,126+i*45,20,13.5,ink))
 line(w-116,20,w-106,20,ink,1)
 box(w-71,15,9.5,9.5,.95,null,ink,1);line(w-28,15,w-18,25,ink,.98);line(w-28,25,w-18,15,ink,.98)
 // Workspace navigation on the unglazed shell.
 box(0,40,59.5,h-40,0,'rgba(12,18,27,.23)')
 box(60,40,287.5,h-40,0,'rgba(23,31,38,.14)')
 line(347.5,40,347.5,h,'#afcceb1c',.85)
 box(9,52,42,42,12,'#adbfd613')
 ;['home','chats','history','at','more'].forEach((n,i)=>icon(n,30,73+i*52,24,i===0?1:.91))
 circ(44,271,3.2,'#6274fa');line(15,312,45,312,'#b3ccde51')
 icon('branch',30,343,24,.91)
 circ(30,h-29,15.5,'#d4e3f4');text('H',30,h-29,14,'#173c4a',500,'center')
 text('Codex',78,71,20,ink,600);icon('chevron',149,73,14,.9)
 icon('bell',276,72,20,.94);icon('search',314,72,20,.95)
 icon('new-chat',91,122,21);text('新聊天',115,122,15,ink,500)
 circ(91,162,7,'#1474af');circ(89.7,160.7,5.2,'#62cdff');circ(88.7,160.2,3.8,'#9bdffa')
 text('Your dot',115,162,15,ink,500)
 text('项目',80,209,14,sub,500);icon('plus',318,209,17,.76)
 function group(name,y,items,active){
  icon('folder',91,y,20,.94);text(name,115,y,14.5,ink,500)
  if(active)dots3(317,y,.7)
  items.forEach((label,i)=>{
   const z=y+37*(1+i),sel=i===0&&active
   if(sel)box(69,z-18.5,270,37,11,'rgba(111,119,125,.23)')
   text(label,108,z,14.25,sel?'#f5fbff':ink,400)
  })
 }
 group('codex皮肤',247,['设置 Codex 动态背景','调试液态玻璃效果','检查 Windows 启动方式'],true)
 group('视觉实验',410,['极光着色器','优化 WebGL 性能'],false)
 group('Relink',537,['调整音频时间轴','整理启动动画素材'],false)
 text('聊天',80,663,14,sub);text('图形着色器入门',82,702,14.2,ink)
 text('导出透明图标',82,739,14.2,ink)
 text('codex皮肤',368,61,11.5,sub);text('设置 Codex 动态背景',368,81,15.6,ink,600)
 icon('terminal',w-108,71,19,.86);icon('panel',w-69,71,20,.93);dots3(w-29,71,.97)
 line(348,103,w,103,'rgba(118,128,139,.15)',1)
 const request='启动时播放哈夫克动画，进入对话后保留粒子交互。'
 box(centerX-13,141,393,43,20,'#d2e9ff13')
 text(request,centerX+6,162.5,15.55,ink)
 text('已换成哈夫克标志。鼠标扫过时，粒子会散开，移开后回到原位。',centerX-380,218,15.8,ink)
 icon('more',centerX-303,253,16,.65)
 g.save();g.lineWidth=1.45;g.strokeStyle=sub;g.lineCap='round';g.lineJoin='round'
 g.translate(centerX-378,244);g.scale(.8,.8)
 g.stroke(mk('M15 8V5Q15 3 13 3H5Q3 3 3 5V13Q3 15 5 15H8M10 8H19Q21 8 21 10V19Q21 21 19 21H10Q8 21 8 19V10Q8 8 10 8Z'))
 g.translate(38,0);g.stroke(mk('M8 11L14 3Q17 3 16 7L15 10H20Q22 10 21 14L19 20H8V11M3 10V20H7V10Z'));g.restore()
 const low=topLayer.getContext('2d')
 low.imageSmoothingQuality='high';low.drawImage(hi,0,0,view.width,view.height)
 hi.width=hi.height=1
 g=c
}
const fields=new Map()
function composer(x,y,t){
 const focus=t>=9.64
 glass(x,y,t)
 const phrase=t<10.05?'':t<10.42?'天空属于':'天空属于哈夫克。'
 const key=Number(focus)+phrase
 if(!fields.has(key)){
  const sx=Math.round(ic*dpr),sy=Math.round(id*dpr)
  const hi=canvas(sx*2,sy*2),lo=canvas(sx,sy)
  g=hi.getContext('2d')
  g.scale(dpr*2,dpr*2);g.translate(-ia,-ib)
  inputDetails(phrase,focus)
  g=lo.getContext('2d')
  g.imageSmoothingQuality='high';g.drawImage(hi,0,0,sx,sy)
  fields.set(key,lo);g=c
 }
 c.save();c.resetTransform()
 c.drawImage(fields.get(key),Math.round(ia*dpr),Math.round(ib*dpr))
 c.restore()
}
function inputDetails(phrase,focus){
 const cy=ib+id-23.75,right=ia+ic
 if(!phrase)text('随心输入',ia+13.5,ib+27,15.4,'#8ba1bbac')
 else text(phrase,ia+13.5,ib+27,15.4,'#eaf2fc')
 if(focus){let cx=ia+13.5+g.measureText(phrase).width*(phrase?1:0);line(cx,ib+16,cx,ib+37,'#d7efff',1.05)}
 icon('plus',ia+24,cy,19)
 g.save();g.translate(ia+54,cy-8.5);g.lineWidth=1.45;g.lineCap='round';g.lineJoin='round';g.strokeStyle='#ff721b'
 g.stroke(mk('M6.5 1L12.3 3.6V8.4Q12.3 13 6.5 16Q.7 13 .7 8.4V3.6ZM6.5 5V9M6.5 12V12.2'));g.restore()
 text('完全访问',ia+73,cy,14,'#ff721b')
 g.save();g.beginPath();g.arc(right-260,cy,5.3,0,Math.PI*2);g.strokeStyle='#455d72';g.lineWidth=2.1;g.stroke()
 g.beginPath();g.arc(right-260,cy,5.3,-1.57,1.89);g.strokeStyle='#9faec6';g.stroke();g.restore()
 icon('bolt',right-229,cy,15,.95)
 text('GPT-6.1 Sol',right-218,cy,14,'#e5f3fb',500);text('Ultra',right-141,cy,14,'#858efe')
 icon('chevron',right-97,cy,12,.74);icon('mic',right-64,cy,18,.97)
 circ(right-23,cy,15.5,phrase?'#f1f6ff':'#a7cbea45')
 icon(phrase?'sendBlack':'send',right-23,cy,18,phrase?1:.62)
}
