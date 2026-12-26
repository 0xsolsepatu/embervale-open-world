// The live scene: terrain slice, then every building, tree, person and the
// buggy depth-sorted by their ground line, then light — dawn, dusk, night
// lamps, rain. Landmarks are drawn as places, not markers: a turning
// windmill, a striped lighthouse, a waterfall, the bell tower itself.

import { BRIDGE, LANDMARKS, SHARDS, WORLD, landmarkById } from './world.js';

export function daylightAt(timeOfDay) {
  // 0 = midnight, 0.25 = dawn, 0.5 = noon, 0.75 = dusk.
  const sun = Math.sin((timeOfDay - 0.25) * Math.PI * 2);
  return Math.max(0, Math.min(1, sun * 1.6 + 0.25));
}

function shadowEllipse(ctx, x, y, rx, ry, alpha = 0.22) {
  ctx.fillStyle = `rgba(24,42,30,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(ctx, tree, sway) {
  const s = tree.size;
  shadowEllipse(ctx, tree.x + 14 * s, tree.y + 4, 26 * s, 9 * s, 0.2);
  ctx.fillStyle = '#6d4a2f';
  ctx.fillRect(tree.x - 3 * s, tree.y - 22 * s, 6 * s, 24 * s);
  const lean = Math.sin(sway + tree.x * 0.01) * 2.2 * s;
  if (tree.pine) {
    const greens = ['#2e6b3e', '#35794a', '#3f8a54'];
    for (let layer = 0; layer < 3; layer++) {
      const w = (46 - layer * 11) * s;
      const baseY = tree.y - (16 + layer * 24) * s;
      ctx.fillStyle = greens[layer];
      ctx.beginPath();
      ctx.moveTo(tree.x - w / 2 + lean * layer * 0.4, baseY);
      ctx.lineTo(tree.x + lean * (layer + 1) * 0.5, baseY - 42 * s);
      ctx.lineTo(tree.x + w / 2 + lean * layer * 0.4, baseY);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const greens = ['#4d8f3f', '#5da34a', '#71b657', '#86c46a'];
    const blobs = [[0, -52, 30], [-20, -38, 22], [20, -40, 23], [-8, -66, 21], [12, -64, 19]];
    blobs.forEach(([dx, dy, r], i) => {
      ctx.fillStyle = greens[(i + Math.floor(tree.tint * 4)) % greens.length];
      ctx.beginPath();
      ctx.arc(tree.x + dx * s + lean, tree.y + dy * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    });
    if (tree.tint > 0.72) {
      ctx.fillStyle = '#e2703a';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(tree.x + Math.sin(i * 2.4 + tree.tint * 9) * 22 * s, tree.y - (40 + (i % 3) * 14) * s, 3.4 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawBuilding(ctx, building, darkness, now) {
  const { x, y, w, d, h } = building;
  shadowEllipse(ctx, x + 16, y + d / 2 + 6, w * 0.62, 16, 0.24);
  // Side wall, front wall, then a pitched roof lifted by the wall height.
  ctx.fillStyle = shade(building.wall, -26);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y - h);
  ctx.lineTo(x + w / 2 + 18, y - h - 14);
  ctx.lineTo(x + w / 2 + 18, y + d / 2 - 14);
  ctx.lineTo(x + w / 2, y + d / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = building.wall;
  ctx.fillRect(x - w / 2, y - h, w, h + d / 2);
  ctx.fillStyle = shade(building.wall, -14);
  ctx.fillRect(x - w / 2, y + d / 2 - 8, w, 8);
  // Roof: two slopes meeting at a ridge.
  ctx.fillStyle = shade(building.roof, 12);
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 8, y - h);
  ctx.lineTo(x, y - h - d * 0.52);
  ctx.lineTo(x + w / 2 + 8, y - h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade(building.roof, -22);
  ctx.beginPath();
  ctx.moveTo(x, y - h - d * 0.52);
  ctx.lineTo(x + w / 2 + 26, y - h - 14);
  ctx.lineTo(x + w / 2 + 8, y - h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,30,0.35)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - 8 + (w / 2 + 8) * (i / 4), y - h - d * 0.52 * (i / 4) * 0.55);
    ctx.lineTo(x + (w / 2 + 8) * (i / 4), y - h - d * 0.52 + d * 0.52 * (i / 4) * 0.45);
    ctx.stroke();
  }
  if (building.chimney) {
    ctx.fillStyle = '#9a6a55';
    ctx.fillRect(x + w * 0.22, y - h - d * 0.52 - 12, 13, 26);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 3; i++) {
      const rise = ((now * 0.00022 + i / 3) % 1);
      ctx.beginPath();
      ctx.arc(x + w * 0.22 + 7 + rise * 16, y - h - d * 0.52 - 16 - rise * 34, 5 + rise * 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Door and lit windows.
  ctx.fillStyle = '#6d4a2f';
  ctx.fillRect(x - 10, y + d / 2 - 34, 20, 34);
  ctx.fillStyle = darkness > 0.35 ? '#ffd98a' : '#9fc6d8';
  const windowXs = [-w / 2 + 14, w / 2 - 30];
  for (const wx of windowXs) {
    ctx.fillRect(x + wx, y - h + 16, 16, 20);
    ctx.strokeStyle = '#6d4a2f';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + wx, y - h + 16, 16, 20);
    ctx.beginPath();
    ctx.moveTo(x + wx + 8, y - h + 16);
    ctx.lineTo(x + wx + 8, y - h + 36);
    ctx.stroke();
  }
  if (building.awning) {
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#f2e3c2' : '#c94f4f';
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + (w / 6) * i, y + 2);
      ctx.lineTo(x - w / 2 + (w / 6) * (i + 1), y + 2);
      ctx.lineTo(x - w / 2 + (w / 6) * (i + 1) - 4, y + 20);
      ctx.lineTo(x - w / 2 + (w / 6) * i - 4, y + 20);
      ctx.closePath();
      ctx.fill();
    }
  }
}

export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amount);
  const g = clamp(((n >> 8) & 0xff) + amount);
  const b = clamp((n & 0xff) + amount);
  return `rgb(${r},${g},${b})`;
}

function drawPerson(ctx, person, coat, hatColor, isPlayer, now) {
  const { x, y } = person;
  const step = person.moving ? Math.sin(person.walkPhase) : 0;
  const bob = person.moving ? Math.abs(Math.cos(person.walkPhase)) * 3 : Math.sin(now * 0.002 + x) * 0.8;
  shadowEllipse(ctx, x + 5, y + 3, 15, 6, 0.28);
  ctx.strokeStyle = '#3d3a4a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 14);
  ctx.lineTo(x - 4 + step * 8, y - 1);
  ctx.moveTo(x + 4, y - 14);
  ctx.lineTo(x + 4 - step * 8, y - 1);
  ctx.stroke();
  // Coat with a belt, arms swinging against the stride.
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 12 - bob);
  ctx.lineTo(x - 9, y - 34 - bob);
  ctx.quadraticCurveTo(x, y - 40 - bob, x + 9, y - 34 - bob);
  ctx.lineTo(x + 11, y - 12 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x - 10, y - 20 - bob, 20, 4);
  ctx.strokeStyle = coat;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 32 - bob);
  ctx.lineTo(x - 14, y - 18 - bob - step * 6);
  ctx.moveTo(x + 9, y - 32 - bob);
  ctx.lineTo(x + 14, y - 18 - bob + step * 6);
  ctx.stroke();
  if (isPlayer) {
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(x - 8, y - 36 - bob, 16, 18);
    ctx.fillStyle = '#c98a4b';
    ctx.fillRect(x - 8, y - 36 - bob, 16, 6);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(x, y - 27 - bob, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Head, hair or hat, and a scarf that streams when running.
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(x, y - 44 - bob, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hatColor;
  ctx.beginPath();
  ctx.arc(x, y - 47 - bob, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 13, y - 48 - bob, 26, 3.6);
  if (isPlayer) {
    ctx.fillStyle = '#e2703a';
    const flutter = Math.sin(now * 0.012) * 3;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 38 - bob);
    ctx.lineTo(x - 24 - Math.abs(step) * 8, y - 32 - bob + flutter);
    ctx.lineTo(x - 6, y - 30 - bob);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBuggy(ctx, buggy, darkness, now) {
  const { x, y, angle } = buggy;
  shadowEllipse(ctx, x + 8, y + 12, 52, 18, 0.3);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (darkness > 0.3) {
    const beam = ctx.createLinearGradient(46, 0, 240, 0);
    beam.addColorStop(0, 'rgba(255,230,160,0.4)');
    beam.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(46, -12);
    ctx.lineTo(250, -58);
    ctx.lineTo(250, 58);
    ctx.lineTo(46, 12);
    ctx.closePath();
    ctx.fill();
  }
  // Wheels with spokes that turn with speed.
  for (const [wx, wy, r] of [[-34, -24, 15], [34, -24, 15], [-34, 24, 15], [34, 24, 15]]) {
    ctx.fillStyle = '#2c2c34';
    ctx.beginPath();
    ctx.arc(wx, wy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c8b28a';
    ctx.lineWidth = 3;
    for (let spoke = 0; spoke < 3; spoke++) {
      const a = buggy.wheelSpin + (spoke * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(wx - Math.cos(a) * (r - 3), wy - Math.sin(a) * (r - 3));
      ctx.lineTo(wx + Math.cos(a) * (r - 3), wy + Math.sin(a) * (r - 3));
      ctx.stroke();
    }
    ctx.fillStyle = '#e8d9b0';
    ctx.beginPath();
    ctx.arc(wx, wy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Body: rounded tub, brass trim, canvas canopy, lantern headlights.
  const bodyGrad = ctx.createLinearGradient(0, -26, 0, 26);
  bodyGrad.addColorStop(0, '#d96f3c');
  bodyGrad.addColorStop(0.55, '#c2542f');
  bodyGrad.addColorStop(1, '#9c3f24');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-52, -25, 104, 50, 18);
  ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.roundRect(-30, -20, 52, 40, 10);
  ctx.fill();
  ctx.fillStyle = '#f0e2c8';
  ctx.beginPath();
  ctx.roundRect(-34, -23, 40, 46, 12);
  ctx.fill();
  ctx.fillStyle = '#e2cfa4';
  for (let i = 0; i < 4; i++) ctx.fillRect(-30 + i * 10, -23, 4, 46);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(50, -16, 6, 0, Math.PI * 2);
  ctx.arc(50, 16, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a4a26';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(50, -16, 6, 0, Math.PI * 2);
  ctx.arc(50, 16, 6, 0, Math.PI * 2);
  ctx.stroke();
  // Driver's head and scarf when occupied.
  if (buggy.occupied) {
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath();
    ctx.arc(-6, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e6b8c';
    ctx.beginPath();
    ctx.arc(-6, -3, 10.5, Math.PI * 0.9, Math.PI * 2.05);
    ctx.fill();
    ctx.fillStyle = '#e2703a';
    const flutter = Math.sin(now * 0.02) * 4;
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.lineTo(-44, 8 + flutter);
    ctx.lineTo(-14, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawLamp(ctx, lamp, darkness, now) {
  ctx.strokeStyle = '#4a3b2c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(lamp.x, lamp.y);
  ctx.lineTo(lamp.x, lamp.y - 44);
  ctx.stroke();
  const lit = darkness > 0.22;
  if (lit) {
    const flicker = 0.9 + Math.sin(now * 0.01 + lamp.x) * 0.1;
    const glow = ctx.createRadialGradient(lamp.x, lamp.y - 50, 2, lamp.x, lamp.y - 50, 64 * flicker);
    glow.addColorStop(0, 'rgba(255,205,110,0.55)');
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y - 50, 64 * flicker, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = lit ? '#ffd98a' : '#d8e2e4';
  ctx.beginPath();
  ctx.arc(lamp.x, lamp.y - 50, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a3b2c';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(lamp.x - 9, lamp.y - 58);
  ctx.lineTo(lamp.x, lamp.y - 66);
  ctx.lineTo(lamp.x + 9, lamp.y - 58);
  ctx.stroke();
}

function drawWindmill(ctx, place, now) {
  shadowEllipse(ctx, place.x + 30, place.y + 40, 74, 20, 0.26);
  const tower = ctx.createLinearGradient(place.x - 44, 0, place.x + 44, 0);
  tower.addColorStop(0, '#d9c8a4');
  tower.addColorStop(0.6, '#f0e2c8');
  tower.addColorStop(1, '#c4ac82');
  ctx.fillStyle = tower;
  ctx.beginPath();
  ctx.moveTo(place.x - 46, place.y + 42);
  ctx.lineTo(place.x - 26, place.y - 130);
  ctx.lineTo(place.x + 26, place.y - 130);
  ctx.lineTo(place.x + 46, place.y + 42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#96503a';
  ctx.beginPath();
  ctx.moveTo(place.x - 34, place.y - 128);
  ctx.lineTo(place.x, place.y - 172);
  ctx.lineTo(place.x + 34, place.y - 128);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6d4a2f';
  ctx.fillRect(place.x - 11, place.y + 4, 22, 38);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(place.x - 8, place.y - 96, 16, 20);
  ctx.strokeStyle = '#6d4a2f';
  ctx.strokeRect(place.x - 8, place.y - 96, 16, 20);
  // Four lattice sails, turning slowly.
  const hubX = place.x;
  const hubY = place.y - 128;
  const spin = now * 0.00035;
  for (let blade = 0; blade < 4; blade++) {
    const a = spin + (blade * Math.PI) / 2 + 0.4;
    const tipX = hubX + Math.cos(a) * 118;
    const tipY = hubY + Math.sin(a) * 118;
    const sideX = Math.cos(a + Math.PI / 2) * 17;
    const sideY = Math.sin(a + Math.PI / 2) * 17;
    ctx.fillStyle = 'rgba(244,234,214,0.92)';
    ctx.beginPath();
    ctx.moveTo(hubX + Math.cos(a) * 22, hubY + Math.sin(a) * 22);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX + sideX, tipY + sideY);
    ctx.lineTo(hubX + Math.cos(a) * 22 + sideX, hubY + Math.sin(a) * 22 + sideY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(hubX, hubY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
  }
  ctx.fillStyle = '#7a4a26';
  ctx.beginPath();
  ctx.arc(hubX, hubY, 10, 0, Math.PI * 2);
  ctx.fill();
}

function drawBellTower(ctx, place, state, now) {
  shadowEllipse(ctx, place.x + 36, place.y + 48, 92, 24, 0.28);
  // Rocky plinth the tower sank into.
  ctx.fillStyle = '#7d8a8f';
  ctx.beginPath();
  ctx.ellipse(place.x, place.y + 40, 96, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#93a3a8';
  ctx.beginPath();
  ctx.ellipse(place.x - 20, place.y + 28, 62, 24, -0.2, 0, Math.PI * 2);
  ctx.fill();
  const stone = ctx.createLinearGradient(place.x - 42, 0, place.x + 42, 0);
  stone.addColorStop(0, '#a8a29a');
  stone.addColorStop(0.55, '#cfc8ba');
  stone.addColorStop(1, '#8f8a80');
  ctx.fillStyle = stone;
  ctx.beginPath();
  ctx.moveTo(place.x - 44, place.y + 42);
  ctx.lineTo(place.x - 34, place.y - 168);
  ctx.lineTo(place.x + 34, place.y - 168);
  ctx.lineTo(place.x + 44, place.y + 42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,85,75,0.45)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 7; row++) {
    const y = place.y + 18 - row * 27;
    ctx.beginPath();
    ctx.moveTo(place.x - 42 + row * 1.4, y);
    ctx.lineTo(place.x + 42 - row * 1.4, y);
    ctx.stroke();
  }
  // Belfry arch with the great bell, swinging once rung.
  ctx.fillStyle = '#3d3a44';
  ctx.beginPath();
  ctx.moveTo(place.x - 24, place.y - 96);
  ctx.lineTo(place.x - 24, place.y - 146);
  ctx.quadraticCurveTo(place.x, place.y - 172, place.x + 24, place.y - 146);
  ctx.lineTo(place.x + 24, place.y - 96);
  ctx.closePath();
  ctx.fill();
  const swing = state.bellRung ? Math.sin(now * 0.004) * 0.34 : Math.sin(now * 0.0006) * 0.03;
  ctx.save();
  ctx.translate(place.x, place.y - 152);
  ctx.rotate(swing);
  const bellGrad = ctx.createLinearGradient(-20, 0, 20, 0);
  bellGrad.addColorStop(0, '#b8862e');
  bellGrad.addColorStop(0.5, '#f2c14e');
  bellGrad.addColorStop(1, '#9c6f24');
  ctx.fillStyle = bellGrad;
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.quadraticCurveTo(-19, 16, -21, 38);
  ctx.lineTo(21, 38);
  ctx.quadraticCurveTo(19, 16, 7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-24, 38, 48, 7);
  ctx.beginPath();
  ctx.arc(0, 50, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Rope down to the keeper's platform, and the spire above.
  ctx.strokeStyle = '#8a6a45';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(place.x + 16, place.y - 104);
  ctx.lineTo(place.x + 30, place.y + 26);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#4f6d7d';
  ctx.beginPath();
  ctx.moveTo(place.x - 44, place.y - 166);
  ctx.lineTo(place.x, place.y - 238);
  ctx.lineTo(place.x + 44, place.y - 166);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.arc(place.x, place.y - 244, 7, 0, Math.PI * 2);
  ctx.fill();
  if (state.bellRung) {
    ctx.strokeStyle = 'rgba(255,209,102,0.65)';
    for (let ring = 0; ring < 3; ring++) {
      const radius = ((now * 0.09 + ring * 90) % 270) + 30;
      ctx.lineWidth = 3.4 - ring * 0.8;
      ctx.globalAlpha = Math.max(0, 0.75 - radius / 380);
      ctx.beginPath();
      ctx.arc(place.x, place.y - 130, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function drawArch(ctx, place) {
  shadowEllipse(ctx, place.x + 24, place.y + 34, 96, 20, 0.26);
  ctx.fillStyle = '#b5aa97';
  ctx.fillRect(place.x - 84, place.y - 96, 30, 132);
  ctx.fillRect(place.x + 54, place.y - 96, 30, 132);
  ctx.fillStyle = '#c9bda6';
  ctx.beginPath();
  ctx.moveTo(place.x - 92, place.y - 84);
  ctx.quadraticCurveTo(place.x, place.y - 176, place.x + 92, place.y - 84);
  ctx.lineTo(place.x + 62, place.y - 84);
  ctx.quadraticCurveTo(place.x, place.y - 140, place.x - 62, place.y - 84);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(100,90,70,0.5)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 6; i++) {
    const x = place.x - 75 + i * 30;
    ctx.beginPath();
    ctx.moveTo(x, place.y - 96 - Math.sin((i / 5) * Math.PI) * 34);
    ctx.lineTo(x, place.y - 70 - Math.sin((i / 5) * Math.PI) * 26);
    ctx.stroke();
  }
  ctx.fillStyle = '#5da34a';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(place.x - 70 + i * 20, place.y - 104 - Math.sin((i / 7) * Math.PI) * 40, 11, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFalls(ctx, place, now) {
  // Cliff face, white falling water, mist over the pool.
  ctx.fillStyle = '#7d8a8f';
  ctx.beginPath();
  ctx.moveTo(place.x - 120, place.y + 60);
  ctx.lineTo(place.x - 60, place.y - 150);
  ctx.lineTo(place.x + 90, place.y - 170);
  ctx.lineTo(place.x + 140, place.y + 60);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#93a3a8';
  ctx.beginPath();
  ctx.moveTo(place.x - 60, place.y - 150);
  ctx.lineTo(place.x + 90, place.y - 170);
  ctx.lineTo(place.x + 60, place.y - 60);
  ctx.lineTo(place.x - 30, place.y - 40);
  ctx.closePath();
  ctx.fill();
  const fall = ctx.createLinearGradient(0, place.y - 160, 0, place.y + 70);
  fall.addColorStop(0, 'rgba(210,242,248,0.95)');
  fall.addColorStop(1, 'rgba(140,210,228,0.75)');
  ctx.fillStyle = fall;
  ctx.beginPath();
  ctx.moveTo(place.x - 34, place.y - 158);
  ctx.lineTo(place.x + 38, place.y - 162);
  ctx.lineTo(place.x + 52, place.y + 66);
  ctx.lineTo(place.x - 48, place.y + 66);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3.4;
  for (let streak = 0; streak < 7; streak++) {
    const x = place.x - 30 + streak * 11;
    const offset = (now * 0.24 + streak * 47) % 200;
    ctx.beginPath();
    ctx.moveTo(x, place.y - 158 + offset);
    ctx.lineTo(x + 3, place.y - 118 + offset);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let puff = 0; puff < 6; puff++) {
    const drift = Math.sin(now * 0.0016 + puff * 1.7) * 14;
    ctx.beginPath();
    ctx.ellipse(place.x - 44 + puff * 18 + drift, place.y + 70, 26, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // A faint rainbow in the spray when the sun is up.
  ctx.globalAlpha = 0.34;
  const rainbow = ['#e2703a', '#f2c14e', '#71b657', '#5cb2c9'];
  rainbow.forEach((color, i) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(place.x, place.y + 74, 96 - i * 8, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
}

function drawHarbor(ctx, place, darkness, now) {
  // Plank dock reaching into the lake, bobbing boats, crates and a lighthouse.
  ctx.save();
  ctx.translate(place.x - 60, place.y + 96);
  ctx.rotate(0.62);
  ctx.fillStyle = '#8a6a45';
  ctx.fillRect(-16, 0, 32, 240);
  ctx.strokeStyle = 'rgba(70,48,28,0.55)';
  ctx.lineWidth = 2.4;
  for (let plank = 0; plank < 12; plank++) {
    ctx.beginPath();
    ctx.moveTo(-16, plank * 20);
    ctx.lineTo(16, plank * 20);
    ctx.stroke();
  }
  ctx.restore();
  const boats = [
    { x: place.x - 190, y: place.y + 210, hull: '#c2542f', sail: '#f4ead6' },
    { x: place.x - 90, y: place.y + 300, hull: '#2e6b8c', sail: '#ffd9a0' },
    { x: place.x - 300, y: place.y + 130, hull: '#7a9e43', sail: '#f4ead6' },
  ];
  for (const boat of boats) {
    const bob = Math.sin(now * 0.0016 + boat.x) * 3.4;
    shadowEllipse(ctx, boat.x, boat.y + 16, 46, 12, 0.22);
    ctx.fillStyle = boat.hull;
    ctx.beginPath();
    ctx.moveTo(boat.x - 44, boat.y + bob);
    ctx.quadraticCurveTo(boat.x, boat.y + 24 + bob, boat.x + 46, boat.y + bob);
    ctx.lineTo(boat.x + 34, boat.y - 10 + bob);
    ctx.lineTo(boat.x - 34, boat.y - 10 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6d4a2f';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(boat.x, boat.y - 8 + bob);
    ctx.lineTo(boat.x, boat.y - 76 + bob);
    ctx.stroke();
    ctx.fillStyle = boat.sail;
    ctx.beginPath();
    ctx.moveTo(boat.x + 3, boat.y - 74 + bob);
    ctx.quadraticCurveTo(boat.x + 40, boat.y - 44 + bob, boat.x + 3, boat.y - 14 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // Lighthouse on the point, beam sweeping after dark.
  const lx = place.x - 330;
  const ly = place.y + 40;
  shadowEllipse(ctx, lx + 14, ly + 8, 40, 12, 0.26);
  for (let band = 0; band < 5; band++) {
    ctx.fillStyle = band % 2 ? '#f4ead6' : '#c94f4f';
    const topW = 21 - band * 2.2;
    const botW = 23 - band * 2.2;
    const topY = ly - 34 - band * 26;
    ctx.beginPath();
    ctx.moveTo(lx - botW, topY + 26);
    ctx.lineTo(lx - topW, topY);
    ctx.lineTo(lx + topW, topY);
    ctx.lineTo(lx + botW, topY + 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#3d3a44';
  ctx.fillRect(lx - 13, ly - 182, 26, 20);
  ctx.fillStyle = darkness > 0.25 ? '#ffe9a8' : '#cfe4ea';
  ctx.fillRect(lx - 9, ly - 178, 18, 13);
  ctx.fillStyle = '#c94f4f';
  ctx.beginPath();
  ctx.moveTo(lx - 16, ly - 182);
  ctx.lineTo(lx, ly - 204);
  ctx.lineTo(lx + 16, ly - 182);
  ctx.closePath();
  ctx.fill();
  if (darkness > 0.3) {
    const sweep = Math.sin(now * 0.00045) * 0.85 - 0.5;
    const beam = ctx.createLinearGradient(lx, ly - 172, lx + Math.cos(sweep) * 430, ly - 172 + Math.sin(sweep) * 430);
    beam.addColorStop(0, 'rgba(255,233,168,0.5)');
    beam.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 172);
    ctx.lineTo(lx + Math.cos(sweep - 0.09) * 440, ly - 172 + Math.sin(sweep - 0.09) * 440);
    ctx.lineTo(lx + Math.cos(sweep + 0.09) * 440, ly - 172 + Math.sin(sweep + 0.09) * 440);
    ctx.closePath();
    ctx.fill();
  }
}

function drawLanternHill(ctx, place, state, now) {
  shadowEllipse(ctx, place.x, place.y + 46, 130, 30, 0.18);
  ctx.fillStyle = '#63954a';
  ctx.beginPath();
  ctx.ellipse(place.x, place.y + 30, 150, 52, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  for (let pole = 0; pole < 7; pole++) {
    const x = place.x - 110 + pole * 37;
    const y = place.y + 26 - Math.sin((pole / 6) * Math.PI) * 40;
    ctx.strokeStyle = '#5d4630';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x, y + 26);
    ctx.lineTo(x, y - 30);
    ctx.stroke();
    const glow = ctx.createRadialGradient(x, y - 38, 2, x, y - 38, 34);
    glow.addColorStop(0, 'rgba(255,190,100,0.75)');
    glow.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 38, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pole % 2 ? '#f2a65a' : '#e2703a';
    ctx.beginPath();
    ctx.ellipse(x, y - 38, 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,60,20,0.6)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y - 38, 5, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (state.bellRung) {
    // Answering sky lanterns drift up from the hill.
    for (let i = 0; i < 26; i++) {
      const rise = ((now * 0.014 + i * 53) % 340);
      const x = place.x - 160 + ((i * 67) % 330) + Math.sin(now * 0.001 + i) * 18;
      const y = place.y - 40 - rise;
      const alpha = Math.max(0, 1 - rise / 340);
      ctx.fillStyle = `rgba(255,180,90,${0.85 * alpha})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 7, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMarketStalls(ctx, place) {
  const stalls = [[-120, 60, '#c94f4f'], [-40, 84, '#3fa7a0'], [48, 84, '#e08a2e'], [126, 58, '#8a6fc9']];
  for (const [dx, dy, color] of stalls) {
    const x = place.x + dx;
    const y = place.y + dy;
    shadowEllipse(ctx, x + 8, y + 24, 46, 12, 0.24);
    ctx.fillStyle = '#8a6a45';
    ctx.fillRect(x - 36, y, 72, 24);
    ctx.fillStyle = '#a87f52';
    for (let crate = 0; crate < 4; crate++) ctx.fillRect(x - 32 + crate * 17, y - 8, 14, 10);
    ctx.fillStyle = ['#e2703a', '#f2c14e', '#71b657', '#c94f4f'][Math.abs(dx) % 4];
    for (let fruit = 0; fruit < 8; fruit++) {
      ctx.beginPath();
      ctx.arc(x - 28 + fruit * 8, y - 10, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let stripe = 0; stripe < 6; stripe++) {
      ctx.fillStyle = stripe % 2 ? '#f4ead6' : color;
      ctx.beginPath();
      ctx.moveTo(x - 44 + stripe * 15, y - 16);
      ctx.lineTo(x - 29 + stripe * 15, y - 16);
      ctx.lineTo(x - 36 + stripe * 15, y - 44);
      ctx.lineTo(x - 51 + stripe * 15, y - 44);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#6d4a2f';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x - 40, y + 22);
    ctx.lineTo(x - 40, y - 18);
    ctx.moveTo(x + 40, y + 22);
    ctx.lineTo(x + 40, y - 18);
    ctx.stroke();
  }
}

function drawBridge(ctx) {
  ctx.save();
  ctx.translate(BRIDGE.x, BRIDGE.y);
  ctx.rotate(BRIDGE.angle);
  shadowEllipse(ctx, 0, 14, BRIDGE.w / 2, 26, 0.25);
  ctx.fillStyle = '#9a7448';
  ctx.fillRect(-BRIDGE.w / 2, -BRIDGE.h / 2 + 18, BRIDGE.w, BRIDGE.h - 36);
  ctx.strokeStyle = 'rgba(80,55,30,0.6)';
  ctx.lineWidth = 2.6;
  for (let plank = -BRIDGE.w / 2; plank < BRIDGE.w / 2; plank += 22) {
    ctx.beginPath();
    ctx.moveTo(plank, -BRIDGE.h / 2 + 18);
    ctx.lineTo(plank, BRIDGE.h / 2 - 18);
    ctx.stroke();
  }
  ctx.strokeStyle = '#6d4a2f';
  ctx.lineWidth = 6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-BRIDGE.w / 2, side * (BRIDGE.h / 2 - 12));
    ctx.quadraticCurveTo(0, side * (BRIDGE.h / 2 - 26), BRIDGE.w / 2, side * (BRIDGE.h / 2 - 12));
    ctx.stroke();
    for (let post = -3; post <= 3; post++) {
      ctx.beginPath();
      ctx.moveTo(post * 34, side * (BRIDGE.h / 2 - 18));
      ctx.lineTo(post * 34, side * (BRIDGE.h / 2 - 2));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawShard(ctx, shard, now, index) {
  const bob = Math.sin(now * 0.003 + index * 1.9) * 6;
  const glow = ctx.createRadialGradient(shard.x, shard.y - 26 + bob, 2, shard.x, shard.y - 26 + bob, 58);
  glow.addColorStop(0, 'rgba(255,170,80,0.65)');
  glow.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(shard.x, shard.y - 26 + bob, 58, 0, Math.PI * 2);
  ctx.fill();
  shadowEllipse(ctx, shard.x, shard.y + 4, 16, 6, 0.25);
  ctx.save();
  ctx.translate(shard.x, shard.y - 26 + bob);
  ctx.rotate(Math.sin(now * 0.002 + index) * 0.22);
  const crystal = ctx.createLinearGradient(-12, -22, 12, 22);
  crystal.addColorStop(0, '#ffd98a');
  crystal.addColorStop(0.5, '#f28c3c');
  crystal.addColorStop(1, '#c2542f');
  ctx.fillStyle = crystal;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(13, -4);
  ctx.lineTo(6, 22);
  ctx.lineTo(-7, 22);
  ctx.lineTo(-13, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(6, -4);
  ctx.lineTo(0, 14);
  ctx.lineTo(-6, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRoute(ctx, route, now) {
  if (!route || route.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,209,102,0.95)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.setLineDash([1, 25]);
  ctx.lineDashOffset = -now * 0.045;
  ctx.beginPath();
  ctx.moveTo(route[0].x, route[0].y);
  for (let i = 1; i < route.length; i++) ctx.lineTo(route[i].x, route[i].y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(146,90,20,0.55)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

function drawObjectiveBeacon(ctx, objective, now) {
  if (!objective) return;
  const pulse = 1 + Math.sin(now * 0.005) * 0.16;
  ctx.strokeStyle = 'rgba(255,209,102,0.95)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(objective.x, objective.y + 10, 44 * pulse, 16 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  const beam = ctx.createLinearGradient(0, objective.y - 190, 0, objective.y);
  beam.addColorStop(0, 'rgba(255,209,102,0)');
  beam.addColorStop(1, 'rgba(255,209,102,0.4)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(objective.x - 17, objective.y + 8);
  ctx.lineTo(objective.x - 6, objective.y - 190);
  ctx.lineTo(objective.x + 6, objective.y - 190);
  ctx.lineTo(objective.x + 17, objective.y + 8);
  ctx.closePath();
  ctx.fill();
  const bob = Math.sin(now * 0.004) * 7;
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#925a14';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(objective.x, objective.y - 128 + bob);
  ctx.lineTo(objective.x + 17, objective.y - 104 + bob);
  ctx.lineTo(objective.x, objective.y - 80 + bob);
  ctx.lineTo(objective.x - 17, objective.y - 104 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7a4a10';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', objective.x, objective.y - 97 + bob);
}

function drawLandmarkLabel(ctx, place, zoom, playerDistance) {
  if (playerDistance > 1150 && zoom > 0.72) return;
  const scale = Math.max(0.9, Math.min(1.7, 1 / zoom));
  ctx.save();
  ctx.translate(place.x, place.y - 118);
  ctx.scale(scale, scale);
  ctx.font = 'bold 17px Georgia, serif';
  const text = `${place.icon} ${place.name}`;
  const width = ctx.measureText(text).width + 26;
  ctx.fillStyle = 'rgba(24,36,44,0.72)';
  ctx.beginPath();
  ctx.roundRect(-width / 2, -17, width, 32, 15);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.75)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#ffe9bd';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function drawNameTag(ctx, x, y, text, zoom) {
  const scale = Math.max(0.85, Math.min(1.45, 1 / zoom));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.font = 'bold 13.5px Georgia, serif';
  const width = ctx.measureText(text).width + 16;
  ctx.fillStyle = 'rgba(24,36,44,0.66)';
  ctx.beginPath();
  ctx.roundRect(-width / 2, -11, width, 21, 10);
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0.5);
  ctx.restore();
}

// One full frame of the valley (the HUD is drawn separately, unscaled).
export function drawScene(ctx, view, state, terrain, scenery, now) {
  const { cam } = state;
  const daylight = daylightAt(state.timeOfDay);
  const darkness = 1 - daylight;
  ctx.save();
  ctx.translate(view.width / 2, view.height / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  const viewLeft = cam.x - view.width / (2 * cam.zoom) - 160;
  const viewRight = cam.x + view.width / (2 * cam.zoom) + 160;
  const viewTop = cam.y - view.height / (2 * cam.zoom) - 220;
  const viewBottom = cam.y + view.height / (2 * cam.zoom) + 160;
  const inView = (x, y, pad = 0) => x > viewLeft - pad && x < viewRight + pad && y > viewTop - pad && y < viewBottom + pad;

  ctx.drawImage(terrain, 0, 0);
  // Animated water sparkle over lake and river.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 46; i++) {
    const x = ((i * 733 + Math.floor(now * 0.02)) % 1150) - 60;
    const y = 1880 + ((i * 389) % 560);
    if (inView(x, y)) ctx.fillRect(x, y, 13 + (i % 4) * 5, 2.4);
  }
  drawBridge(ctx);
  drawRoute(ctx, state.route, now);
  if (state.waypoint) {
    ctx.strokeStyle = '#7ee0d2';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(state.waypoint.x, state.waypoint.y, 20 + Math.sin(now * 0.006) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#7ee0d2';
    ctx.beginPath();
    ctx.moveTo(state.waypoint.x, state.waypoint.y - 46);
    ctx.lineTo(state.waypoint.x + 26, state.waypoint.y - 36);
    ctx.lineTo(state.waypoint.x, state.waypoint.y - 26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2c6d64';
    ctx.beginPath();
    ctx.moveTo(state.waypoint.x, state.waypoint.y - 48);
    ctx.lineTo(state.waypoint.x, state.waypoint.y);
    ctx.stroke();
  }
  SHARDS.forEach((shard, i) => {
    if (!state.shardsTaken[i] && inView(shard.x, shard.y, 90)) drawShard(ctx, shard, now, i);
  });
  // Ground scatter: flowers and rocks, culled to the view.
  for (const flower of scenery.flowers) {
    if (!inView(flower.x, flower.y)) continue;
    ctx.fillStyle = ['#f2d16b', '#ef8fb5', '#ffffff', '#b79ce0'][Math.floor(flower.hue * 4) % 4];
    ctx.beginPath();
    ctx.arc(flower.x, flower.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const rock of scenery.rocks) {
    if (!inView(rock.x, rock.y, 40)) continue;
    shadowEllipse(ctx, rock.x + 4, rock.y + 4, rock.size, rock.size * 0.36, 0.2);
    ctx.fillStyle = '#98a4a8';
    ctx.beginPath();
    ctx.moveTo(rock.x - rock.size, rock.y + rock.size * 0.4);
    ctx.lineTo(rock.x - rock.size * 0.4, rock.y - rock.size * 0.7);
    ctx.lineTo(rock.x + rock.size * 0.5, rock.y - rock.size * 0.5);
    ctx.lineTo(rock.x + rock.size, rock.y + rock.size * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(rock.x - rock.size * 0.4, rock.y - rock.size * 0.7);
    ctx.lineTo(rock.x + rock.size * 0.5, rock.y - rock.size * 0.5);
    ctx.lineTo(rock.x, rock.y);
    ctx.closePath();
    ctx.fill();
  }

  // Depth-sorted actors and structures.
  const drawables = [];
  for (const building of scenery.buildings) if (inView(building.x, building.y, 180)) drawables.push({ y: building.y + building.d / 2, draw: () => drawBuilding(ctx, building, darkness, now) });
  for (const tree of scenery.trees) if (inView(tree.x, tree.y, 120)) drawables.push({ y: tree.y, draw: () => drawTree(ctx, tree, now * 0.0011) });
  for (const lamp of scenery.lamps) if (inView(lamp.x, lamp.y, 90)) drawables.push({ y: lamp.y, draw: () => drawLamp(ctx, lamp, darkness, now) });
  const special = {
    windmill: drawWindmill, bell: (c, p) => drawBellTower(c, p, state, now),
    arch: drawArch, falls: drawFalls,
    harbor: (c, p) => drawHarbor(c, p, darkness, now),
    lantern: (c, p) => drawLanternHill(c, p, state, now),
    market: drawMarketStalls,
  };
  for (const place of LANDMARKS) {
    if (special[place.id] && inView(place.x, place.y, 520)) {
      drawables.push({ y: place.y + 44, draw: () => special[place.id](ctx, place, now) });
    }
  }
  for (const npc of state.npcs) {
    if (inView(npc.x, npc.y, 90)) {
      drawables.push({ y: npc.y, draw: () => {
        drawPerson(ctx, npc, npc.coat, '#5d4630', false, now);
        drawNameTag(ctx, npc.x, npc.y - 72, npc.name, cam.zoom);
      } });
    }
  }
  drawables.push({ y: state.buggy.y + 10, draw: () => drawBuggy(ctx, state.buggy, darkness, now) });
  if (!state.player.inVehicle) {
    drawables.push({ y: state.player.y, draw: () => {
      drawPerson(ctx, state.player, '#2e6b8c', '#23455e', true, now);
      drawNameTag(ctx, state.player.x, state.player.y - 76, 'You', cam.zoom);
    } });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();

  drawObjectiveBeacon(ctx, state.objective, now);
  for (const place of LANDMARKS) {
    const dist = Math.hypot(place.x - state.player.x, place.y - state.player.y);
    if (inView(place.x, place.y, 240)) drawLandmarkLabel(ctx, place, cam.zoom, dist);
  }
  // Dust and splash particles.
  for (const particle of state.particles) {
    ctx.fillStyle = particle.color;
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife) * 0.55;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawSkyLight(ctx, view, state, darkness, now);
  if (state.weather === 'rain') drawRain(ctx, view, now);
  if (state.weather === 'cloudy') {
    ctx.fillStyle = 'rgba(70,90,110,0.13)';
    ctx.fillRect(0, 0, view.width, view.height);
  }
}

function drawSkyLight(ctx, view, state, darkness, now) {
  const t = state.timeOfDay;
  // Golden wash near dawn and dusk, deep blue at night.
  const golden = Math.max(0, 1 - Math.abs(t - 0.27) / 0.09, 1 - Math.abs(t - 0.73) / 0.09);
  if (golden > 0) {
    ctx.fillStyle = `rgba(255,150,70,${golden * 0.16})`;
    ctx.fillRect(0, 0, view.width, view.height);
  }
  if (darkness > 0.04) {
    ctx.fillStyle = `rgba(16,26,58,${darkness * 0.52})`;
    ctx.fillRect(0, 0, view.width, view.height);
    if (darkness > 0.55) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 90; i++) {
        const x = (i * 613) % view.width;
        const y = (i * 271) % Math.floor(view.height * 0.55);
        const twinkle = 0.5 + Math.sin(now * 0.003 + i * 2.1) * 0.5;
        ctx.globalAlpha = (darkness - 0.5) * twinkle;
        ctx.fillRect(x, y, 2.2, 2.2);
      }
      ctx.globalAlpha = 1;
      // The moon, high in the corner away from the minimap.
      ctx.fillStyle = '#f4ead6';
      ctx.beginPath();
      ctx.arc(view.width * 0.72, 74, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(16,26,58,0.9)';
      ctx.beginPath();
      ctx.arc(view.width * 0.72 + 11, 66, 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Soft vignette keeps the eye on the traveller.
  const vignette = ctx.createRadialGradient(view.width / 2, view.height / 2, view.height * 0.42, view.width / 2, view.height / 2, view.height * 0.95);
  vignette.addColorStop(0, 'rgba(10,20,26,0)');
  vignette.addColorStop(1, 'rgba(10,20,26,0.3)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, view.width, view.height);
}

function drawRain(ctx, view, now) {
  ctx.fillStyle = 'rgba(60,80,105,0.16)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.strokeStyle = 'rgba(190,220,240,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 150; i++) {
    const x = ((i * 337 + now * 0.32) % (view.width + 80)) - 40;
    const y = ((i * 521 + now * 0.85) % (view.height + 60)) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 17);
  }
  ctx.stroke();
}

export { landmarkById, WORLD };
