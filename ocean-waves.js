// Ocean Waves: a free shader for three.js by vinish.dev, CC BY 4.0
// Put it on: A flat plane with many segments (the file has a ready one)
//
//   import * as THREE from 'three';
//   import create, { geometry } from './ocean-waves.js';
//   const material = create(THREE, { height: 1.1 });
//   scene.add(new THREE.Mesh(geometry(THREE), material));
//   material.tick(dt);   // every frame, dt = seconds since the last frame
//
// Change a value later: material.uniforms.height.value = 2.5;

export const params = {
  height: 1.1,     // wave height, 0.1 to 2.5
  scale: 1,        // wave size, 0.4 to 2.5
  foam: 0.5,       // foam, 0 to 1
};
export const colors = { deep: '#06415c', shallow: '#1fa79c', sky: '#8cc4ea' };

const vertexShader = /* glsl */ `
uniform float time; uniform float height; uniform float scale; uniform float foam; uniform vec3 deep; uniform vec3 shallow; uniform vec3 sky;
varying vec2 vUv; varying vec3 vLocal, vWorld, vNormalW;
// sharp-crested waves: many sine waves from different directions, each one bends the next
float waves(vec2 p, int n) {
  float a = 0.0, w = 1.0, sum = 0.0, f = 1.0, ang = 0.0; p *= 0.42 * scale;
  for (int i = 0; i < 22; i++) {
    if (i >= n) break;
    vec2 d = vec2(sin(ang), cos(ang)); float x = dot(d, p) * f + time * (1.1 + 0.12 * float(i)), k = exp(sin(x) - 1.0);
    p -= d * k * cos(x) * w * 0.32; a += k * w; sum += w; w *= 0.8; f *= 1.19; ang += 1232.4;
  }
  return a / sum;
}
void main() {
  vec3 p = position;
  p.y += (waves((modelMatrix * vec4(p, 1.0)).xz, 8) - 0.35) * height * 1.9;
  vUv = uv; vLocal = position; vWorld = (modelMatrix * vec4(p, 1.0)).xyz; vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform float time; uniform vec3 sun; uniform float height; uniform float scale; uniform float foam; uniform vec3 deep; uniform vec3 shallow; uniform vec3 sky;
varying vec2 vUv; varying vec3 vLocal, vWorld, vNormalW;
// --- noise -------------------------------------------------
float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
// sharp-crested waves: many sine waves from different directions, each one bends the next
float waves(vec2 p, int n) {
  float a = 0.0, w = 1.0, sum = 0.0, f = 1.0, ang = 0.0; p *= 0.42 * scale;
  for (int i = 0; i < 22; i++) {
    if (i >= n) break;
    vec2 d = vec2(sin(ang), cos(ang)); float x = dot(d, p) * f + time * (1.1 + 0.12 * float(i)), k = exp(sin(x) - 1.0);
    p -= d * k * cos(x) * w * 0.32; a += k * w; sum += w; w *= 0.8; f *= 1.19; ang += 1232.4;
  }
  return a / sum;
}
void main() {
  vec2 q = vWorld.xz; float far = length(cameraPosition - vWorld), e = 0.02 + far * 0.0016;
  float h = waves(q, 20), hx = waves(q + vec2(e, 0.0), 20), hz = waves(q + vec2(0.0, e), 20);
  float flatten = 1.0 / (1.0 + far * 0.018);
  vec3 n = normalize(vec3((h - hx) / e * height * 1.9 * flatten, 1.0, (h - hz) / e * height * 1.9 * flatten));
  vec3 v = normalize(cameraPosition - vWorld), r = reflect(-v, n); r.y = abs(r.y);
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 skyc = mix(sky, sky * vec3(0.32, 0.5, 0.78), pow(r.y, 0.55));
  vec3 water = mix(deep, shallow, smoothstep(0.28, 0.85, h) * 0.75 + 0.12 * max(dot(n, sun), 0.0));
  vec3 c = mix(water, skyc, fres * 0.85) + vec3(1.0, 0.88, 0.66) * pow(max(dot(r, sun), 0.0), 380.0) * 6.0;
  float fm = smoothstep(0.80 - foam * 0.42, 1.0 - foam * 0.25, h + 0.22 * (fbm(vec3(q * 1.7, time * 0.25)) - 0.5));
  c = mix(c, vec3(0.93, 0.98, 1.0), fm * 0.85 * step(0.001, foam) * flatten);
  c = mix(c, sky, 1.0 - exp(-far * far * 0.00011));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function geometry(THREE) {
  const g = new THREE.PlaneGeometry(260, 260, 420, 420); g.rotateX(-Math.PI / 2); return g;
}

export default function create(THREE, options = {}) {
  const uniforms = { time: { value: 0 }, sun: { value: new THREE.Vector3(0.45, 0.7, 0.55).normalize() } };
  for (const k in params) uniforms[k] = { value: options[k] ?? params[k] };
  for (const k in colors) uniforms[k] = { value: new THREE.Color(options[k] ?? colors[k]) };
  const material = new THREE.ShaderMaterial({ name: 'OceanWaves', uniforms, vertexShader, fragmentShader });
  material.tick = dt => { uniforms.time.value += dt * (options.speed ?? 1); };
  return material;
}
