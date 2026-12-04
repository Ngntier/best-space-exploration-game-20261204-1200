// Starfall Cartographer — the entry point: the loop, the screens, and the
// wiring between the pilot's hands and the world. A ?shot=cover|flight|
// discovery|complete query stages one still frame of real play instead.

import { VIEW_H, VIEW_W } from './config.js';
import { attachInput, createInput, scanningHeld, takeClick, takePressed, thrustVector } from './input.js';
import { buildSky, drawGame } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, startMission, stepWorld, STATUS_COMPLETE, STATUS_PLAY, STATUS_STRANDED, STATUS_TIMEUP, STATUS_TITLE, EVENT_OVER, EVENT_SCANNED, chartTotal, chartedCount } from './world.js';
import { ensureAudio, playDiscovery, playEnd, playScanTick, toggleMute } from './audio.js';

const SEED = 20261204;
const TOP_H = 64;
const LOG_W = 280;
const MAP_W = VIEW_W - LOG_W;

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');

const sky = buildSky(SEED);
let state = createWorld(SEED);
const input = attachInput(canvas, createInput());

/** Fit the 1280x800 logical canvas into the window, keeping its shape. */
function resize() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

/** The camera the renderer uses, mirrored here so clicks map to the world. */
function cameraFor() {
  const ship = state.ship;
  let x = ship.x - MAP_W / 2;
  let y = ship.y - (VIEW_H - TOP_H) / 2;
  x = Math.max(0, Math.min(2600 - MAP_W, x));
  y = Math.max(0, Math.min(1800 - (VIEW_H - TOP_H), y));
  return { x, y };
}

/** Turn a screen click into the site under it, if any. */
function siteAt(screenX, screenY) {
  const camera = cameraFor();
  const worldX = screenX + camera.x;
  const worldY = screenY - TOP_H + camera.y;
  let best = null;
  let bestDistance = Infinity;
  for (const site of state.sites) {
    if (!site.revealed) continue;
    const distance = Math.hypot(site.x - worldX, site.y - worldY);
    if (distance < site.radius + 14 && distance < bestDistance) {
      bestDistance = distance;
      best = site;
    }
  }
  return best;
}

/** One frame of play: read the pilot, step the world, draw it. */
function frame(now) {
  const pressed = takePressed(input);
  const click = takeClick(input);
  if (pressed.has('m')) toggleMute();
  if (state.status === STATUS_TITLE) {
    if (pressed.has('enter') || pressed.has(' ') || click) {
      ensureAudio();
      state = startMission(state);
    }
  } else if (state.status === STATUS_PLAY) {
    if (pressed.has('r')) {
      state = startMission(state);
    } else {
      const thrust = thrustVector(input);
      let clickedSite = null;
      let clickedEmpty = false;
      if (click) {
        ensureAudio();
        if (click.x < MAP_W && click.y > TOP_H) {
          clickedSite = siteAt(click.x, click.y);
          clickedEmpty = clickedSite === null;
        }
      }
      const wasScanning = state.scan !== null;
      const event = stepWorld(state, 1 / 60, {
        ax: thrust.ax,
        ay: thrust.ay,
        scanning: scanningHeld(input),
        clickedSite,
        clickedEmpty,
      });
      if (state.scan && !wasScanning) playScanTick();
      if (event === EVENT_SCANNED) playDiscovery();
      if (event === EVENT_OVER) playEnd();
    }
  } else if (pressed.has('r') || pressed.has('enter') || click) {
    state = startMission(state);
  }
  drawGame(ctx, state, sky, now);
  updateStatusLine();
}

/** The screen-reader line: fuel, points, sites, and the latest find. */
function updateStatusLine() {
  const latest = state.log[0];
  const text = state.status === STATUS_TITLE
    ? 'Starfall Cartographer. Press Enter to begin charting the Veridian Reach.'
    : `Fuel ${Math.ceil(state.ship.fuel)}, hull ${Math.ceil(state.ship.hull)}, ${state.points} chart points, ` +
      `${chartedCount(state)} of ${chartTotal(state)} sites charted. ` +
      (latest ? `Latest: ${latest.text}` : '');
  if (statusLine.textContent !== text) statusLine.textContent = text;
}

/** A staged still frame for a screenshot: play the real game, freeze, draw once. */
function stageAndDraw(shotName) {
  const staged = stageShot(shotName, state);
  state = staged.state;
  resize();
  drawGame(ctx, state, sky, 1200);
  updateStatusLine();
  document.title = `Starfall Cartographer — ${shotName}`;
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  stageAndDraw(shot);
} else {
  const loop = (now) => {
    frame(now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
