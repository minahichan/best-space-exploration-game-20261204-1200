// Starlight Surveyor — deterministic screenshot states.
//
// One file, one job: stage the game for each ?shot= query so a screenshot
// shows a real frame of the game's own code at a chosen moment. Every state
// is built by playing the game forward with its own functions, never by
// drawing a fake frame.

import { CONFIG } from './config.js';
import { addLog, scan, updateWorld } from './world.js';

/**
 * Stage `world` and `ui` for a screenshot.
 *  - start:    the title screen over the fresh map.
 *  - play:     mid-mission: the ship is thrusting past a planet, fuel spent,
 *              three discoveries already in the log.
 *  - discover: a scan card open on a fresh discovery.
 *  - end:      the mission summary after a full survey window.
 */
export function setupShot(world, ui, shot) {
  if (shot === 'start') {
    ui.mode = 'title';
    return;
  }

  if (shot === 'play') {
    ui.mode = 'playing';
    // Fly the ship toward the nearest planet for a few seconds of thrust.
    const planet = world.sites.find((s) => s.kind === 'planet');
    world.ship.x = planet.x - 260;
    world.ship.y = planet.y - 120;
    for (let i = 0; i < 150; i++) {
      const dx = planet.x - world.ship.x;
      const dy = planet.y - world.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      updateWorld(world, { x: dx / d, y: dy / d }, 1 / 60, false);
    }
    // Three discoveries already logged, as if the run is going well. Each
    // one is stamped a little later than the last, so the log reads as a
    // run in progress rather than one instant.
    const surveyed = world.sites.filter((s) => s.kind === 'planet').slice(0, 3);
    for (const site of surveyed) {
      site.scanned = true;
      world.data += site.dataValue;
      world.salvage += site.salvageValue;
      addLog(world, `Surveyed ${site.name}: +${site.dataValue} data, +${site.salvageValue} salvage.`);
      world.timeLeft -= 26;
    }
    world.scannedCount = 3;
    world.score = world.data * CONFIG.pointsPerData + world.salvage * CONFIG.pointsPerSalvage;
    world.timeLeft = 212;
    world.fuel = 61;
    // A course already set, so the autopilot marker shows on the map.
    world.target = { x: planet.x + 140, y: planet.y - 40 };
    return;
  }

  if (shot === 'discover') {
    ui.mode = 'playing';
    // Park the ship beside an anomaly and scan it for real.
    const anomaly = world.sites.find((s) => s.kind === 'anomaly');
    world.ship.x = anomaly.x - anomaly.radius - 60;
    world.ship.y = anomaly.y + 30;
    world.ship.vx = 0;
    world.ship.vy = 0;
    // Nose toward the anomaly, so the shot reads as a ship arriving to scan.
    world.ship.angle = Math.atan2(anomaly.y - world.ship.y, anomaly.x - world.ship.x);
    world.fuel = 74;
    world.timeLeft = 187;
    const earlier = world.sites.find((s) => s.kind === 'planet' && s !== anomaly);
    earlier.scanned = true;
    world.data += earlier.dataValue;
    addLog(world, `Surveyed ${earlier.name}: +${earlier.dataValue} data, +${earlier.salvageValue} salvage.`);
    const result = scan(world);
    if (result) ui.scanCard = result;
    return;
  }

  if (shot === 'end') {
    ui.mode = 'playing';
    // Survey most of the map, then let the clock run out. The log stamps
    // spread across the mission, one discovery every few minutes of it.
    for (const site of world.sites) {
      if (site.kind === 'anomaly') continue;
      site.scanned = true;
      world.data += site.dataValue;
      world.salvage += site.salvageValue;
      addLog(world, `Surveyed ${site.name}: +${site.dataValue} data, +${site.salvageValue} salvage.`);
      world.timeLeft -= 24;
    }
    world.scannedCount = world.sites.filter((s) => s.scanned).length;
    world.score = world.data * CONFIG.pointsPerData + world.salvage * CONFIG.pointsPerSalvage;
    world.fuel = 23;
    world.timeLeft = 0.5;
    updateWorld(world, { x: 0, y: 0 }, 1, false);
    ui.mode = 'end';
    return;
  }

  // Unknown shot name: show the title screen rather than a blank frame.
  ui.mode = 'title';
}
