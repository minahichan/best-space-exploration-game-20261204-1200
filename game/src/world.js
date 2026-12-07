// Starlight Surveyor — the star map and everything in it.
//
// One file, one job: build a seeded star map (planets, stations, anomalies),
// move the ship through it, and resolve scans, refuelling and the mission
// clock. It knows nothing about drawing or the keyboard.

import { CONFIG, SITE_COLORS } from './config.js';
import { makeRng, pick, range, rangeInt, shuffled } from './random.js';

const PLANET_NAMES = [
  'Vireo', 'Kessho', 'Tarn', 'Aludra', 'Mirell', 'Sable', 'Ondine', 'Bruma',
  'Caelum', 'Pyrrha', 'Nerys', 'Solenne', 'Varkas', 'Ilyra', 'Dunmor', 'Zeph',
];
const PLANET_KINDS = ['rocky', 'ocean', 'desert', 'ice', 'gas', 'jungle', 'volcanic', 'barren'];
const STATION_NAMES = ['Waystation Kestrel', 'Depot Halcyon'];
const ANOMALY_NAMES = ['The Whisper Signal', 'Derelict Ark', 'Crystal Bloom'];
const PLANET_NOTES = {
  rocky: 'Cracked highlands and old riverbeds. Worth a full survey.',
  ocean: 'Endless blue. Something large moves under the ice shelf.',
  desert: 'Dune seas hide buried structures. Bring a shovel.',
  ice: 'Glaciers over a warm core. Geysers vent on the night side.',
  gas: 'Storm bands wider than continents. The clouds hide metals.',
  jungle: 'A green so loud it shows up on the long-range scope.',
  volcanic: 'Lava flows fresh as yesterday. The ground is still warm.',
  barren: 'Dust, craters and silence. Even silence is data.',
};
const ANOMALY_NOTES = {
  'The Whisper Signal': 'A repeating signal in no known language. It counts down, then starts over.',
  'Derelict Ark': 'A generation ship, dark for two centuries. Its logs are intact.',
  'Crystal Bloom': 'Crystals growing in vacuum, singing at 40 kHz. Beautiful. Valuable.',
};

/** A fresh mission state for the given seed. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const sites = [];
  const placed = [];

  const farEnough = (x, y, minGap) =>
    placed.every((p) => Math.hypot(p.x - x, p.y - y) >= minGap);

  const place = (minGap) => {
    for (let tries = 0; tries < 200; tries++) {
      const x = range(rng, 220, CONFIG.worldWidth - 220);
      const y = range(rng, 220, CONFIG.worldHeight - 220);
      if (farEnough(x, y, minGap)) {
        placed.push({ x, y });
        return { x, y };
      }
    }
    const fallback = { x: range(rng, 220, CONFIG.worldWidth - 220), y: range(rng, 220, CONFIG.worldHeight - 220) };
    placed.push(fallback);
    return fallback;
  };

  // Planets: the survey targets. Each carries data and salvage.
  const kinds = shuffled(rng, PLANET_KINDS);
  const names = shuffled(rng, PLANET_NAMES);
  for (let i = 0; i < CONFIG.planetCount; i++) {
    const { x, y } = place(340);
    const kind = kinds[i % kinds.length];
    const dataValue = rangeInt(rng, 20, 55);
    sites.push({
      id: `planet-${i}`,
      kind: 'planet',
      subkind: kind,
      name: names[i],
      x, y,
      radius: rangeInt(rng, 30, 58),
      colors: SITE_COLORS[kind],
      dataValue,
      salvageValue: rangeInt(rng, 5, 22),
      note: PLANET_NOTES[kind],
      scanned: false,
    });
  }

  // Stations: safe harbour. Docking refuels the ship.
  STATION_NAMES.slice(0, CONFIG.stationCount).forEach((name, i) => {
    const { x, y } = place(420);
    sites.push({
      id: `station-${i}`,
      kind: 'station',
      subkind: 'station',
      name,
      x, y,
      radius: 24,
      colors: SITE_COLORS.station,
      dataValue: 10,
      salvageValue: 0,
      note: 'Fuel depot and relay mast. Dock close to refuel.',
      scanned: false,
    });
  });

  // Anomalies: rare, rich, and a little costly to scan.
  ANOMALY_NAMES.slice(0, CONFIG.anomalyCount).forEach((name, i) => {
    const { x, y } = place(420);
    sites.push({
      id: `anomaly-${i}`,
      kind: 'anomaly',
      subkind: 'anomaly',
      name,
      x, y,
      radius: 26,
      colors: SITE_COLORS.anomaly,
      dataValue: rangeInt(rng, 80, 120),
      salvageValue: rangeInt(rng, 15, 30),
      note: ANOMALY_NOTES[name],
      scanned: false,
    });
  });

  // Background starfield, three parallax layers baked at build time.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [150, 100, 60][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * CONFIG.worldWidth,
        y: rng() * CONFIG.worldHeight,
        layer,
        size: range(rng, 0.6, 1.4 + layer * 0.5),
        twinkle: range(rng, 0, Math.PI * 2),
      });
    }
  }

  // Soft nebula clouds, baked once so the map reads as places, not noise.
  const nebulae = [];
  for (let i = 0; i < 7; i++) {
    nebulae.push({
      x: range(rng, 150, CONFIG.worldWidth - 150),
      y: range(rng, 150, CONFIG.worldHeight - 150),
      radius: range(rng, 180, 380),
      hue: pick(rng, [250, 280, 200, 320, 180]),
      alpha: range(rng, 0.05, 0.11),
    });
  }

  return {
    seed,
    sites,
    stars,
    nebulae,
    ship: {
      x: CONFIG.worldWidth / 2,
      y: CONFIG.worldHeight / 2,
      vx: 0, vy: 0,
      angle: -Math.PI / 2,
      thrusting: false,
    },
    fuel: CONFIG.startFuel,
    data: 0,
    salvage: 0,
    score: 0,
    timeLeft: CONFIG.missionSeconds,
    scannedCount: 0,
    log: [],
    particles: [],
    target: null,
    docked: null,
    missionOver: false,
    missionReason: '',
    elapsed: 0,
  };
}

/** Append a line to the discovery log (newest first). */
export function addLog(world, text) {
  world.log.unshift({ t: Math.max(0, Math.round(world.timeLeft)), text });
  if (world.log.length > CONFIG.logMaxEntries) world.log.length = CONFIG.logMaxEntries;
}

export function sitesScanned(world) {
  return world.sites.filter((s) => s.scanned).length;
}

export function sitesTotal(world) {
  return world.sites.length;
}

/** The nearest unscanned site inside scan range of the ship, if any. */
export function nearestScannable(world) {
  let best = null;
  let bestDist = Infinity;
  for (const site of world.sites) {
    if (site.scanned) continue;
    const d = Math.hypot(site.x - world.ship.x, site.y - world.ship.y) - site.radius;
    if (d < CONFIG.scanRange && d < bestDist) {
      best = site;
      bestDist = d;
    }
  }
  return best;
}

/** The nearest site of any kind (used for the "already surveyed" message). */
export function nearestSite(world) {
  let best = null;
  let bestDist = Infinity;
  for (const site of world.sites) {
    const d = Math.hypot(site.x - world.ship.x, site.y - world.ship.y) - site.radius;
    if (d < bestDist) {
      best = site;
      bestDist = d;
    }
  }
  return bestDist < CONFIG.scanRange ? best : null;
}

/**
 * Scan whatever is in range. Returns the discovery to show on the scan card,
 * or null when nothing is close enough to scan.
 */
export function scan(world) {
  const site = nearestScannable(world);
  if (!site) {
    const done = nearestSite(world);
    if (done) addLog(world, `${done.name} already surveyed — nothing new here.`);
    return null;
  }
  if (site.kind === 'anomaly' && world.fuel < CONFIG.anomalyScanFuelCost) {
    addLog(world, `${site.name} needs a deep scan — not enough fuel.`);
    return { site, blocked: true, reason: 'Deep scan needs 8 fuel.' };
  }
  if (site.kind === 'anomaly') world.fuel -= CONFIG.anomalyScanFuelCost;
  site.scanned = true;
  world.data += site.dataValue;
  world.salvage += site.salvageValue;
  world.scannedCount = sitesScanned(world);
  world.score = world.data * CONFIG.pointsPerData
    + world.salvage * CONFIG.pointsPerSalvage;
  addLog(world, `Surveyed ${site.name}: +${site.dataValue} data, +${site.salvageValue} salvage.`);
  return { site, blocked: false };
}

/** One physics step. `thrust` is {x, y} in [-1, 1] from keys or autopilot. */
export function updateWorld(world, thrust, dt, braking) {
  const ship = world.ship;
  world.elapsed += dt;

  const mag = Math.hypot(thrust.x, thrust.y);
  if (mag > 0.01 && world.fuel > 0) {
    const nx = thrust.x / Math.max(1, mag);
    const ny = thrust.y / Math.max(1, mag);
    ship.vx += nx * CONFIG.thrustAccel * dt;
    ship.vy += ny * CONFIG.thrustAccel * dt;
    ship.angle = Math.atan2(ny, nx);
    ship.thrusting = true;
    world.fuel = Math.max(0, world.fuel - CONFIG.thrustFuelPerSecond * dt);
    spawnExhaust(world, ship, nx, ny);
  } else {
    ship.thrusting = false;
  }

  if (braking) {
    const f = Math.max(0, 1 - CONFIG.brakeStrength * dt);
    ship.vx *= f;
    ship.vy *= f;
  }

  // Drag and the speed cap keep the drift readable, never endless.
  const drag = Math.max(0, 1 - CONFIG.dragPerSecond * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const margin = 60;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > CONFIG.worldWidth - margin) { ship.x = CONFIG.worldWidth - margin; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > CONFIG.worldHeight - margin) { ship.y = CONFIG.worldHeight - margin; ship.vy = -Math.abs(ship.vy) * 0.4; }

  // Autopilot: steer toward the clicked point, then stand down on arrival.
  if (world.target) {
    const dx = world.target.x - ship.x;
    const dy = world.target.y - ship.y;
    if (Math.hypot(dx, dy) < CONFIG.autopilotArriveDistance) {
      world.target = null;
    }
  }

  // Docking at a station refuels the ship while it sits close and slow.
  world.docked = null;
  for (const site of world.sites) {
    if (site.kind !== 'station') continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < CONFIG.stationDockRange + site.radius && speed < 90) {
      world.docked = site;
      if (world.fuel < CONFIG.startFuel) {
        world.fuel = Math.min(CONFIG.startFuel, world.fuel + CONFIG.stationRefuelPerSecond * dt);
      }
      break;
    }
  }

  // Mission clock.
  if (!world.missionOver) {
    world.timeLeft -= dt;
    if (world.timeLeft <= 0) {
      world.timeLeft = 0;
      endMission(world, 'Survey window closed.');
    } else if (world.scannedCount >= world.sites.length) {
      endMission(world, 'Every site in the sector surveyed.');
    }
  }

  // Exhaust particles age out.
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
}

function spawnExhaust(world, ship, nx, ny) {
  if (world.particles.length > CONFIG.exhaustMaxParticles) return;
  const back = ship.angle + Math.PI;
  // Deterministic jitter from the mission clock, so a staged screenshot
  // renders the same exhaust every time instead of rolling dice.
  const jitter = Math.sin(world.elapsed * 47.3) * 20;
  world.particles.push({
    x: ship.x + Math.cos(back) * 14,
    y: ship.y + Math.sin(back) * 14,
    vx: Math.cos(back) * 90 + jitter,
    vy: Math.sin(back) * 90 + Math.cos(world.elapsed * 31.7) * 20,
    life: 0.5,
    maxLife: 0.5,
  });
}

/** Close the mission and bank the fuel bonus into the score. */
export function endMission(world, reason) {
  if (world.missionOver) return;
  world.missionOver = true;
  world.missionReason = reason;
  world.score += Math.round(world.fuel) * CONFIG.fuelBonusPerUnit;
  addLog(world, `Mission complete — ${reason} Final score ${world.score}.`);
}
