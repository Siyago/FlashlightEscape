import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070809);
scene.fog = new THREE.FogExp2(0x070809, 0.038);

const camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, 0.08, 70);
camera.position.set(0, 1.65, 8.1);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;
$('game').prepend(renderer.domElement);

const mat = (color, roughness=0.9, extra={}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const wallMat = mat(0x34312c);
const plasterMat = mat(0x49443c);
const floorMat = mat(0x24211d);
const woodMat = mat(0x302319);
const darkWood = mat(0x17120e);
const metalMat = mat(0x49433a, .55, { metalness:.55 });
const world = new THREE.Group();
scene.add(world);

const addBox = (x,y,z,w,h,d,material, cast=true) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), material);
  mesh.position.set(x,y,z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  world.add(mesh);
  return mesh;
};

// Main abandoned house shell
addBox(0,-.18,0,24,.35,20,floorMat,false);
addBox(0,3.05,-10,24,6,.35,wallMat);
addBox(-12,3.05,0,.35,6,20,wallMat);
addBox(12,3.05,0,.35,6,20,wallMat);
addBox(-8,3.05,10,8,6,.35,wallMat);
addBox(8,3.05,10,8,6,.35,wallMat);
addBox(0,5.9,0,24,.25,20,mat(0x191918),false);

// Dividing walls with broad gaps to make rooms and passages
addBox(0,2.5,-2, .28,5,12,wallMat);
addBox(-7,2.5,0, .25,5,8,plasterMat);
addBox(7,2.5,0, .25,5,8,plasterMat);
addBox(-6,2.5,-5,12,5,.25,plasterMat);
addBox(6,2.5,-5,12,5,.25,plasterMat);
addBox(-6,2.5,5,12,5,.25,plasterMat);
addBox(6,2.5,5,12,5,.25,plasterMat);

// Door frames and battered doors
function doorway(x,z,rot=0, open=false) {
  const g = new THREE.Group();
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.5,2.8,.14), darkWood);
  door.position.y=1.4; door.castShadow=true; door.receiveShadow=true; g.add(door);
  const handle = new THREE.Mesh(new THREE.SphereGeometry(.055,10,8), metalMat);
  handle.position.set(.55,1.25,.1); g.add(handle);
  g.position.set(x,0,z); g.rotation.y=rot; world.add(g);
  return {g,door};
}
const doors = [
  doorway(-5.8, -5, Math.PI/2),
  doorway(5.8, -5, Math.PI/2),
  doorway(-5.8, 5, Math.PI/2),
  doorway(5.8, 5, Math.PI/2)
];

// Exterior exit door with a clear frame
const exitDoor = doorway(0,9.78,0);
exitDoor.g.scale.set(1.3,1.05,1);
addBox(-1.15,1.5,9.82,.22,3,.3,wallMat);
addBox(1.15,1.5,9.82,.22,3,.3,wallMat);
addBox(0,3.05,9.82,2.5,.22,.3,wallMat);

// House details: skirting, beams, broken boards and furniture silhouettes
for (const z of [-9.72,9.72]) addBox(0,.12,z,23.4,.22,.12,darkWood,false);
for (const x of [-11.72,11.72]) addBox(x,.12,0,.12,.22,19.4,darkWood,false);
for (let i=0;i<8;i++) {
  const x=-9.5+i*2.7;
  addBox(x,5.72,0,.09,.16,19, darkWood,false);
}
function cabinet(x,z,w=1.5,d=.7,h=1.8) {
  addBox(x,h/2,z,w,h,d,woodMat);
  addBox(x,h*.55,z-d/2-.025,w*.88,h*.45,.05,darkWood);
  for(let i=0;i<2;i++) addBox(x+(i-.5)*w*.42,h*.55,z-d/2-.07,.035,h*.36,.035,metalMat,false);
}
cabinet(-9,-7); cabinet(9,-7); cabinet(-9,7); cabinet(9,7);
addBox(-8,.45,-2.7,2,.9,1.1,darkWood);
addBox(8,.45,2.8,2,.9,1.1,darkWood);
addBox(-3,.35,-8,2.2,.7,1.2,woodMat);
addBox(3,.35,7,2.2,.7,1.2,woodMat);

// Dust motes
const dustGeo = new THREE.BufferGeometry();
const dust = new Float32Array(240*3);
for(let i=0;i<240;i++){dust[i*3]=(Math.random()-.5)*22;dust[i*3+1]=Math.random()*5;dust[i*3+2]=(Math.random()-.5)*18;}
dustGeo.setAttribute('position',new THREE.BufferAttribute(dust,3));
const dustCloud = new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xb3a58d,size:.018,transparent:true,opacity:.24}));
world.add(dustCloud);

// Almost-dark ambient light; flashlight does the real work
scene.add(new THREE.HemisphereLight(0x303947,0x090806,.17));
const moon = new THREE.DirectionalLight(0x5b6470,.12);
moon.position.set(-7,10,-4); scene.add(moon);

// First-person flashlight attached to the camera
const flashlight = new THREE.SpotLight(0xffe3b4, 95, 19, Math.PI/7.5, .55, 1.25);
flashlight.position.set(0,0,0);
flashlight.castShadow=true;
flashlight.shadow.mapSize.set(512,512);
camera.add(flashlight);
const beamTarget = new THREE.Object3D();
scene.add(beamTarget);
flashlight.target=beamTarget;
scene.add(camera);

// Hidden key: its location changes every round
const keyGroup = new THREE.Group();
const gold = new THREE.MeshStandardMaterial({color:0xd6a84d,metalness:.8,roughness:.25,emissive:0x5b3510,emissiveIntensity:.65});
const ring = new THREE.Mesh(new THREE.TorusGeometry(.19,.055,10,24),gold);
ring.rotation.y=Math.PI/2; keyGroup.add(ring);
const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.52,10),gold);
shaft.rotation.z=Math.PI/2; shaft.position.x=.31; keyGroup.add(shaft);
const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(.13,.16,.08),gold); tooth1.position.set(.48,-.14,0); keyGroup.add(tooth1);
const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(.1,.12,.08),gold); tooth2.position.set(.57,-.1,0); keyGroup.add(tooth2);
keyGroup.position.y=.65; keyGroup.visible=false; world.add(keyGroup);
const keyGlow = new THREE.PointLight(0xd99b42,0,3); keyGroup.add(keyGlow);
const keySpots=[[-9,-7],[9,-7],[-9,7],[9,7],[-3,-8],[3,7],[-8,1],[8,-1],[0,-8]];
let keyPosition=[0,0];
let hasKey=false;
let won=false;

const player = {yaw:0,pitch:0, speed:3.1};
const keys={};
let moveTouch={x:0,y:0};
let flashlightOn=true;
let lastTime=performance.now();
let audioCtx=null;
let audioStarted=false;

function placeKey(){
  keyPosition=keySpots[Math.floor(Math.random()*keySpots.length)];
  keyGroup.position.set(keyPosition[0],.75,keyPosition[1]);
  keyGroup.visible=false;
  hasKey=false;
  $('objective').textContent='اعثر على المفتاح ثم اهرب';
  $('status').textContent='استكشف المنزل';
  $('keyPrompt').classList.add('hidden');
  $('doorPrompt').classList.add('hidden');
}
placeKey();

function startAudio(){
  if(audioStarted)return;
  try{
    audioCtx=new (window.AudioContext||window.webkitAudioContext)();
    const master=audioCtx.createGain(); master.gain.value=.13; master.connect(audioCtx.destination);
    const osc=audioCtx.createOscillator(); const gain=audioCtx.createGain();
    osc.type='sine'; osc.frequency.value=47; gain.gain.value=.12; osc.connect(gain); gain.connect(master); osc.start();
    const lfo=audioCtx.createOscillator(); const lfoGain=audioCtx.createGain(); lfo.frequency.value=.12; lfoGain.gain.value=9; lfo.connect(lfoGain); lfoGain.connect(osc.frequency); lfo.start();
    // Soft, non-musical house ambience
    const buffer=audioCtx.createBuffer(1,audioCtx.sampleRate*2,audioCtx.sampleRate);
    const data=buffer.getChannelData(0); for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.12;
    const noise=audioCtx.createBufferSource(); noise.buffer=buffer; noise.loop=true;
    const filter=audioCtx.createBiquadFilter(); filter.type='lowpass'; filter.frequency.value=180;
    const ng=audioCtx.createGain(); ng.gain.value=.09; noise.connect(filter);filter.connect(ng);ng.connect(master);noise.start();
    audioStarted=true;
  }catch(e){}
}
function creak(){
  if(!audioCtx)return;
  const o=audioCtx.createOscillator(),g=audioCtx.createGain();
  o.type='triangle';o.frequency.setValueAtTime(170,audioCtx.currentTime);o.frequency.exponentialRampToValueAtTime(55,audioCtx.currentTime+.8);
  g.gain.setValueAtTime(.0001,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.09,audioCtx.currentTime+.08);g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+1.1);
  o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+1.2);
}

// Lightweight collision against house walls and large furniture
const obstacles=[
  [-12,0,.45,20], [12,0,.45,20], [0,-10,24,.45], [-8,10,8,.45], [8,10,8,.45],
  [0,-2,.4,12],[-7,0,.4,8],[7,0,.4,8],[-6,-5,12,.4],[6,-5,12,.4],[-6,5,12,.4],[6,5,12,.4],
  [-9,-7,1.8,.9],[9,-7,1.8,.9],[-9,7,1.8,.9],[9,7,1.8,.9],[-8,-2.7,2.2,1.3],[8,2.8,2.2,1.3],[-3,-8,2.4,1.4],[3,7,2.4,1.4]
];
function collides(x,z){
  for(const [cx,cz,w,d] of obstacles){
    if(x>cx-w/2-.22&&x<cx+w/2+.22&&z>cz-d/2-.22&&z<cz+d/2+.22)return true;
  }
  return false;
}
function move(dx,dz){
  const nx=camera.position.x+dx, nz=camera.position.z+dz;
  if(!collides(nx,camera.position.z))camera.position.x=nx;
  if(!collides(camera.position.x,nz))camera.position.z=nz;
  camera.position.x=THREE.MathUtils.clamp(camera.position.x,-11.3,11.3);
  camera.position.z=THREE.MathUtils.clamp(camera.position.z,-9.3,9.25);
}
function showMessage(text){
  $('message').textContent=text;$('message').classList.remove('hidden');
  clearTimeout(showMessage.timer);showMessage.timer=setTimeout(()=>$('message').classList.add('hidden'),2100);
}
function interact(){
  if(won)return;
  const p=camera.position;
  const keyDist=Math.hypot(p.x-keyPosition[0],p.z-keyPosition[1]);
  const doorDist=Math.hypot(p.x,p.z-9.45);
  if(!hasKey&&keyDist<1.8){
    hasKey=true;keyGroup.visible=false;keyGlow.intensity=0;
    $('objective').textContent='المفتاح معك — اهرب من الباب';
    $('status').textContent='ابحث عن المخرج';
    $('keyPrompt').classList.add('hidden');
    showMessage('حصلت على المفتاح. الباب عند المدخل!');
    creak();
  }else if(hasKey&&doorDist<2.7){
    won=true;$('winScreen').classList.remove('hidden');document.exitPointerLock?.();
    creak();
  }
}
function toggleFlash(){
  flashlightOn=!flashlightOn;flashlight.intensity=flashlightOn?95:0;
  showMessage(flashlightOn?'تم تشغيل الكشاف':'تم إطفاء الكشاف');
}

$('startButton').addEventListener('click',()=>{
  $('startScreen').classList.add('hidden');startAudio();
  if(matchMedia('(pointer:fine)').matches)renderer.domElement.requestPointerLock?.();
});
$('againButton').addEventListener('click',()=>{
  $('winScreen').classList.add('hidden');camera.position.set(0,1.65,8.1);player.yaw=0;player.pitch=0;camera.rotation.set(0,0,0);won=false;placeKey();startAudio();
});
window.addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.code==='KeyE')interact();
  if(e.code==='KeyF')toggleFlash();
});
window.addEventListener('keyup',e=>keys[e.code]=false);
document.addEventListener('mousemove',e=>{
  if(document.pointerLockElement===renderer.domElement){
    player.yaw-=e.movementX*.0022;player.pitch-=e.movementY*.0022;
    player.pitch=THREE.MathUtils.clamp(player.pitch,-1.25,1.25);
  }
});
renderer.domElement.addEventListener('click',()=>{
  if(!$('startScreen').classList.contains('hidden')||$('winScreen').classList.contains('hidden')===false)return;
  if(matchMedia('(pointer:fine)').matches&&document.pointerLockElement!==renderer.domElement)renderer.domElement.requestPointerLock?.();
});

// Mobile joystick
const joy=$('joystick'),stick=$('stick');let joyPointer=null;
joy.addEventListener('pointerdown',e=>{joyPointer=e.pointerId;joy.setPointerCapture(e.pointerId);updateJoy(e);});
joy.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)updateJoy(e);});
function updateJoy(e){
  const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  let x=e.clientX-cx,y=e.clientY-cy;const len=Math.hypot(x,y),max=36;
  if(len>max){x=x/len*max;y=y/len*max;}
  stick.style.transform='translate('+x+'px,'+y+'px)';
  moveTouch={x:x/max,y:y/max};
}
function releaseJoy(e){if(e.pointerId!==joyPointer)return;joyPointer=null;moveTouch={x:0,y:0};stick.style.transform='translate(0,0)';}
joy.addEventListener('pointerup',releaseJoy);joy.addEventListener('pointercancel',releaseJoy);
$('interactButton').addEventListener('pointerdown',e=>{e.preventDefault();interact();});
$('flashButton').addEventListener('pointerdown',e=>{e.preventDefault();toggleFlash();});
let lookPointer=null,lastLook={x:0,y:0};
renderer.domElement.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'&&e.clientX>innerWidth*.38){lookPointer=e.pointerId;lastLook={x:e.clientX,y:e.clientY};renderer.domElement.setPointerCapture(e.pointerId);}
});
renderer.domElement.addEventListener('pointermove',e=>{
  if(e.pointerId!==lookPointer)return;
  const dx=e.clientX-lastLook.x,dy=e.clientY-lastLook.y;lastLook={x:e.clientX,y:e.clientY};
  player.yaw-=dx*.004;player.pitch=THREE.MathUtils.clamp(player.pitch-dy*.004,-1.2,1.2);
});
function endLook(e){if(e.pointerId===lookPointer)lookPointer=null;}
renderer.domElement.addEventListener('pointerup',endLook);renderer.domElement.addEventListener('pointercancel',endLook);

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-lastTime)/1000,.04);lastTime=now;
  if(!won&&$('startScreen').classList.contains('hidden')){
    camera.rotation.order='YXZ';camera.rotation.y=player.yaw;camera.rotation.x=player.pitch;
    let forward=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-moveTouch.y;
    let side=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+moveTouch.x;
    const len=Math.hypot(forward,side);if(len>1){forward/=len;side/=len;}
    const speed=player.speed*dt;
    const dx=(-Math.sin(player.yaw)*forward+Math.cos(player.yaw)*side)*speed;
    const dz=(-Math.cos(player.yaw)*forward-Math.sin(player.yaw)*side)*speed;
    if(len>.04)move(dx,dz);
    const dir=new THREE.Vector3();camera.getWorldDirection(dir);
    beamTarget.position.copy(camera.position).add(dir.multiplyScalar(8));
    const keyDist=Math.hypot(camera.position.x-keyPosition[0],camera.position.z-keyPosition[1]);
    if(!hasKey){
      keyGroup.visible=keyDist<5.2;
      keyGroup.rotation.y+=dt*.8;
      keyGlow.intensity=keyDist<5.2?1.7:0;
      $('keyPrompt').classList.toggle('hidden',keyDist>=1.8);
    }
    const doorDist=Math.hypot(camera.position.x,camera.position.z-9.45);
    $('doorPrompt').classList.toggle('hidden',!(hasKey&&doorDist<2.7));
    // Occasional subtle light flutter
    const flicker=(Math.random()>.996)?0.35:1;
    flashlight.intensity=flashlightOn?95*flicker:0;
    dustCloud.rotation.y+=dt*.008;
  }
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);

window.addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
});
