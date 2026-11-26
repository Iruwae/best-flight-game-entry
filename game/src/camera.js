
// Golden Hour Ridge Run — chase camera with lag that never fights the
// pilot, plus a cockpit camera fixed to the airframe with mouse look.

import * as THREE from 'three';
import { forwardOf } from './flight.js';

export function createCameraRig(camera) {
  return {
    camera,
    mode: 'chase', // 'chase' | 'cockpit'
    chasePos: new THREE.Vector3(0, 160, 380),
    chaseLook: new THREE.Vector3(0, 150, 0),
    shake: 0,
  };
}

export function toggleCamera(rig) {
  rig.mode = rig.mode === 'chase' ? 'cockpit' : 'chase';
  return rig.mode;
}

export function updateCamera(rig, flight, input, dt) {
  const cam = rig.camera;
  if (rig.mode === 'cockpit') {
    // Sit above the nose (fuselage top ~0.85, canopy top ~1.3), just
    // behind the instrument panel, looking forward over the nose.
    const fwd = forwardOf(flight);
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
    cam.position.copy(flight.pos).addScaledVector(fwd, -0.2).addScaledVector(up, 1.9);
    const look = flight.pos.clone().addScaledVector(fwd, 60)
      .addScaledVector(right, input.lookX * 22)
      .addScaledVector(up, input.lookY * 12 - 10); // look slightly down over the panel
    cam.lookAt(look);
    cam.fov = 72;
    cam.updateProjectionMatrix();
    return;
  }
  // Chase: trail behind and above, eased toward the ideal spot.
  const fwd = forwardOf(flight);
  const ideal = flight.pos.clone()
    .addScaledVector(fwd, -26)
    .add(new THREE.Vector3(0, 7.5, 0));
  const k = 1 - Math.exp(-dt * 3.2);
  rig.chasePos.lerp(ideal, k);
  cam.position.copy(rig.chasePos);
  const lookTarget = flight.pos.clone().addScaledVector(fwd, 40);
  rig.chaseLook.lerp(lookTarget, 1 - Math.exp(-dt * 5));
  cam.lookAt(rig.chaseLook);
  cam.fov = 62;
  cam.updateProjectionMatrix();
}
