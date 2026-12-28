// Hive Academy Life Atlas · original DNA Double Helix GLB and mesh semantics
import * as T from './three.module.js'
import {emitter} from './emitter.js?v=8'
function role(name){let m=name.split('_'),type=m[0],p,s;if(type==='HBond'){p=+m[1];s=-1;return {role:4,layer:4,p,s,part:'hydrogen_bonds'}}if(type==='Letter'||type==='Base'){p=+m[2];s=+m[1];return {role:3,layer:2,p,s,part:'base_pair'}}p=+m[2];s=+m[1];if(type==='Sugar')return {role:1,layer:1,p,s,part:'sugar'};if(type==='Phosphate')return {role:2,layer:1,p,s,part:'phosphate'};if(type==='Glycosidic')return {role:5,layer:2,p,s,part:'nucleotide'};return {role:5,layer:1,p,s,part:'nucleotide'}}

export async function build(canvas){
 const res=await fetch(new URL('dna.b64',import.meta.url))
 if(!res.ok)throw Error('Missing model')
 const bytes=Uint8Array.from(atob(await res.text()),c=>c.charCodeAt(0))
 const buf=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 if(buf.byteLength!==686560)throw Error('Incomplete model')
 let d=new DataView(buf),l=d.getUint32(12,true);if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2)throw Error('Invalid GLB');let j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,l))),base=28+l;function acc(i){let a=j.accessors[i],v=j.bufferViews[a.bufferView],off=base+(v.byteOffset||0)+(a.byteOffset||0),n=a.count*({VEC3:3,SCALAR:1}[a.type]);let T={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType];return new T(buf,off,n)}
 const scene=new T.Scene(),model=new T.Group(),camera=new T.PerspectiveCamera(36,1,.05,100)
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 const rig=emitter(renderer,{},new T.Group())
 scene.add(model,new T.HemisphereLight(0xe5faff,0x92a2df,2))
 const key=new T.DirectionalLight(0xfff5dc,2);key.position.set(4,6,6);scene.add(key)
 const rim=new T.DirectionalLight(0x5ceeff,3);rim.position.set(-4,2,-5);scene.add(rim)
 const groups={},ray=new T.Raycaster()
 for(const m of j.meshes){
  const pr=m.primitives[0],name=j.materials[pr.material].name,info=role(m.name)
  const key=name+info.p+info.part
  const g=groups[key]??={p:[],i:[],name,info,mat:j.materials[pr.material]}
  const start=g.p.length/3
  for(const x of acc(pr.attributes.POSITION))g.p.push(x)
  for(const i of acc(pr.indices))g.i.push(start+i)
 }
 for(const {p,i,name,info,mat} of Object.values(groups)){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(i);geo.computeVertexNormals()
  const color=new T.Color().fromArray(mat.pbrMetallicRoughness.baseColorFactor)
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.36,emissive:color,emissiveIntensity:.15}))
  mesh.userData={...info,name};model.add(mesh)
 }
 let yaw,pitch,zoom,play,frame,last,layer
 function focus(value,pair){
  layer=value
  for(const o of model.children){
   const q=o.userData,hit=(!pair||q.p===pair)&&(value==='all'||value==='strand'&&q.layer===1||value==='base'&&q.layer===2||value==='bond'&&q.layer===4)
   o.material.transparent=!hit;o.material.opacity=hit?1:.12;o.material.depthWrite=hit;o.material.emissiveIntensity=hit&&value!=='all'?.52:.12
  }
 }
 function draw(t){
  if(!canvas.isConnected)return
  frame=requestAnimationFrame(draw)
  if(t-last<30)return
  const dt=Math.min(.08,(t-last)/1000);last=t
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const ratio=Math.min(2,devicePixelRatio,2000/w)
  if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(Math.floor(w*ratio),Math.floor(h*ratio),false)
  if(play)yaw+=dt*.32
  camera.position.z=14.8/zoom;camera.setViewOffset(w,h,0,h*.06,w,h)
  model.rotation.set(pitch,yaw,-.38,'ZXY')
  rig.draw(camera,w,h,play?dt:0,20);renderer.render(scene,camera)
 }
 function fit(){yaw=.3;pitch=.12;zoom=1;focus('all')}
 return {start(run){cancelAnimationFrame(frame);last=0;play=run;fit();frame=requestAnimationFrame(draw)},fit,focus,spin(x,y){yaw+=x*.012;pitch+=y*.012},zoom(n){zoom=T.MathUtils.clamp(zoom*n,.65,3)},run(v){play=v},pick(x,y){
  ray.setFromCamera({x,y},camera)
  return ray.intersectObjects(model.children,false).find(h=>!h.object.material.transparent)?.object.userData
 }}
}