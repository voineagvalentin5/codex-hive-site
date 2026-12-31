// The Study • place IDs, coordinates, journeys and Earth imagery from Scripture Atlas.
const {places,routes}=atlasData,byId=Object.fromEntries(places.map(p=>[p.id,p]))
const G=state.globe??={lon:35.23,lat:31.78,zoom:1,mode:0,id:'jerusalem',journey:'',step:0}
const rad=Math.PI/180,wrap=x=>((x+540)%360+360)%360-180
const panel=document.createElement('dialog')
panel.id='earthPanel'
panel.innerHTML=`<div class=bar><button id=leaveEarth>‹ Return to desk</button><small>Scripture Atlas</small><button id=closeEarth aria-label="Close globe">✕</button></div>
<div id=earthLayout><section id=viewer>
<nav id=modes><button>Antique</button><button>Natural</button><button>Hologram</button></nav>
<canvas id=sphere aria-label="Rotating Earth. Drag to turn, pinch or scroll to zoom. Arrow keys also turn the globe." tabindex=0></canvas>
<div id=coords></div><nav><button id=less aria-label="Zoom out of globe">−</button><button id=fitEarth>Whole Earth</button><button id=focusEarth>Locate</button><button id=more aria-label="Zoom into globe">+</button></nav></section>
<section id=earthInfo><small class=sub>Find a place or follow a journey</small>
<input id=earthSearch type=search placeholder="Search places" autocomplete=off><div id=earthMatches></div>
<select id=journeys aria-label="Journey"><option value="">Explore freely</option></select><div id=detail></div></section></div>`
document.body.append(panel)
const sphere=$('sphere'),tex=new Image(),mini=document.createElement('canvas')
mini.width=mini.height=270
let pixels,tw,th,anim=0,still=0,marks=[],vel=0,waiting=false
tex.onload=()=>{let c=document.createElement('canvas');tw=c.width=tex.width;th=c.height=tex.height;let x=c.getContext('2d');x.drawImage(tex,0,0);pixels=x.getImageData(0,0,tw,th).data;paintEarth(mini);refresh()}
tex.src='earth.jpg'
function route(){return routes.find(r=>r.id===G.journey)}
function stopPlace(s){return byId[s[0]]||{name:s[1],lat:32.6,lng:33.2,verses:[s[2]],description:'Illustrative position at sea.'}}
function chosen(){return route()?stopPlace(route().stops[G.step]):byId[G.id]||byId.jerusalem}
function paintEarth(c,fast=false){
 if(!pixels)return
 if(c===mini)mini.classList.toggle('turned',Math.abs(G.lon-35.23)>.02||Math.abs(G.lat-31.78)>.02||G.mode!==0)
 let small=c===mini,w=c.width,h=c.height,ctx=c.getContext('2d'),R=.464*Math.min(w,h)*(small?1:G.zoom),a=G.lat*rad,sa=Math.sin(a),ca=Math.cos(a),buf=ctx.createImageData(w,h),out=buf.data
 for(let j=0;j<h;j++){
 let y=(h/2-j)/R,yy=1-y*y
 if(yy<=0)continue
 for(let i=0;i<w;i++){
 let x=(i-w/2)/R,q=yy-x*x;if(q<0)continue
 let z=Math.sqrt(q),lat=Math.asin(y*ca+z*sa),lon=G.lon*rad+Math.atan2(x,z*ca-y*sa)
 let u=((lon/(2*Math.PI)+1.5)%1)*tw|0,v=clamp((.5-lat/Math.PI)*th|0,0,th-1),k=(v*tw+u)*4,r=pixels[k],g=pixels[k+1],b=pixels[k+2],l=(r+g+b)/3,sea=b>r*1.24&&b>g*1.08
 let shade=.38+.62*Math.max(0,z*.86-x*.4+y*.38),edge=Math.pow(1-z,3),grid=Math.min(Math.abs(Math.sin(lon*12))*Math.cos(lat),Math.abs(Math.sin(lat*12)))<.016+3/R
 if(G.mode==0){let t=small?(sea?184+l*.22:110+l*.42):(sea?66+l*.44:155+l*.47);r=t*1.15;g=t*.9;b=t*.58;if(grid){r*=.73;g*=.73;b*=.73}}
 if(G.mode==2){r=sea?6:25+l*.25;g=sea?23:103+l*.51;b=sea?47:137+l*.49;if(grid){r+=27;g+=60;b+=65}}
 let f=(j*w+i)*4;out[f]=r*shade+edge*48;out[f+1]=g*shade+edge*61;out[f+2]=b*shade+edge*(G.mode?99:34);out[f+3]=255
 }}
 ctx.putImageData(buf,0,0)
 function point(p){let la=p.lat*rad,d=(p.lng-G.lon)*rad,t=Math.cos(la)*Math.cos(d)
 if(t*ca+Math.sin(la)*sa<0)return null
 return [w/2+R*Math.cos(la)*Math.sin(d),h/2-R*(Math.sin(la)*ca-t*sa)]}
 let pp=chosen(),scale=small?1:w/Math.max(1,c.clientWidth),curr=point(pp)
 if(!small){
 marks=[];ctx.lineWidth=2*scale;ctx.strokeStyle='#ffcd72'
 if(route()){let prev;route().stops.forEach(s=>{let p=point(stopPlace(s));if(prev&&p){ctx.beginPath();ctx.moveTo(...prev);ctx.lineTo(...p);ctx.stroke()}prev=p})}
 for(let p of places){let pt=point(p);if(!pt)continue;marks.push([...pt,p]);ctx.fillStyle=G.mode===0?'#6b240f':'#ffd782';ctx.beginPath();ctx.arc(...pt,(G.zoom>4?3:1.8)*scale,0,7);ctx.fill()}
 }
 if(curr){let [x,y]=curr;ctx.fillStyle='#ffe09b';ctx.strokeStyle='#7b3414';ctx.lineWidth=2*scale;ctx.beginPath();ctx.arc(x,y,5*scale,0,7);ctx.fill();ctx.stroke()
 if(!small&&x>0&&x<w&&y>0&&y<h){ctx.font='bold '+13*scale+'px Georgia';let m=ctx.measureText(pp.name).width+20*scale,L=clamp(x-m/2,1,w-m),T=y<44*scale?y+12*scale:y-39*scale;ctx.fillStyle='#161612ef';ctx.fillRect(L,T,m,26*scale);ctx.fillStyle='#ffe6b3';ctx.fillText(pp.name,L+10*scale,T+17*scale)}}
}
function renderEarth(fast){
 let w=sphere.clientWidth,h=sphere.clientHeight;if(!panel.open||!w||!h)return
 let d=Math.min(devicePixelRatio,(fast?350:900)/Math.max(w,h))
 sphere.width=Math.round(w*d);sphere.height=Math.round(h*d);paintEarth(sphere)
 $('coords').textContent=Math.abs(G.lat).toFixed(2)+(G.lat<0?'° S':'° N')+'   ·   '+Math.abs(G.lon).toFixed(2)+(G.lon<0?'° W':'° E')+'   ·   '+G.zoom.toFixed(1)+'×'
}
function refresh(){if(!panel.open)return
 if(!waiting){waiting=true;requestAnimationFrame(()=>{waiting=false;renderEarth(true)})}
 clearTimeout(still);still=setTimeout(()=>{renderEarth(false);save()},135)
}
new ResizeObserver(refresh).observe(sphere)
function fly(lon,lat,z){
 cancelAnimationFrame(anim);let t=performance.now(),x=G.lon,y=G.lat,d=wrap(lon-x),old=G.zoom
 function frame(now){let f=clamp((now-t)/790,0,1);if(matchMedia('(prefers-reduced-motion:reduce)').matches)f=1;let e=f*f*(3-2*f)
 G.lon=wrap(x+d*e);G.lat=y+(lat-y)*e;G.zoom=old+(z-old)*e;refresh();if(f<1)anim=requestAnimationFrame(frame)}
 anim=requestAnimationFrame(frame)
}
function focusPlace(){let p=chosen();fly(p.lng,p.lat,Math.max(6,G.zoom))}
function changeZoom(f){cancelAnimationFrame(anim);G.zoom=clamp(G.zoom*f,1,24);refresh()}
$('less').onclick=()=>changeZoom(.65);$('more').onclick=()=>changeZoom(1.6);$('fitEarth').onclick=()=>fly(G.lon,G.lat,1);$('focusEarth').onclick=focusPlace
const touches=new Map()
let start,oldGap
sphere.onpointerdown=e=>{cancelAnimationFrame(anim);sphere.setPointerCapture(e.pointerId);touches.set(e.pointerId,e);start=touches.size==1?e:null;vel=0;oldGap=0}
sphere.onpointermove=e=>{
 let last=touches.get(e.pointerId);if(!last)return;touches.set(e.pointerId,e)
 if(touches.size>1){let [a,b]=[...touches.values()],gap=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(oldGap)changeZoom(gap/oldGap);oldGap=gap;return}
 let f=137/(G.zoom*Math.min(sphere.clientWidth,sphere.clientHeight)),dx=e.clientX-last.clientX
 if(start&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>5)start=null
 vel=clamp(-dx*f*16/Math.max(6,e.timeStamp-last.timeStamp),-6,6)
 G.lon=wrap(G.lon-dx*f);G.lat=clamp(G.lat+(e.clientY-last.clientY)*f,-89.99,89.99);refresh()
}
sphere.onpointerup=sphere.onpointercancel=e=>{
 let last=touches.get(e.pointerId);touches.delete(e.pointerId);if(!last||touches.size||e.type==='pointercancel')return
 if(start){let r=sphere.getBoundingClientRect(),d=sphere.width/r.width,min=22*d,pick
 for(let [x,y,p] of marks){let dist=Math.hypot(x-(e.clientX-r.x)*d,y-(e.clientY-r.y)*d);if(dist<min){min=dist;pick=p}}
 if(pick)selectPlace(p);else changeZoom(1.6);return}
 if(e.timeStamp-last.timeStamp>90||matchMedia('(prefers-reduced-motion:reduce)').matches)return
 function spin(){vel*=.91;G.lon=wrap(G.lon+vel);refresh();if(Math.abs(vel)>.01)anim=requestAnimationFrame(spin)}spin()
}
sphere.onwheel=e=>{e.preventDefault();changeZoom(Math.exp(-e.deltaY*.002))};sphere.onkeydown=e=>{let k=e.key;if(!k.startsWith('Arrow'))return;e.preventDefault();cancelAnimationFrame(anim);G.lon=wrap(G.lon+(k=='ArrowRight'?10:k=='ArrowLeft'?-10:0)/G.zoom);G.lat=clamp(G.lat+(k=='ArrowUp'?10:k=='ArrowDown'?-10:0)/G.zoom,-89,89);refresh()}
function mode(i){G.mode=i;[...$('modes').children].forEach((b,j)=>{b.classList.toggle('on',i==j);b.onclick=()=>mode(j)});refresh()}
function openEarth(){panel.showModal();$('leaveEarth').textContent=room?'‹ Return to study':'‹ Return to desk';mode(G.mode);describe();refresh();fx()}
$('leaveEarth').onclick=$('closeEarth').onclick=()=>panel.close()
panel.onclose=()=>{cancelAnimationFrame(anim);touches.clear();save();paintEarth(mini);fx()}
function selectPlace(p){G.id=p.id;G.journey='';G.step=0;describe();focusPlace()}
function advance(i){G.step=i;G.id=route().stops[i][0]||'jerusalem';describe();focusPlace()}
function describe(){
 let p=chosen(),j=route(),s=j?.stops[G.step]
 $('earthMatches').replaceChildren();$('earthSearch').value='';$('journeys').value=G.journey
 let el=$('detail');el.innerHTML=''
 function add(tag,t){let a=document.createElement(tag);a.textContent=t;el.append(a);return a}
 if(j){let nav=add('nav','');nav.style.marginTop='10px'
 for(let [delta,label] of [[-1,'‹ Previous'],[1,'Next ›']]){let b=document.createElement('button');b.textContent=label;nav.append(b);b.disabled=!j.stops[G.step+delta];b.onclick=()=>advance(G.step+delta)}
 add('small','Stop '+(G.step+1)+' of '+j.stops.length).style.marginTop='12px'}
 add('h2',s?.[1]||p.name);add('small',s?.[2]||p.verses.join(' · '))
 function link(t,hash){let a=add('a',t+' ↗');a.href='https://atlas.codex-hive.com/#'+hash;a.target='_blank';a.rel='noopener';a.onclick=()=>save()}
 if(j)link('Open journey in Atlas','journey-'+j.id+'&step='+(G.step+1))
 if(j&&j.id==='abraham'){let a=add('a',"Case File 02 · Abraham's Journey ↗");a.href='abraham/';a.onclick=()=>save()}
 if(p.id)link('Explore '+p.name+' in Atlas','place-'+p.id)
 add('p',p.description);if(p.site)add('p',p.site)
 add('small','Drag to spin · Pinch to zoom')
 add('p','Atlas opens in a new tab. Return here to keep exploring.').style.fontSize='13px'
 $('earthInfo').scrollTop=0
}
for(let j of routes)$('journeys').add(new Option(j.name,j.id))
$('journeys').onchange=e=>{G.journey=e.target.value;if(route())advance(0);else describe()}
$('earthSearch').placeholder='Search '+places.length+' places'
$('earthSearch').oninput=e=>{let q=e.target.value.trim().toLowerCase(),box=$('earthMatches');box.replaceChildren();if(!q)return
 let res=places.filter(p=>p.name.toLowerCase().includes(q)||p.id.includes(q));if(!res.length)box.textContent='No places found.'
 for(let p of res){let b=document.createElement('button');b.className='row';b.textContent=p.name;b.onclick=()=>{e.target.blur();selectPlace(p)};box.append(b)}}
$('earthSearch').onkeydown=e=>{if(e.key=='Enter')$('earthMatches').firstElementChild?.click()}
