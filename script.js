// Three.js 3D shooter (ES modules) — ملف واحد
import * as THREE from 'https://unpkg.com/three@0.152.2/build/three.module.js';

// إعداد المشهد والكاميرا
const canvas = document.getElementById('gameCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(window.devicePixelRatio || 1);
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth/window.innerHeight, 0.1, 2000);
camera.position.set(0, 6, 12);

// ضوء
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.9); scene.add(hemi);
const dir = new THREE.DirectionalLight(0xffffff, 0.6); dir.position.set(-5,10,5); scene.add(dir);

// أرضية
const groundGeo = new THREE.PlaneGeometry(200,200);
const groundMat = new THREE.MeshStandardMaterial({color:0x4caf50});
const ground = new THREE.Mesh(groundGeo, groundMat); ground.rotation.x = -Math.PI/2; scene.add(ground);
ground.receiveShadow = true;

// اللاعب (موقع + كاميرا تحرك)
const player = { x:0, y:1.5, z:0, speed:7, hp:100, angle:0 };

// عناصر التحكم
const keys = {};
window.addEventListener('keydown', e=> keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e=> keys[e.key.toLowerCase()] = false);

let mouse = {x:0,y:0,down:false};
window.addEventListener('mousemove', e=>{
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
});
window.addEventListener('mousedown', ()=> mouse.down = true);
window.addEventListener('mouseup', ()=> mouse.down = false);

// HUD
const scoreVal = document.getElementById('scoreVal');
const hpVal = document.getElementById('hpVal');
const weaponVal = document.getElementById('weaponVal');
const ammoVal = document.getElementById('ammoVal');

// أسلحة
const weapons = {
  Pistol: {rate: 0.28, dmg:18, spread:0.015, ammo: Infinity, recoil:0.6},
  SMG: {rate: 0.08, dmg:10, spread:0.04, ammo:120, recoil:1.4},
  Shotgun: {rate: 1.0, dmg:8, spread:0.25, pellets:7, ammo:32, recoil:2.6}
};
let currentWeapon = 'Pistol';
let ammo = {Pistol: Infinity, SMG:120, Shotgun:32};
let fireCooldown = 0;

// أسلحة UI
document.getElementById('btnPistol').addEventListener('click', ()=> setWeapon('Pistol'));
document.getElementById('btnSMG').addEventListener('click', ()=> setWeapon('SMG'));
document.getElementById('btnShotgun').addEventListener('click', ()=> setWeapon('Shotgun'));
function setWeapon(name){ currentWeapon = name; weaponVal.textContent = name; ammoVal.textContent = ammo[name]===Infinity? '∞' : ammo[name]; }
setWeapon('Pistol');

enemies = [];
bullets = [];
particles = [];
let score = 0;

// إنشاء عدو بسيط
function spawnEnemy(x= (Math.random()-0.5)*60, z= (Math.random()-0.5)*60){
  const geo = new THREE.BoxGeometry(1.4,2,1.4);
  const mat = new THREE.MeshStandardMaterial({color:0xe53935});
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x,1, z);
  scene.add(mesh);
  enemies.push({mesh, hp:60 + Math.random()*40, speed: 1.2 + Math.random()*1.5});
}

// spawn initial
for(let i=0;i<6;i++) spawnEnemy();

document.getElementById('btnSpawnEnemy').addEventListener('click', ()=> spawnEnemy());

// هدف raycaster
const raycaster = new THREE.Raycaster();

// صوتيات بسيطة (HTMLAudio)
const sounds = {
  pistol: new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA='), // silent placeholder
};

// مؤثرات جسيمات بسيطة
function spawnParticle(x,y,z,life=0.6){
  const p = {pos:new THREE.Vector3(x,y,z), life, age:0};
  particles.push(p);
}

// لقطات الرصاص (بعضها سريعه)
function shootShot(origin, dir, speed=60, dmg=10){
  bullets.push({pos: origin.clone(), dir: dir.clone(), speed, dmg, life:2});
}

// إطلاق سلاح
function doFire(){
  const w = weapons[currentWeapon];
  if(!w) return;
  if(ammo[currentWeapon] === 0) return;
  if(ammo[currentWeapon] !== Infinity) ammo[currentWeapon]--;
  ammoVal.textContent = ammo[currentWeapon]===Infinity? '∞' : ammo[currentWeapon];

  // recoil -> camera kick
  camera.position.y += w.recoil * 0.03;

  if(currentWeapon === 'Shotgun'){
    for(let i=0;i<w.pellets;i++){
      const spread = (Math.random()-0.5)*w.spread;
      const spreadY = (Math.random()-0.5)*w.spread;
      const dir = new THREE.Vector3(0,0,-1);
      dir.applyQuaternion(camera.quaternion);
      dir.applyAxisAngle(new THREE.Vector3(0,1,0), spread);
      dir.applyAxisAngle(new THREE.Vector3(1,0,0), spreadY);
      shootShot(new THREE.Vector3(player.x, player.y+1.2, player.z), dir, 80, w.dmg);
    }
  } else {
    const dir = new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);
    // small random spread
    dir.applyAxisAngle(new THREE.Vector3(0,1,0),(Math.random()-0.5)*w.spread);
    dir.applyAxisAngle(new THREE.Vector3(1,0,0),(Math.random()-0.5)*w.spread);
    shootShot(new THREE.Vector3(player.x, player.y+1.2, player.z), dir, 160, w.dmg);
  }

  // particle muzzle
  const muzzlePos = new THREE.Vector3().copy(camera.position).add(new THREE.Vector3(0,-0.4,-1).applyQuaternion(camera.quaternion));
  for(let i=0;i<6;i++) spawnParticle(muzzlePos.x, muzzlePos.y, muzzlePos.z, 0.2+Math.random()*0.3);
}

// تحديث الفيزيكا/اللعبة
let lastTime = performance.now();
function animate(now){
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // حركة لاعب
  const forward = (keys['w']?1:0) - (keys['s']?1:0);
  const side = (keys['d']?1:0) - (keys['a']?1:0);
  const mov = new THREE.Vector3(side,0,forward).normalize().multiplyScalar(player.speed * dt);

  // camera orientation from mouse
  // تقريب بسيط: دوران أفقي عبر mouse.x
  const yaw = mouse.x * Math.PI * 0.6;
  camera.position.set(player.x, player.y+1.4, player.z);
  camera.rotation.set(0, yaw, 0);

  // apply movement relative to camera
  const dir = new THREE.Vector3(mov.x,0,mov.z);
  dir.applyAxisAngle(new THREE.Vector3(0,1,0), yaw);
  player.x += dir.x; player.z += dir.z;
  camera.position.x = player.x; camera.position.z = player.z;

  // fire handling
  fireCooldown -= dt;
  if(mouse.down && fireCooldown <= 0){
    fireCooldown = weapons[currentWeapon].rate;
    doFire();
  }

  // update bullets
  for(let i=bullets.length-1;i>=0;i--){
    const b = bullets[i];
    b.pos.addScaledVector(b.dir, b.speed * dt);
    b.life -= dt;
    // hit enemies?
    for(let j=enemies.length-1;j>=0;j--){
      const e = enemies[j];
      const dist = e.mesh.position.distanceTo(b.pos);
      if(dist < 1.2){
        e.hp -= b.dmg;
        bullets.splice(i,1);
        spawnParticle(b.pos.x,b.pos.y,b.pos.z,0.5);
        if(e.hp <= 0){
          scene.remove(e.mesh);
          enemies.splice(j,1);
          score += 10;
        }
        break;
      }
    }
    if(b.life <= 0) bullets.splice(i,1);
  }

  // update enemies
  for(const e of enemies){
    const toPlayer = new THREE.Vector3(player.x - e.mesh.position.x, 0, player.z - e.mesh.position.z);
    toPlayer.normalize();
    e.mesh.position.addScaledVector(toPlayer, e.speed * dt);
    // if close, damage player
    if(e.mesh.position.distanceTo(new THREE.Vector3(player.x, e.mesh.position.y, player.z)) < 1.8){
      player.hp -= 12 * dt;
      if(player.hp < 0) player.hp = 0;
    }
  }

  // particles life
  for(let i=particles.length-1;i>=0;i--){
    const p = particles[i]; p.age += dt;
    if(p.age >= p.life) particles.splice(i,1);
  }

  // camera recoil recovery
  camera.position.y += (player.y+1.4 - camera.position.y) * 6 * dt;

  // HUD updates
  scoreVal.textContent = score;
  hpVal.textContent = Math.floor(player.hp);

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

// رسم رصاص/جسيمات بسيط باستخدام نقاط ثلاثية
const bulletMeshGroup = new THREE.Group(); scene.add(bulletMeshGroup);
const tempSphereGeo = new THREE.SphereGeometry(0.08,6,6);
const tempSphereMat = new THREE.MeshBasicMaterial({color:0xfff176});

function renderExtras(){}
  // bullets
  bulletMeshGroup.clear()