// The screenshot scenes behind ?shot=cover|flight|discovery|complete. Each one
// plays the real rules forward from a fresh mission for a fixed number of
// steps, steered by a simple autopilot (head for the nearest uncharted site,
// come home when the tank runs low, hold still and scan when in range), so
// the frame is what a short game really looks like — and the same seed always
// gives the same frame.

import { SCAN_RANGE } from './config.js';
import { createWorld, nearestUnscanned, startMission, stepWorld } from './world.js';

const STEP = 1 / 60;
const HOME = { x: 300, y: 900 };

/** Steer the ship toward `target` at up to `speed`, braking as it arrives. */
function steerToward(state, target, speed) {
  const ship = state.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distance = Math.hypot(dx, dy) || 1;
  const want = Math.min(speed, distance * 1.6);
  const desiredVx = (dx / distance) * want;
  const desiredVy = (dy / distance) * want;
  let ax = desiredVx - ship.vx;
  let ay = desiredVy - ship.vy;
  const magnitude = Math.hypot(ax, ay) || 1;
  const scale = Math.min(1, magnitude / 300);
  return { ax: (ax / magnitude) * scale, ay: (ay / magnitude) * scale, scanning: false, clickedSite: null, clickedEmpty: false };
}

/** Brake to a stop: thrust against the current velocity. */
function brake(state) {
  const ship = state.ship;
  return { ax: -ship.vx / 300, ay: -ship.vy / 300, scanning: false, clickedSite: null, clickedEmpty: false };
}

/**
 * The autopilot's input for one step: where to fly, and when to scan.
 * It latches onto coming home when the tank runs low and does not leave
 * until the tank is full; once a scan starts it holds still until it lands,
 * instead of re-deciding every step and cancelling it.
 */
function autopilot(state) {
  const ship = state.ship;
  const homeDistance = Math.hypot(HOME.x - ship.x, HOME.y - ship.y);
  if (ship.fuel < 35) state.homing = true;
  if (ship.fuel >= 95) state.homing = false;
  // Coming home: fly to the dock and hover inside its refuel ring (74u).
  if (state.homing) {
    if (homeDistance > 60) return steerToward(state, HOME, 320);
    return brake(state);
  }
  // A scan is running: hold still and let it land.
  if (state.scan) {
    return { ax: -ship.vx / 300, ay: -ship.vy / 300, scanning: true, clickedSite: null, clickedEmpty: false };
  }
  const target = nearestUnscanned(state);
  if (!target) return { ax: 0, ay: 0, scanning: false, clickedSite: null, clickedEmpty: false };
  state.selected = target;
  const distance = Math.hypot(target.x - ship.x, target.y - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  // Close and slow: hold the scan.
  if (distance < SCAN_RANGE * 0.8 && speed < 130) {
    return { ax: -ship.vx / 300, ay: -ship.vy / 300, scanning: true, clickedSite: null, clickedEmpty: false };
  }
  return steerToward(state, target, 330);
}

/** Run the autopilot for up to `maxSeconds`, stopping early when `stop(state)` is true. */
function runFor(state, maxSeconds, stop) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(state, STEP, autopilot(state));
    if (stop && stop(state)) return true;
    if (state.status !== 'play') return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Any unknown name is the cover.
 */
export function stageShot(name, world) {
  const fresh = createWorld(world.seed);
  const state = startMission(fresh);
  if (name === 'flight') {
    // Fly until the ship is burning hard toward a far site with finds logged.
    runFor(state, 90, (s) => {
      const speed = Math.hypot(s.ship.vx, s.ship.vy);
      return s.log.length >= 2 && s.ship.thrusting && speed > 260;
    });
    return { state, screen: 'play' };
  }
  if (name === 'discovery') {
    // Fly until a scan lands, then freeze while the banner is fresh.
    const chartedBefore = 0;
    runFor(state, 120, (s) => s.sites.filter((site) => site.scanned).length > chartedBefore && s.bannerTime > 3.0);
    return { state, screen: 'play' };
  }
  if (name === 'complete') {
    // Play the whole mission out: every site charted, the end screen up.
    runFor(state, 900, (s) => s.status !== 'play');
    return { state, screen: state.status };
  }
  // Cover: a mission well under way — finds in the log, the ship mid-route
  // between worlds, the full HUD on show.
  runFor(state, 40, (s) => s.sites.filter((site) => site.scanned).length >= 3 && s.ship.thrusting);
  return { state, screen: 'play' };
}
