
// Golden Hour Ridge Run — sky dome, sun, haze and drifting clouds.

import * as THREE from 'three';
import { CFG } from './config.js';

function cloudTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 128);
  for (let i = 0; i < 26; i++) {
    const x = 30 + Math.random() * 196;
    const y = 45 + Math.random() * 40;
    const r = 14 + Math.random() * 30;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255, 235, 215, 0.55)');
    grad.addColorStop(1, 'rgba(255, 235, 215, 0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildSky(scene) {
  // Gradient dome: warm orange at the horizon, deep blue-violet up top.
  const geo = new THREE.SphereGeometry(3200, 24, 16);
  const top = new THREE.Color(0x2e4a7a);
  const mid = new THREE.Color(0xe88a4f);
  const bot = new THREE.Color(0xf7c489);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 3200;
    if (y > 0.12) tmp.copy(mid).lerp(top, Math.min(1, (y - 0.12) / 0.6));
    else tmp.copy(bot).lerp(mid, Math.max(0, (y + 0.08) / 0.2));
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false,
  }));
  scene.add(dome);

  // Sun disc + glow.
  const sunDir = new THREE.Vector3(
    Math.cos(CFG.sun.elevation) * Math.cos(CFG.sun.azimuth),
    Math.sin(CFG.sun.elevation),
    Math.cos(CFG.sun.elevation) * Math.sin(CFG.sun.azimuth)
  ).normalize();
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(90, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe9b8, fog: false })
  );
  sun.position.copy(sunDir).multiplyScalar(2900);
  sun.lookAt(0, 0, 0);
  scene.add(sun);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(210, 32),
    new THREE.MeshBasicMaterial({ color: 0xff9a4d, transparent: true, opacity: 0.35, fog: false })
  );
  glow.position.copy(sunDir).multiplyScalar(2880);
  glow.lookAt(0, 0, 0);
  scene.add(glow);

  // Directional sun light with shadows.
  const light = new THREE.DirectionalLight(CFG.sun.color, CFG.sun.intensity);
  light.position.copy(sunDir).multiplyScalar(900);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.camera.left = -500; light.shadow.camera.right = 500;
  light.shadow.camera.top = 500; light.shadow.camera.bottom = -500;
  light.shadow.camera.far = 2600;
  light.shadow.bias = -0.0006;
  scene.add(light);
  scene.add(new THREE.AmbientLight(0xffd9b0, 0.55));
  scene.add(new THREE.HemisphereLight(0x8fa3cc, 0x6b4a2f, 0.5));

  // Drifting soft clouds.
  const tex = cloudTexture();
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, opacity: 0.75, fog: false, depthWrite: false,
    }));
    const a = (i / 26) * Math.PI * 2;
    const r = 700 + (i * 37) % 1400;
    sprite.position.set(Math.cos(a) * r, 260 + (i * 53) % 220, Math.sin(a) * r);
    sprite.scale.set(320 + (i * 29) % 260, 90 + (i * 17) % 70, 1);
    sprite.userData.drift = 1.2 + (i % 5) * 0.5;
    scene.add(sprite);
    clouds.push(sprite);
  }
  scene.fog = new THREE.Fog(CFG.fogColor, CFG.fogNear, CFG.fogFar);
  return { sunDir, light, clouds };
}

export function updateSky(sky, dt, time) {
  for (const c of sky.clouds) {
    c.position.x += c.userData.drift * dt;
    if (c.position.x > 2200) c.position.x = -2200;
  }
}
