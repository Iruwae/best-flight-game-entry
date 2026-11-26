
// Golden Hour Ridge Run — three selectable missions with different goals:
// (1) Ring Course — fly 8 glowing rings in order against the clock.
// (2) Supply Drop — drop a crate on the marked zone (wind matters).
// (3) Runway Landing — take off, circle, land under the speed limit.

import * as THREE from 'three';
import { CFG } from './config.js';
import { isOnRunway } from './flight.js';
import { heightAt } from './terrain.js';

export const MISSIONS = [
  { id: 'rings', name: 'Ring Course', label: 'Ring Course — fly the rings in order', timed: true },
  { id: 'drop', name: 'Supply Drop', label: 'Supply Drop — drop the crate on the target', timed: false },
  { id: 'landing', name: 'Runway Landing', label: 'Runway Landing — land under 150 km/h', timed: false },
];

export function createMissionState(id) {
  const def = MISSIONS.find((m) => m.id === id) || MISSIONS[0];
  return {
    def, id: def.id, label: def.label, timed: def.timed,
    ringIndex: 0, ringsPassed: 0,
    crate: null, crateDropped: false, crateLanded: false,
    done: false, failed: false, result: '',
    timeLeft: CFG.timeLimit,
    ringText: def.id === 'rings' ? 'Ring 0/8' : '',
  };
}

export function buildMissionVisuals(scene, missionId) {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffc23c, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
  });
  const rings = [];
  if (missionId === 'rings') {
    for (const r of CFG.rings) {
      const torus = new THREE.Mesh(new THREE.TorusGeometry(r.r, 1.1, 10, 28), ringMat.clone());
      torus.position.set(r.x, r.y, r.z);
      torus.rotation.y = Math.PI / 2;
      group.add(torus);
      rings.push(torus);
    }
  }
  // Drop target: a glowing ring flat on the ground by the lake.
  if (missionId === 'drop') {
    const dz = CFG.dropZone;
    const gy = heightAt(dz.x, dz.z);
    const target = new THREE.Mesh(
      new THREE.RingGeometry(dz.radius * 0.55, dz.radius, 40),
      new THREE.MeshBasicMaterial({ color: 0x7dff5a, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
    );
    target.rotation.x = -Math.PI / 2;
    target.position.set(dz.x, gy + 0.6, dz.z);
    group.add(target);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 60, 8),
      new THREE.MeshBasicMaterial({ color: 0x7dff5a, transparent: true, opacity: 0.5 })
    );
    pole.position.set(dz.x, gy + 30, dz.z);
    group.add(pole);
  }
  scene.add(group);
  return { group, rings };
}

export function updateMissions(m, s, dt, scene, audio) {
  if (m.done || m.failed) return m;
  if (m.timed) {
    m.timeLeft -= dt;
    if (m.timeLeft <= 0) {
      m.failed = true;
      m.result = 'Time up — the rings beat you this time.';
      return m;
    }
  }
  if (m.id === 'rings') {
    const ring = CFG.rings[m.ringIndex];
    if (ring) {
      const d = Math.hypot(s.pos.x - ring.x, s.pos.y - ring.y, s.pos.z - ring.z);
      if (d < ring.r + 6) {
        m.ringIndex++;
        m.ringsPassed++;
        m.ringText = `Ring ${m.ringsPassed}/8`;
        if (audio) audio.chime();
        if (m.ringIndex >= CFG.rings.length) {
          m.done = true;
          m.result = `Course complete in ${Math.round(CFG.timeLimit - m.timeLeft)}s!`;
        }
      }
    }
  }
  if (m.id === 'drop' && m.crate) {
    const c = m.crate;
    c.mesh.position.addScaledVector(c.vel, dt);
    c.vel.y -= 9.8 * dt * 0.6;
    c.vel.x += 1.6 * dt; // steady valley wind pushes the crate sideways
    const gy = heightAt(c.mesh.position.x, c.mesh.position.z);
    if (c.mesh.position.y <= gy + 1) {
      m.crateLanded = true;
      const dz = CFG.dropZone;
      const dist = Math.hypot(c.mesh.position.x - dz.x, c.mesh.position.z - dz.z);
      if (dist < dz.radius) {
        m.done = true;
        m.result = `Crate landed ${Math.round(dist)}m from centre — supplies delivered!`;
      } else {
        m.failed = true;
        m.result = `Crate missed by ${Math.round(dist - dz.radius)}m. Try again!`;
      }
    }
  }
  if (m.id === 'landing' && s.landed) {
    m.done = true;
    m.result = `Touchdown at ${Math.round(s.speed * 3.6)} km/h — smooth landing!`;
  }
  if (s.crashed) {
    m.failed = true;
    m.result = 'Aircraft down.';
  }
  return m;
}

export function dropCrate(m, s, scene) {
  if (m.id !== 'drop' || m.crateDropped || m.done || m.failed) return;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.2, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xb98a3c, roughness: 0.9 })
  );
  mesh.position.copy(s.pos).add(new THREE.Vector3(0, -2, 0));
  mesh.castShadow = true;
  scene.add(mesh);
  m.crate = { mesh, vel: new THREE.Vector3(-Math.sin(s.heading) * s.speed * 0.7, -2, -Math.cos(s.heading) * s.speed * 0.7) };
  m.crateDropped = true;
  m.label = 'Supply Drop — crate away, watch the wind!';
}
