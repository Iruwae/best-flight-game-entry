
// Golden Hour Ridge Run — main loop, state machine and wiring.
// States: menu -> flying -> landed / crashed -> results. R restarts,
// P pauses, C swaps camera, M mutes, Space runs the mission action.
// ?shot=<name> auto-starts a fixed scene for reproducible screenshots.

import * as THREE from 'three';
import { CFG } from './config.js';
import { buildTerrain, heightAt } from './terrain.js';
import { buildSky, updateSky } from './sky.js';
import { buildAircraft, poseAircraft } from './aircraft.js';
import { createFlightState, resetFlight, stepFlight, applyToObject, forwardOf } from './flight.js';
import { createInput, attachInput, pollInput, consumePress, clearPresses } from './input.js';
import { createCameraRig, toggleCamera, updateCamera } from './camera.js';
import { buildHud, buildInstrumentPanel, updateInstruments } from './hud.js';
import { MISSIONS, createMissionState, buildMissionVisuals, updateMissions, dropCrate } from './missions.js';
import { createAudio } from './audio.js';
import { shotFromUrl, applyShot } from './shots.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(CFG.fogColor);
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 6000);
window.__game = { scene, camera, THREE };

buildTerrain(scene);
const sky = buildSky(scene);
const aircraft = buildAircraft();
scene.add(aircraft.group);
const instruments = buildInstrumentPanel();
instruments.group.visible = false;
scene.add(instruments.group);

const flight = createFlightState();
const input = createInput();
const rig = createCameraRig(camera);
const hud = buildHud();
const audio = createAudio();

let state = 'menu'; // menu | flying | paused | over
let mission = createMissionState('rings');
let missionVisuals = buildMissionVisuals(scene, 'rings');
let score = 0;
let bestScore = 0;
let elapsed = 0;
let crashSmoke = null;

function setMission(id) {
  scene.remove(missionVisuals.group);
  mission = createMissionState(id);
  missionVisuals = buildMissionVisuals(scene, id);
  document.querySelectorAll('#mission-select button').forEach((b) => {
    b.classList.toggle('active', b.dataset.mission === id);
  });
}

function startGame() {
  audio.ensure();
  resetFlight(flight, mission.id === 'landing');
  score = 0;
  elapsed = 0;
  clearPresses(input);
  state = 'flying';
  hud.hidePanel();
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  if (crashSmoke) { scene.remove(crashSmoke); crashSmoke = null; }
}

function endGame(title, detail) {
  state = 'over';
  bestScore = Math.max(bestScore, score);
  hud.showPanel(
    `<h2>${title}</h2><p>${detail}</p>` +
    `<p>Score: <b>${score}</b> &nbsp; Best this session: <b>${bestScore}</b></p>` +
    `<p class="hint">Press R to fly again</p>`
  );
  if (title.startsWith('CRASHED')) audio.crash();
  else audio.thud();
}

function spawnSmoke() {
  const geo = new THREE.SphereGeometry(3, 10, 8);
  const mat = new THREE.MeshBasicMaterial({ color: 0x555555, transparent: true, opacity: 0.55 });
  crashSmoke = new THREE.Mesh(geo, mat);
  crashSmoke.position.copy(flight.pos).add(new THREE.Vector3(0, 2, 0));
  scene.add(crashSmoke);
}

// --- actions, loop ------------------------------------------------------

function onKey(name) {
  if (name === 'KeyM') { audio.toggleMute(); return; }
  if (name === 'KeyR') {
    if (state !== 'menu') { startGame(); }
    return;
  }
  if (name === 'KeyP') {
    if (state === 'flying') state = 'paused';
    else if (state === 'paused') state = 'flying';
    return;
  }
  if (name === 'KeyC') {
    toggleCamera(rig);
    return;
  }
  if (name === 'Space') {
    if (state === 'menu') { startGame(); return; }
    if (state === 'flying' && mission.id === 'drop') dropCrate(mission, flight, scene);
    return;
  }
  if (name === 'Enter' && state === 'menu') startGame();
}

attachInput(input, onKey);

document.querySelectorAll('#mission-select button').forEach((b) => {
  b.addEventListener('click', () => { setMission(b.dataset.mission); audio.ensure(); });
});
document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('menu').addEventListener('click', (e) => {
  if (e.target.id === 'menu') startGame();
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Screenshot mode: auto-start in a fixed pose, no input needed, and freeze
// the flight model so the frame is deterministic — the aircraft holds its
// preset pose instead of flying on and crashing mid-screenshot.
const shotName = shotFromUrl();
const frozen = shotName !== null;
if (shotName) {
  const preset = applyShot(flight, shotName);
  setMission(preset.mission);
  rig.mode = preset.camera;
  state = 'flying';
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  // Settle the chase camera on the aircraft before the first frame
  // (a huge dt snaps the lagged chase position straight to its ideal).
  updateCamera(rig, flight, input, 10);
}

const clock = new THREE.Clock();
let acc = 0;
const STEP = 1 / 60;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  updateSky(sky, dt, elapsed);
  if (state === 'flying') {
    pollInput(input);
    if (!frozen) {
      acc += dt;
      while (acc >= STEP) {
        stepFlight(flight, input, STEP);
        acc -= STEP;
      }
      elapsed += dt;
      score += Math.round(flight.speed * dt * 0.1);
    }
    if (consumePress(input, 'Space') && mission.id === 'drop') dropCrate(mission, flight, scene);
    updateMissions(mission, flight, dt, scene, audio);
    audio.update(flight.speed, flight.throttle);
    if (flight.crashed && !crashSmoke) {
      spawnSmoke();
      endGame('CRASHED', mission.result || 'The ridge wins this round. Press R to fly again.');
    } else if (flight.landed && state === 'flying') {
      score += 500 + Math.round(flight.fuel) * 5;
      endGame('LANDED', mission.result || 'Wheels down on the runway. Nice flying!');
    } else if ((mission.done || mission.failed) && state === 'flying') {
      if (mission.done) { score += 1000; endGame('MISSION COMPLETE', mission.result); }
      else endGame('MISSION FAILED', mission.result);
    }
    clearPresses(input);
  }
  applyToObject(flight, aircraft.group);
  poseAircraft(aircraft, input.roll, input.pitch, flight.throttle);
  // Cockpit instruments only exist in cockpit view.
  const cockpit = rig.mode === 'cockpit' && state !== 'menu';
  instruments.group.visible = cockpit;
  if (cockpit) {
    const fwd = forwardOf(flight);
    instruments.group.position.copy(flight.pos)
      .addScaledVector(fwd, 1.6)
      .add(new THREE.Vector3(0, 1.0, 0));
    instruments.group.quaternion.copy(aircraft.group.quaternion);
    instruments.group.rotateX(-0.28); // tip the panel top toward the pilot
    updateInstruments(instruments, flight);
  }
  // In the cockpit the solid propeller blades would fill the view; keep
  // only the translucent blur disc there.
  for (const b of aircraft.blades) b.visible = !cockpit;
  if (crashSmoke) {
    crashSmoke.scale.multiplyScalar(1 + dt * 0.4);
    crashSmoke.material.opacity = Math.max(0, crashSmoke.material.opacity - dt * 0.08);
  }
  updateCamera(rig, flight, input, dt);
  hud.update(flight, mission, score, mission.timeLeft);
  renderer.render(scene, camera);
}
frame();
