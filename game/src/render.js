// Starlight Surveyor — everything the player sees.
//
// One file, one job: draw the star map, the ship, the HUD, the discovery log
// and the title / scan / end screens on the canvas. It reads the world and
// never changes it.

import { CONFIG, SITE_LABELS } from './config.js';

const FONT = "'Trebuchet MS', 'Segoe UI', sans-serif";
const MONO = "'Consolas', 'Menlo', monospace";

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Camera: keep the ship centred, clamped to the map's edges. */
export function cameraFor(world) {
  const w = CONFIG.canvasWidth;
  const h = CONFIG.canvasHeight;
  return {
    x: clamp(world.ship.x - w / 2, 0, CONFIG.worldWidth - w),
    y: clamp(world.ship.y - h / 2, 0, CONFIG.worldHeight - h),
  };
}

/** Draw one frame. `ui` carries screen state: mode, scan card, hover site. */
export function render(ctx, world, ui) {
  const cam = cameraFor(world);
  drawSpace(ctx, world, cam);
  drawSites(ctx, world, cam, ui);
  drawShip(ctx, world, cam);
  drawMinimap(ctx, world);
  drawHud(ctx, world);
  drawLog(ctx, world);
  if (ui.mode === 'title') drawTitle(ctx, world);
  if (ui.mode === 'end') drawEnd(ctx, world);
  if (ui.mode === 'paused') drawPaused(ctx);
  if (ui.scanCard) drawScanCard(ctx, world, ui.scanCard);
  if (ui.mode === 'playing' && ui.hoverSite) drawHoverTag(ctx, world, cam, ui.hoverSite);
}

function drawSpace(ctx, world, cam) {
  const w = CONFIG.canvasWidth;
  const h = CONFIG.canvasHeight;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(0.6, '#0a1026');
  bg.addColorStop(1, '#0d0a24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Nebula clouds, parallaxed a little so the map has depth.
  for (const n of world.nebulae) {
    const sx = n.x - cam.x * 0.85;
    const sy = n.y - cam.y * 0.85;
    if (sx < -n.radius || sx > w + n.radius || sy < -n.radius || sy > h + n.radius) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.radius);
    g.addColorStop(0, `hsla(${n.hue}, 70%, 55%, ${n.alpha})`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.radius, sy - n.radius, n.radius * 2, n.radius * 2);
  }

  // Stars, three layers drifting at different rates.
  const now = world.elapsed;
  for (const s of world.stars) {
    const par = [0.25, 0.5, 0.8][s.layer];
    const sx = s.x - cam.x * par;
    const sy = s.y - cam.y * par;
    const wrappedX = ((sx % CONFIG.worldWidth) + CONFIG.worldWidth) % CONFIG.worldWidth;
    const wrappedY = ((sy % CONFIG.worldHeight) + CONFIG.worldHeight) % CONFIG.worldHeight;
    if (wrappedX > w || wrappedY > h) continue;
    const tw = 0.55 + 0.45 * Math.sin(now * 1.5 + s.twinkle);
    ctx.globalAlpha = tw * (0.5 + s.layer * 0.25);
    ctx.fillStyle = s.layer === 2 ? '#cfe4ff' : '#ffffff';
    ctx.fillRect(wrappedX, wrappedY, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawSites(ctx, world, cam, ui) {
  const w = CONFIG.canvasWidth;
  const h = CONFIG.canvasHeight;
  for (const site of world.sites) {
    const sx = site.x - cam.x;
    const sy = site.y - cam.y;
    if (sx < -120 || sx > w + 120 || sy < -120 || sy > h + 120) continue;

    // Scan-range ring around the nearest scannable site, so the player can
    // see when a scan will land.
    if (ui.scanTarget === site) {
      ctx.strokeStyle = 'rgba(120, 220, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(sx, sy, site.radius + 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (site.kind === 'planet') drawPlanet(ctx, site, sx, sy);
    else if (site.kind === 'station') drawStation(ctx, site, sx, sy, world.elapsed);
    else drawAnomaly(ctx, site, sx, sy, world.elapsed);

    // Name tag under every site, skipped while it would sit under the HUD.
    if (sy - site.radius >= 64) {
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = site.scanned ? '#8fd6a0' : '#dfe9ff';
      ctx.fillText(site.name, sx, sy + site.radius + 18);
      ctx.font = `11px ${FONT}`;
      ctx.fillStyle = site.scanned ? '#6fae7e' : '#93a5c8';
      const label = site.scanned ? '✓ Surveyed' : SITE_LABELS[site.subkind];
      ctx.fillText(label, sx, sy + site.radius + 34);
    }
  }
}

function drawPlanet(ctx, site, sx, sy) {
  const [light, dark] = site.colors;
  const g = ctx.createRadialGradient(sx - site.radius * 0.35, sy - site.radius * 0.4, site.radius * 0.1, sx, sy, site.radius);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, site.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface shading: a couple of darker patches and a lit crescent.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.arc(sx + site.radius * 0.3, sy + site.radius * 0.25, site.radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, site.radius, Math.PI * 0.9, Math.PI * 1.7);
  ctx.stroke();
  if (site.subkind === 'gas') {
    ctx.strokeStyle = 'rgba(255, 235, 200, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(sx, sy, site.radius * 1.45, site.radius * 0.32, -0.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (site.subkind === 'ice') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, site.radius * 0.7, Math.PI * 0.15, Math.PI * 0.6);
    ctx.stroke();
  }
}

function drawStation(ctx, site, sx, sy, t) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.sin(t * 0.4) * 0.05);
  ctx.strokeStyle = '#e8c766';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2a2f45';
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c766';
  ctx.fillRect(-2, -2, 4, 4);
  // Solar wings.
  ctx.fillStyle = '#3f6db3';
  ctx.fillRect(-34, -6, 22, 12);
  ctx.fillRect(12, -6, 22, 12);
  ctx.strokeStyle = 'rgba(232, 199, 102, 0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-34, -6, 22, 12);
  ctx.strokeRect(12, -6, 22, 12);
  // Docking beacon.
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.fillStyle = `rgba(120, 255, 170, ${0.4 + 0.6 * pulse})`;
  ctx.beginPath();
  ctx.arc(0, -20, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAnomaly(ctx, site, sx, sy, t) {
  const pulse = 1 + 0.12 * Math.sin(t * 2.4);
  const [light, dark] = site.colors;
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, site.radius * 1.9 * pulse);
  g.addColorStop(0, light);
  g.addColorStop(0.5, dark);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, site.radius * 1.9 * pulse, 0, Math.PI * 2);
  ctx.fill();
  // Swirl arms.
  ctx.strokeStyle = 'rgba(230, 200, 255, 0.8)';
  ctx.lineWidth = 2;
  for (let arm = 0; arm < 3; arm++) {
    const a0 = t * 0.8 + (arm * Math.PI * 2) / 3;
    ctx.beginPath();
    for (let r = 4; r <= site.radius; r += 4) {
      const a = a0 + r * 0.09;
      const px = sx + Math.cos(a) * r;
      const py = sy + Math.sin(a) * r;
      if (r === 4) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawShip(ctx, world, cam) {
  const ship = world.ship;
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;

  // Exhaust particles behind the ship.
  for (const p of world.particles) {
    const px = p.x - cam.x;
    const py = p.y - cam.y;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.8;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Autopilot target marker.
  if (world.target) {
    const tx = world.target.x - cam.x;
    const ty = world.target.y - cam.y;
    ctx.strokeStyle = 'rgba(120, 220, 255, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(tx, ty, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tx - 16, ty);
    ctx.lineTo(tx - 6, ty);
    ctx.moveTo(tx + 6, ty);
    ctx.lineTo(tx + 16, ty);
    ctx.moveTo(tx, ty - 16);
    ctx.lineTo(tx, ty - 6);
    ctx.moveTo(tx, ty + 6);
    ctx.lineTo(tx, ty + 16);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Thruster flame while thrusting.
  if (ship.thrusting) {
    const flick = 10 + Math.random() * 8;
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + flick + 8);
    flame.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + flick + 8);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a survey skiff with a sensor dish on its nose.
  ctx.fillStyle = '#dfe8ff';
  ctx.strokeStyle = '#5a6b8c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(10, 10);
  ctx.lineTo(4, 6);
  ctx.lineTo(-4, 6);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(0, -6, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Docked notice.
  if (world.docked) {
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8dffb0';
    ctx.fillText(`⛽ Docked at ${world.docked.name} — refuelling…`, sx, sy - 26);
  }
}

function drawHud(ctx, world) {
  const w = CONFIG.canvasWidth;
  // Top bar.
  ctx.fillStyle = 'rgba(5, 10, 24, 0.72)';
  ctx.fillRect(0, 0, w, 52);
  ctx.fillStyle = 'rgba(120, 180, 255, 0.25)';
  ctx.fillRect(0, 52, w, 1);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 17px ${FONT}`;
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText('✦ STARLIGHT SURVEYOR', 16, 33);

  // Fuel gauge.
  const fx = 300;
  const fy = 18;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = '#9db4d8';
  ctx.fillText('FUEL', fx, fy + 11);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(fx + 44, fy, 150, 14);
  const fuelFrac = world.fuel / CONFIG.startFuel;
  ctx.fillStyle = fuelFrac > 0.35 ? '#ffb347' : '#ff5a4e';
  ctx.fillRect(fx + 44, fy, 150 * fuelFrac, 14);
  ctx.fillStyle = '#0a1026';
  ctx.font = `700 11px ${MONO}`;
  ctx.fillText(`${Math.round(world.fuel)}`, fx + 44 + 66, fy + 11);

  // Resource figures.
  const figures = [
    [`DATA`, `${world.data}`, '#7fd4ff'],
    [`SALVAGE`, `${world.salvage}`, '#e8c766'],
    [`SURVEYED`, `${world.scannedCount}/${world.sites.length}`, '#8fd6a0'],
    [`SCORE`, `${world.score}`, '#ffffff'],
  ];
  let x = 560;
  for (const [label, value, color] of figures) {
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = '#9db4d8';
    ctx.fillText(label, x, 20);
    ctx.font = `700 18px ${MONO}`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, 42);
    x += 110;
  }

  // Mission clock.
  const lowTime = world.timeLeft < 60;
  ctx.font = `600 11px ${FONT}`;
  ctx.fillStyle = '#9db4d8';
  ctx.fillText('TIME LEFT', 1010, 20);
  ctx.font = `700 22px ${MONO}`;
  ctx.fillStyle = lowTime ? '#ff6a5e' : '#eaf2ff';
  ctx.fillText(formatTime(world.timeLeft), 1010, 44);

  // Controls hint, bottom left.
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = 'rgba(220, 232, 255, 0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / arrows — thrust    •    Click — set course    •    E — scan    •    Space — brake    •    P — pause', 16, CONFIG.canvasHeight - 12);

  // Course readout: how far the autopilot still has to fly.
  if (world.target) {
    const dist = Math.round(Math.hypot(world.target.x - world.ship.x, world.target.y - world.ship.y));
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7fd4ff';
    ctx.fillText(`COURSE SET — ${dist} km to waypoint`, w - 16, CONFIG.canvasHeight - 12);
  }

  // Low-fuel warning.
  if (world.fuel < 20 && !world.missionOver) {
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6a5e';
    ctx.fillText('⚠ LOW FUEL — reach a station to refuel', w / 2, 78);
  }
}

function drawLog(ctx, world) {
  const w = CONFIG.canvasWidth;
  const panelW = 300;
  const x = w - panelW - 12;
  const y = 64;
  const rowH = 34;
  const rows = CONFIG.logVisible;
  const h = 30 + rows * rowH;

  ctx.fillStyle = 'rgba(5, 10, 24, 0.72)';
  ctx.fillRect(x, y, panelW, h);
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, panelW, h);

  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = '#eaf2ff';
  ctx.textAlign = 'left';
  ctx.fillText('📡 DISCOVERY LOG', x + 12, y + 20);

  ctx.font = `12px ${FONT}`;
  const shown = world.log.slice(0, rows);
  shown.forEach((entry, i) => {
    const ly = y + 42 + i * rowH;
    ctx.fillStyle = i === 0 ? '#cfe4ff' : '#93a5c8';
    ctx.fillText(`T-${formatTime(entry.t)}`, x + 12, ly);
    wrapText(ctx, entry.text, x + 66, ly, panelW - 78, 15);
  });
  if (world.log.length === 0) {
    ctx.fillStyle = '#7d8fb3';
    ctx.font = `12px ${FONT}`;
    ctx.fillText('No discoveries yet.', x + 12, y + 46);
    ctx.fillText('Fly to a site and press E to scan.', x + 12, y + 66);
  }
}

/** Wrap one log line into at most two rows inside the panel. */
function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  const lines = [''];
  for (const word of words) {
    const test = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && lines[lines.length - 1]) {
      lines.push(word);
    } else {
      lines[lines.length - 1] = test;
    }
    if (lines.length >= 2) break;
  }
  lines.slice(0, 2).forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
}

function drawMinimap(ctx, world) {
  const mw = 150;
  const mh = Math.round((mw * CONFIG.worldHeight) / CONFIG.worldWidth);
  const x = 16;
  const y = 64;
  ctx.fillStyle = 'rgba(5, 10, 24, 0.72)';
  ctx.fillRect(x, y, mw, mh + 18);
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.3)';
  ctx.strokeRect(x + 0.5, y + 0.5, mw, mh + 18);
  ctx.font = `700 10px ${FONT}`;
  ctx.fillStyle = '#9db4d8';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x + 6, y + 12);

  const sx = (wx) => x + (wx / CONFIG.worldWidth) * mw;
  const sy = (wy) => y + 16 + (wy / CONFIG.worldHeight) * mh;
  for (const site of world.sites) {
    ctx.fillStyle = site.scanned ? '#8fd6a0' : site.kind === 'anomaly' ? '#b678e8' : site.kind === 'station' ? '#e8c766' : '#7fa8e8';
    ctx.beginPath();
    ctx.arc(sx(site.x), sy(site.y), site.kind === 'planet' ? 3.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ship marker, with a white ring so it is easy to spot.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(world.ship.x), sy(world.ship.y), 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(sx(world.ship.x), sy(world.ship.y), 5.5, 0, Math.PI * 2);
  ctx.stroke();
  // Viewport rectangle.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.strokeRect(sx(cameraFor(world).x), sy(cameraFor(world).y), (CONFIG.canvasWidth / CONFIG.worldWidth) * mw, (CONFIG.canvasHeight / CONFIG.worldHeight) * mh);
}

function drawTitle(ctx, world) {
  const w = CONFIG.canvasWidth;
  const h = CONFIG.canvasHeight;
  ctx.fillStyle = 'rgba(3, 6, 16, 0.62)';
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf2ff';
  ctx.font = `700 54px ${FONT}`;
  ctx.fillText('✦ STARLIGHT SURVEYOR', w / 2, 190);
  ctx.font = `18px ${FONT}`;
  ctx.fillStyle = '#9db4d8';
  ctx.fillText('A solo survey run across the Kestrel Sector', w / 2, 226);

  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = '#cfe4ff';
  const lines = [
    'You have 5 minutes and a full tank. Chart 13 sites — 8 worlds, 2 stations, 3 anomalies.',
    'Fly close and press E (or click a site) to scan it. Scans bank survey data and salvage.',
    'Thrust burns fuel. Stations refuel you for free — if you can reach one.',
    'Anomalies pay the most, but a deep scan costs 8 fuel. Choose your route.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, 300 + i * 28));

  ctx.font = `700 16px ${FONT}`;
  ctx.fillStyle = '#ffd479';
  ctx.fillText('Press ENTER or click to launch', w / 2, 460);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = '#7d8fb3';
  ctx.fillText('WASD / arrows to thrust  •  Click the map to set a course  •  E to scan  •  Space to brake  •  P to pause', w / 2, 492);
  ctx.fillText(`Sector seed ${world.seed} — the same seed always builds the same map`, w / 2, 516);
}

function drawScanCard(ctx, world, card) {
  const w = CONFIG.canvasWidth;
  const h = CONFIG.canvasHeight;
  const cw = 460;
  const ch = 210;
  const x = (w - cw) / 2;
  const y = (h - ch) / 2 - 40;

  ctx.fillStyle = 'rgba(3, 6, 16, 0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#0b1430';
  ctx.fillRect(x, y, cw, ch);
  ctx.strokeStyle = card.blocked ? '#ff6a5e' : '#7fd4ff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, cw - 2, ch - 2);

  const site = card.site;
  ctx.textAlign = 'left';
  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText(card.blocked ? '⚠ SCAN BLOCKED' : '✦ DISCOVERY', x + 24, y + 38);
  ctx.font = `700 18px ${FONT}`;
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText(site.name, x + 24, y + 70);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = '#9db4d8';
  ctx.fillText(`${SITE_LABELS[site.subkind]} — ${site.scanned ? 'surveyed' : 'unscanned'}`, x + 24, y + 92);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = '#cfe4ff';
  wrapText(ctx, card.blocked ? card.reason : site.note, x + 24, y + 120, cw - 48, 19);
  if (!card.blocked) {
    ctx.font = `700 15px ${MONO}`;
    ctx.fillStyle = '#ffd479';
    ctx.fillText(`+${site.dataValue} DATA    +${site.salvageValue} SALVAGE`, x + 24, y + 172);
  }
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = '#7d8fb3';
  ctx.fillText('Press E or click to continue', x + 24, y + ch - 16);
}

function drawEnd(ctx, world) {
  const w = CONFIG.canvasWidth;
  const h = CONFIG.canvasHeight;
  ctx.fillStyle = 'rgba(3, 6, 16, 0.72)';
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf2ff';
  ctx.font = `700 44px ${FONT}`;
  ctx.fillText('MISSION COMPLETE', w / 2, 170);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = '#9db4d8';
  ctx.fillText(world.missionReason, w / 2, 206);

  const rows = [
    ['Sites surveyed', `${world.scannedCount} / ${world.sites.length}`],
    ['Survey data', `${world.data}`],
    ['Salvage', `${world.salvage}`],
    ['Fuel remaining', `${Math.round(world.fuel)}`],
    ['FINAL SCORE', `${world.score}`],
  ];
  ctx.font = `16px ${FONT}`;
  rows.forEach(([label, value], i) => {
    const y = 270 + i * 34;
    ctx.fillStyle = '#9db4d8';
    ctx.textAlign = 'right';
    ctx.fillText(label, w / 2 - 20, y);
    ctx.fillStyle = i === rows.length - 1 ? '#ffd479' : '#eaf2ff';
    ctx.font = i === rows.length - 1 ? `700 22px ${MONO}` : `700 16px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(value, w / 2 + 20, y);
    ctx.font = `16px ${FONT}`;
  });

  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = '#cfe4ff';
  ctx.fillText('Press R to fly the sector again', w / 2, 480);
}

function drawPaused(ctx) {
  const w = CONFIG.canvasWidth;
  const h = CONFIG.canvasHeight;
  ctx.fillStyle = 'rgba(3, 6, 16, 0.6)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf2ff';
  ctx.font = `700 40px ${FONT}`;
  ctx.fillText('PAUSED', w / 2, h / 2 - 10);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = '#9db4d8';
  ctx.fillText('Press P to resume', w / 2, h / 2 + 26);
}

function drawHoverTag(ctx, world, cam, site) {
  const sx = site.x - cam.x;
  const sy = site.y - cam.y;
  const label = site.scanned
    ? `${site.name} — surveyed`
    : `${site.name} — press E to scan`;
  ctx.font = `12px ${FONT}`;
  const tw = ctx.measureText(label).width + 20;
  ctx.fillStyle = 'rgba(5, 10, 24, 0.85)';
  ctx.fillRect(sx - tw / 2, sy - site.radius - 42, tw, 22);
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.5)';
  ctx.strokeRect(sx - tw / 2 + 0.5, sy - site.radius - 42 + 0.5, tw, 22);
  ctx.fillStyle = '#dfe9ff';
  ctx.textAlign = 'center';
  ctx.fillText(label, sx, sy - site.radius - 27);
}
