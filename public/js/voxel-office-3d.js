// Featherlight First-Person 3D Voxel (Minecraft-style) Single Office (v3.0.0)
// Uses ONLY core ./vendor/three.module.js — zero GLB models, zero OrbitControls, zero GLTFLoader,
// zero shadow maps, zero post-processing. Clean, crisp 16x16 pixel block textures & adaptive 30/10 FPS.

import * as THREE from '../vendor/three.module.js';

const ROOM_W = 32; // x: -16 .. +16
const ROOM_D = 24; // z: -12 .. +12
const WALL_H = 5.5;
const EYE_Y = 1.68;

// 6 open-plan department carpet zones inside one clean single-floor voxel room
export const ZONE_LAYOUT = {
  leadership: { x: -10.5, z: -7.0, w: 9.0, d: 6.5, label: 'LEADERSHIP', color: '#e8c488', trim: '#b47832', signPos: [-10.5, 3.6, -11.6], signRot: 0, lookFrom: [-10.5, -2.0], lookAt: [-10.5, -8.5] },
  ui_ux:      { x: 0.0,   z: -7.0, w: 9.0, d: 6.5, label: 'UI / UX',    color: '#eab4cc', trim: '#b85c87', signPos: [0.0, 3.6, -11.6],   signRot: 0, lookFrom: [0.0, -2.0],   lookAt: [0.0, -8.5] },
  software:   { x: 10.5,  z: -7.0, w: 9.0, d: 6.5, label: 'SOFTWARE',   color: '#a8cbf2', trim: '#4f80be', signPos: [10.5, 3.6, -11.6],  signRot: 0, lookFrom: [10.5, -2.0],  lookAt: [10.5, -8.5] },
  game_dev:   { x: -10.5, z: 6.8,  w: 9.0, d: 6.5, label: 'GAME DEV',   color: '#cab6f2', trim: '#7e5cc4', signPos: [-10.5, 3.6, 11.6],  signRot: Math.PI, lookFrom: [-10.5, 1.8], lookAt: [-10.5, 8.2] },
  video_prod: { x: 0.0,   z: 6.8,  w: 8.4, d: 6.5, label: 'VIDEO LAB',  color: '#f2be9d', trim: '#c97442', signPos: [0.0, 3.6, 11.6],    signRot: Math.PI, lookFrom: [0.0, 1.8],   lookAt: [0.0, 8.2] },
  qa_ops:     { x: 10.5,  z: 6.8,  w: 9.0, d: 6.5, label: 'QA & LOUNGE',color: '#a7dfca', trim: '#449975', signPos: [10.5, 3.6, 11.6],   signRot: Math.PI, lookFrom: [10.5, 1.8],  lookAt: [10.5, 8.2] },
};

// 16 exact voxel desk coordinates across the 6 zones (rot = facing angle of seated agent)
export const DESK_SLOTS = [
  // Leadership (0..3)
  { deskIndex: 0, roleId: 'pm',            dept: 'leadership', x: -13.0, z: -8.6, rot: 0 },
  { deskIndex: 1, roleId: 'po',            dept: 'leadership', x: -10.5, z: -8.6, rot: 0 },
  { deskIndex: 2, roleId: 'architect',     dept: 'leadership', x: -8.0,  z: -8.6, rot: 0 },
  { deskIndex: 3, roleId: 'critic',        dept: 'leadership', x: -10.5, z: -5.4, rot: Math.PI },
  // UI/UX (4..6)
  { deskIndex: 4, roleId: 'ux_researcher', dept: 'ui_ux',      x: -2.6,  z: -8.4, rot: 0 },
  { deskIndex: 5, roleId: 'ui_designer',   dept: 'ui_ux',      x: 0.0,   z: -8.4, rot: 0 },
  { deskIndex: 6, roleId: 'design_sys',    dept: 'ui_ux',      x: 2.6,   z: -8.4, rot: 0 },
  // Software (7..9)
  { deskIndex: 7, roleId: 'fe_dev',        dept: 'software',   x: 7.9,   z: -8.4, rot: 0 },
  { deskIndex: 8, roleId: 'be_dev',        dept: 'software',   x: 10.5,  z: -8.4, rot: 0 },
  { deskIndex: 9, roleId: 'ai_eng',        dept: 'software',   x: 13.1,  z: -8.4, rot: 0 },
  // Game Dev (10..12)
  { deskIndex: 10, roleId: 'game_designer', dept: 'game_dev',  x: -13.0, z: 8.2,  rot: Math.PI },
  { deskIndex: 11, roleId: 'gameplay_prog', dept: 'game_dev',  x: -10.5, z: 8.2,  rot: Math.PI },
  { deskIndex: 12, roleId: 'tech_artist',   dept: 'game_dev',  x: -8.0,  z: 8.2,  rot: Math.PI },
  // Video Prod (13..14)
  { deskIndex: 13, roleId: 'director',      dept: 'video_prod', x: -1.6, z: 8.2,  rot: Math.PI },
  { deskIndex: 14, roleId: 'motion_editor', dept: 'video_prod', x: 1.6,  z: 8.2,  rot: Math.PI },
  // QA & Lounge (15)
  { deskIndex: 15, roleId: 'qa_lead',       dept: 'qa_ops',    x: 8.0,   z: 8.2,  rot: Math.PI },
];

const LOUNGE_SPOTS = [
  { x: 10.8, z: 6.2 }, { x: 12.2, z: 6.2 }, { x: 13.4, z: 6.2 },
  { x: 10.6, z: 8.2 }, { x: 12.0, z: 8.2 }, { x: 13.4, z: 8.2 },
  { x: 9.8,  z: 5.2 }, { x: 11.4, z: 5.2 }, { x: 13.0, z: 5.2 },
];

const WAR_ROOM_SPOTS = [
  { x: -11.5, z: -6.2 }, { x: -9.5, z: -6.2 }, { x: -11.5, z: -4.2 }, { x: -9.5, z: -4.2 },
];

const LIGHTING_PRESETS = {
  day:    { bg: 0xcbe8ff, fog: 0xcbe8ff, amb: 0xfff8ee, ambInt: 0.92, hemiSky: 0xdff2ff, hemiGround: 0xc7a77b, hemiInt: 0.65, dirColor: 0xfff3d4, dirInt: 0.72, windowCol: 0xb7e4ff },
  sunset: { bg: 0xf4b68c, fog: 0xf4b68c, amb: 0xffe1c2, ambInt: 0.78, hemiSky: 0xffcda3, hemiGround: 0x7c5547, hemiInt: 0.55, dirColor: 0xff9b5e, dirInt: 0.75, windowCol: 0xffb38a },
  night:  { bg: 0x1e293b, fog: 0x1e293b, amb: 0x8ea4c8, ambInt: 0.58, hemiSky: 0x3b4d70, hemiGround: 0x2b211a, hemiInt: 0.45, dirColor: 0xb9d0ff, dirInt: 0.48, windowCol: 0x334e7c },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePixelTexture(drawFn, { repeatX = 1, repeatY = 1, size = 16 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

function makeOakFloorTexture(rx, ry) {
  return makePixelTexture((ctx, s) => {
    const rng = mulberry32(1337);
    const tones = ['#c8a06e', '#bf9562', '#d2ac7c', '#b68c58'];
    for (let y = 0; y < s; y += 1) {
      const plankRow = Math.floor(y / 4);
      const isSeam = y % 4 === 0;
      for (let x = 0; x < s; x += 1) {
        const offset = (plankRow % 2) * 8;
        const isVSeam = (x + offset) % 16 === 0;
        let col = tones[Math.floor(rng() * tones.length)];
        if (isSeam || isVSeam) col = '#9c7447';
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }, { repeatX: rx, repeatY: ry });
}

function makeWoolTexture(hexBase, hexTrim, rx = 1, ry = 1) {
  return makePixelTexture((ctx, s) => {
    const rng = mulberry32(hexBase.charCodeAt(1) * 97 + hexBase.charCodeAt(2) * 31);
    ctx.fillStyle = hexBase;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 42; i += 1) {
      const x = Math.floor(rng() * s);
      const y = Math.floor(rng() * s);
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.strokeStyle = hexTrim;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, s - 1, s - 1);
  }, { repeatX: rx, repeatY: ry });
}

function makeWallTexture(rx, ry) {
  return makePixelTexture((ctx, s) => {
    const rng = mulberry32(4242);
    ctx.fillStyle = '#f3ead9';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 36; i += 1) {
      ctx.fillStyle = rng() > 0.5 ? '#ece0ca' : '#f8f2e6';
      ctx.fillRect(Math.floor(rng() * s), Math.floor(rng() * s), 1, 1);
    }
    // subtle wood wainscot stripe on bottom edge
    ctx.fillStyle = '#c4a47c';
    ctx.fillRect(0, s - 2, s, 2);
  }, { repeatX: rx, repeatY: ry });
}

function makeFaceTexture(palette) {
  return makePixelTexture((ctx) => {
    ctx.fillStyle = palette.skin || '#f2c7a5';
    ctx.fillRect(0, 0, 16, 16);
    // Hair bang across top
    ctx.fillStyle = palette.hair || '#2d1e17';
    ctx.fillRect(0, 0, 16, 5);
    ctx.fillRect(0, 5, 2, 2);
    ctx.fillRect(14, 5, 2, 2);
    // Crisp Minecraft eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 8, 3, 2);
    ctx.fillRect(10, 8, 3, 2);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(4, 8, 2, 2);
    ctx.fillRect(10, 8, 2, 2);
    // Cozy blush + smile
    ctx.fillStyle = 'rgba(235, 110, 110, 0.35)';
    ctx.fillRect(2, 11, 2, 1);
    ctx.fillRect(12, 11, 2, 1);
    ctx.fillStyle = '#9a614c';
    ctx.fillRect(6, 12, 4, 1);
  });
}

function makeSignTexture(label, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2d241d';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = accent || '#e8c488';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = '#fff9eb';
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 33);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLabelSprite(name, bubble = '💬', accent = '#d97706') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 84;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.85, 0.62, 1);

  const update = (newName, newBubble, statusCol) => {
    ctx.clearRect(0, 0, 256, 84);
    // Bubble pill above name
    ctx.fillStyle = 'rgba(20, 24, 34, 0.88)';
    roundRect(ctx, 94, 4, 68, 34, 14);
    ctx.fill();
    ctx.strokeStyle = statusCol || accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(newBubble || '💬', 128, 22);

    // Nameplate
    ctx.fillStyle = 'rgba(18, 20, 28, 0.84)';
    roundRect(ctx, 26, 44, 204, 34, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(newName, 128, 62);
    tex.needsUpdate = true;
  };
  update(name, bubble, accent);
  sprite.userData.updateLabel = update;
  return sprite;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class VoxelOffice3D {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.disposed = false;
    this.webglOk = true;
    this.agentsState = {};
    this.agentMeshes = new Map();
    this.deskObjects = new Map();
    this.hitTargets = [];
    this.colliders = [];
    this.windowMats = [];
    this.steamParticles = [];
    this.clock = new THREE.Clock();
    this.lastRenderTime = 0;
    this.activeUntil = performance.now() + 4000;
    this.frameHandle = null;

    // First-person camera state
    this.viewMode = 'first_person'; // 'first_person' | 'overview'
    this.playerPos = new THREE.Vector3(0, EYE_Y, 4.2);
    this.yaw = 0; // Three.js camera looks down -Z (north departments: Leadership / UI/UX / Software)
    this.pitch = -0.05;
    this.glideTarget = null;
    this.keys = new Set();
    this.isDragging = false;
    this.dragDist = 0;
    this.lastPointer = { x: 0, y: 0 };
    this.pointerLocked = false;
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();

    this.init();
  }

  init() {
    const w = this.container.clientWidth || 1024;
    const h = this.container.clientHeight || 640;

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'low-power',
        alpha: false,
      });
    } catch {
      this.renderFallback();
      return;
    }

    this.renderer.shadowMap.enabled = false;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.canvas = this.renderer.domElement;
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.outline = 'none';
    this.canvas.tabIndex = 0;
    this.container.appendChild(this.canvas);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xcbe8ff, 18, 48);

    this.camera = new THREE.PerspectiveCamera(68, w / h, 0.1, 80);
    this.camera.rotation.order = 'YXZ';

    this.buildLights();
    this.buildRoom();
    this.buildZonesAndDesks();
    this.buildPropsAndMascots();
    this.applyLighting('day');
    this.applyCamera();
    this.bindEvents();
    this.loop();
  }

  renderFallback() {
    this.webglOk = false;
    this.container.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:center;height:100%;background:#1e293b;color:#f8fafc;font-family:system-ui,sans-serif;padding:24px;text-align:center;">
        <div style="max-width:440px;">
          <h2 style="margin:0 0 8px;">Voxel 3D Preview Unavailable</h2>
          <p style="opacity:0.8;font-size:14px;">WebGL is disabled in this browser context. All seats, chats, Project Setup, and Cost tools remain available in the HUD.</p>
        </div>
      </div>`;
  }

  buildLights() {
    this.ambLight = new THREE.AmbientLight(0xfff8ee, 0.92);
    this.scene.add(this.ambLight);
    this.hemiLight = new THREE.HemisphereLight(0xdff2ff, 0xc7a77b, 0.65);
    this.scene.add(this.hemiLight);
    this.dirLight = new THREE.DirectionalLight(0xfff3d4, 0.72);
    this.dirLight.position.set(10, 14, 8);
    this.scene.add(this.dirLight);
  }

  buildRoom() {
    // Oak plank floor
    const floorMat = new THREE.MeshLambertMaterial({ map: makeOakFloorTexture(16, 12) });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // Subtle light ceiling with recessed skylight strip (auto-hidden in Overview cutaway mode)
    this.ceilingGroup = new THREE.Group();
    const ceilMat = new THREE.MeshBasicMaterial({ color: 0xf7f2e7, side: THREE.DoubleSide });
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = WALL_H;
    this.ceilingGroup.add(ceil);

    const skylight = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 4.5),
      new THREE.MeshBasicMaterial({ color: 0xdff2ff, side: THREE.DoubleSide }),
    );
    skylight.rotation.x = Math.PI / 2;
    skylight.position.y = WALL_H - 0.02;
    this.ceilingGroup.add(skylight);
    this.scene.add(this.ceilingGroup);
    this.windowMats.push(skylight.material);

    // Clean birch-cream voxel walls (single vertical repeat so baseboard stays at floor level)
    const wallMat = new THREE.MeshLambertMaterial({ map: makeWallTexture(12, 1) });
    const sideWallMat = new THREE.MeshLambertMaterial({ map: makeWallTexture(9, 1) });
    const addWall = (w, h, d, x, y, z, mat = wallMat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      this.scene.add(m);
      return m;
    };
    addWall(ROOM_W + 0.6, WALL_H, 0.4, 0, WALL_H / 2, -ROOM_D / 2 - 0.2, wallMat);
    this.southWall = addWall(ROOM_W + 0.6, WALL_H, 0.4, 0, WALL_H / 2, ROOM_D / 2 + 0.2, wallMat);
    addWall(0.4, WALL_H, ROOM_D + 0.6, -ROOM_W / 2 - 0.2, WALL_H / 2, 0, sideWallMat);
    addWall(0.4, WALL_H, ROOM_D + 0.6, ROOM_W / 2 + 0.2, WALL_H / 2, 0, sideWallMat);

    // Bright Minecraft glass windows along east/west walls
    const winGeo = new THREE.BoxGeometry(0.18, 2.2, 6.0);
    for (const side of [-1, 1]) {
      for (const wz of [-6.0, 5.5]) {
        const wMat = new THREE.MeshBasicMaterial({ color: 0xb7e4ff });
        const win = new THREE.Mesh(winGeo, wMat);
        win.position.set(side * (ROOM_W / 2 - 0.05), 2.7, wz);
        this.scene.add(win);
        this.windowMats.push(wMat);
        // simple dark wood window frame
        const sill = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 6.3), new THREE.MeshLambertMaterial({ color: 0x7c5332 }));
        sill.position.set(side * (ROOM_W / 2 - 0.08), 1.56, wz);
        this.scene.add(sill);
      }
    }
  }

  buildZonesAndDesks() {
    // 6 wool carpet zones + clickable department wall signs
    for (const [deptId, z] of Object.entries(ZONE_LAYOUT)) {
      const rug = new THREE.Mesh(
        new THREE.BoxGeometry(z.w, 0.06, z.d),
        new THREE.MeshLambertMaterial({ map: makeWoolTexture(z.color, z.trim, Math.round(z.w), Math.round(z.d)) }),
      );
      rug.position.set(z.x, 0.03, z.z);
      this.scene.add(rug);

      // Department sign hanging cleanly on wall
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 0.9, 0.16),
        new THREE.MeshBasicMaterial({ map: makeSignTexture(z.label, z.trim) }),
      );
      sign.position.set(...z.signPos);
      sign.rotation.y = z.signRot;
      sign.userData = { kind: 'department', deptId, label: `${z.label} (Dept Chat)` };
      this.scene.add(sign);
      this.hitTargets.push(sign);
    }

    // 16 minimalist Minecraft wood desks + glowing pixel monitors
    const deskTopMat = new THREE.MeshLambertMaterial({ color: 0xb08152 });
    const legMat = new THREE.MeshLambertMaterial({ color: 0x714d2c });
    const chairMat = new THREE.MeshLambertMaterial({ color: 0x4b5563 });
    const screenOffMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

    for (const slot of DESK_SLOTS) {
      const g = new THREE.Group();
      g.position.set(slot.x, 0, slot.z);
      g.rotation.y = slot.rot;

      const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 0.95), deskTopMat);
      top.position.y = 0.78;
      g.add(top);

      for (const lx of [-0.72, 0.72]) {
        for (const lz of [-0.36, 0.36]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.76, 0.12), legMat);
          leg.position.set(lx, 0.38, lz);
          g.add(leg);
        }
      }

      // Monitor stand + blocky screen
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.12), legMat);
      stand.position.set(0, 0.96, -0.26);
      g.add(stand);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.54, 0.08), new THREE.MeshLambertMaterial({ color: 0x1f2937 }));
      frame.position.set(0, 1.26, -0.26);
      g.add(frame);

      const screenMat = screenOffMat.clone();
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.42), screenMat);
      screen.position.set(0, 1.26, -0.21);
      g.add(screen);

      // Chair tucked slightly in front
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.56), chairMat);
      seat.position.set(0, 0.48, 0.76);
      g.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.1), chairMat);
      back.position.set(0, 0.8, 1.0);
      g.add(back);

      // Raycast hit box for clicking empty desks to Hire
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 1.35, 1.2),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hit.position.set(0, 0.75, 0.1);
      hit.userData = { kind: 'desk', deskIndex: slot.deskIndex, roleId: slot.roleId, deptId: slot.dept };
      g.add(hit);
      this.hitTargets.push(hit);

      this.scene.add(g);
      this.deskObjects.set(slot.deskIndex, { group: g, screenMat, slot, hit });
      this.colliders.push({ minX: slot.x - 1.05, maxX: slot.x + 1.05, minZ: slot.z - 0.75, maxZ: slot.z + 0.75 });
    }
  }

  buildPropsAndMascots() {
    const addBlock = (w, h, d, color, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
      m.position.set(x, y, z);
      this.scene.add(m);
      return m;
    };

    // Leadership minimalist whiteboard
    addBlock(3.2, 1.6, 0.12, 0xf8fafc, -10.5, 2.0, -11.65);
    addBlock(3.4, 0.12, 0.16, 0x7c5332, -10.5, 1.18, -11.62);

    // Center aisle potted voxel plants (minimal, airy)
    for (const [px, pz] of [[-5.2, -10.2], [5.2, -10.2], [-5.2, 10.2], [5.2, 10.2]]) {
      addBlock(0.7, 0.65, 0.7, 0xb45309, px, 0.32, pz);
      addBlock(0.9, 0.9, 0.9, 0x15803d, px, 1.05, pz);
      addBlock(0.6, 0.6, 0.6, 0x22c55e, px, 1.65, pz);
    }

    // Software zone compact server rack block
    addBlock(0.9, 2.1, 0.7, 0x1e293b, 14.8, 1.05, -10.2);
    addBlock(0.14, 0.14, 0.12, 0x22c55e, 14.8, 1.6, -9.82);
    addBlock(0.14, 0.14, 0.12, 0x38bdf8, 14.8, 1.25, -9.82);

    // Game Dev mini voxel arcade block
    addBlock(1.0, 2.0, 0.85, 0x6d28d9, -14.6, 1.0, 9.8);
    addBlock(0.72, 0.56, 0.08, 0x38bdf8, -14.6, 1.4, 9.35);

    // Video Lab clapperboard screen prop
    addBlock(1.8, 1.0, 0.14, 0x111827, 4.0, 1.8, 11.4);
    addBlock(1.6, 0.2, 0.16, 0xf97316, 4.0, 2.22, 11.4);

    // Coffee Lounge espresso counter + wool sofa (QA & Ops zone)
    addBlock(2.8, 1.0, 0.85, 0x7c5332, 13.0, 0.5, 4.4);
    addBlock(0.65, 0.58, 0.52, 0x334155, 13.2, 1.28, 4.4); // espresso maker
    addBlock(0.24, 0.24, 0.24, 0xf8fafc, 12.4, 1.12, 4.4); // steaming mug
    addBlock(2.8, 0.5, 1.0, 0x059669, 12.4, 0.25, 9.6);  // sofa seat
    addBlock(2.8, 0.9, 0.26, 0x047857, 12.4, 0.65, 10.0); // sofa back

    // Coffee steam voxel cubes
    for (let i = 0; i < 3; i += 1) {
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.11, 0.11),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }),
      );
      cube.position.set(12.4, 1.35 + i * 0.25, 4.4);
      this.scene.add(cube);
      this.steamParticles.push({ mesh: cube, phase: i * 1.9 });
    }

    // Minecraft blocky Cat mascot (Lounge)
    const cat = new THREE.Group();
    const catBody = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, 0.68), new THREE.MeshLambertMaterial({ color: 0xf59e0b }));
    catBody.position.y = 0.24;
    const catHead = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.34), new THREE.MeshLambertMaterial({ color: 0xf59e0b }));
    catHead.position.set(0, 0.44, 0.36);
    const catTail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.1), new THREE.MeshLambertMaterial({ color: 0xd97706 }));
    catTail.position.set(0, 0.44, -0.35);
    catTail.rotation.x = -0.35;
    cat.add(catBody, catHead, catTail);
    cat.position.set(10.8, 0.04, 4.4);
    this.scene.add(cat);
    this.catMascot = cat;

    // Minecraft blocky Owl mascot (Leadership perch)
    const owl = new THREE.Group();
    const owlBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.3), new THREE.MeshLambertMaterial({ color: 0x92400e }));
    owlBody.position.y = 0.22;
    const owlEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.05), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    owlEyeL.position.set(-0.08, 0.3, 0.16);
    const owlEyeR = owlEyeL.clone();
    owlEyeR.position.x = 0.08;
    owl.add(owlBody, owlEyeL, owlEyeR);
    owl.position.set(-14.6, 1.85, -10.8);
    this.scene.add(owl);
    this.owlMascot = owl;
  }

  createVoxelAgent(agent) {
    const g = new THREE.Group();
    const pal = agent.palette || { hair: '#27272a', skin: '#f2c7a5', shirt: '#3b82f6', pants: '#1e293b', accent: '#dbeafe' };
    const shirtMat = new THREE.MeshLambertMaterial({ color: pal.shirt });
    const pantsMat = new THREE.MeshLambertMaterial({ color: pal.pants });
    const skinMat = new THREE.MeshLambertMaterial({ color: pal.skin });
    const hairMat = new THREE.MeshLambertMaterial({ color: pal.hair });

    // Legs (pivoted near hip)
    const legGeo = new THREE.BoxGeometry(0.22, 0.56, 0.22);
    const legL = new THREE.Mesh(legGeo, pantsMat);
    legL.position.set(-0.12, 0.28, 0);
    const legR = new THREE.Mesh(legGeo, pantsMat);
    legR.position.set(0.12, 0.28, 0);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.28), shirtMat);
    torso.position.y = 0.87;

    // Arms
    const armGeo = new THREE.BoxGeometry(0.18, 0.54, 0.18);
    const armL = new THREE.Mesh(armGeo, shirtMat);
    armL.position.set(-0.34, 0.9, 0);
    const armR = new THREE.Mesh(armGeo, shirtMat);
    armR.position.set(0.34, 0.9, 0);

    // Head with crisp 16x16 pixel face front texture
    const headMats = [
      skinMat, skinMat, hairMat, skinMat,
      new THREE.MeshLambertMaterial({ map: makeFaceTexture(pal) }),
      hairMat,
    ];
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), headMats);
    head.position.y = 1.44;

    // Floating crisp nameplate + status bubble
    const label = makeLabelSprite(agent.name, agent.bubble || '💬', ZONE_LAYOUT[agent.department]?.trim || '#d97706');
    label.position.set(0, 2.25, 0);

    // Invisible click target covering character
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 2.1, 0.9),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = 1.05;
    hit.userData = { kind: 'agent', agentId: agent.id };

    g.add(legL, legR, torso, armL, armR, head, label, hit);
    g.userData = { agentId: agent.id, legL, legR, armL, armR, head, label, targetPos: new THREE.Vector3(), targetRot: 0, waveUntil: 0 };
    this.scene.add(g);
    this.hitTargets.push(hit);
    return g;
  }

  getAgentTarget(agent) {
    const slot = DESK_SLOTS.find((d) => d.deskIndex === agent.deskIndex) || DESK_SLOTS[0];
    if (agent.zone === 'lounge') {
      const idx = Math.abs(agent.deskIndex) % LOUNGE_SPOTS.length;
      const p = LOUNGE_SPOTS[idx];
      return { x: p.x, z: p.z, rot: Math.PI };
    }
    if (agent.zone === 'war_room') {
      const idx = Math.abs(agent.deskIndex) % WAR_ROOM_SPOTS.length;
      const p = WAR_ROOM_SPOTS[idx];
      return { x: p.x, z: p.z, rot: 0 };
    }
    // At desk (standing right behind chair facing monitor)
    const dx = slot.rot === 0 ? 0 : 0;
    const dz = slot.rot === 0 ? 0.8 : -0.8;
    return { x: slot.x + dx, z: slot.z + dz, rot: slot.rot + Math.PI };
  }

  syncState(agentsMap = {}, lighting = 'day') {
    this.agentsState = agentsMap || {};
    this.activeUntil = performance.now() + 2500;
    if (lighting) this.applyLighting(lighting);

    if (!this.webglOk) return;

    // Remove unseated/fired voxel characters
    for (const [id, mesh] of this.agentMeshes.entries()) {
      if (!this.agentsState[id]) {
        this.scene.remove(mesh);
        this.hitTargets = this.hitTargets.filter((t) => t.userData?.agentId !== id);
        this.agentMeshes.delete(id);
      }
    }

    // Reset all monitor screens dimmed first
    for (const desk of this.deskObjects.values()) {
      desk.screenMat.color.setHex(0x1f2937);
    }

    // Seat or update active voxel characters
    for (const agent of Object.values(this.agentsState)) {
      let mesh = this.agentMeshes.get(agent.id);
      const t = this.getAgentTarget(agent);
      if (!mesh) {
        mesh = this.createVoxelAgent(agent);
        mesh.position.set(t.x, 0, t.z);
        mesh.rotation.y = t.rot;
        this.agentMeshes.set(agent.id, mesh);
      }
      mesh.userData.targetPos.set(t.x, 0, t.z);
      mesh.userData.targetRot = t.rot;
      const statusCol = agent.status === 'working' ? '#38bdf8'
        : agent.status === 'qa' ? '#10b981'
        : agent.status === 'critique' ? '#f97316'
        : agent.zone === 'lounge' ? '#94a3b8'
        : ZONE_LAYOUT[agent.department]?.trim || '#d97706';
      mesh.userData.label.userData.updateLabel(agent.name, agent.bubble || '💬', statusCol);

      // Light up desk monitor when occupied & working
      const desk = this.deskObjects.get(agent.deskIndex);
      if (desk) {
        if (agent.zone === 'desk' && (agent.status === 'working' || agent.status === 'qa')) {
          desk.screenMat.color.setHex(agent.status === 'qa' ? 0x34d399 : 0x60a5fa);
        } else {
          desk.screenMat.color.setHex(0x334155);
        }
      }
    }
  }

  triggerWave(agentId) {
    const mesh = this.agentMeshes.get(agentId);
    if (mesh) {
      mesh.userData.waveUntil = performance.now() + 1800;
      this.activeUntil = performance.now() + 2500;
    }
  }

  applyLighting(presetName = 'day') {
    if (!this.scene) return;
    const p = LIGHTING_PRESETS[presetName] || LIGHTING_PRESETS.day;
    this.scene.background = new THREE.Color(p.bg);
    this.scene.fog.color.setHex(p.fog);
    this.ambLight.color.setHex(p.amb);
    this.ambLight.intensity = p.ambInt;
    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiInt;
    this.dirLight.color.setHex(p.dirColor);
    this.dirLight.intensity = p.dirInt;
    for (const mat of this.windowMats) mat.color.setHex(p.windowCol);
    this.activeUntil = performance.now() + 800;
  }

  toggleOverview() {
    this.viewMode = this.viewMode === 'first_person' ? 'overview' : 'first_person';
    if (this.viewMode === 'overview' && document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
    this.glideTarget = null;
    this.activeUntil = performance.now() + 1200;
    this.applyCamera();
    return this.viewMode;
  }

  togglePointerLock() {
    if (!this.canvas) return false;
    if (this.viewMode === 'overview') this.toggleOverview();
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
      return false;
    }
    this.canvas.requestPointerLock?.();
    return true;
  }

  focusDepartment(deptId) {
    if (!deptId || deptId === 'all') {
      this.glideTarget = {
        pos: new THREE.Vector3(0, EYE_Y, 4.2),
        yaw: 0,
        pitch: -0.05,
      };
      this.viewMode = 'first_person';
      this.activeUntil = performance.now() + 2000;
      return;
    }
    const z = ZONE_LAYOUT[deptId];
    if (!z) return;
    this.viewMode = 'first_person';
    const dx = z.lookAt[0] - z.lookFrom[0];
    const dz = z.lookAt[1] - z.lookFrom[1];
    const yaw = Math.atan2(-dx, -dz);
    this.glideTarget = {
      pos: new THREE.Vector3(z.lookFrom[0], EYE_Y, z.lookFrom[1]),
      yaw,
      pitch: -0.05,
    };
    this.activeUntil = performance.now() + 2000;
  }

  applyCamera() {
    if (!this.camera) return;
    const isOverview = this.viewMode === 'overview';
    if (this.ceilingGroup) this.ceilingGroup.visible = !isOverview;
    if (this.southWall) this.southWall.visible = !isOverview;
    if (isOverview) {
      this.camera.position.set(0, 17.5, 20.5);
      this.camera.lookAt(0, 0.2, -0.5);
      return;
    }
    this.camera.position.copy(this.playerPos);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  isBlocked(nx, nz) {
    const pad = 0.7;
    if (nx < -ROOM_W / 2 + pad || nx > ROOM_W / 2 - pad || nz < -ROOM_D / 2 + pad || nz > ROOM_D / 2 - pad) {
      return true;
    }
    for (const c of this.colliders) {
      if (nx > c.minX && nx < c.maxX && nz > c.minZ && nz < c.maxZ) return true;
    }
    return false;
  }

  bindEvents() {
    this._onResize = () => {
      if (!this.renderer || this.disposed) return;
      const w = this.container.clientWidth || 1024;
      const h = this.container.clientHeight || 640;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.activeUntil = performance.now() + 500;
    };
    window.addEventListener('resize', this._onResize);

    this._onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        this.keys.add(k);
        this.glideTarget = null;
        this.activeUntil = performance.now() + 800;
      } else if (k === 'e') {
        this.interactCenter();
      }
    };
    this._onKeyUp = (e) => this.keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    this._onPointerLock = () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      this.callbacks.onPointerLockChange?.(this.pointerLocked);
    };
    document.addEventListener('pointerlockchange', this._onPointerLock);

    this.canvas.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.dragDist = 0;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.activeUntil = performance.now() + 1000;
    });
    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });
    window.addEventListener('mousemove', (e) => {
      if (this.pointerLocked) {
        this.yaw -= e.movementX * 0.0028;
        this.pitch = Math.max(-0.95, Math.min(0.95, this.pitch - e.movementY * 0.0024));
        this.glideTarget = null;
        this.activeUntil = performance.now() + 800;
        return;
      }
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.dragDist += Math.hypot(dx, dy);
      this.lastPointer = { x: e.clientX, y: e.clientY };
      if (this.viewMode === 'first_person') {
        this.yaw -= dx * 0.0045;
        this.pitch = Math.max(-0.9, Math.min(0.9, this.pitch - dy * 0.004));
        this.glideTarget = null;
        this.activeUntil = performance.now() + 800;
      }
    });

    this.canvas.addEventListener('click', (e) => {
      if (this.dragDist > 8) return;
      if (this.pointerLocked) {
        this.interactCenter();
        return;
      }
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.pickTarget(this.pointerNdc);
    });
  }

  interactCenter() {
    this.pickTarget(new THREE.Vector2(0, 0));
  }

  pickTarget(ndc) {
    if (!this.camera) return;
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitTargets, false);
    if (!hits.length) return;
    const data = hits[0].object.userData;
    if (data.kind === 'agent') this.callbacks.onSelectAgent?.(data.agentId);
    else if (data.kind === 'department') this.callbacks.onSelectDepartment?.(data.deptId);
    else if (data.kind === 'desk') {
      const occupant = Object.values(this.agentsState).find((a) => a.deskIndex === data.deskIndex);
      if (occupant) this.callbacks.onSelectAgent?.(occupant.id);
      else this.callbacks.onClickEmptyDesk?.(data);
    }
  }

  loop() {
    if (this.disposed) return;
    this.frameHandle = requestAnimationFrame(() => this.loop());
    const now = performance.now();
    const isActive = now < this.activeUntil || this.keys.size > 0 || Boolean(this.glideTarget);
    const minInterval = isActive ? 33 : 100; // Adaptive 30 FPS active / 10 FPS idle
    if (now - this.lastRenderTime < minInterval) return;
    this.lastRenderTime = now;

    const dt = Math.min(0.1, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // Smooth camera glide or WASD movement
    if (this.viewMode === 'first_person') {
      if (this.glideTarget) {
        this.playerPos.lerp(this.glideTarget.pos, 0.14);
        this.yaw = lerpAngle(this.yaw, this.glideTarget.yaw, 0.14);
        this.pitch += (this.glideTarget.pitch - this.pitch) * 0.14;
        if (this.playerPos.distanceTo(this.glideTarget.pos) < 0.08) this.glideTarget = null;
      } else if (this.keys.size) {
        const speed = 6.2 * dt;
        const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        let dx = 0;
        let dz = 0;
        if (this.keys.has('w') || this.keys.has('arrowup')) { dx += forward.x * speed; dz += forward.z * speed; }
        if (this.keys.has('s') || this.keys.has('arrowdown')) { dx -= forward.x * speed; dz -= forward.z * speed; }
        if (this.keys.has('d') || this.keys.has('arrowright')) { dx += right.x * speed; dz += right.z * speed; }
        if (this.keys.has('a') || this.keys.has('arrowleft')) { dx -= right.x * speed; dz -= right.z * speed; }
        if (!this.isBlocked(this.playerPos.x + dx, this.playerPos.z)) this.playerPos.x += dx;
        if (!this.isBlocked(this.playerPos.x, this.playerPos.z + dz)) this.playerPos.z += dz;
      }
    }
    this.applyCamera();

    // Animate blocky voxel characters & cozy mascots
    for (const mesh of this.agentMeshes.values()) {
      const ud = mesh.userData;
      const agent = this.agentsState[ud.agentId];
      const dist = mesh.position.distanceTo(ud.targetPos);
      if (dist > 0.08) {
        mesh.position.lerp(ud.targetPos, 0.12);
        const swing = Math.sin(elapsed * 10) * 0.45;
        ud.legL.rotation.x = swing;
        ud.legR.rotation.x = -swing;
        ud.armL.rotation.x = -swing * 0.7;
        ud.armR.rotation.x = swing * 0.7;
        this.activeUntil = Math.max(this.activeUntil, now + 400);
      } else {
        mesh.rotation.y = lerpAngle(mesh.rotation.y, ud.targetRot, 0.12);
        ud.legL.rotation.x *= 0.7;
        ud.legR.rotation.x *= 0.7;
        if (now < ud.waveUntil) {
          ud.armR.rotation.z = -2.4 + Math.sin(elapsed * 16) * 0.3;
        } else if (agent && (agent.status === 'working' || agent.status === 'qa')) {
          ud.armR.rotation.z = 0;
          ud.armL.rotation.x = -0.6 + Math.sin(elapsed * 9 + agent.deskIndex) * 0.16;
          ud.armR.rotation.x = -0.6 - Math.sin(elapsed * 9 + agent.deskIndex) * 0.16;
        } else {
          ud.armR.rotation.z = 0;
          ud.armL.rotation.x = Math.sin(elapsed * 2 + (agent?.deskIndex || 0)) * 0.06;
          ud.armR.rotation.x = -Math.sin(elapsed * 2 + (agent?.deskIndex || 0)) * 0.06;
        }
      }
      ud.head.position.y = 1.44 + Math.sin(elapsed * 2.4 + (agent?.deskIndex || 0)) * 0.025;
    }

    // Coffee steam cubes
    for (const p of this.steamParticles) {
      const t = (elapsed * 0.7 + p.phase) % 1;
      p.mesh.position.y = 1.28 + t * 0.9;
      p.mesh.material.opacity = (1 - t) * 0.55;
    }
    if (this.catMascot) this.catMascot.rotation.y = Math.sin(elapsed * 0.6) * 0.18;
    if (this.owlMascot) this.owlMascot.rotation.y = Math.sin(elapsed * 0.9) * 0.35;

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    if (this.frameHandle) cancelAnimationFrame(this.frameHandle);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    document.removeEventListener('pointerlockchange', this._onPointerLock);
    this.renderer?.dispose();
  }
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}
