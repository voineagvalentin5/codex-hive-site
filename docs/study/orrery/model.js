import * as THREE from './three.module.js'
import {PLANETS,DISP,helio,geoMoon,orientation,orbitPath} from './ephem.js'
import {ATMO,makeAtmoShell,makeEarthMaterial,makePlanetMaterial,makeRingMaterial,makeSunMaterial} from './shaders.js'
export function project(canvas){
const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,premultipliedAlpha:true})
const root=new THREE.Scene(),camera=new THREE.PerspectiveCamera(46,2,.02,500),loader=new THREE.TextureLoader(),bodies={},q={tex:'1k',steps:6,lsteps:3},TEX='./',BASE='./'
const tex=p=>{const t=loader.load(new URL(p,import.meta.url).href,undefined,undefined,()=>canvas.dispatchEvent(new Event('missingmap')));t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
  const RAD = { sun: 1.5, mercury: 0.17, venus: 0.3, earth: 0.34, moon: 0.095, mars: 0.22, jupiter: 0.9, saturn: 0.75, uranus: 0.5, neptune: 0.48 };
const sphereGeo=new THREE.SphereGeometry(1,64,40),sunMat=makeSunMaterial(3),sun=new THREE.Mesh(sphereGeo,sunMat)
sunMat.uniforms.uDisk.value.needsUpdate=true;sun.scale.setScalar(RAD.sun);root.add(sun)
const ringTex = tex(TEX + 'saturn-ring.webp');
  const earthDay = tex(`${BASE}day_${q.tex}.webp`), earthNight = tex(`${BASE}night_${q.tex}.webp`);
  for (const id of [...PLANETS, 'moon']) {
    const group = new THREE.Group(); group.name = id; root.add(group);
    let mat;
    if (id === 'earth') mat = makeEarthMaterial(earthDay, earthNight);
    else mat = makePlanetMaterial(tex(TEX + id + '.webp'), { wrap: id === 'venus' ? 0.25 : ['jupiter', 'saturn', 'uranus', 'neptune'].includes(id) ? 0.08 : 0, limb: ['jupiter', 'saturn', 'uranus', 'neptune', 'venus'].includes(id) ? 1 : 0.15, ring: id === 'saturn', ringTex, amb: id === 'moon' ? 0.02 : 0.055, tone: { jupiter: 1.9, saturn: 1.6, uranus: 2.4, venus: 1.35, neptune: 1.2 }[id] || 1.1, gain: { uranus: 0.5, jupiter: 0.85, saturn: 0.9, venus: 0.85, neptune: 0.85 }[id] || 1 });
    const mesh = new THREE.Mesh(sphereGeo, mat); mesh.scale.setScalar(RAD[id]); group.add(mesh);
    const b = { id, group, mesh, mat, R: RAD[id], pos: new THREE.Vector3() };
    if (ATMO[id]) {
      const sm = makeAtmoShell(ATMO[id], q.steps, q.lsteps); const shell = new THREE.Mesh(sphereGeo, sm);
      shell.scale.setScalar(RAD[id] * ATMO[id].ra); shell.userData.ra = ATMO[id].ra; shell.renderOrder = 2; group.add(shell); b.shell = shell;
    }
    if (id === 'saturn') {
      const rm = makeRingMaterial(ringTex); const ring = new THREE.Mesh(new THREE.RingGeometry(1.24, 2.27, 128, 1), rm);
      ring.rotation.x = -Math.PI / 2; mesh.add(ring); ring.renderOrder = 3; b.ring = ring;
    }
    bodies[id] = b;
  }


// Track projected size and depth so reflections follow the camera.
const light=document.createElement('canvas'),ctx=light.getContext('2d')
const point=new THREE.Vector3(),view=new THREE.Vector3()
function pool(x,y,rx,ry,color,opacity){
 ctx.save();ctx.translate(x,y);ctx.scale(rx,ry)
 const grad=ctx.createRadialGradient(0,0,0,0,0,1)
 grad.addColorStop(0,color);grad.addColorStop(.6,color+'75');grad.addColorStop(1,color+'00')
 ctx.globalAlpha=opacity;ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore()
}
const base=document.createElement('canvas')
function dial(w,h){
 if(base.parentNode!==canvas.parentNode)light.before(base)
 if(base.width===w&&base.height===h)return
 base.width=w;base.height=h
 const c=base.getContext('2d'),r=h*.44
 c.translate(w/2,h*.56);c.scale(r,r*.405)
 function disk(a,color,dy=0){
 c.fillStyle=color;c.beginPath();c.arc(0,dy,a,0,Math.PI*2);c.fill()
 }
 const steel=c.createLinearGradient(-1,0,1,0)
 ;['#27303a','#9fb9c9','#364356','#17222e','#907560','#ffdcab','#505b65','#152030','#859ba9','#273444'].forEach((s,i)=>steel.addColorStop(i/9,s))
 c.shadowColor='#000';c.shadowBlur=10;disk(1.01,'#020914',.06);c.shadowBlur=0
 disk(1,steel)
 for(let i=0;i<50;i++)disk(.999-i*.002,i%2?'#06152810':'#dbfaff12')
 disk(.943,'#091723');disk(.933,steel);disk(.897,'#091826')
 const glass=c.createRadialGradient(0,0,.01,0,0,.89)
 glass.addColorStop(0,'#42738a');glass.addColorStop(.48,'#172d40');glass.addColorStop(.98,'#051320');glass.addColorStop(1,'#577080');disk(.88,glass)
 for(let i=0;i<120;i++){c.rotate(Math.PI/60);c.fillStyle=i%5?'#81c4dcaa':'#c8f8ff';c.fillRect(0,.76,.004,i%5?.044:.088);if(i%10===0)c.fillRect(0,.955,.009,.03)}
}
// Compress orbital distances for the tabletop while preserving direction.
const radius={mercury:2.8,venus:3.8,earth:4.9,mars:6,jupiter:7.4,saturn:8.8,uranus:10,neptune:11.25}
function illuminate(w,h){
 if(light.parentNode!==canvas.parentNode)canvas.before(light)
 if(light.width!==w||light.height!==h){light.width=w;light.height=h}
 dial(w,h);ctx.clearRect(0,0,w,h);camera.updateMatrixWorld()
 for(const id of Object.keys(RAD)){
 const star=id==='sun',pos=star?zero:bodies[id].group.position
 const depth=-view.copy(pos).applyMatrix4(camera.matrixWorldInverse).z
 if(depth<=RAD[id])continue
 point.copy(pos).project(camera)
 const x=(1+point.x)*w/2,y=(1-point.y)*h/2,r=h*RAD[id]*camera.projectionMatrix.elements[5]/(2*depth)
 if(x< -5*r||x>w+5*r||y< -5*r||y>h+5*r)continue
 const floor=y+h*.26, tint=star?'#ffac43':'#68dbff'
 if(!star&&id!=='moon'&&r<h*.14&&floor<h*.98&&floor>h*.29){
 ctx.beginPath();ctx.moveTo(x,y+r);ctx.lineTo(x,floor);ctx.strokeStyle='#91eaff80';ctx.lineWidth=.8;ctx.stroke()
 
 }
 pool(x,floor,r*2.6+8,r*.37+4,'#010610',.8)
 pool(x,floor+3,r*2.1,r*.22+2,tint,star?.85:.33)
 pool(x,y,star?3*r:1.7*r,star?3*r:1.7*r,tint,star?.42:.32)
 if(!star&&id!=='moon'&&r<h*.14&&floor<h*.98&&floor>h*.29){pool(x,floor,14,6,'#74eaff',.8);pool(x,floor,4,2.5,'#ffffff',1)}
 if(star){
 pool(x,y+r*1.56,1.6*r,.98*r,'#70deff',.28)
 pool(x,y,1.22*r,1.22*r,"#fff6bb",1)
 pool(x,y,1.16*r,1.16*r,"#fff6bb",1)
 pool(x,y,1.48*r,1.48*r,'#ffdb83',.95)
 pool(x,floor,2*r,3*r,'#ff9026',.35)
 }
 }
}
let px=0,py=0,autoFit=false
const tracks=[]
const period=[87.969,224.701,365.256,686.98,4332.59,10759.22,30688.5,60182]
const v=new THREE.Vector3(),center=new THREE.Vector3(),goal=new THREE.Vector3(),zero=new THREE.Vector3(),date=new Date()
for(const [i,id] of PLANETS.entries()){
const path=orbitPath(id,period[i],date,256).map(p=>p.normalize().multiplyScalar(radius[id]))
const geom=new THREE.BufferGeometry().setFromPoints(path)
geom.setAttribute('color',new THREE.BufferAttribute(new Float32Array(path.length*3),3))
const track=new THREE.Line(geom,new THREE.LineBasicMaterial({color:0x92dfff,vertexColors:true,transparent:true,opacity:.65,depthWrite:false}))
tracks.push(track);root.add(track)}
let yaw=-.26,pitch=.27,dist=22,dest=22,focus='sun',rate=1,prev=0,stamp=0
function select(id){px=py=0;autoFit=false;focus=id||'sun';dest=id?RAD[id]*5.6:22}
function render(t){
if(!canvas.isConnected)return
requestAnimationFrame(render)
if(t-prev<30||document.hidden)return
let dt=Math.min(.08,(t-prev)/1000);prev=t
let w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return
let ratio=Math.min(2,devicePixelRatio,1900/w)
if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio)){renderer.setSize(Math.floor(w*ratio),Math.floor(h*ratio),false);camera.aspect=w/h;camera.updateProjectionMatrix()}
date.setTime(date.getTime()+dt*86400000*rate)
for(const id of PLANETS){helio(id,date,v);let r=v.length();bodies[id].group.position.copy(v).multiplyScalar(radius[id]/r);orientation(id,date,bodies[id].mesh.quaternion)}
geoMoon(date,v);bodies.moon.group.position.copy(bodies.earth.group.position).addScaledVector(v.normalize(),.68);orientation('moon',date,bodies.moon.mesh.quaternion);orientation('sun',date,sun.quaternion)
goal.copy(focus==='sun'?zero:bodies[focus].group.position)
const f=1-Math.exp(-dt*7)
if(autoFit)dest=Math.min(210,Math.max(31,29*h/Math.min(w,innerWidth)))
center.lerp(goal,f);dist+=(dest-dist)*f
camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(dist).add(center);camera.lookAt(center)
camera.setViewOffset(w,h,-px*w,(.19*Math.min(1,dist/18)-py)*h,w,h)
illuminate(w,h)
for(const line of tracks){
 const {position,color}=line.geometry.attributes
 for(let i=0;i<position.count;i++){
 const d=-view.fromBufferAttribute(position,i).applyMatrix4(camera.matrixWorldInverse).z
 const value=THREE.MathUtils.clamp(.45+(dist-d)*.039,.26,1)
 color.setXYZ(i,value,value,value)
 }
 color.needsUpdate=true
}
sunMat.uniforms.uCamPos.value.copy(camera.position);sunMat.uniforms.uTime.value+=dt*Number(rate>0)
for(const b of Object.values(bodies)){
const c=b.group.position,u=b.mat.uniforms,camPos=camera.position,sunWorld=zero,s=1
      u.uCenter.value.copy(c); u.uCamPos.value.copy(camPos); u.uSunPos.value.copy(sunWorld); if (u.uRadius) u.uRadius.value = b.mesh.scale.x * s;
      if (b.shell) { const su = b.shell.material.uniforms; su.uCam.value.copy(camPos); su.uCenter.value.copy(c); su.uRadius.value = b.mesh.scale.x * s; su.uSunDir.value.copy(sunWorld).sub(c).normalize(); }
      if (b.ring) { const ru = b.ring.material.uniforms; ru.uCenter.value.copy(c); ru.uSunPos.value.copy(sunWorld); ru.uRadius.value = b.mesh.scale.x * s; u.uRingN.value.set(0, 1, 0).applyQuaternion(b.mesh.getWorldQuaternion(new THREE.Quaternion())); }
}
renderer.render(root,camera)
if(t-stamp>250){stamp=t;canvas.dataset.day=date.toISOString().slice(0,10)}
}
requestAnimationFrame(render)
return {select,fit:()=>{autoFit=true},pan:(x,y)=>{px=THREE.MathUtils.clamp(px+x/canvas.clientWidth,-.4,.4);py=THREE.MathUtils.clamp(py+y/canvas.clientHeight,-.38,.38)},spin:(dx,dy)=>{yaw-=dx*.009;pitch=Math.max(-1.45,Math.min(1.45,pitch+dy*.009))},zoom:f=>{autoFit=false;dest=Math.min(220,Math.max(RAD[focus]*2.4,dest*f))},speed:n=>rate=n,reset:()=>{select('');yaw=-.26;pitch=.27;rate=1;prev=0;requestAnimationFrame(render)}}
}