// Wind Grass: a free shader for three.js by vinish.dev, CC BY 4.0
// Put it on: The meadow in the file: 60,000 blades in one draw call
//
//   import * as THREE from 'three';
//   import create, { geometry } from './wind-grass.js';
//   const material = create(THREE, { wind: 0.6 });
//   scene.add(new THREE.Mesh(geometry(THREE), material));
//   material.tick(dt);   // every frame, dt = seconds since the last frame
//
// Change a value later: material.uniforms.wind.value = 1.5;

export const params = {
  wind: 0.6,       // wind, 0 to 1.5
  tall: 1,         // height, 0.3 to 2
  dry: 0.35,       // dry patches, 0 to 1
};
export const colors = { root: '#123a12', tip: '#7fbf2e', straw: '#d9bd62' };

const vertexShader = /* glsl */ `
uniform float time; uniform float wind; uniform float tall; uniform float dry; uniform vec3 root; uniform vec3 tip; uniform vec3 straw;
varying vec2 vUv; varying vec3 vLocal, vWorld, vNormalW;
// --- noise -------------------------------------------------
float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
attribute vec4 blade;
void main() {
  float h = position.y, s = sin(blade.z), c = cos(blade.z); vec3 root0 = (modelMatrix * vec4(blade.x, 0.0, blade.y, 1.0)).xyz;
  float patch1 = noise(vec3(root0.xz * 0.55, 3.0)), len = (0.42 + 0.34 * patch1) * blade.w * tall;
  float gust = noise(vec3(root0.x * 0.42 - time * 1.25, root0.z * 0.42 - time * 0.4, 1.0)), sway = (gust * 1.7 - 0.35 + 0.16 * sin(time * 6.0 + blade.z * 5.0)) * wind;
  vec2 lean = vec2(0.9, 0.3) * sway + vec2(s, c) * 0.32; float bend = h * h * len; vec3 w = root0 + vec3(c * position.x, 0.0, s * position.x) * 0.034 * (0.7 + blade.w * 0.4);
  w.xz += lean * bend; w.y += len * h - dot(lean, lean) * bend * 0.32; vUv = vec2(gust, h); vLocal = vec3(patch1, blade.w, blade.z); vWorld = w; vNormalW = normalize(vec3(-s * 0.7 + lean.x * h, 1.0, c * 0.7 + lean.y * h));
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform float time; uniform vec3 sun; uniform float wind; uniform float tall; uniform float dry; uniform vec3 root; uniform vec3 tip; uniform vec3 straw;
varying vec2 vUv; varying vec3 vLocal, vWorld, vNormalW;
// --- noise -------------------------------------------------
float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
void main() {
  float h = vUv.y, d = smoothstep(1.0 - dry, 1.25 - dry * 0.75, vLocal.x * 0.8 + fract(vLocal.z * 3.7) * 0.45); vec3 t = mix(tip, straw, d) * (0.78 + 0.3 * fract(vLocal.z * 7.1));
  vec3 c = mix(root * 0.6, t, pow(h, 0.85)); c *= 0.62 + 0.5 * max(dot(normalize(vNormalW), sun), 0.0) + 0.28 * smoothstep(0.45, 0.85, vUv.x) * h;
  c += t * 0.35 * h * pow(max(dot(normalize(vWorld - cameraPosition), sun), 0.0), 3.0);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function geometry(THREE) {
  // one thin blade, drawn many times: root position, turn, size
  const count = 60000, size = 13, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(count * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5,0,0, 0.5,0,0, -0.4,0.4,0, 0.4,0.4,0, -0.24,0.75,0, 0.24,0.75,0, 0,1,0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(7).fill([0, 0, 1]).flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0,0, 1,0, 0,0.4, 1,0.4, 0,0.75, 1,0.75, 0.5,1], 2)); g.setIndex([0,1,2, 2,1,3, 2,3,4, 4,3,5, 4,5,6]);
  for (let i = 0; i < count; i++) { const r = Math.sqrt(Math.random()) * size / 2, t = Math.random() * 6.2832; a.set([Math.cos(t) * r, Math.sin(t) * r, Math.random() * 6.2832, 0.6 + Math.random() * 0.8], i * 4); }
  g.setAttribute('blade', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = count; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), size); return g;
}

export default function create(THREE, options = {}) {
  const uniforms = { time: { value: 0 }, sun: { value: new THREE.Vector3(0.45, 0.7, 0.55).normalize() } };
  for (const k in params) uniforms[k] = { value: options[k] ?? params[k] };
  for (const k in colors) uniforms[k] = { value: new THREE.Color(options[k] ?? colors[k]) };
  const material = new THREE.ShaderMaterial({ name: 'WindGrass', uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide });
  material.tick = dt => { uniforms.time.value += dt * (options.speed ?? 1); };
  return material;
}
