import * as THREE from "./three.module.min.js";

// The female lead: one stylised 3D rig with long strand-built hair and a fixed
// signature look (mustard hoodie, red heart clip, beauty mark under the left eye).

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HC = new THREE.Vector3(0, 1.55, 0); // head centre
const HR = new THREE.Vector3(0.47, 0.56, 0.46); // head radii

const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, ...o });
function mesh(geo, material, pos, scale, rot) {
  const m = new THREE.Mesh(geo, material);
  if (pos) m.position.copy(pos instanceof THREE.Vector3 ? pos : new THREE.Vector3(...pos));
  if (scale) m.scale.set(...scale);
  if (rot) m.rotation.set(...rot);
  m.castShadow = m.receiveShadow = true;
  return m;
}
const sphere = (r, w = 40, h = 28) => new THREE.SphereGeometry(r, w, h);
const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 10, 24);
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Head: an ellipsoid whose lower half narrows into a soft adult jaw and chin.
function headGeometry() {
  const g = new THREE.SphereGeometry(1, 120, 90);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    if (y < 0.15) {
      const t = (0.15 - y) / 1.15;
      x *= 1 - 0.3 * Math.pow(t, 1.3);
      z *= 1 - 0.12 * t;
      y -= 0.06 * t;
    }
    p.setXYZ(i, x * HR.x, y * HR.y, z * HR.z);
  }
  g.computeVertexNormals();
  return g;
}

function buildFace(group, v) {
  const skin = mat(v.skin, {
    roughness: 0.48,
    sheen: 0.7,
    sheenColor: new THREE.Color("#ff9c86"),
    sheenRoughness: 0.45,
  });
  const head = mesh(headGeometry(), skin, HC);
  group.add(head);
  head.updateMatrixWorld(true);

  const ray = new THREE.Raycaster();
  // A point on the face seen straight from the front, pushed out along the normal.
  const onFace = (x, y, out = 0) => {
    ray.set(new THREE.Vector3(x, HC.y + y, 3), new THREE.Vector3(0, 0, -1));
    const hit = ray.intersectObject(head, false)[0];
    const n = hit.face.normal.clone().transformDirection(head.matrixWorld);
    return { p: hit.point.clone().addScaledVector(n, out), n };
  };
  const faceTo = (obj, n) => obj.lookAt(obj.position.clone().add(n));

  for (const s of [-1, 1])
    group.add(mesh(sphere(0.07), skin, [s * 0.455, HC.y - 0.03, -0.02], [0.55, 1, 0.85]));
  group.add(mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.5, 28), skin, [0, 1.0, -0.04]));

  const white = mat("#fbfaf8", { roughness: 0.2, clearcoat: 1 });
  const iris = mat(v.eyes, { roughness: 0.25, clearcoat: 1 });
  const pupil = mat("#0d0b0a", { roughness: 0.2, clearcoat: 1 });
  const shine = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const lashM = mat("#1b1311", { roughness: 0.7 });
  const lid = mat(v.skin, { roughness: 0.5 });
  const eyes = [];
  for (const s of [-1, 1]) {
    const { p, n } = onFace(s * 0.165, 0.02, -0.03);
    const eye = new THREE.Group();
    eye.position.copy(p);
    faceTo(eye, n);
    const ball = new THREE.Group();
    ball.add(mesh(sphere(0.088), white, [0, 0, 0], [1.12, 1, 0.65]));
    ball.add(mesh(sphere(0.058), iris, [0, -0.004, 0.036], [1, 1.05, 0.42]));
    ball.add(mesh(sphere(0.031), pupil, [0, -0.004, 0.056], [1, 1.05, 0.3]));
    ball.add(mesh(sphere(0.015), shine, [0.022, 0.024, 0.066]));
    ball.add(mesh(sphere(0.007), shine, [-0.018, -0.024, 0.064]));
    eye.add(ball);
    // upper lid, slightly lowered for a relaxed adult look, with lashes
    eye.add(
      mesh(
        new THREE.SphereGeometry(0.094, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.36),
        lid,
        [0, 0, 0],
        [1.14, 1.04, 0.74],
        [-0.38, 0, 0],
      ),
    );
    eye.add(
      mesh(
        new THREE.TorusGeometry(0.094, 0.0075, 8, 30, Math.PI),
        lashM,
        [0, 0.03, 0.03],
        [1.1, 0.75, 1],
      ),
    );
    eye.add(mesh(capsule(0.008, 0.045), lashM, [s * 0.105, 0.045, 0.02], null, [0, 0, s * -1.05]));
    eye.add(mesh(capsule(0.006, 0.035), lashM, [s * 0.095, 0.065, 0.02], null, [0, 0, s * -0.7]));
    group.add(eye);
    eyes.push(ball);

    // arched brow: a thin arc above each eye
    const b = onFace(s * 0.17, 0.17, 0.006);
    const brow = new THREE.Group();
    brow.position.copy(b.p);
    faceTo(brow, b.n);
    const arc = mesh(
      new THREE.TorusGeometry(0.1, 0.013, 8, 24, Math.PI * 0.5),
      mat(v.brow, { roughness: 0.8 }),
      [0, -0.085, 0],
      [1.05, 1, 1],
      [0, 0, Math.PI * 0.25 + s * 0.12],
    );
    brow.add(arc);
    group.add(brow);

    const bl = onFace(s * 0.26, -0.14, 0.003);
    const blush = new THREE.Mesh(
      new THREE.CircleGeometry(0.075, 32),
      new THREE.MeshBasicMaterial({
        color: "#ff8080",
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    blush.position.copy(bl.p);
    faceTo(blush, bl.n);
    group.add(blush);
  }

  // signature beauty mark under her left eye (viewer's right)
  const mole = onFace(0.205, -0.1, 0.002);
  group.add(mesh(sphere(0.011, 12, 8), mat("#4a2a1e", { roughness: 0.6 }), mole.p));

  const nose = onFace(0, -0.11, -0.012);
  group.add(mesh(sphere(0.042), skin, nose.p, [0.85, 0.75, 0.8]));

  const lipM = mat(v.lips, { roughness: 0.35, clearcoat: 0.7 });
  const m = onFace(0, -0.245, -0.004);
  const upper = mesh(
    new THREE.TorusGeometry(0.06, 0.012, 10, 28, Math.PI * 0.9),
    lipM,
    m.p,
    [1, 0.55, 1],
    [0.1, 0, Math.PI + Math.PI * 0.05],
  );
  upper.position.y += 0.02;
  group.add(upper);
  const lo = onFace(0, -0.27, -0.008);
  group.add(mesh(capsule(0.019, 0.045), lipM, lo.p, [1, 1, 0.75], [0, 0, Math.PI / 2]));
  return { eyes };
}

// ---------- hair ----------
function onScalp(polar, az, k = 1.08) {
  return new THREE.Vector3(
    HC.x + HR.x * k * Math.sin(polar) * Math.sin(az),
    HC.y + HR.y * k * Math.cos(polar),
    HC.z + HR.z * k * Math.sin(polar) * Math.cos(az),
  );
}

const COLLIDERS = [
  { c: new THREE.Vector3(0, 1.55, 0), r: new THREE.Vector3(0.52, 0.6, 0.51) },
  { c: new THREE.Vector3(0, 1.0, -0.04), r: new THREE.Vector3(0.17, 0.3, 0.17) },
  { c: new THREE.Vector3(0, 0.42, -0.06), r: new THREE.Vector3(0.6, 0.66, 0.37) },
  { c: new THREE.Vector3(-0.44, 0.72, -0.06), r: new THREE.Vector3(0.27, 0.24, 0.27) },
  { c: new THREE.Vector3(0.44, 0.72, -0.06), r: new THREE.Vector3(0.27, 0.24, 0.27) },
  { c: new THREE.Vector3(-0.64, 0.42, -0.06), r: new THREE.Vector3(0.2, 0.4, 0.2) },
  { c: new THREE.Vector3(0.64, 0.42, -0.06), r: new THREE.Vector3(0.2, 0.4, 0.2) },
];
function pushOut(p) {
  for (let it = 0; it < 3; it++) {
    for (const { c, r } of COLLIDERS) {
      const d = new THREE.Vector3((p.x - c.x) / r.x, (p.y - c.y) / r.y, (p.z - c.z) / r.z);
      const l = d.length();
      if (l < 1 && l > 1e-6) {
        d.multiplyScalar(1 / l);
        p.set(c.x + d.x * r.x, c.y + d.y * r.y, c.z + d.z * r.z);
      }
    }
  }
  return p;
}

function strandGeometry(points, radius) {
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  const segs = 64,
    radial = 10;
  const g = new THREE.TubeGeometry(curve, segs, radius, radial, false);
  const pos = g.attributes.position;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const c = curve.getPointAt(t);
    const taper = (0.55 + 0.45 * smooth(0, 0.08, t)) * (1 - 0.7 * smooth(0.8, 1, t));
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      pos.setXYZ(
        k,
        c.x + (pos.getX(k) - c.x) * taper,
        c.y + (pos.getY(k) - c.y) * taper,
        c.z + (pos.getZ(k) - c.z) * taper,
      );
    }
  }
  g.computeVertexNormals();
  return g;
}

function hairPath(rnd, side, q0, p0, qFace, endY, frontBias) {
  const pts = [];
  const pEnd = 1.78;
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const p = p0 + (pEnd - p0) * t;
    // keep strands clear of the face: below the hairline they sweep out to the side
    const target = Math.max(Math.abs(q0), qFace);
    const q =
      side * (Math.abs(q0) + (target - Math.abs(q0)) * smooth(p0, Math.min(1.45, p0 + 0.8), p));
    pts.push(onScalp(p, q, 1.07 + 0.05 * t));
  }
  const L = pts[pts.length - 1];
  const dir = new THREE.Vector2(L.x, L.z).normalize();
  const phase = rnd() * 6.28;
  const n = 14;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const y = L.y + (endY - L.y) * t;
    const drop = L.y - y;
    const rad = Math.hypot(L.x, L.z) + 0.06 * Math.min(drop, 0.5);
    const p = new THREE.Vector3(dir.x * rad, y, dir.y * rad);
    p.z += frontBias * smooth(0, 0.45, drop);
    p.x += 0.03 * Math.sin(y * 8 + phase) * side;
    p.z += 0.015 * Math.cos(y * 7 + phase);
    pts.push(pushOut(p));
  }
  return pts;
}

function buildHair(group, v) {
  const rnd = mulberry32(v.seed);
  const shades = v.hair.map((c, i) =>
    mat(c, {
      roughness: 0.38,
      sheen: 1,
      sheenColor: new THREE.Color(v.hairShine),
      sheenRoughness: 0.3,
      clearcoat: 0.25 + i * 0.05,
      clearcoatRoughness: 0.45,
    }),
  );
  // scalp, tilted back so the whole forehead shows
  const cap = new THREE.SphereGeometry(1, 64, 40, 0, Math.PI * 2, 0, 1.5);
  group.add(mesh(cap, shades[0], HC, [HR.x * 1.06, HR.y * 1.05, HR.z * 1.06], [-0.68, 0, 0]));
  // under-volume behind the head and shoulders, fills gaps between strands
  group.add(mesh(capsule(0.4, 0.75), shades[0], [0, 1.0, -0.33], [1.2, 1, 0.5]));

  const add = (pts, r) => {
    const m = mesh(strandGeometry(pts, r), shades[Math.floor(rnd() * shades.length)]);
    m.castShadow = false;
    group.add(m);
  };
  for (const side of [-1, 1]) {
    // main layer: from the centre part over the scalp, down past the shoulders
    for (let k = 0; k < 64; k++) {
      const u = k / 63;
      const q0 = 0.55 + u * (Math.PI - 0.62) + (rnd() - 0.5) * 0.04;
      const p0 = 0.06 + rnd() * 0.12;
      const front = q0 < 1.55;
      const endY = front ? 0.3 + rnd() * 0.12 : 0.28 + rnd() * 0.1;
      add(hairPath(rnd, side, q0, p0, 1.12, endY, front ? 0.22 : -0.2), 0.046 + rnd() * 0.012);
    }
    // curtain strands from the part along the hairline, framing the face
    for (let k = 0; k < 16; k++) {
      const u = k / 15;
      const p0 = 0.1 + u * 0.62;
      add(
        hairPath(rnd, side, 0.04 + rnd() * 0.04, p0, 1.0 + u * 0.18, 0.36 + rnd() * 0.12, 0.26),
        0.036 + rnd() * 0.01,
      );
    }
  }

  // signature: red heart clip above her right temple (viewer's left)
  const heart = new THREE.Shape();
  heart.moveTo(0, -0.05);
  heart.bezierCurveTo(-0.07, 0.0, -0.05, 0.06, 0, 0.03);
  heart.bezierCurveTo(0.05, 0.06, 0.07, 0.0, 0, -0.05);
  const hg = new THREE.ExtrudeGeometry(heart, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 4,
  });
  hg.center();
  const clipPos = onScalp(1.05, -0.75, 1.15);
  const clip = mesh(
    hg,
    mat("#d62839", { roughness: 0.25, clearcoat: 1 }),
    clipPos,
    [1.3, 1.3, 1.3],
  );
  clip.lookAt(clipPos.clone().sub(HC).multiplyScalar(2).add(HC));
  clip.rotateZ(0.35);
  group.add(clip);
}

function buildBody(group, v) {
  const cloth = mat(v.top, {
    roughness: 0.88,
    sheen: 0.9,
    sheenColor: new THREE.Color("#fff2c4"),
    sheenRoughness: 0.8,
  });
  group.add(mesh(capsule(0.38, 0.55), cloth, [0, 0.35, -0.06], [1.42, 1, 0.8]));
  for (const s of [-1, 1]) {
    group.add(mesh(sphere(0.23), cloth, [s * 0.44, 0.7, -0.06], [1, 0.82, 0.95]));
    group.add(mesh(capsule(0.15, 0.62), cloth, [s * 0.64, 0.22, -0.06], null, [0, 0, s * 0.14]));
  }
  // hood bunched behind the neck, drawstrings, pocket seam
  group.add(
    mesh(
      new THREE.TorusGeometry(0.26, 0.105, 16, 40),
      cloth,
      [0, 0.84, -0.14],
      [1.2, 1, 0.9],
      [Math.PI / 2 - 0.38, 0, 0],
    ),
  );
  const cord = mat("#fbf4e4", { roughness: 0.7 });
  for (const s of [-1, 1]) {
    group.add(
      mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.3, 8), cord, [s * 0.075, 0.64, 0.27], null, [
        0.15,
        0,
        s * 0.05,
      ]),
    );
    group.add(mesh(sphere(0.02, 12, 8), cord, [s * 0.082, 0.48, 0.29], [1, 1.7, 1]));
  }
}

function backgroundTexture(v) {
  const c = document.createElement("canvas");
  c.width = 540;
  c.height = 960;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 960);
  grad.addColorStop(0, v.bg[0]);
  grad.addColorStop(1, v.bg[1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, 540, 960);
  g.filter = "blur(30px)";
  g.fillStyle = "rgba(255,248,232,0.5)";
  g.fillRect(330, 100, 170, 320);
  const rnd = mulberry32(v.seed + 99);
  for (let i = 0; i < 16; i++) {
    g.fillStyle = `rgba(255,${190 + rnd() * 50},${120 + rnd() * 60},${0.22 + rnd() * 0.3})`;
    g.beginPath();
    g.arc(rnd() * 540, 80 + rnd() * 520, 18 + rnd() * 34, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "rgba(50,34,26,0.35)";
  g.fillRect(0, 740, 540, 220);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createGirlScene(stage, variants, shots, segment) {
  const W = 1080,
    H = 1920;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 50);
  scene.add(new THREE.HemisphereLight("#fff4e8", "#6b4a3a", 1.0));
  const key = new THREE.DirectionalLight("#ffe6cc", 2.7);
  key.position.set(2.0, 3.2, 3.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.left = key.shadow.camera.bottom = -2;
  key.shadow.camera.right = key.shadow.camera.top = 2;
  scene.add(key);
  const fill = new THREE.DirectionalLight("#d4e2ff", 0.75);
  fill.position.set(-3, 1.2, 2.5);
  scene.add(fill);
  const rim = new THREE.DirectionalLight("#fff0dd", 2.4);
  rim.position.set(-1.2, 2.6, -3);
  scene.add(rim);

  const looks = variants.map((v) => {
    const g = new THREE.Group();
    const { eyes } = buildFace(g, v);
    buildHair(g, v);
    buildBody(g, v);
    g.visible = false;
    scene.add(g);
    return { group: g, eyes, bg: backgroundTexture(v) };
  });

  return function renderAt(t) {
    const i = Math.min(shots.length - 1, Math.max(0, Math.floor(t / segment)));
    const shot = shots[i];
    const local = t - i * segment;
    looks.forEach((l, j) => (l.group.visible = j === shot.look));
    const look = looks[shot.look];
    scene.background = look.bg;
    const p = local / segment;
    const e = p * p * (3 - 2 * p);
    const angle = shot.from + (shot.to - shot.from) * e;
    const dist = 5.5 - e * 0.25;
    camera.position.set(Math.sin(angle) * dist, 1.5, Math.cos(angle) * dist);
    camera.lookAt(0, 1.38, 0);
    const b = local - segment * 0.75;
    const lid = b > 0 && b < 0.16 ? Math.max(0.08, Math.abs(b - 0.08) / 0.08) : 1;
    look.eyes.forEach((eye) => (eye.scale.y = lid));
    renderer.render(scene, camera);
  };
}
