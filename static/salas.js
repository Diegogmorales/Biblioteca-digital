import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const $=id=>document.getElementById(id);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x29231d);scene.fog=new THREE.Fog(0x29231d,35,85);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,120);
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true});}catch(e){$('message').textContent='Tu navegador no admite WebGL. Podés utilizar el catálogo.';throw e;}
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;$('scene').append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.enablePan=true;controls.screenSpacePanning=true;controls.zoomToCursor=true;controls.zoomSpeed=.65;controls.panSpeed=.65;controls.minDistance=3.5;controls.maxDistance=45;controls.minPolarAngle=.6;controls.maxPolarAngle=1.46;controls.minAzimuthAngle=-.82;controls.maxAzimuthAngle=.82;controls.target.set(0,3,-2);
function reset(){const aspect=innerWidth/innerHeight;const lobby=$('lobby').getAttribute('aria-current')==='true';const distance=Math.max(lobby?25:19,10.4/(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*aspect));controls.maxDistance=Math.max(45,distance+8);camera.position.set(0,lobby?8.2:5.4,-4.2+distance);controls.target.set(0,lobby?4.2:3.6,-4.2);controls.update();}
reset();$('reset').onclick=reset;
scene.add(new THREE.HemisphereLight(0xffe8ca,0x574737,1.35));
const key=new THREE.DirectionalLight(0xffdfb1,2.1);key.position.set(-7,10,9);key.castShadow=true;key.target.position.set(0,2,-4);scene.add(key.target);Object.assign(key.shadow.camera,{left:-16,right:16,top:12,bottom:-12,near:.5,far:45});key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.035;key.shadow.bias=-.0002;key.shadow.radius=3;scene.add(key);
const fill=new THREE.DirectionalLight(0xc4d3e5,.7);fill.position.set(6,5,6);scene.add(fill);
const material=(color,roughness=.85)=>new THREE.MeshStandardMaterial({color,roughness});
// Shared procedural textures: no remote assets, deterministic across visits.
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function texture(w,h,draw,linear=false){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(!linear)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;}
function grain(seed,base,vertical=false){
 const rand=random(seed);
 return texture(512,512,(ctx,w,h)=>{
 ctx.fillStyle=base;ctx.fillRect(0,0,w,h);
 if(vertical){ctx.translate(w,0);ctx.rotate(Math.PI/2);}
 for(let i=0;i<260;i++){const y=rand()*h,amp=1+rand()*7,phase=rand()*6.28;ctx.strokeStyle=rand()<.56?'rgba(25,12,5,'+(.025+rand()*.16)+')':'rgba(245,196,136,'+(.025+rand()*.12)+')';ctx.lineWidth=.5+rand()*2;ctx.beginPath();for(let x=0;x<=w;x+=8){const yy=y+Math.sin(x*.017+phase)*amp+Math.sin(x*.045+phase)*amp*.22;if(x===0)ctx.moveTo(x,yy);else ctx.lineTo(x,yy);}ctx.stroke();}
 for(let i=0;i<4500;i++){ctx.fillStyle='rgba(20,10,5,.045)';ctx.fillRect(rand()*w,rand()*h,2+rand()*5,1);}
 });}
const grainRelief=texture(512,512,(ctx,w,h)=>{const rand=random(82);ctx.fillStyle='#808080';ctx.fillRect(0,0,w,h);for(let i=0;i<280;i++){ctx.fillStyle=rand()<.5?'#777777':'#898989';ctx.fillRect(0,rand()*h,w,1+rand()*2);}},true);
const verticalRelief=grainRelief.clone();verticalRelief.rotation=Math.PI/2;verticalRelief.center.set(.5,.5);verticalRelief.needsUpdate=true;
function timber(seed,base,vertical=false){return new THREE.MeshStandardMaterial({map:grain(seed,base,vertical),bumpMap:vertical?verticalRelief:grainRelief,bumpScale:.025,roughness:.67});}
const wall=material(0x665849),wood=timber(25,'#78543b'),woodVertical=timber(25,'#78543b',true),dark=timber(42,'#493025'),trim=timber(63,'#a37a4d'),brass=new THREE.MeshStandardMaterial({color:0xb28b50,metalness:.65,roughness:.36}),rug=material(0x354a43);
const floorMap=texture(1024,1024,(ctx,w,h)=>{const rand=random(90);for(let row=0;row<8;row++){const y=row*128;for(let x=-((row%3)*140);x<w;x+=340){const shade=95+Math.floor(rand()*35);ctx.fillStyle='rgb('+shade+','+Math.floor(shade*.74)+','+Math.floor(shade*.53)+')';ctx.fillRect(x,y,339,127);ctx.fillStyle='rgba(24,13,7,.55)';ctx.fillRect(x,y,340,2);ctx.fillRect(x,y,2,128);for(let i=0;i<28;i++){ctx.fillStyle=rand()<.5?'rgba(255,210,160,.065)':'rgba(20,10,5,.07)';ctx.fillRect(x+3,y+3+rand()*120,330,1+rand()*2);}}}});floorMap.repeat.set(3,3);
const floor=new THREE.MeshStandardMaterial({map:floorMap,roughness:.76});
const paperMap=texture(256,256,(ctx,w,h)=>{const rand=random(51);ctx.fillStyle='#e2d6bb';ctx.fillRect(0,0,w,h);for(let i=0;i<130;i++){ctx.fillStyle='rgba(78,61,36,'+(.025+rand()*.16)+')';ctx.fillRect(rand()*4,i*2,w,1);}});
const paper=new THREE.MeshStandardMaterial({map:paperMap,roughness:.96});
const clothMap=texture(128,128,(ctx,w,h)=>{ctx.fillStyle='#ffffff';ctx.fillRect(0,0,w,h);ctx.fillStyle='rgba(0,0,0,.055)';for(let i=0;i<w;i+=3){ctx.fillRect(i,0,1,h);ctx.fillRect(0,i,w,1);}});
const clothMaterials=new Map();
function cloth(color,finish){const k=color+':'+finish;if(!clothMaterials.has(k))clothMaterials.set(k,new THREE.MeshStandardMaterial({color,map:clothMap,roughness:[.58,.76,.91][finish]}));return clothMaterials.get(k);}
const sharedMaterials=new Set([wall,wood,woodVertical,dark,trim,brass,floor,rug,paper]);

// Period-inspired ornamental carpet, generated locally.
const carpetMap=texture(768,1024,(ctx,w,h)=>{
 ctx.fillStyle='#253e37';ctx.fillRect(0,0,w,h);
 const colors=['#c29a58','#783c3b','#d6bc80','#34544a'];
 for(let i=0;i<5;i++){ctx.strokeStyle=colors[i%4];ctx.lineWidth=i%2?12:4;ctx.strokeRect(18+i*15,18+i*15,w-36-i*30,h-36-i*30);}
 function rosette(x,y,r){ctx.save();ctx.translate(x,y);for(let i=0;i<8;i++){ctx.rotate(Math.PI/4);ctx.fillStyle='#9b6250';ctx.strokeStyle='#c7a666';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,r*.47,r*.22,r*.47,0,0,Math.PI*2);ctx.fill();ctx.stroke();}ctx.fillStyle='#d0af70';ctx.beginPath();ctx.arc(0,0,r*.17,0,Math.PI*2);ctx.fill();ctx.restore();}
 for(let x=110;x<w-75;x+=91)for(let y=110;y<h-75;y+=91)rosette(x,y,20);
 ctx.save();ctx.translate(w/2,h/2);for(const r of [230,205,165]){ctx.beginPath();ctx.ellipse(0,0,r,r*1.38,0,0,Math.PI*2);ctx.fillStyle=r===230?'#c4a06a':r===205?'#713b39':'#304e44';ctx.fill();}ctx.restore();rosette(w/2,h/2,143);
 const rand=random(182);for(let i=0;i<26000;i++){ctx.fillStyle=rand()<.5?'rgba(0,0,0,.07)':'rgba(255,240,206,.06)';ctx.fillRect(rand()*w,rand()*h,1,3);}
});
rug.map=carpetMap;rug.color.set(0xffffff);rug.needsUpdate=true;

const architecture=new THREE.Group();scene.add(architecture);
function box(parent,w,h,d,x,y,z,mat){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);mesh.castShadow=parent!==architecture||y>0.2;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
box(architecture,26,.24,26,0,-.13,3,floor);
box(architecture,26,11,.3,0,5.5,-8,wall);
for(const x of [-12.5,12.5])box(architecture,.35,11,15,x,5.5,-.5,wall);
for(const x of [-11,-5.5,0,5.5,11])box(architecture,.27,10,.35,x,5,-7.75,trim);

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
 const c=document.createElement('canvas');c.width=256;c.height=1024;const ctx=c.getContext('2d');ctx.fillStyle='#'+color.toString(16).padStart(6,'0');ctx.scale(2,2);ctx.fillRect(0,0,128,512);const rand=random(b.id_libro);for(let i=0;i<750;i++){ctx.fillStyle='rgba(255,235,205,.035)';ctx.fillRect(rand()*128,rand()*512,1,2);}ctx.strokeStyle='#d4b781';ctx.lineWidth=2;ctx.strokeRect(8,8,112,496);ctx.save();ctx.translate(64,256);ctx.rotate(-Math.PI/2);ctx.textAlign='center';ctx.fillStyle='#f2e2c8';ctx.font='bold 24px Georgia';ctx.fillText(b.titulo,0,-9,450);ctx.font='17px Arial';ctx.fillText(b.autor||'',0,19,430);ctx.restore();if(b.anotacion_url){ctx.fillStyle='#e0bc70';ctx.beginPath();ctx.arc(64,30,9,0,Math.PI*2);ctx.fill();}const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex;
}
function buildShelf(items,x,z,index){
 const g=new THREE.Group();g.position.set(x,0,z);room.add(g);
 box(g,5.25,6.8,.18,0,3.4,-.65,dark);
 for(const side of [-2.6,2.6])box(g,.24,6.9,1.45,side,3.45,0,woodVertical);
 for(const y of [.25,2.3,4.35,6.6])box(g,5.4,.2,1.5,0,y,0,wood);
 box(g,5.55,.22,1.6,0,.12,0,trim);
 plaque(g,'ESTANTERÍA '+index,items.length+' libros',0,7.13,.72);
 for(let row=0;row<3;row++){
  const list=items.slice(row*8,row*8+8);
  let px=-2.25;
  for(const b of list){
   const w=.49+(b.id_libro%3)*.035,h=1.52+(b.id_libro%4)*.08,color=palette[b.id_libro%palette.length];
   const plain=cloth(color,b.id_libro%3),spine=new THREE.MeshStandardMaterial({map:spineTexture(b,color),roughness:[.58,.76,.91][b.id_libro%3]});
   const book=new THREE.Group();book.position.set(px+w/2,.35+row*2.05+h/2,.06);g.add(book);
   const add=(bw,bh,bd,x,y,z,mat)=>{const m=box(book,bw,bh,bd,x,y,z,mat);m.userData.book=b;hitTargets.push(m);};
   add(w-.085,h-.075,.865,0,0,-.015,paper);
   add(.036,h,.94,-w/2+.018,0,0,plain);add(.036,h,.94,w/2-.018,0,0,plain);
   add(w,h,.065,0,0,.455,spine);
   px+=w+.045;
  }
 }
}
function clearRoom(){doorLocations.length=0;collisionBoxes.length=0;hitTargets.length=0;const materials=new Set(),textures=new Set();room.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])if(!sharedMaterials.has(m)&&![...clothMaterials.values()].includes(m)){materials.add(m);if(m.map)textures.add(m.map);}}});for(const t of textures)t.dispose();for(const m of materials)m.dispose();room.clear();}
const groups=new Map();let current='',page=0;
const perPage=72;
function showBook(b){movement.clear();$('selection').hidden=false;$('book-title').textContent=b.titulo;$('book-author').textContent=b.autor||'Autor no registrado';$('book-status').textContent=({leido:'Leído',leyendo:'Leyendo',pendiente:'Pendiente',sin_registrar:'Sin registrar'})[b.estado]||'Sin registrar';$('notes').hidden=!b.anotacion_url;if(b.anotacion_url)$('notes').href=b.anotacion_url;else $('notes').removeAttribute('href');$('cover').hidden=!b.portada_url;$('cover').onerror=()=>$('cover').hidden=true;if(b.portada_url)$('cover').src=b.portada_url;else $('cover').removeAttribute('src');$('catalog').href='/?libro='+b.id_libro;$('shelf').href='/3d?libro='+b.id_libro;}
$('close').onclick=()=>$('selection').hidden=true;

// The vestibule is a shared entrance, not a separate catalog.
let entrancePage=0;
const entranceSize=6;
let walking=false, yaw=0, pitch=0, passage=null;
const movement=new Set(), walkClock=new THREE.Clock();
const passageGroup=new THREE.Group();scene.add(passageGroup);
const collisionBoxes=[];
const doorLocations=[];
const passageLength=7;
const forward=new THREE.Vector3(), side=new THREE.Vector3();
function walkSpawn(){yaw=0;pitch=0;camera.position.set(0,current?3.35:1.85,current?6.8:10.5);lookWalk();movement.clear();}
function lookWalk(){camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);}
function setWalking(value){walking=value;controls.enabled=!value;document.body.classList.toggle('walking',value);$('walk').setAttribute('aria-pressed',String(value));$('walk').textContent=value?'Vista general':'Caminar';$('walk-hud').hidden=!value;movement.clear();if(value){walkSpawn();}else{if(passage){const dest=passage.genre;finishPassage(dest);}reset();}}

const portalMat=material(0x29201b);
sharedMaterials.add(portalMat);
function enterRoom(genre){if(passage)clearPassage();current=genre;page=0;setWalking(false);renderRoom();$('index').classList.remove('open');$('index-toggle').setAttribute('aria-expanded','false');}
function enterLobby(){if(passage)clearPassage();current='';renderLobby();}
function portal(genre,x,z,index){
 const g=new THREE.Group();g.position.set(x,0,z);room.add(g);
 if(walking)doorLocations.push({genre,x,z});
 const opening=box(g,3.25,3.1,.08,0,1.65,-.08,portalMat);
 const preview=groups.get(genre).slice(0,6);
 for(let row=0;row<2;row++){
  box(g,3.05,.12,.43,0,.45+row*1.12,.02,wood);
  for(let i=0;i<3;i++){const book=preview[row*3+i];if(!book)continue;const h=.72+(book.id_libro%4)*.055;box(g,.76,h,.28,-.88+i*.88,.51+row*1.12+h/2,.06,cloth(palette[book.id_libro%palette.length],book.id_libro%3));}
 }
 for(const x of [-1.75,1.75]){box(g,.24,3.6,.52,x,1.8,.06,woodVertical);box(g,.40,.20,.62,x,.14,.06,trim);}
 box(g,3.9,.24,.58,0,3.48,.06,wood);box(g,4.06,.13,.64,0,3.65,.06,trim);
 const signTex=texture(1024,256,(ctx,w,h)=>{
  ctx.fillStyle='#30241b';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#c8a46c';ctx.lineWidth=4;ctx.strokeRect(10,10,w-20,h-20);
  ctx.fillStyle='#f2dfbd';ctx.font='bold 54px Georgia';ctx.textAlign='center';
  const words=genre.split(' ');let lines=[''];for(const word of words){const i=lines.length-1;const test=(lines[i]+' '+word).trim();if(ctx.measureText(test).width>940&&lines[i])lines.push(word);else lines[i]=test;}
  lines=lines.slice(0,3);const font=lines.length>2?43:54;ctx.font='bold '+font+'px Georgia';const first=91-(lines.length-1)*font*.43;lines.forEach((line,i)=>ctx.fillText(line,w/2,first+i*font*.92,940));ctx.font='30px Arial';ctx.fillStyle='#d2b991';ctx.fillText(groups.get(genre).length+' libros · ENTRAR →',w/2,217,940);
 });
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(3.45,.86),new THREE.MeshBasicMaterial({map:signTex}));sign.position.set(0,3.05,.40);g.add(sign);
 const target=new THREE.Mesh(new THREE.BoxGeometry(3.9,3.7,.08),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));target.position.set(0,1.85,.48);target.userData.genre=genre;g.add(target);hitTargets.push(target);
}
function featuredBook(b,x,z){
 const color=palette[b.id_libro%palette.length];
 const g=new THREE.Group();g.position.set(x,1.42,z);g.rotation.y=(b.id_libro%3-1)*.09;room.add(g);
 box(g,1.05,.19,1.48,0,0,0,paper);box(g,1.12,.04,1.54,0,-.11,0,cloth(color,b.id_libro%3));
 const tex=texture(384,512,(ctx,w,h)=>{ctx.fillStyle='#'+color.toString(16).padStart(6,'0');ctx.fillRect(0,0,w,h);ctx.strokeStyle='#d4b781';ctx.lineWidth=3;ctx.strokeRect(13,13,w-26,h-26);ctx.fillStyle='#f2dfbd';ctx.font='bold 29px Georgia';ctx.textAlign='center';const lines=[''];for(const word of b.titulo.split(' ')){let i=lines.length-1;let t=(lines[i]+' '+word).trim();if(ctx.measureText(t).width>330&&lines[i])lines.push(word);else lines[i]=t;}lines.slice(0,6).forEach((line,i)=>ctx.fillText(line,w/2,110+i*39,330));ctx.font='20px Arial';ctx.fillText(b.autor||'',w/2,435,330);ctx.fillStyle='#e0bc70';ctx.beginPath();ctx.arc(w/2,465,8,0,Math.PI*2);ctx.fill();});
 const top=new THREE.Mesh(new THREE.PlaneGeometry(1.12,1.54),new THREE.MeshStandardMaterial({map:tex,roughness:.8}));top.rotation.x=-Math.PI/2;top.position.y=.12;top.userData.book=b;g.add(top);hitTargets.push(top);
 for(const mesh of g.children){mesh.userData.book=b;if(!hitTargets.includes(mesh))hitTargets.push(mesh);}
}

// Decoration stays outside shelf picking and the central walking path.
const marble=material(0xc9bea5,.88),shade=new THREE.MeshStandardMaterial({color:0xe0c799,emissive:0xb58140,emissiveIntensity:.45,roughness:.75});
sharedMaterials.add(marble);sharedMaterials.add(shade);
function shape(parent,geometry,mat,x,y,z){const m=new THREE.Mesh(geometry,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function framedPrint(parent,x,y,z,kind,angle=0){
 const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=angle;parent.add(g);
 box(g,2.95,2.3,.16,0,0,0,dark);box(g,2.78,2.13,.12,0,0,.09,trim);
 const tex=texture(640,480,(ctx,w,h)=>{ctx.fillStyle='#d8c29b';ctx.fillRect(0,0,w,h);const rand=random(71);for(let i=0;i<5000;i++){ctx.fillStyle='rgba(80,49,24,.05)';ctx.fillRect(rand()*w,rand()*h,2,2);}ctx.strokeStyle='#755638';ctx.lineWidth=2;ctx.strokeRect(17,17,w-34,h-34);ctx.save();ctx.translate(w/2,h/2-12);
 if(kind==='celestial'){for(let i=0;i<7;i++){ctx.beginPath();ctx.ellipse(0,0,30+i*32,20+i*24,-.3,0,Math.PI*2);ctx.stroke();}for(let i=0;i<70;i++){const x=(rand()-.5)*470,y=(rand()-.5)*330;ctx.fillStyle='#795333';ctx.fillRect(x,y,2,2);}}
 else{for(const cx of [-132,132]){ctx.beginPath();ctx.arc(cx,0,118,0,Math.PI*2);ctx.stroke();for(let a=-2;a<=2;a++){ctx.beginPath();ctx.ellipse(cx,0,Math.max(7,118*Math.cos(a*.6)),118,0,0,Math.PI*2);ctx.stroke();}for(let yy=-80;yy<=80;yy+=40){ctx.beginPath();ctx.moveTo(cx-Math.sqrt(118**2-yy**2),yy);ctx.lineTo(cx+Math.sqrt(118**2-yy**2),yy);ctx.stroke();}ctx.beginPath();for(let j=0;j<18;j++){const a=j*Math.PI/9,rr=25+rand()*50;ctx.lineTo(cx+Math.cos(a)*rr,Math.sin(a)*rr);}ctx.closePath();ctx.fillStyle='#a88b59';ctx.fill();ctx.stroke();}}
 ctx.restore();ctx.fillStyle='#624629';ctx.font='italic 24px Georgia';ctx.textAlign='center';ctx.fillText(kind==='celestial'?'Harmonia mundi · estudio decorativo':'Orbis terrarum · mapa imaginario',w/2,h-39);});
 const m=new THREE.Mesh(new THREE.PlaneGeometry(2.57,1.93),new THREE.MeshBasicMaterial({map:tex}));m.position.z=.17;g.add(m);
}
function pedestal(parent,x,z){
 const g=new THREE.Group();g.position.set(x,0,z);parent.add(g);box(g,1.05,.16,1.05,0,.08,0,dark);box(g,.72,1.25,.72,0,.78,0,woodVertical);box(g,.98,.16,.98,0,1.48,0,trim);
 shape(g,new THREE.CylinderGeometry(.31,.37,.13,20),marble,0,1.65,0);
 const shoulders=shape(g,new THREE.SphereGeometry(.48,20,12),marble,0,1.93,0);shoulders.scale.set(1,.57,.63);
 shape(g,new THREE.CylinderGeometry(.15,.19,.34,16),marble,0,2.19,0);
 const head=shape(g,new THREE.SphereGeometry(.28,20,16),marble,0,2.52,0);head.scale.set(.84,1.16,.89);
 const nose=shape(g,new THREE.SphereGeometry(.095,12,8),marble,0,2.48,.235);nose.scale.set(.68,1.05,.8);
 collisionBoxes.push({minX:x-.75,maxX:x+.75,minZ:z-.75,maxZ:z+.75});
}
function clockDecor(parent,x,y,z){
 const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);
 const frame=shape(g,new THREE.CylinderGeometry(.85,.85,.17,48),dark,0,0,0);frame.rotation.x=Math.PI/2;
 const rim=shape(g,new THREE.TorusGeometry(.76,.045,10,48),brass,0,0,.10);
 const face=texture(512,512,(ctx,w,h)=>{ctx.fillStyle='#dfcc9f';ctx.fillRect(0,0,w,h);ctx.translate(256,256);ctx.fillStyle='#4a3221';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 32px Georgia';const roman=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];roman.forEach((n,i)=>ctx.fillText(n,Math.sin(i*Math.PI/6)*186,-Math.cos(i*Math.PI/6)*186));ctx.strokeStyle='#44301e';ctx.lineWidth=9;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-75,-56);ctx.moveTo(0,0);ctx.lineTo(112,-98);ctx.stroke();ctx.beginPath();ctx.arc(0,0,10,0,Math.PI*2);ctx.fill();});
 const m=new THREE.Mesh(new THREE.CircleGeometry(.72,48),new THREE.MeshBasicMaterial({map:face}));m.position.z=.105;g.add(m);
}
function sconce(parent,x,y,z,angle){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=angle;parent.add(g);box(g,.25,.7,.08,0,0,0,brass);box(g,.09,.09,.38,0,-.14,.20,brass);shape(g,new THREE.CylinderGeometry(.14,.25,.42,20),shade,0,.15,.38);}
function antiqueLobby(){
 framedPrint(room,-12.25,4.4,5.9,'map',Math.PI/2);framedPrint(room,12.25,4.4,5.9,'celestial',-Math.PI/2);
 clockDecor(room,0,9.1,-7.56);
 pedestal(room,-8.5,7.5);pedestal(room,8.5,7.5);
 sconce(room,-12.2,4.6,3.7,Math.PI/2);sconce(room,12.2,4.6,3.7,-Math.PI/2);
 box(room,8.2,.075,2.28,0,1.12,3.9,trim);
 for(const x of [-3.65,3.65])for(const z of [3.12,4.68]){box(room,.32,.16,.32,x,.14,z,trim);box(room,.29,.17,.29,x,1.03,z,trim);}
}
function antiqueRoom(){
 const kind=norm(current).includes('cien')||norm(current).includes('fisic')?'celestial':'map';
 framedPrint(room,12.25,4.5,1.8,kind,-Math.PI/2);
 framedPrint(room,-12.25,4.5,1.8,'celestial',Math.PI/2);
 sconce(room,-12.2,4.7,4.1,Math.PI/2);sconce(room,12.2,4.7,4.1,-Math.PI/2);
}

function renderLobby(){
 clearRoom();$('selection').hidden=true;$('navigation').hidden=false;$('lobby').setAttribute('aria-current','true');
 const categories=[...groups.keys()].sort(cmp),all=[...groups.values()].flat(),notes=all.filter(b=>b.anotacion_url);
 const count=Math.max(1,Math.ceil(categories.length/entranceSize));entrancePage=Math.max(0,Math.min(entrancePage,count-1));
 $('title').textContent='Vestíbulo central';$('subtitle').textContent=all.length+' libros · '+categories.length+' salas · '+notes.length+' con anotaciones';
 $('page').textContent='Galería '+(entrancePage+1)+' / '+count;$('prev').disabled=entrancePage===0;$('next').disabled=entrancePage===count-1;
 const visible=categories.slice(entrancePage*entranceSize,(entrancePage+1)*entranceSize);
 visible.forEach((genre,i)=>{if(walking){const x=i<3?(i-1)*5.8:(i===3?-10.1:i===4?-10.1:10.1);const z=i<3?-5.4:(i===4?-3.0:1.5);portal(genre,x,z,i);if(i>=3){const g=room.children[room.children.length-1];g.rotation.y=i<5?Math.PI/2:-Math.PI/2;const d=doorLocations[doorLocations.length-1];d.side=i<5?-1:1;}}else{portal(genre,(i%3-1)*5.8,-5.4,i);if(i>=3){const g=room.children[room.children.length-1];g.position.y=3.9;}}});
 if(!walking&&visible.length>3){box(room,17.2,.24,1.8,0,3.78,-5.1,wood);for(const x of [-8.25,-2.9,2.9,8.25])box(room,.18,3.5,.28,x,1.75,-5.3,woodVertical);}
 if(walking)collisionBoxes.push({minX:-4.25,maxX:4.25,minZ:2.57,maxZ:5.23});
 // Central reading table is placed in front of the entrances, accessible by raycast.
 box(room,8,.20,2.15,0,1.22,3.9,wood);
 for(const x of [-3.65,3.65])for(const z of [3.12,4.68])box(room,.20,1.13,.20,x,.56,z,woodVertical);
 const featured=notes.slice().sort((a,b)=>String(b.anotacion_url).localeCompare(String(a.anotacion_url))||b.id_libro-a.id_libro);
 const picks=featured.slice(entrancePage*5,entrancePage*5+5);if(!picks.length)picks.push(...featured.slice(0,5));
 picks.forEach((b,i)=>featuredBook(b,(i-(picks.length-1)/2)*1.48,3.9));
 const list=$('book-list');list.replaceChildren();for(const b of picks){const button=document.createElement('button');button.textContent=b.titulo+' — '+(b.autor||'');button.onclick=()=>showBook(b);list.append(button);}
 antiqueLobby();
 $('list-title').textContent='Mesa de lecturas anotadas';
 for(const b of $('rooms').querySelectorAll('button'))b.setAttribute('aria-current','false');
 renderer.shadowMap.needsUpdate=true;if(walking)walkSpawn();else reset();
}
function renderRoom(){
 $('lobby').setAttribute('aria-current','false');$('list-title').textContent='Libros del sector visible';
 clearRoom();$('selection').hidden=true;
 const books=groups.get(current)||[],count=Math.max(1,Math.ceil(books.length/perPage));page=Math.max(0,Math.min(page,count-1));const items=books.slice(page*perPage,(page+1)*perPage);
 $('title').textContent=current;$('subtitle').textContent=books.length+' libros · '+books.filter(b=>b.anotacion_url).length+' con anotaciones · puntos dorados';$('page').textContent='Sector '+(page+1)+' / '+count;$('prev').disabled=page===0;$('next').disabled=page===count-1;
 const shelfCount=Math.ceil(items.length/24);for(let i=0;i<shelfCount;i++){const x=(i-(shelfCount-1)/2)*5.7;buildShelf(items.slice(i*24,i*24+24),x,-5,page*3+i+1);if(walking)collisionBoxes.push({minX:x-2.95,maxX:x+2.95,minZ:-6.1,maxZ:-3.9});}
 if(walking){const exit=box(room,2.2,3.2,.20,10.1,1.7,-4.9,portalMat);exit.userData.exit=true;hitTargets.push(exit);plaque(room,'VESTÍBULO','Regresar al vestíbulo',10.1,3.6,-4.7,2.5);doorLocations.push({exit:true,x:10.1,z:-4.9});}
 const list=$('book-list');list.replaceChildren();for(const b of items){const button=document.createElement('button');button.textContent=b.titulo+' — '+(b.autor||'');button.onclick=()=>showBook(b);list.append(button);}
 antiqueRoom();
 for(const b of $('rooms').querySelectorAll('button'))b.setAttribute('aria-current',String(b.dataset.room===current));
 renderer.shadowMap.needsUpdate=true;if(walking)walkSpawn();else reset();
}
$('lobby').onclick=enterLobby;$('prev').onclick=()=>{if(current){page--;renderRoom();}else{entrancePage--;renderLobby();}};$('next').onclick=()=>{if(current){page++;renderRoom();}else{entrancePage++;renderLobby();}};
$('index-toggle').onclick=()=>{const open=$('index').classList.toggle('open');$('index-toggle').setAttribute('aria-expanded',String(open));};

function clearPassage(){
 passageGroup.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(!sharedMaterials.has(o.material)){if(o.material.map)o.material.map.dispose();o.material.dispose();}}});
 passageGroup.clear();passage=null;architecture.visible=true;room.visible=true;$('navigation').hidden=false;
}
function beginPassage(genre){
 if(passage)return;
 passage={genre};movement.clear();$('selection').hidden=true;architecture.visible=false;room.visible=false;$('navigation').hidden=true;
 $('title').textContent=genre||'Vestíbulo central';$('subtitle').textContent='Pasillo · avanzá hasta la salida';
 box(passageGroup,4.5,.24,passageLength+3,0,-.13,-2.5,floor);
 for(const x of [-2.2,2.2]){box(passageGroup,.25,4.4,passageLength+3,x,2.2,-2.5,woodVertical);box(passageGroup,.28,.22,passageLength+3,x,.18,-2.5,trim);}
 box(passageGroup,4.5,.24,passageLength+3,0,4.4,-2.5,wood);
 box(passageGroup,4.5,4.4,.25,0,2.2,-7.4,portalMat);
 plaque(passageGroup,genre||'VESTÍBULO','Continuá hacia adelante',0,2.8,-7.23,3.65);
 for(const z of [-1,-4,-7]){box(passageGroup,1.15,.09,.28,0,4.22,z,brass);}
 camera.position.set(0,1.72,1.2);yaw=0;pitch=0;lookWalk();renderer.shadowMap.needsUpdate=true;
}
function finishPassage(genre){clearPassage();if(genre)enterRoom(genre);else enterLobby();}
function selectHit(hit){if(!hit||passage)return;const d=hit.object.userData;if(d.book){showBook(d.book);return;}if(walking){if(d.exit)beginPassage('');else if(d.genre)beginPassage(d.genre);}else if(d.genre)enterRoom(d.genre);}
function interact(){
 if(!walking)return;
 if(passage){if(camera.position.z<-5.6)finishPassage(passage.genre);return;}
 ray.setFromCamera(pointer.set(0,0),camera);const hit=ray.intersectObjects(hitTargets)[0];
 selectHit(hit);
}
function canMove(x,z){
 if(passage)return Math.abs(x)<1.85&&z<2.1&&z>-7.05;
 if(Math.abs(x)>11.6||z< -6.7||z>14.5)return false;
 return !collisionBoxes.some(b=>x>b.minX&&x<b.maxX&&z>b.minZ&&z<b.maxZ);
}
function tickWalk(dt){
 if(!$('selection').hidden)return;
 const f=(movement.has('forward')?1:0)-(movement.has('back')?1:0),r=(movement.has('right')?1:0)-(movement.has('left')?1:0);
 if(!f&&!r)return;
 forward.set(-Math.sin(yaw),0,-Math.cos(yaw));side.set(Math.cos(yaw),0,-Math.sin(yaw));
 const len=Math.hypot(f,r)||1, speed=3.7*dt/len;
 const dx=(forward.x*f+side.x*r)*speed,dz=(forward.z*f+side.z*r)*speed;
 const p=camera.position;if(canMove(p.x+dx,p.z))p.x+=dx;if(canMove(p.x,p.z+dz))p.z+=dz;
 if(passage){if(p.z<-6.1)finishPassage(passage.genre);return;}
 if(f>0){for(const d of doorLocations){const near=d.side?Math.abs(p.x-d.x)<.85&&Math.abs(p.z-d.z)<1.45:Math.abs(p.x-d.x)<1.45&&p.z>d.z&&p.z-d.z<.9;if(near){beginPassage(d.exit?'':d.genre);break;}}}
}
const keyMoves={KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
document.addEventListener('keydown',e=>{if(!walking||e.target.matches('input,textarea,select'))return;if(keyMoves[e.code]){e.preventDefault();movement.add(keyMoves[e.code]);}if(e.code==='KeyE'&&!e.repeat){e.preventDefault();interact();}});
document.addEventListener('keyup',e=>{if(keyMoves[e.code])movement.delete(keyMoves[e.code]);});
window.addEventListener('blur',()=>movement.clear());document.addEventListener('visibilitychange',()=>movement.clear());
for(const btn of document.querySelectorAll('[data-move]')){const m=btn.dataset.move;btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);movement.add(m);});for(const type of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(type,()=>movement.delete(m));}
$('interact').onclick=interact;
$('walk').onclick=()=>{if(!groups.size)return;setWalking(!walking);if(current)renderRoom();else renderLobby();};
$('reset').onclick=()=>{if(walking){if(passage){camera.position.set(0,1.72,1.2);yaw=0;pitch=0;lookWalk();}else walkSpawn();}else reset();};
let lookDrag=null;
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
renderer.domElement.addEventListener('wheel',e=>{if(!walking)return;e.preventDefault();if(passage){const p=camera.position;const step=Math.sign(e.deltaY)*.65;const z=p.z+step;if(canMove(p.x,z))p.z=z;if(p.z<-6.1)finishPassage(passage.genre);return;}const p=camera.position;const step=-Math.sign(e.deltaY)*.85;const x=p.x-Math.sin(yaw)*step,z=p.z-Math.cos(yaw)*step;if(canMove(x,p.z))p.x=x;if(canMove(p.x,z))p.z=z;},{passive:false});
renderer.domElement.addEventListener('pointerdown',e=>{if(!walking)return;lookDrag={id:e.pointerId,x:e.clientX,y:e.clientY,pan:e.button===2||e.button===1||e.shiftKey};renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener('pointermove',e=>{if(!walking||!lookDrag||lookDrag.id!==e.pointerId)return;const dx=e.clientX-lookDrag.x,dy=e.clientY-lookDrag.y;lookDrag.x=e.clientX;lookDrag.y=e.clientY;if(lookDrag.pan){const p=camera.position;const scale=.015;const x=p.x-dx*Math.cos(yaw)*scale,z=p.z+dx*Math.sin(yaw)*scale;if(canMove(x,p.z))p.x=x;if(canMove(p.x,z))p.z=z;p.y=THREE.MathUtils.clamp(p.y+dy*scale,1.2,passage?3.1:6.4);}else{yaw-=dx*.004;pitch=THREE.MathUtils.clamp(pitch-dy*.004,-1.15,1.15);lookWalk();}});
for(const type of ['pointerup','pointercancel','lostpointercapture'])renderer.domElement.addEventListener(type,()=>{lookDrag=null;});
const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let start=null;
renderer.domElement.addEventListener('pointerdown',e=>{start=e.button===0?[e.clientX,e.clientY]:null;});
renderer.domElement.addEventListener('pointerup',e=>{if(e.button!==0||!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>7){start=null;return;}start=null;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(hitTargets)[0];selectHit(hit);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('selection').hidden=true;movement.clear();}});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);});

const mapSvg=$('local-map'),ns='http://www.w3.org/2000/svg';
let mapKey='',mapMarker=null,mapArrow=null;
const mapDir=new THREE.Vector3();
function mapElement(tag,attrs={},parent=mapSvg){const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));parent.append(el);return el;}
function mapText(text,x,y,attrs={}){const e=mapElement('text',{x,y,'font-size':8,fill:'#5a4128',...attrs});e.textContent=text;return e;}
function mapButton(label,x,y,w,h,fn){const g=mapElement('g',{role:'button',tabindex:0,'aria-label':label});mapElement('rect',{x,y,width:w,height:h,rx:2,fill:'#b99c6b',stroke:'#725438'},g);const t=mapElement('text',{x:x+w/2,y:y+h/2+3,'font-size':8,'text-anchor':'middle',fill:'#493523'},g);t.textContent=label;g.addEventListener('click',fn);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn();}});return g;}
function refreshMap(){
 if($('map-body').hidden||!groups.size)return;
 const key=JSON.stringify([current,entrancePage,page,walking,passage?.genre??null,!!passage]);
 if(key!==mapKey){
 mapKey=key;mapSvg.replaceChildren();
 $('map-location').textContent=passage?'Pasillo hacia '+(passage.genre||'el vestíbulo'):current||'Vestíbulo central';
 mapElement('rect',{x:4,y:4,width:212,height:137,fill:'#e6d5b1',stroke:'#8d6e44'});
 const mx=x=>110+x*7.1,mz=z=>48+z*4.4;
 if(passage){mapElement('rect',{x:88,y:12,width:44,height:113,fill:'#d0b585',stroke:'#896a42'});mapText('Salida',110,10,{'text-anchor':'middle'});}
 else{
 mapElement('rect',{x:mx(-12.5),y:mz(-8),width:177.5,height:101,fill:'#d7c199',stroke:'#8d6e44'});
 if(current){const n=Math.ceil((groups.get(current)||[]).slice(page*perPage,(page+1)*perPage).length/24);for(let i=0;i<n;i++){const x=(i-(n-1)/2)*5.7;mapElement('rect',{x:mx(x-2.7),y:mz(-5.8),width:38,height:7,fill:'#775236'});}mapButton('Vestíbulo',165,107,48,19,enterLobby);}
 else{
 mapElement('rect',{x:mx(-4),y:mz(2.82),width:56.8,height:9.4,fill:'#8a6744'});
 const categories=[...groups.keys()].sort(cmp).slice(entrancePage*entranceSize,(entrancePage+1)*entranceSize);
 categories.forEach((g,i)=>{const px=i<3?mx((i-1)*5.8)-18:(walking?(i===5?mx(10.1)-12:mx(-10.1)-12):mx((i%3-1)*5.8)-18);const py=i<3?14:(walking?(i===4?35:55):26);const el=mapButton(String(i+1),px,py,walking&&i>=3?24:36,11,()=>enterRoom(g));el.setAttribute('aria-label',g);const title=mapElement('title',{},el);title.textContent=g;});
 mapText('Mesa',110,mz(3.9)+3,{'text-anchor':'middle','font-size':7,fill:'#f5e5c6'});
 }
 }
 mapText('N',203,14,{'font-weight':'bold'});mapElement('path',{d:'M205 19 l-4 9 h8 z',fill:'#755638'});
 mapMarker=mapElement('g',{'pointer-events':'none'});mapArrow=mapElement('path',{d:'M0 -7 L4 4 L0 2 L-4 4 Z',fill:'#8c3e32',stroke:'#fff0d3','stroke-width':.7},mapMarker);
 const directory=$('map-links');directory.replaceChildren();const links=[['Vestíbulo central',enterLobby,!current&&!passage],...[...groups.keys()].sort(cmp).map(g=>[g,()=>enterRoom(g),g===current&&!passage])];for(const [label,action,active] of links){const btn=document.createElement('button');btn.textContent=label;btn.setAttribute('aria-current',String(active));btn.onclick=action;directory.append(btn);}
 }
 const p=camera.position;camera.getWorldDirection(mapDir);
 const x=passage?110+THREE.MathUtils.clamp(p.x,-1.9,1.9)*9:110+THREE.MathUtils.clamp(p.x,-12,12)*7.1;
 const y=passage?20+THREE.MathUtils.clamp(p.z+7,0,9)*11:48+THREE.MathUtils.clamp(p.z,-7,14.5)*4.4;
 const angle=Math.atan2(mapDir.x,-mapDir.z)*180/Math.PI;
 mapMarker?.setAttribute('transform','translate('+x+' '+y+') rotate('+angle+')');
}
$('map-toggle').onclick=()=>{const body=$('map-body');body.hidden=!body.hidden;$('map-toggle').setAttribute('aria-expanded',String(!body.hidden));$('map-chevron').textContent=body.hidden?'+':'−';if(!body.hidden)refreshMap();};
if(innerWidth<850)$('map-toggle').click();

const cameraDelta=new THREE.Vector3();renderer.setAnimationLoop(()=>{const dt=Math.min(walkClock.getDelta(),.05);if(walking){tickWalk(dt);refreshMap();renderer.render(scene,camera);return;}controls.update();const delta=cameraDelta;const target=controls.target;delta.set(THREE.MathUtils.clamp(target.x,-9,9)-target.x,THREE.MathUtils.clamp(target.y,1,7)-target.y,THREE.MathUtils.clamp(target.z,-4.3,4)-target.z);target.add(delta);camera.position.add(delta);camera.position.z=Math.max(camera.position.z,-3.5);refreshMap();renderer.render(scene,camera);});
async function init(){try{const res=await fetch('/api/catalogo',{signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error('HTTP '+res.status);const {libros}=await res.json();if(!Array.isArray(libros))throw Error('Catálogo inválido');for(const b of libros){const g=b.genero||'Sin clasificar';if(!groups.has(g))groups.set(g,[]);groups.get(g).push(b);}for(const books of groups.values())books.sort((a,b)=>cmp(a.autor,b.autor)||cmp(a.titulo,b.titulo)||a.id_libro-b.id_libro);const categories=[...groups.keys()].sort(cmp);if(!categories.length){$('message').textContent='La biblioteca está vacía.';return;}for(const g of categories){const btn=document.createElement('button'),label=document.createElement('strong'),number=document.createElement('span');btn.dataset.room=g;label.textContent=g;number.textContent=groups.get(g).length;btn.append(label,number);btn.onclick=()=>enterRoom(g);$('rooms').append(btn);}const params=new URLSearchParams(location.search);current=categories.includes(params.get('genero'))?params.get('genero'):'';const id=params.get('libro');if(id){for(const [g,books] of groups){const i=books.findIndex(b=>String(b.id_libro)===id);if(i>=0){current=g;page=Math.floor(i/perPage);break;}}}if(current)renderRoom();else renderLobby();if(id){const b=(groups.get(current)||[]).find(b=>String(b.id_libro)===id);if(b)showBook(b);}$('message').hidden=true;}catch(e){console.error(e);$('message').textContent='No se pudo cargar la biblioteca. Volvé al catálogo o recargá la página.';}}
init();
