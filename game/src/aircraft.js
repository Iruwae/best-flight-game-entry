
// Golden Hour Ridge Run — the aircraft, built from primitives:
// fuselage, wings, tail, cockpit glass, spinning propeller with a blur
// disc, landing gear and red/green navigation lights.

import * as THREE from 'three';

export function buildAircraft() {
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0xd84a2a, roughness: 0.45, metalness: 0.25 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf3e6c8, roughness: 0.5, metalness: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.7, metalness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd4e8, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.35 });

  // Fuselage: a tapered cylinder pointing forward (-z is forward here).
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.45, 6.4, 12), paint);
  body.rotation.x = Math.PI / 2;
  body.castShadow = true;
  group.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), cream);
  nose.position.z = -3.2; nose.scale.set(1, 1, 0.7);
  group.add(nose);

  // Cockpit glass canopy.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 10), glass);
  canopy.position.set(0, 0.75, -1.1);
  canopy.scale.set(1, 0.75, 1.9);
  group.add(canopy);

  // Main wings + tailplane + fin.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.22, 1.9), cream);
  wing.position.set(0, -0.1, -0.4);
  wing.castShadow = true;
  group.add(wing);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 1.1), cream);
  tail.position.set(0, 0.25, 2.9);
  group.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.7, 1.4), paint);
  fin.position.set(0, 0.9, 2.9);
  group.add(fin);

  // Propeller: hub + two blades + a translucent blur disc.
  const prop = new THREE.Group();
  prop.position.z = -3.95;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 10), dark);
  hub.rotation.x = Math.PI / 2;
  prop.add(hub);
  const bladeGeo = new THREE.BoxGeometry(0.34, 2.9, 0.1);
  const blade1 = new THREE.Mesh(bladeGeo, dark);
  const blade2 = new THREE.Mesh(bladeGeo, dark);
  blade2.rotation.z = Math.PI / 2;
  prop.add(blade1); prop.add(blade2);
  const blur = new THREE.Mesh(
    new THREE.CircleGeometry(1.55, 24),
    new THREE.MeshBasicMaterial({ color: 0xcccccc, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
  );
  prop.add(blur);
  group.add(prop);

  // Landing gear: two wheels + a tail wheel.
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12);
  for (const sx of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6), dark);
    strut.position.set(sx * 0.95, -0.9, -0.9);
    strut.rotation.z = sx * 0.35;
    group.add(strut);
    const wheel = new THREE.Mesh(wheelGeo, dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx * 1.15, -1.4, -0.9);
    group.add(wheel);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 10), dark);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, -0.75, 2.9);
  group.add(tailWheel);

  // Navigation lights: red port, green starboard, white tail.
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
  navL.position.set(-5.75, -0.1, -0.4);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0x22ff44 }));
  navR.position.set(5.75, -0.1, -0.4);
  const navT = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  navT.position.set(0, 0.3, 3.35);
  group.add(navL, navR, navT);

  return { group, prop, blades: [blade1, blade2], aileronL: null, aileronR: null };
}

// Propeller spin follows throttle; the flight model owns the airframe pose.
export function poseAircraft(aircraft, rollInput, pitchInput, throttle) {
  aircraft.prop.rotation.z += (4 + throttle * 46) * 0.016;
}
