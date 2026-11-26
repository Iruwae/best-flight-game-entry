
// Golden Hour Ridge Run — DOM HUD (altitude, speed, heading, throttle,
// fuel, score, mission objective, ring count) plus a lit 3D instrument
// panel for the cockpit view, drawn on canvas textures.

import * as THREE from 'three';

export function buildHud() {
  const hud = document.getElementById('hud');
  const set = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  return {
    update(s, mission, score, timeLeft) {
      const alt = Math.max(0, Math.round(s.pos.y - 6));
      const kmh = Math.round(s.speed * 3.6);
      const hdg = Math.round((( -s.heading * 180 / Math.PI) % 360 + 360) % 360);
      set('hud-alt', alt + ' m');
      set('hud-speed', kmh + ' km/h');
      set('hud-hdg', String(hdg).padStart(3, '0') + '°');
      set('hud-thr', Math.round(s.throttle * 100) + '%');
      set('hud-fuel', Math.round(s.fuel) + '%');
      set('hud-score', String(score));
      set('hud-mission', mission.label);
      set('hud-rings', mission.ringText || '');
      set('hud-time', mission.timed ? Math.max(0, Math.ceil(timeLeft)) + 's' : '');
      set('hud-state', s.crashed ? 'CRASHED' : s.landed ? 'LANDED' : s.stall ? 'STALL!' : 'FLYING');
      const warn = document.getElementById('hud-warn');
      if (warn) warn.style.display = (s.stall || s.fuel < 20) ? 'block' : 'none';
      if (warn) warn.textContent = s.stall ? '⚠ STALL — NOSE DOWN, FULL THROTTLE' : '⚠ LOW FUEL';
    },
    showPanel(html) {
      const p = document.getElementById('panel');
      if (p) { p.innerHTML = html; p.classList.remove('hidden'); }
    },
    hidePanel() {
      const p = document.getElementById('panel');
      if (p) p.classList.add('hidden');
    },
  };
}

// --- cockpit instrument panel (canvas textures on a 3D panel) -----------

function makeDial(size, draw) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas: c, tex };
}

function dialFace(g, s, label) {
  g.fillStyle = '#101418'; g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#e8d9a0'; g.lineWidth = 3;
  g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 3, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#e8d9a0'; g.font = `bold ${s * 0.09}px sans-serif`;
  g.textAlign = 'center'; g.fillText(label, s / 2, s * 0.16);
}

export function buildInstrumentPanel() {
  const group = new THREE.Group();
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 1.0, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.6, metalness: 0.3 })
  );
  group.add(panel);
  const horizon = makeDial(128, (g, s) => dialFace(g, s, 'HORIZON'));
  const alt = makeDial(128, (g, s) => dialFace(g, s, 'ALT'));
  const speed = makeDial(128, (g, s) => dialFace(g, s, 'SPEED'));
  const compass = makeDial(128, (g, s) => dialFace(g, s, 'HDG'));
  const dials = [
    { d: horizon, x: -1.8 }, { d: alt, x: -0.6 },
    { d: speed, x: 0.6 }, { d: compass, x: 1.8 },
  ];
  for (const { d, x } of dials) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.8),
      new THREE.MeshBasicMaterial({ map: d.tex, transparent: false })
    );
    m.position.set(x, 0.05, 0.11);
    group.add(m);
  }
  // Fuel gauge tucked under the middle of the panel.
  const fuel = makeDial(128, (g, s) => dialFace(g, s, 'FUEL'));
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.35), new THREE.MeshBasicMaterial({ map: fuel.tex }));
  fm.position.set(0, -0.32, 0.11);
  group.add(fm);
  return { group, horizon, alt, speed, compass, fuel };
}

function drawNeedle(g, s, angle, color = '#ff5a3c') {
  g.strokeStyle = color; g.lineWidth = 4;
  g.beginPath();
  g.moveTo(s / 2, s / 2);
  g.lineTo(s / 2 + Math.sin(angle) * s * 0.36, s / 2 - Math.cos(angle) * s * 0.36);
  g.stroke();
}

export function updateInstruments(inst, s) {
  const paint = (d, fn) => {
    const g = d.canvas.getContext('2d');
    const size = d.canvas.width;
    g.clearRect(0, 0, size, size);
    fn(g, size);
    d.tex.needsUpdate = true;
  };
  paint(inst.horizon, (g, sz) => {
    dialFace(g, sz, 'HORIZON');
    // Artificial horizon: sky/brown split rotated by roll, shifted by pitch.
    g.save();
    g.beginPath(); g.arc(sz / 2, sz / 2, sz / 2 - 6, 0, Math.PI * 2); g.clip();
    g.translate(sz / 2, sz / 2);
    g.rotate(s.roll);
    g.translate(0, s.pitch * 90);
    g.fillStyle = '#7fb2d9'; g.fillRect(-sz, -sz, sz * 2, sz);
    g.fillStyle = '#8a5a33'; g.fillRect(-sz, 0, sz * 2, sz);
    g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(sz * 0.2, sz / 2); g.lineTo(sz * 0.8, sz / 2); g.stroke();
  });
  paint(inst.alt, (g, sz) => {
    dialFace(g, sz, 'ALT');
    drawNeedle(g, sz, ((s.pos.y % 1000) / 1000) * Math.PI * 2);
    g.fillStyle = '#e8d9a0'; g.font = `bold ${sz * 0.13}px sans-serif`; g.textAlign = 'center';
    g.fillText(String(Math.max(0, Math.round(s.pos.y - 6))), sz / 2, sz * 0.82);
  });
  paint(inst.speed, (g, sz) => {
    dialFace(g, sz, 'SPEED');
    drawNeedle(g, sz, (s.speed / 95) * Math.PI * 1.5 - Math.PI * 0.75);
    g.fillStyle = '#e8d9a0'; g.font = `bold ${sz * 0.13}px sans-serif`; g.textAlign = 'center';
    g.fillText(String(Math.round(s.speed * 3.6)), sz / 2, sz * 0.82);
  });
  paint(inst.compass, (g, sz) => {
    dialFace(g, sz, 'HDG');
    const hdg = ((-s.heading * 180 / Math.PI) % 360 + 360) % 360;
    drawNeedle(g, sz, (hdg / 360) * Math.PI * 2, '#ffd76b');
    g.fillStyle = '#e8d9a0'; g.font = `bold ${sz * 0.13}px sans-serif`; g.textAlign = 'center';
    g.fillText(String(Math.round(hdg)).padStart(3, '0'), sz / 2, sz * 0.82);
  });
  paint(inst.fuel, (g, sz) => {
    dialFace(g, sz, 'FUEL');
    g.fillStyle = s.fuel < 20 ? '#ff5a3c' : '#7fd67f';
    const w = sz * 0.7 * (s.fuel / 100);
    g.fillRect(sz * 0.15, sz * 0.55, w, sz * 0.14);
    g.strokeStyle = '#e8d9a0'; g.lineWidth = 2;
    g.strokeRect(sz * 0.15, sz * 0.55, sz * 0.7, sz * 0.14);
  });
}
