// Starlight Surveyor — the game loop and screen state.
//
// One file, one job: own the frame loop, the title / playing / paused / end
// screens, and wire input, world and render together. It holds no physics
// and draws nothing itself.

import { CONFIG } from './config.js';
import { createInput, endFrame, keyPressed, resetInput, takeClick, thrustFromKeys } from './input.js';
import { render, cameraFor } from './render.js';
import { createWorld, nearestScannable, scan, updateWorld } from './world.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const seed = seedParam === null ? (Date.now() % 2147483647) : Number(seedParam) || 7;

const input = createInput(canvas);
const world = createWorld(seed);

// The mission pauses itself when the tab is hidden, so a player who tabs
// away does not come back to a dead clock.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && ui.mode === 'playing' && !ui.scanCard) {
    ui.mode = 'paused';
  }
});

// Modes: 'title' | 'playing' | 'paused' | 'end'. A scan card pauses the
// action while it is on screen; dismissing it resumes play.
const ui = {
  mode: 'title',
  scanCard: null,
  scanTarget: null,
  hoverSite: null,
};

const shot = params.get('shot');
if (shot) setupShot(world, ui, shot);

// Deterministic screenshots need a still frame: in shot mode the clock and
// the ship hold still, and the loop only redraws.
const still = shot !== null;

let last = performance.now();
let fpsFrames = 0;
let fpsTime = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  if (!still) {
    tick(dt);
  }
  render(ctx, world, ui);

  // Frames-per-second readout in the corner, for the play-test.
  fpsFrames++;
  fpsTime += dt;
  if (fpsTime >= 1) {
    document.title = `Starlight Surveyor — ${Math.round(fpsFrames / fpsTime)} fps`;
    fpsFrames = 0;
    fpsTime = 0;
  }
  requestAnimationFrame(frame);
}

function tick(dt) {
  // Global keys, whatever the screen.
  if (keyPressed(input, 'KeyP') && (ui.mode === 'playing' || ui.mode === 'paused')) {
    ui.mode = ui.mode === 'playing' ? 'paused' : 'playing';
  }
  if (keyPressed(input, 'KeyR') && ui.mode === 'end') {
    restart();
  }

  if (ui.mode === 'title') {
    if (keyPressed(input, 'Enter') || keyPressed(input, 'Space') || takeClick(input)) {
      ui.mode = 'playing';
    }
    endFrame(input);
    return;
  }

  if (ui.mode === 'paused') {
    endFrame(input);
    return;
  }

  if (ui.mode === 'end') {
    endFrame(input);
    return;
  }

  // Playing. A scan card swallows input until it is dismissed.
  if (ui.scanCard) {
    if (keyPressed(input, 'KeyE') || keyPressed(input, 'Enter') || takeClick(input)) {
      ui.scanCard = null;
    }
    endFrame(input);
    return;
  }

  const click = takeClick(input);
  if (click) {
    const cam = cameraFor(world);
    const wx = click.x + cam.x;
    const wy = click.y + cam.y;
    // Clicking a site in range scans it; clicking open space sets a course.
    const near = nearestScannable(world);
    const clickedSite = near
      && Math.hypot(near.x - wx, near.y - wy) < near.radius + 40
      ? near
      : null;
    if (clickedSite) {
      ui.scanCard = scan(world);
    } else {
      world.target = { x: wx, y: wy };
    }
  }

  if (keyPressed(input, 'KeyE')) {
    const result = scan(world);
    if (result) ui.scanCard = result;
  }

  // Keys first; if none are held, the autopilot steers toward the target.
  let thrust = thrustFromKeys(input);
  if (thrust.x === 0 && thrust.y === 0 && world.target) {
    const dx = world.target.x - world.ship.x;
    const dy = world.target.y - world.ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 4) thrust = { x: dx / dist, y: dy / dist };
  }
  const braking = input.keys.has('Space');
  updateWorld(world, thrust, dt, braking);

  // The scan ring follows the nearest scannable site.
  ui.scanTarget = nearestScannable(world);

  // Hover tag: the site under the mouse, in world coordinates.
  const cam = cameraFor(world);
  const mx = input.mouse.x + cam.x;
  const my = input.mouse.y + cam.y;
  ui.hoverSite = null;
  for (const site of world.sites) {
    if (Math.hypot(site.x - mx, site.y - my) < site.radius + 14) {
      ui.hoverSite = site;
      break;
    }
  }

  if (world.missionOver) ui.mode = 'end';
  endFrame(input);
}

function restart() {
  const fresh = createWorld(seed);
  Object.assign(world, fresh);
  resetInput(input);
  ui.mode = 'playing';
  ui.scanCard = null;
  ui.scanTarget = null;
  ui.hoverSite = null;
}

// Test hook: the play-test reads state through this, the game never writes it.
window.__surveyor = { world, ui, CONFIG };

requestAnimationFrame(frame);
