// Embervale — The Sunken Bell. An original open world you cross on foot or
// by dune buggy: hear Mira at the harbor, gather five ember shards along
// the roads, drive to the Sunken Bell Tower, and ring the bell so every
// lantern in the valley answers. Keyboard and mouse, no network, one seed.

import { BUGGY_START, LANDMARKS, NPCS, PLAYER_START, SHARDS, WORLD, growWorld, isWater, landmarkById, routeTo } from './world.js';
import { paintTerrain } from './terrain.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { ValleyAudio } from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const view = { width: 1280, height: 720 };
const scenery = growWorld();
const terrain = paintTerrain();
const audio = new ValleyAudio();
const keys = new Set();

function freshState() {
  return {
    player: { x: PLAYER_START.x, y: PLAYER_START.y, angle: -Math.PI / 2, walkPhase: 0, moving: false, inVehicle: false },
    buggy: { x: BUGGY_START.x, y: BUGGY_START.y, angle: BUGGY_START.angle, speed: 0, wheelSpin: 0, occupied: false },
    npcs: NPCS.map((def, i) => {
      const home = landmarkById(def.home);
      return { ...def, homeX: home.x + def.dx, homeY: home.y + def.dy, x: home.x + def.dx, y: home.y + def.dy, angle: 0, walkPhase: i * 1.7, moving: false, lineIndex: 0, phase: i * 2.39 };
    }),
    cam: { x: PLAYER_START.x, y: PLAYER_START.y - 40, zoom: 0.92 },
    stage: 0,
    shardsTaken: SHARDS.map(() => false),
    discovered: new Set(['harbor']),
    objective: null,
    route: [],
    waypoint: null,
    prompt: null,
    dialogue: null,
    toast: null,
    overlay: null,
    timeOfDay: 0.37,
    weather: 'clear',
    weatherTimer: 75,
    bellRung: false,
    particles: [],
    elapsed: 0,
    routeTimer: 0,
  };
}

let state = freshState();

const QUESTS = [
  { title: '1 · Hear the Harbor Keeper', detail: 'Find Mira at Ember Harbor and press E to hear why the bell must ring.' },
  { title: '2 · Gather the Ember Shards', detail: 'Five shards fell along the roads. Follow the gold route — they glow warmer up close.' },
  { title: '3 · Drive to the Sunken Bell', detail: 'Climb into Mira’s dune buggy (E) and drive the south road to the Sunken Bell Tower.' },
  { title: '4 · Ring the Sunken Bell', detail: 'Stand by the rope at the tower and press E. Watch Sky Lantern Hill answer.' },
  { title: '✦ Embervale Is Lit', detail: 'The bell has spoken. Cross the valley freely — every road, shore and hill is yours.' },
];

function shardCount() {
  return state.shardsTaken.filter(Boolean).length;
}

function nearestShard() {
  let best = null;
  let bestDist = Infinity;
  SHARDS.forEach((shard, i) => {
    if (state.shardsTaken[i]) return;
    const dist = Math.hypot(shard.x - state.player.x, shard.y - state.player.y);
    if (dist < bestDist) { bestDist = dist; best = shard; }
  });
  return best;
}

function refreshObjective() {
  const mira = state.npcs[0];
  if (state.stage === 0) {
    state.objective = { x: mira.x, y: mira.y, label: 'Mira · Ember Harbor', landmarkId: 'harbor' };
  } else if (state.stage === 1) {
    const shard = nearestShard();
    state.objective = shard ? { x: shard.x, y: shard.y, label: `Ember shard · ${shard.near}`, landmarkId: nearestLandmarkId(shard) } : null;
  } else if (state.stage === 2 || state.stage === 3) {
    const bell = landmarkById('bell');
    state.objective = { x: bell.x, y: bell.y, label: 'Sunken Bell Tower', landmarkId: 'bell' };
  } else {
    const hill = landmarkById('lantern');
    state.objective = { x: hill.x, y: hill.y, label: 'Sky Lantern Hill', landmarkId: 'lantern' };
  }
  const totals = [1, 5, 1, 1, 1];
  const progress = [0, shardCount(), state.player.inVehicle ? 1 : 0, state.bellRung ? 1 : 0, 1][state.stage];
  state.quest = { ...QUESTS[state.stage], progress, total: totals[state.stage] };
  refreshRoute();
}

function nearestLandmarkId(point) {
  let best = LANDMARKS[0];
  let bestDist = Infinity;
  for (const place of LANDMARKS) {
    const dist = Math.hypot(place.x - point.x, place.y - point.y);
    if (dist < bestDist) { bestDist = dist; best = place; }
  }
  return best.id;
}

function refreshRoute() {
  const traveller = state.player.inVehicle ? state.buggy : state.player;
  if (state.waypoint) {
    const points = routeTo(traveller, nearestLandmarkId(state.waypoint));
    points.push({ x: state.waypoint.x, y: state.waypoint.y });
    state.route = points;
  } else if (state.objective) {
    const points = routeTo(traveller, state.objective.landmarkId);
    points.push({ x: state.objective.x, y: state.objective.y });
    state.route = points;
  } else {
    state.route = [];
  }
}

function toast(text, now, seconds = 3.4) {
  state.toast = { text, until: now + seconds * 1000 };
}

function advanceStage(now, message) {
  state.stage = Math.min(4, state.stage + 1);
  audio.questDone();
  toast(message, now, 4.2);
  refreshObjective();
}

// ---- Collision: water, buildings, trees and the great landmarks ---------

function blockedAt(x, y, radius) {
  if (x < 80 || y < 90 || x > WORLD.width - 80 || y > WORLD.height - 80) return true;
  if (isWater({ x, y })) return true;
  for (const building of scenery.buildings) {
    if (Math.abs(x - building.x) < building.w / 2 + radius && y > building.y - building.d / 2 - radius && y < building.y + building.d / 2 + radius) return true;
  }
  for (const tree of scenery.trees) {
    const dx = x - tree.x;
    const dy = y - tree.y;
    if (dx * dx + dy * dy < (13 * tree.size + radius) ** 2) return true;
  }
  const solids = [
    { ...landmarkById('bell'), r: 58 }, { ...landmarkById('windmill'), r: 52 },
    { x: landmarkById('arch').x - 70, y: landmarkById('arch').y, r: 30 },
    { x: landmarkById('arch').x + 70, y: landmarkById('arch').y, r: 30 },
    { x: landmarkById('falls').x, y: landmarkById('falls').y - 60, r: 95 },
  ];
  for (const solid of solids) {
    const dx = x - solid.x;
    const dy = y - solid.y;
    if (dx * dx + dy * dy < (solid.r + radius) ** 2) return true;
  }
  return false;
}

function moveWithCollision(body, dx, dy, radius) {
  let moved = false;
  if (!blockedAt(body.x + dx, body.y, radius)) { body.x += dx; moved = true; }
  if (!blockedAt(body.x, body.y + dy, radius)) { body.y += dy; moved = true; }
  return moved;
}

// ---- Update ----------------------------------------------------------------

function updatePlayer(dt) {
  const player = state.player;
  let mx = 0;
  let my = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
  player.moving = mx !== 0 || my !== 0;
  if (!player.moving) return;
  const length = Math.hypot(mx, my);
  const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 305 : 188;
  player.angle = Math.atan2(my, mx);
  player.walkPhase += dt * (speed > 250 ? 13 : 9.5);
  moveWithCollision(player, (mx / length) * speed * dt, (my / length) * speed * dt, 13);
}

function updateBuggy(dt, now) {
  const buggy = state.buggy;
  const throttle = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const steer = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  buggy.speed += throttle * 340 * dt;
  buggy.speed -= buggy.speed * (throttle === 0 ? 0.85 : 0.32) * dt;
  buggy.speed = Math.max(-150, Math.min(452, buggy.speed));
  if (Math.abs(buggy.speed) > 4) {
    buggy.angle += steer * 1.85 * dt * Math.sign(buggy.speed) * Math.min(1, Math.abs(buggy.speed) / 190);
  }
  const dx = Math.cos(buggy.angle) * buggy.speed * dt;
  const dy = Math.sin(buggy.angle) * buggy.speed * dt;
  if (!moveWithCollision(buggy, dx, dy, 30)) buggy.speed *= 0.35;
  buggy.wheelSpin += (buggy.speed * dt) / 15;
  state.player.x = buggy.x;
  state.player.y = buggy.y;
  state.player.angle = buggy.angle;
  state.player.moving = Math.abs(buggy.speed) > 12;
  if (Math.abs(buggy.speed) > 130 && Math.random() < 0.75) {
    state.particles.push({
      x: buggy.x - Math.cos(buggy.angle) * 46 + (Math.random() - 0.5) * 26,
      y: buggy.y - Math.sin(buggy.angle) * 46 + (Math.random() - 0.5) * 26,
      size: 5 + Math.random() * 9, life: 0.85, maxLife: 0.85, color: '#d9c49a',
    });
  }
  audio.setEngine(true, Math.abs(buggy.speed) / 452);
  void now;
}

function updateNpcs(dt) {
  for (const npc of state.npcs) {
    const t = state.elapsed * 0.14 + npc.phase;
    const targetX = npc.homeX + Math.sin(t) * 56;
    const targetY = npc.homeY + Math.cos(t * 0.83) * 34;
    const dx = targetX - npc.x;
    const dy = targetY - npc.y;
    const dist = Math.hypot(dx, dy);
    npc.moving = dist > 4 && !state.dialogue;
    if (npc.moving) {
      npc.angle = Math.atan2(dy, dx);
      npc.x += (dx / dist) * Math.min(dist, 34 * dt);
      npc.y += (dy / dist) * Math.min(dist, 34 * dt);
      npc.walkPhase += dt * 6.5;
    }
  }
}

function updateWorld(dt, now) {
  state.elapsed += dt;
  state.timeOfDay = (state.timeOfDay + dt / 360) % 1;
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    state.weather = state.weather === 'clear' ? 'cloudy' : state.weather === 'cloudy' ? 'rain' : 'clear';
    state.weatherTimer = state.weather === 'clear' ? 80 : state.weather === 'cloudy' ? 38 : 42;
    if (state.weather === 'rain') toast('🌧 Rain sweeps the valley', now, 2.6);
  }
  for (const particle of state.particles) {
    particle.life -= dt;
    particle.y -= 14 * dt;
    particle.size += 7 * dt;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);

  // Shard pickup by walking (or rolling) over the glow.
  SHARDS.forEach((shard, i) => {
    if (state.shardsTaken[i]) return;
    if (Math.hypot(shard.x - state.player.x, shard.y - state.player.y) < 46) {
      state.shardsTaken[i] = true;
      audio.pickup();
      for (let spark = 0; spark < 16; spark++) {
        state.particles.push({
          x: shard.x + (Math.random() - 0.5) * 44, y: shard.y - Math.random() * 44,
          size: 3 + Math.random() * 5, life: 0.9, maxLife: 0.9, color: '#ffb35c',
        });
      }
      if (state.stage === 1 && shardCount() >= 5) {
        advanceStage(now, '✦ All five ember shards gathered!');
      } else {
        toast(`◆ Ember shard gathered — ${shardCount()} of 5`, now, 2.8);
        refreshObjective();
      }
    }
  });

  // Landmark discovery.
  for (const place of LANDMARKS) {
    if (state.discovered.has(place.id)) continue;
    if (Math.hypot(place.x - state.player.x, place.y - state.player.y) < 270) {
      state.discovered.add(place.id);
      toast(`${place.icon} Discovered ${place.name} — ${place.blurb}`, now, 3.8);
    }
  }

  // Arriving at the bell tower by buggy completes the drive.
  const bell = landmarkById('bell');
  const bellDist = Math.hypot(bell.x - state.player.x, bell.y - state.player.y);
  if (state.stage === 2 && bellDist < 210) {
    if (state.player.inVehicle) {
      advanceStage(now, '♔ You reached the Sunken Bell Tower!');
    } else if (!state.toast || now > state.toast.until) {
      toast('The rope waits — but Mira asked you to arrive by buggy.', now, 3);
    }
  }

  state.routeTimer -= dt;
  if (state.routeTimer <= 0) {
    state.routeTimer = 0.6;
    refreshObjective();
  }
  updatePrompt();
}

function nearestNpc(maxDist = 92) {
  let best = null;
  let bestDist = maxDist;
  for (const npc of state.npcs) {
    const dist = Math.hypot(npc.x - state.player.x, npc.y - state.player.y);
    if (dist < bestDist) { bestDist = dist; best = npc; }
  }
  return best;
}

function updatePrompt() {
  const bell = landmarkById('bell');
  const bellDist = Math.hypot(bell.x - state.player.x, bell.y - state.player.y);
  if (state.dialogue) { state.prompt = null; return; }
  if (state.player.inVehicle) {
    state.prompt = Math.abs(state.buggy.speed) < 60 ? 'E — step out of the buggy' : null;
    return;
  }
  if (state.stage === 3 && bellDist < 190) {
    state.prompt = 'E — ring the Sunken Bell ♔';
    return;
  }
  const npc = nearestNpc();
  if (npc) {
    state.prompt = `E — talk to ${npc.name}, ${npc.role.toLowerCase()}`;
    return;
  }
  const buggyDist = Math.hypot(state.buggy.x - state.player.x, state.buggy.y - state.player.y);
  state.prompt = buggyDist < 104 ? 'E — climb into the dune buggy' : null;
}

function interact(now) {
  audio.ensureStarted();
  if (state.dialogue) {
    const npc = state.dialogue.npc;
    npc.lineIndex = (npc.lineIndex + 1) % npc.lines.length;
    if (state.dialogue.firstTalk) {
      state.dialogue = null;
      if (state.stage === 0) advanceStage(now, '✦ Mira trusts you with the bell — gather the shards!');
      return;
    }
    state.dialogue = { npc, name: npc.name, role: npc.role, text: npc.lines[npc.lineIndex], firstTalk: false };
    audio.talk();
    return;
  }
  const bell = landmarkById('bell');
  if (!state.player.inVehicle && state.stage === 3 && Math.hypot(bell.x - state.player.x, bell.y - state.player.y) < 190) {
    state.bellRung = true;
    state.stage = 4;
    state.overlay = 'win';
    audio.bell();
    setTimeout(() => audio.bell(), 1400);
    toast('♔ The Sunken Bell rings across Embervale!', now, 5);
    refreshObjective();
    return;
  }
  if (state.player.inVehicle) {
    if (Math.abs(state.buggy.speed) < 70) {
      state.player.inVehicle = false;
      state.buggy.occupied = false;
      state.buggy.speed = 0;
      state.player.x = state.buggy.x + Math.cos(state.buggy.angle + Math.PI / 2) * 52;
      state.player.y = state.buggy.y + Math.sin(state.buggy.angle + Math.PI / 2) * 52;
      audio.setEngine(false, 0);
      refreshObjective();
    }
    return;
  }
  const npc = nearestNpc();
  if (npc) {
    const firstTalk = state.stage === 0 && npc.name === 'Mira';
    state.dialogue = { npc, name: npc.name, role: npc.role, text: npc.lines[npc.lineIndex], firstTalk };
    audio.talk();
    return;
  }
  const buggyDist = Math.hypot(state.buggy.x - state.player.x, state.buggy.y - state.player.y);
  if (buggyDist < 104) {
    state.player.inVehicle = true;
    state.buggy.occupied = true;
    state.player.x = state.buggy.x;
    state.player.y = state.buggy.y;
    toast('🏎 Dune buggy — W/S drive, A/D steer, E step out', now, 3.2);
    refreshObjective();
  }
}

// ---- Input -----------------------------------------------------------------

window.addEventListener('keydown', (event) => {
  audio.ensureStarted();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  if (event.repeat) return;
  keys.add(event.code);
  const now = performance.now();
  if (event.code === 'KeyE' && !state.overlay) interact(now);
  if (event.code === 'KeyM') state.overlay = state.overlay === 'map' ? null : 'map';
  if (event.code === 'KeyH') state.overlay = state.overlay === 'help' ? null : 'help';
  if (event.code === 'KeyP') state.overlay = state.overlay === 'pause' ? null : 'pause';
  if (event.code === 'Escape') state.overlay = null;
  if (event.code === 'KeyT') {
    state.timeOfDay = (state.timeOfDay + 2 / 24) % 1;
    toast(`🕰 Time passes…`, now, 1.8);
  }
  if (event.code === 'KeyR') {
    state.weather = state.weather === 'rain' ? 'clear' : 'rain';
    state.weatherTimer = 60;
    toast(state.weather === 'rain' ? '🌧 Rain called over the valley' : '☀ Skies clear', now, 2.2);
  }
  if (event.code === 'KeyN') {
    toast(audio.toggleMute() ? '🔇 Sound off' : '🔊 Sound on', now, 1.8);
  }
  if (event.code === 'Enter' && state.overlay === 'win') {
    state = freshState();
    refreshObjective();
    toast('✦ A new crossing begins at Ember Harbor', now, 3.4);
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());

canvas.addEventListener('pointerdown', (event) => {
  audio.ensureStarted();
  if (state.overlay) return;
  const rect = canvas.getBoundingClientRect();
  const screenX = (event.clientX - rect.left) * (view.width / rect.width);
  const screenY = (event.clientY - rect.top) * (view.height / rect.height);
  const worldX = state.cam.x + (screenX - view.width / 2) / state.cam.zoom;
  const worldY = state.cam.y + (screenY - view.height / 2) / state.cam.zoom;
  state.waypoint = {
    x: Math.max(80, Math.min(WORLD.width - 80, worldX)),
    y: Math.max(90, Math.min(WORLD.height - 80, worldY)),
  };
  toast('⚑ Waypoint planted — gold route updated (click again to move it)', performance.now(), 2.4);
  refreshRoute();
});
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  state.cam.zoom = Math.max(0.46, Math.min(1.65, state.cam.zoom * (event.deltaY < 0 ? 1.1 : 0.91)));
}, { passive: false });

function resize() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  view.width = window.innerWidth;
  view.height = window.innerHeight;
  canvas.width = Math.floor(view.width * dpr);
  canvas.height = Math.floor(view.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---- Screenshot poses: real states of the same game, for the dossier ------

function applyShotPose(name) {
  const now = performance.now();
  if (name === 'cover') {
    state.stage = 1;
    state.shardsTaken = [true, true, false, false, false];
    state.discovered = new Set(['harbor', 'market', 'village', 'lantern']);
    state.player.x = 1335; state.player.y = 1372; state.player.angle = -0.7;
    state.buggy.x = 1436; state.buggy.y = 1438; state.buggy.angle = -0.55;
    state.cam = { x: 1560, y: 1245, zoom: 0.6 };
    state.timeOfDay = 0.4;
    state.elapsed = 214;
    toast('⌂ Pinewatch Village — the road east climbs to the Old Windmill', now, 60);
  } else if (name === 'quest') {
    state.stage = 1;
    state.shardsTaken = [true, false, false, false, false];
    state.discovered = new Set(['harbor', 'market']);
    const mira = state.npcs[0];
    mira.x = mira.homeX; mira.y = mira.homeY;
    state.player.x = mira.x + 58; state.player.y = mira.y + 30; state.player.angle = Math.PI;
    state.cam = { x: state.player.x - 30, y: state.player.y - 46, zoom: 1.08 };
    state.timeOfDay = 0.36;
    state.elapsed = 96;
    state.dialogue = { npc: mira, name: mira.name, role: mira.role, text: mira.lines[1], firstTalk: false };
  } else if (name === 'drive') {
    state.stage = 2;
    state.shardsTaken = [true, true, true, true, true];
    state.discovered = new Set(['harbor', 'market', 'village', 'lantern', 'windmill', 'arch']);
    state.buggy.x = 2215; state.buggy.y = 1852; state.buggy.angle = -0.13;
    state.buggy.speed = 428; state.buggy.occupied = true; state.buggy.wheelSpin = 2.4;
    state.player.x = state.buggy.x; state.player.y = state.buggy.y;
    state.player.angle = state.buggy.angle; state.player.inVehicle = true; state.player.moving = true;
    state.cam = { x: state.buggy.x + 90, y: state.buggy.y - 40, zoom: 0.92 };
    state.timeOfDay = 0.735;
    state.elapsed = 486;
    for (let i = 0; i < 22; i++) {
      state.particles.push({
        x: state.buggy.x - 50 - i * 13, y: state.buggy.y + Math.sin(i * 1.8) * 20,
        size: 6 + i * 0.7, life: 0.9 - i * 0.03, maxLife: 0.9, color: '#d9c49a',
      });
    }
    toast('🏎 South road — the Sunken Bell Tower ahead', now, 60);
  } else if (name === 'night') {
    state.stage = 3;
    state.shardsTaken = [true, true, true, true, true];
    state.discovered = new Set(LANDMARKS.map((place) => place.id));
    const bell = landmarkById('bell');
    state.buggy.x = bell.x - 150; state.buggy.y = bell.y + 118; state.buggy.angle = -0.4;
    state.player.x = bell.x - 52; state.player.y = bell.y + 136; state.player.angle = -0.9;
    const keeper = state.npcs[5];
    keeper.x = keeper.homeX; keeper.y = keeper.homeY;
    state.cam = { x: bell.x + 10, y: bell.y - 52, zoom: 0.95 };
    state.timeOfDay = 0.855;
    state.elapsed = 642;
    toast('♔ Night at the Sunken Bell Tower — the rope is yours', now, 60);
  }
  refreshObjective();
  updatePrompt();
}

const params = new URLSearchParams(window.location.search);
const shotPose = params.get('shot');
if (shotPose) applyShotPose(shotPose);
else refreshObjective();

// ---- Main loop ---------------------------------------------------------------

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const frozen = Boolean(shotPose) || state.overlay === 'help' || state.overlay === 'pause' || state.overlay === 'map';
  if (!frozen) {
    if (state.player.inVehicle) updateBuggy(dt, now);
    else {
      updatePlayer(dt);
      audio.setEngine(false, 0);
    }
    updateNpcs(dt);
    updateWorld(dt, now);
    const focus = state.player.inVehicle ? state.buggy : state.player;
    if (!shotPose) {
      state.cam.x += (focus.x - state.cam.x) * Math.min(1, dt * 4.2);
      state.cam.y += (focus.y - 30 - state.cam.y) * Math.min(1, dt * 4.2);
    }
  }
  drawScene(ctx, view, state, terrain, scenery, now);
  drawHud(ctx, view, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
