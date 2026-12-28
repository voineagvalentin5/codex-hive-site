// Astra on the existing Study scene. No separate viewport or background.
const astraStyle=document.createElement('style')
astraStyle.textContent=`
#deskSky{position:absolute;inset:0;z-index:1000;pointer-events:none}
#skyVolume{position:absolute;inset:29% 0 10%;clip-path:polygon(13% 0,87% 0,100% 100%,0 100%);mask-image:linear-gradient(transparent,#000 5%,#000 94%,transparent);touch-action:none;pointer-events:auto;cursor:grab}
#skyVolume canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#skyRead{position:absolute;top:6%;left:31%;width:38%;height:20%;text-align:center;display:grid;align-content:center;color:#9cecff;background:#041220cc;font:1.14cqw system-ui}
#skyRead strong{font:2.3cqw Georgia;color:#ffda96}
#skyDock{position:fixed;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:5px;bottom:max(10px,env(safe-area-inset-bottom));z-index:20;left:0;right:0;pointer-events:none}
#skyDock>*{pointer-events:auto;background:#061723f5;color:#ccf7ff;border:1px solid #64a1ad;border-radius:8px;padding:10px 13px;font:14px system-ui;min-height:42px}
#skyDock button:hover{background:#17445d}
.projecting footer,.projecting .unit,.projecting .monitor,.projecting .zone{visibility:hidden}
.projecting #scene{filter:none}
@media(max-width:600px){#skyDock>*{padding:8px;font-size:13px}#skyRead{width:30%;left:35%;font-size:13px}#skyRead strong{font-size:20px}}
@media(max-height:510px){#skyDock{bottom:3px}#skyDock>*{min-height:34px;padding:6px 10px;font-size:12px}}
`
document.head.append(astraStyle)
function drawAstraIcon(t){
 let c=$('unit3');if(!c)return
 if(c.width!==400)c.width=c.height=400
 const ctx=c.getContext('2d');ctx.clearRect(0,0,400,400);ctx.save();ctx.translate(200,163);ctx.shadowBlur=16;ctx.shadowColor='#38ceff'
 for(let i=0;i<4;i++){let r=55+i*36,theta=i*2+(paused?0:t*.0004/(i+1));ctx.beginPath();ctx.ellipse(0,0,r,r*.45,-.36,0,7);ctx.strokeStyle='#83eeff';ctx.lineWidth=2;ctx.stroke();ctx.save();ctx.rotate(-.36);ctx.beginPath();ctx.arc(r*Math.cos(theta),r*.45*Math.sin(theta),9+i*2,0,7);ctx.fillStyle=['#ffc474','#6dbeff','#ffa66c','#a185ff'][i];ctx.fill();ctx.restore()}
 ctx.shadowColor='#ff9933';ctx.shadowBlur=36;ctx.beginPath();ctx.arc(0,0,25,0,7);ctx.fillStyle='#fff3a5';ctx.fill();ctx.restore()
}
const skySurface=document.createElement('canvas')
let liveModel,loadingModel,activeTimer
function astraClose(){
 window.astraActive=false;clearInterval(activeTimer);$('deskSky')?.remove();$('skyDock')?.remove();document.body.classList.remove('projecting')
 if(['#astra','#dna'].includes(location.hash))history.replaceState(null,'','#lab')
 if(lab)drawLab()
}
window.astraClose=astraClose
function startAstra(){
 if(!lab){flipDesk();setTimeout(startAstra,900);return}
 if(window.astraActive)return
 window.astraActive=true;reset();document.body.classList.add('projecting');fx()
 scene.insertAdjacentHTML('beforeend','<div id="deskSky"><div id="skyRead">Starting Astra…</div><div id="skyVolume"></div></div>')
 $('skyVolume').append(skySurface)
 document.body.insertAdjacentHTML('beforeend','<div id="skyDock"><select aria-label="Focus planet" id="skyPick"><option value="">Solar system</option>'+['Sun','Mercury','Venus','Earth','Moon','Mars','Jupiter','Saturn','Uranus','Neptune'].map(n=>'<option value="'+n.toLowerCase()+'">'+n+'</option>').join('')+'</select><button id="minusSky">−</button><button id="plusSky">+</button><button id="holdSky">Pause</button><button id="rateSky" title="Simulation speed in days per second">1 d/s</button><button id="homeSky">Fit</button><button id="dismissSky">Close Astra</button></div>')
 $('dismissSky').onclick=astraClose
 const read=$('skyRead'),pick=$('skyPick'),vol=$('skyVolume')
 const fail=()=>read.textContent='3D unavailable · Check WebGL and reload'
 skySurface.onwebglcontextlost=fail
 if(!loadingModel)loadingModel=new Promise((resolve,reject)=>{let s=document.createElement('script');s.src='orrery/astronomy.browser.min.js';s.onload=()=>resolve(import('./orrery/model.js?v=7'));s.onerror=reject;document.head.append(s)}).then(m=>m.project(skySurface))
 loadingModel.then(m=>{
 if(!read.isConnected)return
 if(liveModel)m.reset()
 liveModel=m
 const facts={mercury:'0.39 AU · 88 days',venus:'0.72 AU · 225 days',earth:'1 AU · 365 days',mars:'1.52 AU · 687 days',jupiter:'5.2 AU · 11.9 years',saturn:'9.58 AU · 29.5 years',uranus:'19.2 AU · 84 years',neptune:'30.1 AU · 165 years',moon:'Around Earth · 27.3 days',sun:'Central star'}
 function display(){read.innerHTML='<strong>'+pick.selectedOptions[0].textContent+'</strong>'+(skySurface.dataset.day||'Astra')+' · '+(facts[pick.value]||'Tap a planet · Drag to orbit · Pinch to zoom')}
 activeTimer=setInterval(display,500);display()
 pick.onchange=()=>{m.select(pick.value);display()}
 $('minusSky').onclick=()=>m.zoom(1.4);$('plusSky').onclick=()=>m.zoom(.7)
 $('homeSky').onclick=()=>{pick.value='';m.select('');m.fit();display()}
 let running=true,rate=1,tap=null
 $('rateSky').onclick=e=>{rate=rate===1?5:rate===5?30:rate===30?.25:1;e.target.textContent=rate+' d/s';m.speed(running?rate:0)}
 $('holdSky').onclick=e=>{running=!running;m.speed(running?rate:0);e.target.textContent=running?'Pause':'Play'}
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)$('holdSky').click()
 let fingers=new Map(),gap=0,lastX=0,lastY=0
 vol.onpointerdown=e=>{e.stopPropagation();vol.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e);tap=fingers.size===1?e:null;gap=0}
 vol.onpointermove=e=>{let old=fingers.get(e.pointerId);if(!old)return;if(tap&&Math.hypot(tap.clientX-e.clientX,tap.clientY-e.clientY)>6)tap=null;fingers.set(e.pointerId,e);if(fingers.size>1){let [a,b]=[...fingers.values()],next=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);let x=(a.clientX+b.clientX)/2,y=(a.clientY+b.clientY)/2;if(gap&&next){m.zoom(gap/next);m.pan(x-lastX,y-lastY)}gap=next;lastX=x;lastY=y}else m.spin(e.clientX-old.clientX,e.clientY-old.clientY)}
 vol.onpointercancel=vol.onpointerup=e=>{
 if(tap&&e.type==='pointerup'&&tap.pointerId===e.pointerId){
  const r=vol.getBoundingClientRect(),id=m.pick(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height)
  if(id){pick.value=id;pick.onchange()}
 }
 tap=null;fingers.delete(e.pointerId)
 }
 vol.onwheel=e=>{e.preventDefault();e.stopPropagation();m.zoom(Math.exp(e.deltaY*.001))}
 }).catch(e=>{loadingModel=null;fail();console.error(e)})
}
addEventListener('keydown',e=>{if(e.key==='Escape'&&window.astraActive)astraClose()})
function startOnHash(){if(location.hash==='#astra')startAstra()}
addEventListener('hashchange',startOnHash)
addEventListener('DOMContentLoaded',startOnHash)
