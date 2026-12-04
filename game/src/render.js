// Starfall Cartographer — everything the pilot sees, drawn in code on one
// canvas: the star map with its planets, the ship with its thrust and drift,
// the resource figure, and the discovery log. Nothing here loads a file.

import { FUEL_MAX, HULL_MAX, MAX_SOLS, SCAN_RANGE, SOL_SECONDS, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { mulberry32, range } from './random.js';
import { STATUS_COMPLETE, STATUS_PLAY, STATUS_STRANDED, STATUS_TIMEUP, STATUS_TITLE, chartTotal, chartableTotal, chartedCount, isTriumph } from './world.js';

const TOP_H = 64;
const LOG_W = 280;
const MAP_W = VIEW_W - LOG_W;
const MAP_H = VIEW_H - TOP_H;

/** The fixed sky: stars in three parallax layers and soft nebulae. */
export function buildSky(seed) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      layer: i % 3,
      size: 0.6 + rng() * 1.8,
      twinkle: rng() * Math.PI * 2,
    });
  }
  const nebulae = [];
  const nebulaColors = ['124, 92, 255', '64, 200, 180', '255, 122, 60', '90, 140, 255', '232, 160, 90'];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: range(rng, 100, WORLD_W - 100),
      y: range(rng, 100, WORLD_H - 100),
      radius: range(rng, 260, 520),
      color: nebulaColors[i % nebulaColors.length],
      alpha: range(rng, 0.05, 0.11),
    });
  }
  return { stars, nebulae };
}

/** Where the camera sits so the ship stays in view inside the map area. */
function cameraFor(state) {
  const ship = state.ship;
  let x = ship.x - MAP_W / 2;
  let y = ship.y - MAP_H / 2;
  x = Math.max(0, Math.min(WORLD_W - MAP_W, x));
  y = Math.max(0, Math.min(WORLD_H - MAP_H, y));
  return { x, y };
}

/** Draw the whole frame. `now` is milliseconds, for twinkle and pulses. */
export function drawGame(ctx, state, sky, now) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const camera = cameraFor(state);
  // The map lives in its own rectangle: nothing it draws may paint over the
  // top bar or the log panel, whatever the camera shows at the sector's edge.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, TOP_H, MAP_W, MAP_H);
  ctx.clip();
  drawSpace(ctx, sky, camera, now);
  drawSectorEdge(ctx, camera);
  for (const site of state.sites) {
    if (site.revealed) drawSite(ctx, site, camera, state, now);
  }
  if (state.status === STATUS_PLAY) drawRoute(ctx, state, camera);
  drawParticles(ctx, state, camera);
  drawShip(ctx, state, camera, now);
  ctx.restore();
  drawHintStrip(ctx);
  drawHud(ctx, state);
  drawLogPanel(ctx, state);
  if (state.status === STATUS_PLAY && state.banner && state.bannerTime > 0) drawBanner(ctx, state);
  if (state.status === STATUS_TITLE) drawTitle(ctx, state, now);
  else if (state.status === STATUS_COMPLETE || state.status === STATUS_STRANDED || state.status === STATUS_TIMEUP) drawEnd(ctx, state);
}

/** Deep-space backdrop: gradient, nebulae, and parallax stars. */
function drawSpace(ctx, sky, camera, now) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  gradient.addColorStop(0, '#050914');
  gradient.addColorStop(0.55, '#0a1026');
  gradient.addColorStop(1, '#120a24');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const nebula of sky.nebulae) {
    const sx = nebula.x - camera.x;
    const sy = TOP_H + (nebula.y - camera.y);
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, nebula.radius);
    glow.addColorStop(0, `rgba(${nebula.color}, ${nebula.alpha})`);
    glow.addColorStop(1, `rgba(${nebula.color}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(sx - nebula.radius, sy - nebula.radius, nebula.radius * 2, nebula.radius * 2);
  }
  for (const star of sky.stars) {
    const parallax = [0.25, 0.55, 1][star.layer];
    const sx = star.x * parallax - camera.x * parallax;
    const sy = TOP_H + (star.y * parallax - camera.y * parallax);
    if (sx < -4 || sx > MAP_W + 4 || sy < TOP_H - 4 || sy > VIEW_H + 4) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(now / 700 + star.twinkle);
    ctx.globalAlpha = twinkle * (0.35 + star.layer * 0.3);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** A faint frame around the charted sector, with a fixed label. */
function drawSectorEdge(ctx, camera) {
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(-camera.x, TOP_H - camera.y, WORLD_W, WORLD_H);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(160, 200, 255, 0.7)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VERIDIAN REACH — SECTOR 7', 14, TOP_H + 18);
}

/** The controls, as a strip along the bottom of the map. */
function drawHintStrip(ctx) {
  ctx.fillStyle = 'rgba(5, 10, 24, 0.72)';
  ctx.fillRect(0, VIEW_H - 26, MAP_W, 26);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200, 220, 255, 0.85)';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / arrows thrust · E or click scan · click a site to chart a route · R restart · dock at Port Aurelia to refuel', 14, VIEW_H - 9);
}

/** One planet or site: a body with a look of its own, a name, and a state. */
function drawSite(ctx, site, camera, state, now) {
  const sx = site.x - camera.x;
  const sy = TOP_H + (site.y - camera.y);
  if (sx < -120 || sx > MAP_W + 120 || sy < TOP_H - 120 || sy > VIEW_H + 120) return;
  const r = site.radius;
  // Skip a site whose body is off the map area entirely, so its name and
  // blurb never dangle into view from a planet the pilot cannot see.
  if (sx < -r || sx > MAP_W + r || sy < TOP_H - r || sy > VIEW_H + r) return;
  const pulse = 1 + 0.06 * Math.sin(now / 500 + site.x);
  // Halo for a place still worth reaching.
  if (!site.scanned) {
    ctx.strokeStyle = site.kind === 'home' ? 'rgba(79, 216, 194, 0.8)' : 'rgba(255, 220, 120, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, (r + 14) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // The body itself: a lit sphere with a dark limb.
  const body = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.1, sx, sy, r);
  body.addColorStop(0, site.accent);
  body.addColorStop(0.55, site.color);
  body.addColorStop(1, '#0a0d18');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface marks by kind: bands, craters, rings, or a glow.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  if (site.kind === 'gas') {
    for (let i = -2; i <= 2; i += 1) ctx.fillRect(sx - r, sy + i * r * 0.36 - 3, r * 2, 6);
  } else if (site.kind === 'rock' || site.kind === 'derelict') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    for (let i = 0; i < 5; i += 1) {
      const cx = sx + Math.sin(site.x * 3 + i * 7) * r * 0.5;
      const cy = sy + Math.cos(site.y * 2 + i * 5) * r * 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.kind === 'ice' || site.kind === 'ocean') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(sx - r, sy - r * 0.15, r * 2, r * 0.12);
    ctx.fillRect(sx - r, sy + r * 0.45, r * 2, r * 0.1);
  }
  ctx.restore();
  if (site.kind === 'gas') {
    ctx.strokeStyle = 'rgba(255, 240, 190, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.6, r * 0.32, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (site.kind === 'beacon') {
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3);
    glow.addColorStop(0, 'rgba(255, 250, 220, 0.5)');
    glow.addColorStop(1, 'rgba(255, 250, 220, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Name and state.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = site.scanned ? '#8fe6c8' : '#ffffff';
  ctx.fillText(site.scanned ? `✓ ${site.name}` : site.name, sx, sy + r + 18);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200, 220, 255, 0.75)';
  ctx.fillText(site.blurb, sx, sy + r + 34);
  // The scan ring while a scan runs on this site.
  if (state.scan && state.scan.site === site) {
    const progress = state.scan.progress;
    ctx.strokeStyle = '#ffe27a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 22, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#ffe27a';
    ctx.fillText(`SCANNING ${Math.round(progress * 100)}%`, sx, sy - r - 26);
  }
}

/** A dashed line from the ship to the selected site, with the trip's cost. */
function drawRoute(ctx, state, camera) {
  const selected = state.selected;
  if (!selected || !selected.revealed) return;
  const ship = state.ship;
  const x1 = ship.x - camera.x;
  const y1 = TOP_H + (ship.y - camera.y);
  const x2 = selected.x - camera.x;
  const y2 = TOP_H + (selected.y - camera.y);
  ctx.strokeStyle = 'rgba(255, 226, 122, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  const distance = Math.hypot(selected.x - ship.x, selected.y - ship.y);
  const fuelGuess = Math.max(1, Math.round(distance / 55));
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe27a';
  ctx.fillText(`${selected.name} — ${Math.round(distance)}u · ~${fuelGuess} fuel`, (x1 + x2) / 2, (y1 + y2) / 2 - 10);
}

/** Engine exhaust sparks. */
function drawParticles(ctx, state, camera) {
  for (const p of state.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(p.x - camera.x, TOP_H + (p.y - camera.y), p.size * alpha + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The survey ship Kestrel: a white dart with a gold stripe and a flame. */
function drawShip(ctx, state, camera, now) {
  const ship = state.ship;
  const sx = ship.x - camera.x;
  const sy = TOP_H + (ship.y - camera.y);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 12 + Math.sin(now / 40) * 5 + Math.sin(now / 13) * 3;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flicker, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - flicker, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#f2f5ff';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-2, -4);
  ctx.lineTo(-2, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b6cff';
  ctx.beginPath();
  ctx.arc(5, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Scan range ring while the pilot holds scan.
  if (state.scan) {
    ctx.strokeStyle = 'rgba(255, 226, 122, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, SCAN_RANGE, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** The top bar: title, fuel, hull, chart points, the sol clock, sites. */
function drawHud(ctx, state) {
  ctx.fillStyle = 'rgba(5, 10, 24, 0.92)';
  ctx.fillRect(0, 0, VIEW_W, TOP_H);
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, TOP_H - 0.5);
  ctx.lineTo(VIEW_W, TOP_H - 0.5);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('STARFALL CARTOGRAPHER', 16, 26);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(180, 205, 255, 0.8)';
  ctx.fillText('survey ship KESTREL · Veridian Reach', 16, 44);
  drawBar(ctx, 300, 14, 170, 16, state.ship.fuel / FUEL_MAX, '#ffb347', 'FUEL', `${Math.ceil(state.ship.fuel)}`);
  drawBar(ctx, 300, 38, 170, 16, state.ship.hull / HULL_MAX, '#4fd8c2', 'HULL', `${Math.ceil(state.ship.hull)}`);
  ctx.fillStyle = '#ffe27a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${state.points}`, 500, 30);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(180, 205, 255, 0.8)';
  ctx.fillText('CHART POINTS', 500, 47);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(`SOL ${state.sol} / ${MAX_SOLS}`, 640, 28);
  const solProgress = ((state.time % SOL_SECONDS) / SOL_SECONDS);
  drawBar(ctx, 640, 36, 130, 10, solProgress, '#7aa8ff', '', '');
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(`${chartedCount(state)} / ${chartTotal(state)}`, 800, 28);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(180, 205, 255, 0.8)';
  ctx.fillText('SITES CHARTED', 800, 47);
}

/** One labelled resource bar. */
function drawBar(ctx, x, y, width, height, fraction, color, label, value) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * width, height);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = '#0a0d18';
  ctx.textAlign = 'left';
  if (label) ctx.fillText(label, x + 5, y + height - 4);
  if (value) {
    ctx.textAlign = 'right';
    ctx.fillText(value, x + width - 5, y + height - 4);
    ctx.textAlign = 'left';
  }
}

/** The right-hand panel: the discovery log and a small map of the sector. */
function drawLogPanel(ctx, state) {
  const x = MAP_W;
  ctx.fillStyle = 'rgba(5, 10, 24, 0.92)';
  ctx.fillRect(x, TOP_H, LOG_W, MAP_H);
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.35)';
  ctx.beginPath();
  ctx.moveTo(x + 0.5, TOP_H);
  ctx.lineTo(x + 0.5, VIEW_H);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('DISCOVERY LOG', x + 14, TOP_H + 26);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(180, 205, 255, 0.8)';
  const shown = state.log.slice(0, 12);
  let y = TOP_H + 52;
  if (shown.length === 0) {
    ctx.fillText('Nothing found yet. Fly to a site', x + 14, y);
    ctx.fillText('and hold E to scan it.', x + 14, y + 16);
    y += 40;
  }
  for (const entry of shown) {
    const wrapped = wrapText(ctx, entry.text, LOG_W - 28);
    ctx.fillStyle = '#ffe27a';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`SOL ${entry.sol}`, x + 14, y);
    y += 14;
    ctx.fillStyle = '#e8eefc';
    ctx.font = '12px system-ui, sans-serif';
    for (const line of wrapped.slice(0, 3)) {
      ctx.fillText(line, x + 14, y);
      y += 15;
    }
    y += 6;
    if (y > VIEW_H - 190) break;
  }
  drawMinimap(ctx, state, x + 14, VIEW_H - 168, LOG_W - 28, 150);
}

/** A pocket map of the whole sector: sites, ship, and what is charted. */
function drawMinimap(ctx, state, x, y, width, height) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.4)';
  ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('SECTOR MAP', x + 6, y + 14);
  const scaleX = width / WORLD_W;
  const scaleY = height / WORLD_H;
  for (const site of state.sites) {
    if (!site.revealed) continue;
    ctx.fillStyle = site.scanned ? '#8fe6c8' : site.color;
    ctx.beginPath();
    ctx.arc(x + site.x * scaleX, y + site.y * scaleY, site.scanned ? 3 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + state.ship.x * scaleX, y + state.ship.y * scaleY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x + state.ship.x * scaleX, y + state.ship.y * scaleY, 7, 0, Math.PI * 2);
  ctx.stroke();
}

/** The banner that lands when a discovery is made. */
function drawBanner(ctx, state) {
  const banner = state.banner;
  const alpha = Math.min(1, state.bannerTime / 0.6);
  const width = 560;
  const x = (MAP_W - width) / 2;
  const y = TOP_H + 30;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(5, 12, 28, 0.94)';
  ctx.fillRect(x, y, width, 108);
  ctx.strokeStyle = '#ffe27a';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, width - 2, 106);
  ctx.fillStyle = '#ffe27a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦ DISCOVERY ✦', MAP_W / 2, y + 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(banner.title, MAP_W / 2, y + 50);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#dfe8ff';
  const lines = wrapText(ctx, banner.text, width - 40);
  let lineY = y + 72;
  for (const line of lines.slice(0, 2)) {
    ctx.fillText(line, MAP_W / 2, lineY);
    lineY += 17;
  }
  ctx.textAlign = 'left';
  ctx.restore();
}

/** The title screen: the game, its stakes, and its controls. */
function drawTitle(ctx, state, now) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.72)';
  ctx.fillRect(0, TOP_H, VIEW_W, MAP_H);
  const cx = VIEW_W / 2;
  const pulse = 0.75 + 0.25 * Math.sin(now / 450);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe27a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('A SURVEY OF THE VERIDIAN REACH', cx, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('STARFALL', cx, 252);
  ctx.fillText('CARTOGRAPHER', cx, 312);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#dfe8ff';
  ctx.fillText('Chart twelve unknown worlds before your charter runs out.', cx, 348);
  ctx.fillText('Fuel is the only thing between you and the dark.', cx, 372);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#8fe6c8';
  ctx.fillText('WASD / ARROW KEYS — thrust', cx, 420);
  ctx.fillText('E or CLICK — scan a site when you are close', cx, 444);
  ctx.fillText('CLICK A SITE — chart a route and see its fuel cost', cx, 468);
  ctx.fillText('DOCK AT PORT AURELIA — refuel and repair', cx, 492);
  ctx.fillText('R — restart the mission', cx, 516);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO BEGIN', cx, 580);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** The end screen: what the mission came to, and the full tally. */
function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.78)';
  ctx.fillRect(0, TOP_H, VIEW_W, MAP_H);
  const cx = VIEW_W / 2;
  let heading = '';
  let sub = '';
  if (state.status === STATUS_COMPLETE) {
    heading = 'SECTOR FULLY CHARTED';
    sub = 'Every world in the Reach now has a name on the map. The Kestrel comes home a legend.';
  } else if (state.status === STATUS_STRANDED) {
    heading = 'ADRIFT IN THE DARK';
    sub = 'The tanks are dry and the Kestrel drifts. A rescue tug will find her — eventually.';
  } else {
    heading = 'CHARTER ENDED';
    sub = 'Twelve sols are up. The map is what it is — and it is yours.';
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = state.status === STATUS_COMPLETE ? '#8fe6c8' : '#ffb347';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(heading, cx, 230);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(sub, cx, 266);
  ctx.fillStyle = '#ffe27a';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${state.points} CHART POINTS`, cx, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(`${chartedCount(state)} of ${chartableTotal(state)} sites charted`, cx, 362);
  if (state.status === STATUS_COMPLETE && isTriumph(state)) {
    ctx.fillStyle = '#ffe27a';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('★ TRIUMPH OF THE REACH ★', cx, 396);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('PRESS R TO FLY AGAIN', cx, 460);
  ctx.textAlign = 'left';
}

/** Split text into lines that fit `maxWidth` on this context. */
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}
