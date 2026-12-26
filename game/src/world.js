// The valley of Embervale: one seeded world of named landmarks joined by
// roads, a river you cross at the bridge, and a lake you walk around.
// Everything here is data plus pure geometry — no DOM, so Node can test it.

import { WORLD_SEED, mulberry32, seededPick, seededRange } from './random.js';

export const WORLD = { width: 3400, height: 2500, seed: WORLD_SEED };

export const LANDMARKS = [
  { id: 'harbor', name: 'Ember Harbor', x: 620, y: 1830, icon: '⚓', blurb: 'Fishing boats and the ferry bell' },
  { id: 'market', name: 'Coral Market', x: 1010, y: 1660, icon: '⛺', blurb: 'Striped stalls, spice and rope' },
  { id: 'village', name: 'Pinewatch Village', x: 1520, y: 1240, icon: '⌂', blurb: 'Stone cottages under the pines' },
  { id: 'windmill', name: 'Old Windmill', x: 2160, y: 880, icon: '✦', blurb: 'Its sails still turn for the farms' },
  { id: 'falls', name: 'Crystal Falls', x: 2760, y: 600, icon: '≈', blurb: 'The river is born in white water' },
  { id: 'bell', name: 'Sunken Bell Tower', x: 2560, y: 1760, icon: '♔', blurb: 'Ring it and the valley lights answer' },
  { id: 'lantern', name: 'Sky Lantern Hill', x: 900, y: 600, icon: '☀', blurb: 'Lanterns rise here at dusk' },
  { id: 'arch', name: 'Stone Arch', x: 1860, y: 1920, icon: '∩', blurb: 'The old road gate of the south' },
];

export function landmarkById(id) {
  return LANDMARKS.find((place) => place.id === id);
}

// Road graph: edges between landmarks. The dotted route on the map and in
// the world is a shortest path across this graph, so it follows real roads.
export const ROAD_EDGES = [
  ['harbor', 'market'], ['market', 'village'], ['market', 'arch'],
  ['village', 'windmill'], ['village', 'lantern'], ['village', 'arch'],
  ['windmill', 'falls'], ['windmill', 'bell'], ['arch', 'bell'],
  ['lantern', 'harbor'], ['falls', 'bell'],
];

// The river runs from Crystal Falls down to the harbor lake.
export const RIVER = [
  { x: 2760, y: 640 }, { x: 2480, y: 900 }, { x: 2180, y: 1120 },
  { x: 1880, y: 1330 }, { x: 1600, y: 1470 }, { x: 1300, y: 1640 },
  { x: 1020, y: 1830 }, { x: 760, y: 2010 },
];
export const RIVER_WIDTH = 96;
export const LAKE = { x: 430, y: 2160, rx: 560, ry: 340 };
// The one dry crossing: the plank bridge on the market–village road.
export const BRIDGE = { x: 1270, y: 1505, w: 240, h: 120, angle: -0.72 };

export const PLAYER_START = { x: 660, y: 1905 };
export const BUGGY_START = { x: 790, y: 1815, angle: -0.5 };

export const NPCS = [
  { name: 'Mira', role: 'Harbor keeper', home: 'harbor', dx: 40, dy: 55, coat: '#c94f4f', lines: [
    'The Sunken Bell has slept for nine winters. Ring it, and every lantern in Embervale answers.',
    'First, gather five ember shards — they fell along the roads last storm.',
    'Take my dune buggy. She drinks sunlight and complains on hills.'] },
  { name: 'Tobin', role: 'Spice trader', home: 'market', dx: -60, dy: 30, coat: '#e08a2e', lines: [
    'Smoked paprika! River salt! A map drawn from memory, mostly true!',
    'The bridge planks sing when a buggy crosses. Mind the third one.'] },
  { name: 'Sana', role: 'Pinewatch baker', home: 'village', dx: 55, dy: 45, coat: '#7a9e43', lines: [
    'Bread is out at dawn. Follow your nose from the Stone Arch.',
    'Shards glow warmer the closer you get. Like coals remembering fire.'] },
  { name: 'Old Bram', role: 'Miller', home: 'windmill', dx: -45, dy: 70, coat: '#5b7fa6', lines: [
    'Wind from the falls today. The sails will earn their keep.',
    'From my hill you can see the bell tower and the whole south road.'] },
  { name: 'Wren', role: 'Falls diver', home: 'falls', dx: -70, dy: 85, coat: '#3fa7a0', lines: [
    'The pool under the falls is deep and kind. Mind the current.',
    'I found an ember shard in the shallows once. It hummed in my pocket.'] },
  { name: 'Keeper Ilo', role: 'Bell keeper', home: 'bell', dx: -118, dy: 96, coat: '#8a6fc9', lines: [
    'You came the whole valley. The rope is yours, traveller.',
    'When the bell speaks, watch Sky Lantern Hill. They always answer.'] },
];

// Five ember shards for the second task, each near a different landmark so
// collecting them teaches the map.
export const SHARDS = [
  { x: 1120, y: 1580, near: 'Coral Market' },
  { x: 1430, y: 1130, near: 'Pinewatch Village' },
  { x: 980, y: 700, near: 'Sky Lantern Hill' },
  { x: 2240, y: 980, near: 'Old Windmill' },
  { x: 1930, y: 1820, near: 'Stone Arch' },
];

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function distanceToSegment(p, a, b) {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

export function distanceToRoad(p) {
  let best = Infinity;
  for (const [from, to] of ROAD_EDGES) {
    const a = landmarkById(from);
    const b = landmarkById(to);
    // Roads bow gently through a midpoint so they read as travelled paths.
    const mid = roadMidpoint(a, b);
    best = Math.min(best, distanceToSegment(p, a, mid), distanceToSegment(p, mid, b));
  }
  return best;
}

export function roadMidpoint(a, b) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const bow = ((a.x * 7 + b.y * 13) % 90) - 45;
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: mx + (-(b.y - a.y) / len) * bow, y: my + ((b.x - a.x) / len) * bow };
}

export function isInLake(p, shrink = 0) {
  const dx = (p.x - LAKE.x) / (LAKE.rx - shrink);
  const dy = (p.y - LAKE.y) / (LAKE.ry - shrink);
  return dx * dx + dy * dy < 1;
}

export function isInRiver(p, shrink = 0) {
  for (let i = 0; i < RIVER.length - 1; i++) {
    if (distanceToSegment(p, RIVER[i], RIVER[i + 1]) < RIVER_WIDTH / 2 - shrink) return true;
  }
  return false;
}

export function isOnBridge(p) {
  const dx = p.x - BRIDGE.x;
  const dy = p.y - BRIDGE.y;
  const cos = Math.cos(-BRIDGE.angle);
  const sin = Math.sin(-BRIDGE.angle);
  const localX = dx * cos - dy * sin;
  const localY = dx * sin + dy * cos;
  return Math.abs(localX) < BRIDGE.w / 2 && Math.abs(localY) < BRIDGE.h / 2;
}

export function isWater(p) {
  return (isInLake(p, 6) || isInRiver(p, 4)) && !isOnBridge(p);
}

// Shortest road route from anywhere to a landmark, for the dotted guide.
export function routeTo(fromPoint, targetId) {
  const nodes = new Map(LANDMARKS.map((place) => [place.id, place]));
  const cost = new Map(LANDMARKS.map((place) => [place.id, Infinity]));
  const cameFrom = new Map();
  let startId = null;
  let startCost = Infinity;
  for (const place of LANDMARKS) {
    const d = distance(fromPoint, place);
    if (d < startCost) { startCost = d; startId = place.id; }
  }
  cost.set(startId, startCost);
  const open = new Set(LANDMARKS.map((place) => place.id));
  while (open.size > 0) {
    let current = null;
    let best = Infinity;
    for (const id of open) if (cost.get(id) < best) { best = cost.get(id); current = id; }
    if (current === null) break;
    open.delete(current);
    if (current === targetId) break;
    for (const [a, b] of ROAD_EDGES) {
      const next = a === current ? b : b === current ? a : null;
      if (!next || !open.has(next)) continue;
      const step = distance(nodes.get(current), nodes.get(next));
      if (cost.get(current) + step < cost.get(next)) {
        cost.set(next, cost.get(current) + step);
        cameFrom.set(next, current);
      }
    }
  }
  const chain = [];
  let cursor = targetId;
  while (cursor) {
    chain.unshift(nodes.get(cursor));
    if (cursor === startId) break;
    cursor = cameFrom.get(cursor);
  }
  const points = [{ x: fromPoint.x, y: fromPoint.y }];
  for (let i = 0; i < chain.length; i++) {
    if (i > 0) points.push(roadMidpoint(chain[i - 1], chain[i]));
    points.push({ x: chain[i].x, y: chain[i].y });
  }
  return points;
}

// ---- Seeded scenery -------------------------------------------------------

const ROOF_COLORS = ['#b5523c', '#96503a', '#c46a45', '#7d5a8c', '#4f7d8c', '#a8763e'];
const WALL_COLORS = ['#f0e2c8', '#e8d3ae', '#f4ead6', '#dfc9a3', '#ead9c0'];

function scatterBuildings(rng) {
  const buildings = [];
  const clusters = [
    { id: 'harbor', count: 7, radius: 190 }, { id: 'market', count: 6, radius: 170 },
    { id: 'village', count: 10, radius: 230 }, { id: 'lantern', count: 3, radius: 130 },
    { id: 'arch', count: 3, radius: 140 }, { id: 'bell', count: 2, radius: 150 },
  ];
  for (const cluster of clusters) {
    const center = landmarkById(cluster.id);
    let placed = 0;
    let tries = 0;
    while (placed < cluster.count && tries < 300) {
      tries++;
      const angle = rng() * Math.PI * 2;
      const radius = 80 + rng() * cluster.radius;
      const candidate = {
        x: center.x + Math.cos(angle) * radius,
        y: center.y + Math.sin(angle) * radius * 0.78,
        w: seededRange(rng, 64, 118),
        d: seededRange(rng, 52, 84),
        h: seededRange(rng, 34, 72),
        roof: seededPick(rng, ROOF_COLORS),
        wall: seededPick(rng, WALL_COLORS),
        chimney: rng() < 0.55,
        awning: cluster.id === 'market' || rng() < 0.25,
      };
      if (isWater(candidate) || distanceToRoad(candidate) < 78) continue;
      if (buildings.some((other) => distance(other, candidate) < 128)) continue;
      if (distance(candidate, PLAYER_START) < 150) continue;
      buildings.push(candidate);
      placed++;
    }
  }
  return buildings;
}

function scatterTrees(rng, buildings) {
  const trees = [];
  let tries = 0;
  while (trees.length < 520 && tries < 9000) {
    tries++;
    const candidate = {
      x: seededRange(rng, 70, WORLD.width - 70),
      y: seededRange(rng, 70, WORLD.height - 70),
      size: seededRange(rng, 0.75, 1.5),
      pine: rng() < 0.52,
      tint: rng(),
    };
    if (isWater(candidate) || distanceToRoad(candidate) < 52) continue;
    if (buildings.some((b) => Math.abs(b.x - candidate.x) < b.w / 2 + 34 && Math.abs(b.y - candidate.y) < b.d / 2 + 34)) continue;
    if (LANDMARKS.some((place) => distance(place, candidate) < 92)) continue;
    if (distance(candidate, PLAYER_START) < 110 || distance(candidate, BUGGY_START) < 90) continue;
    trees.push(candidate);
  }
  return trees;
}

function scatterProps(rng) {
  const rocks = [];
  const flowers = [];
  const lamps = [];
  for (let i = 0; i < 130; i++) {
    const rock = { x: seededRange(rng, 60, WORLD.width - 60), y: seededRange(rng, 60, WORLD.height - 60), size: seededRange(rng, 8, 26), seed: rng() };
    if (!isWater(rock) && distanceToRoad(rock) > 34) rocks.push(rock);
  }
  for (let i = 0; i < 900; i++) {
    const flower = { x: seededRange(rng, 40, WORLD.width - 40), y: seededRange(rng, 40, WORLD.height - 40), hue: rng() };
    if (!isWater(flower)) flowers.push(flower);
  }
  // Lantern posts line the roads, so night driving has a lit thread to follow.
  for (const [from, to] of ROAD_EDGES) {
    const a = landmarkById(from);
    const b = landmarkById(to);
    const mid = roadMidpoint(a, b);
    const steps = Math.floor(distance(a, b) / 230);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const curve = t < 0.5
        ? { x: a.x + (mid.x - a.x) * t * 2, y: a.y + (mid.y - a.y) * t * 2 }
        : { x: mid.x + (b.x - mid.x) * (t - 0.5) * 2, y: mid.y + (b.y - mid.y) * (t - 0.5) * 2 };
      lamps.push({ x: curve.x + 34, y: curve.y - 26 });
    }
  }
  for (const place of LANDMARKS) {
    lamps.push({ x: place.x - 58, y: place.y + 42 });
    lamps.push({ x: place.x + 58, y: place.y + 42 });
  }
  return { rocks, flowers, lamps };
}

// The whole valley, grown once from the seed. Pure and DOM-free.
export function growWorld(seed = WORLD_SEED) {
  const rng = mulberry32(seed);
  const buildings = scatterBuildings(rng);
  const trees = scatterTrees(rng, buildings);
  const props = scatterProps(rng);
  return { buildings, trees, ...props };
}
