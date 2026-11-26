// Golden Hour Ridge Run — tuning constants, all in one place.
// Every distance is in metres, every speed in metres per second,
// every angle in radians unless the name says otherwise.

export const CFG = {
  seed: 20261126,
  worldSize: 2600,
  terrainSegments: 128,
  maxHeight: 210,
  lakeCenter: { x: 620, z: 540 },
  lakeRadius: 190,
  riverAmp: 150,
  riverFreq: 0.0016,
  runway: {
    x: 0, z: -40, length: 420, width: 26,
    heading: 0, // runway runs along +z / -z
    maxLandingSpeed: 42,
  },
  plane: {
    cruiseSpeed: 55,
    maxSpeed: 95,
    minFlySpeed: 24,
    stallSpeed: 20,
    climbRate: 9,
    rollRate: 1.9,
    pitchRate: 1.1,
    yawRate: 0.55,
    accel: 14,
    drag: 0.16,
    fuelBurn: 0.0016,
    fuelCapacity: 100,
    startPos: { x: 0, y: 150, z: 320 },
    startHeading: 0,
  },
  rings: [
    { x: -260, y: 170, z: -260, r: 16 },
    { x: -520, y: 190, z: -80, r: 16 },
    { x: -420, y: 150, z: 260, r: 16 },
    { x: -80, y: 180, z: 480, r: 16 },
    { x: 300, y: 160, z: 420, r: 16 },
    { x: 560, y: 140, z: 180, r: 16 },
    { x: 480, y: 190, z: -180, r: 16 },
    { x: 180, y: 170, z: -420, r: 16 },
  ],
  dropZone: { x: 620, z: 540, radius: 45 },
  sun: { elevation: 0.32, azimuth: 2.4, color: 0xffb066, intensity: 2.6 },
  fogColor: 0xf2b98a,
  fogNear: 700,
  fogFar: 3200,
  timeLimit: 180,
};

// A tiny deterministic random source so the terrain is the same every load.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
