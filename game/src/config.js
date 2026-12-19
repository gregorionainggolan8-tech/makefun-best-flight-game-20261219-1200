// Every tuning number in one place: world size, flight model, mission layout, palette.
// Units are metres and seconds inside the simulation; the HUD converts to feet/knots.

export const VIEW = { width: 1280, height: 720, fov: 1.15 };
export const STEP = 1 / 60;

export const WORLD = {
  size: 9000,            // square world, metres, centred on the origin
  cell: 150,             // terrain grid spacing
  seaLevel: 0,
  seed: 20261219,
};

export const RUNWAY = {
  x: -2600, z: 2400, heading: 0.6, length: 900, width: 46, elevation: 26,
};

export const PLANE = {
  startAltitude: 420,
  cruiseSpeed: 62,       // m/s, about 120 kt
  minSpeed: 24,          // below this the wing stalls
  maxSpeed: 118,
  throttleRate: 0.55,    // throttle lever travel per second
  pitchRate: 0.85,       // rad/s of commanded pitch change
  maxPitch: 0.62,
  rollRate: 2.4,
  maxRoll: 1.15,
  turnFromRoll: 0.55,    // heading rate per radian of bank, scaled by speed
  fuelSeconds: 300,      // at full throttle; part throttle sips
  hull: 100,
};

export const RINGS = [
  { x: -1500, y: 430, z: 900, r: 55 },
  { x: -500, y: 520, z: 100, r: 50 },
  { x: 700, y: 560, z: -700, r: 48 },
  { x: 1700, y: 700, z: -1500, r: 46 },
  { x: 2400, y: 640, z: -2400, r: 44 },
];

export const DROP_TARGET = { x: 900, z: 1500, r: 105 };
export const LAKE_GATE = { x: -700, y: 70, z: 2600, r: 60 };

export const SCORE = {
  ring: 1000, ringCentre: 500, drop: 2000, dropBullseye: 1500,
  gate: 1500, landing: 2500, smoothLanding: 1000, fuelLeft: 8, hullLeft: 12,
};

export const PALETTE = {
  skyTop: '#2b4a7a', skyMid: '#7fa8c9', horizon: '#f6c177', sun: '#ffe9b8',
  seaDeep: '#1d5f7a', seaShallow: '#3d93ad', sand: '#e8d29a',
  grassLow: '#5d9c59', grassHigh: '#3f7d4a', forest: '#2e6238',
  rock: '#8a7f74', snow: '#f4f6f8', runway: '#3a3f47', marking: '#f2f2ea',
  ringNext: '#ffd94d', ringDone: '#7ee2a0', ringWaiting: '#9fd8ef',
  panel: '#141a24', panelEdge: '#2c3646', ink: '#eef3f8', muted: '#9fb2c4',
  amber: '#ffb454', red: '#ff6b5e', green: '#7ee2a0', cyan: '#8fe3ff',
  planeBody: '#e8e2d4', planeTrim: '#c8452c', planeWing: '#d8cfba',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'skyline-courier.best';
