/* eslint-disable */
// ---------- cinematic post: AO + bloom + grade + whip blur + tilt-shift ----------
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    res: { value: new THREE.Vector2(1080, 1920) },
    seed: { value: 0 },
    whip: { value: 0 },
    whipDir: { value: new THREE.Vector2(1, 0) },
    tilt: { value: 0 },
    tiltY: { value: 0.5 },
    sat: { value: 1.16 },
    warm: { value: 0.04 },
    vig: { value: 0.32 },
    night: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 res; uniform float seed, whip, tilt, tiltY, sat, warm, vig, night; uniform vec2 whipDir; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + seed) * 43758.5453); }
  void main(){
    vec3 c = vec3(0.0); float tot = 0.0;
    float tb = tilt * smoothstep(0.22, 0.55, abs(vUv.y - tiltY));
    float bl = max(whip, tb);
    if (bl > 0.0005) {
      for (int i = -6; i <= 6; i++) { float f = float(i) / 6.0; float wgt = 1.0 - abs(f) * 0.5;
        vec2 o = whip > tb ? whipDir * whip * f : vec2(cos(float(i) * 2.4), sin(float(i) * 2.4)) * tb * abs(f) * vec2(res.y / res.x, 1.0);
        c += texture2D(tDiffuse, vUv + o).rgb * wgt; tot += wgt; }
      c /= tot;
    } else c = texture2D(tDiffuse, vUv).rgb;
    // contrast s-curve
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.08);
    // saturation
    float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, sat);
    // split tone: warm highlights, cool/teal shadows
    c += vec3(warm, warm * 0.35, -warm) * smoothstep(0.35, 1.0, l);
    c += vec3(-0.02, 0.0, 0.035) * (1.0 - smoothstep(0.0, 0.45, l)) * (1.0 + night * 2.0);
    // vignette
    vec2 q = vUv - 0.5; q.x *= res.x / res.y; c *= 1.0 - vig * smoothstep(0.25, 0.85, length(q) * 1.25);
    // grain
    c += (h(vUv * res) - 0.5) * 0.006;
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
  }`,
};
export function makePost(renderer, scene, cam, W, H, opts = {}) {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const comp = new EffectComposer(renderer, rt);
  comp.setPixelRatio(1);
  comp.setSize(W, H);
  const rp = new RenderPass(scene, cam);
  comp.addPass(rp);
  let ao = null;
  if (opts.ao === true) {
    ao = new GTAOPass(scene, cam, W, H);
    ao.blendIntensity = 0.85;
    ao.updateGtaoMaterial({
      radius: 0.35,
      distanceExponent: 1.5,
      thickness: 1,
      scale: 1,
      samples: 12,
    });
    ao.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2,
      normalPhi: 3,
      radius: 6,
      rings: 2,
      samples: 12,
    });
    comp.addPass(ao);
  }
  const dof = new BokehPass(scene, cam, { focus: 3, aperture: 0.002, maxblur: 0.007 });
  comp.addPass(dof);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.18, 0.4, 0.97);
  comp.addPass(bloom);
  comp.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  comp.addPass(grade);
  comp.addPass(new SMAAPass(W, H));
  return {
    comp,
    grade,
    bloom,
    ao,
    dof,
    render(frame) {
      grade.uniforms.seed.value = (frame % 97) * 1.37;
      comp.render();
    },
  };
}
