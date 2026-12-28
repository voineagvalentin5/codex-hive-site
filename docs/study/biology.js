const dnaSurface=document.createElement('canvas')
let dnaReady
function drawDNA(t){
 const c=$('unit4');if(!c)return
 if(c.width!==400)c.width=c.height=400
 const ctx=c.getContext('2d');ctx.clearRect(0,0,400,400)
 ctx.save();ctx.translate(200,154);ctx.rotate(.42);ctx.shadowBlur=12
 for(let i=0;i<=36;i++){
 const a=i*.26+(paused?0:t*.0007),y=i*7-126,x=70*Math.cos(a)
 ctx.strokeStyle='#adefff88';ctx.lineWidth=3
 if(i%2===0){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(-x,y);ctx.stroke()}
 for(const s of [-1,1]){ctx.fillStyle=ctx.shadowColor=s===1?'#6ee7eb':'#ffb55a';ctx.beginPath();ctx.arc(s*x,y,7+s*Math.sin(a)*2,0,7);ctx.fill()}
 }
 ctx.restore()
}
async function startDNA(){
 if(!lab){flipDesk();setTimeout(startDNA,900);return}
 if(window.astraActive)astraClose()
 window.astraActive=true;reset();document.body.classList.add('projecting');fx()
 scene.insertAdjacentHTML('beforeend','<div id="deskSky"><div id="skyRead">Loading the double helix…</div><div id="skyVolume"></div></div>')
 const vol=$('skyVolume'),read=$('skyRead');vol.append(dnaSurface)
 document.body.insertAdjacentHTML('beforeend','<div id="skyDock"><select id="bioLayer" aria-label="DNA structure"><option value="all">Double helix</option><option value="strand">Backbones</option><option value="base">Base pairs</option><option value="bond">Hydrogen bonds</option></select><button id="bioOut">−</button><button id="bioIn">+</button><button id="bioPlay">Pause</button><button id="bioFit">Fit</button><a href="https://academy.codex-hive.com/science/biology/genetics/dna/" target="_blank" rel="noopener">Lesson ↗</a><button id="bioClose">Close DNA</button></div>')
 $('bioClose').onclick=astraClose
 let m
 try{m=await(dnaReady??=import('./orrery/helix.js').then(mod=>mod.build(dnaSurface)))}catch(e){dnaReady=null;read.textContent='Model unavailable · Open Lesson for the guided view';console.error(e);return}
 if(!read.isConnected)return
 const layer=$('bioLayer'),btn=$('bioPlay')
 let playing=!paused
 function run(v){playing=v;m.run(v);btn.textContent=v?'Pause':'Play'}
 function show(title,body){read.innerHTML='<strong>'+title+'</strong>'+body}
 const notes={all:'18 base pairs · Drag to rotate · Tap a part',strand:'Sugar and phosphate alternate along each strand.',base:'A pairs with T · G pairs with C',bond:'A–T has two hydrogen bonds · G–C has three'}
 layer.onchange=()=>{m.focus(layer.value);show(layer.selectedOptions[0].textContent,notes[layer.value])}
 m.start(playing);run(playing);layer.onchange()
 btn.onclick=()=>run(!playing)
 $('bioFit').onclick=()=>{m.fit();layer.value='all';layer.onchange()}
 $('bioOut').onclick=()=>m.zoom(.8);$('bioIn').onclick=()=>m.zoom(1.25)
 const pts=new Map();let tap,gap
 vol.onpointerdown=e=>{e.stopPropagation();vol.setPointerCapture(e.pointerId);pts.set(e.pointerId,e);tap=pts.size===1?e:null;gap=0}
 vol.onpointermove=e=>{
 const old=pts.get(e.pointerId);if(!old)return
 pts.set(e.pointerId,e)
 if(pts.size===2){const [a,b]=pts.values(),d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(gap&&d)m.zoom(d/gap);gap=d;return}
 if(tap&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<6)return
 tap=null;run(false);m.spin(e.clientX-old.clientX,e.clientY-old.clientY)
 }
 vol.onpointerup=vol.onpointercancel=e=>{
 pts.delete(e.pointerId)
 if(!tap||e.type!=='pointerup')return
 tap=null
 const r=vol.getBoundingClientRect(),q=m.pick(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height)
 if(!q)return
 run(false)
 if(q.layer===1){layer.value='strand';layer.onchange();show(q.role===1?'Deoxyribose':q.role===2?'Phosphate':'Backbone',notes.strand);return}
 const a='ATGGCTTGGTTCGGATAA'[q.p-1],b={A:'T',T:'A',C:'G',G:'C'}[a]
 layer.value=q.layer===4?'bond':'base';m.focus(layer.value,q.p)
 show('Pair '+q.p+' · '+a+'–'+b,('AT'.includes(a)?'Two':'Three')+' hydrogen bonds · Fit to restore')
 }
 vol.onwheel=e=>{e.preventDefault();e.stopPropagation();m.zoom(Math.exp(-e.deltaY*.001))}
}
function dnaHash(){if(location.hash==='#dna')startDNA()}
addEventListener('DOMContentLoaded',dnaHash);addEventListener('hashchange',dnaHash)