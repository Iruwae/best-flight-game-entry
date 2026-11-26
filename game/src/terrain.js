
// Golden Hour Ridge Run — heightmap terrain with a lake, a river,
// fields, a dirt road and a lit runway, plus instanced trees and rocks.

import * as THREE from 'three';
import { CFG, mulberry32 } from './config.js';

// --- seeded value noise -------------------------------------------------
const PERM = new Uint8Array(512);
{
  const rnd = mulberry32(CFG.seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = p[i]; p[i] = p[j]; p[j] = t;
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}

function hash2(ix, iz) {
  return PERM[(PERM[ix & 255] + iz) & 511] / 255;
}
function smooth(t) { return t * t * (3 - 2 * t); }
function valueNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  const u = smooth(fx), v = smooth(fz);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
function fbm(x, z) {
  let sum = 0, amp = 1, freq = 1, norm = 0;
  for (let o = 0; o < 4; o++) {
    sum += valueNoise(x * freq, z * freq) * amp;
    norm += amp; amp *= 0.5; freq *= 2.1;
  }
  return sum / norm;
}

// Distance from (x,z) to the winding river centreline.
function riverDist(x, z) {
  const cx = Math.sin(z * CFG.riverFreq) * CFG.riverAmp + Math.sin(z * 0.0004) * 260;
  return Math.abs(x - cx);
}

export function heightAt(x, z) {
  const half = CFG.worldSize / 2;
  const edge = Math.max(Math.abs(x), Math.abs(z)) / half;
  const rim = Math.max(0, edge - 0.82) * 5; // raise the rim so the world feels enclosed
  let h = fbm(x * 0.0016 + 7.3, z * 0.0016 + 2.9) * 0.62 + 0.38;
  h = Math.pow(Math.max(0, h), 1.6) * CFG.maxHeight;
  h += rim * 90;
  // Lake basin: a smooth bowl around the lake centre.
  const dl = Math.hypot(x - CFG.lakeCenter.x, z - CFG.lakeCenter.z);
  const bowl = Math.max(0, 1 - dl / (CFG.lakeRadius * 1.6));
  h = h * (1 - bowl * 0.85) + 2 * bowl;
  // River channel: carve a shallow valley along the centreline.
  const rd = riverDist(x, z);
  const chan = Math.max(0, 1 - rd / 60);
  h = h * (1 - chan * 0.7) + 3 * chan;
  // Runway plateau: a flat airfield around the strip (full flat within
  // 60m sideways / 230m along the strip, feathering out over 100m), so
  // the runway sits on level ground instead of in a trench.
  const rw = CFG.runway;
  const dx = Math.abs(x - rw.x), dz = Math.abs(z - rw.z);
  const u = Math.max((dx - 60) / 100, (dz - 230) / 100);
  let flat = Math.max(0, Math.min(1, 1 - u));
  flat = flat * flat * (3 - 2 * flat); // smoothstep the shoulder
  h = h * (1 - flat) + 6 * flat;
  return h;
}

// --- terrain mesh, colours, water, trees, rocks, runway -----------------

function groundColor(h, x, z) {
  const dl = Math.hypot(x - CFG.lakeCenter.x, z - CFG.lakeCenter.z);
  const rd = riverDist(x, z);
  if (h < 7 && (dl < CFG.lakeRadius * 1.5 || rd < 55)) return [0.76, 0.70, 0.48]; // sand
  if (h > 150) return [0.92, 0.92, 0.95]; // snow
  if (h > 95) return [0.55, 0.50, 0.46]; // rock
  if (h > 55) return [0.42, 0.52, 0.28]; // high grass
  return [0.36, 0.55, 0.24]; // valley green
}

export function buildTerrain(scene) {
  const size = CFG.worldSize, seg = CFG.terrainSegments;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const c = groundColor(h, x, z);
    const shade = 0.92 + 0.08 * valueNoise(x * 0.02, z * 0.02);
    colors[i * 3] = c[0] * shade; colors[i * 3 + 1] = c[1] * shade; colors[i * 3 + 2] = c[2] * shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);

  // Far apron: flat hazy plains stretching to the horizon so no view ever
  // ends at the heightmap's edge — it sits below the terrain everywhere
  // (the rim lifts the terrain well above it) and only shows past the edge.
  const apron = new THREE.Mesh(
    new THREE.CircleGeometry(3200, 48),
    new THREE.MeshStandardMaterial({ color: 0x9a9a62, roughness: 1, metalness: 0 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = 0.5;
  scene.add(apron);

  // Lake surface.
  const lake = new THREE.Mesh(
    new THREE.CircleGeometry(CFG.lakeRadius, 48),
    new THREE.MeshStandardMaterial({ color: 0x3f7fa8, roughness: 0.15, metalness: 0.35, transparent: true, opacity: 0.92 })
  );
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(CFG.lakeCenter.x, 5.2, CFG.lakeCenter.z);
  scene.add(lake);

  // River ribbon: a flat strip following the centreline.
  const riverPts = [];
  for (let z = -CFG.worldSize / 2; z <= CFG.worldSize / 2; z += 40) {
    riverPts.push(new THREE.Vector3(Math.sin(z * CFG.riverFreq) * CFG.riverAmp + Math.sin(z * 0.0004) * 260, 4.6, z));
  }
  const riverCurve = new THREE.CatmullRomCurve3(riverPts);
  const river = new THREE.Mesh(
    new THREE.TubeGeometry(riverCurve, 120, 16, 6, false),
    new THREE.MeshStandardMaterial({ color: 0x4a86ad, roughness: 0.2, metalness: 0.3 })
  );
  river.scale.y = 0.12;
  scene.add(river);

  scatterTrees(scene);
  scatterRocks(scene);
  buildRunway(scene);
  return mesh;
}

function scatterTrees(scene) {
  const rnd = mulberry32(CFG.seed + 11);
  const trunkGeo = new THREE.CylinderGeometry(0.5, 0.8, 4, 5);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3d24, roughness: 1 });
  const topGeo = new THREE.ConeGeometry(3.2, 11, 6);
  const topMat = new THREE.MeshStandardMaterial({ color: 0x2e5d23, roughness: 1 });
  const N = 420;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, N);
  const tops = new THREE.InstancedMesh(topGeo, topMat, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), t = new THREE.Vector3();
  let placed = 0, guard = 0;
  while (placed < N && guard++ < 6000) {
    const x = (rnd() - 0.5) * CFG.worldSize * 0.94;
    const z = (rnd() - 0.5) * CFG.worldSize * 0.94;
    const h = heightAt(x, z);
    if (h < 9 || h > 85) continue;
    if (Math.abs(x - CFG.runway.x) < 80 && Math.abs(z - CFG.runway.z) < CFG.runway.length / 2 + 80) continue;
    const sc = 0.8 + rnd() * 0.9;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
    s.set(sc, sc, sc);
    t.set(x, h + 2 * sc, z);
    m.compose(t, q, s); trunks.setMatrixAt(placed, m);
    t.set(x, h + (4 + 5.5) * sc, z);
    m.compose(t, q, s); tops.setMatrixAt(placed, m);
    placed++;
  }
  trunks.count = placed; tops.count = placed;
  trunks.castShadow = true; tops.castShadow = true;
  scene.add(trunks); scene.add(tops);
}

function scatterRocks(scene) {
  const rnd = mulberry32(CFG.seed + 77);
  const geo = new THREE.DodecahedronGeometry(2.2, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0x6f6a63, roughness: 1 });
  const N = 180;
  const rocks = new THREE.InstancedMesh(geo, mat, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let placed = 0, guard = 0;
  while (placed < N && guard++ < 3000) {
    const x = (rnd() - 0.5) * CFG.worldSize * 0.94;
    const z = (rnd() - 0.5) * CFG.worldSize * 0.94;
    const h = heightAt(x, z);
    if (h < 40) continue;
    const sc = 0.6 + rnd() * 1.6;
    e.set(rnd() * 3, rnd() * 3, rnd() * 3); q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, h + 0.6 * sc, z), q, new THREE.Vector3(sc, sc * 0.7, sc));
    rocks.setMatrixAt(placed++, m);
  }
  rocks.count = placed;
  rocks.castShadow = true;
  scene.add(rocks);
}

function runwayTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#2c2e33'; g.fillRect(0, 0, 128, 512);
  g.fillStyle = '#e8e8e8';
  // Threshold bars at both ends.
  for (const y0 of [18, 470]) for (let i = 0; i < 4; i++) g.fillRect(18 + i * 26, y0, 16, 12);
  // Centreline dashes.
  for (let y = 60; y < 460; y += 40) g.fillRect(61, y, 6, 22);
  // Edge lines.
  g.fillRect(4, 0, 4, 512); g.fillRect(120, 0, 4, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRunway(scene) {
  const rw = CFG.runway;
  const groundY = heightAt(rw.x, rw.z);
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(rw.width, rw.length),
    new THREE.MeshStandardMaterial({ map: runwayTexture(), roughness: 0.9 })
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(rw.x, groundY + 0.4, rw.z);
  strip.receiveShadow = true;
  scene.add(strip);
  // Edge lights + approach lights, warm amber.
  const lightGeo = new THREE.SphereGeometry(0.7, 8, 6);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffc46b });
  const lights = new THREE.InstancedMesh(lightGeo, lightMat, 44);
  const m = new THREE.Matrix4();
  let n = 0;
  for (let i = 0; i <= 10; i++) {
    const z = rw.z - rw.length / 2 + (i / 10) * rw.length;
    for (const sx of [-1, 1]) {
      m.setPosition(rw.x + sx * (rw.width / 2 + 3), groundY + 1, z);
      lights.setMatrixAt(n++, m);
    }
  }
  for (let i = 0; i < 11; i++) {
    const z = rw.z + rw.length / 2 + 18 + i * 12;
    for (const sx of [-1, 0, 1]) {
      m.setPosition(rw.x + sx * 7, groundY + 1, z);
      lights.setMatrixAt(n++, m);
    }
  }
  lights.count = n;
  scene.add(lights);
}
