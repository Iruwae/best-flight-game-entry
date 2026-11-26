
// Golden Hour Ridge Run — deterministic screenshot scenes.
// ?shot=chase | cockpit | valley | landing loads the game already flying
// in a fixed pose, so a plain page load renders the same frame every time
// and no input is needed for screenshots.

import { CFG } from './config.js';

export const SHOTS = {
  chase: {
    mission: 'rings',
    camera: 'chase',
    pos: { x: 300, y: 190, z: 750 },
    heading: -0.99, pitch: 0.02, roll: 0.12,
    speed: 58, throttle: 0.7, fuel: 82,
  },
  cockpit: {
    mission: 'rings',
    camera: 'cockpit',
    pos: { x: -180, y: 175, z: -140 },
    heading: 0.5, pitch: 0.0, roll: 0.08,
    speed: 55, throttle: 0.65, fuel: 78,
  },
  valley: {
    mission: 'rings',
    camera: 'chase',
    pos: { x: 560, y: 110, z: 720 },
    heading: -0.72, pitch: 0.0, roll: -0.1,
    speed: 62, throttle: 0.75, fuel: 64,
  },
  landing: {
    mission: 'landing',
    camera: 'chase',
    pos: { x: -180, y: 70, z: 100 },
    heading: -0.35, pitch: -0.06, roll: 0.0,
    speed: 38, throttle: 0.35, fuel: 45,
  },
};

export function shotFromUrl() {
  const q = new URLSearchParams(window.location.search);
  const name = q.get('shot');
  return name && SHOTS[name] ? name : null;
}

export function applyShot(flight, shotName) {
  const s = SHOTS[shotName];
  if (!s) return null;
  flight.pos.set(s.pos.x, s.pos.y, s.pos.z);
  flight.heading = s.heading;
  flight.pitch = s.pitch;
  flight.roll = s.roll;
  flight.speed = s.speed;
  flight.throttle = s.throttle;
  flight.fuel = s.fuel;
  return s;
}
