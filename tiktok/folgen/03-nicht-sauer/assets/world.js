import * as THREE from "./three.module.min.js";

// Chunky toy-figure world: rounded-box characters in a cosy, cluttered flat.

export function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const geoCache = new Map();
// Weld duplicate vertices so normals are averaged: smooth, toy-like shading.
function smoothNormals(g) {
  const pos = g.attributes.position;
  const map = new Map(),
    verts = [],
    index = [];
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    let id = map.get(k);
    if (id === undefined) {
      id = verts.length / 3;
      map.set(k, id);
      verts.push(pos.getX(i), pos.getY(i), pos.getZ(i));
    }
    index.push(id);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  out.setIndex(index);
  out.computeVertexNormals();
  return out;
}

// A box with soft, rounded edges (the core shape of the whole look).
export function rbox(w, h, d, r = 0.05) {
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const key = [w, h, d, r].map((v) => v.toFixed(4)).join("|");
  if (geoCache.has(key)) return geoCache.get(key);
  const iw = w - 2 * r,
    ih = h - 2 * r,
    cr = Math.min(iw, ih) * 0.18;
  const s = new THREE.Shape();
  const x = -iw / 2,
    y = -ih / 2;
  s.moveTo(x + cr, y);
  s.lineTo(x + iw - cr, y);
  s.quadraticCurveTo(x + iw, y, x + iw, y + cr);
  s.lineTo(x + iw, y + ih - cr);
  s.quadraticCurveTo(x + iw, y + ih, x + iw - cr, y + ih);
  s.lineTo(x + cr, y + ih);
  s.quadraticCurveTo(x, y + ih, x, y + ih - cr);
  s.lineTo(x, y + cr);
  s.quadraticCurveTo(x, y, x + cr, y);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.0001, d - 2 * r),
    bevelEnabled: true,
    bevelSize: r,
    bevelThickness: r,
    bevelSegments: 8,
    curveSegments: 10,
  });
  g.center();
  const sm = smoothNormals(g);
  geoCache.set(key, sm);
  return sm;
}

export const mat = (color, o = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...o });
export function put(parent, geo, material, pos, rot, scale) {
  const m = new THREE.Mesh(geo, material);
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  if (scale) m.scale.set(...scale);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

let knitCache;
function knit() {
  if (knitCache) return knitCache;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#888";
  g.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 8)
    for (let y = 0; y < 128; y += 8) {
      g.fillStyle = "#bbb";
      g.beginPath();
      g.ellipse(x + 4, y + 4, 3, 3.6, 0, 0, Math.PI * 2);
      g.fill();
    }
  knitCache = new THREE.CanvasTexture(c);
  knitCache.wrapS = knitCache.wrapT = THREE.RepeatWrapping;
  knitCache.repeat.set(5, 5);
  return knitCache;
}
const fabric = (color) => mat(color, { roughness: 0.95, bumpMap: knit(), bumpScale: 0.6 });

// ---------------- people ----------------
// opts: skin, hair, hairStyle ("long" | "short"), top, pants, shoes, eyes, pose ("sit" | "stand"), mood
export function makePerson(o) {
  const root = new THREE.Group();
  const skin = mat(o.skin, { roughness: 0.7 });
  const skinDark = mat(o.skinDark, { roughness: 0.75 });
  const hair = mat(o.hair, { roughness: 0.75 });
  const top = o.leopard ? fabric("#e2a95a") : fabric(o.top);
  const pants = fabric(o.pants);
  const shoes = mat(o.shoes, { roughness: 0.6 });
  const sit = o.pose === "sit";
  const hipY = sit ? 0.5 : 0.8;

  // legs
  for (const s of [-1, 1]) {
    if (sit) {
      const lw = o.wideJeans ? 0.04 : 0;
      put(root, rbox(0.2 + lw, 0.2, 0.5, 0.07), pants, [s * 0.13, hipY, 0.2]);
      put(root, rbox(0.19 + lw * 1.3, 0.44, 0.2 + lw, 0.07), pants, [s * 0.13, hipY - 0.22, 0.43]);
      if (o.chunky) {
        put(root, rbox(0.26, 0.15, 0.34, 0.06), shoes, [s * 0.13, 0.09, 0.5]);
        put(root, rbox(0.27, 0.06, 0.36, 0.025), mat("#e2ddd4", { roughness: 0.7 }), [
          s * 0.13,
          0.03,
          0.5,
        ]);
      } else put(root, rbox(0.22, 0.12, 0.3, 0.05), shoes, [s * 0.13, 0.06, 0.5]);
      if (o.shoeStripe)
        put(root, rbox(0.228, 0.032, 0.25, 0.012), mat(o.shoeStripe, { roughness: 0.5 }), [
          s * 0.13,
          0.07,
          0.5,
        ]);
    } else {
      if (o.wideJeans) {
        put(root, rbox(0.24, 0.5, 0.25, 0.08), pants, [s * 0.135, hipY - 0.25, 0]);
        put(root, rbox(0.28, 0.3, 0.29, 0.08), pants, [s * 0.14, hipY - 0.6, 0.01]); // flared, baggy bottom
      } else put(root, rbox(0.2, 0.74, 0.22, 0.07), pants, [s * 0.13, hipY - 0.37, 0]);
      if (o.chunky) {
        put(root, rbox(0.26, 0.15, 0.34, 0.06), shoes, [s * 0.14, 0.09, 0.06]);
        put(root, rbox(0.27, 0.06, 0.36, 0.025), mat("#e2ddd4", { roughness: 0.7 }), [
          s * 0.14,
          0.03,
          0.06,
        ]);
      } else put(root, rbox(0.22, 0.12, 0.3, 0.05), shoes, [s * 0.13, 0.06, 0.05]);
      if (o.shoeStripe)
        put(root, rbox(0.228, 0.032, 0.25, 0.012), mat(o.shoeStripe, { roughness: 0.5 }), [
          s * 0.13,
          0.07,
          0.05,
        ]);
    }
  }
  // torso (sweater) with ribbed hem and neck
  const ty = hipY + 0.3;
  const W = o.wide || 1;
  if (o.crop) {
    // cropped top: a strip of belly above a waistband
    put(root, rbox(0.56 * W, 0.5, 0.36, 0.11), top, [0, ty + 0.06, 0]);
    put(root, rbox(0.58 * W, 0.07, 0.38, 0.035), top, [0, hipY + 0.13, 0]);
    put(root, rbox(0.5 * W, 0.1, 0.31, 0.05), skin, [0, hipY + 0.06, 0]);
    put(root, rbox(0.54 * W, 0.07, 0.34, 0.03), pants, [0, hipY + 0.005, 0]);
  } else {
    put(root, rbox(0.56 * W, 0.62, 0.36, 0.11), top, [0, ty, 0]);
    put(root, rbox(0.58 * W, 0.08, 0.38, 0.04), top, [0, hipY + 0.02, 0]);
  }
  put(root, rbox(0.18, 0.1, 0.16, 0.04), skin, [0, ty + 0.34, 0]);
  // arms resting on thighs / hanging
  const arms = [];
  let phone = null;
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * (0.28 * W + 0.08), ty + 0.22, 0);
    arm.userData.base = [sit ? -0.5 : 0, 0, s * (o.armOut ? 0.5 : 0.1)];
    arm.rotation.set(...arm.userData.base);
    put(arm, rbox(0.16, 0.52, 0.17, 0.07), top, [0, -0.24, 0]);
    if (o.stripes) put(arm, rbox(0.04, 0.5, 0.18, 0.015), mat("#f4f4f4"), [s * 0.065, -0.24, 0]);
    if (o.leopard)
      for (let i = 0; i < 4; i++)
        for (const f of [1, -1])
          put(
            arm,
            new THREE.SphereGeometry(1, 12, 8),
            mat("#8a4a1c", { roughness: 0.9 }),
            [((i % 2) - 0.5) * 0.06, -0.06 - i * 0.11, f * 0.088],
            null,
            [0.026, 0.021, 0.01],
          );
    if (o.gloves)
      put(arm, rbox(0.24, 0.26, 0.26, 0.1), mat("#d8262e", { roughness: 0.35 }), [0, -0.6, 0.02]);
    else put(arm, rbox(0.14, 0.13, 0.14, 0.06), skin, [0, -0.55, 0]);
    if (o.handbag && s === -1) {
      // small handbag hanging from the forearm
      const bm = mat(o.handbag, { roughness: 0.35, metalness: 0.15 });
      put(arm, rbox(0.26, 0.2, 0.1, 0.035), bm, [0.06, -0.48, 0.12]);
      put(arm, new THREE.TorusGeometry(0.075, 0.012, 8, 24, Math.PI), bm, [0.06, -0.38, 0.12]);
      put(
        arm,
        rbox(0.06, 0.03, 0.02, 0.008),
        mat("#e6b53a", { roughness: 0.2, metalness: 0.85 }),
        [0.06, -0.44, 0.175],
      );
    }
    if (o.nails) {
      // long glossy nails on the fingertips
      const nm = mat(o.nails, { roughness: 0.15, metalness: 0.1 });
      for (let k = 0; k < 4; k++)
        put(arm, rbox(0.024, 0.055, 0.014, 0.006), nm, [-0.045 + k * 0.03, -0.625, 0.058]);
    }
    if (o.phone && s === 1) {
      phone = new THREE.Group();
      phone.position.set(-0.02, -0.6, 0.1);
      phone.rotation.set(-0.9, 0, 0.2);
      put(phone, rbox(0.11, 0.2, 0.025, 0.01), mat(o.phone, { roughness: 0.4 }), [0, 0, 0]);
      put(
        phone,
        rbox(0.09, 0.17, 0.01, 0.004),
        new THREE.MeshBasicMaterial({ color: "#ff8a5c" }),
        [0, 0, 0.012],
      );
      arm.add(phone);
    }
    root.add(arm);
    arms.push(arm);
  }
  if (o.stripes)
    for (const s of [-1, 1])
      put(root, rbox(0.05, 0.6, 0.02, 0.01), mat("#f4f4f4"), [s * 0.12, ty, 0.18]);
  if (o.belly) {
    // round belly pushing the top forward
    put(root, new THREE.SphereGeometry(1, 28, 20), top, [0, ty - 0.08, 0.1], null, [
      0.27 * W,
      0.24,
      0.17,
    ]);
  }
  if (o.openJacket) {
    // open zip jacket: white vest showing in the middle, zipper edges either side
    put(root, rbox(0.17, 0.6, 0.02, 0.008), mat("#f4f4f2", { roughness: 0.9 }), [
      0,
      ty + 0.01,
      0.175,
    ]);
    if (o.belly)
      put(
        root,
        new THREE.SphereGeometry(1, 24, 16),
        mat("#f4f4f2", { roughness: 0.9 }),
        [0, ty - 0.08, 0.105],
        null,
        [0.085, 0.235, 0.172],
      );
    const zm = mat("#d9dde2", { roughness: 0.3, metalness: 0.7 });
    for (const sd of [-1, 1])
      put(root, rbox(0.014, 0.6, 0.02, 0.005), zm, [sd * 0.092, ty + 0.01, 0.185]);
  }
  if (o.leopard) {
    // leopard print: round brown spots with a dark rim, on a jittered grid over front and back
    const spot = mat("#8a4a1c", { roughness: 0.9 });
    const rim = mat("#2a1a10", { roughness: 0.9 });
    const dot = new THREE.SphereGeometry(1, 14, 10);
    const rnd = mulberry32(44);
    const sw = 0.56 * W;
    for (const face of [1, -1])
      for (let gy = 0; gy < 4; gy++)
        for (let gx = 0; gx < 4; gx++) {
          const x = (-0.5 + (gx + 0.5 + (gy % 2) * 0.5) / 4.5) * (sw - 0.08) + (rnd() - 0.5) * 0.04;
          const y = ty - 0.22 + gy * 0.14 + (rnd() - 0.5) * 0.04;
          if (face === 1 && o.necklace && y > ty + 0.1 && Math.abs(x) < 0.2) continue;
          const r = 0.03 + rnd() * 0.01;
          put(root, dot, rim, [x, y, face * 0.176], null, [r * 1.25, r * 1.05, 0.012]);
          put(root, dot, spot, [x, y, face * 0.182], null, [r, r * 0.8, 0.012]);
        }
  }
  if (o.necklace) {
    const pearl = mat("#fbf6ee", { roughness: 0.2, metalness: 0.1 });
    const g = new THREE.SphereGeometry(0.028, 12, 10);
    for (let i = 0; i < 13; i++) {
      const a = Math.PI * (0.1 + (0.8 * i) / 12);
      put(root, g, pearl, [
        Math.cos(a) * 0.17,
        ty + 0.27 - Math.sin(a) * 0.1,
        0.17 + Math.sin(a) * 0.02,
      ]);
    }
  }

  if (o.hoodie) {
    // hoodie: hood bunched up behind the neck, collar rim, drawstrings, kangaroo pocket
    const base = new THREE.Color(o.top);
    const dark =
      "#" +
      base
        .clone()
        .offsetHSL(0, 0, base.getHSL({}).l < 0.3 ? 0.03 : -0.07)
        .getHexString();
    const topDark = fabric(dark);
    put(root, rbox(0.5, 0.24, 0.2, 0.09), top, [0, ty + 0.36, -0.12], [-0.25, 0, 0]);
    for (const s of [-1, 1])
      put(root, rbox(0.12, 0.12, 0.3, 0.05), top, [s * 0.15, ty + 0.33, -0.01], [0, s * 0.25, 0]);
    if (!o.crop) put(root, rbox(0.32 * W, 0.17, 0.03, 0.03), topDark, [0, ty - 0.14, 0.175]);
    const cord = mat("#f4f2ee", { roughness: 0.7 });
    for (const s of [-1, 1]) {
      put(
        root,
        rbox(0.022, 0.2, 0.022, 0.009),
        cord,
        [s * 0.06, ty + 0.17, 0.19],
        [0, 0, s * -0.06],
      );
      put(root, rbox(0.03, 0.045, 0.03, 0.01), mat("#cfcac2", { roughness: 0.4, metalness: 0.3 }), [
        s * 0.066,
        ty + 0.06,
        0.19,
      ]);
    }
  }

  if (o.goldChain) {
    // thin gold chain lying on the chest
    const gold = mat("#f0c040", { roughness: 0.2, metalness: 0.9 });
    // hangs in a U over the front of the top, with a small pendant
    put(
      root,
      new THREE.TorusGeometry(0.15, 0.017, 10, 40, Math.PI),
      gold,
      [0, ty + 0.33, 0.2],
      [-0.22, 0, Math.PI],
    );
    if (o.chainPendant === "glove") {
      // tiny red boxing glove hanging from the chain
      const gm = mat("#d8262e", { roughness: 0.3 });
      put(root, rbox(0.09, 0.1, 0.06, 0.03), gm, [0, ty + 0.13, 0.215], [-0.22, 0, 0]);
      put(root, rbox(0.04, 0.05, 0.05, 0.02), gm, [0.045, ty + 0.12, 0.225], [-0.22, 0, 0.4]);
      put(
        root,
        rbox(0.08, 0.03, 0.06, 0.012),
        mat("#f4f0e8"),
        [0, ty + 0.07, 0.205],
        [-0.22, 0, 0],
      );
    } else put(root, rbox(0.06, 0.075, 0.025, 0.012), gold, [0, ty + 0.15, 0.205], [-0.22, 0, 0]);
  }
  if (o.whistle) {
    // coach whistle on a black cord, resting on the chest
    const cord = mat("#222222", { roughness: 0.8 });
    put(
      root,
      new THREE.TorusGeometry(0.2, 0.008, 8, 40, Math.PI),
      cord,
      [0, ty + 0.36, 0.19],
      [-0.2, 0, Math.PI],
    );
    const wm = mat("#cfd4da", { roughness: 0.2, metalness: 0.9 });
    put(root, rbox(0.1, 0.055, 0.055, 0.02), wm, [-0.2, ty + 0.14, 0.22], [0, 0, 0.5]);
    put(
      root,
      new THREE.CylinderGeometry(0.04, 0.04, 0.055, 18),
      wm,
      [-0.16, ty + 0.12, 0.22],
      [Math.PI / 2, 0, 0],
    );
  }

  // head
  const head = new THREE.Group();
  head.position.set(0, ty + 0.7, 0.02);
  root.add(head);
  const [hw, hh, hd, hr] = o.head || [0.62, 0.64, 0.56, 0.16];
  put(head, rbox(hw, hh, hd, hr), skin, [0, 0, 0]);
  for (const s of [-1, 1]) put(head, rbox(0.06, 0.13, 0.09, 0.03), skin, [s * 0.32, -0.03, 0]);
  const F = hd / 2; // face plane z

  // eyes: big dark rounded squares with two highlights
  const eyeMat = mat("#24170f", { roughness: 0.25 });
  const white = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const lidMat = skin;
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * 0.13, 0.02, F);
    put(e, rbox(0.12, 0.15, 0.04, 0.035), eyeMat, [0, 0, 0]);
    put(e, rbox(0.04, 0.045, 0.02, 0.01), white, [s * -0.018 + 0.02, 0.035, 0.022]);
    put(e, rbox(0.018, 0.02, 0.02, 0.006), white, [-0.025, -0.035, 0.022]);
    if (o.lashes && o.longLashes) {
      put(e, rbox(0.07, 0.022, 0.02, 0.008), eyeMat, [s * 0.07, 0.065, 0.0], [0, 0, s * -0.6]);
      put(e, rbox(0.055, 0.018, 0.02, 0.007), eyeMat, [s * 0.075, 0.03, 0.0], [0, 0, s * -0.25]);
    } else if (o.lashes)
      put(e, rbox(0.05, 0.018, 0.02, 0.006), eyeMat, [s * 0.065, 0.06, 0.0], [0, 0, s * -0.6]);
    // eyelid that lowers for annoyed / tired looks
    const lid = put(e, rbox(0.14, 0.09, 0.05, 0.02), lidMat, [0, 0.1, 0.014]);
    lid.userData.open = 0.1;
    lid.visible = false; // no skin lid over the eyes: faces act with brows and blinking only
    e.userData.lid = lid;
    e.traverse((m) => (m.castShadow = m.receiveShadow = false));
    head.add(e);
    eyes.push(e);
  }
  const browMat = mat(o.brow || o.hair, { roughness: 0.8 });
  const brows = [];
  for (const s of [-1, 1])
    brows.push(
      put(head, rbox(o.browW || 0.15, o.browH || 0.045, 0.04, 0.018), browMat, [
        s * 0.13,
        0.15,
        F + 0.005,
      ]),
    );
  brows.forEach((b) => (b.receiveShadow = false));
  if (o.browSlit)
    put(brows[1], rbox(0.02, (o.browH || 0.045) * 0.92, 0.046, 0.004), skin, [0.035, 0, 0.002]);
  // blush, nose, mouth
  const blush = mat("#f29a9a", { roughness: 0.9, transparent: true, opacity: 0.85 });
  for (const s of [-1, 1])
    put(head, rbox(0.1, 0.055, 0.01, 0.004), blush, [s * 0.2, -0.09, F - 0.003]);
  if (o.boxerNose) {
    // broken boxer's nose: wider, bent to one side, with a bump
    put(head, rbox(0.1, 0.09, 0.07, 0.03), skinDark, [0.015, -0.06, F + 0.015], [0, 0, 0.28]);
    put(head, rbox(0.05, 0.04, 0.04, 0.015), skinDark, [-0.005, -0.015, F + 0.03], [0, 0, -0.3]);
  } else put(head, rbox(0.075, 0.07, 0.06, 0.025), skinDark, [0, -0.06, F + 0.01]);
  if (o.scar) {
    // small pale scar running down through the left brow
    const sm = mat("#d98a80", { roughness: 0.6 });
    put(head, rbox(0.02, 0.13, 0.012, 0.006), sm, [-0.17, 0.13, F + 0.004], [0, 0, 0.35]);
  }
  const mouth = new THREE.Group();
  mouth.position.set(0, o.beard ? -0.185 : -0.18, F + (o.beard ? 0.01 : 0));
  head.add(mouth);
  if (o.freckles) {
    const rnd = mulberry32(5);
    const fm = mat("#c07a5a");
    for (let i = 0; i < 10; i++)
      put(head, rbox(0.014, 0.014, 0.006, 0.003), fm, [
        (i % 2 ? 1 : -1) * (0.15 + rnd() * 0.1),
        -0.05 - rnd() * 0.06,
        F - 0.001,
      ]);
  }
  if (o.mole) put(head, rbox(0.02, 0.02, 0.008, 0.004), mat("#4a2a1e"), [0.2, -0.04, F]);

  // hair
  if (o.hairStyle === "long") {
    // full, long hair: top, a wide back slab, thick side curtains that fall over the shoulders
    put(head, rbox(0.72, 0.24, 0.66, 0.12), hair, [0, 0.3, -0.02]);
    put(head, rbox(0.78, 1.1, 0.32, 0.15), hair, [0, -0.27, -0.2]);
    for (const s of [-1, 1]) {
      put(head, rbox(0.16, 0.56, 0.52, 0.08), hair, [s * 0.35, 0.05, -0.03]);
      put(head, rbox(0.24, 0.7, 0.22, 0.1), hair, [s * 0.31, -0.5, 0.08], [0.05, 0, s * 0.07]);
    }
    // curtain bangs, parted in the middle, sweeping to the sides above the brows
    for (const s of [-1, 1])
      put(head, rbox(0.33, 0.17, 0.16, 0.075), hair, [s * 0.15, 0.27, 0.24], [0.15, 0, s * -0.42]);
  } else if (o.hairStyle === "bun") {
    // high messy bun, sides and back smooth, two loose strands framing the face, light highlights
    const hl = mat(o.highlight || o.hair, { roughness: 0.7 });
    put(head, rbox(hw + 0.07, 0.24, hd + 0.06, 0.12), hair, [0, 0.29, -0.02]);
    // smooth pulled-back hair: a shell hugging the back half of the head, same rounding as the skull
    const bd = hd - 0.14;
    put(head, rbox(hw + 0.03, 0.62, bd + 0.03, hr + 0.015), hair, [
      0,
      0.02,
      -hd / 2 + bd / 2 - 0.002,
    ]);
    // smooth round bun: a wrapped donut at the base, a round knot on top, a pink scrunchie
    const ball = new THREE.SphereGeometry(1, 32, 24);
    put(
      head,
      new THREE.TorusGeometry(0.13, 0.065, 18, 36),
      hair,
      [0, 0.47, -0.08],
      [Math.PI / 2, 0, 0],
    );
    put(head, ball, hair, [0, 0.55, -0.08], null, [0.16, 0.13, 0.155]);
    if (o.scrunchie)
      put(
        head,
        new THREE.TorusGeometry(0.135, 0.032, 14, 36),
        mat(o.scrunchie, { roughness: 0.85 }),
        [0, 0.43, -0.08],
        [Math.PI / 2, 0, 0],
      );
    // curtain fringe and two loose strands hanging in front of the ears
    for (const sd of [-1, 1]) {
      put(head, rbox(0.3, 0.14, 0.14, 0.065), hair, [sd * 0.16, 0.27, 0.25], [0.15, 0, sd * -0.42]);
      // loose wavy strand: three soft pieces, highlighted
      if (o.strands) {
        put(
          head,
          rbox(0.06, 0.26, 0.05, 0.026),
          hl,
          [sd * (hw / 2 + 0.005), 0.0, hd / 2 - 0.06],
          [0, 0, sd * 0.1],
        );
        put(
          head,
          rbox(0.055, 0.2, 0.05, 0.025),
          hl,
          [sd * (hw / 2 + 0.012), -0.2, hd / 2 - 0.07],
          [0, 0, sd * -0.12],
        );
      }
    }
  } else if (o.hairStyle === "bald" && o.hairRing) {
    // short grey ring of hair hugging the sides and back of the head, below the dome
    const bd = hd - 0.14;
    put(head, rbox(hw + 0.03, 0.3, bd + 0.03, hr + 0.015), hair, [
      0,
      -0.1,
      -hd / 2 + bd / 2 - 0.004,
    ]);
    put(
      head,
      rbox(0.12, 0.06, 0.02, 0.01),
      new THREE.MeshBasicMaterial({ color: "#fff4e8" }),
      [-0.12, 0.3, 0.2],
      [0.5, 0, 0.3],
    );
  } else if (o.hairStyle === "bald") {
    // shiny dome, horseshoe of hair at the back and sides
    // stands clear of the skin so the two surfaces never flicker against each other (z-fighting)
    for (const s of [-1, 1])
      put(head, rbox(0.06, 0.2, 0.34, 0.025), hair, [s * (hw / 2 + 0.022), 0.03, -0.08]);
    put(head, rbox(hw + 0.06, 0.2, 0.08, 0.035), hair, [0, 0.02, -hd / 2 + 0.025]);
    put(
      head,
      rbox(0.12, 0.06, 0.02, 0.01),
      new THREE.MeshBasicMaterial({ color: "#fff4e8" }),
      [-0.12, 0.3, 0.2],
      [0.5, 0, 0.3],
    );
  } else if (o.hairStyle === "perm") {
    // big round blonde perm, fuller at the sides, face clear
    const curl = new THREE.SphereGeometry(1, 20, 14);
    const rnd = mulberry32(o.seed || 9);
    const k = o.permSmall ? 0.8 : 1;
    put(head, rbox(0.72 * k + 0.08 * (1 - k), 0.28, 0.66, 0.13), hair, [0, 0.28, -0.03]);
    if (o.permSmall) {
      const bd = hd - 0.14;
      put(head, rbox(hw + 0.035, 0.6, bd + 0.035, hr + 0.018), hair, [
        0,
        0.0,
        -hd / 2 + bd / 2 - 0.004,
      ]);
    } else put(head, rbox(0.8, 0.6, 0.3, 0.13), hair, [0, 0.0, -0.22]);
    for (let i = 0; i < 90; i++) {
      const th = (i / 90) * Math.PI * 2 * 8.3;
      const ph = Math.acos(1 - 2 * ((i + 0.5) / 90));
      const x = Math.sin(ph) * Math.cos(th),
        y = Math.cos(ph),
        z = Math.sin(ph) * Math.sin(th);
      if (y < -0.55) continue;
      if (z > 0.3 && y < 0.45 && Math.abs(x) < 0.75) continue;
      if (o.permSmall && y < -0.1) continue; // short perm: ends around the ears
      const r = (0.1 + rnd() * 0.04) * (o.permSmall ? 0.78 : 1);
      put(
        head,
        curl,
        hair,
        [
          x * 0.46 * k,
          0.1 + y * 0.33 * (o.permSmall ? 0.85 : 1),
          -0.04 + z * 0.36 * (o.permSmall ? 0.88 : 1),
        ],
        null,
        [r, r, r],
      );
    }
  } else if (o.hairStyle === "curly") {
    // a dense mop of round curls over the top, sides and back, clear of the face
    put(head, rbox(0.7, 0.26, 0.64, 0.12), hair, [0, 0.27, -0.02]);
    if (o.fade) {
      // short-shaved sides and back (fade) under the curls
      const fadeMat = mat(o.fade, { roughness: 1 });
      // a thin shell that hugs the back half of the head (same rounding as the skull), face left clear
      const fd = hd - 0.17;
      put(head, rbox(hw + 0.018, 0.38, fd + 0.018, hr + 0.009), fadeMat, [
        0,
        0.12,
        -hd / 2 + fd / 2 - 0.001,
      ]);
    } else put(head, rbox(0.7, 0.5, 0.24, 0.1), hair, [0, 0.05, -0.2]);
    const curl = new THREE.SphereGeometry(1, 20, 14);
    const rnd = mulberry32(o.seed || 21);
    for (let i = 0; i < 70; i++) {
      const th = (i / 70) * Math.PI * 2 * 7.3;
      const ph = Math.acos(1 - 2 * ((i + 0.5) / 70));
      const x = Math.sin(ph) * Math.cos(th),
        y = Math.cos(ph),
        z = Math.sin(ph) * Math.sin(th);
      if (y < (o.fade ? 0.42 : -0.25)) continue; // with a fade only the top keeps its curls
      if (z > 0.35 && y < 0.42) continue; // keep the forehead and face clear
      const r = 0.085 + rnd() * 0.035;
      put(head, curl, hair, [x * 0.38, 0.13 + y * 0.3, -0.03 + z * 0.33], null, [r, r * 0.92, r]);
    }
    // a few curls tumbling onto the forehead line
    for (const [x, sc] of [
      [-0.17, 0.09],
      [-0.04, 0.1],
      [0.1, 0.095],
      [0.22, 0.085],
    ])
      put(head, curl, hair, [x, 0.34, 0.24], null, [sc, sc * 0.9, sc]);
  } else {
    if (!o.cap) put(head, rbox(0.7, 0.22, 0.64, 0.1), hair, [0, 0.31, -0.02]);
    put(head, rbox(0.7, o.cap ? 0.3 : 0.4, 0.2, 0.09), hair, [0, o.cap ? 0.07 : 0.12, -0.24]);
    for (const s of [-1, 1])
      put(head, rbox(0.1, o.cap ? 0.2 : 0.26, 0.42, 0.045), hair, [
        s * 0.33,
        o.cap ? 0.1 : 0.14,
        -0.04,
      ]);
    if (!o.cap) {
      put(head, rbox(0.34, 0.14, 0.22, 0.06), hair, [0.06, 0.42, 0.14], [0.35, 0, 0.1]);
      put(head, rbox(0.24, 0.1, 0.16, 0.045), hair, [-0.16, 0.38, 0.18], [0.25, 0, -0.15]);
    }
    if (o.stubble) {
      const st = mat(o.hair, { roughness: 1, transparent: true, opacity: 0.22 });
      put(head, rbox(0.5, 0.2, 0.06, 0.03), st, [0, -0.2, F - 0.02]);
    }
  }

  // signature pieces
  if (o.cap) {
    // backwards cap: a rounded crown that hugs the head, brim at the back, strap and tufts at the front
    const cm = mat(o.cap, { roughness: 0.75 });
    const crown = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
    put(head, crown, cm, [0, 0.17, -0.01], null, [0.43, 0.32, 0.39]);
    put(head, rbox(0.76, 0.05, 0.7, 0.025), cm, [0, 0.175, -0.01]);
    put(head, rbox(0.46, 0.035, 0.3, 0.015), cm, [0, 0.24, -0.43], [-0.18, 0, 0]);
    put(head, rbox(0.06, 0.04, 0.06, 0.02), cm, [0, 0.485, -0.01]);
    put(head, rbox(0.16, 0.03, 0.03, 0.012), mat("#f4f0e8", { roughness: 0.6 }), [0, 0.25, 0.315]);
  }
  if (o.mustache === "walrus") {
    const mm = mat(o.mustacheColor || o.hair, { roughness: 0.95 });
    put(head, rbox(0.32, 0.09, 0.07, 0.035), mm, [0, -0.125, F + 0.025]);
    for (const s of [-1, 1])
      put(head, rbox(0.07, 0.13, 0.06, 0.028), mm, [s * 0.15, -0.18, F + 0.018], [0, 0, s * 0.12]);
  } else if (o.mustache)
    put(
      head,
      rbox(0.24, 0.06, 0.05, 0.025),
      mat(o.hair, { roughness: 0.9 }),
      [0, -0.125, F + 0.02],
      [0, 0, 0],
    );
  if (o.beard && o.beard !== "goatee") {
    const bm = mat(o.hair, { roughness: 0.95 });
    put(head, rbox(0.26, 0.11, 0.08, 0.04), bm, [0, -0.28, F - 0.01]);
  }
  if (o.beard === "goatee") {
    // trimmed chin beard around the mouth: thin moustache, two side lines, chin patch
    const bm = mat(o.hair, { roughness: 0.95 });
    put(head, rbox(0.15, 0.024, 0.03, 0.011), bm, [0, -0.137, F + 0.004]);
    put(head, rbox(0.045, 0.032, 0.03, 0.012), bm, [0, -0.222, F + 0.004]);
    put(head, rbox(0.17, 0.07, 0.05, 0.03), bm, [0, -0.275, F - 0.006]);
  }
  if (o.earrings === "ear") {
    // big gold hoops hanging from the earlobes
    const gold = mat("#e6b53a", { roughness: 0.2, metalness: 0.85 });
    for (const sd of [-1, 1])
      put(
        head,
        new THREE.TorusGeometry(0.07, 0.013, 10, 30),
        gold,
        [sd * 0.355, -0.17, 0.0],
        [0, sd * 0.85, 0],
      );
  } else if (o.earrings) {
    const gold = mat("#e6b53a", { roughness: 0.25, metalness: 0.8 });
    for (const s of [-1, 1])
      put(
        head,
        new THREE.TorusGeometry(0.055, 0.012, 10, 28),
        gold,
        [s * 0.29, -0.3, 0.25],
        [0, s * 0.9, 0],
      );
  }

  if (o.glasses) {
    // big round-cornered glasses, sitting a bit low on the nose
    const fm = mat(o.glasses, { roughness: 0.3, metalness: 0.3 });
    const gy = -0.025;
    for (const sd of [-1, 1]) {
      const cx = sd * 0.135;
      put(head, rbox(0.2, 0.028, 0.025, 0.012), fm, [cx, gy + 0.098, hd / 2 + 0.035]);
      put(head, rbox(0.2, 0.024, 0.025, 0.011), fm, [cx, gy - 0.085, hd / 2 + 0.035]);
      put(head, rbox(0.026, 0.2, 0.025, 0.012), fm, [cx - 0.088, gy + 0.006, hd / 2 + 0.035]);
      put(head, rbox(0.026, 0.2, 0.025, 0.012), fm, [cx + 0.088, gy + 0.006, hd / 2 + 0.035]);
    }
    put(head, rbox(0.06, 0.02, 0.02, 0.008), fm, [0, gy + 0.05, hd / 2 + 0.04]); // bridge
  }
  if (o.pearlStuds) {
    const pearl = mat("#fbf6ee", { roughness: 0.2, metalness: 0.1 });
    for (const sd of [-1, 1])
      put(head, new THREE.SphereGeometry(0.035, 14, 12), pearl, [sd * 0.36, -0.12, 0.02]);
  }
  if (o.earStuds) {
    // small silver hoop with a stud on each earlobe
    const silver = mat("#d9dde2", { roughness: 0.2, metalness: 0.9 });
    for (const s of [-1, 1]) {
      put(head, new THREE.SphereGeometry(0.02, 12, 10), silver, [s * 0.355, -0.075, 0.02]);
      put(
        head,
        new THREE.TorusGeometry(0.046, 0.011, 10, 28),
        silver,
        [s * 0.372, -0.135, 0.02],
        [0, s * 0.75, 0],
      );
    }
  }

  // expressions
  const mouthMat = mat("#5a1f22", { roughness: 0.5 });
  const lipMat = o.lipgloss
    ? mat(o.lipgloss, { roughness: 0.1, metalness: 0.15 })
    : mat("#c4565e", { roughness: 0.5 });
  const tongue = mat("#e07a82", { roughness: 0.6 });
  const puff = new THREE.Group();
  head.add(puff);
  for (const s of [-1, 1])
    put(puff, new THREE.SphereGeometry(0.09, 20, 14), skin, [s * 0.17, -0.12, F - 0.02]);
  const sweat = new THREE.Group();
  head.add(sweat);
  put(
    sweat,
    new THREE.SphereGeometry(0.045, 16, 12),
    mat("#7cc8f2", { roughness: 0.1 }),
    [0.3, 0.12, 0.2],
    null,
    [1, 1.4, 1],
  );
  put(
    sweat,
    new THREE.ConeGeometry(0.03, 0.06, 12),
    mat("#7cc8f2", { roughness: 0.1 }),
    [0.3, 0.19, 0.2],
  );
  sweat.visible = false;
  const ARM = {
    rest: null,
    phoneUp: { r: [-1.95, 0, -0.32], ph: [0.25, 0, 0.0] },
    phoneShow: { r: [-1.35, 0, 0.3], ph: [1.25, 0, -0.2] },
    phoneLook: { r: [-1.45, 0, -0.38], ph: [0.6, 0, 0.0] },
    handsUp: { l: [-2.7, 0, -0.35], r: [-2.7, 0, 0.35] },
    flex: { l: [0, 0, -1.5], r: [0, 0, 1.5] },
    shrug: { l: [-0.5, 0, -0.55], r: [-0.5, 0, 0.55] },
    pat: { r: [-0.35, 0, 1.25] },
    reach: { r: [-1.25, 0, -0.55] },
    point: { r: [-1.55, 0, 0.1] },
    touch: { r: [-0.75, 0, 0.6] },
    cross: { l: [-1.45, 0, 1.05], r: [-1.3, 0, -1.05], ph: [-1.2, 0, 0] },
  };
  function setArms(name) {
    arms.forEach((a) => a.rotation.set(...a.userData.base));
    if (phone) phone.rotation.set(-0.9, 0, 0.2);
    const p = ARM[name];
    if (!p) return;
    if (p.l) arms[0].rotation.set(...p.l);
    if (p.r) arms[1].rotation.set(...p.r);
    if (p.ph && phone) phone.rotation.set(...p.ph);
  }
  // mouth shapes: a closed shape per mood, and a talking shape per mood in 5 opening levels
  const TALK = {
    neutral: { w: 0.13 },
    happy: { w: 0.17, k: 1.05 },
    laugh: { w: 0.2, k: 1.3 },
    angry: { w: 0.16, k: 0.9, teeth: 1 },
    annoyed: { w: 0.12, k: 0.75, tilt: 0.08 },
    sad: { w: 0.1, k: 0.7 },
    scared: { w: 0.14, k: 0.9, teeth: 1 },
    shocked: { w: 0.11, k: 1.1, base: 0.04 },
    smug: { w: 0.12, k: 0.75, tilt: 0.15, x: 0.02 },
    puff: { w: 0.07, k: 0.6 },
  };
  const LEVELS = [0.02, 0.045, 0.07, 0.095, 0.12];
  const teethMat = new THREE.MeshBasicMaterial({ color: "#fbf6ee" });
  const shapes = {};
  function closedShape(m) {
    const g = new THREE.Group();
    if (m === "laugh") {
      put(g, rbox(0.2, 0.12, 0.03, 0.05), mouthMat, [0, -0.01, 0]);
      put(g, rbox(0.12, 0.04, 0.02, 0.015), tongue, [0, -0.045, 0.012]);
    } else if (m === "puff") {
      put(g, rbox(0.05, 0.05, 0.03, 0.02), lipMat, [0, 0, 0]);
    } else if (m === "scared") {
      put(g, rbox(0.16, 0.035, 0.02, 0.012), lipMat, [0, 0, 0], [0, 0, 0.06]);
    } else if (m === "shocked") {
      put(g, rbox(0.1, 0.11, 0.03, 0.04), mouthMat, [0, 0, 0]);
      put(g, rbox(0.06, 0.03, 0.02, 0.01), tongue, [0, -0.03, 0.012]);
    } else if (m === "happy") {
      put(g, rbox(0.16, 0.06, 0.03, 0.025), mouthMat, [0, 0, 0]);
      put(g, rbox(0.1, 0.025, 0.02, 0.01), tongue, [0, -0.015, 0.012]);
    } else if (m === "annoyed" || m === "sad" || m === "angry") {
      put(g, rbox(0.12, 0.025, 0.02, 0.01), lipMat, [0, 0, 0], [0, 0, m === "annoyed" ? 0.12 : 0]);
    } else if (m === "smug" && o.smirk) {
      // trademark cheeky grin: one corner pulled up
      put(g, rbox(0.1, 0.026, 0.02, 0.012), lipMat, [-0.01, 0.0, 0], [0, 0, 0.06]);
      put(g, rbox(0.05, 0.025, 0.02, 0.012), lipMat, [0.05, 0.014, 0], [0, 0, 0.45]);
    } else if (o.smirk) {
      put(g, rbox(0.12, 0.025, 0.02, 0.01), lipMat, [0, 0, 0], [0, 0, 0.04]);
    } else {
      put(g, rbox(0.12, 0.025, 0.02, 0.01), lipMat, [0.02, 0.005, 0], [0, 0, 0.18]);
    }
    return g;
  }
  function talkShape(m, level) {
    const P = TALK[m] || TALK.neutral;
    const g = new THREE.Group();
    const inner = new THREE.Group();
    inner.rotation.z = P.tilt || 0;
    inner.position.set(P.x || 0, o.mustache ? -0.005 : 0.02, o.beard || o.mustache ? 0.02 : 0);
    g.add(inner);
    const h = (P.base || 0) + LEVELS[level] * (P.k || 1);
    const w = P.w * (1 - level * 0.04);
    put(inner, rbox(w, h, 0.03, Math.min(0.035, h / 2 - 0.002)), mouthMat, [0, -h / 2, 0]);
    if (h > 0.05) {
      const th = Math.min(0.03, h * 0.3);
      put(inner, rbox(w * 0.62, th, 0.02, th / 2 - 0.001), tongue, [0, -h + th / 2 + 0.006, 0.012]);
      if (P.teeth) put(inner, rbox(w * 0.78, 0.018, 0.02, 0.008), teethMat, [0, -0.012, 0.012]);
    }
    return g;
  }
  let shown = null;
  // level: -1 = mouth closed in the mood's shape, 0..4 = talking, open by that much
  function setMood(m, level = -1) {
    const key = level < 0 ? `c:${m}` : `t:${m}:${level}`;
    if (!shapes[key]) {
      shapes[key] = level < 0 ? closedShape(m) : talkShape(m, level);
      shapes[key].visible = false;
      mouth.add(shapes[key]);
    }
    if (shown !== shapes[key]) {
      if (shown) shown.visible = false;
      shapes[key].visible = true;
      shown = shapes[key];
    }
    puff.visible = m === "puff" && level < 0;
    const browA = {
      happy: [0.15, 0],
      laugh: [0.2, 0.03],
      annoyed: [-0.28, -0.03],
      angry: [-0.45, -0.05],
      sad: [0.35, 0.01],
      shocked: [0.1, 0.06],
      smug: [0, 0.0],
      puff: [0.2, 0.05],
      scared: [0.4, 0.04],
    }[m] || [0, 0];
    const lift = level >= 3 ? 0.018 : level === 2 ? 0.008 : 0;
    brows.forEach((b, i) => {
      const s = i === 0 ? -1 : 1;
      b.rotation.z = -s * browA[0]; // inner ends down = angry, up = worried/happy
      b.position.y = 0.15 + browA[1] + lift + (m === "smug" && s > 0 ? (o.smirk ? 0.06 : 0.04) : 0);
      if (m === "smug" && o.smirk) b.rotation.z = s > 0 ? -0.12 : 0.08;
    });
    const lid = { annoyed: 0.04, angry: 0.055, smug: 0.06, sad: 0.07, laugh: 0.0 }[m];
    eyes.forEach((e) => (e.userData.lid.position.y = lid ?? e.userData.lid.userData.open));
  }
  // blink: 0 = eyes open, 1 = shut
  function setBlink(b) {
    eyes.forEach((e) => (e.scale.y = 1 - 0.88 * b));
  }
  setMood(o.mood || "neutral");
  root.userData = {
    head,
    mouth,
    eyes,
    arms,
    phone,
    setMood,
    setArms,
    setBlink,
    setSweat: (v) => (sweat.visible = v),
  };
  return root;
}

// ---------------- living room ----------------
export function makeLivingRoom(scene) {
  const room = new THREE.Group();
  scene.add(room);
  const wallTex = canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = "#f4e4c4";
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) {
        g.fillStyle = "#ead3a8";
        g.fillRect(x, 0, 10, h);
        g.fillStyle = "#f9eed8";
        g.fillRect(x + 16, 0, 3, h);
      }
    },
    [8, 2],
  );
  const floorTex = canvasTex(
    512,
    512,
    (g, w, h) => {
      const rnd = mulberry32(3);
      for (let y = 0; y < h; y += 64)
        for (let x = -((y / 64) % 2) * 128; x < w; x += 256) {
          const l = 62 + rnd() * 8;
          g.fillStyle = `hsl(30, 52%, ${l}%)`;
          g.fillRect(x, y, 256, 64);
          g.fillStyle = "rgba(120,70,30,.35)";
          g.fillRect(x, y, 256, 3);
          g.fillRect(x, y, 3, 64);
        }
    },
    [4, 3],
  );
  const floor = put(
    room,
    new THREE.PlaneGeometry(14, 8),
    mat("#ffffff", { map: floorTex, roughness: 0.6 }),
    [1, 0, 1.5],
    [-Math.PI / 2, 0, 0],
  );
  floor.castShadow = false;
  const wall = put(
    room,
    new THREE.PlaneGeometry(14, 4),
    mat("#ffffff", { map: wallTex }),
    [1, 2, -1.3],
  );
  wall.castShadow = false;
  const side = put(
    room,
    new THREE.PlaneGeometry(8, 4),
    mat("#ffffff", { map: wallTex }),
    [-3.2, 2, 1.5],
    [0, Math.PI / 2, 0],
  );
  side.castShadow = false;
  const side2 = put(
    room,
    new THREE.PlaneGeometry(8, 4),
    mat("#ffffff", { map: wallTex }),
    [5.6, 2, 1.5],
    [0, -Math.PI / 2, 0],
  );
  side2.castShadow = false;
  put(room, rbox(10, 0.12, 0.05, 0.02), mat("#fbf6ec"), [0, 0.06, -1.27]);

  // rug with rings
  const rugTex = canvasTex(512, 512, (g) => {
    g.fillStyle = "#d9483b";
    g.beginPath();
    g.arc(256, 256, 256, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#f6e3c4";
    g.lineWidth = 12;
    for (const r of [200, 150]) {
      g.beginPath();
      g.arc(256, 256, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = "#2f8f7a";
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.beginPath();
      g.arc(256 + Math.cos(a) * 228, 256 + Math.sin(a) * 228, 9, 0, Math.PI * 2);
      g.fill();
    }
  });
  const rug = put(
    room,
    new THREE.CircleGeometry(1.7, 64),
    mat("#ffffff", { map: rugTex, roughness: 1, transparent: true }),
    [0, 0.006, 0.9],
    [-Math.PI / 2, 0, 0],
  );
  rug.castShadow = false;

  // sofa
  const sofaM = fabric("#2f8f7a");
  const sofa = new THREE.Group();
  sofa.position.set(0, 0, -0.55);
  room.add(sofa);
  put(sofa, rbox(2.1, 0.3, 0.8, 0.1), sofaM, [0, 0.27, 0.05]);
  for (const s of [-1, 1]) put(sofa, rbox(0.96, 0.16, 0.72, 0.08), sofaM, [s * 0.5, 0.45, 0.08]);
  put(sofa, rbox(2.1, 0.62, 0.26, 0.11), sofaM, [0, 0.66, -0.3]);
  for (const s of [-1, 1]) put(sofa, rbox(0.24, 0.6, 0.86, 0.1), sofaM, [s * 1.12, 0.38, 0.03]);
  for (const s of [-1, 1])
    put(sofa, rbox(0.06, 0.12, 0.06, 0.02), mat("#6a4128"), [s * 0.95, 0.06, 0.35]);
  put(sofa, rbox(0.4, 0.36, 0.14, 0.08), fabric("#f2b632"), [-0.78, 0.68, -0.1], [0.2, 0.3, 0.15]);
  put(sofa, rbox(0.36, 0.34, 0.14, 0.08), fabric("#f3e6d2"), [0.8, 0.67, -0.1], [0.2, -0.3, -0.12]);

  // coffee table with mugs and a bowl
  const wood = mat("#8a5634", { roughness: 0.55 });
  put(room, rbox(1.2, 0.08, 0.62, 0.03), wood, [0.1, 0.42, 1.0]);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      put(room, rbox(0.08, 0.38, 0.08, 0.03), wood, [0.1 + sx * 0.5, 0.2, 1.0 + sz * 0.22]);
  put(
    room,
    new THREE.CylinderGeometry(0.06, 0.055, 0.12, 24),
    mat("#f6f1e7", { roughness: 0.4 }),
    [-0.2, 0.52, 1.05],
  );
  put(
    room,
    new THREE.CylinderGeometry(0.06, 0.055, 0.12, 24),
    mat("#e05a4a", { roughness: 0.4 }),
    [0.05, 0.52, 0.92],
  );
  put(
    room,
    new THREE.SphereGeometry(0.16, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    mat("#3f7cc0", { side: THREE.DoubleSide }),
    [0.45, 0.62, 1.05],
  );
  for (let i = 0; i < 5; i++)
    put(room, new THREE.SphereGeometry(0.045, 12, 10), mat(i % 2 ? "#f2b632" : "#e04a3a"), [
      0.4 + (i % 3) * 0.05,
      0.58,
      1.02 + (i % 2) * 0.05,
    ]);

  // window with curtains on the back wall
  const frame = mat("#fbf8f2", { roughness: 0.5 });
  const win = new THREE.Group();
  win.position.set(1.7, 1.75, -1.26);
  room.add(win);
  const skyTex = canvasTex(64, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#9fd3f0");
    gr.addColorStop(0.7, "#d6eefb");
    gr.addColorStop(0.71, "#7cbf6a");
    gr.addColorStop(1, "#5aa455");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  put(
    win,
    new THREE.PlaneGeometry(0.9, 1.2),
    new THREE.MeshBasicMaterial({ map: skyTex }),
    [0, 0, 0.01],
  );
  put(win, rbox(1.02, 0.08, 0.08, 0.02), frame, [0, 0.62, 0.03]);
  put(win, rbox(1.02, 0.08, 0.08, 0.02), frame, [0, -0.62, 0.03]);
  put(win, rbox(0.08, 1.3, 0.08, 0.02), frame, [-0.5, 0, 0.03]);
  put(win, rbox(0.08, 1.3, 0.08, 0.02), frame, [0.5, 0, 0.03]);
  put(win, rbox(0.06, 1.2, 0.06, 0.02), frame, [0, 0, 0.03]);
  put(win, rbox(1.2, 0.08, 0.16, 0.03), frame, [0, -0.68, 0.08]);
  const curtain = fabric("#c8323a");
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++)
      put(win, rbox(0.12, 1.75, 0.1, 0.05), curtain, [
        s * (0.62 + k * 0.09),
        -0.2,
        0.12 + (k % 2) * 0.03,
      ]);
  put(win, rbox(1.7, 0.05, 0.05, 0.02), mat("#6a4128"), [0, 0.72, 0.15]);
  // fairy lights
  for (let i = 0; i < 9; i++) {
    const x = -0.75 + i * 0.19;
    put(
      win,
      new THREE.SphereGeometry(0.025, 10, 8),
      new THREE.MeshBasicMaterial({ color: ["#ffd166", "#ff7b7b", "#7bd389"][i % 3] }),
      [x, 0.66 - Math.sin((i / 8) * Math.PI) * 0.08, 0.17],
    );
  }

  // picture frames and a clock above the sofa
  const pic = (x, y, w, h, c1, c2) => {
    put(room, rbox(w + 0.08, h + 0.08, 0.05, 0.015), mat("#6a4128"), [x, y, -1.27]);
    const t = canvasTex(64, 64, (g) => {
      g.fillStyle = c1;
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = c2;
      g.beginPath();
      g.arc(32, 40, 18, Math.PI, 0);
      g.fill();
      g.fillRect(0, 40, 64, 24);
    });
    put(room, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }), [
      x,
      y,
      -1.24,
    ]);
  };
  pic(-0.55, 1.65, 0.42, 0.32, "#bfe3f2", "#6fb36a");
  pic(0.05, 1.75, 0.3, 0.4, "#fbe0b4", "#e08a5a");
  const clock = new THREE.Group();
  clock.position.set(-1.6, 2.05, -1.25);
  room.add(clock);
  put(
    clock,
    new THREE.CylinderGeometry(0.2, 0.2, 0.05, 40),
    mat("#3b3b3b"),
    [0, 0, 0],
    [Math.PI / 2, 0, 0],
  );
  put(
    clock,
    new THREE.CylinderGeometry(0.17, 0.17, 0.052, 40),
    mat("#fbf8f2"),
    [0, 0, 0.005],
    [Math.PI / 2, 0, 0],
  );
  put(clock, rbox(0.018, 0.12, 0.01, 0.004), mat("#222"), [0.02, 0.05, 0.04], [0, 0, -0.4]);
  put(clock, rbox(0.016, 0.09, 0.01, 0.004), mat("#222"), [0.04, -0.02, 0.04], [0, 0, 2.1]);

  // shelf with little things
  put(room, rbox(0.9, 0.05, 0.22, 0.02), wood, [-1.75, 1.4, -1.18]);
  put(room, rbox(0.14, 0.2, 0.14, 0.05), mat("#f08fa8"), [-2.0, 1.53, -1.17]);
  put(room, rbox(0.1, 0.26, 0.16, 0.02), mat("#3f7cc0"), [-1.7, 1.56, -1.17]);
  put(room, rbox(0.08, 0.24, 0.16, 0.02), mat("#f2b632"), [-1.6, 1.55, -1.17]);
  put(room, new THREE.SphereGeometry(0.08, 16, 12), mat("#7bd389"), [-1.42, 1.51, -1.17]);

  // plant
  const plant = new THREE.Group();
  plant.position.set(-1.65, 0, -0.65);
  room.add(plant);
  put(plant, new THREE.CylinderGeometry(0.2, 0.15, 0.38, 24), mat("#d8d2c4"), [0, 0.19, 0]);
  const leaf = mat("#4f9a4a", { roughness: 0.7 });
  const rnd = mulberry32(8);
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2;
    put(
      plant,
      rbox(0.2, 0.34, 0.06, 0.03),
      leaf,
      [Math.cos(a) * 0.12, 0.62 + rnd() * 0.35, Math.sin(a) * 0.12],
      [rnd() - 0.5, a, (rnd() - 0.5) * 0.9],
    );
  }

  // floor lamp
  const lamp = new THREE.Group();
  lamp.position.set(1.65, 0, -0.75);
  room.add(lamp);
  put(lamp, new THREE.CylinderGeometry(0.18, 0.2, 0.04, 24), mat("#3b3b3b"), [0, 0.02, 0]);
  put(lamp, new THREE.CylinderGeometry(0.02, 0.02, 1.4, 12), mat("#3b3b3b"), [0, 0.72, 0]);
  put(
    lamp,
    new THREE.CylinderGeometry(0.16, 0.26, 0.3, 32, 1, true),
    mat("#f6e7c8", { side: THREE.DoubleSide, emissive: "#ffcf8a", emissiveIntensity: 0.35 }),
    [0, 1.5, 0],
  );
  const bulb = new THREE.PointLight("#ffc98a", 3, 4, 2);
  bulb.position.set(1.65, 1.45, -0.75);
  room.add(bulb);
  return room;
}

export function makeDining(scene) {
  const g = new THREE.Group();
  g.position.set(3.6, 0, 0.55);
  scene.add(g);
  const wood = mat("#9a6038", { roughness: 0.5 });
  put(g, rbox(2.5, 0.07, 1.1, 0.03), wood, [0, 0.74, 0]);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      put(g, rbox(0.08, 0.72, 0.08, 0.03), wood, [sx * 1.15, 0.36, sz * 0.47]);
  const cloth = canvasTex(256, 256, (c, _w, _h) => {
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 8; y++) {
        c.fillStyle = (x + y) % 2 ? "#fbf3e6" : "#e8545a";
        c.fillRect(x * 32, y * 32, 32, 32);
      }
  });
  put(
    g,
    rbox(2.1, 0.012, 0.9, 0.005),
    mat("#ffffff", { map: cloth, roughness: 0.9 }),
    [0, 0.782, 0],
  );
  const plate = mat("#fbfaf6", { roughness: 0.35 });
  const seats = [
    [-0.55, -0.3],
    [0.55, -0.3],
    [-0.95, 0.0],
    [0.95, 0.0],
  ];
  for (const [x, z] of seats) {
    put(g, new THREE.CylinderGeometry(0.13, 0.11, 0.025, 28), plate, [x, 0.8, z]);
    put(
      g,
      new THREE.CylinderGeometry(0.05, 0.045, 0.13, 18),
      mat("#cfe8f2", { roughness: 0.1, transparent: true, opacity: 0.7 }),
      [x + 0.18, 0.86, z + 0.05],
    );
  }
  put(
    g,
    new THREE.CylinderGeometry(0.2, 0.17, 0.18, 32),
    mat("#d8343c", { roughness: 0.4 }),
    [0, 0.88, 0.12],
  );
  put(g, new THREE.CylinderGeometry(0.2, 0.2, 0.03, 32), mat("#f3e1b8"), [0, 0.97, 0.12]);
  put(g, rbox(0.3, 0.1, 0.14, 0.05), mat("#c98a43", { roughness: 0.7 }), [0.3, 0.84, 0.3]);
  put(
    g,
    new THREE.CylinderGeometry(0.04, 0.05, 0.22, 16),
    mat("#3f7a3a", { roughness: 0.3 }),
    [-0.3, 0.9, 0.25],
  );
  // chairs
  const chairM = mat("#7a4a2c", { roughness: 0.55 });
  const chair = (x, z, ry) => {
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    g.add(c);
    put(c, rbox(0.5, 0.06, 0.48, 0.02), chairM, [0, 0.42, 0.1]);
    put(c, rbox(0.5, 0.62, 0.06, 0.02), chairM, [0, 0.74, -0.16]);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        put(c, rbox(0.05, 0.42, 0.05, 0.015), chairM, [sx * 0.2, 0.21, 0.1 + sz * 0.18]);
  };
  // seats far enough apart that heads never touch
  chair(-0.55, -0.6, 0);
  chair(0.55, -0.6, 0);
  chair(-1.55, 0, Math.PI / 2);
  chair(1.55, 0, -Math.PI / 2);
  // pendant lamp
  put(g, new THREE.CylinderGeometry(0.008, 0.008, 0.6, 6), mat("#333"), [0, 3.1, 0]);
  put(
    g,
    new THREE.ConeGeometry(0.3, 0.25, 32, 1, true),
    mat("#f2b632", { side: THREE.DoubleSide, roughness: 0.5 }),
    [0, 2.75, 0],
  );
  const pl = new THREE.PointLight("#ffd9a0", 0.9, 3.5, 2);
  pl.position.set(0, 2.6, 0.3);
  g.add(pl);
  // sideboard + picture on the back wall
  put(scene, rbox(1.3, 0.8, 0.4, 0.05), mat("#e9dcc6"), [4.9, 0.4, -1.08]);
  put(scene, new THREE.CylinderGeometry(0.1, 0.08, 0.25, 20), mat("#3f7cc0"), [4.6, 0.93, -1.05]);
  put(scene, rbox(0.7, 0.5, 0.05, 0.015), mat("#6a4128"), [3.6, 1.75, -1.27]);
  put(
    scene,
    new THREE.PlaneGeometry(0.6, 0.4),
    mat("#ffffff", {
      map: canvasTex(64, 48, (c) => {
        c.fillStyle = "#f7c9a0";
        c.fillRect(0, 0, 64, 48);
        c.fillStyle = "#e8545a";
        c.beginPath();
        c.arc(22, 26, 12, 0, 7);
        c.fill();
        c.fillStyle = "#2f8f7a";
        c.beginPath();
        c.arc(42, 28, 10, 0, 7);
        c.fill();
      }),
    }),
    [3.6, 1.75, -1.24],
  );
  return g;
}

export function makeFrontDoor(scene) {
  const g = new THREE.Group();
  g.position.set(-3.18, 0, 2.6);
  g.rotation.y = Math.PI / 2;
  scene.add(g);
  const out = canvasTex(64, 128, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#9fd3f0");
    gr.addColorStop(0.62, "#d6eefb");
    gr.addColorStop(0.63, "#bfbab0");
    gr.addColorStop(1, "#9c968c");
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
  });
  put(
    g,
    new THREE.PlaneGeometry(0.94, 2.0),
    new THREE.MeshBasicMaterial({ map: out }),
    [0, 1.0, 0.01],
  );
  const frame = mat("#fbf8f2", { roughness: 0.5 });
  put(g, rbox(1.14, 0.1, 0.12, 0.03), frame, [0, 2.05, 0.04]);
  for (const s of [-1, 1]) put(g, rbox(0.1, 2.1, 0.12, 0.03), frame, [s * 0.52, 1.03, 0.04]);
  const hinge = new THREE.Group();
  hinge.position.set(-0.47, 0, 0.06);
  g.add(hinge);
  const door = mat("#3f8a7a", { roughness: 0.55 });
  put(hinge, rbox(0.94, 1.98, 0.07, 0.03), door, [0.47, 0.99, 0]);
  for (const y of [0.55, 1.4])
    put(hinge, rbox(0.66, 0.6, 0.02, 0.02), mat("#367a6b", { roughness: 0.55 }), [0.47, y, 0.04]);
  put(
    hinge,
    new THREE.SphereGeometry(0.04, 16, 12),
    mat("#e6b53a", { metalness: 0.8, roughness: 0.3 }),
    [0.84, 1.0, 0.07],
  );
  put(
    hinge,
    new THREE.TorusGeometry(0.17, 0.05, 12, 32),
    mat("#3f7a3a", { roughness: 0.8 }),
    [0.47, 1.55, 0.08],
  );
  put(hinge, rbox(0.1, 0.07, 0.03, 0.01), mat("#d8343c"), [0.47, 1.4, 0.12]);
  put(g, rbox(0.9, 0.02, 0.5, 0.01), mat("#b07a4a", { roughness: 1 }), [0, 0.01, 0.4]);
  // coat hooks
  put(g, rbox(0.6, 0.06, 0.05, 0.02), mat("#6a4128"), [1.05, 1.7, 0.03]);
  put(g, rbox(0.22, 0.5, 0.1, 0.06), fabric("#3f7cc0"), [0.95, 1.42, 0.09]);
  put(g, rbox(0.22, 0.45, 0.1, 0.06), fabric("#f2b632"), [1.2, 1.45, 0.09]);
  return { group: g, hinge };
}

export function makeBackdrop(scene, x, color) {
  const m = put(scene, new THREE.PlaneGeometry(4, 4), mat(color, { roughness: 1 }), [x, 1.6, -1.2]);
  m.castShadow = false;
  const f = put(
    scene,
    new THREE.PlaneGeometry(4, 4),
    mat(color, { roughness: 1 }),
    [x, 0, 0.6],
    [-Math.PI / 2, 0, 0],
  );
  f.castShadow = false;
}

export function makeRenderer(stage, W, H) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  stage.appendChild(renderer.domElement);
  return renderer;
}

export function addLights(scene) {
  scene.add(new THREE.HemisphereLight("#fff6ea", "#8a6a50", 1.5));
  const key = new THREE.DirectionalLight("#fff1dc", 2.0);
  key.position.set(-2, 4, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2, near: 0.5, far: 15 });
  scene.add(key);
  const fill = new THREE.DirectionalLight("#dfe9ff", 0.6);
  fill.position.set(3, 2, 3);
  scene.add(fill);
}

export { THREE };
