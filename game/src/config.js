// Starfall Cartographer — the Veridian Reach: constants, the sector map and tuning.
// Every number here is a design decision: distances are fuel, so a route is a choice.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 2600;
export const WORLD_H = 1800;

// Ship and flight tuning. Thrust is strong but fuel is not: a full burn eats
// about 6 fuel a second, and the tank holds 100, so crossing the sector costs
// a real decision and coming home matters.
export const THRUST = 360;
export const MAX_SPEED = 430;
export const DRAG = 0.10;
export const FUEL_MAX = 100;
export const FUEL_BURN = 4.5;
export const HULL_MAX = 100;
export const SCAN_RANGE = 300;
export const SCAN_TIME = 1.4;
export const SCAN_COST = 3;

// The mission clock: one sol is 60 real seconds, the charter ends after 12 sols.
// Charting every site before the clock runs out is a mission complete.
export const SOL_SECONDS = 60;
export const MAX_SOLS = 12;

// A site is a place worth reaching: its position, its look, and what a scan
// of it finds. The find is fixed per site so the map can be learned and the
// route planned; the far sites pay the most.
export const SITES = [
  {
    id: 'aurelia', name: 'Port Aurelia', kind: 'home',
    x: 300, y: 900, radius: 48,
    color: '#4fd8c2', accent: '#bff5e8',
    blurb: 'Home port. Dock here to refuel.',
    find: { title: 'Home port', text: 'Port Aurelia: fuel, repairs and a hot meal.', points: 0, fuel: 0, hull: 0 },
  },
  {
    id: 'veyra', name: 'Veyra', kind: 'ice',
    x: 720, y: 380, radius: 38,
    color: '#9fd8ff', accent: '#e8f6ff',
    blurb: 'Ice world. Glaciers hide clean water.',
    find: { title: 'Water ice', text: 'Veyra: deep glaciers of clean water ice — a future colony drinks here.', points: 40, fuel: 0, hull: 0 },
  },
  {
    id: 'kestrel-rock', name: 'Kestrel Rock', kind: 'rock',
    x: 1080, y: 760, radius: 26,
    color: '#c9a37a', accent: '#f4e2c8',
    blurb: 'A tumbling asteroid, rich in ore.',
    find: { title: 'Ore vein', text: 'Kestrel Rock: a fat vein of nickel-iron, easy to mine.', points: 40, fuel: 0, hull: 0 },
  },
  {
    id: 'hollow-choir', name: 'The Hollow Choir', kind: 'anomaly',
    x: 1480, y: 340, radius: 34,
    color: '#b78cff', accent: '#e6d9ff',
    blurb: 'Something sings in the dark here.',
    find: { title: 'The Choir relic', text: 'The Hollow Choir: a carved stone that hums — and its hum points further out.', points: 80, fuel: 0, hull: 0, reveals: 'far-lantern' },
  },
  {
    id: 'emberfall', name: 'Emberfall', kind: 'volcanic',
    x: 1780, y: 820, radius: 44,
    color: '#ff7a3c', accent: '#ffd9b0',
    blurb: 'A volcanic world. The ground itself burns.',
    find: { title: 'Ion storm', text: 'Emberfall: an ion storm rakes the hull as you scan — the data is worth the scars.', points: 50, fuel: 0, hull: -15 },
  },
  {
    id: 'tidal-gardens', name: 'Tidal Gardens', kind: 'ocean',
    x: 2080, y: 430, radius: 40,
    color: '#3fc9a8', accent: '#c8f7e8',
    blurb: 'An ocean world under a green sun.',
    find: { title: 'Life signs', text: 'Tidal Gardens: plankton blooms the size of seas — the first life in the Reach.', points: 60, fuel: 0, hull: 0 },
  },
  {
    id: 'rust-fields', name: 'Rust Fields', kind: 'derelict',
    x: 920, y: 1280, radius: 30,
    color: '#d97b4f', accent: '#f7c9a8',
    blurb: 'A derelict station, dead for a century.',
    find: { title: 'Derelict cache', text: 'Rust Fields: a sealed tank of fuel and a crate of spare parts, left by someone who never came back.', points: 30, fuel: 25, hull: 10 },
  },
  {
    id: 'pale-door', name: 'The Pale Door', kind: 'anomaly',
    x: 1520, y: 1330, radius: 36,
    color: '#dfe8ff', accent: '#ffffff',
    blurb: 'A doorway that leads nowhere — yet.',
    find: { title: 'Wormhole remnant', text: 'The Pale Door: a collapsed wormhole mouth, still warm. Something passed through here.', points: 70, fuel: 0, hull: 0 },
  },
  {
    id: 'glimmer-deep', name: 'Glimmer Deep', kind: 'gas',
    x: 2120, y: 1180, radius: 54,
    color: '#e8c96a', accent: '#fff3c4',
    blurb: 'A banded gas giant with bright moons.',
    find: { title: 'Helium harvest', text: 'Glimmer Deep: skimming its upper clouds fills the tanks with light gas.', points: 50, fuel: 20, hull: 0 },
  },
  {
    id: 'ossuary', name: 'Ossuary', kind: 'derelict',
    x: 520, y: 1520, radius: 28,
    color: '#cfc4ae', accent: '#f2ecdc',
    blurb: 'A graveyard of dead ships.',
    find: { title: 'Ship graveyard', text: 'Ossuary: forty hulls, picked clean. One still has a working nav core.', points: 60, fuel: 0, hull: 0 },
  },
  {
    id: 'lumen-spire', name: 'Lumen Spire', kind: 'relic',
    x: 2380, y: 900, radius: 30,
    color: '#ffd94f', accent: '#fff8d0',
    blurb: 'A golden spire, older than the stars around it.',
    find: { title: 'The Spire', text: 'Lumen Spire: a structure that should not stand, and does. Charting it is the prize of the Reach.', points: 90, fuel: 0, hull: 0 },
  },
  {
    id: 'far-lantern', name: 'The Far Lantern', kind: 'beacon',
    x: 2470, y: 240, radius: 24, hidden: true,
    color: '#ffffff', accent: '#fffbe8',
    blurb: 'A light at the edge of the chart. Only the Choir knows it.',
    find: { title: 'The Far Lantern', text: 'The Far Lantern: a beacon lit by no one, burning for no one — until now.', points: 120, fuel: 0, hull: 0 },
  },
];

// How many chart points a mission needs to count as a triumph (shown at the end).
export const TRIUMPH_POINTS = 500;
