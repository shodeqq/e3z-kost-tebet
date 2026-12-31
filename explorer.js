/* ============================================================================
 *  E3Z KOST TEBET — 3D / 2D EXPLORER ENGINE (explorer.js)
 *  Calibrated 3-point lighting, real shadow maps, cutaway caps, edge outlines.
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

const showToast = (msg, ms = 2600) => {
  const el = $("toastMsg");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), ms);
};

/* Three.js handles */
let scene, camera, renderer, rootGroup, raycaster, pointer, sunLight;
let buildingGroup, roofGroup, facadeGroup, floorGroups = { 1: null, 2: null };
let roomMeshes = [];
let labelAnchors = [];
let textures = {};
let animFrameId = null;
let needsRender = true;
let camTween = null;

const orbit = {
  theta: 0.56, phi: 1.18, radius: 22,
  targetTheta: 0.56, targetPhi: 1.18, targetRadius: 22,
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
  // Grounded stone tile floor with clear grout lines (not bright white)
  textures.tile = makeCanvasTexture((ctx, s) => {
    ctx.fillStyle = "#cbc0b2";
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = "#d2c8ba";
    ctx.fillRect(2, 2, s / 2 - 4, s / 2 - 4);
    ctx.fillRect(s / 2 + 2, s / 2 + 2, s / 2 - 4, s / 2 - 4);
    ctx.strokeStyle = "#9d8e80";
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, s / 2, s / 2);
    ctx.strokeRect(s / 2, 0, s / 2, s / 2);
    ctx.strokeRect(0, s / 2, s / 2, s / 2);
    ctx.strokeRect(s / 2, s / 2, s / 2, s / 2);
  }, 128, 3, 3);

  // Textured warm courtyard pavers
  textures.paver = makeCanvasTexture((ctx, s) => {
    ctx.fillStyle = "#ada295";
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = "#877c70";
    ctx.lineWidth = 3;
    for (let y = 0; y < s; y += 32) {
      const off = (y / 32) % 2 ? 16 : 0;
      for (let x = -32; x < s + 32; x += 32) {
        ctx.strokeRect(x + off, y, 32, 32);
      }
    }
    ctx.fillStyle = "rgba(45,35,28,0.06)";
    for (let i = 0; i < 40; i++) ctx.fillRect((i * 41) % s, (i * 67) % s, 3, 3);
  }, 128, 4, 2);

  // Muted earthy olive grass
  textures.grass = makeCanvasTexture((ctx, s) => {
    ctx.fillStyle = "#768767";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = i % 2 ? "rgba(55,68,42,0.16)" : "rgba(180,200,155,0.12)";
      ctx.fillRect((i * 31) % s, (i * 59) % s, 3, 3);
    }
  }, 128, 6, 5);

  // Rich walnut wood planks
  textures.wood = makeCanvasTexture((ctx, s) => {
    ctx.fillStyle = "#986a48";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? "rgba(40,22,12,0.12)" : "rgba(255,235,210,0.08)";
      ctx.fillRect(0, i * (s / 8), s, s / 8 - 1);
    }
  }, 128, 2, 2);

  // Matte dark rubber gym tiles
  textures.gym = makeCanvasTexture((ctx, s) => {
    ctx.fillStyle = "#312c2b";
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = "#433c39";
    for (let i = 0; i < 80; i++) {
      ctx.fillRect((i * 37) % s, (i * 53) % s, 3, 3);
    }
    ctx.strokeStyle = "rgba(255,235,210,0.12)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, s - 2, s - 2);
  }, 128, 4, 3);

  // Deep slate asphalt road
  textures.road = makeCanvasTexture((ctx, s) => {
    ctx.fillStyle = "#4f4946";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = i % 2 ? "rgba(255,250,245,0.05)" : "rgba(20,16,14,0.14)";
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
  ctx.strokeStyle = "#f2e6da";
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
      alpha: false,
      powerPreference: "low-power"
    });
  } catch (err) {
    return false;
  }

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  scene = new THREE.Scene();
  // Warm greige backdrop so cream walls & sunlit shadows read unmistakably
  scene.background = new THREE.Color(0xdad0c5);
  scene.fog = new THREE.Fog(0xdad0c5, 44, 92);

  camera = new THREE.PerspectiveCamera(40, 1, 0.2, 125);
  raycaster = new THREE.Raycaster();
  pointer = new THREE.Vector2();

  // Balanced 3-point lighting (prevents washed-out highlights, deepens shadows)
  const hemi = new THREE.HemisphereLight(0xedf2f7, 0x624e3e, 0.42);
  hemi.position.set(0, 22, 0);
  scene.add(hemi);

  sunLight = new THREE.DirectionalLight(0xffedd6, 0.76);
  sunLight.position.set(14, 19, 13);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -16;
  sunLight.shadow.camera.right = 16;
  sunLight.shadow.camera.top = 15;
  sunLight.shadow.camera.bottom = -15;
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 50;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.045;
  scene.add(sunLight);

  // Cool rim fill on shadow side for crisp architectural separation
  const fill = new THREE.DirectionalLight(0xc2ceda, 0.26);
  fill.position.set(-15, 10, -12);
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
    showToast("3D paused — switched to 2D plan.");
  });

  state.webglOk = true;
  return true;
}

function applyQualitySettings() {
  if (!renderer) return;
  const isStd = state.quality === "std";
  const dpr = isStd ? Math.min(window.devicePixelRatio || 1, 1.75) : 1;
  renderer.setPixelRatio(dpr);

  const targetSize = isStd ? 2048 : 1024;
  renderer.shadowMap.type = isStd ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  if (sunLight && sunLight.shadow.mapSize.x !== targetSize) {
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
    sunLight.shadow.mapSize.set(targetSize, targetSize);
  }
  renderer.shadowMap.needsUpdate = true;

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

function addEdges(mesh, edgeMat) {
  const seg = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), edgeMat);
  mesh.add(seg);
  return seg;
}

function box(w, h, d, mat, x = 0, y = 0, z = 0, parent = null, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.receive !== false;
  if (opts.edgeMat) addEdges(m, opts.edgeMat);
  if (parent) parent.add(m);
  return m;
}

function cyl(rt, rb, h, seg, mat, x = 0, y = 0, z = 0, parent = null, opts = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.receive !== false;
  if (parent) parent.add(m);
  return m;
}

function disposeGroup(grp) {
  if (!grp) return;
  const mats = new Set();
  grp.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (Array.isArray(o.material)) o.material.forEach(m => mats.add(m));
      else mats.add(o.material);
    }
  });
  mats.forEach(m => m.dispose());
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

  // Materials calibrated for clear light-vs-shadow separation
  const matWall = new THREE.MeshLambertMaterial({ color: st.wall });
  const matInnerWall = new THREE.MeshLambertMaterial({ color: 0xe0d6c9 });
  const matCap = new THREE.MeshLambertMaterial({ color: 0x4f3d33 });
  const matTrim = new THREE.MeshLambertMaterial({ color: st.trim });
  const matAccent = new THREE.MeshLambertMaterial({ color: st.accent });
  const matWood = new THREE.MeshLambertMaterial({ map: textures.wood, color: 0xd9c2ad });
  const matWoodDark = new THREE.MeshLambertMaterial({ color: st.wood });
  const matRoof = new THREE.MeshLambertMaterial({ color: st.roof });
  const matGlass = new THREE.MeshLambertMaterial({ color: 0x6f8796, transparent: true, opacity: 0.62 });
  const matDark = new THREE.MeshLambertMaterial({ color: 0x3a302c });
  const matGrass = new THREE.MeshLambertMaterial({ map: textures.grass });
  const matSoil = new THREE.MeshLambertMaterial({ color: 0x685a4e });
  const matPaver = new THREE.MeshLambertMaterial({ map: textures.paver });
  const matSidewalk = new THREE.MeshLambertMaterial({ color: 0xb9ada0 });
  const matCurb = new THREE.MeshLambertMaterial({ color: 0x7a6e63 });
  const matRoad = new THREE.MeshLambertMaterial({ map: textures.road });
  const matTile = new THREE.MeshLambertMaterial({ map: textures.tile });
  const matSlabEdge = new THREE.MeshLambertMaterial({ color: 0x675447 });
  const matGymFloor = new THREE.MeshLambertMaterial({ map: textures.gym });
  const matMattress = new THREE.MeshLambertMaterial({ color: 0xe5dcd2 });
  const matAO = new THREE.MeshBasicMaterial({ color: 0x32231a, transparent: true, opacity: 0.16, depthWrite: false });
  const matEdge = new THREE.LineBasicMaterial({ color: 0x3a2b22, transparent: true, opacity: 0.28 });
  const matEdgeSoft = new THREE.LineBasicMaterial({ color: 0x3a2b22, transparent: true, opacity: 0.16 });

  // Ground diorama plinth (earth base + grass + pavers + sidewalk + asphalt road)
  box(36, 0.55, 30, matSoil, 0, -0.5, 1.8, buildingGroup, { cast: false, receive: true });
  box(36, 0.18, 30, matGrass, 0, -0.14, 1.8, buildingGroup, { cast: false, receive: true });
  box(W + 1.4, 0.1, 4.4, matPaver, 0, 0.0, D / 2 + 2.1, buildingGroup, { cast: false, receive: true, edgeMat: matEdgeSoft });
  box(36, 0.12, 1.4, matSidewalk, 0, 0.01, D / 2 + 4.9, buildingGroup, { cast: false, receive: true });
  box(36, 0.16, 0.22, matCurb, 0, 0.03, D / 2 + 5.65, buildingGroup, { cast: false, receive: true });
  box(36, 0.08, 4.4, matRoad, 0, -0.04, D / 2 + 7.9, buildingGroup, { cast: false, receive: true });

  // Subtle dashed lane lines
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xd0c6b9 });
  for (let i = -13; i <= 13; i += 4.4) {
    box(2.0, 0.02, 0.16, lineMat, i, 0.01, D / 2 + 7.9, buildingGroup, { cast: false, receive: false });
  }

  // Two-tone layered sage trees casting organic shadows
  const treeCoords = [[-W / 2 - 2.3, D / 2 - 0.5], [W / 2 + 2.2, D / 2 + 0.2], [-W / 2 - 2.1, -D / 2 + 1.2]];
  treeCoords.forEach(([tx, tz]) => {
    cyl(0.17, 0.24, 1.9, 6, new THREE.MeshLambertMaterial({ color: 0x6f533e }), tx, 0.95, tz, buildingGroup);
    const leafA = new THREE.Mesh(new THREE.DodecahedronGeometry(1.12, 0), new THREE.MeshLambertMaterial({ color: 0x586f4c }));
    leafA.position.set(tx, 2.32, tz);
    leafA.castShadow = true; leafA.receiveShadow = true;
    buildingGroup.add(leafA);
    const leafB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 0), new THREE.MeshLambertMaterial({ color: 0x6f8760 }));
    leafB.position.set(tx + 0.42, 2.95, tz - 0.25);
    leafB.castShadow = true; leafB.receiveShadow = true;
    buildingGroup.add(leafB);
  });

  // Perimeter fence & dark iron gate
  box(3.4, 1.2, 0.2, matWall, -W / 2 + 1.1, 0.6, D / 2 + 4.1, buildingGroup, { edgeMat: matEdge });
  box(3.4, 0.08, 0.26, matCap, -W / 2 + 1.1, 1.24, D / 2 + 4.1, buildingGroup);
  box(3.4, 1.2, 0.2, matWall, W / 2 - 1.1, 0.6, D / 2 + 4.1, buildingGroup, { edgeMat: matEdge });
  box(3.4, 0.08, 0.26, matCap, W / 2 - 1.1, 1.24, D / 2 + 4.1, buildingGroup);
  for (let gx = -2.2; gx <= 2.2; gx += 0.42) {
    box(0.09, 1.18, 0.07, matTrim, gx, 0.6, D / 2 + 4.1, buildingGroup);
  }
  box(4.8, 0.1, 0.12, matTrim, 0, 1.16, D / 2 + 4.1, buildingGroup);

  // Parked motorbikes
  function addScooter(sx, sz, color) {
    const g = new THREE.Group();
    const body = new THREE.MeshLambertMaterial({ color });
    const tire = new THREE.MeshLambertMaterial({ color: 0x2a2320 });
    box(0.45, 0.55, 1.25, body, 0, 0.48, 0, g, { edgeMat: matEdgeSoft });
    box(0.42, 0.12, 0.72, matDark, 0, 0.78, -0.1, g);
    box(0.42, 0.62, 0.18, body, 0, 0.76, 0.52, g);
    box(0.75, 0.06, 0.06, matTrim, 0, 1.08, 0.48, g);
    cyl(0.24, 0.24, 0.16, 10, tire, 0, 0.24, 0.46, g).rotation.z = Math.PI / 2;
    cyl(0.24, 0.24, 0.16, 10, tire, 0, 0.24, -0.46, g).rotation.z = Math.PI / 2;
    g.position.set(sx, 0.05, sz);
    g.rotation.y = 0.14;
    buildingGroup.add(g);
  }
  addScooter(2.3, D / 2 + 2.0, 0xd48356);
  addScooter(3.5, D / 2 + 2.1, 0x6f826a);

  // Floor groups (cutaway shells live here; full exterior front/side enclosure lives in facadeGroup)
  floorGroups[1] = new THREE.Group();
  floorGroups[2] = new THREE.Group();
  buildingGroup.add(floorGroups[1]);
  buildingGroup.add(floorGroups[2]);

  // Floor slabs with dark structural slab edge trim so F1 & F2 clearly separate
  [1, 2].forEach((f) => {
    const sy = (f - 1) * FH;
    const fg = floorGroups[f];
    box(W, 0.18, D, matTile, 0, sy + 0.09, 0, fg, { cast: f === 2, receive: true });
    // Slab edge bands
    box(W + 0.12, 0.2, 0.12, matSlabEdge, 0, sy + 0.09, D / 2 + 0.02, fg, { receive: true });
    box(W + 0.12, 0.2, 0.12, matSlabEdge, 0, sy + 0.09, -D / 2 - 0.02, fg, { receive: true });
    box(0.12, 0.2, D + 0.12, matSlabEdge, -W / 2 - 0.02, sy + 0.09, 0, fg, { receive: true });
    box(0.12, 0.2, D + 0.12, matSlabEdge, W / 2 + 0.02, sy + 0.09, 0, fg, { receive: true });

    // Cutaway back wall (taller) and stepped side walls (low enough for clear sightlines + zero z-fighting)
    const backH = 2.05;
    const sideH = 1.62;
    box(W, backH, 0.22, matWall, 0, sy + 0.18 + backH / 2, -D / 2 + 0.11, fg, { edgeMat: matEdge });
    box(W + 0.02, 0.07, 0.26, matCap, 0, sy + 0.18 + backH + 0.03, -D / 2 + 0.11, fg);

    box(0.22, sideH, D, matWall, -W / 2 + 0.11, sy + 0.18 + sideH / 2, 0, fg, { edgeMat: matEdge });
    box(0.26, 0.07, D + 0.02, matCap, -W / 2 + 0.11, sy + 0.18 + sideH + 0.03, 0, fg);

    box(0.22, sideH, D, matWall, W / 2 - 0.11, sy + 0.18 + sideH / 2, 0, fg, { edgeMat: matEdge });
    box(0.26, 0.07, D + 0.02, matCap, W / 2 - 0.11, sy + 0.18 + sideH + 0.03, 0, fg);

    // Subtle interior baseboard AO strip along back wall
    box(W - 0.5, 0.02, 0.35, matAO, 0, sy + 0.19, -D / 2 + 0.38, fg, { cast: false, receive: false });
  });

  // Stairs with crisp edges
  const stairX = W / 2 - 1.15;
  for (let s = 0; s < 10; s++) {
    box(1.3, 0.22, 0.42, matWood, stairX, 0.25 + s * 0.30, 3.0 - s * 0.38, floorGroups[1], { edgeMat: matEdgeSoft });
  }

  // Rooms & facilities
  prop.rooms.forEach((room) => {
    const grp = floorGroups[room.floor];
    const baseY = (room.floor - 1) * FH + 0.18;

    let padColor = 0xe6b18b;     // Clear muted pastel terracotta for available
    if (room.status === "occupied") padColor = 0xa99f98;  // Cool slate-taupe
    if (room.status === "facility") padColor = room.isGym ? 0x312c2b : 0xcbbfb1;

    const padMat = room.isGym ? matGymFloor.clone() : new THREE.MeshLambertMaterial({ color: padColor });
    const pad = box(room.w - 0.14, 0.05, room.d - 0.14, padMat, room.x, baseY + 0.03, room.z, grp, { cast: false, receive: true });
    pad.userData = { roomId: room.id };
    roomMeshes.push(pad);

    // Crisp room border frame
    const borderColor = room.status === "available" ? 0xa44f28 : room.status === "occupied" ? 0x5d514b : (room.isGym ? 0xcf9452 : 0x7e6a5c);
    const rimMat = new THREE.MeshBasicMaterial({ color: borderColor });
    box(room.w, 0.07, 0.1, rimMat, room.x, baseY + 0.05, room.z + room.d / 2 - 0.05, grp, { cast: false, receive: false });
    box(room.w, 0.07, 0.1, rimMat, room.x, baseY + 0.05, room.z - room.d / 2 + 0.05, grp, { cast: false, receive: false });
    box(0.1, 0.07, room.d, rimMat, room.x - room.w / 2 + 0.05, baseY + 0.05, room.z, grp, { cast: false, receive: false });
    box(0.1, 0.07, room.d, rimMat, room.x + room.w / 2 - 0.05, baseY + 0.05, room.z, grp, { cast: false, receive: false });

    // Interior partition walls + dark architectural top cut caps
    const pwH = room.isLobby ? 0.48 : 1.52;
    box(room.w, pwH, 0.12, matInnerWall, room.x, baseY + pwH / 2, room.z - room.d / 2, grp, { edgeMat: matEdgeSoft });
    box(room.w + 0.04, 0.06, 0.16, matCap, room.x, baseY + pwH + 0.03, room.z - room.d / 2, grp);

    box(0.12, pwH, room.d, matInnerWall, room.x - room.w / 2, baseY + pwH / 2, room.z, grp, { edgeMat: matEdgeSoft });
    box(0.16, 0.06, room.d + 0.04, matCap, room.x - room.w / 2, baseY + pwH + 0.03, room.z, grp);

    box(0.12, pwH, room.d, matInnerWall, room.x + room.w / 2, baseY + pwH / 2, room.z, grp, { edgeMat: matEdgeSoft });
    box(0.16, 0.06, room.d + 0.04, matCap, room.x + room.w / 2, baseY + pwH + 0.03, room.z, grp);

    // Invisible tap collider
    const hit = box(room.w - 0.1, 1.4, room.d - 0.1, new THREE.MeshBasicMaterial({ visible: false }), room.x, baseY + 0.72, room.z, grp, { cast: false, receive: false });
    hit.userData = { roomId: room.id };
    roomMeshes.push(hit);

    // Subtle selection tint + bright raised perimeter frame (doesn't wash out furniture/shadows)
    const selGroup = new THREE.Group();
    box(room.w - 0.12, 0.03, room.d - 0.12, new THREE.MeshBasicMaterial({ color: 0xe88a50, transparent: true, opacity: 0.16, depthWrite: false }), room.x, baseY + 0.075, room.z, selGroup, { cast: false, receive: false });
    const selRim = new THREE.MeshBasicMaterial({ color: 0xc25420 });
    box(room.w + 0.06, 0.1, 0.14, selRim, room.x, baseY + 0.1, room.z + room.d / 2, selGroup, { cast: false, receive: false });
    box(room.w + 0.06, 0.1, 0.14, selRim, room.x, baseY + 0.1, room.z - room.d / 2, selGroup, { cast: false, receive: false });
    box(0.14, 0.1, room.d + 0.06, selRim, room.x - room.w / 2, baseY + 0.1, room.z, selGroup, { cast: false, receive: false });
    box(0.14, 0.1, room.d + 0.06, selRim, room.x + room.w / 2, baseY + 0.1, room.z, selGroup, { cast: false, receive: false });
    selGroup.visible = false;
    selGroup.userData = { isHighlight: true, roomId: room.id };
    grp.add(selGroup);
    roomMeshes.push(selGroup);

    if (room.isGym) {
      const steel = new THREE.MeshLambertMaterial({ color: 0x262120 });
      const plate = new THREE.MeshLambertMaterial({ color: 0xd08b4f });
      // Mirror strip on back wall for depth
      box(room.w - 1.2, 0.92, 0.04, new THREE.MeshLambertMaterial({ color: 0x738591 }), room.x - 0.2, baseY + 0.72, room.z - room.d / 2 + 0.1, grp, { cast: false });
      // Squat rack
      box(0.1, 1.9, 0.1, steel, room.x - 2.1, baseY + 0.95, room.z - 1.2, grp);
      box(0.1, 1.9, 0.1, steel, room.x - 0.9, baseY + 0.95, room.z - 1.2, grp);
      box(1.3, 0.1, 0.1, steel, room.x - 1.5, baseY + 1.85, room.z - 1.2, grp);
      cyl(0.03, 0.03, 2.0, 6, new THREE.MeshLambertMaterial({ color: 0xb0a398 }), room.x - 1.5, baseY + 1.12, room.z - 1.0, grp).rotation.z = Math.PI / 2;
      cyl(0.24, 0.24, 0.08, 12, plate, room.x - 2.35, baseY + 1.12, room.z - 1.0, grp).rotation.z = Math.PI / 2;
      cyl(0.24, 0.24, 0.08, 12, plate, room.x - 0.65, baseY + 1.12, room.z - 1.0, grp).rotation.z = Math.PI / 2;
      // Bench
      box(0.45, 0.12, 1.3, matDark, room.x - 1.5, baseY + 0.45, room.z + 0.2, grp, { edgeMat: matEdgeSoft });
      box(0.12, 0.42, 0.9, steel, room.x - 1.5, baseY + 0.22, room.z + 0.2, grp);
      // Dumbbell rack
      box(1.6, 0.55, 0.42, steel, room.x + 1.0, baseY + 0.28, room.z - 1.2, grp, { edgeMat: matEdgeSoft });
      for (let d = -0.55; d <= 0.55; d += 0.36) {
        box(0.22, 0.16, 0.28, plate, room.x + 1.0 + d, baseY + 0.62, room.z - 1.2, grp);
      }
      // Treadmill
      box(0.82, 0.16, 1.75, matDark, room.x + 2.0, baseY + 0.14, room.z + 0.5, grp, { edgeMat: matEdgeSoft });
      box(0.08, 1.15, 0.08, steel, room.x + 1.65, baseY + 0.68, room.z - 0.15, grp);
      box(0.08, 1.15, 0.08, steel, room.x + 2.35, baseY + 0.68, room.z - 0.15, grp);
      box(0.82, 0.22, 0.28, steel, room.x + 2.0, baseY + 1.2, room.z - 0.18, grp);
      // AC unit
      box(0.95, 0.28, 0.22, matMattress, room.x + 0.4, baseY + 1.3, room.z - room.d / 2 + 0.18, grp, { edgeMat: matEdgeSoft });
      box(0.8, 0.05, 0.04, matDark, room.x + 0.4, baseY + 1.21, room.z - room.d / 2 + 0.29, grp, { cast: false });
    } else if (room.isLobby) {
      box(0.82, 1.48, 0.72, new THREE.MeshLambertMaterial({ color: 0xc2b8ae }), room.x - 2.6, baseY + 0.74, room.z - 1.0, grp, { edgeMat: matEdge });
      box(0.72, 0.9, 0.72, matMattress, room.x - 1.6, baseY + 0.46, room.z - 1.0, grp, { edgeMat: matEdge });
      cyl(0.22, 0.22, 0.06, 10, matTrim, room.x - 1.6, baseY + 0.48, room.z - 0.62, grp).rotation.x = Math.PI / 2;
      box(2.1, 0.38, 0.85, matAccent, room.x + 1.2, baseY + 0.22, room.z + 0.4, grp, { edgeMat: matEdgeSoft });
      box(2.1, 0.65, 0.2, matAccent, room.x + 1.2, baseY + 0.56, room.z + 0.75, grp, { edgeMat: matEdgeSoft });
    } else {
      const bedW = Math.min(1.35, room.w * 0.4);
      const bedD = Math.min(1.95, room.d * 0.56);
      const bedX = room.x - room.w / 2 + bedW / 2 + 0.24;
      const bedZ = room.z - room.d / 2 + bedD / 2 + 0.25;
      // Bed contact shadow
      box(bedW + 0.14, 0.01, bedD + 0.14, matAO, bedX, baseY + 0.06, bedZ, grp, { cast: false, receive: false });
      box(bedW, 0.38, bedD, matWoodDark, bedX, baseY + 0.22, bedZ, grp, { edgeMat: matEdgeSoft });
      box(bedW - 0.08, 0.2, bedD - 0.1, matMattress, bedX, baseY + 0.45, bedZ, grp, { edgeMat: matEdgeSoft });
      const sheetColor = room.status === "available" ? 0xc76939 : 0x5c524d;
      box(bedW - 0.06, 0.1, bedD * 0.58, new THREE.MeshLambertMaterial({ color: sheetColor }), bedX, baseY + 0.52, bedZ + bedD * 0.18, grp);
      box(bedW * 0.55, 0.12, 0.34, new THREE.MeshLambertMaterial({ color: 0xf0e8e0 }), bedX, baseY + 0.58, bedZ - bedD * 0.33, grp, { edgeMat: matEdgeSoft });

      // Wardrobe
      const wX = room.x + room.w / 2 - 0.48;
      const wZ = room.z - room.d / 2 + 0.42;
      box(0.76, 0.01, 0.62, matAO, wX, baseY + 0.06, wZ, grp, { cast: false, receive: false });
      box(0.68, 1.38, 0.52, matWoodDark, wX, baseY + 0.72, wZ, grp, { edgeMat: matEdge });

      // Desk & chair
      const dX = room.x + room.w / 2 - 0.55;
      const dZ = room.z + room.d / 2 - 0.9;
      box(0.62, 0.07, 1.05, new THREE.MeshLambertMaterial({ color: 0xcbb6a0 }), dX, baseY + 0.72, dZ, grp, { edgeMat: matEdgeSoft });
      box(0.06, 0.7, 0.95, matTrim, dX + 0.24, baseY + 0.36, dZ, grp);
      box(0.38, 0.42, 0.38, matTrim, dX - 0.55, baseY + 0.24, dZ, grp, { edgeMat: matEdgeSoft });

      // Bathroom partition & toilet
      box(0.9, 0.92, 0.08, new THREE.MeshLambertMaterial({ color: 0xb8aea4 }), room.x - room.w / 2 + 0.52, baseY + 0.48, room.z + room.d / 2 - 1.0, grp, { edgeMat: matEdgeSoft });
      box(0.4, 0.42, 0.52, matMattress, room.x - room.w / 2 + 0.42, baseY + 0.24, room.z + room.d / 2 - 0.45, grp, { edgeMat: matEdgeSoft });

      if (room.hasAC) {
        box(0.75, 0.24, 0.18, matMattress, room.x, baseY + 1.28, room.z - room.d / 2 + 0.15, grp, { edgeMat: matEdgeSoft });
        box(0.62, 0.04, 0.03, matDark, room.x, baseY + 1.19, room.z - room.d / 2 + 0.24, grp, { cast: false });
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
    labelAnchors.push({ room, pos: new THREE.Vector3(room.x, baseY + 1.68, room.z), el: lbl });
  });

  // Exterior facade shell (full enclosure, zero z-fighting with interior cutaway walls)
  facadeGroup = new THREE.Group();
  buildingGroup.add(facadeGroup);
  const totalH = FH * 2;
  // Front, back, left, right full exterior walls positioned slightly proud of cutaway shells
  box(W + 0.08, FH, 0.26, matWall, 0, FH / 2 + 0.08, D / 2 + 0.05, facadeGroup, { edgeMat: matEdge });
  box(W + 0.08, FH, 0.26, matWall, 0, FH + FH / 2 + 0.08, D / 2 + 0.05, facadeGroup, { edgeMat: matEdge });
  box(W + 0.08, totalH, 0.24, matWall, 0, totalH / 2 + 0.08, -D / 2 - 0.05, facadeGroup, { edgeMat: matEdge });
  box(0.24, totalH, D + 0.28, matWall, -W / 2 - 0.05, totalH / 2 + 0.08, 0, facadeGroup, { edgeMat: matEdge });
  box(0.24, totalH, D + 0.28, matWall, W / 2 + 0.05, totalH / 2 + 0.08, 0, facadeGroup, { edgeMat: matEdge });

  // Porch canopy + strong front columns casting shadows onto carport & scooters
  box(W + 0.8, 0.26, 3.3, matTrim, 0, FH + 0.05, D / 2 + 1.68, facadeGroup, { edgeMat: matEdge });
  box(0.26, FH, 0.26, matTrim, -W / 2 + 0.35, FH / 2 + 0.04, D / 2 + 3.05, facadeGroup, { edgeMat: matEdge });
  box(0.26, FH, 0.26, matTrim, W / 2 - 0.35, FH / 2 + 0.04, D / 2 + 3.05, facadeGroup, { edgeMat: matEdge });

  // Helper for recessed framed windows (offset proud of front wall to stop z-fighting)
  const wz = D / 2 + 0.21;
  function addWindow(cx, cy, ww, wh) {
    box(ww + 0.16, wh + 0.16, 0.12, matTrim, cx, cy, wz - 0.03, facadeGroup);
    box(ww, wh, 0.08, matGlass, cx, cy, wz + 0.02, facadeGroup, { cast: false });
    box(0.08, wh, 0.1, matTrim, cx, cy, wz + 0.03, facadeGroup);
    box(ww + 0.26, 0.1, 0.24, matSlabEdge, cx, cy - wh / 2 - 0.09, wz + 0.05, facadeGroup);
  }

  if (prop.id === "kos2") {
    // Framed glass gym storefront
    box(6.0, 2.5, 0.16, matTrim, -2.0, 1.32, wz - 0.02, facadeGroup);
    box(5.7, 2.25, 0.08, matGlass, -2.0, 1.3, wz + 0.03, facadeGroup, { cast: false });
    box(0.14, 2.4, 0.14, matTrim, -2.0, 1.32, wz + 0.04, facadeGroup);
    box(0.14, 2.4, 0.14, matTrim, -3.9, 1.32, wz + 0.04, facadeGroup);
    box(0.14, 2.4, 0.14, matTrim, -0.1, 1.32, wz + 0.04, facadeGroup);
    // Warm subtle interior glow pane behind glass
    box(5.5, 2.05, 0.04, new THREE.MeshBasicMaterial({ color: 0xe3b37a, transparent: true, opacity: 0.28 }), -2.0, 1.25, wz - 0.01, facadeGroup, { cast: false, receive: false });
    // Entry door
    box(1.48, 2.48, 0.14, matTrim, 3.6, 1.28, wz - 0.02, facadeGroup);
    box(1.3, 2.34, 0.14, matWoodDark, 3.6, 1.25, wz + 0.03, facadeGroup, { edgeMat: matEdgeSoft });
  } else {
    box(1.66, 2.48, 0.14, matTrim, -3.5, 1.28, wz - 0.02, facadeGroup);
    box(1.46, 2.34, 0.14, matWoodDark, -3.5, 1.25, wz + 0.03, facadeGroup, { edgeMat: matEdgeSoft });
    addWindow(0.2, 1.48, 2.0, 1.3);
    addWindow(3.4, 1.48, 2.0, 1.3);
  }

  // Upper balcony deck, tinted glass rail, slats, windows & sign
  box(W - 0.5, 0.18, 1.5, matTrim, 0, FH + 0.12, D / 2 + 0.78, facadeGroup, { edgeMat: matEdge });
  box(W - 0.7, 0.96, 0.08, matGlass, 0, FH + 0.68, D / 2 + 1.48, facadeGroup, { cast: false });
  box(W - 0.5, 0.09, 0.13, matTrim, 0, FH + 1.18, D / 2 + 1.48, facadeGroup);
  for (let i = 0; i < 6; i++) {
    box(0.14, FH - 0.35, 0.24, matWoodDark, -W / 2 + 0.9 + i * 0.45, FH + FH / 2, D / 2 + 0.22, facadeGroup);
  }
  addWindow(0.2, FH + 1.62, 2.1, 1.4);
  addWindow(3.6, FH + 1.62, 2.1, 1.4);

  const signTex = makeSignTexture(prop.signText, prop.id === "kos2" ? "#3b2f2a" : "#b8673d", "#f7ede3");
  box(3.0, 1.1, 0.16, new THREE.MeshBasicMaterial({ map: signTex }), -W / 2 + 1.9, FH + 2.25, D / 2 + 0.3, facadeGroup, { cast: true, receive: false, edgeMat: matEdge });

  // Roof overhang & fascia parapet + peach water tank
  roofGroup = new THREE.Group();
  buildingGroup.add(roofGroup);
  box(W + 1.3, 0.42, D + 1.3, matRoof, 0, totalH + 0.24, 0, roofGroup, { edgeMat: matEdge });
  box(W + 1.0, 0.52, 0.28, matAccent, 0, totalH + 0.65, D / 2 + 0.42, roofGroup, { edgeMat: matEdge });
  cyl(0.62, 0.62, 1.2, 12, new THREE.MeshLambertMaterial({ color: 0xd48252 }), W / 2 - 2.0, totalH + 1.0, -D / 2 + 1.6, roofGroup);

  applyVisibilityAndHighlights();
  applyStageCamera(state.stage, false);
  if (renderer) renderer.shadowMap.needsUpdate = true;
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

  if (renderer) renderer.shadowMap.needsUpdate = true;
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
    t0: performance.now(), dur: 620,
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
    tweenOrbitTo(0.56, 1.18, isMobile ? 28 : 23, 0, 2.7, 1.2, !animate);
  } else if (stage === "inside") {
    const focusY = state.floor === "2" ? prop.footprint.floorH + 0.9 : state.floor === "1" ? 0.9 : 2.1;
    const phi = state.floor === "all" ? 0.96 : 0.78;
    tweenOrbitTo(0.52, phi, isMobile ? 24 : 19, 0, focusY, 0, !animate);
  } else if (stage === "room") {
    const room = getRoom(state.selectedRoomId) || prop.rooms.find(r => r.status === "available") || prop.rooms[0];
    if (room) {
      const baseY = (room.floor - 1) * prop.footprint.floorH + 0.85;
      tweenOrbitTo(0.32, 0.92, isMobile ? 9.8 : 8.2, room.x, baseY, room.z, !animate);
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
      orbit.lastX = e.clientX; orbit.lastY = e.clientY; orbit.movedDist = 0;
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
      orbit.lastX = e.clientX; orbit.lastY = e.clientY;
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
  const hits = raycaster.intersectObjects(roomMeshes.filter(m => !m.userData.isHighlight && m.parent && m.parent.visible), false);
  if (hits.length > 0 && hits[0].object.userData.roomId) {
    selectRoom(hits[0].object.userData.roomId, true);
  }
}

/* 2D Blueprint Plan */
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
      const fill = r.status === "available" ? "#f0c3a0" : r.status === "occupied" ? "#cec4bc" : (r.isGym ? "#352f2d" : "#dfd4c8");
      const stroke = sel ? "#2a1d17" : r.status === "available" ? "#ad5930" : r.status === "occupied" ? "#72665f" : (r.isGym ? "#c99452" : "#8c7868");
      const txtCol = r.isGym ? "#f4e6d8" : "#2b201b";
      const subCol = r.isGym ? "#e5c391" : "#56453b";
      const subText = r.status === "facility" ? (r.isGym ? "Gym" : "Shared") : r.status === "available" ? fmtIDR(r.price) : "Full";
      return `
        <g class="plan-room" data-room="${r.id}" style="opacity:${hidden ? 0.25 : 1}">
          <rect x="${rx}" y="${ry}" width="${r.w}" height="${r.d}" rx="0.25" fill="${fill}" stroke="${stroke}" stroke-width="${sel ? 0.2 : 0.1}" />
          <text x="${(r.x + W / 2 + pad).toFixed(2)}" y="${(r.z + D / 2 + pad - 0.14).toFixed(2)}" text-anchor="middle" font-size="0.62" font-weight="700" fill="${txtCol}">${r.code}</text>
          <text x="${(r.x + W / 2 + pad).toFixed(2)}" y="${(r.z + D / 2 + pad + 0.46).toFixed(2)}" text-anchor="middle" font-size="0.38" font-weight="600" fill="${subCol}">${subText}</text>
        </g>`;
    }).join("");

    return `
      <div class="plan-floor-card">
        <div class="plan-floor-head">
          <span>${prop.shortName} · Floor ${f}</span>
          <span style="font-size:11px;color:#6c574b;">${f === 1 ? "Entrance ↓" : "Balcony ↓"}</span>
        </div>
        <svg class="plan-svg" viewBox="0 0 ${(W + pad * 2).toFixed(1)} ${(D + pad * 2).toFixed(1)}" role="img" aria-label="Floor ${f}">
          <rect x="${pad}" y="${pad}" width="${W}" height="${D}" rx="0.3" fill="#e8ded3" stroke="#9e8c7b" stroke-width="0.14" stroke-dasharray="0.3 0.2" />
          ${rects}
        </svg>
      </div>`;
  }).join("");

  wrap.querySelectorAll(".plan-room").forEach(el => {
    el.addEventListener("click", () => selectRoom(el.dataset.room, true));
  });
}

/* Info Sheet (minimal copy) */
function renderSheet() {
  const prop = getProp();
  const room = state.selectedRoomId ? getRoom(state.selectedRoomId) : null;
  const content = $("sheetContent");
  const footer = $("sheetFooter");
  const availCount = prop.rooms.filter(r => r.status === "available").length;
  const totalRentable = prop.rooms.filter(r => r.status !== "facility").length;

  if (room) {
    const badgeClass = room.status === "available" ? "badge-available" : room.status === "occupied" ? "badge-occupied" : "badge-facility";
    const statusText = room.status === "available" ? "Available" : room.status === "occupied" ? "Occupied" : "Facility";
    content.innerHTML = `
      <div class="badge-row">
        <span class="badge ${badgeClass}">${statusText}</span>
        <span class="badge badge-rating">F${room.floor} · ${room.type}</span>
      </div>
      <div>
        <h2 class="sheet-title">${room.label}</h2>
        <p class="sheet-addr">${room.note}</p>
      </div>
      ${room.status !== "facility" ? `
      <div class="price-box">
        <div>
          <div class="price-main">${fmtIDR(room.price)}</div>
          <div class="price-unit">/ month</div>
        </div>
        <div style="font-size:11px;font-weight:700;color:#6c574b;">${room.size}</div>
      </div>` : `
      <div class="price-box" style="background:#faf0de;border-color:#e8d0a8;">
        <div>
          <div class="price-main" style="color:#6a4d37;font-size:15.5px;">${room.isGym ? "Private Gym" : "Shared Zone"}</div>
          <div class="price-unit">${room.size}</div>
        </div>
      </div>`}
      <div class="section-title">Included</div>
      <div class="amenity-list">${room.amenities.map(a => `<span class="amenity">${a}</span>`).join("")}</div>
      <div class="link-row">
        <a class="ext-link" href="${prop.mapsUrl}" target="_blank" rel="noopener">Maps</a>
        <a class="ext-link" href="${DATA.instagramUrl}" target="_blank" rel="noopener">Instagram</a>
      </div>
    `;
    footer.innerHTML = `
      <div class="nav-pair">
        <button id="btnPrevRoom" type="button">← Prev</button>
        <button id="btnNextRoom" type="button">Next →</button>
      </div>
      <a class="btn-wa" href="${waLink(prop, room)}" target="_blank" rel="noopener">WhatsApp</a>
    `;
    $("btnPrevRoom").onclick = () => stepRoom(-1);
    $("btnNextRoom").onclick = () => stepRoom(1);
  } else {
    const rooms = getRoomsFiltered();
    content.innerHTML = `
      <div class="badge-row">
        <span class="badge badge-rating">★ ${prop.rating}</span>
        <span class="badge badge-available">${availCount}/${totalRentable} open</span>
      </div>
      <div>
        <h2 class="sheet-title">${prop.name}</h2>
        <p class="sheet-addr">${prop.address}</p>
      </div>
      <div class="meta-grid">
        <div class="meta-item"><div class="meta-label">WA</div><div class="meta-val">${prop.phoneLabel}</div></div>
        <div class="meta-item"><div class="meta-label">Hours</div><div class="meta-val" style="font-size:10.5px;">${prop.hours}</div></div>
      </div>
      <div class="legend">
        <span><span class="chip-dot" style="background:#e89c6d"></span>Open</span>
        <span><span class="chip-dot" style="background:#6b605a"></span>Full</span>
        <span><span class="chip-dot" style="background:#362f2c"></span>Gym / Area</span>
      </div>
      <div class="section-title">Rooms</div>
      <div class="room-list">
        ${rooms.map(r => `
          <button class="room-row ${r.id === state.selectedRoomId ? "selected" : ""}" data-rid="${r.id}" type="button">
            <div>
              <div class="room-row-title">${r.label} <span style="font-weight:500;color:#6c574b;font-size:10.5px;">· F${r.floor}</span></div>
              <div class="room-row-sub">${r.size}</div>
            </div>
            <div class="room-row-price" style="color:${r.status === "occupied" ? "#6c574b" : r.status === "facility" ? "#6a4d37" : "#9c4d27"}">
              ${r.status === "facility" ? (r.isGym ? "GYM" : "Area") : r.status === "occupied" ? "Full" : fmtIDR(r.price)}
            </div>
          </button>`).join("")}
      </div>
      <div class="link-row">
        <a class="ext-link" href="${prop.mapsUrl}" target="_blank" rel="noopener">Maps</a>
        <a class="ext-link" href="locations.html">Branches</a>
      </div>
    `;
    content.querySelectorAll(".room-row").forEach(btn => {
      btn.addEventListener("click", () => selectRoom(btn.dataset.rid, true));
    });
    footer.innerHTML = `<a class="btn-wa" href="${waLink(prop, null)}" target="_blank" rel="noopener">WhatsApp Admin</a>`;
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
    mainCta.textContent = "Enter →";
    backBtn.style.display = "none";
    $("hudControls").style.display = "none";
  } else if (state.stage === "inside") {
    mainCta.textContent = "Inspect →";
    backBtn.style.display = "inline-flex";
    backBtn.textContent = "← Exterior";
    $("hudControls").style.display = "flex";
  } else {
    mainCta.textContent = "Next →";
    backBtn.style.display = "inline-flex";
    backBtn.textContent = "← Inside";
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
  render2DPlan(); renderSheet(); updateControlsUI();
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
  render2DPlan(); renderSheet(); updateControlsUI();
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
  render2DPlan(); renderSheet(); updateControlsUI();
}

function stepRoom(dir) {
  const list = getProp().rooms;
  if (!list.length) return;
  const idx = list.findIndex(r => r.id === state.selectedRoomId);
  selectRoom(list[(idx + dir + list.length) % list.length].id, false);
}

function setFloor(floor) {
  state.floor = floor;
  if (state.stage === "building") state.stage = "inside";
  applyVisibilityAndHighlights();
  if (state.stage === "inside") applyStageCamera("inside", true);
  render2DPlan(); renderSheet(); updateControlsUI();
}

function setMode(mode) {
  if (mode === "3d") {
    if (!state.webglOk) {
      if (window.THREE && initThree()) {
        state.explorerReady = true;
        state.mode = "3d";
        buildPropertyScene();
      } else {
        showToast("3D unavailable — staying on 2D.");
        state.mode = "2d";
      }
    } else state.mode = "3d";
  } else state.mode = "2d";

  updateControlsUI();
  if (state.mode === "2d") render2DPlan();
  else { handleResize(); applyVisibilityAndHighlights(); }
}

function stopWalkTour() {
  if (state.tourTimer) {
    clearInterval(state.tourTimer);
    state.tourTimer = null;
    const wt = $("btnWalkTour");
    if (wt) { wt.classList.remove("active"); wt.textContent = "Tour"; }
  }
}

function toggleWalkTour() {
  if (state.tourTimer) { stopWalkTour(); return; }
  const prop = getProp();
  const sequence = ["__building__", "__inside__", ...prop.rooms.map(r => r.id)];
  state.tourIdx = 0;
  $("btnWalkTour").classList.add("active");
  $("btnWalkTour").textContent = "Stop";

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
    $("btnWalkTour").textContent = "Stop";
  };
  advance();
  state.tourTimer = setInterval(advance, 3200);
}

function tryBootThree() {
  if (state.mode === "2d") {
    state.explorerReady = true;
    render2DPlan(); renderSheet(); updateControlsUI();
    return;
  }

  if (window.THREE) {
    const ok = initThree();
    state.explorerReady = true;
    if (ok) { state.mode = "3d"; buildPropertyScene(); }
    else { state.mode = "2d"; showToast("WebGL unavailable — 2D mode."); }
    render2DPlan(); renderSheet(); updateControlsUI();
    return;
  }

  state.mode = "2d";
  render2DPlan(); renderSheet(); updateControlsUI();
  showToast("Loading 3D…", 2000);

  let tries = 0;
  const poll = setInterval(() => {
    tries++;
    if (window.THREE) {
      clearInterval(poll);
      if (!state.explorerReady && initThree()) {
        state.explorerReady = true;
        state.mode = "3d";
        buildPropertyScene();
        updateControlsUI();
      }
    } else if (tries >= 20) {
      clearInterval(poll);
      state.explorerReady = true;
      showToast("3D offline — 2D mode.");
    }
  }, 250);
}

function bindExplorerEvents() {
  document.querySelectorAll(".prop-tab").forEach(btn => btn.addEventListener("click", () => selectProperty(btn.dataset.prop)));
  document.querySelectorAll(".step-btn").forEach(btn => btn.addEventListener("click", () => setStage(btn.dataset.stage)));
  document.querySelectorAll("#floorControls .chip").forEach(btn => btn.addEventListener("click", () => setFloor(btn.dataset.floor)));
  $("btnAvailOnly").addEventListener("click", () => {
    state.availableOnly = !state.availableOnly;
    applyVisibilityAndHighlights(); render2DPlan(); renderSheet(); updateControlsUI();
  });
  $("btnWalkTour").addEventListener("click", toggleWalkTour);
  $("btnResetCam").addEventListener("click", () => { stopWalkTour(); applyStageCamera(state.stage, true); });
  $("btnMainCta").addEventListener("click", () => {
    if (state.stage === "building") setStage("inside");
    else if (state.stage === "inside") setStage("room");
    else stepRoom(1);
  });
  $("btnBackStage").addEventListener("click", () => setStage(state.stage === "room" ? "inside" : "building"));
  $("btnMode3D").addEventListener("click", () => setMode("3d"));
  $("btnMode2D").addEventListener("click", () => setMode("2d"));
  $("btnQLite").addEventListener("click", () => { state.quality = "lite"; applyQualitySettings(); updateControlsUI(); });
  $("btnQStd").addEventListener("click", () => { state.quality = "std"; applyQualitySettings(); updateControlsUI(); });
  $("sheetHandle").addEventListener("click", () => { state.sheetCollapsed = !state.sheetCollapsed; updateControlsUI(); });
  $("closeBannerBtn").addEventListener("click", () => $("sampleBanner").classList.remove("show"));
  window.addEventListener("resize", () => {
    if (state.webglOk) { handleResize(); if (state.mode === "3d") requestRender(); }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  if (DATA.showDraftBanner) $("sampleBanner").classList.add("show");
  bindExplorerEvents();
  requestAnimationFrame(tryBootThree);
});
