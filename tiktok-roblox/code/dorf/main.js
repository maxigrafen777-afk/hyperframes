/* eslint-disable */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { makePost } from "./post.js";

const W = 1080,
  H = 1920;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, p) => a + (b - a) * p;
const io = (p) => {
  p = clamp(p, 0, 1);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
};
const oq = (p) => {
  p = clamp(p, 0, 1);
  return 1 - Math.pow(1 - p, 3);
};
const back = (p) => {
  p = clamp(p, 0, 1);
  const c1 = 1.9,
    c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lv = (a, b, p) => a.clone().lerp(b, p);

const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

function ctex(w, h, draw, rep) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (rep) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...rep);
  }
  return t;
}
const mat = (c, o = {}) =>
  new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0, ...o });
const RB = (w, h, d, r) =>
  new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
function M(geo, m, parent, x = 0, y = 0, z = 0, cast = true) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = cast;
  o.receiveShadow = true;
  if (parent) parent.add(o);
  return o;
}
function Gp(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (parent) parent.add(g);
  return g;
}
const rr = (g, x, y, w, h, r) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};

// ---------- sky ----------
scene.background = ctex(64, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, "#3d9be9");
  gr.addColorStop(0.55, "#8ccaf7");
  gr.addColorStop(1, "#d6eefc");
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});
const cloudTex = ctex(512, 256, (g, w, h) => {
  const blobs = [
    [150, 170, 80],
    [240, 130, 105],
    [340, 150, 85],
    [410, 180, 60],
    [90, 190, 55],
    [280, 190, 80],
  ];
  g.fillStyle = "#e3eef8";
  for (const [x, y, r] of blobs) {
    g.beginPath();
    g.arc(x, y + 10, r, 0, 7);
    g.fill();
  }
  g.fillStyle = "#ffffff";
  for (const [x, y, r] of blobs) {
    g.beginPath();
    g.arc(x - 4, y - 2, r * 0.94, 0, 7);
    g.fill();
  }
});
function cloud(x, y, z, s) {
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: cloudTex, fog: false, depthWrite: false }),
  );
  sp.position.set(x, y, z);
  sp.scale.set(s * 2, s, 1);
  scene.add(sp);
  return sp;
}
const clouds = [
  cloud(-16, 15, -42, 9),
  cloud(4, 19, -48, 11),
  cloud(22, 14, -40, 8),
  cloud(-6, 10, -34, 6),
  cloud(30, 9, -20, 7),
  cloud(-28, 11, -22, 7),
  cloud(12, 8, -30, 5),
];

// ---------- lights ----------
const hemi = new THREE.HemisphereLight("#eaf4ff", "#cdbfa8", 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff4e0", 2.5);
sun.position.set(-8, 14, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 });
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 4;
sun.target.position.set(2, 0, -3);
scene.add(sun, sun.target);
const fillL = new THREE.DirectionalLight("#dfeaff", 0.55);
fillL.position.set(10, 5, 8);
scene.add(fillL);

function brickTex(base, mortar = "#e9dccd") {
  return ctex(256, 256, (g, w, h) => {
    g.fillStyle = mortar;
    g.fillRect(0, 0, w, h);
    const bh = 16,
      bw = 42;
    let s = 7;
    for (let r = 0; r < h / bh; r++)
      for (let c = -1; c < w / bw + 1; c++) {
        s = (s * 9301 + 49297) % 233280;
        const k = s / 233280;
        const col = new THREE.Color(base).offsetHSL(0, 0, (k - 0.5) * 0.06);
        g.fillStyle = "#" + col.getHexString();
        g.fillRect(c * bw + ((r % 2) * bw) / 2 + 2, r * bh + 2, bw - 4, bh - 4);
      }
  });
}
function plasterTex(base) {
  return ctex(128, 128, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,0.10)";
    for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 2);
  });
}
const glassM = mat("#7fb8e8", {
  roughness: 0.15,
  metalness: 0.1,
  emissive: "#2a5b8a",
  emissiveIntensity: 0.15,
});
const frameM = mat("#ffffff", { roughness: 0.5 });
function windowAt(parent, x, y, z, w, h, ry = 0) {
  const g = Gp(parent, x, y, z);
  g.rotation.y = ry;
  M(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.08), frameM, g, 0, 0, 0, false);
  M(new THREE.BoxGeometry(w, h, 0.1), glassM, g, 0, 0, 0.01, false);
  M(new THREE.BoxGeometry(0.06, h, 0.12), frameM, g, 0, 0, 0.02, false);
  M(new THREE.BoxGeometry(w, 0.06, 0.12), frameM, g, 0, h * 0.1, 0.02, false);
  M(new THREE.BoxGeometry(w + 0.3, 0.1, 0.22), frameM, g, 0, -h / 2 - 0.12, 0.08, false);
  return g;
}
function roofPrism(parent, w, d, h, color, y) {
  // gable along x
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 - 0.25, 0);
  shape.lineTo(w / 2 + 0.25, 0);
  shape.lineTo(0, h);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d + 0.5, bevelEnabled: false });
  geo.translate(0, 0, -(d + 0.5) / 2);
  return M(geo, mat(color, { roughness: 0.7 }), parent, 0, y, 0);
}
function house(x, z, w, h, d, wall, roof, opt = {}) {
  const g = Gp(scene, x, 0, z);
  g.rotation.y = opt.ry || 0;
  const tex = opt.brick ? brickTex(wall) : plasterTex(wall);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(w / 2.4, h / 2.4);
  M(new THREE.BoxGeometry(w, h, d), mat("#ffffff", { map: tex }), g, 0, h / 2, 0);
  M(new THREE.BoxGeometry(w + 0.12, 0.18, d + 0.12), mat("#ffffff"), g, 0, h, 0);
  if (roof) roofPrism(g, w, d, opt.roofH || w * 0.42, roof, h + 0.09);
  const floors = Math.max(1, Math.floor((h - 0.4) / 2.2)),
    cols = Math.max(1, Math.floor(w / 1.9));
  for (let f = 0; f < floors; f++)
    for (let c = 0; c < cols; c++) {
      const wx = -w / 2 + (c + 0.5) * (w / cols),
        wy = 1.5 + f * 2.2 + (opt.door && f === 0 ? 0.3 : 0);
      if (opt.door && f === 0 && c === Math.floor(cols / 2)) continue;
      windowAt(g, wx, wy, d / 2 + 0.02, 0.85, 1.15);
    }
  if (opt.door) {
    const dc = opt.doorC || "#2f6fd6";
    M(new THREE.BoxGeometry(1.1, 1.9, 0.1), mat(dc), g, 0, 0.95, d / 2 + 0.04);
    M(new THREE.BoxGeometry(1.4, 0.18, 0.5), mat("#ffffff"), g, 0, 0.09, d / 2 + 0.22);
    M(new THREE.BoxGeometry(1.32, 0.1, 0.14), frameM, g, 0, 1.95, d / 2 + 0.06);
  }
  return g;
}
function signTex(text, bg, fg, w = 512, h = 128) {
  return ctex(w, h, (g) => {
    g.fillStyle = bg;
    rr(g, 0, 0, w, h, 18);
    g.fill();
    g.fillStyle = fg;
    g.font = `900 ${h * 0.56}px Inter`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, w / 2, h / 2 + 4);
  });
}
function sign(parent, text, x, y, z, w, h, bg, fg) {
  const m = M(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map: signTex(text, bg, fg, 512, Math.round((512 * h) / w)),
      roughness: 0.6,
    }),
    parent,
    x,
    y,
    z,
    false,
  );
  return m;
}
const flagCols = ["#e94b4b", "#f5c242", "#4aa3e8", "#5cc46a", "#f07fb4", "#ffffff"];
function bunting(a, b, sag) {
  const n = Math.round(a.distanceTo(b) / 0.55);
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const p = i / 40;
    const v = lv(a, b, p);
    v.y -= sag * 4 * p * (1 - p);
    pts.push(v);
  }
  scene.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: "#555" }),
    ),
  );
  const tri = new THREE.BufferGeometry();
  tri.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, 0, -0.42, 0], 3),
  );
  tri.computeVertexNormals();
  for (let i = 1; i < n; i++) {
    const p = i / n;
    const v = lv(a, b, p);
    v.y -= sag * 4 * p * (1 - p);
    const m = new THREE.Mesh(
      tri,
      new THREE.MeshStandardMaterial({
        color: flagCols[i % flagCols.length],
        side: THREE.DoubleSide,
        roughness: 0.8,
      }),
    );
    m.position.copy(v);
    m.lookAt(v.clone().add(V(-(b.z - a.z), 0, b.x - a.x)));
    m.castShadow = true;
    scene.add(m);
  }
}
function tree(x, z, s = 1) {
  const g = Gp(scene, x, 0, z);
  g.scale.setScalar(s);
  M(new THREE.CylinderGeometry(0.16, 0.2, 1.8, 10), mat("#8a5a3b"), g, 0, 0.9, 0);
  const lm = mat("#5bbf5f", { roughness: 0.8 });
  for (const [a, b, c, r] of [
    [0, 2.4, 0, 0.95],
    [0.6, 2.1, 0.2, 0.7],
    [-0.55, 2.15, -0.1, 0.72],
    [0.1, 2.9, -0.2, 0.7],
  ])
    M(new THREE.SphereGeometry(r, 20, 14), lm, g, a, b, c);
}
const lampMats = [];
function lamp(x, z) {
  const g = Gp(scene, x, 0, z);
  M(
    new THREE.CylinderGeometry(0.07, 0.1, 3.4, 10),
    mat("#3a3f4a", { metalness: 0.3 }),
    g,
    0,
    1.7,
    0,
  );
  const lm_ = mat("#fff8d8", { emissive: "#fff0b0", emissiveIntensity: 0.3 });
  lampMats.push(lm_);
  M(RB(0.4, 0.5, 0.4, 0.08), lm_, g, 0, 3.55, 0);
  M(new THREE.ConeGeometry(0.34, 0.25, 4), mat("#3a3f4a"), g, 0, 3.9, 0).rotation.y = Math.PI / 4;
}
function bench(x, z, ry) {
  const g = Gp(scene, x, 0, z);
  g.rotation.y = ry;
  const wd = mat("#c98a4e");
  M(RB(1.8, 0.1, 0.5, 0.03), wd, g, 0, 0.5, 0);
  M(RB(1.8, 0.4, 0.08, 0.03), wd, g, 0, 0.85, -0.24);
  for (const s of [-0.75, 0.75])
    M(new THREE.BoxGeometry(0.08, 0.5, 0.45), mat("#3a3f4a"), g, s, 0.25, 0);
}
function planter(x, z) {
  const g = Gp(scene, x, 0, z);
  M(RB(1.2, 0.6, 1.2, 0.06), mat("#f4ede4"), g, 0, 0.3, 0);
  const fc = ["#ff6b8a", "#ffd34d", "#ffffff", "#b07cf0"];
  for (let i = 0; i < 9; i++)
    M(
      new THREE.SphereGeometry(0.13, 10, 8),
      mat(fc[i % 4]),
      g,
      ((i % 3) - 1) * 0.32,
      0.68,
      (Math.floor(i / 3) - 1) * 0.32,
    );
  M(new THREE.BoxGeometry(1.0, 0.1, 1.0), mat("#5bbf5f"), g, 0, 0.6, 0);
}
// seeded random
let seed = 11;
const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
const pick = (a) => a[Math.floor(rnd() * a.length)];
// ground: grass + hills
const grassTex = ctex(
  256,
  256,
  (g) => {
    g.fillStyle = "#63c447";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = i % 2 ? "rgba(90,180,60,0.5)" : "rgba(140,220,100,0.5)";
      g.fillRect(rnd() * 256, rnd() * 256, 3, 6);
    }
  },
  [80, 80],
);
M(
  new THREE.PlaneGeometry(600, 600),
  mat("#ffffff", { map: grassTex, roughness: 1 }),
  scene,
  0,
  0,
  0,
  false,
).rotation.x = -Math.PI / 2;
for (let i = 0; i < 26; i++) {
  const a = (i / 26) * Math.PI * 2,
    r = 150 + rnd() * 60;
  const h = M(
    new THREE.SphereGeometry(30 + rnd() * 25, 24, 12),
    mat(pick(["#5fbf45", "#74cc52", "#4fae3e"]), { roughness: 1 }),
    scene,
    Math.cos(a) * r,
    -12,
    Math.sin(a) * r - 20,
    false,
  );
  h.scale.y = 0.55;
}
// fields
const fieldCols = ["#f2d35a", "#9ad65a", "#d98f4a", "#7cc95a"];
for (let i = 0; i < 10; i++) {
  const x = (i % 2 ? 1 : -1) * (60 + rnd() * 40),
    z = -80 + i * 22;
  M(
    new THREE.BoxGeometry(30, 0.1, 18),
    mat(fieldCols[i % 4], { roughness: 1 }),
    scene,
    x,
    0.02,
    z,
    false,
  );
}
// main street (z from +90 to -62), cross streets
const ROADW = 6,
  Z0 = 90,
  Z1 = -62;
const asph = mat("#4d525e", { roughness: 0.95 }),
  walk = mat("#d9d6d0", { roughness: 0.9 }),
  curb = mat("#f2f0ea");
function road(x, z, w, l, alongZ) {
  const g = Gp(scene, x, 0, z);
  if (!alongZ) g.rotation.y = Math.PI / 2;
  M(new THREE.BoxGeometry(w, 0.06, l), asph, g, 0, 0.03, 0, false);
  for (const s of [-1, 1]) {
    M(new THREE.BoxGeometry(2.2, 0.16, l), walk, g, s * (w / 2 + 1.1), 0.08, 0, false);
    M(new THREE.BoxGeometry(0.16, 0.18, l), curb, g, s * (w / 2 + 0.08), 0.09, 0, false);
  }
  for (let d = -l / 2 + 2; d < l / 2 - 1; d += 4)
    M(new THREE.BoxGeometry(0.16, 0.07, 2), mat("#ffffff"), g, 0, 0.04, d, false);
}
road(0, (Z0 + Z1) / 2, ROADW, Z0 - Z1, true);
for (const zc of [45, 5, -35]) road(0, zc, 5, 120, false);
// houses
const WALLS = [
  "#ff9ec4",
  "#c7a6ff",
  "#8fd3ff",
  "#ffe27a",
  "#a7f0c0",
  "#ffb98a",
  "#ff8f8f",
  "#b9e8ff",
];
const ROOFS = ["#e8463f", "#4a7fe0", "#3fae5a", "#8a4fe0", "#f08a2e"];
function fence(x, z, l, alongZ) {
  const g = Gp(scene, x, 0, z);
  if (!alongZ) g.rotation.y = Math.PI / 2;
  const fm = mat("#ffffff");
  M(new THREE.BoxGeometry(0.06, 0.08, l), fm, g, 0, 0.55, 0);
  M(new THREE.BoxGeometry(0.06, 0.08, l), fm, g, 0, 0.3, 0);
  for (let d = -l / 2; d <= l / 2; d += 0.45)
    M(new THREE.BoxGeometry(0.1, 0.8, 0.08), fm, g, 0, 0.4, d);
}
function bush(x, z, s) {
  M(
    new THREE.SphereGeometry(0.6 * s, 12, 10),
    mat(pick(["#3fae4f", "#57c45a", "#2f9e48"])),
    scene,
    x,
    0.45 * s,
    z,
  );
}
function row(side, xr, zA, zB, step, gardens) {
  for (let z = zA; z > zB; z -= step) {
    if ([45, 5, -35].some((c) => Math.abs(z - c) < 4.5)) continue;
    const w = 5 + rnd() * 1.4,
      h = 5 + rnd() * 3.5;
    house(side * xr, z, w, h, 5, pick(WALLS), pick(ROOFS), {
      door: true,
      ry: side < 0 ? Math.PI / 2 : -Math.PI / 2,
      doorC: pick(["#2f6fd6", "#e8463f", "#ffcf2e", "#8a4fe0"]),
    });
    if (gardens) {
      fence(side * (ROADW / 2 + 2.4), z, step - 1.2, true);
      if (rnd() < 0.6) bush(side * (xr - 4), z + step / 2 - 0.6, 0.8 + rnd() * 0.5);
      if (rnd() < 0.5) tree(side * (xr - 4.2), z - step / 2 + 1.0, 0.8 + rnd() * 0.4);
    }
  }
}
row(-1, 11, 86, -50, 7, true);
row(1, 11, 86, -50, 7, true);
row(-1, 25, 80, -48, 8, false);
row(1, 25, 80, -48, 8, false);
row(-1, 40, 72, -40, 9, false);
row(1, 40, 72, -40, 9, false);
for (let z = 84; z > -50; z -= 14) {
  lamp(-(ROADW / 2 + 1.6), z);
  lamp(ROADW / 2 + 1.6, z - 7);
}
// Rathaus at the end
const hall = house(0, -76, 16, 8.4, 6, "#c9503e", null, {
  brick: true,
  door: true,
  doorC: "#2f6fd6",
});
hall.scale.setScalar(1.5);
M(new THREE.BoxGeometry(16.4, 0.6, 6.4), mat("#f4ede4"), hall, 0, 8.6, 0);
sign(hall, "RATHAUS", 0, 7.2, 3.06, 6.5, 1.1, "#ffffff", "#2f5fb3");
const tower = Gp(scene, 0, 0, -84);
tower.scale.setScalar(1.5);
M(new THREE.BoxGeometry(4, 16, 4), mat("#f7f3ec"), tower, 0, 8, 0);
M(new THREE.BoxGeometry(4.4, 0.4, 4.4), mat("#ffffff"), tower, 0, 16, 0);
M(new THREE.ConeGeometry(3.2, 3.6, 4, 1), mat("#4f9e6a"), tower, 0, 17.9, 0).rotation.y =
  Math.PI / 4;
const clockTex = ctex(256, 256, (g) => {
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.arc(128, 128, 120, 0, 7);
  g.fill();
  g.lineWidth = 14;
  g.strokeStyle = "#2b2b2b";
  g.stroke();
  g.fillStyle = "#2b2b2b";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.fillRect(128 + Math.sin(a) * 92 - 5, 128 - Math.cos(a) * 92 - 5, 10, 10);
  }
  g.lineCap = "round";
  g.lineWidth = 12;
  g.beginPath();
  g.moveTo(128, 128);
  g.lineTo(178, 98);
  g.stroke();
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(128, 128);
  g.lineTo(118, 43);
  g.stroke();
});
M(
  new THREE.CircleGeometry(1.5, 40),
  new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.4 }),
  tower,
  0,
  13.5,
  2.02,
  false,
);
// plaza + fountain in front of Rathaus
M(
  new THREE.BoxGeometry(30, 0.12, 14),
  mat("#efe6d8", { roughness: 0.9 }),
  scene,
  0,
  0.06,
  -62,
  false,
);
const fnt = Gp(scene, 0, 0, -61);
M(new THREE.CylinderGeometry(2.4, 2.6, 0.6, 32), mat("#f4ede4"), fnt, 0, 0.3, 0);
M(
  new THREE.CylinderGeometry(2.1, 2.1, 0.1, 32),
  mat("#5fc4f0", { roughness: 0.1, emissive: "#1f6f9a", emissiveIntensity: 0.2 }),
  fnt,
  0,
  0.56,
  0,
);
M(new THREE.CylinderGeometry(0.3, 0.4, 1.6, 16), mat("#f4ede4"), fnt, 0, 1.2, 0);
for (const x of [-11, 11]) {
  tree(x, -60, 1.3);
}
// bunting across the street
for (const z of [70, 40, 10, -20, -50]) bunting(V(-9.6, 6.2, z), V(9.6, 6.2, z), 1.0);
// extra clouds high up
clouds.forEach((c) => (c.visible = false));
const far = [];
for (let i = 0; i < 14; i++)
  far.push(cloud(-160 + i * 24 + rnd() * 10, 30 + rnd() * 25, -260 - rnd() * 60, 26 + rnd() * 14));
// lighting for a big area
sun.position.set(-40, 80, 60);
sun.target.position.set(0, 0, 0);
scene.add(sun.target);
Object.assign(sun.shadow.camera, {
  left: -110,
  right: 110,
  top: 110,
  bottom: -110,
  near: 1,
  far: 300,
});
sun.shadow.camera.updateProjectionMatrix();
sun.intensity = 2.4;
hemi.intensity = 1.3;
// camera + post
const cam = new THREE.PerspectiveCamera(50, W / H, 0.5, 900);
const post = makePost(renderer, scene, cam, W, H);
const SHOTS = {
  1: { p: V(0, 42, 108), l: V(0, 0, -45), fov: 52 }, // Drohne über dem Ortseingang, Straße bis zum Rathaus
  2: { p: V(0, 130, 10), l: V(0, 0, 9), fov: 60 }, // senkrecht von oben
  3: { p: V(0, 7, -36), l: V(0, 8, -78), fov: 50 }, // tief, Rathaus am Ende
};
window.renderAt = (t) => {
  let s;
  const k = Math.round(t);
  if (t >= 100) {
    const u = Math.min(1, (t - 100) / 7),
      e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    s = {
      p: V(Math.sin(u * 3) * 2, 55 - 40 * e, 125 - 140 * e),
      l: V(0, 2 + 8 * e, -40 - 40 * e),
      fov: 50,
    };
  } else s = SHOTS[k] || SHOTS[1];
  cam.position.copy(s.p);
  cam.up.set(0, 1, 0);
  if (k === 2) cam.up.set(0, 0, -1);
  far.forEach((c) => (c.visible = k !== 2));
  cam.lookAt(s.l);
  cam.fov = s.fov;
  cam.updateProjectionMatrix();
  const G = post.grade.uniforms;
  G.sat.value = 1.25;
  G.vig.value = 0.05;
  G.warm.value = 0.015;
  G.tilt.value = k === 1 || t >= 100 ? 0.0022 : 0;
  G.tiltY.value = 0.45;
  post.dof.enabled = false;
  post.bloom.strength = 0.08;
  post.render(Math.round(t * 30));
  renderer.getContext().finish();
};
window.renderAt(1);
window.READY = true;
