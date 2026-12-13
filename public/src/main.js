import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
let gameStarted=false, netMode='solo', roomSocket=null, roomCode='', localPlayerId='', roomMaxPlayers=0, selectedPlayerCount=2, lastNetworkSend=0, lastNetworkState=null;
const remotePlayers=new Map();
let workerBase='';
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070809);
scene.fog = new THREE.FogExp2(0x070809, 0.038);

const camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, 0.08, 70);
camera.position.set(0, 1.65, 22.5);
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

// Two-storey abandoned mansion with connected rooms and a central stairwell.
const obstacles=[];
const wallThickness=.38;
function wallBox(x,z,w,d,material=wallMat){
  addBox(x,3,z,w,6,d,material);
  obstacles.push([x,z,w,d]);
}
addBox(0,-.18,0,60,.35,52,floorMat,false);
// Upper-storey floor split around the stairwell opening.
const upperFloorMat=mat(0x302a23);
addBox(-3,5.85,0,46,.28,52,upperFloorMat,false);
addBox(28,5.85,0,4,.28,52,upperFloorMat,false);
addBox(24,5.85,-13,8,.28,26,upperFloorMat,false);
addBox(24,5.85,21,8,.28,10,upperFloorMat,false);
addBox(0,5.9,0,60,.25,52,mat(0x151515),false);
// Perimeter
wallBox(-15.7,-26,28.6,.45); wallBox(15.7,-26,28.6,.45); wallBox(0,26,60,.45);
wallBox(-30,0,.45,52); wallBox(30,0,.45,52);
// Grid partitions. Every wall has a deliberately offset opening.
function verticalPartition(x,gapZ){
  const lo=-25,hi=25,g=1.8;
  wallBox(x,(lo+gapZ-g/2)/2,.38,gapZ-g/2-lo,plasterMat);
  wallBox(x,(gapZ+g/2+hi)/2,.38,hi-(gapZ+g/2),plasterMat);
  // Broken lintel above the opening gives the feeling of an old doorway.
  addBox(x,2.82,gapZ,.42,.28,2.2,darkWood);
}
function horizontalPartition(z,gapX){
  const lo=-29,hi=29,g=2.0;
  wallBox((lo+gapX-g/2)/2,z,gapX-g/2-lo,.38,plasterMat);
  wallBox((gapX+g/2+hi)/2,z,hi-(gapX+g/2),.38,plasterMat);
  addBox(gapX,2.82,z,2.3,.28,.42,darkWood);
}
verticalPartition(-18,-16); verticalPartition(-6,9);
verticalPartition(6,-10); verticalPartition(18,17);
horizontalPartition(-12,-22); horizontalPartition(0,12); horizontalPartition(12,-7);
// Upper-storey rooms and open stairwell.
function upperVertical(x,gap){const a=-25,b=1,g=2.6;addBox(x,8.8,(a+gap-g/2)/2,.38,5.8,gap-g/2-a,plasterMat);addBox(x,8.8,(gap+g/2+b)/2,.38,5.8,b-gap-g/2,plasterMat);}
function upperHorizontal(z,gap){const a=-29,b=29,g=2.8;addBox((a+gap-g/2)/2,8.8,z,gap-g/2-a,5.8,.38,plasterMat);addBox((gap+g/2+b)/2,8.8,z,b-gap-g/2,5.8,.38,plasterMat);}
upperVertical(-12,-12);upperVertical(7,-5);upperHorizontal(-1,10);upperHorizontal(12,-8);
const stairMat=mat(0x493324);
for(let i=0;i<16;i++){const z=16.2-i*.92,y=.2+i*.375;addBox(24,y,z,5.8,.24,.98,stairMat);}
addBox(24,6.1,.3,6,.22,2.8,woodMat,false);
addBox(21.05,3.2,8,.16,6.2,.16,metalMat);addBox(26.95,3.2,8,.16,6.2,.16,metalMat);
// Far exit at the north end, deliberately far from the southern spawn.
function doorway(x,z,rot=0){
  const g=new THREE.Group();
  const door=new THREE.Mesh(new THREE.BoxGeometry(1.5,2.8,.14),darkWood);
  door.position.y=1.4;door.castShadow=true;door.receiveShadow=true;g.add(door);
  const handle=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),metalMat);
  handle.position.set(.55,1.25,.1);g.add(handle);
  g.position.set(x,0,z);g.rotation.y=rot;world.add(g);
  return {g,door};
}
const exitDoor=doorway(0,-25.72,0);
exitDoor.g.scale.set(1.35,1.05,1);
addBox(-1.25,1.5,-25.72,.22,3,.3,wallMat);
addBox(1.25,1.5,-25.72,.22,3,.3,wallMat);
addBox(0,3.05,-25.72,2.7,.22,.3,wallMat);
// Furniture and debris: recognizable silhouettes, positioned away from door openings.
function cabinet(x,z,w=1.7,d=.8,h=1.9){
  addBox(x,h/2,z,w,h,d,woodMat);
  addBox(x,h*.55,z-d/2-.025,w*.88,h*.45,.05,darkWood);
  for(let i=0;i<2;i++)addBox(x+(i-.5)*w*.42,h*.55,z-d/2-.07,.035,h*.36,.035,metalMat,false);
  obstacles.push([x,z,w+.2,d+.2]);
}
cabinet(-25,-20);cabinet(-12,-20);cabinet(12,-20);cabinet(25,-20);
cabinet(-25,-5);cabinet(25,5);cabinet(-12,20);cabinet(13,20);
addBox(-23,.45,7,2.2,.9,1.3,darkWood);obstacles.push([-23,7,2.3,1.4]);
addBox(23,.45,-5,2.2,.9,1.3,darkWood);obstacles.push([23,-5,2.3,1.4]);
addBox(-10,.38,-5,2.6,.76,1.4,woodMat);obstacles.push([-10,-5,2.7,1.5]);
addBox(10,.38,7,2.6,.76,1.4,woodMat);obstacles.push([10,7,2.7,1.5]);
addBox(0,.3,18,3,.6,1.4,darkWood);obstacles.push([0,18,3.1,1.5]);
// Distinct upper-floor furniture, wall art and abandoned objects.
function bed(x,z){addBox(x,6.42,z,3.2,.5,4.2,darkWood);addBox(x,6.72,z-1.25,3,.22,1.3,mat(0x5b5147));addBox(x,6.78,z+.25,2.9,.16,2.1,mat(0x343b3c));}
function table(x,z){addBox(x,6.95,z,2.4,.16,1.5,woodMat);for(const dx of [-1,1])for(const dz of [-.6,.6])addBox(x+dx,6.46,z+dz,.13,.95,.13,darkWood);}
function bookcase(x,z){addBox(x,7.2,z,2.2,2.4,.65,woodMat);for(let y=6.25;y<8.25;y+=.48)addBox(x,y,z-.36,1.95,.07,.55,mat(0x594638));}
function painting(x,y,z,rot=0,color=0x332b28){const frame=addBox(x,y,z,.08,1.35,1.05,darkWood);frame.rotation.y=rot;const art=addBox(x,y,z-.055,.045,1.12,.82,mat(color));art.rotation.y=rot;}
bed(-22,-19);bed(12,-19);table(-1,-19);bookcase(-23,-3);bookcase(13,-3);table(12,14);
painting(-11,9,-4,0,0x51453b);painting(8,9,-4,0,0x292e32);painting(20,9,10,Math.PI/2,0x3c3028);painting(-20,9,10,Math.PI/2,0x4b4034);
addBox(2,.35,14,1.1,.7,.9,mat(0x3b2b20));addBox(-15,.35,15,1.4,.7,1.1,woodMat);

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
keyGroup.position.y=.42; keyGroup.visible=false; world.add(keyGroup);
const keyGlow = new THREE.PointLight(0xd99b42,0,3); keyGroup.add(keyGlow);
const keySpots=[[-22,-20,0],[12,-16,0],[-22,-5,0],[22,5,0],[-16,20,0],[17,17,0],[-23,10,0],[23,-9,0],[-10,-5,0],[10,7,0],[0,15,0],[-24,16,0],[24,16,0],[-24,-15,0],[24,-15,0],[-22,-19,6],[12,-19,6],[-23,-3,6],[13,-3,6],[12,14,6]];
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
let stepTimer=0, eerieTimer=0;
function footstep(){if(!audioCtx)return;const now=audioCtx.currentTime;const o=audioCtx.createOscillator(),g=audioCtx.createGain(),f=audioCtx.createBiquadFilter();o.type='triangle';o.frequency.setValueAtTime(78+Math.random()*25,now);f.type='lowpass';f.frequency.value=190;g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(.1,now+.018);g.gain.exponentialRampToValueAtTime(.0001,now+.16);o.connect(f);f.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+.17);}
function soundTone(freq,duration,type='sine',volume=.025){if(!audioCtx)return;const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.setValueAtTime(freq,audioCtx.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(25,freq*.62),audioCtx.currentTime+duration);g.gain.setValueAtTime(.0001,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(volume,audioCtx.currentTime+.01);g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration+.02);}

function placeKey(forcedIndex=null){
  const index=Number.isInteger(forcedIndex)&&forcedIndex>=0&&forcedIndex<keySpots.length?forcedIndex:Math.floor(Math.random()*keySpots.length);
  keyPosition=keySpots[index];
  keyGroup.position.set(keyPosition[0],(keyPosition[2]||0)+.48,keyPosition[1]);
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
// Collision obstacles are populated by the mansion geometry above.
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
  camera.position.x=THREE.MathUtils.clamp(camera.position.x,-29.1,29.1);
  camera.position.z=THREE.MathUtils.clamp(camera.position.z,-25.0,25.0);
}
function showMessage(text){
  $('message').textContent=text;$('message').classList.remove('hidden');
  clearTimeout(showMessage.timer);showMessage.timer=setTimeout(()=>$('message').classList.add('hidden'),2100);
}
function interact(){
  if(won)return;
  const p=camera.position;
  const keyDist=Math.hypot(p.x-keyPosition[0],p.z-keyPosition[1],p.y-((keyPosition[2]||0)+1.65));
  const doorDist=Math.hypot(p.x,p.z+25.2);
  if(!hasKey&&keyDist<1.25){
    if(netMode==='online'&&roomSocket?.readyState===WebSocket.OPEN){
      roomSocket.send(JSON.stringify({type:'pickup'}));
      showMessage('تحاول التقاط المفتاح...');
    }else{
      hasKey=true;keyGroup.visible=false;keyGlow.intensity=0;
      $('objective').textContent='المفتاح معك — اهرب من الباب';
      $('status').textContent='ابحث عن المخرج';
      $('keyPrompt').classList.add('hidden');
      showMessage('حصلت على المفتاح. ابحث عن المخرج في الجهة الأخرى من المنزل!');
    }
    creak();
  }else if(hasKey&&doorDist<1.9){
    won=true;$('winScreen').classList.remove('hidden');document.exitPointerLock?.();
    if(roomSocket?.readyState===WebSocket.OPEN)roomSocket.send(JSON.stringify({type:'escaped'}));
    creak();
  }
}
function toggleFlash(){
  flashlightOn=!flashlightOn;flashlight.intensity=flashlightOn?95:0;
  soundTone(flashlightOn?880:420,.09,'square',.018);
  showMessage(flashlightOn?'تم تشغيل الكشاف':'تم إطفاء الكشاف');
}

function playerName(){return ($('playerName').value||'لاعب').trim().slice(0,18)||'لاعب';}
function showLobbyError(message){$('lobbyError').textContent=message;$('lobbyError').classList.remove('hidden');}
function clearLobbyError(){$('lobbyError').classList.add('hidden');$('lobbyError').textContent='';}
function enterSolo(){
  netMode='solo';gameStarted=true;hasKey=false;won=false;
  $('startScreen').classList.add('hidden');$('onlineScreen').classList.add('hidden');
  camera.position.set(-7,1.65,22.5);player.yaw=0;player.pitch=0;placeKey();startAudio();
  if(matchMedia('(pointer:fine)').matches)renderer.domElement.requestPointerLock?.();
}
$('soloButton').addEventListener('click',enterSolo);
$('onlineButton').addEventListener('click',()=>{$('startScreen').classList.add('hidden');$('onlineScreen').classList.remove('hidden');});
$('backButton').addEventListener('click',()=>{$('onlineScreen').classList.add('hidden');$('startScreen').classList.remove('hidden');clearLobbyError();});
document.querySelectorAll('.countButton').forEach(button=>button.addEventListener('click',()=>{
  selectedPlayerCount=Number(button.dataset.count);
  document.querySelectorAll('.countButton').forEach(b=>b.classList.toggle('active',b===button));
}));
function serverBase(){
  return window.location.origin;
}
async function createOnlineRoom(){
  clearLobbyError();workerBase=serverBase();
  if(!workerBase){showLobbyError('أدخل رابط Worker بعد نشر خادم اللعب على Cloudflare.');return;}
  $('createRoomButton').disabled=true;
  try{
    const response=await fetch(workerBase+'/api/room/create',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({maxPlayers:selectedPlayerCount})});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||'تعذر إنشاء الغرفة');
    connectToRoom(data.code);
  }catch(error){showLobbyError(error.message||'تعذر الاتصال بالخادم. تأكد من الرابط.');}
  finally{$('createRoomButton').disabled=false;}
}
function joinOnlineRoom(){
  clearLobbyError();workerBase=serverBase();
  if(!workerBase){showLobbyError('أدخل رابط Worker بعد نشر خادم اللعب على Cloudflare.');return;}
  const code=$('roomCodeInput').value.trim().toUpperCase();
  if(!/^[A-Z0-9]{6}$/.test(code)){showLobbyError('رمز الغرفة يتكون من 6 أحرف أو أرقام.');return;}
  connectToRoom(code);
}
$('createRoomButton').addEventListener('click',createOnlineRoom);
$('joinRoomButton').addEventListener('click',joinOnlineRoom);
$('roomCodeInput').addEventListener('input',e=>e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6));
function connectToRoom(code){
  roomCode=code;netMode='online';roomMaxPlayers=selectedPlayerCount;lastNetworkState=null;
  const wsBase=workerBase.replace(/^http/,'ws');
  const ws=new WebSocket(wsBase+'/api/room/'+code+'/ws?name='+encodeURIComponent(playerName()));
  roomSocket=ws;
  ws.addEventListener('open',()=>{ $('onlineScreen').classList.add('hidden');$('waitingScreen').classList.remove('hidden');$('roomCodeDisplay').textContent=code;$('waitingCount').textContent='جارٍ الاتصال...'; });
  ws.addEventListener('message',event=>{
    let data;try{data=JSON.parse(event.data);}catch{return;}
    if(data.type==='welcome'){
      localPlayerId=data.id;roomMaxPlayers=data.maxPlayers;placeKey(data.keyIndex);
      if(data.hasKey){hasKey=true;keyGroup.visible=false;$('objective').textContent='المفتاح مع أحد اللاعبين — اهربوا!';}
      $('roomCodeDisplay').textContent=roomCode;
    }else if(data.type==='room'){
      roomMaxPlayers=data.maxPlayers;
      $('waitingCount').textContent=data.players.length+' / '+data.maxPlayers+' لاعبين';
      $('waitingPlayers').innerHTML=data.players.map(p=>'<div class="waitingPlayer">'+escapeHtml(p.name)+(p.id===localPlayerId?' (أنت)':'')+'</div>').join('');
      updateRemotePlayers(data.players);
      const own=data.players.find(p=>p.id===localPlayerId);
      if(own){const index=data.players.findIndex(p=>p.id===localPlayerId);const spawns=[[-7.7,22.5],[-6.3,22.5],[-7.7,20.5],[-6.3,20.5]];if(!gameStarted&&index>=0){camera.position.set(spawns[index][0],1.65,spawns[index][1]);}}
    }else if(data.type==='move'){
      updateRemotePlayer(data.player);
    }else if(data.type==='left'){
      removeRemotePlayer(data.playerId);
    }else if(data.type==='pickup'){
      hasKey=true;keyGroup.visible=false;$('objective').textContent='المفتاح مع أحد اللاعبين — اهربوا!';
      $('status').textContent='توجهوا إلى المخرج';$('keyPrompt').classList.add('hidden');showMessage('تم العثور على المفتاح! اهربوا إلى الباب.');
    }else if(data.type==='escaped'){
      won=true;gameStarted=false;$('winScreen').classList.remove('hidden');document.exitPointerLock?.();
      showMessage('أحد اللاعبين هرب من المنزل!');
    }else if(data.type==='start'){
      gameStarted=true;$('waitingScreen').classList.add('hidden');startAudio();
      $('objective').textContent='اعثروا على المفتاح ثم اهربوا';
      if(matchMedia('(pointer:fine)').matches)renderer.domElement.requestPointerLock?.();
    }
  });
  ws.addEventListener('error',()=>showLobbyError('تعذر الاتصال بالغرفة. تأكد من رابط الخادم ورمز الغرفة.'));
  ws.addEventListener('close',()=>{if(netMode==='online'&&!won){gameStarted=false;if(!localPlayerId){$('waitingScreen').classList.add('hidden');$('onlineScreen').classList.remove('hidden');showLobbyError('لم نتمكن من دخول الغرفة. تحقق من الرمز أو أن الغرفة لم تكتمل.');}else showMessage('انقطع الاتصال بالغرفة');}});
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
function updateRemotePlayers(players){const ids=new Set(players.map(p=>p.id));for(const p of players)if(p.id!==localPlayerId)updateRemotePlayer(p);for(const id of remotePlayers.keys())if(!ids.has(id))removeRemotePlayer(id);}
function updateRemotePlayer(p){
  if(!p?.id||p.id===localPlayerId)return;
  let group=remotePlayers.get(p.id);
  if(!group){
    group=new THREE.Group();
    const color=new THREE.Color().setHSL((Array.from(p.id).reduce((a,ch)=>a+ch.charCodeAt(0),0)%360)/360,.42,.48);
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(.25,.72,4,8),new THREE.MeshStandardMaterial({color,roughness:.85}));
    body.position.y=.78;body.castShadow=true;group.add(body);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.2,12,10),new THREE.MeshStandardMaterial({color:0x9b8974,roughness:.9}));
    head.position.y=1.48;head.castShadow=true;group.add(head);
    world.add(group);remotePlayers.set(p.id,group);
  }
  group.position.set(Number(p.x)||0,Math.max(0,(Number(p.y)||1.65)-1.65),Number(p.z)||0);group.rotation.y=Number(p.yaw)||0;
}
function removeRemotePlayer(id){const group=remotePlayers.get(id);if(group){world.remove(group);remotePlayers.delete(id);}}
$('copyCodeButton').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(roomCode);$('copyCodeButton').textContent='تم النسخ';}catch{$('copyCodeButton').textContent='الرمز: '+roomCode;}});
$('cancelRoomButton').addEventListener('click',()=>{roomSocket?.close();roomSocket=null;gameStarted=false;netMode='solo';$('waitingScreen').classList.add('hidden');$('startScreen').classList.remove('hidden');for(const id of remotePlayers.keys())removeRemotePlayer(id);});
$('againButton').addEventListener('click',()=>{
  roomSocket?.close();roomSocket=null;gameStarted=false;netMode='solo';localPlayerId='';won=false;hasKey=false;
  for(const id of remotePlayers.keys())removeRemotePlayer(id);
  $('winScreen').classList.add('hidden');$('startScreen').classList.remove('hidden');
  camera.position.set(-7,1.65,22.5);player.yaw=0;player.pitch=0;camera.rotation.set(0,0,0);placeKey();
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
  player.yaw-=dx*.0032;player.pitch=THREE.MathUtils.clamp(player.pitch-dy*.0032,-1.2,1.2);
});
function endLook(e){if(e.pointerId===lookPointer)lookPointer=null;}
renderer.domElement.addEventListener('pointerup',endLook);renderer.domElement.addEventListener('pointercancel',endLook);

function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.min((now-lastTime)/1000,.04);lastTime=now;
  if(gameStarted&&!won){
    camera.rotation.order='YXZ';camera.rotation.y=player.yaw;camera.rotation.x=player.pitch;
    let forward=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-moveTouch.y;
    let side=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+moveTouch.x;
    const len=Math.hypot(forward,side);if(len>1){forward/=len;side/=len;}
    const speed=player.speed*dt;
    const dx=(-Math.sin(player.yaw)*forward+Math.cos(player.yaw)*side)*speed;
    const dz=(-Math.cos(player.yaw)*forward-Math.sin(player.yaw)*side)*speed;
    if(len>.04)move(dx,dz);
    if(netMode==='online'&&roomSocket?.readyState===WebSocket.OPEN&&now-lastNetworkSend>200){
      const state={x:camera.position.x,y:camera.position.y,z:camera.position.z,yaw:player.yaw,pitch:player.pitch};
      const previous=lastNetworkState;
      const changed=!previous||Math.abs(state.x-previous.x)>.06||Math.abs(state.z-previous.z)>.06||Math.abs(state.yaw-previous.yaw)>.035||Math.abs(state.pitch-previous.pitch)>.035;
      if(changed){roomSocket.send(JSON.stringify({type:'move',...state}));lastNetworkState=state;lastNetworkSend=now;}
    }
    const dir=new THREE.Vector3();camera.getWorldDirection(dir);
    beamTarget.position.copy(camera.position).add(dir.multiplyScalar(8));
    const keyDist=Math.hypot(camera.position.x-keyPosition[0],camera.position.z-keyPosition[1],camera.position.y-((keyPosition[2]||0)+1.65));
    if(!hasKey){
      keyGroup.visible=keyDist<2.8;
      keyGroup.rotation.y+=dt*.8;
      keyGlow.intensity=0;
      $('keyPrompt').classList.toggle('hidden',keyDist>=1.25);
    }
    const doorDist=Math.hypot(camera.position.x,camera.position.z+25.2);
    $('doorPrompt').classList.toggle('hidden',!(hasKey&&doorDist<1.9));
    // Occasional subtle light flutter
    const flicker=(Math.random()>.996)?0.35:1;
    flashlight.intensity=flashlightOn?95*flicker:0;
    // Stair traversal raises the camera smoothly between storeys.
    if(camera.position.x>20.8&&camera.position.x<27.2&&camera.position.z<17&&camera.position.z>0){const t=THREE.MathUtils.clamp((16.2-camera.position.z)/15,0,1);camera.position.y=1.65+t*6;}
    else if(camera.position.y>1.7&&camera.position.z<1.2)camera.position.y=7.65;
    else if(camera.position.y>1.7&&camera.position.z>17)camera.position.y=1.65;
    if(len>.04){stepTimer+=dt;if(stepTimer>.46){footstep();stepTimer=0;}}else stepTimer=0;
    eerieTimer+=dt;if(eerieTimer>18+Math.random()*17){creak();eerieTimer=0;}
    dustCloud.rotation.y+=dt*.008;
  }
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);

window.addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
});
