const classicTitle=document.querySelector('h1').innerHTML
const labs=[
 {name:'Wave tank',color:'#61efff',inputs:[['Frequency','Hz',.5,4,.25,1],['Wave speed','m/s',1,8,.5,3]],read:([f,v])=>v/f,unit:'m',formula:'λ = v / f',result:'Wavelength',goal:2,task:'Make the distance between crests exactly 2 m.',note:'The grid spans eight metres. Hold wave speed steady and double the frequency. Watch how the crests move closer together.',link:'science/sand-sphere/',next:'Explore sound patterns'},
 {name:'Orbit table',color:'#f3c582',inputs:[['Orbital radius','AU',.5,4,.1,1],['Star mass','M☉',.5,3,.1,1]],read:([r,m])=>Math.sqrt(r**3/m),unit:'yr',formula:'T = √(r³ / M)',result:'Orbital period',goal:2,task:'Build a circular orbit lasting 2 years. Try changing both controls.',note:'A small planet orbits a single star. One simulated year takes four seconds. The bodies are enlarged for visibility. AU is the Earth–Sun distance unit and M☉ is one solar mass.',link:'https://astra.codex-hive.com/',next:'Visit Hive Astra'},
 {name:'Geometry',color:'#b9a5ff',inputs:[['Sides','',3,12,1,5],['Side length','cm',1,8,.5,3]],read:([n,s])=>n*s,unit:'cm',formula:'P = n × s',result:'Perimeter',goal:24,task:'Create a regular polygon with a perimeter of 24 cm. Can you find another solution?',note:'Every side has the same length. The gold edges show the perimeter. Dashed radii divide the shape into equal triangles.',link:'math/ratios/',next:'Practice ratios'}
]
const settings=state.lab??={pos:{},values:labs.map(l=>l.inputs.map(a=>a[5])),current:0,done:[],mode:false}
let lab=location.hash==='#lab'||(location.hash!=='#history'&&settings.mode),paused=matchMedia('(prefers-reduced-motion: reduce)').matches,timeLab=0,previous=0,raf=0
const preloadLab=new Image();preloadLab.src='lab.png'
$('turn').insertAdjacentHTML('afterend','<button id=labTools onclick="toolsList()">Tools</button><button id=labLog onclick="go(\'notes\')">Journal</button>')
function updateMode(){
 document.body.classList.toggle('lab',lab)
 $('flip').setAttribute('aria-checked',lab);$('flip').setAttribute('aria-label',lab?'Return to history':'Switch to math and science lab')
 document.querySelector('h1').innerHTML=lab?'Math &amp; Science Lab':classicTitle
 $('turn').textContent=lab?'↶ History':room?'↷ Desk':'↶ Study'
 $('dossier').hidden=lab||room||z>1.02
}
function flipDesk(){
 if(window.astraActive)window.astraClose()
 if($('oldScene'))return
 let old=document.createElement('div');old.id='oldScene';let copy=scene.cloneNode(true)
 copy.removeAttribute('id');copy.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));copy.inert=true;old.append(copy);$('view').prepend(old)
 lab=!lab;room=false;settings.mode=lab;scene.classList.remove('dark');save()
 if(location.hash)history.replaceState(null,'',lab?'#lab':'#history')
 reset();render();updateMode();fx()
 $('view').classList.add('changing');setTimeout(()=>{old.remove();$('view').classList.remove('changing')},850)
 toast(lab?'Tap a hologram to experiment · drag to arrange':'Your history desk is ready')
}
function toolsList(){go('labList')}
names.labList='Lab instruments'
function labHelp(){
 modal.className='';$('caption').textContent='The Study';$('back').style.visibility=historyStack.length>1?'visible':'hidden';content.style.padding=''
 content.innerHTML='<h2>Lab instruments</h2><p>Drag a projector to move it. Select one to adjust its model. Tap the wall display to reopen the current experiment.</p>'+labs.map((l,i)=>button((settings.done.includes(i)?'✓ ':'')+l.name,'tool'+i)).join('')+'<button class=row onclick="modal.close();setTimeout(startAstra,100)">Astra · Solar system</button><button class=row onclick="modal.close();setTimeout(startDNA,100)">Biology · DNA double helix</button><nav><button id=motion></button><button onclick="settings.pos={};save();render();modal.close()">Restore layout</button><a href="https://academy.codex-hive.com/">Hive Academy ↗</a></nav>'
 setPause()
}
function setPause(){let b=$('motion');b.textContent=paused?'Play':'Pause';b.onclick=()=>{paused=!paused;setPause();wake()}}
function drawLab(){
 if(window.astraActive)return
 scene.innerHTML='';scene.style.backgroundImage='url(lab.png)'
 target('Light','light',13,15,15,40)
 target('Instruments','labList',89,5,10,37)
 target('History','turn',1,7,11,33)
 let wall=target('Experiment display','tool'+settings.current,30,2,40,26,'monitor')
 wall.innerHTML='<canvas id=wallChart></canvas>'
 ;[...labs,{name:'Astra'},{name:'DNA'}].forEach((l,i)=>{
 let w=i===4?14:18,h=i===4?25:33,pos=settings.pos[i]||[[9,53],[32,49],[73,53],[52,49],[43,30]][i]
 let b=target(l.name,'tool'+i,...pos,w,h,'prop unit'+(i===settings.current?' active':''))
 b.innerHTML='<canvas id="unit'+i+'"></canvas><b>'+l.name+'</b>'
 drag(b,(dx,dy)=>{if(!moving)b.style.zIndex=++layer;moving=true;b.classList.add('drag');pos=settings.pos[i]=[clamp(pos[0]+100*dx/(W*z),1,99-w),clamp(pos[1]+100*dy/(H*z),22,96-h)];b.style.left=pos[0]+'%';b.style.top=pos[1]+'%'},()=>i===3?startAstra():i===4?startDNA():go('tool'+i))
 })
 wake()
}
const fmt=n=>Number(n.toFixed(3)).toString()
function result(i){let l=labs[i];return l.result+'  '+fmt(l.read(settings.values[i]))+' '+l.unit}
function experiment(i){
 settings.current=i;save()
 historyStack=[];if(!modal.open)modal.showModal()
 modal.className='labDialog';$('back').style.visibility='hidden';$('caption').textContent='Hive Academy  /  Model '+(i+1);content.style.padding='0'
 const l=labs[i],vs=settings.values[i]
 content.innerHTML='<div id=bench><canvas id=demo></canvas><div id=settings><h2>'+l.name+'</h2><small>'+l.formula+'</small>'+l.inputs.map(([name,unit,min,max,step],j)=>'<label>'+name+'<output id=val'+j+'></output><input type=range min="'+min+'" max="'+max+'" step="'+step+'" value="'+vs[j]+'"></label>').join('')+'<strong id=metric></strong><p id=challenge></p><nav><button id=motion></button><button id=record>Log result</button><button id=restart>Reset</button></nav><p>'+l.note+'</p><a class=row href="'+(l.link.startsWith('http')?l.link:'https://academy.codex-hive.com/'+l.link)+'" target=_blank rel=noopener>'+l.next+'</a></div></div>'
 const inputs=[...content.querySelectorAll('input')]
 function change(){inputs.forEach((a,j)=>{vs[j]=Number(a.value);$('val'+j).textContent=fmt(vs[j])+' '+l.inputs[j][1]});$('metric').textContent=result(i)
 let hit=Math.abs(l.read(vs)-l.goal)<.00001
 if(hit&&!settings.done.includes(i)){settings.done.push(i);fx()}
 $('challenge').textContent=hit?'✓ Target reached! '+l.task:l.task;$('challenge').classList.toggle('hit',hit);$('record').textContent='Log result';save();wake()}
 inputs.forEach(a=>a.oninput=change)
 $('restart').onclick=()=>{inputs.forEach((a,j)=>a.value=l.inputs[j][5]);change()}
 $('record').onclick=()=>{state.notes+=(state.notes?'\n\n':'')+l.name+' · '+l.formula+'\n'+l.inputs.map((a,j)=>a[0]+' '+fmt(vs[j])+' '+a[1]).join(' · ')+'\n'+result(i);save();$('record').textContent='✓ Logged'}
 setPause();change();modal.scrollTop=0;fx()
}
modal.addEventListener('close',()=>{if(lab){content.innerHTML='';render()}})
function wake(){cancelAnimationFrame(raf);previous=performance.now();raf=requestAnimationFrame(frameLab)}
function frameLab(t){
 if(!lab||window.astraActive)return
 if(paused||t-previous>31){if(!paused)timeLab+=Math.min(.1,(t-previous)/1000);previous=t
 if(modal.open&&$('demo'))plot($('demo'),settings.current,'demo')
 else{labs.forEach((l,i)=>plot($('unit'+i),i,'unit'));drawAstraIcon(t);drawDNA(t);plot($('wallChart'),settings.current,'wall')}}
 if(!paused)raf=requestAnimationFrame(frameLab)
}
function plot(c,i,type){
 if(!c||!c.clientWidth||!c.clientHeight)return
 let w=c.clientWidth,h=c.clientHeight,d=Math.min(2,devicePixelRatio,1300/w),ctx=c.getContext('2d')
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
 const l=labs[i],v=settings.values[i],[a,b]=v,t=timeLab,tau=2*Math.PI,col=l.color,wall=type==='wall',unit=type==='unit'
 const path=(pts,color,width=1,fill=false)=>{ctx.beginPath();pts.forEach(([x,y],k)=>k?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();if(fill){ctx.fillStyle=fill;ctx.fill()}}
 const oval=(x,y,rx,ry,stroke,fill,width=1)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,tau);if(fill){ctx.fillStyle=fill;ctx.fill()}ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
 if(wall){ctx.fillStyle='#031326cf';ctx.fillRect(0,0,w,h);ctx.save();ctx.scale(w/600,h/210);ctx.fillStyle=col;ctx.font='bold 16px system-ui';ctx.fillText('HIVE   /   '+l.name.toUpperCase(),18,38);ctx.fillStyle='white';ctx.font='24px Georgia';ctx.fillText(l.formula,18,89);ctx.font='bold 18px system-ui';ctx.fillStyle='#ffd999';ctx.fillText(result(i),18,134);ctx.font='14px system-ui';ctx.fillStyle='#acdcef';ctx.fillText(settings.done.length+' / 3 TARGETS     ·     OPEN MODEL',18,184);ctx.restore()}
 const s=Math.min(w*(wall?.46:1),h*(unit?.78:1))
 ctx.save();ctx.translate(w*(wall?.74:.5),h*(unit?.408:.5));ctx.scale(s/300,s/300)
 if(unit){
 oval(0,144,117,24,'#0a1118','#020609',8);oval(0,134,117,24,'#527c8a','#152b3b',3);oval(0,130,97,19,col,'#032031',3);oval(0,130,63,12,col,'#071727',1)
 let beam=ctx.createLinearGradient(0,-95,0,138);beam.addColorStop(0,col+'00');beam.addColorStop(1,col+'55');path([[-142,-95],[142,-95],[60,131],[-60,131]],'transparent',0,beam)
 }
 ctx.shadowColor=col;ctx.shadowBlur=wall?2:7
 if(i===0){
 for(let x=-128;x<=128;x+=32)path([[x,-75],[x,75]],'#8cdee845')
 path([[-128,0],[128,0]],'#d8fcff88')
 for(let k=unit?6:0;k>=0;k--){let pts=[];for(let j=0;j<=256;j++)pts.push([j-128+k*2,55*Math.sin(tau*(j/32*a/b-t*a))+k*4]);path(pts,k?col+'50':col,k?1:3)}
 oval(0,55*Math.sin(tau*(4*a/b-t*a)),5,5,'white','#ffd17d')
 }else if(i===1){
 const r=32+a*24,ang=t*tau/(4*l.read(v)),tilt=unit?.54:.8
 for(let j=1;j<=4;j++)oval(0,0,32+24*j,(32+24*j)*tilt,'#91cedd44')
 oval(0,0,r,r*tilt,col,null,1.8)
 let g=ctx.createRadialGradient(0,0,1,0,0,42);g.addColorStop(0,'#fff8d0');g.addColorStop(.35,'#ffb03999');g.addColorStop(1,'#ff8e2100');oval(0,0,42,42,'transparent',g);oval(0,0,10+4*b,10+4*b,'#ffc568','#fff4bf')
 for(let j=1;j<=18;j++)oval(r*Math.cos(ang-j*.04),tilt*r*Math.sin(ang-j*.04),3-j*.14,3-j*.14,'transparent','#99f8ff')
 oval(r*Math.cos(ang),tilt*r*Math.sin(ang),8,8,'white','#3bb9e7')
 }else{
 let pts=[],r=46+b*9;for(let j=0;j<=a;j++){let phase=j*tau/a-Math.PI/2+(unit?t*.18:0),p=[r*Math.cos(phase),r*Math.sin(phase)];pts.push(p);ctx.setLineDash([4,5]);path([[0,0],p],col);ctx.setLineDash([]);oval(...p,4,4,col,'white')}
 path(pts,'#ffda91',3,col+'22')
 }
 ctx.restore()
}
