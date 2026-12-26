// The painted ground: grass, fields, sand, river, lake, roads and plazas,
// rendered once onto an offscreen canvas the size of the world. The live
// frame only blits the visible slice, so the valley can afford detail.

import { LAKE, LANDMARKS, RIVER, RIVER_WIDTH, ROAD_EDGES, WORLD, landmarkById, roadMidpoint } from './world.js';
import { mulberry32, seededPick, seededRange } from './random.js';

function traceRiver(ctx, width, style) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(RIVER[0].x, RIVER[0].y);
  for (let i = 1; i < RIVER.length - 1; i++) {
    const midX = (RIVER[i].x + RIVER[i + 1].x) / 2;
    const midY = (RIVER[i].y + RIVER[i + 1].y) / 2;
    ctx.quadraticCurveTo(RIVER[i].x, RIVER[i].y, midX, midY);
  }
  ctx.lineTo(RIVER[RIVER.length - 1].x, RIVER[RIVER.length - 1].y);
  ctx.stroke();
}

function traceRoad(ctx, from, to, width, style) {
  const a = landmarkById(from);
  const b = landmarkById(to);
  const mid = roadMidpoint(a, b);
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(mid.x, mid.y, b.x, b.y);
  ctx.stroke();
}

function paintGrass(ctx, rng) {
  const base = ctx.createLinearGradient(0, 0, WORLD.width, WORLD.height);
  base.addColorStop(0, '#7fae56');
  base.addColorStop(0.45, '#6da24e');
  base.addColorStop(0.75, '#7cab57');
  base.addColorStop(1, '#679c4b');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Mown patches, meadow drifts and worn earth so no acre reads flat.
  const patchColors = ['#86b95e', '#74a854', '#93c168', '#6b9c4c', '#a9bf6d', '#8fae58'];
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = seededPick(rng, patchColors);
    ctx.globalAlpha = seededRange(rng, 0.12, 0.34);
    const x = rng() * WORLD.width;
    const y = rng() * WORLD.height;
    const rx = seededRange(rng, 26, 150);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * seededRange(rng, 0.35, 0.7), rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Crop fields near the windmill and village, striped like plough lines.
  const fields = [
    { x: 1960, y: 700, w: 380, h: 210, angle: 0.24, color: '#c9a94e' },
    { x: 2380, y: 1080, w: 340, h: 190, angle: -0.18, color: '#b7c25e' },
    { x: 1180, y: 980, w: 320, h: 180, angle: 0.4, color: '#d3b25c' },
    { x: 1620, y: 2050, w: 360, h: 200, angle: -0.3, color: '#aebd5f' },
  ];
  for (const field of fields) {
    ctx.save();
    ctx.translate(field.x, field.y);
    ctx.rotate(field.angle);
    ctx.fillStyle = field.color;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-field.w / 2, -field.h / 2, field.w, field.h);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#7a5c2a';
    for (let x = -field.w / 2; x < field.w / 2; x += 18) ctx.fillRect(x, -field.h / 2, 6, field.h);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function paintWater(ctx, rng) {
  // Sandy shore first, then the lake and river in layered blues.
  ctx.fillStyle = '#e6d29a';
  ctx.beginPath();
  ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx + 46, LAKE.ry + 40, -0.12, 0, Math.PI * 2);
  ctx.fill();
  traceRiver(ctx, RIVER_WIDTH + 42, '#e0cd96');
  const lakeGrad = ctx.createRadialGradient(LAKE.x - 120, LAKE.y - 90, 60, LAKE.x, LAKE.y, LAKE.rx);
  lakeGrad.addColorStop(0, '#5fb6c9');
  lakeGrad.addColorStop(0.6, '#3d93b4');
  lakeGrad.addColorStop(1, '#2c7396');
  ctx.fillStyle = lakeGrad;
  ctx.beginPath();
  ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, -0.12, 0, Math.PI * 2);
  ctx.fill();
  traceRiver(ctx, RIVER_WIDTH, '#4298b8');
  traceRiver(ctx, RIVER_WIDTH * 0.55, '#5cb2c9');
  // Pale current strokes baked into the water.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 90; i++) {
    const t = rng();
    const seg = Math.min(RIVER.length - 2, Math.floor(t * (RIVER.length - 1)));
    const local = t * (RIVER.length - 1) - seg;
    const x = RIVER[seg].x + (RIVER[seg + 1].x - RIVER[seg].x) * local + seededRange(rng, -26, 26);
    const y = RIVER[seg].y + (RIVER[seg + 1].y - RIVER[seg].y) * local + seededRange(rng, -26, 26);
    ctx.beginPath();
    ctx.moveTo(x - 16, y);
    ctx.quadraticCurveTo(x, y - 6, x + 16, y);
    ctx.stroke();
  }
  // Falls pool at the river's head.
  const pool = ctx.createRadialGradient(2760, 620, 10, 2760, 620, 150);
  pool.addColorStop(0, '#a8e2ea');
  pool.addColorStop(1, 'rgba(66,152,184,0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(2760, 640, 170, 120, 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function paintRoadsAndPlazas(ctx, rng) {
  for (const [from, to] of ROAD_EDGES) traceRoad(ctx, from, to, 54, '#a98a5f');
  for (const [from, to] of ROAD_EDGES) traceRoad(ctx, from, to, 42, '#c8ab7c');
  for (const [from, to] of ROAD_EDGES) traceRoad(ctx, from, to, 30, '#d6bd90');
  // Wheel ruts and scattered stones along the travelled surface.
  ctx.fillStyle = 'rgba(120,92,55,0.35)';
  for (let i = 0; i < 1500; i++) {
    const [from, to] = seededPick(rng, ROAD_EDGES);
    const a = landmarkById(from);
    const b = landmarkById(to);
    const t = rng();
    const x = a.x + (b.x - a.x) * t + seededRange(rng, -16, 16);
    const y = a.y + (b.y - a.y) * t + seededRange(rng, -16, 16);
    ctx.beginPath();
    ctx.ellipse(x, y, seededRange(rng, 2, 6), seededRange(rng, 1.5, 4), rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cobble plazas at every landmark so arrivals feel like places.
  for (const place of LANDMARKS) {
    ctx.fillStyle = '#cbb086';
    ctx.beginPath();
    ctx.ellipse(place.x, place.y + 18, 96, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(122,94,58,0.5)';
    ctx.lineWidth = 3;
    for (let ring = 1; ring <= 3; ring++) {
      ctx.beginPath();
      ctx.ellipse(place.x, place.y + 18, 96 - ring * 24, 62 - ring * 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function paintMountains(ctx, rng) {
  // A ring of peaks hems the valley; the north-east ridge is tallest.
  const peaks = [];
  for (let x = -60; x < WORLD.width + 60; x += 150) peaks.push({ x: x + rng() * 60, y: seededRange(rng, -30, 60), s: seededRange(rng, 120, 210) });
  for (let x = -60; x < WORLD.width + 60; x += 170) peaks.push({ x: x + rng() * 60, y: WORLD.height + seededRange(rng, -50, 30), s: seededRange(rng, 110, 190) });
  for (let y = 120; y < WORLD.height - 80; y += 170) peaks.push({ x: seededRange(rng, -50, 30), y, s: seededRange(rng, 110, 190) });
  for (let y = 120; y < WORLD.height - 80; y += 160) peaks.push({ x: WORLD.width + seededRange(rng, -30, 50), y, s: seededRange(rng, 130, 220) });
  for (let i = 0; i < 9; i++) peaks.push({ x: 2820 + rng() * 520, y: 180 + rng() * 320, s: seededRange(rng, 150, 240) });
  peaks.sort((a, b) => a.y - b.y);
  for (const peak of peaks) {
    const grad = ctx.createLinearGradient(peak.x - peak.s, peak.y, peak.x + peak.s, peak.y);
    grad.addColorStop(0, '#5d7d8c');
    grad.addColorStop(0.5, '#84a3ae');
    grad.addColorStop(1, '#4c6a7a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(peak.x - peak.s, peak.y + peak.s * 0.75);
    ctx.lineTo(peak.x, peak.y - peak.s * 0.85);
    ctx.lineTo(peak.x + peak.s, peak.y + peak.s * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.moveTo(peak.x - peak.s * 0.26, peak.y - peak.s * 0.42);
    ctx.lineTo(peak.x, peak.y - peak.s * 0.85);
    ctx.lineTo(peak.x + peak.s * 0.26, peak.y - peak.s * 0.42);
    ctx.lineTo(peak.x + peak.s * 0.1, peak.y - peak.s * 0.52);
    ctx.lineTo(peak.x, peak.y - peak.s * 0.4);
    ctx.lineTo(peak.x - peak.s * 0.12, peak.y - peak.s * 0.54);
    ctx.closePath();
    ctx.fill();
  }
}

// Build the full ground painting once; returns the offscreen canvas.
export function paintTerrain() {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(WORLD.seed ^ 0x9e3779b9);
  paintGrass(ctx, rng);
  paintWater(ctx, rng);
  paintRoadsAndPlazas(ctx, rng);
  paintMountains(ctx, rng);
  return canvas;
}
