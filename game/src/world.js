// Starfall Cartographer — the world: ship, sites, fuel, time and discoveries.
// The rules live here and nowhere else: thrust burns fuel, a scan costs fuel
// and time, a find changes what the next move should be, and the map pays
// more the further out you chart it.

import {
  DRAG, FUEL_BURN, FUEL_MAX, HULL_MAX, MAX_SOLS, MAX_SPEED, SCAN_COST,
  SCAN_RANGE, SCAN_TIME, SITES, SOL_SECONDS, THRUST, TRIUMPH_POINTS,
  WORLD_H, WORLD_W,
} from './config.js';
import { mulberry32 } from './random.js';

export const STATUS_TITLE = 'title';
export const STATUS_PLAY = 'play';
export const STATUS_COMPLETE = 'complete';
export const STATUS_STRANDED = 'stranded';
export const STATUS_TIMEUP = 'timeup';

export const EVENT_NONE = 0;
export const EVENT_SCANNED = 1;
export const EVENT_OVER = 2;

/** A fresh mission state. The ship starts docked at Port Aurelia. */
export function createWorld(seed) {
  return {
    seed,
    status: STATUS_TITLE,
    time: 0,
    sol: 1,
    points: 0,
    ship: { x: 300, y: 900, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, fuel: FUEL_MAX, hull: HULL_MAX },
    rng: mulberry32(seed),
    sites: SITES.map((site) => ({
      ...site,
      scanned: false,
      revealed: !site.hidden,
    })),
    log: [],
    scan: null,
    banner: null,
    bannerTime: 0,
    particles: [],
    selected: null,
    shake: 0,
  };
}

/** The sites a pilot can see: revealed and not yet charted, nearest first. */
export function visibleSites(state) {
  return state.sites.filter((site) => site.revealed);
}

/** The nearest revealed, unscanned, chartable site to the ship, or null. Home
 * is a dock, not a find: it is never a scan target and never counts. */
export function nearestUnscanned(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of state.sites) {
    if (!site.revealed || site.scanned || site.kind === 'home') continue;
    const dx = site.x - state.ship.x;
    const dy = site.y - state.ship.y;
    const distance = Math.hypot(dx, dy);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = site;
    }
  }
  return best;
}

/** How many sites have been charted (home is a dock, not a find). */
export function chartedCount(state) {
  return state.sites.filter((site) => site.scanned && site.kind !== 'home').length;
}

/** How many sites are on the chart at all (revealed, home excluded). */
export function chartTotal(state) {
  return state.sites.filter((site) => site.revealed && site.kind !== 'home').length;
}

/** How many sites there are to chart in the whole sector (home excluded). */
export function chartableTotal(state) {
  return state.sites.filter((site) => site.kind !== 'home').length;
}

/** Write a line into the discovery log (newest first, capped). */
function logFind(state, text) {
  state.log.unshift({ sol: state.sol, text });
  if (state.log.length > 40) state.log.length = 40;
}

/** Apply a site's find: points, fuel, hull, a reveal, and the log line. */
function applyFind(state, site) {
  const find = site.find;
  site.scanned = true;
  state.points += find.points;
  if (find.fuel) state.ship.fuel = Math.min(FUEL_MAX, state.ship.fuel + find.fuel);
  if (find.hull) state.ship.hull = Math.max(0, Math.min(HULL_MAX, state.ship.hull + find.hull));
  if (find.reveals) {
    const hidden = state.sites.find((other) => other.id === find.reveals);
    if (hidden) hidden.revealed = true;
  }
  logFind(state, `${site.name} — ${find.title} (+${find.points})`);
  state.banner = { title: find.title, text: find.text, points: find.points, fuel: find.fuel || 0, hull: find.hull || 0 };
  state.bannerTime = 3.2;
  if (state.ship.hull <= 0) {
    state.status = STATUS_STRANDED;
    logFind(state, 'Hull failure — the Kestrel is dead in the water.');
    return EVENT_OVER;
  }
  if (chartedCount(state) >= chartableTotal(state)) {
    state.status = STATUS_COMPLETE;
    logFind(state, `Sector fully charted — ${state.points} points. The Reach is mapped.`);
    return EVENT_OVER;
  }
  return EVENT_SCANNED;
}

/**
 * One fixed step of the mission. `input` carries the pilot's thrust
 * (ax, ay, each -1..1, already normalised), whether they are holding scan,
 * and the site they clicked, if any. Returns an event flag.
 */
export function stepWorld(state, dt, input) {
  if (state.status !== STATUS_PLAY) return EVENT_NONE;
  const ship = state.ship;
  state.time += dt;
  state.sol = Math.min(MAX_SOLS, 1 + Math.floor(state.time / SOL_SECONDS));
  if (state.bannerTime > 0) state.bannerTime -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

  // Thrust: the ship accelerates where the pilot points it and keeps its
  // velocity when they let go — drift is the whole feel of the game.
  const thrusting = (input.ax !== 0 || input.ay !== 0) && ship.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    const magnitude = Math.hypot(input.ax, input.ay);
    const nx = input.ax / magnitude;
    const ny = input.ay / magnitude;
    ship.vx += nx * THRUST * dt;
    ship.vy += ny * THRUST * dt;
    ship.angle = Math.atan2(ny, nx);
    ship.fuel = Math.max(0, ship.fuel - FUEL_BURN * dt);
    spawnExhaust(state, dt);
  }
  const drag = Math.max(0, 1 - DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The sector has an edge: the chart stops, and so does the ship.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD_W - 40) { ship.x = WORLD_W - 40; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD_H - 40) { ship.y = WORLD_H - 40; ship.vy = -Math.abs(ship.vy) * 0.4; }

  // Docking at home refuels and patches the hull: the route home is a move.
  const home = state.sites[0];
  const homeDistance = Math.hypot(home.x - ship.x, home.y - ship.y);
  if (homeDistance < home.radius + 26) {
    ship.fuel = Math.min(FUEL_MAX, ship.fuel + 34 * dt);
    ship.hull = Math.min(HULL_MAX, ship.hull + 6 * dt);
  }

  // A click on a site selects it (the map shows the distance and the fuel
  // the trip is likely to cost); a click on empty space clears it.
  if (input.clickedSite) state.selected = input.clickedSite;
  else if (input.clickedEmpty) state.selected = null;

  // Scanning: hold near a site and the scan runs; leaving range cancels it.
  let event = EVENT_NONE;
  if (state.scan) {
    const site = state.scan.site;
    const distance = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (distance > SCAN_RANGE || !input.scanning) {
      state.scan = null;
    } else {
      state.scan.progress += dt / SCAN_TIME;
      if (state.scan.progress >= 1) {
        state.scan = null;
        event = applyFind(state, site);
      }
    }
  } else if (input.scanning) {
    let best = null;
    let bestDistance = Infinity;
    for (const site of state.sites) {
      if (!site.revealed || site.scanned || site.kind === 'home') continue;
      const distance = Math.hypot(site.x - ship.x, site.y - ship.y);
      if (distance < SCAN_RANGE && distance < bestDistance) {
        bestDistance = distance;
        best = site;
      }
    }
    if (best) {
      if (ship.fuel < SCAN_COST) {
        state.banner = { title: 'Not enough fuel', text: 'A scan costs fuel. Dock at Port Aurelia first.', points: 0, fuel: 0, hull: 0 };
        state.bannerTime = 2.2;
      } else {
        ship.fuel = Math.max(0, ship.fuel - SCAN_COST);
        state.scan = { site: best, progress: 0 };
      }
    }
  }

  // Particles drift and fade.
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  // Out of fuel, adrift: the mission ends where the ship stops.
  if (ship.fuel <= 0 && speed < 6) {
    state.status = STATUS_STRANDED;
    logFind(state, 'Fuel exhausted — the Kestrel drifts, dark, among the stars.');
    return EVENT_OVER;
  }
  // The charter ends at the last sol whether the map is finished or not.
  if (state.time >= MAX_SOLS * SOL_SECONDS) {
    state.status = STATUS_TIMEUP;
    logFind(state, `Charter ended — ${chartedCount(state)} of ${chartableTotal(state)} sites charted, ${state.points} points.`);
    return EVENT_OVER;
  }
  return event;
}

/** Exhaust sparks behind the ship while the engine burns. */
function spawnExhaust(state, dt) {
  const ship = state.ship;
  const rng = state.rng;
  const backX = ship.x - Math.cos(ship.angle) * 16;
  const backY = ship.y - Math.sin(ship.angle) * 16;
  if (rng() < dt * 90) {
    state.particles.push({
      x: backX + (rng() - 0.5) * 8,
      y: backY + (rng() - 0.5) * 8,
      vx: -Math.cos(ship.angle) * 120 + (rng() - 0.5) * 60,
      vy: -Math.sin(ship.angle) * 120 + (rng() - 0.5) * 60,
      life: 0.45 + rng() * 0.3,
      maxLife: 0.75,
      size: 2 + rng() * 3,
    });
  }
}

/** Start a fresh mission from the title screen. */
export function startMission(state) {
  const fresh = createWorld(state.seed);
  fresh.status = STATUS_PLAY;
  fresh.log = [{ sol: 1, text: 'Charter begins at Port Aurelia. Chart the Reach.' }];
  return fresh;
}

/** Whether this mission counts as a triumph at the end. */
export function isTriumph(state) {
  return state.points >= TRIUMPH_POINTS;
}
