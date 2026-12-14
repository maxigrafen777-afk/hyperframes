/* eslint-disable */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { makePost } from "./post.js";

const W = 1920,
  H = 1080;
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

// ---------- ground ----------
const tileTex = ctex(
  256,
  256,
  (g, w, h) => {
    g.fillStyle = "#e6ded3";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        const v = 222 + ((i * 7 + j * 13) % 3) * 6;
        g.fillStyle = `rgb(${v + 10},${v + 3},${v - 8})`;
        g.fillRect(i * 128 + 3, j * 128 + 3, 122, 122);
      }
  },
  [60, 60],
);
M(
  new THREE.PlaneGeometry(120, 120),
  mat("#ffffff", { map: tileTex, roughness: 0.9 }),
  scene,
  0,
  0,
  0,
  false,
).rotation.x = -Math.PI / 2;

// ---------- town ----------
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

// main hall: red brick "HUNDESCHULE" + clock tower
const hall = house(0, -13, 11, 6.4, 4, "#c9503e", null, { brick: true, door: true });
M(new THREE.BoxGeometry(11.4, 0.5, 4.4), mat("#f4ede4"), hall, 0, 6.5, 0);
sign(hall, "RATHAUS", 0, 5.4, 2.06, 4.6, 0.8, "#ffffff", "#2f5fb3");
const tower = Gp(scene, 0, 0, -16.5);
M(new THREE.BoxGeometry(3, 12, 3), mat("#f7f3ec"), tower, 0, 6, 0);
M(new THREE.BoxGeometry(3.3, 0.3, 3.3), mat("#ffffff"), tower, 0, 12, 0);
M(new THREE.ConeGeometry(2.4, 2.6, 4, 1), mat("#4f9e6a"), tower, 0, 13.4, 0).rotation.y =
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
  g.lineTo(128 + 50, 128 - 30);
  g.stroke();
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(128, 128);
  g.lineTo(128 - 10, 128 - 85);
  g.stroke();
});
M(
  new THREE.CircleGeometry(1.15, 40),
  new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.4 }),
  tower,
  0,
  10.2,
  1.52,
  false,
);

// pastel row houses
const HS = [
  [-9.2, -12, 6.5, 8.6, 4, "#f2a0a8", "#c9503e", {}],
  [-15, -11, 5.5, 7, 4, "#f5d77a", "#5a86c9", { door: true }],
  [9.2, -12.5, 6.5, 9.2, 4, "#86c5f0", "#c95858", {}],
  [15, -11, 5.4, 7.2, 4, "#a7dcb0", "#c9503e", { door: true }],
  [-20, -9, 5, 6.5, 4, "#c7b3ef", "#4f9e6a", {}],
  [20.5, -9, 5, 7.5, 4, "#f7b98a", "#5a86c9", {}],
  // right side street (Bello's corner)
  [12.6, -3.2, 5, 6.2, 4, "#f2a0a8", "#5a86c9", { door: true, ry: -Math.PI / 2, doorC: "#e8c24a" }],
  [12.6, 2.6, 5.4, 7.6, 4, "#f5d77a", "#c9503e", { ry: -Math.PI / 2 }],
  [12.4, 8, 5, 6.4, 4, "#86c5f0", "#4f9e6a", { door: true, ry: -Math.PI / 2 }],
  // left side
  [-12.6, -3, 5, 7, 4, "#a7dcb0", "#c95858", { door: true, ry: Math.PI / 2 }],
  [-12.6, 3, 5, 6.2, 4, "#c7b3ef", "#5a86c9", { ry: Math.PI / 2 }],
  // behind camera (for reverse angles)
  [-4, 16, 6, 7, 4, "#86c5f0", "#c9503e", { ry: Math.PI }],
  [4, 16, 6, 8, 4, "#f2a0a8", "#4f9e6a", { ry: Math.PI }],
];
for (const h of HS) house(...h);
house(9.2, -12.5, 0.01, 0.01, 0.01, "#fff", null); // noop spacer

// bunting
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
bunting(V(-11, 7.5, -10.8), V(11, 7.5, -10.8), 1.2);

bunting(V(12, 5.5, -5), V(12, 5.5, 10), 1.0);

// trees, lamps, benches, planters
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
tree(-7, -8.5, 1.1);
tree(7, -8.5, 1.15);
tree(-10.5, 5, 1);
tree(10.3, 5.6, 0.9);
tree(-4.8, 9, 1);
lamp(-4.5, -6.5);
lamp(4.5, -6.5);
lamp(10.8, -0.5);
lamp(-10.5, 0.5);
bench(-6, -7.6, 0);
bench(6.5, -7.6, 0);
planter(-2.6, -8.3);
planter(2.6, -8.3);
planter(10.6, 3.3);
// fountain
{
  const g = Gp(scene, -6.5, 0, -2.8);
  M(new THREE.CylinderGeometry(1.5, 1.6, 0.55, 32), mat("#f4ede4"), g, 0, 0.27, 0);
  M(
    new THREE.CylinderGeometry(1.3, 1.3, 0.1, 32),
    mat("#6cc3f0", { roughness: 0.1, emissive: "#2d8ccc", emissiveIntensity: 0.2 }),
    g,
    0,
    0.5,
    0,
  );
  M(new THREE.CylinderGeometry(0.18, 0.25, 1.4, 12), mat("#f4ede4"), g, 0, 0.9, 0);
  M(new THREE.CylinderGeometry(0.6, 0.3, 0.25, 24), mat("#f4ede4"), g, 0, 1.6, 0);
}

// ---------- faces ----------
const ink = "#262022";
function faceTex(kind, o = {}) {
  return ctex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const ey = 108,
      ex = 58,
      lx = o.look || 0,
      ly = o.lookY || 0;
    const eye = (x) => {
      g.fillStyle = ink;
      g.beginPath();
      g.ellipse(x + lx, ey + ly, 15, 21, 0, 0, 7);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(x + lx + 5, ey + ly - 8, 5.5, 0, 7);
      g.fill();
    };
    const happy = (x) => {
      g.strokeStyle = ink;
      g.lineWidth = 9;
      g.lineCap = "round";
      g.beginPath();
      g.arc(x, ey + 10, 15, Math.PI * 1.1, Math.PI * 1.9);
      g.stroke();
    };
    const brow = (x, s, a = 0) => {
      g.strokeStyle = o.browC || "#4a3022";
      g.lineWidth = 8;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x - 15, ey - 36 + s * a);
      g.lineTo(x + 15, ey - 36 - s * a);
      g.stroke();
    };
    if (kind === "wink") {
      eye(128 - ex);
      happy(128 + ex);
    } else if (kind === "happy") {
      happy(128 - ex);
      happy(128 + ex);
    } else {
      eye(128 - ex);
      eye(128 + ex);
    }
    brow(128 - ex, 1, o.brow || 0);
    brow(128 + ex, -1, o.brow || 0);
    g.fillStyle = "rgba(240,120,110,0.28)";
    g.beginPath();
    g.ellipse(128 - 82, 158, 18, 10, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.ellipse(128 + 82, 158, 18, 10, 0, 0, 7);
    g.fill();
    if (o.wrinkles) {
      g.strokeStyle = "rgba(120,70,50,0.55)";
      g.lineWidth = 4;
      g.lineCap = "round";
      for (const sx of [-1, 1]) {
        const x = 128 + sx * 96;
        for (const dy of [-8, 2]) {
          g.beginPath();
          g.moveTo(x, ey + dy);
          g.lineTo(x + sx * 14, ey + dy + (dy < 0 ? -6 : 6));
          g.stroke();
        }
      }
    }
    if (o.stache) {
      g.fillStyle = o.stache;
      g.beginPath();
      g.moveTo(128, 138);
      g.bezierCurveTo(100, 122, 72, 132, 64, 152);
      g.bezierCurveTo(86, 146, 104, 150, 128, 146);
      g.bezierCurveTo(152, 150, 170, 146, 192, 152);
      g.bezierCurveTo(184, 132, 156, 122, 128, 138);
      g.fill();
    }
    if (o.beard) {
      g.fillStyle = o.beard;
      g.beginPath();
      g.moveTo(40, 120);
      g.quadraticCurveTo(44, 250, 128, 252);
      g.quadraticCurveTo(212, 250, 216, 120);
      g.lineTo(196, 120);
      g.quadraticCurveTo(190, 200, 128, 196);
      g.quadraticCurveTo(66, 200, 60, 120);
      g.closePath();
      g.fill();
      g.beginPath();
      g.ellipse(128, 142, 40, 10, 0, 0, 7);
      g.fill();
    }
    if (o.freckles) {
      g.fillStyle = "rgba(150,80,50,0.55)";
      for (const [x, y] of [
        [-92, 140],
        [-78, 150],
        [-98, 156],
        [-70, 138],
        [92, 140],
        [78, 150],
        [98, 156],
        [70, 138],
      ]) {
        g.beginPath();
        g.arc(128 + x, y, 4, 0, 7);
        g.fill();
      }
    }
    if (o.plaster) {
      g.save();
      g.translate(196, 150);
      g.rotate(-0.5);
      g.fillStyle = "#f3c79a";
      g.fillRect(-26, -10, 52, 20);
      g.fillStyle = "#e0a878";
      g.fillRect(-9, -10, 18, 20);
      g.restore();
    }
    g.strokeStyle = ink;
    g.lineWidth = 8;
    g.lineCap = "round";
    if (o.mouth === "open") {
      g.fillStyle = "#5a1f22";
      g.beginPath();
      g.moveTo(98, 160);
      g.quadraticCurveTo(128, 205, 158, 160);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = "#e86c6c";
      g.beginPath();
      g.ellipse(128, 182, 14, 7, 0, 0, 7);
      g.fill();
    } else if (o.mouth === "flat") {
      g.beginPath();
      g.moveTo(108, 160);
      g.lineTo(148, 156);
      g.stroke();
    } else if (o.mouth === "o") {
      g.fillStyle = "#5a1f22";
      g.beginPath();
      g.ellipse(128, 172, 12, 15, 0, 0, 7);
      g.fill();
      g.stroke();
    } else {
      g.beginPath();
      g.arc(128, 150, 26, Math.PI * 0.2, Math.PI * 0.8);
      g.stroke();
    }
  });
}
function dogFaceTex(o = {}) {
  return ctex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const ey = 120,
      ex = 62,
      lx = o.look || 0;
    for (const s of [-1, 1]) {
      const x = 128 + s * ex;
      g.fillStyle = ink;
      g.beginPath();
      g.ellipse(x + lx, ey, 26, 30, 0, 0, 7);
      g.fill();
      g.fillStyle = "#6b4a33";
      g.beginPath();
      g.ellipse(x + lx, ey + 4, 18, 22, 0, 0, 7);
      g.fill();
      g.fillStyle = ink;
      g.beginPath();
      g.ellipse(x + lx, ey + 4, 11, 14, 0, 0, 7);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(x + lx + 8, ey - 11, 8, 0, 7);
      g.fill();
      g.beginPath();
      g.arc(x + lx - 8, ey + 12, 3.5, 0, 7);
      g.fill();
      if (o.lid) {
        g.fillStyle = o.furC;
        g.fillRect(x - 32, ey - 34, 64, 34 * o.lid);
        g.strokeStyle = ink;
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(x - 28, ey - 34 + 34 * o.lid);
        g.lineTo(x + 28, ey - 34 + 34 * o.lid);
        g.stroke();
      }
      g.strokeStyle = "#4a3022";
      g.lineWidth = 9;
      g.lineCap = "round";
      const b = (o.brow || 0) * s;
      g.beginPath();
      g.moveTo(x - 18, ey - 50 - b * 8);
      g.lineTo(x + 18, ey - 50 + b * 8);
      g.stroke();
    }
  });
}

// ---------- person ----------
function makePerson(o) {
  const root = Gp(scene);
  const P = { root };
  const skinM = mat(o.skin || "#f2c99a"),
    hoodM = mat(o.top),
    pantsM = mat(o.pants || "#2c3f73"),
    shoeM = mat(o.shoes || "#ffffff");
  P.hips = Gp(root, 0, 0.86, 0);
  P.legs = [-1, 1].map((s) => {
    const p = Gp(P.hips, s * 0.15, 0, 0);
    M(RB(0.28, 0.78, 0.32, 0.05), pantsM, p, 0, -0.4, 0);
    M(RB(0.3, 0.14, 0.42, 0.05), shoeM, p, 0, -0.8, 0.05);
    return p;
  });
  P.torso = Gp(P.hips, 0, 0, 0);
  M(RB(0.66, 0.74, 0.38, 0.08), hoodM, P.torso, 0, 0.37, 0);
  if (o.pocket !== false) {
    M(
      RB(0.4, 0.17, 0.04, 0.02),
      mat(new THREE.Color(o.top).offsetHSL(0, 0, -0.06)),
      P.torso,
      0,
      0.16,
      0.19,
    );
    for (const s of [-1, 1])
      M(
        new THREE.CylinderGeometry(0.014, 0.014, 0.18, 6),
        mat("#ffffff"),
        P.torso,
        s * 0.07,
        0.56,
        0.2,
      );
  }
  if (o.logo) M(new THREE.CircleGeometry(0.08, 24), mat("#ffffff"), P.torso, 0, 0.45, 0.192, false);
  M(RB(0.5, 0.12, 0.3, 0.05), hoodM, P.torso, 0, 0.75, -0.06);
  P.arms = [-1, 1].map((s) => {
    const p = Gp(P.torso, s * 0.43, 0.66, 0);
    M(RB(0.21, 0.6, 0.26, 0.06), hoodM, p, 0, -0.27, 0);
    const hd = M(RB(0.19, 0.17, 0.21, 0.07), skinM, p, 0, -0.64, 0);
    return p;
  });
  P.neck = Gp(P.torso, 0, 0.76, 0);
  P.head = Gp(P.neck, 0, 0.02, 0);
  M(RB(0.58, 0.54, 0.52, 0.16), skinM, P.head, 0, 0.28, 0);
  P.faceM = new THREE.MeshBasicMaterial({ transparent: true, map: o.faces.smile });
  P.faces = o.faces;
  M(new THREE.PlaneGeometry(0.5, 0.5), P.faceM, P.head, 0, 0.26, 0.262, false);
  const hairM = mat(o.hair || "#6b3d22", { roughness: 0.7 });
  P.hairM = hairM;
  if (o.hairStyle === "bun") {
    M(RB(0.62, 0.22, 0.56, 0.1), hairM, P.head, 0, 0.52, -0.01);
    M(new THREE.SphereGeometry(0.15, 16, 12), hairM, P.head, 0, 0.7, -0.08);
  } else if (o.hairStyle === "cap") {
    const cm = mat(o.capC || "#e84b4b");
    M(RB(0.62, 0.2, 0.56, 0.08), cm, P.head, 0, 0.56, 0);
    M(RB(0.5, 0.04, 0.26, 0.02), cm, P.head, 0, 0.47, 0.34);
    M(RB(0.6, 0.1, 0.5, 0.04), hairM, P.head, 0, 0.45, -0.03);
  } else {
    M(RB(0.62, 0.2, 0.57, 0.09), hairM, P.head, 0, 0.53, -0.01);
    M(RB(0.62, 0.12, 0.16, 0.05), hairM, P.head, 0.0, 0.47, 0.22).rotation.z = 0.08;
    M(RB(0.12, 0.3, 0.5, 0.04), hairM, P.head, -0.28, 0.4, -0.03);
    M(RB(0.12, 0.3, 0.5, 0.04), hairM, P.head, 0.28, 0.4, -0.03);
    M(RB(0.6, 0.36, 0.14, 0.05), hairM, P.head, 0, 0.36, -0.22);
  }
  if (o.glasses) {
    const gm = mat("#222", { roughness: 0.3 });
    for (const s of [-1, 1]) {
      const r = M(
        new THREE.TorusGeometry(0.075, 0.014, 8, 24),
        gm,
        P.head,
        s * 0.115,
        0.28,
        0.27,
        false,
      );
    }
  }
  return P;
}
function posePerson(P, s, t) {
  P.root.position.set(s.x, 0, s.z);
  P.root.rotation.y = s.yaw || 0;
  const wk = s.walk || 0,
    ph = t * (s.walkF || 7.5);
  P.hips.position.y = 0.86 + Math.abs(Math.sin(ph)) * 0.04 * wk + (s.bob || 0);
  P.legs[0].rotation.x = Math.sin(ph) * 0.5 * wk;
  P.legs[1].rotation.x = -Math.sin(ph) * 0.5 * wk;
  const a = s.arms || [
    [0, 0],
    [0, 0],
  ];
  P.arms[0].rotation.set(-Math.sin(ph) * 0.45 * wk + a[0][0], 0, -0.06 + a[0][1]);
  P.arms[1].rotation.set(Math.sin(ph) * 0.45 * wk + a[1][0], 0, 0.06 + a[1][1]);
  P.head.rotation.set(s.hx || 0, s.hy || 0, s.hz || 0);
  P.torso.rotation.set(0, s.ty || 0, s.tz || 0);
  if (s.face) P.faceM.map = P.faces[s.face];
}

// ---------- dog ----------
function makeDog(o) {
  const root = Gp(scene);
  const D = { root, o };
  const fur = mat(o.fur, { roughness: 0.8 }),
    fur2 = mat(o.fur2 || o.fur, { roughness: 0.8 }),
    dark = mat(o.ear || o.fur, { roughness: 0.8 });
  const L = o.len || 0.8,
    Hh = o.h || 0.34,
    sc = o.s || 1;
  root.scale.setScalar(sc);
  if (o.sit) {
    D.body = Gp(root, 0, 0, 0);
    const b = M(RB(0.46, 0.62, 0.5, 0.14), fur, D.body, 0, 0.42, -0.05);
    b.rotation.x = -0.35;
    M(RB(0.3, 0.38, 0.1, 0.08), fur2, D.body, 0, 0.5, 0.2).rotation.x = -0.35;
    for (const s of [-1, 1]) {
      M(RB(0.2, 0.3, 0.46, 0.09), fur, D.body, s * 0.2, 0.15, -0.12);
      M(RB(0.16, 0.08, 0.26, 0.04), fur2, D.body, s * 0.2, 0.04, 0.12);
    }
    D.fl = [-1, 1].map((s) => {
      const p = Gp(D.body, s * 0.13, 0.55, 0.16);
      M(RB(0.13, 0.56, 0.14, 0.05), fur, p, 0, -0.26, 0);
      M(RB(0.15, 0.08, 0.18, 0.04), fur2, p, 0, -0.52, 0.02);
      return p;
    });
    D.neck = Gp(D.body, 0, 0.74, 0.1);
    D.tail = Gp(D.body, 0, 0.12, -0.32);
    M(RB(0.09, 0.09, 0.32, 0.04), fur, D.tail, 0, 0, -0.14);
  } else {
    D.body = Gp(root, 0, Hh + 0.04, 0);
    M(RB(0.4, 0.34, L, 0.12), fur, D.body, 0, 0.08, 0);
    M(RB(0.3, 0.2, 0.12, 0.06), fur2, D.body, 0, 0.02, L / 2 - 0.02);
    D.legs = [
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, -1],
    ].map(([sx, sz]) => {
      const p = Gp(D.body, sx * 0.13, -0.02, sz * (L / 2 - 0.12));
      M(RB(0.12, Hh + 0.02, 0.13, 0.04), fur, p, 0, -Hh / 2, 0);
      M(RB(0.14, 0.07, 0.17, 0.03), fur2, p, 0, -Hh + 0.02, 0.02);
      return p;
    });
    D.neck = Gp(D.body, 0, 0.2, L / 2 - 0.02);
    D.tail = Gp(D.body, 0, 0.18, -L / 2);
    M(RB(0.08, 0.08, 0.3, 0.04), fur, D.tail, 0, 0, -0.13);
  }
  D.head = Gp(D.neck, 0, 0, 0);
  M(RB(0.44, 0.38, 0.38, 0.13), fur, D.head, 0, 0.2, 0.05);
  M(RB(0.26, 0.16, 0.2, 0.07), fur2, D.head, 0, 0.09, 0.27);
  M(RB(0.1, 0.07, 0.07, 0.03), mat("#1d1a1a", { roughness: 0.3 }), D.head, 0, 0.15, 0.37);
  D.jaw = Gp(D.head, 0, 0.03, 0.18);
  M(RB(0.2, 0.05, 0.16, 0.02), fur2, D.jaw, 0, 0, 0.06);
  D.faceM = new THREE.MeshBasicMaterial({ transparent: true, map: dogFaceTex({}) });
  M(new THREE.PlaneGeometry(0.38, 0.38), D.faceM, D.head, 0, 0.26, 0.242, false);
  D.ears = [-1, 1].map((s) => {
    const p = Gp(D.head, s * 0.22, 0.35, 0.04);
    M(RB(0.1, 0.26, 0.16, 0.04), dark, p, s * 0.03, -0.12, 0);
    p.rotation.z = s * 0.25;
    return p;
  });
  if (o.collar) {
    const c = M(RB(o.sit ? 0.36 : 0.34, 0.07, 0.3, 0.03), mat(o.collar), D.neck, 0, -0.04, -0.03);
    M(
      new THREE.CylinderGeometry(0.045, 0.045, 0.02, 16),
      mat("#f5c242", { metalness: 0.6, roughness: 0.3 }),
      D.neck,
      0,
      -0.1,
      0.13,
    ).rotation.x = Math.PI / 2;
  }
  return D;
}
function poseDog(D, s, t) {
  D.root.position.set(s.x, 0, s.z);
  D.root.rotation.y = s.yaw || 0;
  const wk = s.walk || 0,
    ph = t * (s.walkF || 11);
  if (D.legs) {
    D.legs.forEach(
      (l, i) => (l.rotation.x = Math.sin(ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55 * wk),
    );
    D.body.position.y = (D.o.h || 0.34) + 0.04 + Math.abs(Math.sin(ph)) * 0.02 * wk;
  }
  D.head.rotation.set(s.hx || 0, s.hy || 0, s.hz || 0);
  D.tail.rotation.set(-0.7 + (s.tailUp || 0), Math.sin(t * (s.wagF || 14)) * (s.wag ?? 0.5), 0);
  D.jaw.rotation.x = s.jaw || 0;
  D.ears.forEach(
    (e, i) =>
      (e.rotation.z = (i ? 1 : -1) * (0.25 + (s.earFlop || 0) + Math.sin(t * 9 + i) * 0.04 * wk)),
  );
}

// ---------- thought bubbles ----------
function pawPath(g, x, y, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, y + 6 * s, 11 * s, 9 * s, 0, 0, 7);
  g.fill();
  for (const [dx, dy] of [
    [-12, -7],
    [-4, -14],
    [5, -14],
    [13, -7],
  ]) {
    g.beginPath();
    g.ellipse(x + dx * s, y + dy * s, 4.6 * s, 5.6 * s, 0, 0, 7);
    g.fill();
  }
}
function bubbleSprite(lines, opt = {}) {
  const fs = 56,
    pad = 34,
    icon = 70,
    lh = fs * 1.18;
  const tmp = document.createElement("canvas").getContext("2d");
  tmp.font = `700 ${fs}px Inter`;
  const tw = Math.max(...lines.map((l) => tmp.measureText(l).width));
  const bw = Math.ceil(tw + pad * 2 + icon),
    bh = Math.ceil(lines.length * lh + pad * 1.4),
    tail = 70;
  const cw = bw + 20,
    ch = bh + tail + 20;
  const tex = ctex(cw, ch, (g) => {
    g.shadowColor = "rgba(30,40,70,0.25)";
    g.shadowBlur = 14;
    g.shadowOffsetY = 5;
    g.fillStyle = "#ffffff";
    rr(g, 10, 6, bw, bh, 30);
    g.fill();
    const tx = opt.tailX ?? 0.3;
    g.beginPath();
    g.arc(10 + bw * tx, bh + 30, 17, 0, 7);
    g.fill();
    g.beginPath();
    g.arc(10 + bw * tx - 18, bh + 62, 10, 0, 7);
    g.fill();
    g.shadowColor = "transparent";
    pawPath(g, 10 + pad + 18, 6 + bh / 2, 1.25, opt.iconC || "#7a8291");
    g.fillStyle = "#1f2430";
    g.font = `700 ${fs}px Inter`;
    g.textBaseline = "middle";
    lines.forEach((l, i) => g.fillText(l, 10 + pad + icon, 6 + pad * 0.7 + lh * (i + 0.5)));
  });
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, depthTest: opt.depthTest ?? true, transparent: true }),
  );
  sp.center.set(opt.tailX ?? 0.3, 0);
  sp.userData.aspect = cw / ch;
  sp.renderOrder = 20;
  scene.add(sp);
  return sp;
}
function setBubble(sp, pos, size, pop) {
  sp.position.copy(pos);
  const k = back(pop) * (pop > 0 ? 1 : 0);
  sp.scale.set(size * sp.userData.aspect * k, size * k, 1);
  sp.visible = k > 0.001;
  sp.material.opacity = clamp(pop * 4, 0, 1);
}

// ---------- bunny ----------
function bunnyFaceTex(o = {}) {
  return ctex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    const ey = 112,
      ex = 64,
      lx = o.look || 0,
      ly = o.lookY || 0;
    for (const s of [-1, 1]) {
      const x = 128 + s * ex;
      g.fillStyle = ink;
      g.beginPath();
      g.ellipse(x + lx, ey + ly, 27, 33, 0, 0, 7);
      g.fill();
      g.fillStyle = "#7a4a2a";
      g.beginPath();
      g.ellipse(x + lx, ey + ly + 4, 19, 24, 0, 0, 7);
      g.fill();
      g.fillStyle = ink;
      g.beginPath();
      g.ellipse(x + lx, ey + ly + 4, 11, 15, 0, 0, 7);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(x + lx + 9, ey + ly - 12, 9, 0, 7);
      g.fill();
      g.beginPath();
      g.arc(x + lx - 8, ey + ly + 12, 4, 0, 7);
      g.fill();
      if (o.lid) {
        g.fillStyle = o.furC;
        g.fillRect(x - 34, ey - 38, 68, 38 * o.lid + 2);
        g.strokeStyle = ink;
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(x - 30, ey - 38 + 38 * o.lid);
        g.lineTo(x + 30, ey - 38 + 38 * o.lid);
        g.stroke();
      }
      if (o.wide) {
        g.strokeStyle = ink;
        g.lineWidth = 5;
        g.beginPath();
        g.ellipse(x + lx, ey + ly, 33, 39, 0, 0, 7);
        g.stroke();
      }
      g.strokeStyle = "#5a3a22";
      g.lineWidth = 9;
      g.lineCap = "round";
      const b = (o.brow || 0) * s;
      g.beginPath();
      g.moveTo(x - 18, ey - 54 - b * 9);
      g.lineTo(x + 18, ey - 54 + b * 9);
      g.stroke();
    }
    if (o.patch) {
      g.globalCompositeOperation = "destination-over";
      g.fillStyle = o.patch;
      g.beginPath();
      g.ellipse(128 - ex - 4, ey + 2, 50, 56, -0.3, 0, 7);
      g.fill();
      g.globalCompositeOperation = "source-over";
    }
    g.fillStyle = "rgba(240,120,130,0.35)";
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(128 + s * 92, 172, 18, 10, 0, 0, 7);
      g.fill();
    }
  });
}
function makeBunny(o) {
  const root = Gp(scene);
  const R = { root };
  root.scale.setScalar(o.s || 1);
  const fur = mat(o.fur, { roughness: 0.85 }),
    white = mat("#fbf6ee", { roughness: 0.9 }),
    pink = mat("#f3a3b4", { roughness: 0.7 }),
    dark = mat("#3a2a22", { roughness: 0.8 });
  R.body = Gp(root, 0, 0, 0);
  const b = M(RB(0.5, 0.66, 0.46, 0.17), fur, R.body, 0, 0.44, -0.04);
  b.rotation.x = -0.18;
  M(RB(0.34, 0.46, 0.1, 0.09), white, R.body, 0, 0.42, 0.2).rotation.x = -0.18;
  for (const s of [-1, 1]) {
    M(RB(0.22, 0.3, 0.46, 0.1), fur, R.body, s * 0.22, 0.16, -0.08);
    M(RB(0.14, 0.07, 0.42, 0.035), white, R.body, s * 0.19, 0.035, 0.16);
  }
  M(new THREE.SphereGeometry(0.11, 16, 12), white, R.body, 0, 0.18, -0.32);
  R.arms = [-1, 1].map((s) => {
    const p = Gp(R.body, s * 0.17, 0.62, 0.16);
    M(RB(0.1, 0.3, 0.12, 0.045), fur, p, 0, -0.13, 0);
    M(RB(0.11, 0.08, 0.13, 0.04), white, p, 0, -0.29, 0.01);
    return p;
  });
  R.neck = Gp(R.body, 0, 0.78, 0.0);
  R.head = Gp(R.neck, 0, 0, 0);
  M(RB(0.46, 0.4, 0.4, 0.15), fur, R.head, 0, 0.2, 0.02);
  M(RB(0.26, 0.14, 0.12, 0.06), white, R.head, 0, 0.08, 0.2);
  M(RB(0.08, 0.055, 0.05, 0.022), pink, R.head, 0, 0.145, 0.265);
  R.mouthIn = M(RB(0.12, 0.08, 0.04, 0.02), mat("#5a1f22"), R.head, 0, 0.02, 0.245, false);
  R.jaw = Gp(R.head, 0, 0.03, 0.2);
  M(RB(0.15, 0.05, 0.1, 0.022), white, R.jaw, 0, -0.01, 0.02);
  R.teeth = M(
    RB(0.07, 0.055, 0.02, 0.008),
    mat("#ffffff", { roughness: 0.3 }),
    R.head,
    0,
    0.05,
    0.27,
    false,
  );
  R.faceM = new THREE.MeshBasicMaterial({ transparent: true, map: bunnyFaceTex({}) });
  M(new THREE.PlaneGeometry(0.42, 0.42), R.faceM, R.head, 0, 0.27, 0.222, false);
  R.ears = [-1, 1].map((s) => {
    const p = Gp(R.head, s * 0.11, 0.36, -0.02);
    M(RB(0.13, 0.66, 0.07, 0.05), fur, p, 0, 0.31, 0);
    M(RB(0.075, 0.5, 0.02, 0.01), pink, p, 0, 0.3, 0.036, false);
    M(RB(0.135, 0.12, 0.075, 0.05), dark, p, 0, 0.6, 0);
    return p;
  });
  return R;
}
function poseBunny(R, s, t) {
  R.root.position.set(s.x, s.y || 0, s.z);
  R.root.rotation.y = s.yaw || 0;
  R.body.rotation.x = s.lean || 0;
  R.body.position.y = s.hop || 0;
  R.body.scale.y = s.stretch || 1;
  R.head.rotation.set(s.hx || 0, s.hy || 0, s.hz || 0);
  const ea = s.ears ?? 0.12,
    ew = s.earWig || 0;
  R.ears[0].rotation.set(s.earX || 0, 0, ea + Math.sin(t * 13) * ew);
  R.ears[1].rotation.set(s.earX || 0, 0, -ea - Math.sin(t * 13 + 1) * ew);
  const a = s.arms ?? -1.15;
  R.arms.forEach((p) => p.rotation.set(a, 0, 0));
  const op = s.mouth || 0;
  R.jaw.rotation.x = op * 0.55;
  R.mouthIn.scale.y = 0.2 + op * 1.6;
  R.mouthIn.position.y = 0.04 - op * 0.03;
  if (s.face) R.faceM.map = R.faces[s.face];
}
function makeCabbage(parent, x, y, z, r) {
  const g = Gp(parent, x, y, z);
  const c1 = mat("#a9dc7d", { roughness: 0.7 }),
    c2 = mat("#7cc456", { roughness: 0.75 });
  M(new THREE.IcosahedronGeometry(r, 2), c1, g, 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const l = M(
      new THREE.SphereGeometry(r * 0.75, 14, 10),
      c2,
      g,
      Math.cos(a) * r * 0.55,
      -r * 0.15,
      Math.sin(a) * r * 0.55,
    );
    l.scale.set(1, 0.75, 0.45);
    l.lookAt(g.localToWorld(V(Math.cos(a) * 3, 0, Math.sin(a) * 3)));
  }
  return g;
}

// ===================== CASTING: Hauptcharakter =====================
const cam = new THREE.PerspectiveCamera(36, W / H, 0.05, 200);
const post = makePost(renderer, scene, cam, W, H);
const CX = 3.2,
  CZ = 9.6;
function accessorize(P, kind) {
  const H_ = P.head;
  if (kind === "finn") {
    // backwards cap
    const cm = mat("#e8342e");
    M(RB(0.64, 0.2, 0.58, 0.08), cm, H_, 0, 0.57, 0);
    M(RB(0.46, 0.04, 0.26, 0.02), cm, H_, 0, 0.5, -0.36);
    M(RB(0.14, 0.06, 0.04, 0.02), mat("#ffffff"), H_, 0, 0.6, 0.29);
    const st = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.045 : 0.1,
        a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      i ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    M(new THREE.ShapeGeometry(st), mat("#ffffff"), P.torso, 0, 0.45, 0.193, false);
  }
  if (kind === "mo") {
    // big round glasses + headphones
    const gm = mat("#1d1d22", { roughness: 0.3 });
    for (const s of [-1, 1])
      M(new THREE.TorusGeometry(0.1, 0.02, 10, 28), gm, H_, s * 0.12, 0.3, 0.272, false);
    M(RB(0.06, 0.02, 0.02, 0.008), gm, H_, 0, 0.31, 0.272, false);
    const hp = mat("#8a4fe0");
    const band = M(
      new THREE.TorusGeometry(0.24, 0.035, 10, 30, Math.PI),
      hp,
      P.torso,
      0,
      0.8,
      0.02,
    );
    band.rotation.z = Math.PI;
    band.rotation.x = -1.2;
    for (const s of [-1, 1])
      M(
        new THREE.CylinderGeometry(0.1, 0.1, 0.08, 20),
        hp,
        P.torso,
        s * 0.24,
        0.8,
        0.08,
      ).rotation.z = Math.PI / 2;
  }
  if (kind === "ole") {
    // bobble beanie
    const bm = mat("#ffcf2e"),
      rm = mat("#ff4f6d");
    M(RB(0.64, 0.3, 0.58, 0.12), bm, H_, 0, 0.6, -0.01);
    M(RB(0.66, 0.09, 0.6, 0.04), rm, H_, 0, 0.47, -0.01);
    M(new THREE.SphereGeometry(0.12, 18, 14), rm, H_, 0, 0.82, -0.02);
    for (const s of [-1, 1]) {
      const so = M(RB(0.29, 0.22, 0.33, 0.05), mat("#ffffff"), P.legs[s < 0 ? 0 : 1], 0, -0.66, 0);
      for (let k = 0; k < 2; k++)
        M(RB(0.3, 0.035, 0.34, 0.01), rm, P.legs[s < 0 ? 0 : 1], 0, -0.6 - k * 0.08, 0);
    }
  }
}
const CAST = [
  {
    id: "finn",
    name: "FINN",
    o: {
      top: "#3fcf5a",
      pants: "#2f5fd0",
      shoes: "#e8342e",
      hair: "#c8642a",
      skin: "#f4cba0",
      hairStyle: "short",
      pocket: true,
    },
    face: { freckles: true },
  },
  {
    id: "mo",
    name: "MO",
    o: {
      top: "#ffb72e",
      pants: "#29b8a8",
      shoes: "#ffffff",
      hair: "#1f1a1a",
      skin: "#a8693f",
      pocket: false,
    },
    face: { browC: "#1f1a1a" },
  },
  {
    id: "ole",
    name: "OLE",
    o: {
      top: "#8a4fe0",
      pants: "#ff8a2e",
      shoes: "#2b2f3a",
      hair: "#e9c46a",
      skin: "#f2c99a",
      pocket: true,
    },
    face: { plaster: true },
  },
];
for (const c of CAST) {
  c.P = makePerson({
    ...c.o,
    faces: {
      smile: faceTex("smile", c.face),
      open: faceTex("smile", { ...c.face, mouth: "open" }),
      happy: faceTex("happy", { ...c.face, mouth: "open" }),
    },
  });
  accessorize(c.P, c.id);
}
window.renderAt = (t) => {
  const k = Math.round(t);
  CAST.forEach((c, i) => {
    const solo = k >= 1 && k <= 3;
    c.P.root.visible = solo ? i === k - 1 : true;
    const x = solo ? CX : CX + (i - 1) * 1.05;
    posePerson(
      c.P,
      {
        x,
        z: CZ,
        yaw: solo ? 0.12 : (i - 1) * -0.12,
        face: k === 4 ? "happy" : i === 1 ? "open" : "smile",
        arms:
          i === 0
            ? [
                [-0.2, -0.15],
                [-2.4, 0.3],
              ]
            : i === 1
              ? [
                  [-0.6, -0.2],
                  [-0.6, 0.2],
                ]
              : [
                  [0.1, -0.3],
                  [-0.2, 0.45],
                ],
        hz: i === 2 ? 0.08 : 0,
        hx: -0.05,
      },
      t,
    );
  });
  const solo = k >= 1 && k <= 3;
  if (solo) {
    cam.position.set(CX + 0.25, 1.25, CZ + 4.6);
    cam.lookAt(CX, 1.15, CZ);
    cam.fov = 34;
  } else {
    cam.position.set(CX, 1.3, CZ + 6.4);
    cam.lookAt(CX, 1.1, CZ);
    cam.fov = 36;
  }
  cam.updateProjectionMatrix();
  const G = post.grade.uniforms;
  G.sat.value = 1.22;
  G.vig.value = 0.04;
  G.warm.value = 0.015;
  const D = post.dof.uniforms;
  D.focus.value = cam.position.distanceTo(new THREE.Vector3(CX, 1.1, CZ));
  D.aperture.value = 0.004;
  D.maxblur.value = 0.008;
  post.bloom.strength = 0.1;
  post.render(k);
  renderer.getContext().finish();
};

// ---- Ole final: Finn-Look + HUSO ----
{
  const P = CAST[0].P;
  P.torso.children
    .filter((m) => m.geometry && m.geometry.type === "ShapeGeometry")
    .forEach((m) => (m.visible = false));
  const tx = ctex(512, 160, (g) => {
    g.clearRect(0, 0, 512, 160);
    g.fillStyle = "#ffffff";
    g.font = "900 128px Inter, Arial Black, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("HUSO", 256, 86);
  });
  M(
    new THREE.PlaneGeometry(0.56, 0.175),
    new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: 0.8 }),
    P.torso,
    0,
    0.45,
    0.193,
    false,
  );
}
// ---- 3 Hasen ----
const HASEN = [
  {
    fur: "#a8754a",
    faces: { n: bunnyFaceTex({ brow: -0.35 }), shout: bunnyFaceTex({ brow: -0.5, wide: true }) },
  },
  {
    fur: "#9aa0ad",
    faces: {
      n: bunnyFaceTex({ brow: 0.25, lid: 0.35, furC: "#9aa0ad" }),
      shout: bunnyFaceTex({ brow: -0.5, wide: true }),
    },
  },
  {
    fur: "#f6f0e6",
    faces: {
      n: bunnyFaceTex({ brow: 0.1, patch: "#8a5a3a" }),
      shout: bunnyFaceTex({ brow: -0.5, wide: true, patch: "#8a5a3a" }),
    },
  },
];
HASEN.forEach((h, i) => {
  h.B = makeBunny({ fur: h.fur, s: 1.5 });
  h.B.faces = h.faces;
  if (i === 1) {
    h.B.teeth.scale.set(1.5, 2.6, 1.5);
    h.B.teeth.position.y -= 0.035;
    h.B.ears[0].children.forEach(() => {});
    const tip = Gp(h.B.ears[0], 0, 0.45, 0);
    h.B.ears[0].rotation.z = 0.25;
  }
  if (i === 2) {
    const sc = mat("#e8342e");
    M(new THREE.TorusGeometry(0.2, 0.06, 10, 28), sc, h.B.neck, 0, -0.02, 0).rotation.x =
      Math.PI / 2;
    const k = M(RB(0.18, 0.2, 0.05, 0.03), sc, h.B.neck, 0.05, -0.12, 0.2);
    k.rotation.z = 0.5;
  }
});
window.renderAt = (t) => {
  const k = Math.round(t);
  CAST.forEach((c, i) => {
    c.P.root.visible = k === 5 && i === 0;
  });
  if (k === 5)
    posePerson(
      CAST[0].P,
      {
        x: CX,
        z: CZ,
        yaw: 0.12,
        face: "open",
        arms: [
          [-0.2, -0.15],
          [-2.4, 0.3],
        ],
        hx: -0.05,
      },
      t,
    );
  HASEN.forEach((h, i) => {
    h.B.root.visible = k === i + 1;
    poseBunny(
      h.B,
      { x: CX, z: CZ, yaw: 0.18, face: "n", arms: -0.6, ears: i === 1 ? 0.05 : 0.12, mouth: 0 },
      t,
    );
    h.B.faceM.map = h.faces.n;
    if (i === 1) h.B.ears[0].rotation.z = 0.9;
  });
  if (k === 5) {
    cam.position.set(CX + 0.25, 1.25, CZ + 4.6);
    cam.lookAt(CX, 1.15, CZ);
    cam.fov = 34;
  } else {
    cam.position.set(CX - 0.15, 1.2, CZ + 4.3);
    cam.lookAt(CX, 1.3, CZ);
    cam.fov = 38;
  }
  cam.updateProjectionMatrix();
  const G = post.grade.uniforms;
  G.sat.value = 1.22;
  G.vig.value = 0.04;
  G.warm.value = 0.015;
  const D = post.dof.uniforms;
  D.focus.value = cam.position.distanceTo(new THREE.Vector3(CX, 1.1, CZ));
  D.aperture.value = 0.004;
  D.maxblur.value = 0.008;
  post.bloom.strength = 0.1;
  post.render(k);
  renderer.getContext().finish();
};

// ---- Ole bekommt schwarze runde Brille ----
{
  const P = CAST[0].P,
    gm = mat("#1d1d22", { roughness: 0.3 });
  for (const sx of [-1, 1])
    M(new THREE.TorusGeometry(0.1, 0.02, 10, 28), gm, P.head, sx * 0.12, 0.3, 0.272, false);
  M(RB(0.06, 0.02, 0.02, 0.008), gm, P.head, 0, 0.31, 0.272, false);
}
// ---- 3 Omas ----
function skirt(P, c) {
  const g = new THREE.CylinderGeometry(0.36, 0.48, 0.62, 4, 1);
  const m = M(g, mat(c), P.hips, 0, -0.3, 0);
  m.rotation.y = Math.PI / 4;
  m.scale.set(1, 1, 0.75);
}
const of = { wrinkles: true, browC: "#9a9aa8" };
const OMAS = [
  {
    o: {
      top: "#f58fb8",
      pants: "#8a4fe0",
      shoes: "#6b4a33",
      hair: "#c9c9d2",
      skin: "#f3d2b3",
      hairStyle: "bun",
      pocket: false,
    },
    f: of,
    deco(P) {
      skirt(P, "#8a4fe0");
      const gm = mat("#c98a2e", { metalness: 0.6, roughness: 0.3 });
      for (const sx of [-1, 1])
        M(new THREE.TorusGeometry(0.085, 0.014, 8, 24), gm, P.head, sx * 0.115, 0.28, 0.272, false);
      for (let i = 0; i < 9; i++) {
        const a = -0.9 + i * 0.225;
        M(
          new THREE.SphereGeometry(0.03, 10, 8),
          mat("#ffffff", { roughness: 0.2 }),
          P.torso,
          Math.sin(a) * 0.2,
          0.7 - Math.cos(a) * 0.12,
          0.17 + Math.cos(a) * 0.04,
        );
      }
    },
  },
  {
    o: {
      top: "#b06af0",
      pants: "#b06af0",
      shoes: "#ffffff",
      hair: "#f2f2f5",
      skin: "#f3d2b3",
      hairStyle: "short",
      pocket: false,
    },
    f: of,
    deco(P) {
      const hm = mat("#f2f2f5");
      for (const [x, y, z] of [
        [-0.24, 0.6, 0],
        [0, 0.66, 0.05],
        [0.24, 0.6, 0],
        [-0.14, 0.66, -0.18],
        [0.14, 0.66, -0.18],
      ])
        M(new THREE.SphereGeometry(0.15, 14, 10), hm, P.head, x, y, z);
      M(new THREE.TorusGeometry(0.31, 0.04, 10, 30), mat("#2fd0c0"), P.head, 0, 0.5, 0).rotation.x =
        Math.PI / 2;
      for (const sx of [-1, 1])
        M(RB(0.04, 0.6, 0.02, 0.01), mat("#ffffff"), P.torso, sx * 0.31, 0.37, 0.19, false);
    },
  },
  {
    o: {
      top: "#ffcf2e",
      pants: "#2f6fd0",
      shoes: "#3a2a22",
      hair: "#9a9aa8",
      skin: "#e9b98f",
      hairStyle: "short",
      pocket: false,
    },
    f: of,
    deco(P) {
      skirt(P, "#2f6fd0");
      const sc = mat("#e8342e");
      P.hairM.visible = false;
      P.head.children.forEach((m) => {
        if (m.material === P.hairM) m.visible = false;
      });
      M(RB(0.68, 0.36, 0.62, 0.15), sc, P.head, 0, 0.56, -0.02);
      for (const sx of [-1, 1]) M(RB(0.1, 0.42, 0.5, 0.05), sc, P.head, sx * 0.31, 0.36, -0.06);
      M(RB(0.62, 0.3, 0.12, 0.05), sc, P.head, 0, 0.4, -0.26);
      for (const sx of [-1, 1])
        M(new THREE.SphereGeometry(0.05, 10, 8), mat("#ffffff"), P.head, sx * 0.18, 0.66, 0.28);
      M(RB(0.44, 0.5, 0.04, 0.03), mat("#4fbf6a"), P.torso, 0, 0.25, 0.2);
      const bag = Gp(P.arms[0], 0, -0.72, 0.08);
      M(RB(0.3, 0.24, 0.12, 0.05), mat("#8a3a2e"), bag, 0, -0.12, 0);
    },
  },
];
OMAS.forEach((O) => {
  O.P = makePerson({
    ...O.o,
    faces: {
      smile: faceTex("smile", O.f),
      open: faceTex("smile", { ...O.f, mouth: "open" }),
      happy: faceTex("happy", O.f),
    },
  });
  O.deco(O.P);
  O.P.root.visible = false;
});
const prevRender = window.renderAt;
window.renderAt = (t) => {
  const k = Math.round(t);
  if (k < 6) {
    OMAS.forEach((O) => (O.P.root.visible = false));
    return prevRender(t);
  }
  CAST.forEach((c) => (c.P.root.visible = false));
  HASEN.forEach((h) => (h.B.root.visible = false));
  OMAS.forEach((O, i) => {
    O.P.root.visible = k === 6 + i;
    posePerson(
      O.P,
      {
        x: CX,
        z: CZ,
        yaw: 0.12,
        face: i === 1 ? "open" : i === 2 ? "happy" : "smile",
        arms:
          i === 1
            ? [
                [-2.5, -0.2],
                [-0.3, 0.2],
              ]
            : [
                [-0.25, -0.1],
                [-0.25, 0.1],
              ],
        hx: 0.05,
      },
      t,
    );
  });
  cam.position.set(CX + 0.25, 1.25, CZ + 4.6);
  cam.lookAt(CX, 1.1, CZ);
  cam.fov = 34;
  cam.updateProjectionMatrix();
  const G = post.grade.uniforms;
  G.sat.value = 1.22;
  G.vig.value = 0.04;
  G.warm.value = 0.015;
  const D = post.dof.uniforms;
  D.focus.value = 4.6;
  D.aperture.value = 0.004;
  D.maxblur.value = 0.008;
  post.bloom.strength = 0.1;
  post.render(k);
  renderer.getContext().finish();
};

// ---- 3 Bürgermeister ----
function chain(P, big) {
  const gm = mat("#e0b030", { metalness: 0.7, roughness: 0.3 });
  const n = big ? 11 : 9;
  for (let i = 0; i < n; i++) {
    const a = -1.0 + i * (2 / (n - 1));
    M(
      new THREE.TorusGeometry(0.035 * (big ? 1.3 : 1), 0.012, 6, 14),
      gm,
      P.torso,
      Math.sin(a) * 0.22,
      0.68 - Math.cos(a) * 0.16,
      0.2 + Math.cos(a) * 0.02,
      false,
    );
  }
  M(
    new THREE.CylinderGeometry(big ? 0.11 : 0.08, big ? 0.11 : 0.08, 0.025, 24),
    gm,
    P.torso,
    0,
    big ? 0.42 : 0.46,
    0.21,
  ).rotation.x = Math.PI / 2;
}
const BMS = [
  {
    o: {
      top: "#22252e",
      pants: "#22252e",
      shoes: "#111",
      hair: "#9a9aa8",
      skin: "#f3cfa6",
      pocket: false,
    },
    f: { stache: "#8a8a96", browC: "#8a8a96" },
    deco(P) {
      const hm = mat("#16161a", { roughness: 0.4 });
      M(new THREE.CylinderGeometry(0.33, 0.33, 0.04, 28), hm, P.head, 0, 0.6, 0);
      M(new THREE.CylinderGeometry(0.24, 0.24, 0.42, 28), hm, P.head, 0, 0.82, 0);
      M(new THREE.CylinderGeometry(0.245, 0.245, 0.07, 28), mat("#c9302c"), P.head, 0, 0.66, 0);
      const sh = M(RB(0.12, 0.85, 0.03, 0.01), mat("#c9302c"), P.torso, 0.05, 0.38, 0.2);
      sh.rotation.z = 0.62;
      M(RB(0.14, 0.4, 0.02, 0.01), mat("#ffffff"), P.torso, 0, 0.55, 0.195, false);
      chain(P, false);
    },
  },
  {
    o: {
      top: "#7a3fd0",
      pants: "#4a2a8a",
      shoes: "#111",
      hair: "#d86a2a",
      skin: "#f0b58e",
      pocket: false,
    },
    f: { stache: "#d86a2a", browC: "#d86a2a" },
    deco(P) {
      P.torso.scale.set(1.25, 1.0, 1.45);
      P.head.children.forEach((m) => {
        if (m.material === P.hairM) m.visible = false;
      });
      for (const z of [-0.1, 0.0, 0.1])
        M(RB(0.56, 0.03, 0.05, 0.01), P.hairM, P.head, 0.02, 0.56, z).rotation.z = 0.06;
      for (const sx of [-1, 1])
        M(RB(0.06, 0.18, 0.4, 0.02), P.hairM, P.head, sx * 0.29, 0.36, -0.05);
      chain(P, true);
      const mg = Gp(P.arms[1], 0.02, -0.72, 0.12);
      const c = M(
        new THREE.CylinderGeometry(0.05, 0.16, 0.36, 18, 1, true),
        mat("#f2f2f2", { side: THREE.DoubleSide }),
        mg,
        0,
        0,
        0.12,
      );
      c.rotation.x = Math.PI / 2;
      M(new THREE.TorusGeometry(0.16, 0.02, 8, 24), mat("#e8342e"), mg, 0, 0, 0.3);
    },
  },
  {
    o: {
      top: "#1fa89a",
      pants: "#1f2430",
      shoes: "#e8342e",
      hair: "#f2d36b",
      skin: "#f3d2b3",
      hairStyle: "short",
      pocket: false,
    },
    f: { browC: "#c9a84a" },
    deco(P) {
      for (const sx of [-1, 1])
        M(RB(0.14, 0.46, 0.52, 0.06), P.hairM, P.head, sx * 0.3, 0.3, -0.03);
      M(RB(0.6, 0.42, 0.14, 0.06), P.hairM, P.head, 0, 0.32, -0.23);
      M(RB(0.2, 0.36, 0.03, 0.01), mat("#ffffff"), P.torso, 0, 0.55, 0.195, false);
      chain(P, false);
      const cb = Gp(P.arms[0], 0, -0.7, 0.12);
      M(RB(0.3, 0.4, 0.03, 0.01), mat("#8a5a3a"), cb, 0, -0.05, 0.04);
      M(RB(0.24, 0.3, 0.01, 0.005), mat("#ffffff"), cb, 0, -0.07, 0.058, false);
      M(RB(0.1, 0.04, 0.03, 0.01), mat("#c0c0c8", { metalness: 0.6 }), cb, 0, 0.13, 0.06);
    },
  },
];
BMS.forEach((O) => {
  O.P = makePerson({
    ...O.o,
    faces: {
      smile: faceTex("smile", O.f),
      open: faceTex("smile", { ...O.f, mouth: "open" }),
      proud: faceTex("happy", O.f),
    },
  });
  O.deco(O.P);
  O.P.root.visible = false;
});
const prevRender2 = window.renderAt;
window.renderAt = (t) => {
  const k = Math.round(t);
  BMS.forEach((O) => (O.P.root.visible = false));
  if (k < 9) return prevRender2(t);
  CAST.forEach((c) => (c.P.root.visible = false));
  HASEN.forEach((h) => (h.B.root.visible = false));
  OMAS.forEach((O) => (O.P.root.visible = false));
  BMS.forEach((O, i) => {
    O.P.root.visible = k === 9 + i;
    posePerson(
      O.P,
      {
        x: CX,
        z: CZ,
        yaw: 0.12,
        face: i === 1 ? "open" : i === 0 ? "proud" : "smile",
        arms:
          i === 1
            ? [
                [-0.3, -0.15],
                [-1.4, 0.15],
              ]
            : i === 2
              ? [
                  [-0.9, 0.1],
                  [-0.2, 0.1],
                ]
              : [
                  [-0.25, -0.1],
                  [-2.5, 0.2],
                ],
        hx: -0.04,
      },
      t,
    );
  });
  cam.position.set(CX + 0.25, 1.3, CZ + 4.6);
  cam.lookAt(CX, 1.15, CZ);
  cam.fov = 35;
  cam.updateProjectionMatrix();
  const G = post.grade.uniforms;
  G.sat.value = 1.22;
  G.vig.value = 0.04;
  G.warm.value = 0.015;
  const D = post.dof.uniforms;
  D.focus.value = 4.6;
  D.aperture.value = 0.004;
  D.maxblur.value = 0.008;
  post.bloom.strength = 0.1;
  post.render(k);
  renderer.getContext().finish();
};

// ---- 3 beste Freunde ----
const hideHair = (P) =>
  P.head.children.forEach((m) => {
    if (m.material === P.hairM) m.visible = false;
  });
const stripeTex = ctex(64, 64, (g) => {
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = "#2f6fd0";
  for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 8);
});
const FRS = [
  {
    o: {
      top: "#ffb72e",
      pants: "#29b8a8",
      shoes: "#ffffff",
      hair: "#1a1414",
      skin: "#8a5432",
      pocket: true,
    },
    f: { browC: "#1a1414" },
    deco(P) {
      hideHair(P);
      M(RB(0.56, 0.36, 0.5, 0.1), P.hairM, P.head, 0, 0.68, -0.01);
      M(RB(0.6, 0.1, 0.54, 0.04), P.hairM, P.head, 0, 0.52, -0.01);
      for (const sx of [-1, 1])
        M(RB(0.04, 0.16, 0.4, 0.02), P.hairM, P.head, sx * 0.29, 0.42, -0.05);
      const hp = mat("#8a4fe0");
      for (const sx of [-1, 1]) {
        const cup = M(
          new THREE.CylinderGeometry(0.11, 0.11, 0.08, 20),
          hp,
          P.torso,
          sx * 0.2,
          0.82,
          0.16,
        );
        cup.rotation.x = Math.PI / 2;
      }
      M(RB(0.5, 0.05, 0.06, 0.02), hp, P.torso, 0, 0.82, 0.1);
    },
  },
  {
    o: {
      top: "#ffffff",
      pants: "#3a3f4a",
      shoes: "#e8342e",
      hair: "#f2d36b",
      skin: "#f4cba0",
      pocket: false,
    },
    f: { browC: "#c9a84a" },
    deco(P) {
      hideHair(P);
      M(RB(0.6, 0.12, 0.54, 0.05), P.hairM, P.head, 0, 0.53, -0.01);
      for (let i = 0; i < 7; i++) {
        const sp = M(
          new THREE.ConeGeometry(0.08, 0.24, 8),
          P.hairM,
          P.head,
          -0.24 + i * 0.08,
          0.64,
          -0.05 + (i % 2) * 0.1,
        );
        sp.rotation.z = (i - 3) * -0.12;
      }
      P.torso.children.forEach((m) => {
        if (
          m.material &&
          m.material.color &&
          m.material.color.getHexString() === "ffffff" &&
          m.geometry.type !== "CylinderGeometry"
        ) {
          m.material = m.material.clone();
          m.material.map = stripeTex;
          m.material.needsUpdate = true;
        }
      });
      P.arms.forEach((a) => (a.children[0].material = mat("#ffffff", { map: stripeTex })));
      const sb = Gp(P.arms[0], -0.12, -0.55, 0.1);
      sb.rotation.set(0, Math.PI / 2, 0.15);
      M(RB(0.06, 0.95, 0.26, 0.03), mat("#e8342e"), sb, 0.1, 0, 0);
      for (const y of [-0.32, 0.32])
        for (const z of [-0.09, 0.09])
          M(
            new THREE.CylinderGeometry(0.04, 0.04, 0.04, 12),
            mat("#ffcf2e"),
            sb,
            0.16,
            y,
            z,
          ).rotation.z = Math.PI / 2;
    },
  },
  {
    o: {
      top: "#e8342e",
      pants: "#2f5fd0",
      shoes: "#ffffff",
      hair: "#6b3d22",
      skin: "#f2c99a",
      pocket: false,
    },
    f: {},
    deco(P) {
      P.torso.scale.set(1.22, 1.0, 1.35);
      const hm = mat("#ff8a2e");
      M(new THREE.CylinderGeometry(0.3, 0.33, 0.22, 24), hm, P.head, 0, 0.64, 0);
      M(new THREE.CylinderGeometry(0.46, 0.46, 0.03, 28), hm, P.head, 0, 0.53, 0);
      const ic = Gp(P.arms[1], 0, -0.74, 0.08);
      M(new THREE.ConeGeometry(0.07, 0.22, 14), mat("#d9a066"), ic, 0, -0.02, 0).rotation.x =
        Math.PI;
      M(new THREE.SphereGeometry(0.09, 14, 10), mat("#ff9ec4"), ic, 0, 0.12, 0);
      M(new THREE.SphereGeometry(0.08, 14, 10), mat("#7a4a2a"), ic, 0, 0.24, 0);
    },
  },
];
FRS.forEach((O) => {
  O.P = makePerson({
    ...O.o,
    faces: {
      smile: faceTex("smile", O.f),
      open: faceTex("smile", { ...O.f, mouth: "open" }),
      happy: faceTex("happy", { ...O.f, mouth: "open" }),
    },
  });
  O.deco(O.P);
  O.P.root.visible = false;
});
const prevRender3 = window.renderAt;
window.renderAt = (t) => {
  const k = Math.round(t);
  FRS.forEach((O) => (O.P.root.visible = false));
  if (k < 12) return prevRender3(t);
  CAST.forEach((c) => (c.P.root.visible = false));
  HASEN.forEach((h) => (h.B.root.visible = false));
  OMAS.forEach((O) => (O.P.root.visible = false));
  BMS.forEach((O) => (O.P.root.visible = false));
  FRS.forEach((O, i) => {
    O.P.root.visible = k === 12 + i;
    posePerson(
      O.P,
      {
        x: CX,
        z: CZ,
        yaw: 0.12,
        face: i === 0 ? "happy" : i === 1 ? "open" : "smile",
        arms:
          i === 0
            ? [
                [-2.6, -0.2],
                [-0.2, 0.15],
              ]
            : i === 1
              ? [
                  [-0.1, -0.15],
                  [-0.3, 0.2],
                ]
              : [
                  [-0.2, -0.15],
                  [-1.1, -0.35],
                ],
        hx: -0.04,
      },
      t,
    );
  });
  cam.position.set(CX + 0.25, 1.25, CZ + 4.6);
  cam.lookAt(CX, 1.15, CZ);
  cam.fov = 35;
  cam.updateProjectionMatrix();
  const G = post.grade.uniforms;
  G.sat.value = 1.22;
  G.vig.value = 0.04;
  G.warm.value = 0.015;
  const D = post.dof.uniforms;
  D.focus.value = 4.6;
  D.aperture.value = 0.004;
  D.maxblur.value = 0.008;
  post.bloom.strength = 0.1;
  post.render(k);
  renderer.getContext().finish();
};

// ---- 3 Kartoffeln ----
const potTex = ctex(
  256,
  256,
  (g) => {
    g.fillStyle = "#c9955a";
    g.fillRect(0, 0, 256, 256);
    let k = 7;
    for (let i = 0; i < 70; i++) {
      k = (k * 9301 + 49297) % 233280;
      const x = (k / 233280) * 256;
      k = (k * 9301 + 49297) % 233280;
      const y = (k / 233280) * 256;
      g.fillStyle = i % 3 ? "rgba(120,80,40,0.35)" : "rgba(230,190,130,0.4)";
      g.beginPath();
      g.ellipse(x, y, 3 + (i % 4), 2 + (i % 3), i, 0, 7);
      g.fill();
    }
  },
  [2, 2],
);
function makePotato(o) {
  const root = Gp(scene);
  const R = { root };
  const geo = new THREE.SphereGeometry(0.5, 40, 30);
  const pa = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) {
    v.fromBufferAttribute(pa, i);
    const n =
      1 + 0.06 * Math.sin(v.x * 9 + 1) * Math.sin(v.y * 7) + 0.04 * Math.sin(v.z * 11 + v.y * 5);
    v.multiplyScalar(n);
    pa.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  R.body = M(geo, mat(o.col || "#f0c890", { map: potTex, roughness: 0.9 }), root, 0, 1.15, 0);
  R.body.scale.set(1.0, 1.3, 0.85);
  R.faceM = new THREE.MeshBasicMaterial({ transparent: true, map: o.face });
  M(new THREE.PlaneGeometry(0.62, 0.62), R.faceM, root, 0, 1.28, 0.43, false);
  const limb = mat(o.limb || "#b8844e"),
    glove = mat("#ffffff"),
    shoe = mat(o.shoe || "#e8342e");
  R.legs = [-1, 1].map((sx) => {
    const p = Gp(root, sx * 0.18, 0.55, 0);
    M(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 10), limb, p, 0, -0.27, 0);
    M(RB(0.2, 0.12, 0.3, 0.05), shoe, p, 0, -0.52, 0.06);
    return p;
  });
  R.arms = [-1, 1].map((sx) => {
    const p = Gp(root, sx * 0.5, 1.15, 0.05);
    const a = M(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 10), limb, p, 0, -0.22, 0);
    M(new THREE.SphereGeometry(0.08, 14, 10), glove, p, 0, -0.46, 0);
    p.rotation.z = sx * 0.5;
    return p;
  });
  return R;
}
const potFace = (o = {}) =>
  ctex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    for (const sx of [-1, 1]) {
      const x = 128 + sx * 46;
      g.fillStyle = "#fff";
      g.beginPath();
      g.ellipse(x, 100, 30, 36, 0, 0, 7);
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 5;
      g.stroke();
      g.fillStyle = ink;
      g.beginPath();
      g.arc(x + 4, 106, 15, 0, 7);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(x + 9, 100, 5, 0, 7);
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 7;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x - 20, 54 + sx * (o.brow || 0) * 8);
      g.lineTo(x + 20, 54 - sx * (o.brow || 0) * 8);
      g.stroke();
    }
    g.fillStyle = "rgba(240,120,110,0.4)";
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.ellipse(128 + sx * 88, 150, 18, 10, 0, 0, 7);
      g.fill();
    }
    g.strokeStyle = ink;
    g.lineWidth = 7;
    if (o.mouth === "open") {
      g.fillStyle = "#5a1f22";
      g.beginPath();
      g.moveTo(96, 160);
      g.quadraticCurveTo(128, 210, 160, 160);
      g.closePath();
      g.fill();
      g.stroke();
    } else {
      g.beginPath();
      g.arc(128, 150, 26, 0.2 * Math.PI, 0.8 * Math.PI);
      g.stroke();
    }
  });
const POTS = [
  {
    make() {
      const R = makePotato({ face: potFace({ mouth: "open" }), shoe: "#1f2430" });
      const sg = mat("#111", { roughness: 0.2 });
      M(RB(0.62, 0.2, 0.06, 0.04), sg, R.root, 0, 1.36, 0.47);
      M(RB(0.12, 0.04, 0.06, 0.02), sg, R.root, 0, 1.42, 0.47);
      return R;
    },
  },
  {
    make() {
      const R = makePotato({ face: potFace({ brow: 0.3 }), shoe: "#f58fb8", col: "#f7d4a0" });
      const lf = mat("#3fae4f");
      for (const [x, rz] of [
        [-0.08, 0.5],
        [0.08, -0.5],
        [0, 0],
      ]) {
        const l = M(RB(0.1, 0.28, 0.04, 0.02), lf, R.root, x, 1.95, 0);
        l.rotation.z = rz;
      }
      const bw = mat("#ff4f8a");
      for (const sx of [-1, 1])
        M(
          new THREE.ConeGeometry(0.09, 0.16, 12),
          bw,
          R.root,
          0.22 + sx * 0.09,
          1.78,
          0.1,
        ).rotation.z = (sx * Math.PI) / 2;
      M(new THREE.SphereGeometry(0.05, 10, 8), bw, R.root, 0.22, 1.78, 0.1);
      return R;
    },
  },
  {
    make() {
      const R = makePotato({ face: potFace({ brow: -0.4, mouth: "open" }), shoe: "#8a3fd0" });
      const gm = mat("#f2c230", { metalness: 0.7, roughness: 0.25 });
      M(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 20, 1, true), gm, R.root, 0, 1.84, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        M(
          new THREE.ConeGeometry(0.05, 0.14, 8),
          gm,
          R.root,
          Math.cos(a) * 0.2,
          1.98,
          Math.sin(a) * 0.2,
        );
        M(
          new THREE.SphereGeometry(0.025, 8, 6),
          mat(i % 2 ? "#e8342e" : "#2f6fd0"),
          R.root,
          Math.cos(a) * 0.22,
          1.84,
          Math.sin(a) * 0.22,
        );
      }
      const cape = M(RB(0.9, 1.0, 0.04, 0.02), mat("#c9302c"), R.root, 0, 1.0, -0.42);
      cape.rotation.x = 0.12;
      M(RB(0.94, 0.12, 0.08, 0.04), mat("#ffffff"), R.root, 0, 1.52, -0.38);
      return R;
    },
  },
];
POTS.forEach((p) => {
  p.R = p.make();
  p.R.root.visible = false;
});
const prevRender4 = window.renderAt;
window.renderAt = (t) => {
  const k = Math.round(t);
  POTS.forEach((p) => (p.R.root.visible = false));
  if (k < 15) return prevRender4(t);
  CAST.forEach((c) => (c.P.root.visible = false));
  HASEN.forEach((h) => (h.B.root.visible = false));
  OMAS.forEach((O) => (O.P.root.visible = false));
  BMS.forEach((O) => (O.P.root.visible = false));
  FRS.forEach((O) => (O.P.root.visible = false));
  POTS.forEach((p, i) => {
    p.R.root.visible = k === 15 + i;
    p.R.root.position.set(CX, 0, CZ);
    p.R.root.rotation.y = 0.15;
    p.R.arms[0].rotation.z = -0.5;
    p.R.arms[1].rotation.z = i === 0 ? 2.4 : 0.5;
  });
  cam.position.set(CX + 0.25, 1.15, CZ + 4.3);
  cam.lookAt(CX, 1.15, CZ);
  cam.fov = 35;
  cam.updateProjectionMatrix();
  const G = post.grade.uniforms;
  G.sat.value = 1.22;
  G.vig.value = 0.04;
  G.warm.value = 0.015;
  const D = post.dof.uniforms;
  D.focus.value = 4.3;
  D.aperture.value = 0.004;
  D.maxblur.value = 0.008;
  post.bloom.strength = 0.1;
  post.render(k);
  renderer.getContext().finish();
};

// ---- Gruppenbild ----
const prevRender5 = window.renderAt;
window.renderAt = (t) => {
  const k = Math.round(t);
  if (k !== 20) return prevRender5(t);
  CAST.forEach((c) => (c.P.root.visible = false));
  HASEN.forEach((h) => (h.B.root.visible = false));
  OMAS.forEach((O) => (O.P.root.visible = false));
  BMS.forEach((O) => (O.P.root.visible = false));
  FRS.forEach((O) => (O.P.root.visible = false));
  POTS.forEach((p) => (p.R.root.visible = false));
  const row = [
    [BMS[0].P, -1.5, -0.6],
    [OMAS[0].P, -0.75, -0.2],
    [CAST[0].P, 0, 0.3],
    [FRS[1].P, 0.75, -0.2],
  ];
  row.forEach(([P, dx, dz], i) => {
    P.root.visible = true;
    posePerson(
      P,
      {
        x: CX + dx * 0.95,
        z: CZ + dz,
        yaw: -dx * 0.12,
        face: i === 2 ? "open" : i === 1 ? "smile" : i === 0 ? "proud" : "open",
        arms:
          i === 2
            ? [
                [-0.2, -0.15],
                [-2.4, 0.3],
              ]
            : [
                [-0.2, -0.1],
                [-0.2, 0.1],
              ],
        hx: -0.03,
      },
      t,
    );
  });
  const B = HASEN[0].B;
  B.root.visible = true;
  poseBunny(B, { x: CX + 1.55, z: CZ - 0.5, yaw: -0.3, face: "n", arms: -0.6, ears: 0.12 }, t);
  B.faceM.map = HASEN[0].faces.n;
  B.root.scale.setScalar(1.5);
  const K = POTS[2].R;
  K.root.visible = true;
  K.root.position.set(CX - 2.3, 0, CZ - 0.9);
  K.root.rotation.y = 0.35;
  K.arms[0].rotation.z = -0.5;
  K.arms[1].rotation.z = 0.5;
  cam.position.set(CX - 0.3, 1.5, CZ + 7.4);
  cam.lookAt(CX - 0.3, 1.05, CZ);
  cam.fov = 40;
  cam.updateProjectionMatrix();
  const G = post.grade.uniforms;
  G.sat.value = 1.22;
  G.vig.value = 0.04;
  G.warm.value = 0.015;
  const D = post.dof.uniforms;
  D.focus.value = 7.4;
  D.aperture.value = 0.002;
  D.maxblur.value = 0.006;
  post.bloom.strength = 0.1;
  post.render(k);
  renderer.getContext().finish();
};

// ===================== Nebenfiguren (21) =====================
const capOn = (P, c, band) => {
  const cm = mat(c);
  M(RB(0.62, 0.18, 0.56, 0.08), cm, P.head, 0, 0.58, 0);
  M(RB(0.5, 0.04, 0.26, 0.02), cm, P.head, 0, 0.5, 0.36);
  if (band) M(RB(0.63, 0.06, 0.57, 0.02), mat(band), P.head, 0, 0.53, 0);
  hideHairTop(P);
};
const hideHairTop = (P) => {};
const policeCap = (P, c) => {
  const cm = mat(c);
  M(new THREE.CylinderGeometry(0.34, 0.3, 0.16, 24), cm, P.head, 0, 0.62, 0);
  M(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 24), mat("#1f2430"), P.head, 0, 0.53, 0);
  M(RB(0.4, 0.03, 0.2, 0.01), mat("#111"), P.head, 0, 0.52, 0.32);
  M(
    new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16),
    mat("#e0b030", { metalness: 0.7 }),
    P.head,
    0,
    0.6,
    0.3,
  ).rotation.x = Math.PI / 2;
};
const shades = (P) => {
  const sg = mat("#111", { roughness: 0.2 });
  M(RB(0.5, 0.1, 0.04, 0.02), sg, P.head, 0, 0.3, 0.275);
};
const glasses = (P, c = "#1d1d22") => {
  const gm = mat(c, { roughness: 0.3 });
  for (const sx of [-1, 1])
    M(new THREE.TorusGeometry(0.085, 0.014, 8, 24), gm, P.head, sx * 0.115, 0.29, 0.272, false);
};
const bagOn = (P, c) => {
  const b = M(RB(0.36, 0.3, 0.12, 0.04), mat(c), P.torso, 0.3, 0.1, 0.12);
  const st = M(RB(0.05, 0.9, 0.02, 0.01), mat(c), P.torso, 0.02, 0.45, 0.2);
  st.rotation.z = -0.62;
};
const inHand = (P, side, build) => {
  const g = Gp(P.arms[side], 0, -0.72, 0.1);
  build(g);
  return g;
};
const plaid = (a, b) =>
  ctex(64, 64, (g) => {
    g.fillStyle = a;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = b;
    g.globalAlpha = 0.6;
    g.fillRect(0, 0, 64, 14);
    g.fillRect(0, 32, 64, 14);
    g.fillRect(0, 0, 14, 64);
    g.fillRect(32, 0, 14, 64);
  });
const retex = (P, tex) => {
  P.torso.children.concat(P.arms.map((a) => a.children[0])).forEach((m) => {
    if (m.material && m.geometry.type === "RoundedBoxGeometry" && m.scale.x === 1) {
    }
  });
  P.torso.children[0].material = mat("#ffffff", { map: tex });
  P.arms.forEach((a) => (a.children[0].material = mat("#ffffff", { map: tex })));
};
const pigtails = (P) => {
  for (const sx of [-1, 1]) {
    M(new THREE.SphereGeometry(0.13, 14, 10), P.hairM, P.head, sx * 0.36, 0.42, -0.05);
    M(new THREE.SphereGeometry(0.05, 10, 8), mat("#ff4f8a"), P.head, sx * 0.31, 0.47, -0.02);
  }
};
const curls = (P, c) => {
  const cm = mat(c);
  for (const [x, z] of [
    [-0.18, 0.1],
    [0, 0.12],
    [0.18, 0.1],
    [-0.12, -0.12],
    [0.12, -0.12],
  ]) {
    const r = M(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 12), cm, P.head, x, 0.62, z);
    r.rotation.z = Math.PI / 2;
  }
};
const ROLES = [
  [
    "BUSFAHRER",
    [
      {
        o: { top: "#4a7fe0", pants: "#1f2a4a", hair: "#6b4a33", skin: "#f2c99a" },
        f: { stache: "#6b4a33" },
        d(P) {
          capOn(P, "#1f3a80", "#ffcf2e");
          M(RB(0.1, 0.4, 0.02, 0.01), mat("#e8342e"), P.torso, 0, 0.5, 0.195, false);
        },
      },
      {
        o: {
          top: "#ff8a2e",
          pants: "#3a3f4a",
          hair: "#2a1d16",
          skin: "#a8693f",
          hairStyle: "short",
        },
        f: {},
        d(P) {
          hideHair(P);
          shades(P);
          M(RB(0.68, 0.06, 0.4, 0.02), mat("#e0e0e0"), P.torso, 0, 0.3, 0, false);
        },
      },
      {
        o: { top: "#2fbf8a", pants: "#1f2430", hair: "#c8642a", skin: "#f4cba0", hairStyle: "bun" },
        f: { freckles: true },
        d(P) {
          capOn(P, "#1f7a5a");
        },
      },
    ],
  ],
  [
    "BRIEFTRÄGER",
    [
      {
        o: { top: "#ffcf2e", pants: "#2f4fa0", hair: "#6b3d22" },
        f: {},
        d(P) {
          capOn(P, "#2f4fa0");
          bagOn(P, "#8a5a3a");
        },
      },
      {
        o: { top: "#e8342e", pants: "#1f2430", hair: "#1a1414", skin: "#8a5432" },
        f: {},
        d(P) {
          const h = M(
            new THREE.SphereGeometry(0.34, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
            mat("#ffcf2e"),
            P.head,
            0,
            0.5,
            0,
          );
          inHand(P, 1, (g) => {
            M(RB(0.45, 0.35, 0.35, 0.03), mat("#c99a5a"), g, 0, 0.05, 0.1);
            M(RB(0.46, 0.05, 0.36, 0.01), mat("#d9b070"), g, 0, 0.12, 0.1);
          });
        },
      },
      {
        o: { top: "#4aa3e8", pants: "#2f4fa0", hair: "#f2d36b", skin: "#f4cba0" },
        f: { stache: "#c9a84a" },
        d(P) {
          P.legs.forEach((l) => {
            l.children[0].scale.y = 0.45;
            l.children[0].position.y = -0.18;
            M(RB(0.27, 0.42, 0.3, 0.04), mat("#ffffff"), l, 0, -0.58, 0);
          });
          bagOn(P, "#ffcf2e");
        },
      },
    ],
  ],
  [
    "MAMA",
    [
      {
        o: { top: "#2fd0c0", pants: "#4a5ad8", hair: "#6b3d22", hairStyle: "bun" },
        f: {},
        d(P) {
          M(RB(0.48, 0.6, 0.03, 0.02), mat("#ffffff"), P.torso, 0, 0.25, 0.2);
        },
      },
      {
        o: {
          top: "#b06af0",
          pants: "#b06af0",
          hair: "#1a1414",
          skin: "#8a5432",
          hairStyle: "short",
        },
        f: {},
        d(P) {
          skirt(P, "#b06af0");
          const hm = P.hairM;
          for (const [x, y, z] of [
            [-0.26, 0.5, 0],
            [0, 0.62, 0.02],
            [0.26, 0.5, 0],
            [-0.16, 0.6, -0.18],
            [0.16, 0.6, -0.18],
            [-0.3, 0.3, -0.05],
            [0.3, 0.3, -0.05],
          ])
            M(new THREE.SphereGeometry(0.15, 14, 10), hm, P.head, x, y, z);
          for (const sx of [-1, 1])
            M(
              new THREE.SphereGeometry(0.035, 10, 8),
              mat("#ffcf2e", { metalness: 0.6 }),
              P.head,
              sx * 0.3,
              0.16,
              0.05,
            );
        },
      },
      {
        o: { top: "#ff6fa8", pants: "#1f2430", hair: "#f2d36b", hairStyle: "short" },
        f: {},
        d(P) {
          for (const sx of [-1, 1])
            M(RB(0.14, 0.42, 0.5, 0.06), P.hairM, P.head, sx * 0.3, 0.32, -0.03);
          const sg = mat("#111", { roughness: 0.2 });
          M(RB(0.5, 0.08, 0.06, 0.02), sg, P.head, 0, 0.62, 0.2);
        },
      },
    ],
  ],
  [
    "PAPA",
    [
      {
        o: { top: "#e8342e", pants: "#2f5fd0", hair: "#6b3d22" },
        f: { beard: "#6b3d22" },
        d(P) {
          retex(P, plaid("#e8342e", "#1f2430"));
        },
      },
      {
        o: { top: "#7a8a9a", pants: "#3a3f4a", hair: "#2a1d16", skin: "#f0c8a0" },
        f: {},
        d(P) {
          hideHair(P);
          for (const sx of [-1, 1])
            M(RB(0.06, 0.18, 0.4, 0.02), P.hairM, P.head, sx * 0.29, 0.36, -0.05);
          glasses(P);
          M(RB(0.5, 0.6, 0.02, 0.02), mat("#ffffff"), P.torso, 0, 0.45, 0.193, false);
          inHand(P, 1, (g) => {
            M(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 16), mat("#ffffff"), g, 0, 0.04, 0.04);
            M(new THREE.TorusGeometry(0.04, 0.012, 6, 12), mat("#ffffff"), g, 0.08, 0.04, 0.04);
          });
        },
      },
      {
        o: { top: "#ffffff", pants: "#4a5ad8", hair: "#1a1414", skin: "#c88a5a", pocket: false },
        f: { stache: "#1a1414" },
        d(P) {
          P.torso.scale.set(1.2, 1, 1.35);
          capOn(P, "#3fae4f");
          M(RB(0.5, 0.66, 0.03, 0.02), mat("#e8342e"), P.torso, 0, 0.3, 0.2);
          inHand(P, 1, (g) => {
            M(RB(0.04, 0.4, 0.03, 0.01), mat("#888"), g, 0, 0.15, 0.05);
            M(RB(0.14, 0.04, 0.18, 0.01), mat("#aaa", { metalness: 0.6 }), g, 0, 0.36, 0.05);
          });
        },
      },
    ],
  ],
  [
    "POLIZIST",
    [
      {
        o: { top: "#2f4fa0", pants: "#1f2430", hair: "#6b4a33" },
        f: { stache: "#6b4a33", brow: -0.2 },
        d(P) {
          policeCap(P, "#ffffff");
          M(
            new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16),
            mat("#e0b030", { metalness: 0.7 }),
            P.torso,
            -0.17,
            0.55,
            0.195,
          ).rotation.x = Math.PI / 2;
        },
      },
      {
        o: { top: "#2f4fa0", pants: "#1f2430", hair: "#c8642a", hairStyle: "bun" },
        f: { brow: -0.3 },
        d(P) {
          policeCap(P, "#2f4fa0");
          inHand(P, 1, (g) =>
            M(RB(0.06, 0.06, 0.14, 0.02), mat("#c0c0c8", { metalness: 0.7 }), g, 0, 0.05, 0.05),
          );
        },
      },
      {
        o: { top: "#2f4fa0", pants: "#1f2430", hair: "#1a1414", skin: "#a8693f" },
        f: {},
        d(P) {
          P.torso.scale.set(1.25, 1, 1.4);
          policeCap(P, "#2f4fa0");
          shades(P);
          inHand(P, 1, (g) => {
            const d = M(
              new THREE.TorusGeometry(0.08, 0.04, 10, 20),
              mat("#ff8fc0"),
              g,
              0,
              0.05,
              0.05,
            );
          });
        },
      },
    ],
  ],
  [
    "NACHBAR",
    [
      {
        o: { top: "#ff9ec4", pants: "#ff9ec4", hair: "#c9a6ff", hairStyle: "short" },
        f: { wrinkles: true },
        d(P) {
          skirt(P, "#ff9ec4");
          curls(P, "#4aa3e8");
          inHand(P, 1, (g) => {
            for (const sx of [-1, 1])
              M(
                new THREE.CylinderGeometry(0.05, 0.05, 0.16, 12),
                mat("#1f2430"),
                g,
                sx * 0.06,
                0.1,
                0.06,
              ).rotation.x = Math.PI / 2;
          });
        },
      },
      {
        o: { top: "#5a8a4a", pants: "#6b4a33", hair: "#c9c9d2", skin: "#f2c99a" },
        f: { brow: -0.5, wrinkles: true, browC: "#9a9aa8", mouth: "flat" },
        d(P) {
          const hm = mat("#e9d9a0");
          M(new THREE.CylinderGeometry(0.3, 0.32, 0.16, 20), hm, P.head, 0, 0.62, 0);
          M(new THREE.CylinderGeometry(0.5, 0.5, 0.03, 24), hm, P.head, 0, 0.55, 0);
          M(RB(0.5, 0.6, 0.03, 0.02), mat("#3fae4f"), P.torso, 0, 0.25, 0.2);
        },
      },
      {
        o: { top: "#ffcf2e", pants: "#8a4fe0", hair: "#6b3d22", hairStyle: "bun" },
        f: { brow: 0.3 },
        d(P) {
          skirt(P, "#8a4fe0");
          inHand(P, 1, (g) => {
            M(new THREE.CylinderGeometry(0.12, 0.14, 0.22, 16), mat("#3fae4f"), g, 0, 0.0, 0.08);
            const sp = M(
              new THREE.CylinderGeometry(0.02, 0.03, 0.3, 8),
              mat("#3fae4f"),
              g,
              0.16,
              0.08,
              0.08,
            );
            sp.rotation.z = -1.0;
          });
        },
      },
    ],
  ],
  [
    "FIESES KIND",
    [
      {
        o: { top: "#1f2430", pants: "#4a5ad8", hair: "#1a1414", skin: "#f2c99a" },
        f: { brow: -0.6 },
        d(P) {
          hideHair(P);
          M(RB(0.6, 0.12, 0.54, 0.05), P.hairM, P.head, 0, 0.53, -0.01);
          for (let i = 0; i < 6; i++) {
            const sp = M(
              new THREE.ConeGeometry(0.08, 0.26, 6),
              P.hairM,
              P.head,
              -0.22 + i * 0.09,
              0.66,
              0,
            );
            sp.rotation.z = (i - 2.5) * -0.15;
          }
        },
      },
      {
        o: { top: "#e8342e", pants: "#1f2430", hair: "#6b3d22", skin: "#c88a5a" },
        f: { brow: -0.5 },
        d(P) {
          capOn(P, "#111");
          shades(P);
          chain(P, false);
        },
      },
      {
        o: { top: "#ff4f8a", pants: "#2fd0c0", hair: "#e9a03a" },
        f: { brow: -0.6, freckles: true },
        d(P) {
          pigtails(P);
        },
      },
    ],
  ],
];
const SIDE = [];
ROLES.forEach(([role, list], ri) =>
  list.forEach((c, ci) => {
    const face = { ...c.f };
    const fk = face.mouth;
    const P = makePerson({
      pocket: true,
      ...c.o,
      faces: {
        smile: faceTex(c.f.brow < -0.3 ? "smile" : "smile", c.f),
        open: faceTex("smile", { ...c.f, mouth: "open" }),
      },
    });
    c.d(P);
    P.root.visible = false;
    SIDE.push({ P, role, n: SIDE.length + 1 });
  }),
);
const prevRender6 = window.renderAt;
window.renderAt = (t) => {
  const k = Math.round(t);
  SIDE.forEach((x) => (x.P.root.visible = false));
  if (k < 30) return prevRender6(t);
  CAST.forEach((c) => (c.P.root.visible = false));
  HASEN.forEach((h) => (h.B.root.visible = false));
  OMAS.forEach((O) => (O.P.root.visible = false));
  BMS.forEach((O) => (O.P.root.visible = false));
  FRS.forEach((O) => (O.P.root.visible = false));
  POTS.forEach((p) => (p.R.root.visible = false));
  const x = SIDE[k - 30];
  x.P.root.visible = true;
  posePerson(
    x.P,
    {
      x: CX,
      z: CZ,
      yaw: 0.12,
      face: "smile",
      arms: [
        [-0.2, -0.1],
        [-0.9, 0.05],
      ],
      hx: -0.04,
    },
    t,
  );
  cam.position.set(CX + 0.25, 1.25, CZ + 4.6);
  cam.lookAt(CX, 1.15, CZ);
  cam.fov = 35;
  cam.updateProjectionMatrix();
  const G = post.grade.uniforms;
  G.sat.value = 1.22;
  G.vig.value = 0.04;
  G.warm.value = 0.015;
  const D = post.dof.uniforms;
  D.focus.value = 4.6;
  D.aperture.value = 0.004;
  D.maxblur.value = 0.008;
  post.bloom.strength = 0.1;
  post.render(k);
  renderer.getContext().finish();
};

// ===== Gruppenbild aller festen Figuren =====
window.renderAt = (t) => {
  [
    ...CAST.map((c) => c.P),
    ...HASEN.map((h) => h.B),
    ...OMAS.map((o) => o.P),
    ...BMS.map((o) => o.P),
    ...FRS.map((o) => o.P),
    ...POTS.map((p) => p.R),
    ...SIDE.map((x) => x.P),
  ].forEach((P) => (P.root.visible = false));
  const GX = 3.0,
    GZ = 3.0;
  const back = [SIDE[0].P, SIDE[3].P, SIDE[13].P, BMS[0].P, SIDE[10].P, SIDE[8].P, SIDE[16].P];
  back.forEach((P, i) => {
    P.root.visible = true;
    const x = GX + (i - 3) * 1.25;
    posePerson(
      P,
      {
        x,
        z: GZ - 1.3,
        yaw: -(i - 3) * 0.06,
        face: BMS[0].P === P ? "proud" : "smile",
        arms:
          i === 3
            ? [
                [-0.25, -0.1],
                [-2.5, 0.2],
              ]
            : [
                [-0.2, -0.1],
                [-0.2, 0.1],
              ],
        hx: -0.03,
      },
      t,
    );
    P.root.position.y = 0.55;
  });
  if (!window.STEP) {
    window.STEP = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 0.55, 1.2),
      new THREE.MeshStandardMaterial({ color: "#d9a066", roughness: 0.8 }),
    );
    STEP.position.set(GX, 0.275, GZ - 1.3);
    STEP.castShadow = STEP.receiveShadow = true;
    scene.add(STEP);
  }
  const front = [["kuno"], [SIDE[18].P], [OMAS[0].P], [CAST[0].P], [FRS[1].P], ["hase"]];
  front.forEach(([P], i) => {
    const x = GX + (i - 2.5) * 1.3;
    const z = GZ + 0.3;
    if (P === "kuno") {
      const K = POTS[2].R;
      K.root.visible = true;
      K.root.position.set(x - 0.15, 0, z);
      K.root.rotation.y = 0.3;
      K.root.scale.setScalar(0.95);
      K.arms[0].rotation.z = -0.5;
      K.arms[1].rotation.z = 0.5;
      return;
    }
    if (P === "hase") {
      const B = HASEN[0].B;
      B.root.visible = true;
      poseBunny(B, { x: x + 0.15, z, yaw: -0.3, face: "n", arms: -0.6, ears: 0.12 }, t);
      B.faceM.map = HASEN[0].faces.n;
      B.root.scale.setScalar(1.45);
      return;
    }
    P.root.visible = true;
    posePerson(
      P,
      {
        x,
        z,
        yaw: -(i - 2.5) * 0.08,
        face: P === CAST[0].P ? "open" : "smile",
        arms:
          P === CAST[0].P
            ? [
                [-0.2, -0.15],
                [-2.4, 0.3],
              ]
            : [
                [-0.2, -0.1],
                [-0.2, 0.1],
              ],
        hx: -0.03,
      },
      t,
    );
  });
  cam.position.set(GX, 2.2, GZ + 9.4);
  cam.lookAt(GX, 1.0, GZ - 0.4);
  cam.fov = 36;
  cam.updateProjectionMatrix();
  const G = post.grade.uniforms;
  G.res.value.set(W, H);
  G.sat.value = 1.22;
  G.vig.value = 0.04;
  G.warm.value = 0.015;
  const D = post.dof.uniforms;
  D.focus.value = 9.7;
  D.aperture.value = 0.0015;
  D.maxblur.value = 0.006;
  post.bloom.strength = 0.1;
  post.render(1);
  renderer.getContext().finish();
};
window.renderAt(1);
window.READY = true;
