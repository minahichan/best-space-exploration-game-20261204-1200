// Starlight Surveyor — tuning constants.
//
// One file, one job: every number the game balances on lives here, so a
// balance change never means hunting through the drawing or physics code.

export const CONFIG = {
  // Canvas the player sees (desktop browser, fixed layout).
  canvasWidth: 1280,
  canvasHeight: 720,

  // The star map the ship flies across; the camera follows the ship.
  worldWidth: 2600,
  worldHeight: 1800,

  // Mission clock: the survey window. When it hits zero the mission ends.
  missionSeconds: 300,

  // Ship.
  startFuel: 100,
  thrustAccel: 300,
  maxSpeed: 340,
  dragPerSecond: 0.45,
  brakeStrength: 3.0,
  thrustFuelPerSecond: 5,
  autopilotArriveDistance: 26,

  // Scanning and sites.
  scanRange: 170,
  anomalyScanFuelCost: 8,
  stationRefuelPerSecond: 14,
  stationDockRange: 110,

  // Scoring.
  pointsPerData: 10,
  pointsPerSalvage: 5,
  fuelBonusPerUnit: 2,

  // How many of each site the map holds.
  planetCount: 8,
  stationCount: 2,
  anomalyCount: 3,

  // Log panel keeps this many entries on screen.
  logVisible: 9,

  // Caps that keep the mission state bounded.
  logMaxEntries: 40,
  exhaustMaxParticles: 90,
};

// Colours for each kind of site, kept in one place so the map reads as one
// fiction: warm worlds, cold worlds, built stations, strange anomalies.
export const SITE_COLORS = {
  rocky: ['#b0713c', '#7d4a24'],
  ocean: ['#3f8fd2', '#1d4e89'],
  desert: ['#d9a45b', '#a8742c'],
  ice: ['#bfe3f2', '#6fa8c4'],
  gas: ['#d98a4b', '#8a4f2e'],
  jungle: ['#4fae5f', '#256b35'],
  volcanic: ['#c94f38', '#6e1f14'],
  barren: ['#9a9a92', '#5d5d57'],
  station: ['#e8c766', '#8a6d1f'],
  anomaly: ['#b678e8', '#5b2a8a'],
};

export const SITE_LABELS = {
  rocky: 'Rocky World',
  ocean: 'Ocean World',
  desert: 'Desert World',
  ice: 'Ice World',
  gas: 'Gas Giant',
  jungle: 'Jungle World',
  volcanic: 'Volcanic World',
  barren: 'Barren World',
  station: 'Station',
  anomaly: 'Anomaly',
};
