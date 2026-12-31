/* ============================================================================
 *  E3Z KOST TEBET — INTERACTIVE 3D / 2D EXPLORER ENGINE (explorer.js)
 *  Reads URL query parameters: explorer.html?prop=kos1|kos2&mode=3d|2d
 * ========================================================================== */
const params = new URLSearchParams(window.location.search);
const initialProp = DATA.properties[params.get("prop")] ? params.get("prop") : "kos1";
const initialMode = params.get("mode") === "2d" ? "2d" : "3d";

const state = {
  propId: initialProp,
  stage: "building",      // "building" | "inside" | "room"
  floor: "all",           // "all" | "1" | "2"
  selectedRoomId: null,
  availableOnly: false,
  mode: initialMode,      // "3d" | "2d"
  quality: "lite",        // "lite" | "std"
  tourTimer: null,
  tourIdx: -1,
  webglOk: false,
  explorerReady: false,
  sheetCollapsed: true
};

const $ = (id) => document.getElementById(id);
const getProp = () => DATA.properties[state.propId];
const getRoom = (id) => getProp().rooms.find(r => r.id === id) || null;

const getRoomsFiltered = () => {
  const p = getProp();
  return p.rooms.filter(r => {
    if (state.floor !== "all" && String(r.floor) !== state.floor) return false;
    if (state.availableOnly && r.status !== "available") return false;
    return true;
  });
};

const showToast = (msg, ms = 3200) => {
  const el = $("toastMsg");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), ms);
};

/* Three.js variables */
let scene, camera, renderer, rootGroup, raycaster, pointer;
let buildingGroup, roofGroup, facadeGroup, floorGroups = { 1: null, 2: null };
let roomMeshes = [];
let labelAnchors = [];
let textures = {};
let animFrameId = null;
let needsRender = true;
let camTween = null;

const orbit = {
  theta: 0.62, phi: 1.18, radius: 22,
  targetTheta: 0.62, targetPhi: 1.18, targetRadius: 22,
  look: { x: 0, y: 2.8, z: 0 },
  targetLook: { x: 0, y: 2.8, z: 0 },
  dragging: false,
  pointers: new Map(),
  lastDist: 0,
  movedDist: 0,
  lastX: 0, lastY: 0
};

function makeCanvasTexture(drawFn, size = 128, repeatX = 1, repeatY = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function initSharedTextures() {
  textures.tile = makeCanvasTexture((ctx, s) => {
    ctx.fillStyle = "#faf4ed";
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = "#e8ddd1";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, s / 2, s / 2);
    ctx.strokeRect(s / 2, 0, s / 2, s / 2);
    ctx.strokeRect(0, s / 2, s / 2, s / 2);
    ctx.strokeRect(s / 2, s / 2, s / 2, s / 2);
  }, 128, 3, 3);

  textures.wood = makeCanvasTexture((ctx, s) => {
    ctx.fillStyle = "#c99f7c";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? "rgba(80,50,30,0.05)" : "rgba(255,255,255,0.07)";
      ctx.fillRect(0, i * (s / 8), s, s / 8 - 1);
    }
  }, 128, 2, 2);

  textures.gym = makeCanvasTexture((ctx, s) => {
    ctx.fillStyle = "#4c433f";
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = "#5c514c";
    for (let i = 0; i < 64; i++) {
      ctx.fillRect((i * 37) % s, (i * 53) % s, 3, 3);
    }
    ctx.strokeStyle = "rgba(255,245,235,0.08)";
    ctx.strokeRect(1, 1, s - 2, s - 2);
  }, 128, 4, 3);

  textures.road = makeCanvasTexture((ctx, s) => {
    ctx.fillStyle = "#958880";
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = "rgba(255,250,245,0.06)";
    for (let i = 0; i < 90; i++) {
      ctx.fillRect((i * 29) % s, (i * 61) % s, 2, 2);
    }
  }, 128, 6, 2);
}

function makeSignTexture(text, bg, fg) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = "#fff8f2";
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 84);
  ctx.fillStyle = fg;
  ctx.font = "bold 46px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 50);
  return new THREE.CanvasTexture(c);
}

function requestRender() {
  needsRender = true;
  if (!animFrameId && state.webglOk) {
    animFrameId = requestAnimationFrame(renderTick);
  }
}

function initThree() {
  if (!window.THREE) return false;
  const canvas = $("canvas3d");
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: state.quality === "std",
      alpha: true,
      powerPreference: "low-power"
    });
  } catch (err) {
    return false;
  }

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf8f0e7);
  scene.fog = new THREE.Fog(0xf8f0e7, 36, 72);

  camera = new THREE.PerspectiveCamera(42, 1, 0.2, 120);
  raycaster = new THREE.Raycaster();
  pointer = new THREE.Vector2();

  const hemi = new THREE.HemisphereLight(0xfffaf4, 0xc9b9a6, 0.96);
  hemi.position.set(0, 20, 0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0df, 0.72);
  sun.position.set(14, 24, 18);
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xfbe5d0, 0.34);
  fill.position.set(-14, 10, -10);
  scene.add(fill);

  initSharedTextures();
  rootGroup = new THREE.Group();
  scene.add(rootGroup);

  applyQualitySettings();
  handleResize();
  bindCanvasEvents(canvas);

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    state.webglOk = false;
    setMode("2d");
    showToast("3D paused by device memory — switched to lightweight 2D floor plan.");
  });

  state.webglOk = true;
  return true;
}

function applyQualitySettings() {
  if (!renderer) return;
  const dpr = state.quality === "std" ? Math.min(window.devicePixelRatio || 1, 1.75) : 1;
  renderer.setPixelRatio(dpr);
  handleResize();
  requestRender();
}

function handleResize() {
  if (!renderer || !camera) return;
  const vp = $("viewport");
  const w = vp.clientWidth || 320;
  const h = vp.clientHeight || 400;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  requestRender();
}

function box(w, h, d, mat, x = 0, y = 0, z = 0, parent = null) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}

function cyl(rt, rb, h, seg, mat, x = 0, y = 0, z = 0, parent = null) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}

function disposeGroup(grp) {
  if (!grp) return;
  grp.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
      else o.material.dispose();
    }
  });
}

function buildPropertyScene() {
  if (!state.webglOk) return;
  if (buildingGroup) {
    rootGroup.remove(buildingGroup);
    disposeGroup(buildingGroup);
  }
  buildingGroup = new THREE.Group();
  rootGroup.add(buildingGroup);
  roomMeshes = [];
  labelAnchors = [];
  $("labelsLayer").innerHTML = "";

  const prop = getProp();
  const { w: W, d: D, floorH: FH } = prop.footprint;
  const st = prop.style;

  const matWall = new THREE.MeshLambertMaterial({ color: st.wall });
  const matInnerWall = new THREE.MeshLambertMaterial({ color: 0xfffaf5 });
  const matTrim = new THREE.MeshLambertMaterial({ color: st.trim });
  const matAccent = new THREE.MeshLambertMaterial({ color: st.accent });
  const matWood = new THREE.MeshLambertMaterial({ map: textures.wood, color: st.wood });
  const matRoof = new THREE.MeshLambertMaterial({ color: st.roof });
  const matGlass = new THREE.MeshLambertMaterial({ color: 0xebd7c5, transparent: true, opacity: 0.45 });
  const matDark = new THREE.MeshLambertMaterial({ color: 0x4c3f39 });
  const matGrass = new THREE.MeshLambertMaterial({ color: 0xc2ccb3 });
  const matSidewalk = new THREE.MeshLambertMaterial({ color: 0xeee5db });
  const matRoad = new THREE.MeshLambertMaterial({ map: textures.road });
  const matTile = new THREE.MeshLambertMaterial({ map: textures.tile });
  const matGymFloor = new THREE.MeshLambertMaterial({ map: textures.gym });

  // Ground, lawn, contact shadow, carport, sidewalk, road
  box(38, 0.2, 34, matGrass, 0, -0.15, 1.5, buildingGroup);
  box(W + 2.4, 0.02, D + 4.4, new THREE.MeshBasicMaterial({ color: 0x765e4d, transparent: true, opacity: 0.12 }), 0.2, -0.02, 1.0, buildingGroup);
  box(W + 1.2, 0.06, 4.4, new THREE.MeshLambertMaterial({ color: 0xe7dcd0 }), 0, 0.0, D / 2 + 2.1, buildingGroup);
  box(36, 0.08, 1.4, matSidewalk, 0, 0.01, D / 2 + 4.9, buildingGroup);
  box(38, 0.04, 4.4, matRoad, 0, -0.03, D / 2 + 7.8, buildingGroup);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf7efe6 });
  for (let i = -14; i <= 14; i += 4.5) {
    box(2.0, 0.05, 0.18, lineMat, i, -0.01, D / 2 + 7.8, buildingGroup);
  }

  // Soft muted sage trees
  const treeCoords = [[-W / 2 - 2.3, D / 2 - 0.5], [W / 2 + 2.2, D / 2 + 0.2], [-W / 2 - 2.0, -D / 2 + 1.2]];
  treeCoords.forEach(([tx, tz]) => {
    cyl(0.18, 0.24, 1.9, 6, new THREE.MeshLambertMaterial({ color: 0x8d7059 }), tx, 0.95, tz, buildingGroup);
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), new THREE.MeshLambertMaterial({ color: 0x8ca27e }));
    leaf.position.set(tx, 2.35, tz);
    buildingGroup.add(leaf);
  });

  // Perimeter fence & gate
  box(3.4, 1.2, 0.18, matWall, -W / 2 + 1.1, 0.6, D / 2 + 4.1, buildingGroup);
  box(3.4, 1.2, 0.18, matWall, W / 2 - 1.1, 0.6, D / 2 + 4.1, buildingGroup);
  for (let gx = -2.2; gx <= 2.2; gx += 0.42) {
    box(0.1, 1.15, 0.08, matTrim, gx, 0.6, D / 2 + 4.1, buildingGroup);
  }
  box(4.8, 0.1, 0.12, matTrim, 0, 1.15, D / 2 + 4.1, buildingGroup);

  // Parked motorbikes (pastel peach & soft sage)
  function addScooter(sx, sz, color) {
    const g = new THREE.Group();
    const body = new THREE.MeshLambertMaterial({ color });
    const tire = new THREE.MeshLambertMaterial({ color: 0x3b3330 });
    box(0.45, 0.55, 1.25, body, 0, 0.48, 0, g);
    box(0.42, 0.12, 0.72, matDark, 0, 0.78, -0.1, g);
    box(0.42, 0.62, 0.18, body, 0, 0.76, 0.52, g);
    box(0.75, 0.06, 0.06, matTrim, 0, 1.08, 0.48, g);
    cyl(0.24, 0.24, 0.16, 8, tire, 0, 0.24, 0.46, g).rotation.z = Math.PI / 2;
    cyl(0.24, 0.24, 0.16, 8, tire, 0, 0.24, -0.46, g).rotation.z = Math.PI / 2;
    g.position.set(sx, 0, sz);
    g.rotation.y = 0.12;
    buildingGroup.add(g);
  }
  addScooter(2.3, D / 2 + 2.0, 0xe49d72);
  addScooter(3.5, D / 2 + 2.1, 0x8ea088);

  // Floors
  floorGroups[1] = new THREE.Group();
  floorGroups[2] = new THREE.Group();
  buildingGroup.add(floorGroups[1]);
  buildingGroup.add(floorGroups[2]);

  box(W, 0.18, D, matTile, 0, 0.09, 0, floorGroups[1]);
  box(W, 0.18, D, matTile, 0, FH + 0.09, 0, floorGroups[2]);

  const backH = FH - 0.1;
  box(W, backH, 0.22, matWall, 0, 0.18 + backH / 2, -D / 2 + 0.11, floorGroups[1]);
  box(0.22, backH, D, matWall, -W / 2 + 0.11, 0.18 + backH / 2, 0, floorGroups[1]);
  box(0.22, backH, D, matWall, W / 2 - 0.11, 0.18 + backH / 2, 0, floorGroups[1]);

  box(W, backH, 0.22, matWall, 0, FH + 0.18 + backH / 2, -D / 2 + 0.11, floorGroups[2]);
  box(0.22, backH, D, matWall, -W / 2 + 0.11, FH + 0.18 + backH / 2, 0, floorGroups[2]);
  box(0.22, backH, D, matWall, W / 2 - 0.11, FH + 0.18 + backH / 2, 0, floorGroups[2]);

  // Stairs
  const stairX = W / 2 - 1.15;
  for (let s = 0; s < 10; s++) {
    box(1.3, 0.22, 0.42, matWood, stairX, 0.25 + s * 0.30, 3.0 - s * 0.38, floorGroups[1]);
  }

  // Rooms & facilities
  prop.rooms.forEach((room) => {
    const grp = floorGroups[room.floor];
    const baseY = (room.floor - 1) * FH + 0.18;

    let padColor = 0xfbe5d2;
    if (room.status === "occupied") padColor = 0xe8e1dc;
    if (room.status === "facility") padColor = room.isGym ? 0x4c433f : 0xf4ede4;

    const padMat = room.isGym ? matGymFloor.clone() : new THREE.MeshLambertMaterial({ color: padColor });
    const pad = box(room.w - 0.16, 0.05, room.d - 0.16, padMat, room.x, baseY + 0.03, room.z, grp);
    pad.userData = { roomId: room.id };
    roomMeshes.push(pad);

    const borderColor = room.status === "available" ? 0xdc8b5e : room.status === "occupied" ? 0x998980 : (room.isGym ? 0xd4a46a : 0xbca795);
    const rimMat = new THREE.MeshBasicMaterial({ color: borderColor });
    box(room.w, 0.07, 0.1, rimMat, room.x, baseY + 0.05, room.z + room.d / 2 - 0.05, grp);
    box(room.w, 0.07, 0.1, rimMat, room.x, baseY + 0.05, room.z - room.d / 2 + 0.05, grp);
    box(0.1, 0.07, room.d, rimMat, room.x - room.w / 2 + 0.05, baseY + 0.05, room.z, grp);
    box(0.1, 0.07, room.d, rimMat, room.x + room.w / 2 - 0.05, baseY + 0.05, room.z, grp);

    const pwH = room.isLobby ? 0.45 : 1.55;
    box(room.w, pwH, 0.12, matInnerWall, room.x, baseY + pwH / 2, room.z - room.d / 2, grp);
    box(0.12, pwH, room.d, matInnerWall, room.x - room.w / 2, baseY + pwH / 2, room.z, grp);
    box(0.12, pwH, room.d, matInnerWall, room.x + room.w / 2, baseY + pwH / 2, room.z, grp);

    const hit = box(room.w - 0.1, 1.4, room.d - 0.1, new THREE.MeshBasicMaterial({ visible: false }), room.x, baseY + 0.72, room.z, grp);
    hit.userData = { roomId: room.id };
    roomMeshes.push(hit);

    const selGlow = box(
      room.w - 0.08, 0.09, room.d - 0.08,
      new THREE.MeshBasicMaterial({ color: 0xea9a6c, transparent: true, opacity: 0.36 }),
      room.x, baseY + 0.08, room.z, grp
    );
    selGlow.visible = false;
    selGlow.userData = { isHighlight: true, roomId: room.id };
    roomMeshes.push(selGlow);

    if (room.isGym) {
      const steel = new THREE.MeshLambertMaterial({ color: 0x3b3330 });
      const plate = new THREE.MeshLambertMaterial({ color: 0xdca56c });
      box(0.1, 2.0, 0.1, steel, room.x - 2.1, baseY + 1.0, room.z - 1.2, grp);
      box(0.1, 2.0, 0.1, steel, room.x - 0.9, baseY + 1.0, room.z - 1.2, grp);
      box(1.3, 0.1, 0.1, steel, room.x - 1.5, baseY + 1.95, room.z - 1.2, grp);
      cyl(0.03, 0.03, 2.0, 6, new THREE.MeshLambertMaterial({ color: 0xc2b5aa }), room.x - 1.5, baseY + 1.15, room.z - 1.0, grp).rotation.z = Math.PI / 2;
      cyl(0.24, 0.24, 0.08, 10, plate, room.x - 2.35, baseY + 1.15, room.z - 1.0, grp).rotation.z = Math.PI / 2;
      cyl(0.24, 0.24, 0.08, 10, plate, room.x - 0.65, baseY + 1.15, room.z - 1.0, grp).rotation.z = Math.PI / 2;
      box(0.45, 0.12, 1.3, matDark, room.x - 1.5, baseY + 0.45, room.z + 0.2, grp);
      box(0.12, 0.42, 0.9, steel, room.x - 1.5, baseY + 0.22, room.z + 0.2, grp);
      box(1.6, 0.55, 0.42, steel, room.x + 1.0, baseY + 0.28, room.z - 1.2, grp);
      for (let d = -0.55; d <= 0.55; d += 0.36) {
        box(0.22, 0.16, 0.28, plate, room.x + 1.0 + d, baseY + 0.62, room.z - 1.2, grp);
      }
      box(0.82, 0.16, 1.75, matDark, room.x + 2.0, baseY + 0.14, room.z + 0.5, grp);
      box(0.08, 1.15, 0.08, steel, room.x + 1.65, baseY + 0.68, room.z - 0.15, grp);
      box(0.08, 1.15, 0.08, steel, room.x + 2.35, baseY + 0.68, room.z - 0.15, grp);
      box(0.82, 0.22, 0.28, steel, room.x + 2.0, baseY + 1.2, room.z - 0.18, grp);
      box(0.95, 0.32, 0.22, new THREE.MeshLambertMaterial({ color: 0xfffaf5 }), room.x + 0.3, baseY + 1.35, room.z - room.d / 2 + 0.18, grp);
    } else if (room.isLobby) {
      box(0.82, 1.5, 0.72, new THREE.MeshLambertMaterial({ color: 0xefe3d7 }), room.x - 2.6, baseY + 0.76, room.z - 1.0, grp);
      box(0.72, 0.9, 0.72, new THREE.MeshLambertMaterial({ color: 0xfffaf5 }), room.x - 1.6, baseY + 0.46, room.z - 1.0, grp);
      cyl(0.22, 0.22, 0.06, 10, matTrim, room.x - 1.6, baseY + 0.48, room.z - 0.62, grp).rotation.x = Math.PI / 2;
      box(2.1, 0.4, 0.85, matAccent, room.x + 1.2, baseY + 0.24, room.z + 0.4, grp);
      box(2.1, 0.65, 0.2, matAccent, room.x + 1.2, baseY + 0.56, room.z + 0.75, grp);
    } else {
      const bedW = Math.min(1.35, room.w * 0.4);
      const bedD = Math.min(1.95, room.d * 0.56);
      const bedX = room.x - room.w / 2 + bedW / 2 + 0.24;
      const bedZ = room.z - room.d / 2 + bedD / 2 + 0.25;
      box(bedW, 0.38, bedD, matWood, bedX, baseY + 0.22, bedZ, grp);
      box(bedW - 0.08, 0.2, bedD - 0.1, new THREE.MeshLambertMaterial({ color: 0xfffaf5 }), bedX, baseY + 0.45, bedZ, grp);
      const sheetColor = room.status === "available" ? 0xe59a70 : 0x9e8f86;
      box(bedW - 0.06, 0.1, bedD * 0.58, new THREE.MeshLambertMaterial({ color: sheetColor }), bedX, baseY + 0.52, bedZ + bedD * 0.18, grp);
      box(bedW * 0.55, 0.12, 0.34, new THREE.MeshLambertMaterial({ color: 0xf6eee6 }), bedX, baseY + 0.57, bedZ - bedD * 0.33, grp);

      const wX = room.x + room.w / 2 - 0.48;
      const wZ = room.z - room.d / 2 + 0.42;
      box(0.68, 1.38, 0.52, matWood, wX, baseY + 0.72, wZ, grp);

      const dX = room.x + room.w / 2 - 0.55;
      const dZ = room.z + room.d / 2 - 0.9;
      box(0.62, 0.07, 1.05, new THREE.MeshLambertMaterial({ color: 0xebdccb }), dX, baseY + 0.72, dZ, grp);
      box(0.06, 0.7, 0.95, matTrim, dX + 0.24, baseY + 0.36, dZ, grp);
      box(0.38, 0.42, 0.38, matTrim, dX - 0.55, baseY + 0.24, dZ, grp);

      box(0.9, 0.9, 0.08, new THREE.MeshLambertMaterial({ color: 0xe3d8cd }), room.x - room.w / 2 + 0.52, baseY + 0.48, room.z + room.d / 2 - 1.0, grp);
      box(0.4, 0.42, 0.52, new THREE.MeshLambertMaterial({ color: 0xfffaf5 }), room.x - room.w / 2 + 0.42, baseY + 0.24, room.z + room.d / 2 - 0.45, grp);

      if (room.hasAC) {
        box(0.75, 0.26, 0.18, new THREE.MeshLambertMaterial({ color: 0xfffaf5 }), room.x, baseY + 1.3, room.z - room.d / 2 + 0.15, grp);
      }
    }

    const lbl = document.createElement("button");
    lbl.type = "button";
    lbl.className = `room-label ${room.status}`;
    lbl.innerHTML = `${room.code}${room.status === "facility" ? "" : `<span class="sub">${room.status === "available" ? Math.round(room.price / 1000) + "rb" : "Full"}</span>`}`;
    lbl.addEventListener("click", (e) => {
      e.stopPropagation();
      selectRoom(room.id, true);
    });
    $("labelsLayer").appendChild(lbl);
    labelAnchors.push({ room, pos: new THREE.Vector3(room.x, baseY + 1.72, room.z), el: lbl });
  });

  // Exterior facade
  facadeGroup = new THREE.Group();
  buildingGroup.add(facadeGroup);
  const totalH = FH * 2;
  box(W, FH, 0.26, matWall, 0, FH / 2 + 0.05, D / 2, facadeGroup);
  box(W, FH, 0.26, matWall, 0, FH + FH / 2 + 0.05, D / 2, facadeGroup);
  box(0.24, totalH, D, matWall, -W / 2, totalH / 2 + 0.05, 0, facadeGroup);
  box(0.24, totalH, D, matWall, W / 2, totalH / 2 + 0.05, 0, facadeGroup);

  box(W + 0.8, 0.24, 3.3, matTrim, 0, FH + 0.05, D / 2 + 1.65, facadeGroup);
  box(0.22, FH, 0.22, matTrim, -W / 2 + 0.3, FH / 2, D / 2 + 3.05, facadeGroup);
  box(0.22, FH, 0.22, matTrim, W / 2 - 0.3, FH / 2, D / 2 + 3.05, facadeGroup);

  if (prop.id === "kos2") {
    box(5.8, 2.35, 0.14, matGlass, -2.0, 1.25, D / 2 + 0.12, facadeGroup);
    box(6.0, 0.14, 0.22, matTrim, -2.0, 2.45, D / 2 + 0.12, facadeGroup);
    box(0.14, 2.4, 0.22, matTrim, -2.0, 1.25, D / 2 + 0.12, facadeGroup);
    box(5.4, 2.1, 0.08, new THREE.MeshBasicMaterial({ color: 0xfbe5c2, transparent: true, opacity: 0.3 }), -2.0, 1.2, D / 2 + 0.08, facadeGroup);
    box(1.3, 2.35, 0.18, matWood, 3.6, 1.22, D / 2 + 0.12, facadeGroup);
  } else {
    box(1.5, 2.35, 0.18, matWood, -3.5, 1.22, D / 2 + 0.12, facadeGroup);
    box(2.1, 1.35, 0.14, matGlass, 0.2, 1.45, D / 2 + 0.12, facadeGroup);
    box(2.1, 1.35, 0.14, matGlass, 3.4, 1.45, D / 2 + 0.12, facadeGroup);
  }

  box(W - 0.6, 0.18, 1.5, matTrim, 0, FH + 0.12, D / 2 + 0.72, facadeGroup);
  box(W - 0.8, 1.0, 0.08, matGlass, 0, FH + 0.68, D / 2 + 1.42, facadeGroup);
  box(W - 0.6, 0.08, 0.12, matTrim, 0, FH + 1.2, D / 2 + 1.42, facadeGroup);
  for (let i = 0; i < 6; i++) {
    box(0.14, FH - 0.35, 0.24, matWood, -W / 2 + 0.9 + i * 0.45, FH + FH / 2, D / 2 + 0.18, facadeGroup);
  }
  box(2.2, 1.45, 0.14, matGlass, 0.2, FH + 1.6, D / 2 + 0.12, facadeGroup);
  box(2.2, 1.45, 0.14, matGlass, 3.6, FH + 1.6, D / 2 + 0.12, facadeGroup);

  const signTex = makeSignTexture(prop.signText, prop.id === "kos2" ? "#5d4b42" : "#dd9469", "#fffaf5");
  box(3.0, 1.1, 0.18, new THREE.MeshBasicMaterial({ map: signTex }), -W / 2 + 1.9, FH + 2.25, D / 2 + 0.24, facadeGroup);

  roofGroup = new THREE.Group();
  buildingGroup.add(roofGroup);
  box(W + 1.1, 0.42, D + 1.1, matRoof, 0, totalH + 0.22, 0, roofGroup);
  box(W + 0.9, 0.55, 0.28, matAccent, 0, totalH + 0.62, D / 2 + 0.35, roofGroup);
  cyl(0.65, 0.65, 1.2, 10, new THREE.MeshLambertMaterial({ color: 0xeba172 }), W / 2 - 2.0, totalH + 1.0, -D / 2 + 1.6, roofGroup);

  applyVisibilityAndHighlights();
  applyStageCamera(state.stage, false);
}

function applyVisibilityAndHighlights() {
  if (!state.webglOk || !buildingGroup) return;
  const inBuilding = state.stage === "building";
  facadeGroup.visible = inBuilding;
  roofGroup.visible = inBuilding;

  if (inBuilding) {
    floorGroups[1].visible = true;
    floorGroups[2].visible = true;
  } else {
    floorGroups[1].visible = state.floor === "all" || state.floor === "1";
    floorGroups[2].visible = state.floor === "all" || state.floor === "2";
  }

  roomMeshes.forEach(m => {
    if (m.userData && m.userData.isHighlight) {
      m.visible = !inBuilding && m.userData.roomId === state.selectedRoomId;
    }
  });

  labelAnchors.forEach(({ room, el }) => {
    if (inBuilding) { el.style.display = "none"; return; }
    const floorMatch = state.floor === "all" || String(room.floor) === state.floor;
    const availMatch = !state.availableOnly || room.status === "available";
    if (!floorMatch || !availMatch) { el.style.display = "none"; return; }
    el.classList.toggle("selected", room.id === state.selectedRoomId);
    el.style.display = "block";
  });

  requestRender();
}

function tweenOrbitTo(theta, phi, radius, lx, ly, lz, instant = false) {
  if (instant) {
    camTween = null;
    orbit.theta = orbit.targetTheta = theta;
    orbit.phi = orbit.targetPhi = phi;
    orbit.radius = orbit.targetRadius = radius;
    orbit.look.x = orbit.targetLook.x = lx;
    orbit.look.y = orbit.targetLook.y = ly;
    orbit.look.z = orbit.targetLook.z = lz;
    requestRender();
    return;
  }
  camTween = {
    t0: performance.now(),
    dur: 650,
    from: { theta: orbit.theta, phi: orbit.phi, radius: orbit.radius, lx: orbit.look.x, ly: orbit.look.y, lz: orbit.look.z },
    to: { theta, phi, radius, lx, ly, lz }
  };
  orbit.targetTheta = theta;
  orbit.targetPhi = phi;
  orbit.targetRadius = radius;
  orbit.targetLook = { x: lx, y: ly, z: lz };
  requestRender();
}

function applyStageCamera(stage, animate = true) {
  if (!state.webglOk) return;
  const prop = getProp();
  const isMobile = window.innerWidth < 860;
  if (stage === "building") {
    tweenOrbitTo(0.46, 1.24, isMobile ? 28 : 23, 0, 2.8, 1.2, !animate);
  } else if (stage === "inside") {
    const focusY = state.floor === "2" ? prop.footprint.floorH + 1.0 : state.floor === "1" ? 1.1 : 2.3;
    tweenOrbitTo(0.58, 0.88, isMobile ? 24 : 19, 0, focusY, 0, !animate);
  } else if (stage === "room") {
    const room = getRoom(state.selectedRoomId) || prop.rooms.find(r => r.status === "available") || prop.rooms[0];
    if (room) {
      const baseY = (room.floor - 1) * prop.footprint.floorH + 0.9;
      tweenOrbitTo(0.32, 0.96, isMobile ? 9.8 : 8.2, room.x, baseY, room.z, !animate);
    }
  }
}

function updateCameraFromOrbit() {
  const sinPhi = Math.sin(orbit.phi);
  camera.position.set(
    orbit.look.x + orbit.radius * sinPhi * Math.sin(orbit.theta),
    orbit.look.y + orbit.radius * Math.cos(orbit.phi),
    orbit.look.z + orbit.radius * sinPhi * Math.cos(orbit.theta)
  );
  camera.lookAt(orbit.look.x, orbit.look.y, orbit.look.z);
}

function updateProjectedLabels() {
  if (state.stage === "building" || state.mode !== "3d") return;
  const vp = $("viewport");
  const w = vp.clientWidth, h = vp.clientHeight;
  const v = new THREE.Vector3();
  labelAnchors.forEach(({ pos, el }) => {
    if (el.style.display === "none") return;
    v.copy(pos).project(camera);
    if (v.z > 1 || v.z < -1) { el.style.opacity = "0"; return; }
    el.style.opacity = "1";
    el.style.left = ((v.x * 0.5 + 0.5) * w) + "px";
    el.style.top = ((-v.y * 0.5 + 0.5) * h) + "px";
  });
}

function renderTick(now) {
  animFrameId = null;
  let keepGoing = false;

  if (camTween) {
    const raw = Math.min(1, (now - camTween.t0) / camTween.dur);
    const k = 1 - Math.pow(1 - raw, 3);
    orbit.theta = camTween.from.theta + (camTween.to.theta - camTween.from.theta) * k;
    orbit.phi = camTween.from.phi + (camTween.to.phi - camTween.from.phi) * k;
    orbit.radius = camTween.from.radius + (camTween.to.radius - camTween.from.radius) * k;
    orbit.look.x = camTween.from.lx + (camTween.to.lx - camTween.from.lx) * k;
    orbit.look.y = camTween.from.ly + (camTween.to.ly - camTween.from.ly) * k;
    orbit.look.z = camTween.from.lz + (camTween.to.lz - camTween.from.lz) * k;
    if (raw >= 1) camTween = null;
    else keepGoing = true;
    needsRender = true;
  } else {
    const d = 0.22;
    const delta = Math.abs(orbit.targetTheta - orbit.theta) + Math.abs(orbit.targetPhi - orbit.phi) + Math.abs(orbit.targetRadius - orbit.radius);
    if (delta > 0.002) {
      orbit.theta += (orbit.targetTheta - orbit.theta) * d;
      orbit.phi += (orbit.targetPhi - orbit.phi) * d;
      orbit.radius += (orbit.targetRadius - orbit.radius) * d;
      keepGoing = true;
      needsRender = true;
    }
  }

  if (needsRender && state.webglOk && state.mode === "3d") {
    updateCameraFromOrbit();
    renderer.render(scene, camera);
    updateProjectedLabels();
    needsRender = false;
  }

  if (keepGoing) animFrameId = requestAnimationFrame(renderTick);
}

function bindCanvasEvents(canvas) {
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    camTween = null;
    stopWalkTour();
    orbit.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (orbit.pointers.size === 1) {
      orbit.dragging = true;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.movedDist = 0;
    } else if (orbit.pointers.size === 2) {
      const pts = [...orbit.pointers.values()];
      orbit.lastDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!orbit.pointers.has(e.pointerId)) return;
    orbit.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (orbit.pointers.size === 1 && orbit.dragging) {
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      orbit.movedDist += Math.abs(dx) + Math.abs(dy);
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.targetTheta -= dx * 0.0075;
      orbit.targetPhi = Math.max(0.32, Math.min(1.48, orbit.targetPhi - dy * 0.0075));
      requestRender();
    } else if (orbit.pointers.size === 2) {
      const pts = [...orbit.pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const diff = orbit.lastDist - dist;
      orbit.lastDist = dist;
      orbit.targetRadius = Math.max(5.5, Math.min(36, orbit.targetRadius + diff * 0.055));
      requestRender();
    }
  });

  const endPtr = (e) => {
    const wasTap = orbit.pointers.size === 1 && orbit.movedDist < 7;
    orbit.pointers.delete(e.pointerId);
    if (orbit.pointers.size === 0) orbit.dragging = false;
    if (wasTap) handleCanvasTap(e.clientX, e.clientY);
  };
  canvas.addEventListener("pointerup", endPtr);
  canvas.addEventListener("pointercancel", endPtr);

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    camTween = null;
    orbit.targetRadius = Math.max(5.5, Math.min(36, orbit.targetRadius + e.deltaY * 0.015));
    requestRender();
  }, { passive: false });
}

function handleCanvasTap(clientX, clientY) {
  if (!state.webglOk) return;
  if (state.stage === "building") { setStage("inside"); return; }
  const rect = $("canvas3d").getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(roomMeshes.filter(m => !m.userData.isHighlight && m.parent.visible), false);
  if (hits.length > 0 && hits[0].object.userData.roomId) {
    selectRoom(hits[0].object.userData.roomId, true);
  }
}

/* 2D SVG Blueprint Fallback */
function render2DPlan() {
  const wrap = $("plan2dWrap");
  const prop = getProp();
  const floors = state.floor === "all" ? [2, 1] : [Number(state.floor)];
  const { w: W, d: D } = prop.footprint;
  const pad = 1.0;

  wrap.innerHTML = floors.map(f => {
    const rooms = prop.rooms.filter(r => r.floor === f);
    const rects = rooms.map(r => {
      const hidden = state.availableOnly && r.status !== "available";
      const rx = (r.x - r.w / 2 + W / 2 + pad).toFixed(2);
      const ry = (r.z - r.d / 2 + D / 2 + pad).toFixed(2);
      const sel = r.id === state.selectedRoomId;
      const fill = r.status === "available" ? "#fde7d6" : r.status === "occupied" ? "#ede7e2" : (r.isGym ? "#f9ecd2" : "#f6eee6");
      const stroke = sel ? "#352822" : r.status === "available" ? "#d88456" : r.status === "occupied" ? "#94847b" : "#c59150";
      const subText = r.status === "facility" ? (r.isGym ? "Fitness Studio" : "Shared") : r.status === "available" ? fmtIDR(r.price) : "Occupied";
      return `
        <g class="plan-room" data-room="${r.id}" style="opacity:${hidden ? 0.25 : 1}">
          <rect x="${rx}" y="${ry}" width="${r.w}" height="${r.d}" rx="0.28" fill="${fill}" stroke="${stroke}" stroke-width="${sel ? 0.2 : 0.1}" />
          <text x="${(r.x + W / 2 + pad).toFixed(2)}" y="${(r.z + D / 2 + pad - 0.15).toFixed(2)}" text-anchor="middle" font-size="0.62" font-weight="700" fill="#352822">${r.code}</text>
          <text x="${(r.x + W / 2 + pad).toFixed(2)}" y="${(r.z + D / 2 + pad + 0.48).toFixed(2)}" text-anchor="middle" font-size="0.38" font-weight="600" fill="#6e594d">${subText}</text>
        </g>`;
    }).join("");

    return `
      <div class="plan-floor-card">
        <div class="plan-floor-head">
          <span>${prop.shortName} · Floor ${f}</span>
          <span style="font-size:11px;color:#6e594d;">${f === 1 ? "Front Entrance ↓" : "Balcony Front ↓"}</span>
        </div>
        <svg class="plan-svg" viewBox="0 0 ${(W + pad * 2).toFixed(1)} ${(D + pad * 2).toFixed(1)}" role="img" aria-label="Floor ${f} Blueprint">
          <rect x="${pad}" y="${pad}" width="${W}" height="${D}" rx="0.35" fill="#fffaf5" stroke="#d9c4b1" stroke-width="0.14" stroke-dasharray="0.3 0.2" />
          ${rects}
        </svg>
      </div>`;
  }).join("");

  wrap.querySelectorAll(".plan-room").forEach(el => {
    el.addEventListener("click", () => selectRoom(el.dataset.room, true));
  });
}

/* Info Sheet */
function renderSheet() {
  const prop = getProp();
  const room = state.selectedRoomId ? getRoom(state.selectedRoomId) : null;
  const content = $("sheetContent");
  const footer = $("sheetFooter");
  const availCount = prop.rooms.filter(r => r.status === "available").length;
  const totalRentable = prop.rooms.filter(r => r.status !== "facility").length;

  if (room) {
    const badgeClass = room.status === "available" ? "badge-available" : room.status === "occupied" ? "badge-occupied" : "badge-facility";
    const statusText = room.status === "available" ? "Available (Sample)" : room.status === "occupied" ? "Occupied (Sample)" : "Facility";
    content.innerHTML = `
      <div class="badge-row">
        <span class="badge ${badgeClass}">${statusText}</span>
        <span class="badge badge-sample">Floor ${room.floor} · ${room.type}</span>
      </div>
      <div>
        <h2 class="sheet-title">${room.label}</h2>
        <p class="sheet-addr">${prop.name}</p>
      </div>
      ${room.status !== "facility" ? `
      <div class="price-box">
        <div>
          <div class="price-main">${fmtIDR(room.price)}</div>
          <div class="price-unit">per month · editable sample price</div>
        </div>
        <div style="text-align:right;font-size:11px;font-weight:700;color:#6e594d;">${room.size}</div>
      </div>` : `
      <div class="price-box" style="background:#fbf2e1;border-color:#edd7b0;">
        <div>
          <div class="price-main" style="color:#6f523b;font-size:16px;">${room.isGym ? "Included Private Gym" : "Shared Building Area"}</div>
          <div class="price-unit">${room.size}</div>
        </div>
      </div>`}
      <p style="margin:0;font-size:12.5px;color:#544035;">${room.note}</p>
      <div class="section-title">${room.isGym ? "Equipment & Details" : "Room Amenities"}</div>
      <div class="amenity-list">${room.amenities.map(a => `<span class="amenity">${a}</span>`).join("")}</div>
      <div class="link-row">
        <a class="ext-link" href="${prop.mapsUrl}" target="_blank" rel="noopener">Google Maps</a>
        <a class="ext-link" href="${DATA.instagramUrl}" target="_blank" rel="noopener">Instagram</a>
      </div>
      ${DATA.showDraftBanner ? `<div class="info-note">Before publishing, edit this room's price, size &amp; status in <code>DATA.properties.${prop.id}.rooms</code> inside <code>data.js</code>.</div>` : ""}
    `;
    footer.innerHTML = `
      <div class="nav-pair">
        <button id="btnPrevRoom" type="button">← Prev Room</button>
        <button id="btnNextRoom" type="button">Next Room →</button>
      </div>
      <a class="btn-wa" href="${waLink(prop, room)}" target="_blank" rel="noopener">WhatsApp Admin (${prop.phoneLabel.split(" ")[0]})</a>
    `;
    $("btnPrevRoom").onclick = () => stepRoom(-1);
    $("btnNextRoom").onclick = () => stepRoom(1);
  } else {
    const rooms = getRoomsFiltered();
    content.innerHTML = `
      <div class="badge-row">
        <span class="badge badge-rating">★ ${prop.rating}</span>
        <span class="badge badge-available">${availCount} / ${totalRentable} Available (Sample)</span>
      </div>
      <div>
        <h2 class="sheet-title">${prop.name}</h2>
        <p class="sheet-addr">${prop.address}</p>
      </div>
      <div class="meta-grid">
        <div class="meta-item">
          <div class="meta-label">WhatsApp / Phone</div>
          <div class="meta-val">${prop.phoneLabel}</div>
        </div>
        <div class="meta-item">
          <div class="meta-label">Listed Hours</div>
          <div class="meta-val" style="font-size:11px;">${prop.hours}</div>
        </div>
      </div>
      <div class="legend">
        <span><span class="chip-dot" style="background:#e2966a"></span>Available</span>
        <span><span class="chip-dot" style="background:#94847b"></span>Occupied</span>
        <span><span class="chip-dot" style="background:#d9a46c"></span>Facility / Gym</span>
      </div>
      <div class="section-title">Building Facilities</div>
      <div class="amenity-list">${prop.sharedFacilities.map(f => `<span class="amenity">${f}</span>`).join("")}</div>
      <div class="section-title">Tap Any Room to Zoom Inside</div>
      <div class="room-list">
        ${rooms.map(r => `
          <button class="room-row ${r.id === state.selectedRoomId ? "selected" : ""}" data-rid="${r.id}" type="button">
            <div>
              <div class="room-row-title">${r.label} <span style="font-weight:500;color:#6e594d;font-size:11px;">· F${r.floor}</span></div>
              <div class="room-row-sub">${r.type} · ${r.size}</div>
            </div>
            <div class="room-row-price" style="color:${r.status === "occupied" ? "#6e594d" : r.status === "facility" ? "#6f523b" : "#a8552d"}">
              ${r.status === "facility" ? (r.isGym ? "GYM" : "Area") : r.status === "occupied" ? "Full" : fmtIDR(r.price)}
            </div>
          </button>`).join("")}
      </div>
      <div class="link-row">
        <a class="ext-link" href="${prop.mapsUrl}" target="_blank" rel="noopener">Google Maps</a>
        <a class="ext-link" href="locations.html">Branch Details</a>
      </div>
    `;
    content.querySelectorAll(".room-row").forEach(btn => {
      btn.addEventListener("click", () => selectRoom(btn.dataset.rid, true));
    });
    footer.innerHTML = `
      <a class="btn-wa" href="${waLink(prop, null)}" target="_blank" rel="noopener">Chat Admin on WhatsApp</a>
    `;
  }
}

function updateControlsUI() {
  document.querySelectorAll(".prop-tab").forEach(b => b.classList.toggle("active", b.dataset.prop === state.propId));
  document.querySelectorAll(".step-btn").forEach(b => b.classList.toggle("active", b.dataset.stage === state.stage));
  document.querySelectorAll("#floorControls .chip").forEach(b => b.classList.toggle("active", b.dataset.floor === state.floor));
  $("btnAvailOnly").classList.toggle("filter-on", state.availableOnly);
  $("btnMode3D").classList.toggle("active", state.mode === "3d");
  $("btnMode2D").classList.toggle("active", state.mode === "2d");
  $("btnQLite").classList.toggle("active", state.quality === "lite");
  $("btnQStd").classList.toggle("active", state.quality === "std");

  const mainCta = $("btnMainCta");
  const backBtn = $("btnBackStage");
  if (state.stage === "building") {
    mainCta.textContent = "Enter Building →";
    backBtn.style.display = "none";
    $("hudControls").style.display = "none";
  } else if (state.stage === "inside") {
    mainCta.textContent = "Inspect Room →";
    backBtn.style.display = "inline-flex";
    backBtn.textContent = "← Exterior";
    $("hudControls").style.display = "flex";
  } else {
    mainCta.textContent = "Next Room →";
    backBtn.style.display = "inline-flex";
    backBtn.textContent = "← Inside View";
    $("hudControls").style.display = "flex";
  }

  $("sheet").classList.toggle("collapsed", state.sheetCollapsed);
  $("plan2d").classList.toggle("visible", state.mode === "2d");
  $("labelsLayer").style.display = state.mode === "3d" ? "block" : "none";
}

function selectProperty(propId) {
  stopWalkTour();
  state.propId = propId;
  state.stage = "building";
  state.floor = "all";
  state.selectedRoomId = null;
  state.sheetCollapsed = true;
  if (state.webglOk) buildPropertyScene();
  render2DPlan();
  renderSheet();
  updateControlsUI();
}

function setStage(stage) {
  stopWalkTour();
  state.stage = stage;
  if (stage === "building") {
    state.selectedRoomId = null;
    state.sheetCollapsed = true;
  } else if (stage === "inside") {
    state.selectedRoomId = null;
  } else if (stage === "room" && !state.selectedRoomId) {
    const first = getProp().rooms.find(r => r.status === "available") || getProp().rooms[0];
    if (first) {
      state.selectedRoomId = first.id;
      state.floor = String(first.floor);
      state.sheetCollapsed = false;
    }
  }
  applyVisibilityAndHighlights();
  applyStageCamera(state.stage, true);
  render2DPlan();
  renderSheet();
  updateControlsUI();
}

function selectRoom(roomId, expandSheet = false) {
  const room = getRoom(roomId);
  if (!room) return;
  state.selectedRoomId = room.id;
  state.stage = "room";
  state.floor = String(room.floor);
  if (expandSheet) state.sheetCollapsed = false;
  applyVisibilityAndHighlights();
  applyStageCamera("room", true);
  render2DPlan();
  renderSheet();
  updateControlsUI();
}

function stepRoom(dir) {
  const list = getProp().rooms;
  if (!list.length) return;
  const idx = list.findIndex(r => r.id === state.selectedRoomId);
  const next = list[(idx + dir + list.length) % list.length];
  selectRoom(next.id, false);
}

function setFloor(floor) {
  state.floor = floor;
  if (state.stage === "building") state.stage = "inside";
  applyVisibilityAndHighlights();
  if (state.stage === "inside") applyStageCamera("inside", true);
  render2DPlan();
  renderSheet();
  updateControlsUI();
}

function setMode(mode) {
  if (mode === "3d") {
    if (!state.webglOk) {
      if (window.THREE) {
        const ok = initThree();
        state.explorerReady = true;
        if (ok) {
          state.mode = "3d";
          buildPropertyScene();
        } else {
          showToast("WebGL 3D is unavailable on this device — staying on 2D floor plan.");
          state.mode = "2d";
        }
      } else {
        showToast("3D library still loading or offline — staying on 2D floor plan.");
        state.mode = "2d";
      }
    } else {
      state.mode = "3d";
    }
  } else {
    state.mode = "2d";
  }
  updateControlsUI();
  if (state.mode === "2d") render2DPlan();
  else {
    handleResize();
    applyVisibilityAndHighlights();
  }
}

function stopWalkTour() {
  if (state.tourTimer) {
    clearInterval(state.tourTimer);
    state.tourTimer = null;
    const wt = $("btnWalkTour");
    if (wt) { wt.classList.remove("active"); wt.textContent = "Walk Tour"; }
  }
}

function toggleWalkTour() {
  if (state.tourTimer) { stopWalkTour(); return; }
  const prop = getProp();
  const sequence = ["__building__", "__inside__", ...prop.rooms.map(r => r.id)];
  state.tourIdx = 0;
  $("btnWalkTour").classList.add("active");
  $("btnWalkTour").textContent = "Stop Tour";

  const advance = () => {
    const token = sequence[state.tourIdx % sequence.length];
    state.tourIdx++;
    if (token === "__building__") {
      state.stage = "building"; state.selectedRoomId = null;
      applyVisibilityAndHighlights(); applyStageCamera("building", true);
    } else if (token === "__inside__") {
      state.stage = "inside"; state.floor = "all"; state.selectedRoomId = null;
      applyVisibilityAndHighlights(); applyStageCamera("inside", true);
    } else {
      const r = getRoom(token);
      if (r) {
        state.selectedRoomId = r.id; state.stage = "room"; state.floor = String(r.floor);
        applyVisibilityAndHighlights(); applyStageCamera("room", true);
      }
    }
    renderSheet(); render2DPlan(); updateControlsUI();
    $("btnWalkTour").classList.add("active");
    $("btnWalkTour").textContent = "Stop Tour";
  };
  advance();
  state.tourTimer = setInterval(advance, 3200);
}

function tryBootThree() {
  if (state.mode === "2d") {
    state.explorerReady = true;
    render2DPlan();
    renderSheet();
    updateControlsUI();
    return;
  }

  if (window.THREE) {
    const ok = initThree();
    state.explorerReady = true;
    if (ok) {
      state.mode = "3d";
      buildPropertyScene();
    } else {
      state.mode = "2d";
      showToast("Opened in fast 2D floor plan mode (WebGL unavailable on this device).");
    }
    render2DPlan();
    renderSheet();
    updateControlsUI();
    return;
  }

  // Fallback while deferred Three.js script loads
  state.mode = "2d";
  render2DPlan();
  renderSheet();
  updateControlsUI();
  showToast("Loading lightweight 3D engine… showing 2D blueprint meanwhile.", 2800);

  let tries = 0;
  const poll = setInterval(() => {
    tries++;
    if (window.THREE) {
      clearInterval(poll);
      if (!state.explorerReady) {
        const ok = initThree();
        state.explorerReady = true;
        if (ok) {
          state.mode = "3d";
          buildPropertyScene();
          updateControlsUI();
          showToast("3D view ready!", 1600);
        }
      }
    } else if (tries >= 20) {
      clearInterval(poll);
      state.explorerReady = true;
      showToast("Could not reach 3D CDN — staying on fast 2D floor plan.");
    }
  }, 250);
}

function bindExplorerEvents() {
  document.querySelectorAll(".prop-tab").forEach(btn => {
    btn.addEventListener("click", () => selectProperty(btn.dataset.prop));
  });
  document.querySelectorAll(".step-btn").forEach(btn => {
    btn.addEventListener("click", () => setStage(btn.dataset.stage));
  });
  document.querySelectorAll("#floorControls .chip").forEach(btn => {
    btn.addEventListener("click", () => setFloor(btn.dataset.floor));
  });
  $("btnAvailOnly").addEventListener("click", () => {
    state.availableOnly = !state.availableOnly;
    applyVisibilityAndHighlights();
    render2DPlan();
    renderSheet();
    updateControlsUI();
  });
  $("btnWalkTour").addEventListener("click", toggleWalkTour);
  $("btnResetCam").addEventListener("click", () => {
    stopWalkTour();
    applyStageCamera(state.stage, true);
  });
  $("btnMainCta").addEventListener("click", () => {
    if (state.stage === "building") setStage("inside");
    else if (state.stage === "inside") setStage("room");
    else stepRoom(1);
  });
  $("btnBackStage").addEventListener("click", () => {
    if (state.stage === "room") setStage("inside");
    else setStage("building");
  });
  $("btnMode3D").addEventListener("click", () => setMode("3d"));
  $("btnMode2D").addEventListener("click", () => setMode("2d"));
  $("btnQLite").addEventListener("click", () => {
    state.quality = "lite";
    applyQualitySettings();
    updateControlsUI();
  });
  $("btnQStd").addEventListener("click", () => {
    state.quality = "std";
    applyQualitySettings();
    updateControlsUI();
  });
  $("sheetHandle").addEventListener("click", () => {
    state.sheetCollapsed = !state.sheetCollapsed;
    updateControlsUI();
  });
  $("closeBannerBtn").addEventListener("click", () => {
    $("sampleBanner").classList.remove("show");
  });
  window.addEventListener("resize", () => {
    if (state.webglOk) {
      handleResize();
      if (state.mode === "3d") requestRender();
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  if (DATA.showDraftBanner) $("sampleBanner").classList.add("show");
  bindExplorerEvents();
  requestAnimationFrame(tryBootThree);
});
