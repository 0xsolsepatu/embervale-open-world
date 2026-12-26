// The traveller's overlay: quest journal, minimap with the dotted road
// route, compass and clock, dialogue, and the full valley map. Everything
// is drawn on the same canvas so screenshots show the whole interface.

import { LAKE, LANDMARKS, RIVER, ROAD_EDGES, SHARDS, WORLD, landmarkById, roadMidpoint } from './world.js';

const INK = '#fff3d6';
const PANEL = 'rgba(22,34,42,0.82)';
const GOLD = '#ffd166';

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = PANEL;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cursorY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cursorY);
  return cursorY;
}

export function clockLabel(timeOfDay) {
  const hours = Math.floor(timeOfDay * 24);
  const minutes = Math.floor((timeOfDay * 24 - hours) * 60);
  const phase = hours < 5 ? 'Night' : hours < 8 ? 'Dawn' : hours < 12 ? 'Morning'
    : hours < 17 ? 'Afternoon' : hours < 20 ? 'Dusk' : 'Night';
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} · ${phase}`;
}

function drawQuestJournal(ctx, state) {
  const quest = state.quest;
  panel(ctx, 16, 16, 348, 148);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('✦ EMBERVALE — THE SUNKEN BELL', 32, 42);
  ctx.fillStyle = INK;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(quest.title, 32, 70);
  ctx.font = '14.5px Georgia, serif';
  ctx.fillStyle = '#e8ddc2';
  wrapText(ctx, quest.detail, 32, 93, 316, 19);
  // Progress bar with the task count.
  const barY = 138;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(32, barY, 236, 11, 5);
  ctx.fill();
  const ratio = quest.total > 0 ? Math.min(1, quest.progress / quest.total) : 0;
  if (ratio > 0) {
    const grad = ctx.createLinearGradient(32, 0, 268, 0);
    grad.addColorStop(0, '#f28c3c');
    grad.addColorStop(1, GOLD);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(32, barY, Math.max(11, 236 * ratio), 11, 5);
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText(`${quest.progress} / ${quest.total}`, 280, barY + 10);
  if (state.objective) {
    const dist = Math.round(Math.hypot(state.objective.x - state.player.x, state.objective.y - state.player.y) / 10);
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = '#bfe3d8';
    ctx.fillText(`◆ ${state.objective.label} · ${dist} m`, 32, 126);
  }
}

function drawShardPouch(ctx, state, view) {
  const x = 16;
  const y = view.height - 96;
  panel(ctx, x, y, 196, 46, 12);
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.fillText('Ember shards', x + 14, y + 28);
  for (let i = 0; i < SHARDS.length; i++) {
    const cx = x + 112 + i * 16;
    const cy = y + 22;
    ctx.fillStyle = state.shardsTaken[i] ? '#f28c3c' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 9);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx, cy + 9);
    ctx.lineTo(cx - 6, cy);
    ctx.closePath();
    ctx.fill();
  }
}

function mapTransform(rect) {
  const scale = Math.min(rect.w / WORLD.width, rect.h / WORLD.height);
  const offsetX = rect.x + (rect.w - WORLD.width * scale) / 2;
  const offsetY = rect.y + (rect.h - WORLD.height * scale) / 2;
  return {
    scale,
    point: (p) => ({ x: offsetX + p.x * scale, y: offsetY + p.y * scale }),
  };
}

function paintMapBase(ctx, rect, detailed) {
  const { scale, point } = mapTransform(rect);
  const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  grad.addColorStop(0, '#7fae56');
  grad.addColorStop(1, '#5f9448');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.clip();
  // Lake and river.
  const lakeC = point(LAKE);
  ctx.fillStyle = '#3d93b4';
  ctx.beginPath();
  ctx.ellipse(lakeC.x, lakeC.y, LAKE.rx * scale, LAKE.ry * scale, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4298b8';
  ctx.lineWidth = Math.max(2.4, 96 * scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  RIVER.forEach((p, i) => {
    const m = point(p);
    if (i === 0) ctx.moveTo(m.x, m.y);
    else ctx.lineTo(m.x, m.y);
  });
  ctx.stroke();
  // Mountain fringe.
  ctx.fillStyle = 'rgba(93,125,140,0.85)';
  for (let i = 0; i < 26; i++) {
    const along = (i / 25) * WORLD.width;
    for (const edgeY of [26, WORLD.height - 26]) {
      const m = point({ x: along, y: edgeY });
      ctx.beginPath();
      ctx.moveTo(m.x - 9, m.y + 7);
      ctx.lineTo(m.x, m.y - 9);
      ctx.lineTo(m.x + 9, m.y + 7);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Roads.
  ctx.strokeStyle = '#e2cd9e';
  ctx.lineWidth = detailed ? 5 : 3.4;
  for (const [from, to] of ROAD_EDGES) {
    const a = point(landmarkById(from));
    const b = point(landmarkById(to));
    const mid = point(roadMidpoint(landmarkById(from), landmarkById(to)));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(mid.x, mid.y, b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
  return { scale, point };
}

function drawMapMarkers(ctx, state, rect, detailed, now) {
  const { point } = mapTransform(rect);
  if (state.route && state.route.length > 1) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = detailed ? 4.6 : 3.8;
    ctx.setLineDash([1, detailed ? 11 : 8]);
    ctx.lineCap = 'round';
    ctx.lineDashOffset = -now * 0.03;
    ctx.beginPath();
    state.route.forEach((p, i) => {
      const m = point(p);
      if (i === 0) ctx.moveTo(m.x, m.y);
      else ctx.lineTo(m.x, m.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  SHARDS.forEach((shard, i) => {
    if (state.shardsTaken[i]) return;
    const m = point(shard);
    ctx.fillStyle = '#f28c3c';
    ctx.beginPath();
    ctx.moveTo(m.x, m.y - (detailed ? 8 : 5));
    ctx.lineTo(m.x + (detailed ? 6 : 4), m.y);
    ctx.lineTo(m.x, m.y + (detailed ? 8 : 5));
    ctx.lineTo(m.x - (detailed ? 6 : 4), m.y);
    ctx.closePath();
    ctx.fill();
  });
  for (const place of LANDMARKS) {
    const m = point(place);
    const discovered = state.discovered.has(place.id);
    ctx.fillStyle = discovered ? '#fff3d6' : 'rgba(255,243,214,0.55)';
    ctx.beginPath();
    ctx.arc(m.x, m.y, detailed ? 7 : 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4a10';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#7a4a10';
    ctx.font = `bold ${detailed ? 11 : 8}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText(place.icon, m.x, m.y + (detailed ? 4 : 3));
    if (detailed) {
      ctx.font = 'bold 15px Georgia, serif';
      const label = place.name;
      const w = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(22,34,42,0.78)';
      ctx.beginPath();
      ctx.roundRect(m.x - w / 2, m.y + 11, w, 23, 11);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.fillText(label, m.x, m.y + 27);
    }
  }
  if (state.waypoint) {
    const m = point(state.waypoint);
    ctx.fillStyle = '#7ee0d2';
    ctx.beginPath();
    ctx.moveTo(m.x, m.y - 12);
    ctx.lineTo(m.x + 13, m.y - 6);
    ctx.lineTo(m.x, m.y);
    ctx.closePath();
    ctx.fill();
  }
  if (state.objective) {
    const m = point(state.objective);
    const pulse = 1 + Math.sin(now * 0.006) * 0.25;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(m.x, m.y, (detailed ? 15 : 10) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y - 9);
    ctx.lineTo(m.x + 7, m.y);
    ctx.lineTo(m.x, m.y + 9);
    ctx.lineTo(m.x - 7, m.y);
    ctx.closePath();
    ctx.fill();
  }
  const buggy = point(state.buggy);
  ctx.fillStyle = '#e2703a';
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(buggy.x - 6, buggy.y - 4, 12, 8, 3);
  ctx.fill();
  ctx.stroke();
  // The traveller, as a white arrow facing the way they move.
  const me = point(state.player);
  ctx.save();
  ctx.translate(me.x, me.y);
  ctx.rotate(state.player.angle + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#23455e';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, detailed ? -12 : -9);
  ctx.lineTo(detailed ? 8 : 6, detailed ? 9 : 7);
  ctx.lineTo(0, detailed ? 4 : 3);
  ctx.lineTo(detailed ? -8 : -6, detailed ? 9 : 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawMinimap(ctx, state, view, now) {
  const w = 252;
  const h = 196;
  const x = view.width - w - 16;
  const y = 16;
  panel(ctx, x - 6, y - 6, w + 12, h + 40, 16);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 12.5px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('🗺 EMBERVALE MAP', x + 4, y + 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.fillText(`${clockLabel(state.timeOfDay)}`, x + w - 2, y + 14);
  const rect = { x, y: y + 22, w, h: h - 14 };
  paintMapBase(ctx, rect, false);
  drawMapMarkers(ctx, state, rect, false, now);
  ctx.strokeStyle = 'rgba(255,209,102,0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.stroke();
  // North arrow and weather.
  ctx.fillStyle = INK;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  const weatherIcon = state.weather === 'rain' ? '🌧 Rain' : state.weather === 'cloudy' ? '☁ Cloudy' : '☀ Clear';
  ctx.fillText(`N ↑   ${weatherIcon}   M = full map`, x + 4, y + h + 28);
}

function drawCompass(ctx, state, view) {
  if (!state.objective) return;
  const cx = view.width / 2;
  const cy = 44;
  panel(ctx, cx - 150, 14, 300, 58, 16);
  const angle = Math.atan2(state.objective.y - state.player.y, state.objective.x - state.player.x);
  const facing = state.player.angle;
  let relative = angle - facing;
  while (relative > Math.PI) relative -= Math.PI * 2;
  while (relative < -Math.PI) relative += Math.PI * 2;
  ctx.fillStyle = '#9fc6d8';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  for (const [label, bearing] of [['N', -Math.PI / 2], ['E', 0], ['S', Math.PI / 2], ['W', Math.PI]]) {
    let rel = bearing - facing;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) < 1.25) ctx.fillText(label, cx + rel * 105, cy - 8);
  }
  ctx.fillStyle = GOLD;
  ctx.save();
  ctx.translate(cx + Math.max(-1.25, Math.min(1.25, relative)) * 105, cy + 12);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(7, 6);
  ctx.lineTo(-7, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = '12.5px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText(state.objective.label, cx, cy + 27);
}

function drawControlsBar(ctx, state, view) {
  const text = state.player.inVehicle
    ? 'W/S drive · A/D steer · E step out · Click waypoint · Wheel zoom · M map · H help'
    : 'WASD walk · Shift run · E talk / buggy · Click waypoint · Wheel zoom · M map · H help';
  ctx.font = 'bold 13.5px Georgia, serif';
  const w = ctx.measureText(text).width + 36;
  panel(ctx, (view.width - w) / 2, view.height - 44, w, 32, 15);
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(text, view.width / 2, view.height - 23);
}

function drawSpeedometer(ctx, state, view) {
  if (!state.player.inVehicle) return;
  const x = view.width - 196;
  const y = view.height - 118;
  panel(ctx, x, y, 180, 68, 14);
  const kmh = Math.round(Math.abs(state.buggy.speed) * 0.16);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${kmh}`, x + 16, y + 42);
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText('km/h · dune buggy', x + 76, y + 42);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 16, y + 52, 148, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#f28c3c';
  ctx.beginPath();
  ctx.roundRect(x + 16, y + 52, 148 * Math.min(1, kmh / 72), 7, 3);
  ctx.fill();
}

function drawPromptAndDialogue(ctx, state, view) {
  if (state.dialogue) {
    const w = Math.min(620, view.width - 80);
    const x = (view.width - w) / 2;
    const y = view.height - 196;
    panel(ctx, x, y, w, 104, 16);
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${state.dialogue.name} · ${state.dialogue.role}`, x + 22, y + 34);
    ctx.fillStyle = INK;
    ctx.font = '16px Georgia, serif';
    wrapText(ctx, `“${state.dialogue.text}”`, x + 22, y + 62, w - 44, 22);
    ctx.font = '12.5px Georgia, serif';
    ctx.fillStyle = '#bfe3d8';
    ctx.fillText('E — continue', x + 22, y + 92);
    return;
  }
  if (state.prompt) {
    ctx.font = 'bold 15.5px Georgia, serif';
    const w = ctx.measureText(state.prompt).width + 44;
    panel(ctx, (view.width - w) / 2, view.height - 128, w, 38, 18);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.fillText(state.prompt, view.width / 2, view.height - 104);
  }
}

function drawToast(ctx, state, view, now) {
  if (!state.toast || now > state.toast.until) return;
  const alpha = Math.min(1, (state.toast.until - now) / 600);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 19px Georgia, serif';
  const w = ctx.measureText(state.toast.text).width + 52;
  panel(ctx, (view.width - w) / 2, 150, w, 46, 22);
  ctx.fillStyle = GOLD;
  ctx.textAlign = 'center';
  ctx.fillText(state.toast.text, view.width / 2, 180);
  ctx.restore();
}

function drawFullMap(ctx, state, view, now) {
  ctx.fillStyle = 'rgba(10,18,24,0.72)';
  ctx.fillRect(0, 0, view.width, view.height);
  const w = Math.min(view.width - 90, 980);
  const h = Math.min(view.height - 110, w * 0.72);
  const x = (view.width - w) / 2;
  const y = (view.height - h) / 2 - 8;
  panel(ctx, x - 14, y - 52, w + 28, h + 96, 20);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('🗺 The Valley of Embervale', x, y - 18);
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.textAlign = 'right';
  ctx.fillText('M / Esc — close · gold dots = your road route', x + w, y - 18);
  const rect = { x, y, w, h };
  paintMapBase(ctx, rect, true);
  drawMapMarkers(ctx, state, rect, true, now);
  ctx.strokeStyle = 'rgba(255,209,102,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '14.5px Georgia, serif';
  ctx.fillStyle = INK;
  const discovered = LANDMARKS.filter((place) => state.discovered.has(place.id)).length;
  ctx.fillText(`Landmarks discovered ${discovered} / ${LANDMARKS.length}   ◆ ember shard   ◆ objective   ▬ dune buggy   ▲ you`, x, y + h + 34);
}

function drawHelp(ctx, state, view) {
  ctx.fillStyle = 'rgba(10,18,24,0.66)';
  ctx.fillRect(0, 0, view.width, view.height);
  const w = 620;
  const h = 470;
  const x = (view.width - w) / 2;
  const y = (view.height - h) / 2;
  panel(ctx, x, y, w, h, 20);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 27px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(state.overlay === 'pause' ? 'Paused — Embervale waits' : 'How to cross Embervale', x + 34, y + 52);
  const rows = [
    ['W A S D / arrows', 'Walk the valley (Shift to run)'],
    ['E', 'Talk, gather, ring — and climb into the dune buggy'],
    ['W/S + A/D in buggy', 'Drive and steer; E steps out'],
    ['Mouse click', 'Plant a teal waypoint flag'],
    ['Mouse wheel', 'Zoom the camera in and out'],
    ['M', 'Full valley map with your road route'],
    ['T / R', 'Pass the hours / call or clear the rain'],
    ['N', 'Sound on or off (synthesised, no files)'],
    ['H / P / Esc', 'Help and pause'],
  ];
  ctx.font = '16px Georgia, serif';
  rows.forEach(([key, meaning], i) => {
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 15.5px Georgia, serif';
    ctx.fillText(key, x + 34, y + 98 + i * 34);
    ctx.fillStyle = INK;
    ctx.font = '15.5px Georgia, serif';
    ctx.fillText(meaning, x + 218, y + 98 + i * 34);
  });
  ctx.fillStyle = '#bfe3d8';
  ctx.font = 'italic 15px Georgia, serif';
  wrapText(ctx, 'Task: hear Mira at Ember Harbor, gather five ember shards, drive to the Sunken Bell Tower and ring the bell. The valley is yours to cross on foot or by buggy — every road, shore and hill.', x + 34, y + 416, w - 68, 21);
}

function drawWin(ctx, state, view, now) {
  const w = 640;
  const h = 252;
  const x = (view.width - w) / 2;
  const y = view.height * 0.16;
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,90,0.65)';
  ctx.shadowBlur = 42 + Math.sin(now * 0.004) * 10;
  panel(ctx, x, y, w, h, 22);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText('♔ The Sunken Bell Rings!', view.width / 2, y + 62);
  ctx.fillStyle = INK;
  ctx.font = '17.5px Georgia, serif';
  wrapText(ctx, 'Lanterns answer from Sky Lantern Hill, lamps wake along every road, and Embervale remembers your crossing.', x + 48, y + 100, w - 96, 24);
  const minutes = Math.floor(state.elapsed / 60);
  const seconds = Math.floor(state.elapsed % 60);
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillStyle = '#bfe3d8';
  ctx.fillText(`Crossing time ${minutes}:${String(seconds).padStart(2, '0')} · shards 5/5 · landmarks ${state.discovered.size}/${LANDMARKS.length}`, view.width / 2, y + 172);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText('Keep exploring freely — or press Enter to cross the valley again.', view.width / 2, y + 206);
}

// The whole overlay for one frame.
export function drawHud(ctx, view, state, now) {
  drawQuestJournal(ctx, state);
  drawMinimap(ctx, state, view, now);
  drawCompass(ctx, state, view);
  drawShardPouch(ctx, state, view);
  drawSpeedometer(ctx, state, view);
  drawControlsBar(ctx, state, view);
  drawPromptAndDialogue(ctx, state, view);
  drawToast(ctx, state, view, now);
  if (state.overlay === 'map') drawFullMap(ctx, state, view, now);
  if (state.overlay === 'help' || state.overlay === 'pause') drawHelp(ctx, state, view);
  if (state.overlay === 'win') drawWin(ctx, state, view, now);
}
