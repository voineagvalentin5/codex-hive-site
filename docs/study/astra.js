(()=>{
const planets=['Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune']
const colors=['#c6b5a2','#f3c18a','#48b4ff','#fe7646','#f1bc8f','#f2d88b','#77e7df','#547dfa']
const years=[.241,.615,1,1.881,11.86,29.46,84.02,164.8],au=[.387,.723,1,1.524,5.203,9.54,19.19,30.07]
const css=document.createElement('style')
css.textContent=`
#launchAstra{color:#9cfaff;background:#071d2bf2;border-color:#4ec7e0;box-shadow:inset 0 0 14px #47cce527}
#skyRoom{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;border:0;border-radius:0;padding:0;background:#030a12;overflow:hidden;color:#dffaff}
#skyRoom[open]{display:grid;place-items:center}
#skyStage{position:relative;width:min(100vw,177.77dvh);aspect-ratio:16/9;background:url(lab.png) center/100% 100%;container-type:inline-size}
#skyRoom.deep #skyStage{width:100%;height:100%;background:radial-gradient(ellipse at 50% 45%,#0d2441,#01040c 74%)}
#skyCanvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
#skyRoom nav{position:absolute;left:0;right:0;display:flex;justify-content:center;align-items:center;padding:10px;gap:6px}
#skyRoom button,#skyRoom a,#skyRoom select{color:#ecfcff;background:#061725ed;border:1px solid #49859a;font:14px system-ui;border-radius:7px;padding:10px 14px;min-height:42px}
#skyRoom button:hover,#skyRoom button:focus-visible,#skyRoom .focus{background:#0b4257;border-color:#80faff}
#skyRoom .topSky{top:0;justify-content:space-between;pointer-events:none}
.topSky>*{pointer-events:auto}
#skyControls{bottom:0;background:linear-gradient(transparent,#020711)}
#skyData{position:absolute;top:5%;left:30%;width:40%;height:22%;display:grid;place-content:center;text-align:center;pointer-events:none;color:#93f3ff;text-shadow:0 0 12px #0785ba;font:500 1.19cqw system-ui;letter-spacing:.05em}
#skyData strong{font:2.5cqw Georgia;color:#fff3d3}
#skyData em{font:1cqw system-ui;color:#c1d9e1;margin-top:.6cqw}
.deep #skyData{top:6%;height:auto;font-size:14px}.deep #skyData strong{font-size:24px}.deep #skyData em{font-size:12px}
@media(max-aspect-ratio:1/1){#skyStage{width:100%;height:61dvh;aspect-ratio:auto}#skyData,.deep #skyData{position:fixed;top:10dvh;left:0;width:100%;height:13dvh;font-size:14px;background:#04101be8}#skyData strong,.deep #skyData strong{font-size:24px}#skyData em,.deep #skyData em{font-size:12px}#skyRoom nav{padding:8px 5px}#skyControls{padding-bottom:max(12px,env(safe-area-inset-bottom))!important}}
@media(max-width:780px),(max-height:510px){#skyRoom button,#skyRoom a,#skyRoom select{padding:6px 9px;min-height:35px;font-size:12px}#skyRoom nav{gap:4px;padding:5px}#skyRoom .topSky{padding-top:max(6px,env(safe-area-inset-top))}}
@media(max-height:510px){#skyData{font-size:1.45cqw}#skyData em{font-size:1.22cqw}.deep #skyData{top:1%}.deep #skyData em{display:none}}
@media(max-width:620px){header nav #launchAstra{padding:6px 11px}header nav{width:160px!important}}
`
document.head.append(css)
$('flip').insertAdjacentHTML('afterend','<button id=launchAstra>✧ Astra</button>')
const d=document.createElement('dialog');d.id='skyRoom'
d.innerHTML=`<div id=skyStage><canvas id=skyCanvas tabindex=0 aria-label="Solar system. Drag to rotate, use plus and minus to zoom, or select a planet below."></canvas><div id=skyData aria-live=polite></div></div>
<nav class=topSky><button id=leaveSky>‹ Return to desk</button><button class=focus id=expandSky>Immerse ↗</button></nav>
<nav id=skyControls><select id=pickSky aria-label="Select planet"><option value="-1">Solar system</option></select><button id=outSky aria-label="Zoom out">−</button><button id=inSky aria-label="Zoom in">+</button><button id=playSky>Pause</button><button id=speedSky>1×</button><a href="https://astra.codex-hive.com/" target="_blank" rel=noopener>Hive Astra ↗</a></nav>`
document.body.append(d)
planets.forEach((n,i)=>$('pickSky').add(new Option(n,i)))
const c=$('skyCanvas'),x=c.getContext('2d'),tau=2*Math.PI,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
let deep=false,selected=-1,zoom=1,angle=0,tilt=.24,speed=1,paused=reduce,t=0,start=0,last=0,anim,hits=[],w,h,ending=false
const corners=[[.18,.43],[.82,.43],[.945,.866],[.055,.866]]
function info(){
 let i=selected
 $('skyData').innerHTML=i<0?'<strong>Astra</strong>Drag to rotate · Select a planet<em>Illustrative scale · Circular orbits</em>':'<strong>'+planets[i]+'</strong>'+au[i]+' AU from Sun · '+years[i]+' Earth yr<em>Mean distance · Orbital period · Illustrative scale</em>'
 $('pickSky').value=i;$('playSky').textContent=paused?'Play':'Pause';$('expandSky').textContent=deep?'↙ Tabletop':'Immerse ↗'
}
function resize(){let k=Math.min(devicePixelRatio,2);w=c.width=Math.round(c.clientWidth*k);h=c.height=Math.round(c.clientHeight*k)}
new ResizeObserver(resize).observe(c)
function path(points,color,size,fill){
 x.beginPath();points.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));if(fill){x.closePath();x.fillStyle=fill;x.fill()}x.strokeStyle=color;x.lineWidth=size;x.stroke()
}
function light(a,b,r,color){
 let g=x.createRadialGradient(a,b,0,a,b,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');x.fillStyle=g;x.fillRect(a-r,b-r,r*2,r*2)
}
function draw(now){
 if(!d.open)return
 const dt=Math.min(.05,(now-last)/1000);last=now
 let phase=reduce?1:Math.min(1,(now-start)/1600);if(ending)phase=1-phase
 if(ending&&phase<=0){d.close();return}
 if(!paused)t+=dt*speed
 anim=requestAnimationFrame(draw)
 if(!w||!h)return
 x.clearRect(0,0,w,h);x.save()
 const a=w*.5,b=h*(deep?.54:.645),s=Math.min(w,h),u=Math.max(1,s/560),cs=corners.map(([i,j])=>[w*i,h*j])
 if(!deep){
 x.beginPath();cs.forEach(([i,j],n)=>n?x.lineTo(i,j):x.moveTo(i,j));x.closePath();x.clip()
 x.fillStyle='#00182a55';x.fillRect(0,0,w,h)
 x.globalCompositeOperation='lighter'
 cs.forEach(([i,j],n)=>{
 let [k,l]=cs[(n+1)%4],p=clamp(phase*3,0,1)
 light(i,j,s*.12,'#22cbff99');light(i,j,s*.035,'#adffff')
 path([[i,j],[i+(k-i)*p,j+(l-j)*p]],'#6dffff',3*u)
 let q=clamp((phase-.2)*3,0,1),A=i+(a-i)*q,B=j+(b-j)*q
 let beam=x.createLinearGradient(i,j,a,b);beam.addColorStop(0,'#1ed9ff60');beam.addColorStop(1,'#12ccff05')
 path([[i,j],[A,B-s*.095*q],[A,B+s*.095*q]],'#49dfff25',u,beam)
 })
 x.globalCompositeOperation='source-over'
 }else{for(let i=0;i<650;i++){x.fillStyle=i%5?'#8bbbe477':'#fff';x.fillRect(((i*137.51+angle*23)%w+w)%w,(i*i*3.47)%h,u,u)}}
 const progress=clamp((phase-.35)/.65,0,1)
 if(progress>0){
 let rx=Math.min(w*(deep?.42:.267),h*(deep?.55:.55))*zoom,ry=Math.min(rx*tilt,h*(deep?.29:.104+tilt*.052)*zoom)
 let unit=Math.min(s*.018,w*.016)*zoom
 light(a,b,unit*8,'#ff952eb0')
 x.save();x.translate(a,b);x.scale(progress,progress)
 x.strokeStyle='#ffe6a8';x.lineWidth=u
 for(let j=1;j<=5;j++){x.beginPath();x.ellipse(0,0,unit*2,unit*j*.4,0,0,tau);x.stroke()}
 x.restore()
 hits=[]
 for(let i=0;i<8;i++){
 let f=(i+1.65)/8.65,op=clamp(progress*2-i*.13,0,1)
 x.globalAlpha=op*(selected<0||selected===i?1:.36)
 x.beginPath();x.ellipse(a,b,rx*f,ry*f,0,0,tau);x.lineWidth=selected===i?2*u:u;x.strokeStyle=selected===i?'#ffdb95':'#6ed9ff60';x.stroke()
 let theta=angle+i*2.39+t*tau/(years[i]*90),px=a+rx*f*Math.cos(theta),py=b+ry*f*Math.sin(theta)
 let r=unit*[.43,.62,.71,.52,1.36,1.12,.89,.88][i]*(selected===i?1.62:1)
 hits.push([px,py,r,i])
 light(px,py,r*2.2,colors[i]+'80')
 let g=x.createRadialGradient(px-r*.38,py-r*.4,0,px,py,r);g.addColorStop(0,'#fff');g.addColorStop(.37,colors[i]);g.addColorStop(1,'#071327')
 x.beginPath();x.arc(px,py,r,0,tau);x.fillStyle=g;x.fill()
 if(i===5||selected===i){x.strokeStyle=colors[i];x.lineWidth=1.4*u;x.beginPath();x.ellipse(px,py,r*1.7,r*(i===5?.48:1.7),-.27,0,tau);x.stroke()}
 }
 x.globalAlpha=clamp(progress*2,0,1)
 light(a,b,unit*3,'#ffb339');x.beginPath();x.arc(a,b,unit*1.72*progress,0,tau);x.fillStyle='#fff2a5';x.fill()
 }
 x.restore()
}
function enter(){if(d.open)return;ending=false;deep=false;d.classList.remove('deep');d.showModal();info();resize();start=last=performance.now();fx();anim=requestAnimationFrame(draw)}
function leave(){if(ending)return;if(reduce){d.close();return}if(deep){deep=false;d.classList.remove('deep');info();resize()}ending=true;start=performance.now();fx()}
d.onclose=()=>{cancelAnimationFrame(anim);if(document.body.hasAttribute('data-standalone'))location.replace('./?v=astra2#lab');else if(document.body.hasAttribute('data-standalone')||location.hash==='#astra'||location.search.includes('view=astra'))history.replaceState(null,'',location.pathname)}
d.oncancel=e=>{e.preventDefault();leave()}
$('launchAstra').onclick=enter;$('leaveSky').onclick=leave
$('expandSky').onclick=()=>{if(ending)return;deep=!deep;d.classList.toggle('deep',deep);zoom=1;resize();info();fx()}
$('pickSky').onchange=e=>{selected=+e.target.value;info()}
$('playSky').onclick=()=>{paused=!paused;info()}
$('speedSky').onclick=e=>{speed=speed===1?4:speed===4?12:1;e.target.textContent=speed+'×'}
function magnify(z){zoom=clamp(z,.6,deep?3:1.16)}
$('inSky').onclick=()=>magnify(zoom*1.16);$('outSky').onclick=()=>magnify(zoom/1.16)
c.onwheel=e=>{e.preventDefault();magnify(zoom*Math.exp(-e.deltaY*.002))}
let fingers=new Map(),initial,dist=0
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e);initial=fingers.size===1?e:null;dist=0}
c.onpointermove=e=>{let prev=fingers.get(e.pointerId);if(!prev)return;fingers.set(e.pointerId,e)
 if(fingers.size===2){let [p,q]=[...fingers.values()],v=Math.hypot(p.clientX-q.clientX,p.clientY-q.clientY);if(dist)magnify(zoom*v/dist);dist=v;return}
 if(initial&&Math.hypot(e.clientX-initial.clientX,e.clientY-initial.clientY)>5)initial=null
 angle+=(e.clientX-prev.clientX)*.009;tilt=clamp(tilt+(e.clientY-prev.clientY)*.004,.1,.85)}
c.onpointercancel=e=>{initial=null;fingers.delete(e.pointerId)}
c.onpointerup=e=>{fingers.delete(e.pointerId);if(!initial)return
 let rect=c.getBoundingClientRect(),k=w/rect.width,best=Infinity;selected=-1
 for(let [a,b,r,i] of hits){let delta=Math.hypot((e.clientX-rect.left)*k-a,(e.clientY-rect.top)*k-b);if(delta<best&&delta<Math.max(20*k,1.6*r)){selected=i;best=delta}}
 info();initial=null}
c.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();angle+=e.key==='ArrowLeft'?-.15:e.key==='ArrowRight'?.15:0;tilt=clamp(tilt+(e.key==='ArrowUp'?.05:e.key==='ArrowDown'?-.05:0),.1,.85)}}
function routeSky(){
 if(location.hash==='#astra'||new URLSearchParams(location.search).get('view')==='astra')enter()
}
addEventListener('hashchange',routeSky)
addEventListener('pageshow',routeSky)
if(document.readyState==='loading')addEventListener('DOMContentLoaded',routeSky,{once:true})
else routeSky()
})()
