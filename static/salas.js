import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const $=id=>document.getElementById(id);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x29231d);scene.fog=new THREE.Fog(0x29231d,35,85);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,120);
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true});}catch(e){$('message').textContent='Tu navegador no admite WebGL. Podés utilizar el catálogo.';throw e;}
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;$('scene').append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.enablePan=true;controls.screenSpacePanning=true;controls.zoomToCursor=true;controls.zoomSpeed=.65;controls.panSpeed=.65;controls.minDistance=3.5;controls.maxDistance=45;controls.minPolarAngle=.6;controls.maxPolarAngle=1.46;controls.minAzimuthAngle=-.82;controls.maxAzimuthAngle=.82;controls.target.set(0,3,-2);
function reset(){const aspect=innerWidth/innerHeight;const distance=Math.max(19,10.4/(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*aspect));controls.maxDistance=Math.max(45,distance+8);camera.position.set(0,5.4,-4.2+distance);controls.target.set(0,3.6,-4.2);controls.update();}
reset();$('reset').onclick=reset;
scene.add(new THREE.HemisphereLight(0xffe8ca,0x574737,2));
const key=new THREE.DirectionalLight(0xffdfb1,2.1);key.position.set(-7,10,9);scene.add(key);
const fill=new THREE.DirectionalLight(0xc4d3e5,.7);fill.position.set(6,5,6);scene.add(fill);
const material=(color,roughness=.85)=>new THREE.MeshStandardMaterial({color,roughness});
const wall=material(0x665849),wood=material(0x65432e),dark=material(0x372619),trim=material(0xa47746),brass=material(0xc3a06a,.4),floor=material(0x7d634b),rug=material(0x354a43);
const architecture=new THREE.Group();scene.add(architecture);
function box(parent,w,h,d,x,y,z,mat){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh;}
box(architecture,26,.24,26,0,-.13,3,floor);
box(architecture,26,11,.3,0,5.5,-8,wall);
for(const x of [-12.5,12.5])box(architecture,.35,11,15,x,5.5,-.5,wall);
for(const x of [-11,-5.5,0,5.5,11])box(architecture,.27,10,.35,x,5,-7.75,trim);
for(let i=0;i<25;i++)box(architecture,.035,.012,26,-12+i,0,3,dark);
box(architecture,9,.035,10,0,.025,3,rug);
for(const x of [-4.3,4.3])box(architecture,.08,.04,9.7,x,.05,3,brass);
for(const x of [-7,0,7]){
 box(architecture,.08,1.7,.08,x,9,-3,brass);
 const lamp=new THREE.Mesh(new THREE.ConeGeometry(.65,.5,24,1,true),brass);lamp.position.set(x,8,-3);architecture.add(lamp);
 const light=new THREE.PointLight(0xffbc75,27,12,2);light.position.set(x,7.65,-3);scene.add(light);
}
const room=new THREE.Group();scene.add(room);
const hitTargets=[];
const palette=[0x395b50,0x794639,0x485a72,0x796139,0x6b536d,0x416970,0x80644d];
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const cmp=(a,b)=>String(a||'').localeCompare(String(b||''),'es');
function labelTexture(text,subtitle=''){
 const c=document.createElement('canvas');c.width=1024;c.height=180;const ctx=c.getContext('2d');ctx.fillStyle='#33251b';ctx.fillRect(0,0,1024,180);ctx.strokeStyle='#b58d55';ctx.lineWidth=4;ctx.strokeRect(12,12,1000,156);ctx.fillStyle='#f2dfbd';ctx.textAlign='center';ctx.font='600 40px Georgia';ctx.fillText(text,512,subtitle?77:105,960);if(subtitle){ctx.font='25px Arial';ctx.fillStyle='#cfb48c';ctx.fillText(subtitle,512,125,960);}const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex;
}
function plaque(parent,title,sub,x,y,z,w=4.9){const tex=labelTexture(title,sub);const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,w*180/1024),new THREE.MeshBasicMaterial({map:tex}));mesh.position.set(x,y,z);parent.add(mesh);}
function spineTexture(b,color){
 const c=document.createElement('canvas');c.width=256;c.height=1024;const ctx=c.getContext('2d');ctx.fillStyle='#'+color.toString(16).padStart(6,'0');ctx.scale(2,2);ctx.fillRect(0,0,128,512);ctx.strokeStyle='#d4b781';ctx.lineWidth=2;ctx.strokeRect(8,8,112,496);ctx.save();ctx.translate(64,256);ctx.rotate(-Math.PI/2);ctx.textAlign='center';ctx.fillStyle='#f2e2c8';ctx.font='bold 24px Georgia';ctx.fillText(b.titulo,0,-9,450);ctx.font='17px Arial';ctx.fillText(b.autor||'',0,19,430);ctx.restore();if(b.anotacion_url){ctx.fillStyle='#e0bc70';ctx.beginPath();ctx.arc(64,30,9,0,Math.PI*2);ctx.fill();}const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex;
}
function buildShelf(items,x,z,index){
 const g=new THREE.Group();g.position.set(x,0,z);room.add(g);
 box(g,5.25,6.8,.18,0,3.4,-.65,dark);
 for(const side of [-2.6,2.6])box(g,.24,6.9,1.45,side,3.45,0,wood);
 for(const y of [.25,2.3,4.35,6.6])box(g,5.4,.2,1.5,0,y,0,wood);
 box(g,5.55,.22,1.6,0,.12,0,trim);
 plaque(g,'ESTANTERÍA '+index,items.length+' libros',0,7.13,.72);
 for(let row=0;row<3;row++){
  const list=items.slice(row*8,row*8+8);
  let px=-2.25;
  for(const b of list){
   const w=.49+(b.id_libro%3)*.035,h=1.52+(b.id_libro%4)*.08,color=palette[b.id_libro%palette.length];
   const plain=material(color),spine=new THREE.MeshStandardMaterial({map:spineTexture(b,color),roughness:.8});
   const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,.94),[plain,plain,plain,plain,spine,plain]);
   mesh.position.set(px+w/2,.35+row*2.05+h/2,.06);mesh.userData.book=b;g.add(mesh);hitTargets.push(mesh);px+=w+.045;
  }
 }
}
function clearRoom(){hitTargets.length=0;const materials=new Set(),textures=new Set();room.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])if(![wood,dark,trim,brass,floor,wall,rug].includes(m)){materials.add(m);if(m.map)textures.add(m.map);}}});for(const t of textures)t.dispose();for(const m of materials)m.dispose();room.clear();}
const groups=new Map();let current='',page=0;
const perPage=72;
function showBook(b){$('selection').hidden=false;$('book-title').textContent=b.titulo;$('book-author').textContent=b.autor||'Autor no registrado';$('book-status').textContent=({leido:'Leído',leyendo:'Leyendo',pendiente:'Pendiente',sin_registrar:'Sin registrar'})[b.estado]||'Sin registrar';$('notes').hidden=!b.anotacion_url;if(b.anotacion_url)$('notes').href=b.anotacion_url;else $('notes').removeAttribute('href');$('cover').hidden=!b.portada_url;$('cover').onerror=()=>$('cover').hidden=true;if(b.portada_url)$('cover').src=b.portada_url;else $('cover').removeAttribute('src');$('catalog').href='/?libro='+b.id_libro;$('shelf').href='/3d?libro='+b.id_libro;}
$('close').onclick=()=>$('selection').hidden=true;
function renderRoom(){
 clearRoom();$('selection').hidden=true;
 const books=groups.get(current)||[],count=Math.max(1,Math.ceil(books.length/perPage));page=Math.max(0,Math.min(page,count-1));const items=books.slice(page*perPage,(page+1)*perPage);
 $('title').textContent=current;$('subtitle').textContent=books.length+' libros · '+books.filter(b=>b.anotacion_url).length+' con anotaciones · puntos dorados';$('page').textContent='Sector '+(page+1)+' / '+count;$('prev').disabled=page===0;$('next').disabled=page===count-1;
 const shelfCount=Math.ceil(items.length/24);for(let i=0;i<shelfCount;i++)buildShelf(items.slice(i*24,i*24+24),(i-(shelfCount-1)/2)*5.7,-5,page*3+i+1);
 const list=$('book-list');list.replaceChildren();for(const b of items){const button=document.createElement('button');button.textContent=b.titulo+' — '+(b.autor||'');button.onclick=()=>showBook(b);list.append(button);}
 for(const b of $('rooms').querySelectorAll('button'))b.setAttribute('aria-current',String(b.dataset.room===current));
 reset();
}
$('prev').onclick=()=>{page--;renderRoom();};$('next').onclick=()=>{page++;renderRoom();};
$('index-toggle').onclick=()=>{const open=$('index').classList.toggle('open');$('index-toggle').setAttribute('aria-expanded',String(open));};
const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let start=null;
renderer.domElement.addEventListener('pointerdown',e=>start=[e.clientX,e.clientY]);
renderer.domElement.addEventListener('pointerup',e=>{if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>7){start=null;return;}start=null;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(hitTargets)[0];if(hit)showBook(hit.object.userData.book);});
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('selection').hidden=true;});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);});
renderer.setAnimationLoop(()=>{controls.update();const delta=new THREE.Vector3();const target=controls.target;delta.set(THREE.MathUtils.clamp(target.x,-9,9)-target.x,THREE.MathUtils.clamp(target.y,1,7)-target.y,THREE.MathUtils.clamp(target.z,-4.3,4)-target.z);target.add(delta);camera.position.add(delta);camera.position.z=Math.max(camera.position.z,-3.5);renderer.render(scene,camera);});
async function init(){try{const res=await fetch('/api/catalogo',{signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error('HTTP '+res.status);const {libros}=await res.json();if(!Array.isArray(libros))throw Error('Catálogo inválido');for(const b of libros){const g=b.genero||'Sin clasificar';if(!groups.has(g))groups.set(g,[]);groups.get(g).push(b);}for(const books of groups.values())books.sort((a,b)=>cmp(a.autor,b.autor)||cmp(a.titulo,b.titulo)||a.id_libro-b.id_libro);const categories=[...groups.keys()].sort(cmp);if(!categories.length){$('message').textContent='La biblioteca está vacía.';return;}for(const g of categories){const btn=document.createElement('button'),label=document.createElement('strong'),number=document.createElement('span');btn.dataset.room=g;label.textContent=g;number.textContent=groups.get(g).length;btn.append(label,number);btn.onclick=()=>{current=g;page=0;renderRoom();$('index').classList.remove('open');$('index-toggle').setAttribute('aria-expanded','false');};$('rooms').append(btn);}const params=new URLSearchParams(location.search);current=categories.includes(params.get('genero'))?params.get('genero'):categories[0];const id=params.get('libro');if(id){for(const [g,books] of groups){const i=books.findIndex(b=>String(b.id_libro)===id);if(i>=0){current=g;page=Math.floor(i/perPage);break;}}}renderRoom();if(id){const b=(groups.get(current)||[]).find(b=>String(b.id_libro)===id);if(b)showBook(b);}$('message').hidden=true;}catch(e){console.error(e);$('message').textContent='No se pudo cargar la biblioteca. Volvé al catálogo o recargá la página.';}}
init();
