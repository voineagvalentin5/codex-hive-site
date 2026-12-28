import * as T from './three.module.js'
export function emitter(renderer, bodies, sun){
 const scene=new T.Scene(), lens=new T.OrthographicCamera(-1,1,5,-5,.1,100)
 lens.position.set(0,12,28);lens.lookAt(0,0,0)
 const deck=new T.Group();scene.add(deck)
 function mesh(geo,mat,y=0){
  const m=new T.Mesh(geo,mat);m.position.y=y;deck.add(m);return m
 }
 function flat(geo,mat,y){
  const m=mesh(geo,mat,y);m.rotation.x=-Math.PI/2;return m
 }
 const steel=new T.MeshStandardMaterial({color:0x9bb4c9,metalness:.62,roughness:.32})
 mesh(new T.CylinderGeometry(4.32,4.39,.18,128),steel,-.11)
 flat(new T.RingGeometry(3.83,4.32,160),steel,.01)
 for(const r of [3.84,4.19,4.32])flat(new T.TorusGeometry(r,.042,10,160),steel,.04)
 const glass=new T.MeshStandardMaterial({color:0x092035,roughness:.33,metalness:.4})
 flat(new T.CircleGeometry(3.85,160),glass,.016)
 const points=[]
 for(let i=0;i<120;i++){
  const a=i*Math.PI/60
  for(const r of [i%10===0?3.18:i%5===0?3.32:3.46,3.62])points.push(r*Math.cos(a),.042,r*Math.sin(a))
 }
 const lines=(a,opacity)=>{
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3))
  const m=new T.LineSegments(g,new T.LineBasicMaterial({color:0x8bedff,transparent:true,opacity,depthWrite:false}))
  deck.add(m);m.frustumCulled=false;return m
 }
 lines(points,.77)
 for(const r of [1.6,2.58,3.66])flat(new T.RingGeometry(r,r+.018,128),new T.MeshBasicMaterial({color:0x68dcff,transparent:true,opacity:.34}),.04)
 scene.add(new T.HemisphereLight(0xc1eaff,0x283043,1.55))
 const key=new T.DirectionalLight(0xc0eeff,2.6);key.position.set(-5,7,-9);scene.add(key)
 const warm=new T.PointLight(0xffae52,45,15,2);scene.add(warm)
 function glow(star=false){
  const c=document.createElement('canvas');c.width=c.height=192
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(96,96,0,96,96,96)
  for(const [p,a] of star?[[0,1],[.39,.98],[.445,.75],[.51,.27],[.72,.07],[1,0]]:[[0,1],[.12,.92],[.3,.3],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,192,192);return new T.CanvasTexture(c)
 }
 const add={transparent:true,depthWrite:false,blending:T.AdditiveBlending}
 const tex=glow(),spot=(size,color,opacity)=>flat(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({...add,map:tex,color,opacity}),.09)
 const reflection=spot(5,0xffac50,.7),foot=spot(5.6,0x53d9ff,.44)
 const corona=new T.Sprite(new T.SpriteMaterial({...add,map:glow(true),color:0xffcf78,opacity:.76}))
 sun.add(corona);corona.scale.setScalar(4.8)
 const cone=mesh(new T.CylinderGeometry(1.85,1.03,2.65,48,1,true),new T.ShaderMaterial({...add,side:T.DoubleSide,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.25,.78,1.,.065*smoothstep(0.,.12,v.y)*pow(1.-v.y,2.));}'}),1.39)
 const dust=new T.BufferGeometry(),coords=[]
 for(let i=0;i<82;i++)coords.push(Math.random()*3.3-1.65,Math.random()*3,Math.random()*2-1)
 dust.setAttribute('position',new T.Float32BufferAttribute(coords,3))
 const motes=new T.Points(dust,new T.PointsMaterial({...add,size:1.65,sizeAttenuation:false,color:0x88eaff,opacity:.58}));deck.add(motes)
 const rim=new T.ShaderMaterial({...add,
 vertexShader:'varying vec3 n;varying vec3 eye;void main(){vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*p;}',
 fragmentShader:'varying vec3 n;varying vec3 eye;void main(){float f=1.-clamp(dot(normalize(n),normalize(eye)),0.,1.);gl_FragColor=vec4(.28,.86,1.,.42*pow(f,3.));}'})
 const items=Object.values(bodies).filter(b=>b.id!=='moon')
 for(const b of items){
  const edge=new T.Mesh(b.mesh.geometry,rim);edge.scale.setScalar(b.R*1.009);b.group.add(edge)
  b.dot=spot(.56,0x84f5ff,1)
 }
 const guides=lines(new Float32Array(items.length*6),.47),pos=guides.geometry.attributes.position
 const point=new T.Vector3(),eye=new T.Vector3(),ray=new T.Raycaster()
 const objects=[sun,...Object.values(bodies).map(b=>b.mesh)]
 sun.name='sun';for(const b of Object.values(bodies))b.mesh.name=b.id
 function pick(x,y,camera){
  ray.setFromCamera({x,y},camera)
  return ray.intersectObjects(objects,false)[0]?.object.name
 }
 renderer.autoClear=false
 function draw(camera,w,h,dt,dist){
  camera.updateMatrixWorld()
  lens.left=-5*w/h;lens.right=-lens.left;lens.top=5.65;lens.bottom=-4.35;lens.updateProjectionMatrix();lens.updateMatrixWorld()
  const project=p=>point.copy(p).project(camera)
  project(sun.position)
  warm.position.set(T.MathUtils.clamp(point.x*lens.right,-12,12),2.8,0)
  reflection.position.x=warm.position.x;reflection.material.opacity=.7*Math.max(0,1-Math.abs(point.y-.38))
  cone.visible=foot.visible=motes.visible=dist>10
  const a=dust.attributes.position
  for(let i=0;i<a.count;i++)a.setY(i,(a.getY(i)+dt*.16)%3)
  a.needsUpdate=true
  items.forEach((b,i)=>{
   const p=b.group.position
   project(p);eye.copy(p).applyMatrix4(camera.matrixWorldInverse)
   const x=point.x*lens.right,z=T.MathUtils.clamp((dist+eye.z)*.34,-4,5)
   const y=(point.y*5+.65-z*lens.matrixWorldInverse.elements[9])/lens.matrixWorldInverse.elements[5]
   b.dot.visible=dist>10&&eye.z<0&&y>.3&&Math.abs(x)<lens.right*.88
   b.dot.position.set(x,.09,z)
   pos.setXYZ(i*2,x,.09,z);pos.setXYZ(i*2+1,x,b.dot.visible?y:.09,z)
  })
  pos.needsUpdate=true
  renderer.clear();renderer.render(scene,lens);renderer.clearDepth()
 }
 return {draw,pick}
}