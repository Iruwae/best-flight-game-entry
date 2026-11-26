
// Golden Hour Ridge Run — arcade flight model: throttle gives thrust,
// pitch and roll steer, lift needs speed, slow flight stalls, the ground
// and hard impacts bite, fuel burns, and a gentle runway touchdown wins.

import * as THREE from 'three';
import { CFG } from './config.js';
import { heightAt } from './terrain.js';

export function createFlightState() {
  return {
    pos: new THREE.Vector3(CFG.plane.startPos.x, CFG.plane.startPos.y, CFG.plane.startPos.z),
    heading: CFG.plane.startHeading, // radians, 0 = facing -z
    pitch: 0,
    roll: 0,
    speed: CFG.plane.cruiseSpeed,
    throttle: 0.65,
    fuel: CFG.plane.fuelCapacity,
    damage: 0,
    vy: 0,
    crashed: false,
    landed: false,
    stall: false,
    onGround: false,
    verticalSpeed: 0,
  };
}

export function resetFlight(s, onGround = false) {
  const fresh = createFlightState();
  Object.assign(s, fresh);
  if (onGround) {
    const g = heightAt(CFG.runway.x, CFG.runway.z);
    s.pos.set(CFG.runway.x, g + 1.6, CFG.runway.z + CFG.runway.length / 2 - 30);
    s.heading = 0; // face down the runway toward -z, full strip ahead
    s.speed = 0;
    s.throttle = 0;
    s.onGround = true;
  }
  return s;
}

// Forward vector from heading + pitch. Heading 0 faces -z, PI faces +z.
export function forwardOf(s) {
  return new THREE.Vector3(
    -Math.sin(s.heading) * Math.cos(s.pitch),
    Math.sin(s.pitch),
    -Math.cos(s.heading) * Math.cos(s.pitch)
  );
}

export function stepFlight(s, input, dt) {
  if (s.crashed || s.landed) return s;
  // Throttle.
  s.throttle = THREE.MathUtils.clamp(s.throttle + input.throttleDelta * dt, 0, 1);
  // Roll and pitch from the stick; roll bleeds into a turn.
  const rollTarget = THREE.MathUtils.clamp(input.roll, -1, 1) * 1.1;
  s.roll += (rollTarget - s.roll) * Math.min(1, dt * 4);
  const pitchTarget = THREE.MathUtils.clamp(-input.pitch, -1, 1) * 0.55;
  s.pitch += (pitchTarget - s.pitch) * Math.min(1, dt * 3);
  s.heading -= Math.sin(s.roll) * CFG.plane.yawRate * dt * (0.4 + s.speed / CFG.plane.maxSpeed);

  // Speed: thrust minus drag, plus a gravity component along the flight path.
  const thrust = s.throttle * CFG.plane.accel;
  const drag = CFG.plane.drag * s.speed * 0.12 + s.speed * s.speed * 0.0011;
  s.speed += (thrust - drag - Math.sin(s.pitch) * 9.8 * 0.55) * dt;
  s.speed = THREE.MathUtils.clamp(s.speed, 0, CFG.plane.maxSpeed);

  // Lift: enough speed keeps us up; too slow and we sink (stall).
  s.stall = s.speed < CFG.plane.stallSpeed && !s.onGround;
  const liftFactor = THREE.MathUtils.clamp(s.speed / CFG.plane.cruiseSpeed, 0, 1.25);
  const climb = Math.sin(s.pitch) * s.speed * liftFactor;
  s.vy += ((climb - (s.stall ? 14 : 2.2) * (1 - liftFactor * 0.8)) - s.vy) * Math.min(1, dt * 2.5);
  const fwd = forwardOf(s);
  s.pos.addScaledVector(fwd, s.speed * dt);
  s.pos.y += s.vy * dt * 0.55;
  s.verticalSpeed = s.vy;

  // Fuel burn scales with throttle.
  s.fuel = Math.max(0, s.fuel - CFG.plane.fuelBurn * (0.4 + s.throttle) * s.speed * dt * 0.12);
  if (s.fuel <= 0) s.throttle = Math.max(0, s.throttle - dt * 0.2);

  // Ground contact.
  const ground = heightAt(s.pos.x, s.pos.z);
  const clearance = s.pos.y - ground;
  if (clearance <= 1.5) {
    s.pos.y = ground + 1.5;
    s.onGround = true;
    const sink = -s.vy;
    const onRunway = isOnRunway(s.pos);
    if (s.speed > CFG.runway.maxLandingSpeed && !onRunway) {
      s.crashed = true; s.damage = 100;
    } else if (sink > 9 || s.speed > 70) {
      s.crashed = true; s.damage = 100;
    } else if (onRunway && s.speed <= CFG.runway.maxLandingSpeed) {
      s.landed = true;
    } else {
      // Rough-field touchdown: survivable but it hurts the airframe.
      s.damage = Math.min(100, s.damage + 25);
      if (s.damage >= 100) s.crashed = true;
      s.speed *= 0.6;
    }
    s.vy = 0;
    if (!s.crashed && !s.landed) {
      // Roll along the ground, bleeding speed.
      s.speed = Math.max(0, s.speed - 18 * dt);
      if (s.speed < 2) s.speed = 0;
    }
  } else {
    s.onGround = false;
  }
  // World edge: turn the aircraft back gently.
  const half = CFG.worldSize / 2 - 60;
  if (Math.abs(s.pos.x) > half || Math.abs(s.pos.z) > half) {
    s.heading += Math.PI * dt * 0.4;
  }
  return s;
}

export function isOnRunway(p) {
  const rw = CFG.runway;
  return Math.abs(p.x - rw.x) < rw.width / 2 + 4 && Math.abs(p.z - rw.z) < rw.length / 2;
}

export function applyToObject(s, obj) {
  obj.position.copy(s.pos);
  obj.rotation.set(0, 0, 0);
  obj.rotateY(s.heading);
  obj.rotateX(-s.pitch);
  obj.rotateZ(s.roll);
}
