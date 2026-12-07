import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const container = document.getElementById('scene-container');
const loading = document.getElementById('loading');
const card = document.getElementById('book-card');
const cardTitle = document.getElementById('card-title');
const cardAuthor = document.getElementById('card-author');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x241b16);
scene.fog = new THREE.Fog(0x241b16, 12, 23);

const camera = new THREE.PerspectiveCamera(37, innerWidth / innerHeight, 0.1, 100);
const cameraHome = new THREE.Vector3(0, 0.9, 13.2);
camera.position.copy(cameraHome);
camera.lookAt(0, 0.5, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
container.appendChild(renderer.domElement);

// ---------------------------------------------------------------------------
// Post-processing: SELECTIVE bloom. A naive full-scene UnrealBloomPass
// blooms *anything* bright enough — which included the cream spine/cover
// text, turning crisp letters into soft halos. Instead we bloom only
// objects placed on the BLOOM layer (the little light-bulb accent below),
// while every book, its text, and the shelf render at full sharpness.
// Technique: render the bloom layer alone (everything else swapped to
// black) into its own composer, then additively combine that glow texture
// with the normal, fully-sharp render in a final composite pass.
// ---------------------------------------------------------------------------
const BLOOM_LAYER = 1;
const bloomLayer = new THREE.Layers();
bloomLayer.set(BLOOM_LAYER);

const darkMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
const materialCache = {};

function darkenNonBloomed(obj) {
  if (obj.isMesh && bloomLayer.test(obj.layers) === false) {
    materialCache[obj.uuid] = obj.material;
    obj.material = darkMaterial;
  }
}
function restoreMaterial(obj) {
  if (materialCache[obj.uuid]) {
    obj.material = materialCache[obj.uuid];
    delete materialCache[obj.uuid];
  }
}

const renderPass = new RenderPass(scene, camera);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(innerWidth, innerHeight),
  0.85,   // strength — fine here since only the light accent reaches this pass
  0.6,    // radius
  0.15    // threshold — low on purpose, this pass only ever sees the bloom layer
);

const bloomComposer = new EffectComposer(renderer);
bloomComposer.renderToScreen = false;
bloomComposer.addPass(renderPass);
bloomComposer.addPass(bloomPass);

const mixShader = {
  uniforms: {
    baseTexture: { value: null },
    bloomTexture: { value: bloomComposer.renderTarget2.texture }
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D baseTexture;
    uniform sampler2D bloomTexture;
    varying vec2 vUv;
    void main() {
      vec4 base = texture2D(baseTexture, vUv);
      vec4 bloom = texture2D(bloomTexture, vUv);
      gl_FragColor = vec4(base.rgb + bloom.rgb, base.a);
    }
  `
};

const mixPass = new ShaderPass(new THREE.ShaderMaterial({
  uniforms: mixShader.uniforms,
  vertexShader: mixShader.vertexShader,
  fragmentShader: mixShader.fragmentShader
}), 'baseTexture');
mixPass.needsSwap = true;

const composer = new EffectComposer(renderer);
composer.addPass(renderPass);
composer.addPass(mixPass);
composer.addPass(new OutputPass());

// Lighting
scene.add(new THREE.HemisphereLight(0xffe8ca, 0x574737, 1.55));

const key = new THREE.DirectionalLight(0xffdfb1, 2.1);
key.position.set(-4, 5, 12);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -8;
key.shadow.camera.right = 8;
key.shadow.camera.top = 7;
key.shadow.camera.bottom = -7;
key.shadow.normalBias=.025;
key.shadow.bias=-.0002;
scene.add(key);
const fill=new THREE.DirectionalLight(0xc4d3e5,.65);fill.position.set(6,3,8);scene.add(fill);

const warm = new THREE.PointLight(0xffbc75, 9, 10, 2);
warm.position.set(0, 2.5, 4);
scene.add(warm);

// The only object that actually blooms: a small emissive "bulb" marking the
// warm light's position. Everything else in the scene — books, text, wood —
// is excluded from the bloom pass by layer, so it stays perfectly sharp.
const bulb = new THREE.Mesh(
  new THREE.SphereGeometry(0.09, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xffbf8a })
);
bulb.position.copy(warm.position);
bulb.layers.enable(BLOOM_LAYER);
// The room-style lighting has no floating exposed bulb.

// Cool rim light from behind/above — separates the books from the dark
// background and adds the contrast that turns "flat" into "dimensional".
const rim = new THREE.DirectionalLight(0x8fb4d8, .3);
rim.position.set(-2.2, 3.4, -6.5);
scene.add(rim);

// A second, dimmer rim on the opposite side for a touch of stereo depth.
const rim2 = new THREE.DirectionalLight(0x5f7fae, .15);
rim2.position.set(4.5, 1.2, -5);
scene.add(rim2);

// ---------------------------------------------------------------------------
// Wood: procedural grain texture instead of a flat color, so the shelf reads
// as real material rather than a painted box.
// ---------------------------------------------------------------------------
const material=(color,roughness=.85)=>new THREE.MeshStandardMaterial({color,roughness});
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function texture(w,h,draw,linear=false){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(!linear)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;}
function grain(seed,base,vertical=false){
 const rand=random(seed);
 return texture(512,512,(ctx,w,h)=>{
 ctx.fillStyle=base;ctx.fillRect(0,0,w,h);
 if(vertical){ctx.translate(w,0);ctx.rotate(-Math.PI/2);}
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
const woodDark=dark;
// Shelf
const shelf = new THREE.Group();
scene.add(shelf);

function box(w,h,d, mat, x,y,z, cast=true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
  m.position.set(x,y,z);
  m.castShadow = cast;
  m.receiveShadow = true;
  shelf.add(m);
  return m;
}

box(9.3, .32, 2.65, wood, 0, -2.55, 0);
box(9.3, .30, 2.65, wood, 0,  3.10, 0);
box(.34, 5.95, 2.65, woodVertical, -4.48, .27, 0);
box(.34, 5.95, 2.65, woodVertical,  4.48, .27, 0);
box(8.9, 5.5, .20, woodDark, 0, .28, -1.18, false);

// subtle inner floor lip
box(8.9, .10, 2.35, wood, 0, -2.33, .02);
box(9.45,.13,.16,trim,0,-2.46,1.38);

// ---------------------------------------------------------------------------
// Color: instead of cycling a short fixed-length palette (which repeats
// visibly past ~14 books), derive a color from a hash of title+author so a
// large library (hundreds of books) still reads as varied — while staying
// inside the same warm/muted hue families as the original palette.
// ---------------------------------------------------------------------------
const palette=[0x395b50,0x794639,0x485a72,0x796139,0x6b536d,0x416970,0x80644d];
function colorForBook(title,author,id){return new THREE.Color(palette[Math.abs(Number(id)||0)%palette.length]);}

function normalizeText(v, fallback='') {
  return (v ?? fallback).toString().trim();
}

// Adapts to common API shapes: array, object of shelves, {libros:[...]}, etc.
function extractBooks(data) {
  if (Array.isArray(data)) {
    if (data.length && typeof data[0] === 'object' && (
      'titulo' in data[0] || 'title' in data[0] || 'autor' in data[0] || 'author' in data[0]
    )) return data;
    for (const item of data) {
      const found = extractBooks(item);
      if (found.length) return found;
    }
    return [];
  }
  if (data && typeof data === 'object') {
    for (const key of ['libros','books']) {
      if (Array.isArray(data[key])) return data[key];
    }
    for (const value of Object.values(data)) {
      const found = extractBooks(value);
      if (found.length) return found;
    }
  }
  return [];
}

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      if (line) lines.push(line);
      line = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

function makeSpineTexture(title, author, bgHex, notes) {
  // High resolution texture to avoid blurry/stretched spine text.
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 2048;
  const ctx = c.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0,0,c.width,c.height);

  // paper/grain effect
  for (let i=0; i<10000; i++) {
    const a = Math.random() * .035;
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.fillRect(Math.random()*c.width, Math.random()*c.height, 1, 1);
  }

  // faint top/bottom foil rules — small detail that reads as "real hardcover"
  ctx.strokeStyle = 'rgba(241,223,191,.4)';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#d4b781';
  ctx.strokeRect(30,45,c.width-60,c.height-90);
  if(notes){ctx.fillStyle='#e0bc70';ctx.beginPath();ctx.arc(c.width/2,120,28,0,Math.PI*2);ctx.fill();}
  ctx.beginPath(); ctx.moveTo(30, 60); ctx.lineTo(c.width-30, 60); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(30, c.height-60); ctx.lineTo(c.width-30, c.height-60); ctx.stroke();

  ctx.save();
  ctx.translate(c.width/2, c.height/2);
  ctx.rotate(Math.PI/2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cleanTitle = title || 'Sin título';
  const fontSize = cleanTitle.length > 36 ? 94 : cleanTitle.length > 22 ? 108 : 126;
  ctx.font = `700 ${fontSize}px Georgia`;
  ctx.fillStyle = '#f1dfbf';
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = 4;
  ctx.fillText(cleanTitle, 0, -40, 1680);

  ctx.font = '500 64px Arial';
  ctx.fillStyle = 'rgba(244,230,205,.78)';
  ctx.shadowBlur = 0;
  ctx.fillText(author || '', 0, 86, 1660);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function makeCoverTexture(title, author, bgHex) {
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 1800;
  const ctx = c.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0,0,c.width,c.height);

  // linen-like micro texture
  ctx.globalAlpha = .07;
  ctx.strokeStyle = '#ffffff';
  for (let y=0; y<c.height; y+=9) {
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(c.width,y); ctx.stroke();
  }
  for (let x=0; x<c.width; x+=13) {
    ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,c.height); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // soft top-left sheen — subtle, sells "cloth/leather under light"
  const sheen = ctx.createRadialGradient(c.width*0.2, c.height*0.15, 0, c.width*0.2, c.height*0.15, c.width*0.9);
  sheen.addColorStop(0, 'rgba(255,255,255,.10)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0,0,c.width,c.height);

  ctx.strokeStyle = 'rgba(238,218,185,.85)';
  ctx.lineWidth = 4;
  ctx.strokeRect(72,72,c.width-144,c.height-144);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5e7ce';
  ctx.font = '700 88px Georgia';
  const lines = wrapLines(ctx, title || 'Sin título', 920, 6);
  let y = 470 - ((lines.length-1)*55);
  for (const line of lines) {
    ctx.fillText(line, c.width/2, y);
    y += 112;
  }

  ctx.font = '500 46px Arial';
  ctx.fillStyle = 'rgba(245,231,206,.78)';
  const authorLines = wrapLines(ctx, author || '', 860, 3);
  y = 1215;
  for (const line of authorLines) {
    ctx.fillText(line, c.width/2, y);
    y += 62;
  }

  ctx.fillStyle = 'rgba(245,231,206,.5)';
  ctx.fillRect(390, 1510, 420, 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function hexCss(color) {
  return '#' + color.getHexString();
}

const books = [];
let selected = null;
let hovered = null;

function createBook(data, index, x) {
  const title = normalizeText(data.titulo ?? data.title, 'Sin título');
  const author = normalizeText(data.autor ?? data.author, '');
  const color = colorForBook(title, author, data.id_libro ?? index);

  // Local axes:
  // X = thickness (what you see as spine width on the shelf)
  // Y = height
  // Z = depth of the book
  const w = 0.34 + ((index * 17) % 7) * 0.022;
  const h = 3.05 + ((index * 11) % 7) * 0.10;
  const d = 1.45 + ((index * 7) % 5) * 0.055;

  const group = new THREE.Group();
  group.position.set(x, -2.27 + h/2, 0.02);
  group.rotation.z = ((index % 5) - 2) * 0.009;
  group.userData = {
    isBook: true,
    title, author, idLibro: data.id_libro, genre: data.genero, notes: data.anotacion_url, cover: data.portada_url, status: data.estado,
    homePosition: group.position.clone(),
    homeRotation: group.rotation.clone(),
    targetPosition: group.position.clone(),
    targetRotation: group.rotation.clone(),
    targetScale: 1,
    selected: false,
    hovered: false
  };

  const pagesMat = paper;

  const pages = new THREE.Mesh(
    new RoundedBoxGeometry(w*.88, h*.94, d*.90, 4, .025),
    pagesMat
  );
  pages.castShadow = true;
  pages.receiveShadow = true;
  group.add(pages);

  const bg = hexCss(color);
  const coverTex = makeCoverTexture(title, author, bg);
  const spineTex = makeSpineTexture(title, author, bg, data.anotacion_url);

  const coverMat = new THREE.MeshStandardMaterial({
    map: coverTex,
    roughness: [.58,.76,.91][(data.id_libro??index)%3],
    metalness: 0
  });

  const plainCoverMat=cloth(color.getHex(),(data.id_libro??index)%3);

  const spineMat = new THREE.MeshStandardMaterial({
    map: spineTex,
    roughness: [.58,.76,.91][(data.id_libro??index)%3],
    metalness: 0
  });

  // REAL hardcover orientation:
  // front/back boards are on the X faces and extend across the full depth.
  const boardGeo = new RoundedBoxGeometry(.045, h*1.015, d*1.03, 4, .018);

  const front = new THREE.Mesh(boardGeo, coverMat);
  front.position.x = w/2 + .012;
  front.castShadow = true;
  group.add(front);

  const back = new THREE.Mesh(boardGeo, plainCoverMat);
  back.position.x = -w/2 - .012;
  back.castShadow = true;
  group.add(back);

  // Spine is the face visible while the book is on the shelf.
  const spine = new THREE.Mesh(
    new RoundedBoxGeometry(w*1.03, h*1.01, .055, 4, .018),
    spineMat
  );
  spine.position.z = d/2 + .012;
  spine.castShadow = true;
  group.add(spine);

  // Leave the ivory page block exposed at the top and bottom, as in the rooms.
  for(const part of [front,back,spine])part.receiveShadow=true;

  group.userData.width = w;
  shelf.add(group);
  books.push(group);
  return group;
}

// ---------------------------------------------------------------------------
// Contact shadow: a soft radial-gradient disc that fades in under the
// selected book once it's pulled forward, so it doesn't look like it's
// floating in space.
// ---------------------------------------------------------------------------
function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128,128,0,128,128,128);
  grad.addColorStop(0, 'rgba(0,0,0,.55)');
  grad.addColorStop(0.7, 'rgba(0,0,0,.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0,0,256,256);
  return new THREE.CanvasTexture(c);
}

const contactShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(2.2, 1.3),
  new THREE.MeshBasicMaterial({
    map: makeShadowTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false
  })
);
contactShadow.rotation.x = -Math.PI / 2;
contactShadow.position.set(0, -2.32, 3.15);
scene.add(contactShadow);

function setSelected(book) {
  if (selected && selected !== book) returnBook(selected);

  if (!book) {
    if (selected) returnBook(selected);
    selected = null;
    card.classList.remove('is-visible');
    return;
  }

  selected = book;
  book.userData.selected = true;
  book.userData.targetScale = 1;

  // Pull the book forward and rotate 90° so the front cover faces camera.
  // This keeps the selected book at a natural readable size.
  book.userData.targetPosition = new THREE.Vector3(0, 0.15, 3.15);
  book.userData.targetRotation = new THREE.Euler(0, -Math.PI / 2, 0);

  cardTitle.textContent = book.userData.title;
  cardAuthor.textContent = book.userData.author;
  document.getElementById('card-status').textContent=({leido:'Leído',leyendo:'Leyendo',pendiente:'Pendiente',sin_registrar:'Sin registrar'})[book.userData.status]||'Sin registrar';
  const cover=document.getElementById('card-cover');cover.hidden=!book.userData.cover;cover.onerror=()=>cover.hidden=true;if(book.userData.cover)cover.src=book.userData.cover;else cover.removeAttribute('src');
  document.getElementById('card-genre').textContent = book.userData.genre || '';
  document.getElementById('card-buy').href = 'https://www.buscalibre.com.ar/libros/search?q='+encodeURIComponent(book.userData.title)+'&afiliado=d121bda5246c64620456';
  document.getElementById('card-catalog').href = '/?libro='+encodeURIComponent(book.userData.idLibro);
  const note=document.getElementById('card-notes');note.hidden=!book.userData.notes;if(book.userData.notes)note.href=book.userData.notes;else note.removeAttribute('href');
  card.classList.add('is-visible');
}

function returnBook(book) {
  book.userData.selected = false;
  book.userData.targetPosition = book.userData.homePosition.clone();
  book.userData.targetRotation = book.userData.homeRotation.clone();
  book.userData.targetScale = 1;
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const pointerNDC = new THREE.Vector2();

function findBookParent(obj) {
  let p = obj;
  while (p && !p.userData?.isBook) p = p.parent;
  return p?.userData?.isBook ? p : null;
}

function setHovered(book) {
  if (hovered === book) return;
  if (hovered && !hovered.userData.selected) {
    hovered.userData.hovered = false;
    hovered.userData.targetPosition = hovered.userData.homePosition.clone();
    hovered.userData.targetScale = 1;
  }
  hovered = book;
  if (hovered && !hovered.userData.selected) {
    hovered.userData.hovered = true;
    const lifted = hovered.userData.homePosition.clone();
    lifted.y += 0.14;
    lifted.z += 0.12;
    hovered.userData.targetPosition = lifted;
    hovered.userData.targetScale = 1.035;
  }
}

renderer.domElement.addEventListener('pointerup', (e) => {
  pointer.x = (e.clientX / innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster.intersectObjects(books, true);
  const book = hits.length ? findBookParent(hits[0].object) : null;

  if (book) {
    setSelected(book === selected ? null : book);
  } else {
    setSelected(null);
  }
});

renderer.domElement.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / innerHeight) * 2 + 1;
  pointerNDC.copy(pointer);

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(books, true);
  const book = hits.length ? findBookParent(hits[0].object) : null;

  setHovered(book);
  renderer.domElement.style.cursor = book ? 'pointer' : 'default';
});

renderer.domElement.addEventListener('pointerleave', () => setHovered(null));

async function initBooks() {
  // Guard against a silent infinite hang: if the API never responds, this
  // aborts the fetch and shows a real error instead of leaving "Cargando…"
  // on screen forever with no feedback.
  const FETCH_TIMEOUT_MS = 20000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    loading.textContent = 'Cargando biblioteca…';

    const res = await fetch('/api/catalogo', { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    let dataBooks = extractBooks(data);

    if (!dataBooks.length) {
      throw new Error('La API respondió, pero no encontré una lista de libros.');
    }

    // NOTE: capped at 12 for this prototype shelf. When this moves to the
    // full site with ~540 books, this slice (and the single-row layout
    // below) needs to become multiple shelves — flag for that follow-up.
    const params = new URLSearchParams(location.search);
    const genre = params.get('genero') || '';
    const genres = [...new Set(dataBooks.map(b => b.genero))].sort((a,b)=>a.localeCompare(b,'es'));
    const select = document.getElementById('genre-filter');
    for (const g of genres) {
      const option = document.createElement('option');
      option.value = g; option.textContent = g; select.appendChild(option);
    }
    select.value = genres.includes(genre) ? genre : '';
    if (select.value) dataBooks = dataBooks.filter(b => b.genero === select.value);
    const input = document.getElementById('book-search');
    input.value = params.get('q') || '';
    const norm = v => String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const onlyNotes=document.getElementById('notes-only');onlyNotes.checked=params.get('notas')==='1';
    if(onlyNotes.checked)dataBooks=dataBooks.filter(b=>b.anotacion_url);
    if(input.value.trim()) dataBooks=dataBooks.filter(b=>norm(b.titulo+' '+(b.autor||'')).includes(norm(input.value.trim())));
    const layout=document.getElementById('shelf-layout');
    layout.value=['temas','autores','titulos'].includes(params.get('orden'))?params.get('orden'):'temas';
    const cmp=(a,b)=>String(a||'').localeCompare(String(b||''),'es');
    const authorTitle=(a,b)=>cmp(a.autor,b.autor)||cmp(a.titulo,b.titulo)||a.id_libro-b.id_libro;
    const shelves=[];
    const chunk=(items,label)=>{for(let i=0;i<items.length;i+=12)shelves.push({items:items.slice(i,i+12),label});};
    if(layout.value==='temas'){
        const groups=new Map();
        for(const book of dataBooks){const genre=book.genero||'Sin clasificar';if(!groups.has(genre))groups.set(genre,[]);groups.get(genre).push(book);}
        for(const [genre,items] of [...groups].sort(([a],[b])=>cmp(a,b)))chunk(items.sort(authorTitle),genre);
    }else{
        dataBooks.sort(layout.value==='autores'?authorTitle:(a,b)=>cmp(a.titulo,b.titulo)||authorTitle(a,b));
        chunk(dataBooks,layout.value==='autores'?'Orden alfabético por autor':'Orden alfabético por título');
    }
    if(!shelves.length)shelves.push({items:[],label:'Sin resultados'});
    const totalPages=shelves.length;
    const requested=params.get('libro');
    const requestedPage=shelves.findIndex(s=>s.items.some(b=>String(b.id_libro)===requested));
    const page=requestedPage>=0?requestedPage+1:Math.max(1,Math.min(totalPages,Number.parseInt(params.get('pagina'),10)||1));
    const navigate=(p,g)=>{const q=new URLSearchParams({pagina:String(p),orden:layout.value});if(g)q.set('genero',g);if(onlyNotes.checked)q.set('notas','1');if(input.value.trim())q.set('q',input.value.trim());location.search=q.toString();};
    layout.onchange=()=>navigate(1,select.value);
    select.onchange = () => navigate(1,select.value);
    onlyNotes.onchange=()=>navigate(1,select.value);
    const jump=document.getElementById('page-jump');for(let i=1;i<=totalPages;i++)jump.add(new Option(i+' · '+shelves[i-1].label,String(i)));jump.value=String(page);jump.onchange=()=>navigate(Number(jump.value),select.value);
    document.getElementById('random-shelf').onclick=()=>navigate(Math.floor(Math.random()*totalPages)+1,select.value);
    document.getElementById('search-form').onsubmit=e=>{e.preventDefault();navigate(1,select.value);};
    document.getElementById('card-close').onclick=()=>setSelected(null);
    document.addEventListener('keydown',e=>{if(e.key==='Escape')setSelected(null);if(e.target.matches('input,select,button,textarea'))return;if(e.key==='ArrowLeft'&&page>1)navigate(page-1,select.value);if(e.key==='ArrowRight'&&page<totalPages)navigate(page+1,select.value);});
    document.getElementById('prev-page').disabled = page === 1;
    document.getElementById('next-page').disabled = page === totalPages;
    document.getElementById('prev-page').onclick = () => navigate(page-1,select.value);
    document.getElementById('next-page').onclick = () => navigate(page+1,select.value);
    document.getElementById('page-info').textContent = 'Estante ' + page + ' de ' + totalPages + ' · ' + dataBooks.length + ' libros';
    document.getElementById('shelf-topic').textContent=shelves[page-1].label;
    dataBooks=shelves[page-1].items;

    loading.textContent = `Armando ${dataBooks.length} libros…`;

    // Build the row centered based on actual widths.
    const widths = dataBooks.map((_,i) => 0.34 + ((i * 17) % 7) * 0.022);
    const gap = .08;
    const total = widths.reduce((a,b)=>a+b,0) + gap*(widths.length-1);
    let x = -total/2;

    dataBooks.forEach((b,i) => {
      x += widths[i]/2;
      createBook(b, i, x);
      x += widths[i]/2 + gap;
    });

    if(requestedPage>=0){const target=books.find(b=>String(b.userData.idLibro)===requested);if(target)setSelected(target);}
    if(dataBooks.length) loading.style.display = 'none'; else loading.textContent='No hay libros con esos criterios';
  } catch (err) {
    clearTimeout(timeoutId);
    console.error(err);
    if (err.name === 'AbortError') {
      loading.textContent = `La API no respondió en ${FETCH_TIMEOUT_MS / 1000}s. Reintentando…`;
      // Give the backend a moment, then try once more automatically.
      setTimeout(initBooks, 2000);
      return;
    }
    loading.textContent = 'No pude cargar los libros';
  }
}

const clock = new THREE.Clock();
let zoomDistance=13.2;
renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();zoomDistance=THREE.MathUtils.clamp(zoomDistance+Math.sign(e.deltaY)*.65,8.7,19);},{passive:false});
document.getElementById('reset-view').onclick=()=>{zoomDistance=13.2;pointerNDC.set(0,0);};

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .033);
  const speed = 1 - Math.pow(.001, dt);

  for (const book of books) {
    book.position.lerp(book.userData.targetPosition, speed);
    book.rotation.x += (book.userData.targetRotation.x - book.rotation.x) * speed;
    book.rotation.y += (book.userData.targetRotation.y - book.rotation.y) * speed;
    book.rotation.z += (book.userData.targetRotation.z - book.rotation.z) * speed;
    const s = book.scale.x + (book.userData.targetScale - book.scale.x) * speed;
    book.scale.setScalar(s);
  }

  // Fade the contact shadow in under the selected book, out otherwise.
  const targetShadowOpacity = selected ? 0.85 : 0;
  contactShadow.material.opacity += (targetShadowOpacity - contactShadow.material.opacity) * speed;

  // Gentle camera parallax toward the pointer — keeps the scene feeling
  // dimensional instead of a static photo.
  const targetX = cameraHome.x + pointerNDC.x * 0.35;
  const targetY = cameraHome.y + pointerNDC.y * 0.18;
  camera.position.x += (targetX - camera.position.x) * speed * 0.6;
  camera.position.y += (targetY - camera.position.y) * speed * 0.6;
  camera.lookAt(0, 0.15, 0);

  renderer.render(scene,camera);
}

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  composer.setSize(innerWidth, innerHeight);
  bloomComposer.setSize(innerWidth, innerHeight);
  bloomPass.setSize(innerWidth, innerHeight);
});

initBooks();
animate();
