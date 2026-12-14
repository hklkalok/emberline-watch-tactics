'use strict';
/* Emberline Watch - all canvas drawing: board, units, HUD, screens. */
var EW = window.EW || {};
window.EW = EW;

EW.PANEL_X = 884;
EW.PANEL_W = 372;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
EW.rr = rr;

function text(ctx, str, x, y, size, color, align, weight, font) {
  ctx.fillStyle = color;
  ctx.font = (weight || 'normal') + ' ' + size + 'px ' + (font || 'Verdana, sans-serif');
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
EW.text = text;

function wrapText(ctx, str, x, y, maxW, lineH, size, color) {
  ctx.font = size + 'px Verdana, sans-serif';
  var words = str.split(' '), line = '', lines = [];
  words.forEach(function (w) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) { lines.push(line); line = w; }
    else line = line ? line + ' ' + w : w;
  });
  if (line) lines.push(line);
  lines.forEach(function (l, i) { text(ctx, l, x, y + i * lineH, size, color); });
  return lines.length;
}

/* ---------- terrain tiles ---------- */
var TILE_BASE = {
  '.': ['#4d5a3a', '#42502f'], 'R': ['#8a7350', '#77603f'], 'F': ['#33482e', '#2a3d26'],
  'H': ['#6e6250', '#5d5242'], 'W': ['#2e5d7d', '#26506e'], 'S': ['#5d5a3d', '#4f4c32']
};

function drawTile(ctx, x, y, time) {
  var ch = EW.terrainChar(x, y);
  var px = EW.BOARD_X + x * EW.TILE, py = EW.BOARD_Y + y * EW.TILE;
  var cols = TILE_BASE[ch];
  var g = ctx.createLinearGradient(px, py, px, py + EW.TILE);
  g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
  ctx.fillStyle = g;
  ctx.fillRect(px, py, EW.TILE, EW.TILE);
  if ((x + y) % 2 === 0) { ctx.fillStyle = 'rgba(255,240,200,0.045)'; ctx.fillRect(px, py, EW.TILE, EW.TILE); }
  /* speckles */
  for (var i = 0; i < 5; i++) {
    var sx = px + 6 + EW.tileRand(x, y, i) * 58;
    var sy = py + 6 + EW.tileRand(x, y, i + 9) * 58;
    ctx.fillStyle = ch === 'W' ? 'rgba(190,225,255,0.25)' : 'rgba(0,0,0,0.14)';
    ctx.beginPath(); ctx.arc(sx, sy, 1.6, 0, 7); ctx.fill();
  }
  if (ch === '.') {
    ctx.strokeStyle = 'rgba(150,180,100,0.5)'; ctx.lineWidth = 1.6;
    for (var t = 0; t < 3; t++) {
      var gx = px + 12 + EW.tileRand(x, y, t + 20) * 46;
      var gy = py + 18 + EW.tileRand(x, y, t + 30) * 40;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 9);
      ctx.stroke();
    }
  } else if (ch === 'R') {
    ctx.fillStyle = 'rgba(210,190,150,0.35)';
    for (var s = 0; s < 4; s++) {
      var rx = px + 10 + EW.tileRand(x, y, s + 40) * 50;
      var ry = py + 10 + EW.tileRand(x, y, s + 50) * 50;
      ctx.beginPath(); ctx.ellipse(rx, ry, 6, 3.6, EW.tileRand(x, y, s) * 3, 0, 7); ctx.fill();
    }
  } else if (ch === 'F') {
    [[20, 44, 15], [46, 38, 18], [34, 56, 13]].forEach(function (tree) {
      var tx = px + tree[0], ty = py + tree[1], tr = tree[2];
      ctx.fillStyle = '#4a3520'; ctx.fillRect(tx - 2, ty, 4, 8);
      ctx.fillStyle = '#1f3a24';
      ctx.beginPath(); ctx.moveTo(tx, ty - tr * 1.9); ctx.lineTo(tx - tr * 0.72, ty + 2); ctx.lineTo(tx + tr * 0.72, ty + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2c5231';
      ctx.beginPath(); ctx.moveTo(tx, ty - tr * 1.9); ctx.lineTo(tx - tr * 0.4, ty - tr * 0.5); ctx.lineTo(tx + tr * 0.4, ty - tr * 0.5); ctx.closePath(); ctx.fill();
    });
  } else if (ch === 'H') {
    ctx.strokeStyle = 'rgba(235,220,190,0.4)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(px + 35, py + 52, 24, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.beginPath(); ctx.arc(px + 35, py + 52, 14, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.fillStyle = 'rgba(255,246,220,0.75)';
    ctx.beginPath(); ctx.moveTo(px + 35, py + 12); ctx.lineTo(px + 27, py + 26); ctx.lineTo(px + 43, py + 26); ctx.closePath(); ctx.fill();
    text(ctx, '+RNG', px + 35, py + 62, 10, 'rgba(255,240,200,0.85)', 'center', 'bold');
  } else if (ch === 'W') {
    ctx.strokeStyle = 'rgba(190,230,255,0.55)'; ctx.lineWidth = 2;
    for (var wv = 0; wv < 3; wv++) {
      var wy = py + 16 + wv * 19;
      var off = Math.sin(time / 700 + x * 1.7 + wv * 2.1) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + off, wy);
      ctx.quadraticCurveTo(px + 24 + off, wy - 5, px + 40 + off, wy);
      ctx.quadraticCurveTo(px + 52 + off, wy + 5, px + 63 + off, wy);
      ctx.stroke();
    }
  } else if (ch === 'S') {
    var glow = ctx.createRadialGradient(px + 35, py + 35, 4, px + 35, py + 35, 44);
    glow.addColorStop(0, 'rgba(255,196,90,0.55)'); glow.addColorStop(1, 'rgba(255,196,90,0)');
    ctx.fillStyle = glow; ctx.fillRect(px - 8, py - 8, EW.TILE + 16, EW.TILE + 16);
    ctx.strokeStyle = '#d9b96a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(px + 35, py + 38, 21, 0, 7); ctx.stroke();
    ctx.fillStyle = '#3a2f1c'; ctx.fillRect(px + 30, py + 18, 10, 26);
    ctx.fillStyle = '#ffc95e'; rr(ctx, px + 27, py + 12, 16, 18, 3); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(px + 35, py + 21, 4.6, 0, 7); ctx.fill();
    text(ctx, 'HEAL', px + 35, py + 63, 10, '#ffe1a0', 'center', 'bold');
  }
  ctx.strokeStyle = 'rgba(16,12,34,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, EW.TILE - 1, EW.TILE - 1);
}

/* ---------- unit figures ---------- */
EW.drawFigure = function (ctx, unit, cx, cy, s, time) {
  var c = EW.CLASSES[unit.cls];
  var bob = Math.sin(time / 480 + unit.x * 2.3 + unit.y * 1.7) * 1.4 * s;
  cy += bob;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  /* shadow */
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 24, 17, 5.5, 0, 0, 7); ctx.fill();

  function robe(color, dark, wTop, wBot, h) {
    var g = ctx.createLinearGradient(0, -h, 0, 24);
    g.addColorStop(0, color); g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-wTop, -h); ctx.lineTo(wTop, -h);
    ctx.lineTo(wBot, 23); ctx.lineTo(-wBot, 23);
    ctx.closePath(); ctx.fill();
  }
  function head(skin, r, hy) {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, hy, r, 0, 7); ctx.fill();
  }
  function eyes(color, hy, gap) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(-gap, hy, 1.7, 0, 7); ctx.arc(gap, hy, 1.7, 0, 7); ctx.fill();
  }

  if (unit.cls === 'warden') {
    robe(c.color, c.dark, 13, 17, 6);
    head('#e8b98d', 8.5, -13);
    ctx.fillStyle = '#c8ccd6';
    ctx.beginPath(); ctx.arc(0, -15, 9.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(-9.5, -16, 19, 4);
    ctx.strokeStyle = '#d94f3d'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.quadraticCurveTo(7, -30, 13, -27); ctx.stroke();
    /* shield */
    ctx.fillStyle = '#7d8aa5';
    ctx.beginPath(); ctx.moveTo(-19, -8); ctx.lineTo(-4, -8); ctx.lineTo(-4, 10);
    ctx.quadraticCurveTo(-11, 20, -19, 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8ecf4'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffc95e'; ctx.beginPath(); ctx.arc(-11.5, 1, 4, 0, 7); ctx.fill();
    /* sword */
    ctx.strokeStyle = '#eef2f8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14, 6); ctx.lineTo(23, -14); ctx.stroke();
    eyes('#2a1c10', -12, 3.4);
  } else if (unit.cls === 'archer') {
    robe(c.color, c.dark, 9, 14, 5);
    head('#eec39a', 8, -12);
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.moveTo(-10, -8); ctx.quadraticCurveTo(0, -27, 11, -9);
    ctx.quadraticCurveTo(5, -17, 0, -17); ctx.quadraticCurveTo(-6, -17, -10, -8); ctx.fill();
    eyes('#2a1c10', -11, 3.2);
    ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(13, -2, 17, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2;
    var bx = 13 + Math.cos(1.25) * 17, by = Math.sin(1.25) * 17;
    ctx.beginPath(); ctx.moveTo(bx, -2 - by); ctx.lineTo(bx, -2 + by); ctx.stroke();
    ctx.strokeStyle = '#d9c9a0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(24, -2); ctx.stroke();
  } else if (unit.cls === 'mage') {
    robe(c.color, c.dark, 10, 16, 5);
    head('#e8b98d', 8, -11);
    ctx.fillStyle = '#5b3a8a';
    ctx.beginPath(); ctx.moveTo(-13, -16); ctx.lineTo(13, -16); ctx.lineTo(3, -38);
    ctx.quadraticCurveTo(12, -34, 14, -28); ctx.lineTo(6, -16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffc95e'; ctx.fillRect(-13, -18, 26, 3.4);
    eyes('#2a1c10', -10, 3.2);
    ctx.strokeStyle = '#6e4520'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(16, 22); ctx.lineTo(19, -18); ctx.stroke();
    var flick = 5 + Math.sin(time / 130 + unit.x) * 1.1;
    var og = ctx.createRadialGradient(19, -23, 1, 19, -23, 13);
    og.addColorStop(0, 'rgba(255,220,140,0.95)'); og.addColorStop(1, 'rgba(255,130,50,0)');
    ctx.fillStyle = og; ctx.beginPath(); ctx.arc(19, -23, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb84e'; ctx.beginPath(); ctx.arc(19, -23, flick, 0, 7); ctx.fill();
  } else if (unit.cls === 'scout') {
    robe(c.color, c.dark, 8, 12, 5);
    head('#d9a878', 7.6, -12);
    ctx.fillStyle = '#1e4256';
    ctx.beginPath(); ctx.moveTo(-9.5, -7); ctx.quadraticCurveTo(-2, -26, 10, -10);
    ctx.quadraticCurveTo(4, -17, -2, -16); ctx.quadraticCurveTo(-8, -15, -9.5, -7); ctx.fill();
    ctx.fillStyle = '#e8e2d0'; ctx.fillRect(-8, -5, 16, 4.6);
    eyes('#1c1410', -11, 3);
    ctx.strokeStyle = '#eef2f8'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(11, 8); ctx.lineTo(21, -3); ctx.stroke();
    ctx.strokeStyle = '#5a3a1c'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(8, 11); ctx.lineTo(12, 7); ctx.stroke();
  } else if (unit.cls === 'mender') {
    robe('#f3ead0', c.dark, 10, 16, 5);
    head('#f0c8a4', 8, -12);
    ctx.fillStyle = '#8a6a3a';
    ctx.beginPath(); ctx.arc(0, -14, 8.6, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
    ctx.strokeStyle = '#ffc95e'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, -14, 8.8, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    eyes('#2a1c10', -11, 3.2);
    ctx.strokeStyle = '#6e4520'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(15, 22); ctx.lineTo(15, -20); ctx.stroke();
    ctx.fillStyle = '#3a2f1c'; rr(ctx, 9, -30, 12, 13, 2); ctx.fill();
    var lg = ctx.createRadialGradient(15, -23, 1, 15, -23, 15);
    lg.addColorStop(0, 'rgba(255,230,160,0.95)'); lg.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(15, -23, 15, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(15, -23, 3.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#d94f3d';
    ctx.fillRect(-2, 2, 4, 12); ctx.fillRect(-6, 6, 12, 4);
  } else if (unit.cls === 'husk') {
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.ellipse(0, 4, 16, 19, 0, 0, 7); ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.ellipse(-2, -9, 11, 10, -0.3, 0, 7); ctx.fill();
    eyes('#ffd75e', -10, 4.2);
    ctx.strokeStyle = '#241d38'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(3, -3); ctx.stroke();
    ctx.strokeStyle = c.dark; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(-13, 2); ctx.quadraticCurveTo(-22, 12, -19, 21); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, 2); ctx.quadraticCurveTo(22, 12, 19, 21); ctx.stroke();
    ctx.fillStyle = 'rgba(255,180,90,0.8)';
    ctx.beginPath(); ctx.arc(4, 8, 3.2, 0, 7); ctx.fill();
  } else if (unit.cls === 'spitter') {
    robe(c.color, c.dark, 9, 14, 2);
    ctx.fillStyle = '#c9dd8e';
    ctx.beginPath(); ctx.ellipse(0, -13, 10.5, 12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = c.dark;
    [[-5, -19], [5, -21], [0, -8]].forEach(function (p) {
      ctx.beginPath(); ctx.arc(p[0], p[1], 2.6, 0, 7); ctx.fill();
    });
    eyes('#2c3a14', -15, 4);
    ctx.fillStyle = '#7a9a3e';
    ctx.beginPath(); ctx.ellipse(0, -4, 4.6, 3.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(190,255,120,0.9)';
    ctx.beginPath(); ctx.arc(0, 1 + Math.sin(time / 300) * 1.4, 2.2, 0, 7); ctx.fill();
  } else if (unit.cls === 'brute') {
    robe(c.color, c.dark, 17, 21, 4);
    head('#b98a72', 10, -14);
    ctx.strokeStyle = '#e8dcc4'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(-9, -20); ctx.quadraticCurveTo(-20, -26, -19, -14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, -20); ctx.quadraticCurveTo(20, -26, 19, -14); ctx.stroke();
    eyes('#ff5e4e', -13, 4);
    ctx.fillStyle = '#3a1c1c'; ctx.fillRect(-6, -6, 12, 4.6);
    ctx.fillStyle = '#fff'; ctx.fillRect(-5, -6, 3, 4); ctx.fillRect(2, -6, 3, 4);
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.arc(-20, 12, 8, 0, 7); ctx.arc(20, 12, 8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2c1414'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(12, 2); ctx.stroke();
  } else if (unit.cls === 'shade') {
    ctx.globalAlpha = 0.88;
    var sg = ctx.createLinearGradient(0, -24, 0, 24);
    sg.addColorStop(0, '#9a9ce0'); sg.addColorStop(1, 'rgba(52,53,110,0.25)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(-11, 20);
    ctx.quadraticCurveTo(-14, -6, -8, -16);
    ctx.quadraticCurveTo(0, -26, 8, -16);
    ctx.quadraticCurveTo(14, -6, 11, 20);
    ctx.lineTo(6, 13); ctx.lineTo(1, 21); ctx.lineTo(-4, 13); ctx.lineTo(-8, 21);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    eyes('#aef2ff', -13, 4);
    ctx.strokeStyle = 'rgba(174,242,255,0.7)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-11, 0); ctx.quadraticCurveTo(-19, 6, -17, 13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.quadraticCurveTo(19, 6, 17, 13); ctx.stroke();
  }
  ctx.restore();
};

/* ---------- buttons ---------- */
EW.addButton = function (ui, id, x, y, w, h, label, enabled, style) {
  ui.buttons.push({ id: id, x: x, y: y, w: w, h: h, label: label, enabled: enabled !== false });
  return ui.buttons[ui.buttons.length - 1];
};

function drawButton(ctx, ui, btn, style) {
  var hover = ui.mouse.x >= btn.x && ui.mouse.x <= btn.x + btn.w &&
              ui.mouse.y >= btn.y && ui.mouse.y <= btn.y + btn.h;
  var fills = {
    primary: ['#e8933a', '#c96f22'], danger: ['#c94f43', '#a83a30'],
    plain: ['#3d3566', '#2e2850'], good: ['#4d8a4a', '#3a6e38'],
    gold: ['#d9a83e', '#b5872a']
  };
  var f = fills[style || 'plain'] || fills.plain;
  var g = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
  g.addColorStop(0, f[0]); g.addColorStop(1, f[1]);
  ctx.save();
  if (!btn.enabled) ctx.globalAlpha = 0.42;
  ctx.fillStyle = g;
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 9); ctx.fill();
  ctx.strokeStyle = hover && btn.enabled ? '#ffe9a8' : 'rgba(255,233,168,0.45)';
  ctx.lineWidth = hover && btn.enabled ? 2.6 : 1.6;
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 9); ctx.stroke();
  var size = btn.h >= 52 ? 19 : (btn.h >= 42 ? 16.5 : 14.5);
  text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, size, '#fff7e0', 'center', 'bold');
  ctx.restore();
}

/* ---------- board + overlays + units ---------- */
function tileXY(x, y) {
  return { px: EW.BOARD_X + x * EW.TILE, py: EW.BOARD_Y + y * EW.TILE };
}

function drawBoard(ctx, state, ui, time) {
  /* frame + dusk glow */
  ctx.fillStyle = '#221a44';
  rr(ctx, EW.BOARD_X - 8, EW.BOARD_Y - 8, EW.COLS * EW.TILE + 16, EW.ROWS * EW.TILE + 16, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,94,0.5)'; ctx.lineWidth = 2;
  rr(ctx, EW.BOARD_X - 8, EW.BOARD_Y - 8, EW.COLS * EW.TILE + 16, EW.ROWS * EW.TILE + 16, 12); ctx.stroke();

  var y, x;
  for (y = 0; y < EW.ROWS; y++) for (x = 0; x < EW.COLS; x++) drawTile(ctx, x, y, time);

  var sel = ui.selected;
  /* movement range */
  if (sel && ui.moveRange && state.phase === 'player' && !sel.acted && !ui.abilityMode) {
    Object.keys(ui.moveRange).forEach(function (k) {
      var cell = ui.moveRange[k];
      if (cell.stoppable === false) return;
      var p = tileXY(cell.x, cell.y);
      ctx.fillStyle = 'rgba(70,150,255,0.38)';
      ctx.fillRect(p.px + 2, p.py + 2, EW.TILE - 4, EW.TILE - 4);
      ctx.strokeStyle = 'rgba(150,205,255,0.9)'; ctx.lineWidth = 1.8;
      ctx.strokeRect(p.px + 2, p.py + 2, EW.TILE - 4, EW.TILE - 4);
      if (cell.cost > 0) text(ctx, String(cell.cost), p.px + 11, p.py + 11, 11, '#dff0ff', 'center', 'bold');
    });
  }
  /* attack / ability tiles */
  if (sel && state.phase === 'player' && !sel.acted && (ui.mode === 'moved' || ui.abilityMode || ui.mode === 'selected')) {
    var ability = ui.abilityMode ? EW.CLASSES[sel.cls].ability : null;
    var tiles = EW.attackTiles(sel, ability);
    var nova = ability && ability.kind === 'nova';
    tiles.forEach(function (t) {
      var p = tileXY(t.x, t.y);
      var occ = EW.unitAt(state, t.x, t.y);
      var isTarget = occ && ((ability && ability.kind === 'heal') ? occ.team === 'player' : occ.team === 'enemy');
      /* whole strike range reads at a glance; actual targets burn brighter */
      ctx.fillStyle = nova ? 'rgba(255,140,50,0.22)' : 'rgba(255,70,60,0.24)';
      ctx.fillRect(p.px + 3, p.py + 3, EW.TILE - 6, EW.TILE - 6);
      ctx.strokeStyle = 'rgba(255,110,95,0.4)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(p.px + 3, p.py + 3, EW.TILE - 6, EW.TILE - 6);
      if (ui.abilityMode || isTarget) {
        ctx.fillStyle = nova ? 'rgba(255,140,50,0.20)' : 'rgba(255,70,60,0.22)';
        ctx.fillRect(p.px + 3, p.py + 3, EW.TILE - 6, EW.TILE - 6);
        ctx.strokeStyle = nova ? 'rgba(255,170,80,0.95)' : 'rgba(255,110,95,0.95)';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(p.px + 3, p.py + 3, EW.TILE - 6, EW.TILE - 6);
      }
    });
    /* nova splash preview around hovered tile */
    if (nova && ui.hover && EW.inRange(sel, ui.hover, ability)) {
      [[0,0],[1,0],[-1,0],[0,1],[0,-1]].forEach(function (d) {
        var tx = ui.hover.x + d[0], ty = ui.hover.y + d[1];
        if (!EW.inBoard(tx, ty)) return;
        var p = tileXY(tx, ty);
        ctx.fillStyle = 'rgba(255,190,60,0.5)';
        ctx.fillRect(p.px + 5, p.py + 5, EW.TILE - 10, EW.TILE - 10);
        ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3;
        ctx.strokeRect(p.px + 5, p.py + 5, EW.TILE - 10, EW.TILE - 10);
      });
      var hp = tileXY(ui.hover.x, ui.hover.y);
      text(ctx, 'NOVA 9', hp.px + 35, hp.py + 12, 13, '#fff3c4', 'center', 'bold');
    }
  }
  /* path preview */
  if (sel && ui.moveRange && ui.hover && !sel.acted && !ui.abilityMode && state.phase === 'player' &&
      ui.moveRange[EW.key(ui.hover.x, ui.hover.y)] &&
      ui.moveRange[EW.key(ui.hover.x, ui.hover.y)].stoppable !== false) {
    var path = EW.pathTo(ui.moveRange, ui.hover.x, ui.hover.y);
    if (path && path.length > 1) {
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
      ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
      ctx.beginPath();
      path.forEach(function (step, i) {
        var cx = EW.BOARD_X + step.x * EW.TILE + 35, cy = EW.BOARD_Y + step.y * EW.TILE + 35;
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      });
      ctx.stroke(); ctx.setLineDash([]);
      var last = path[path.length - 1];
      var cell = ui.moveRange[EW.key(last.x, last.y)];
      text(ctx, 'move ' + cell.cost + '/' + sel.move,
        EW.BOARD_X + last.x * EW.TILE + 35, EW.BOARD_Y + last.y * EW.TILE + 60, 12, '#fff3c4', 'center', 'bold');
    }
  }
  /* hover + keyboard cursor */
  if (ui.hover && state.screen === 'play') {
    var hp2 = tileXY(ui.hover.x, ui.hover.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.4;
    ctx.strokeRect(hp2.px + 1.5, hp2.py + 1.5, EW.TILE - 3, EW.TILE - 3);
  }
  if (ui.cursor && ui.cursorOn) {
    var cp = tileXY(ui.cursor.x, ui.cursor.y);
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3;
    var L = 14;
    [[cp.px + 3, cp.py + 3, 1, 1], [cp.px + EW.TILE - 3, cp.py + 3, -1, 1],
     [cp.px + 3, cp.py + EW.TILE - 3, 1, -1], [cp.px + EW.TILE - 3, cp.py + EW.TILE - 3, -1, -1]
    ].forEach(function (c) {
      ctx.beginPath();
      ctx.moveTo(c[0] + c[2] * L, c[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(c[0], c[1] + c[3] * L);
      ctx.stroke();
    });
  }

  /* units, back row first */
  var sorted = state.units.filter(function (u) { return u.hp > 0; })
    .slice().sort(function (a, b) { return a.y - b.y; });
  sorted.forEach(function (u) {
    var cx = EW.BOARD_X + u.x * EW.TILE + 35 + (u.animX || 0);
    var cy = EW.BOARD_Y + u.y * EW.TILE + 40 + (u.animY || 0);
    var isSel = sel === u;
    var isForecast = ui.forecastTarget === u;
    /* team ring */
    ctx.strokeStyle = u.team === 'player' ? '#ffc95e' : '#ff6a5e';
    ctx.lineWidth = isSel ? 4 : 2.6;
    ctx.beginPath(); ctx.ellipse(cx, cy + 24, 24, 8, 0, 0, 7); ctx.stroke();
    if (isSel) {
      var pulse = 27 + Math.sin(time / 220) * 2.4;
      ctx.strokeStyle = 'rgba(255,233,168,0.9)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(cx, cy + 24, pulse, pulse * 0.34, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 52); ctx.lineTo(cx + 8, cy - 52); ctx.lineTo(cx, cy - 42);
      ctx.closePath(); ctx.fill();
    }
    if (isForecast) {
      ctx.strokeStyle = '#ff4a3d'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(cx, cy - 4, 30, 0, 7); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 38, cy - 4); ctx.lineTo(cx - 24, cy - 4);
      ctx.moveTo(cx + 24, cy - 4); ctx.lineTo(cx + 38, cy - 4);
      ctx.moveTo(cx, cy - 42); ctx.lineTo(cx, cy - 28);
      ctx.stroke();
    }
    ctx.save();
    if (u.acted && u.team === 'player' && state.phase === 'player') ctx.globalAlpha = 0.52;
    if (u.flashUntil && time < u.flashUntil) {
      ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 22;
    }
    EW.drawFigure(ctx, u, cx, cy, 1, time);
    ctx.restore();
    /* name + hp bar */
    var bw = 52, bx = cx - bw / 2, by = cy - 44;
    ctx.fillStyle = 'rgba(12,9,28,0.78)';
    rr(ctx, bx - 2, by - 13, bw + 4, 24, 5); ctx.fill();
    text(ctx, u.name, cx, by - 5.5, 10.5, u.team === 'player' ? '#ffe9a8' : '#ffb3a8', 'center', 'bold');
    ctx.fillStyle = '#3a3358'; ctx.fillRect(bx, by + 2, bw, 6);
    var frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#6fce62' : (frac > 0.25 ? '#f2b04e' : '#e84f43');
    ctx.fillRect(bx, by + 2, bw * frac, 6);
    text(ctx, u.hp + '/' + u.maxHp, cx, by + 5, 8.5, '#ffffff', 'center', 'bold');
    if (u.stunned) text(ctx, 'STUNNED', cx, cy + 38, 10, '#aef2ff', 'center', 'bold');
    else if (u.poison > 0) text(ctx, 'POISON ' + u.poison, cx, cy + 38, 10, '#b8e986', 'center', 'bold');
    else if (u.acted && u.team === 'player' && state.phase === 'player') {
      text(ctx, 'DONE', cx, cy + 38, 10, '#cfc8e8', 'center', 'bold');
    }
  });

  /* particles + floaters */
  state.particles.forEach(function (p) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  });
  ctx.globalAlpha = 1;
  state.floaters.forEach(function (f) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    text(ctx, f.str, f.x, f.y, f.size || 21, f.color, 'center', 'bold');
  });
  ctx.globalAlpha = 1;
}

/* ---------- top bar / turn strip ---------- */
function drawTopBar(ctx, state, ui, time) {
  ctx.fillStyle = 'rgba(24,18,52,0.92)';
  rr(ctx, 16, 10, 1248, 58, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,94,0.45)'; ctx.lineWidth = 1.6;
  rr(ctx, 16, 10, 1248, 58, 11); ctx.stroke();
  text(ctx, 'EMBERLINE WATCH', 34, 31, 19, '#ffc95e', 'left', 'bold', 'Georgia, serif');
  text(ctx, 'lantern-keepers vs ash-wraiths', 34, 53, 11.5, '#b8aede');
  var phaseLabel = state.phase === 'player' ? 'YOUR MOVE' :
                   state.phase === 'enemy' ? 'ASH-WRAITHS MOVE' : '...';
  text(ctx, 'ROUND ' + state.round, 330, 31, 19, '#ffffff', 'left', 'bold');
  text(ctx, phaseLabel, 330, 53, 12.5,
    state.phase === 'player' ? '#8fe388' : '#ff9a8a', 'left', 'bold');
  /* turn order strip */
  text(ctx, 'TURN ORDER', 492, 20, 10, '#b8aede', 'left', 'bold');
  var strip = state.units.filter(function (u) { return u.hp > 0; })
    .slice().sort(function (a, b) {
      if (a.team !== b.team) return a.team === 'player' ? -1 : 1;
      return a.id - b.id;
    });
  strip.forEach(function (u, i) {
    var cx = 512 + i * 34, cy = 46;
    var active = state.phase === 'player' ? (u.team === 'player' && !u.acted)
                                         : (state.activeEnemy === u);
    ctx.fillStyle = u.team === 'player' ? '#4a3a1c' : '#4a2430';
    ctx.beginPath(); ctx.arc(cx, cy, 14.5, 0, 7); ctx.fill();
    ctx.strokeStyle = active ? '#ffd75e' : (u.team === 'player' ? '#c9963e' : '#a8504a');
    ctx.lineWidth = active ? 3 : 1.8;
    ctx.beginPath(); ctx.arc(cx, cy, 14.5, 0, 7); ctx.stroke();
    ctx.save();
    if (u.team === 'player' && u.acted && state.phase === 'player') ctx.globalAlpha = 0.45;
    text(ctx, EW.CLASSES[u.cls].glyph, cx, cy + 0.5, 14,
      u.team === 'player' ? '#ffe9a8' : '#ffb3a8', 'center', 'bold');
    ctx.restore();
    if (u.team === 'player' && u.acted) text(ctx, '✓', cx + 10, cy - 10, 12, '#8fe388', 'center', 'bold');
  });
  var endBtn = EW.addButton(ui, 'endTurn', 1006, 18, 148, 42, 'END TURN  (E)',
    state.screen === 'play' && state.phase === 'player' && !state.busy);
  drawButton(ctx, ui, endBtn, 'primary');
  var muteBtn = EW.addButton(ui, 'mute', 1164, 18, 44, 42, EW.Audio.isMuted() ? '✕♪' : '♪', true);
  drawButton(ctx, ui, muteBtn, 'plain');
  var helpBtn = EW.addButton(ui, 'help', 1214, 18, 38, 42, '?', true);
  drawButton(ctx, ui, helpBtn, 'plain');
}

/* ---------- side panel ---------- */
function panelBox(ctx, y, h, title) {
  ctx.fillStyle = 'rgba(28,21,58,0.94)';
  rr(ctx, EW.PANEL_X, y, EW.PANEL_W, h, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,94,0.4)'; ctx.lineWidth = 1.6;
  rr(ctx, EW.PANEL_X, y, EW.PANEL_W, h, 11); ctx.stroke();
  if (title) text(ctx, title, EW.PANEL_X + 16, y + 17, 11.5, '#b8aede', 'left', 'bold');
}

function drawSidePanel(ctx, state, ui, time) {
  var px = EW.PANEL_X;
  var foes = state.units.filter(function (u) { return u.team === 'enemy' && u.hp > 0; }).length;
  var squad = state.units.filter(function (u) { return u.team === 'player' && u.hp > 0; }).length;
  panelBox(ctx, 84, 52, null);
  text(ctx, '⚑ Rout the ash-wraiths', px + 16, 104, 17, '#ffe9a8', 'left', 'bold');
  text(ctx, foes + ' wraiths remain  •  ' + squad + '/5 keepers standing  •  ' +
    EW.DIFFICULTY[state.difficulty].label, px + 16, 125, 12, '#cfc8e8');

  /* unit card: selected, else hovered */
  var card = ui.selected || ui.hoverUnit;
  panelBox(ctx, 146, 176, card ? (card.team === 'player' ? 'LANTERN-KEEPER' : 'ASH-WRAITH') : 'UNIT');
  if (card) {
    var c = EW.CLASSES[card.cls];
    ctx.fillStyle = card.team === 'player' ? 'rgba(255,201,94,0.14)' : 'rgba(255,106,94,0.13)';
    rr(ctx, px + 14, 172, 86, 108, 9); ctx.fill();
    EW.drawFigure(ctx, card, px + 57, 238, 1.55, time);
    text(ctx, card.name + ' — ' + c.name, px + 114, 184, 19, '#ffffff', 'left', 'bold');
    /* hp bar */
    ctx.fillStyle = '#3a3358'; rr(ctx, px + 114, 198, 228, 16, 5); ctx.fill();
    var frac = Math.max(0, card.hp / card.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#6fce62' : (frac > 0.25 ? '#f2b04e' : '#e84f43');
    if (frac > 0) { rr(ctx, px + 114, 198, Math.max(10, 228 * frac), 16, 5); ctx.fill(); }
    text(ctx, 'HP ' + card.hp + ' / ' + card.maxHp, px + 228, 206, 12.5, '#ffffff', 'center', 'bold');
    var range = card.rMin === card.rMax ? String(card.rMax) : card.rMin + '-' + card.rMax;
    text(ctx, 'Move ' + card.move + '   ATK ' + card.atk + '   DEF ' + card.def + '   Range ' + range,
      px + 114, 230, 14.5, '#ffe9a8', 'left', 'bold');
    var terr = EW.terrainAt(card.x, card.y);
    text(ctx, 'On ' + terr.name + (terr.def ? ' (+' + terr.def + ' DEF)' : '') +
      (card.stunned ? '  •  STUNNED' : '') + (card.poison ? '  •  poison ' + card.poison : ''),
      px + 114, 251, 12.5, '#cfc8e8');
    wrapText(ctx, c.blurb, px + 114, 271, 232, 16, 12.5, '#b8aede');
    if (c.ability) {
      var cd = card.cooldown || 0;
      text(ctx, '✦ ' + c.ability.name + (cd > 0 ? '  (ready in ' + cd + ')' : '  (ready)'),
        px + 16, 300, 13.5, cd > 0 ? '#8d84b8' : '#ffd75e', 'left', 'bold');
      /* cooldown pips */
      for (var i = 0; i < c.ability.cd; i++) {
        ctx.fillStyle = i < c.ability.cd - cd ? '#ffd75e' : '#3a3358';
        ctx.beginPath(); ctx.arc(px + 330 - i * 16, 300, 5, 0, 7); ctx.fill();
      }
    }
  } else {
    text(ctx, 'Click a keeper (gold ring)', px + 16, 196, 16, '#ffffff', 'left', 'bold');
    text(ctx, 'Blue tiles = where they can move.', px + 16, 224, 13.5, '#cfc8e8');
    text(ctx, 'Red tiles = foes they can strike.', px + 16, 246, 13.5, '#cfc8e8');
    text(ctx, 'Hover any unit or tile to inspect it.', px + 16, 268, 13.5, '#cfc8e8');
    text(ctx, 'Each keeper moves + acts once per round.', px + 16, 296, 13, '#8fe388', 'left', 'bold');
  }

  /* forecast + actions */
  panelBox(ctx, 332, 158, ui.forecast ? 'DAMAGE FORECAST' : 'ACTIONS');
  if (ui.forecast && ui.selected && ui.forecastTarget) {
    var f = ui.forecast, a = ui.selected, d = ui.forecastTarget;
    text(ctx, a.name + '  →  ' + d.name, px + 16, 366, 17, '#ffffff', 'left', 'bold');
    text(ctx, 'Damage ' + f.dmgLo + '-' + f.dmgHi + '   Hit ' + f.hit + '%   Crit ' + f.crit + '%',
      px + 16, 392, 15.5, '#ffb3a8', 'left', 'bold');
    var line2 = f.kills ? 'This would destroy the wraith.' :
      (f.counter !== null ? 'Counterattack: ' + f.counter + ' damage back.' : 'No counterattack.');
    text(ctx, line2, px + 16, 414, 13.5, f.kills ? '#8fe388' : '#cfc8e8');
    if (f.note) text(ctx, f.note, px + 16, 433, 12.5, '#b8aede');
    var confirm = EW.addButton(ui, 'confirmAttack', px + 16, 444, 210, 38, '⚔  ATTACK!', true);
    drawButton(ctx, ui, confirm, 'danger');
    var cancel = EW.addButton(ui, 'cancelForecast', px + 236, 444, 120, 38, 'Cancel', true);
    drawButton(ctx, ui, cancel, 'plain');
  } else if (ui.selected && ui.selected.team === 'player' && state.phase === 'player') {
    var sel = ui.selected, sc = EW.CLASSES[sel.cls];
    var hint = sel.acted ? sel.name + ' has acted this round.' :
      ui.abilityMode ? 'Choose a target for ' + sc.ability.name + ' (Esc to cancel).' :
      ui.mode === 'moved' ? 'Now attack, use an ability, or Wait.' :
      'Click a blue tile to move, or a red-ringed foe to strike.';
    wrapText(ctx, hint, px + 16, 366, 340, 18, 13.5, '#ffffff');
    var abLabel = '✦ ' + sc.ability.name + (sel.cooldown > 0 ? ' (' + sel.cooldown + ')' : '');
    var ab = EW.addButton(ui, 'ability', px + 16, 398, 210, 40, abLabel,
      !sel.acted && sel.cooldown === 0 && !state.busy);
    drawButton(ctx, ui, ab, ui.abilityMode ? 'gold' : 'plain');
    var wait = EW.addButton(ui, 'wait', px + 236, 398, 120, 40, 'Wait', !sel.acted && !state.busy);
    drawButton(ctx, ui, wait, 'plain');
    var undo = EW.addButton(ui, 'undo', px + 16, 446, 160, 36, '↩ Undo move',
      ui.mode === 'moved' && !state.busy);
    drawButton(ctx, ui, undo, 'plain');
    var deselect = EW.addButton(ui, 'deselect', px + 186, 446, 170, 36, 'Deselect (Esc)', true);
    drawButton(ctx, ui, deselect, 'plain');
  } else if (state.phase === 'enemy') {
    text(ctx, 'The ash-wraiths are moving…', px + 16, 378, 16, '#ffb3a8', 'left', 'bold');
    text(ctx, 'Watch who they hunt, then answer.', px + 16, 404, 13.5, '#cfc8e8');
  } else {
    text(ctx, 'Select a keeper to see their options.', px + 16, 378, 14.5, '#cfc8e8');
    text(ctx, 'Tab cycles keepers who can still act.', px + 16, 404, 13.5, '#b8aede');
  }

  /* terrain */
  panelBox(ctx, 500, 78, 'TERRAIN');
  var hx = ui.hover ? ui.hover.x : (card ? card.x : 4);
  var hy = ui.hover ? ui.hover.y : (card ? card.y : 4);
  var ht = EW.terrainAt(hx, hy);
  text(ctx, ht.name, px + 16, 536, 16, '#ffe9a8', 'left', 'bold');
  wrapText(ctx, ht.desc, px + 16, 557, 340, 16, 12.5, '#cfc8e8');

  /* log */
  panelBox(ctx, 588, 126, 'BATTLE LOG');
  var entries = state.log.slice(-5);
  entries.forEach(function (entry, i) {
    text(ctx, '• ' + entry, px + 16, 622 + i * 18, 12.5,
      i === entries.length - 1 ? '#ffffff' : '#a99fd0');
  });
}

function drawBottomBar(ctx, state, ui) {
  ctx.fillStyle = 'rgba(24,18,52,0.92)';
  rr(ctx, 16, 728, 1248, 58, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,94,0.35)'; ctx.lineWidth = 1.4;
  rr(ctx, 16, 728, 1248, 58, 11); ctx.stroke();
  var ready = state.units.filter(function (u) {
    return u.team === 'player' && u.hp > 0 && !u.acted;
  }).length;
  var msg = state.phase === 'player'
    ? (ready > 0 ? ready + ' keeper' + (ready === 1 ? '' : 's') + ' can still act. Move, strike, then End Turn.'
                 : 'All keepers have acted — press End Turn (E).')
    : 'Enemy phase: wraiths hunt the nearest and weakest keeper.';
  text(ctx, msg, 34, 748, 15, '#ffffff', 'left', 'bold');
  text(ctx, 'Mouse: select / move / attack   •   Arrows or WASD + Enter: cursor   •   Tab: next keeper   •   Space: wait   •   E: end turn   •   Esc: cancel',
    34, 770, 12, '#b8aede');
}

/* ---------- overlays ---------- */
function dimBoard(ctx) {
  ctx.fillStyle = 'rgba(12,8,32,0.72)';
  ctx.fillRect(0, 0, EW.W, EW.H);
}

function drawTitle(ctx, state, ui, time) {
  dimBoard(ctx);
  var cx = EW.W / 2;
  text(ctx, 'EMBERLINE WATCH', cx, 108, 76, '#ffc95e', 'center', 'bold', 'Georgia, serif');
  text(ctx, 'Five lantern-keepers hold a mountain pass against the ash-wraiths.',
    cx, 158, 20, '#f3ead0', 'center', 'normal', 'Georgia, serif');
  text(ctx, 'A turn-based tactics battle: move on the grid, mind the terrain, rout every wraith.',
    cx, 188, 15, '#cfc8e8', 'center');
  /* class roster */
  var roster = ['warden', 'archer', 'mage', 'scout', 'mender'];
  roster.forEach(function (cls, i) {
    var x = cx - 340 + i * 170;
    ctx.fillStyle = 'rgba(40,30,80,0.9)';
    rr(ctx, x - 76, 216, 152, 128, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,201,94,0.5)'; ctx.lineWidth = 1.6;
    rr(ctx, x - 76, 216, 152, 128, 12); ctx.stroke();
    EW.drawFigure(ctx, { cls: cls, x: i, y: 0 }, x, 272, 1.25, time);
    text(ctx, EW.CLASSES[cls].name, x, 318, 15, '#ffffff', 'center', 'bold');
    var c = EW.CLASSES[cls];
    text(ctx, 'HP ' + c.hp + ' · Move ' + c.move, x, 336, 11.5, '#b8aede', 'center');
  });
  /* how to play */
  ctx.fillStyle = 'rgba(28,21,58,0.95)';
  rr(ctx, cx - 430, 362, 860, 168, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,94,0.45)'; ctx.lineWidth = 1.8;
  rr(ctx, cx - 430, 362, 860, 168, 14); ctx.stroke();
  text(ctx, 'HOW TO PLAY', cx, 388, 15, '#ffc95e', 'center', 'bold');
  var lines = [
    'Click a keeper: blue tiles show movement, red rings show foes in range. Click a tile to move (path + cost previewed).',
    'Click a foe to see the damage forecast — hit %, damage, counterattack — then confirm. Abilities have cooldowns.',
    'Forest gives cover, hills extend ranged attacks, the stream forces a bridge fight, the shrine heals.',
    'Every keeper acts once, then End Turn: the wraiths move and strike. Rout them all to win; lose every keeper and the pass falls.',
    'Keyboard: arrows/WASD + Enter, Tab next keeper, Space wait, E end turn, Esc cancel.'
  ];
  lines.forEach(function (l, i) {
    text(ctx, l, cx, 416 + i * 23, 13.5, '#e8e2f8', 'center');
  });
  text(ctx, 'CHOOSE DIFFICULTY', cx, 562, 14, '#b8aede', 'center', 'bold');
  var diffs = [
    ['story', 'STORY', '7 weaker wraiths'],
    ['standard', 'STANDARD', '8 wraiths'],
    ['hard', 'HARD', '9 stronger wraiths']
  ];
  diffs.forEach(function (d, i) {
    var x = cx - 360 + i * 248;
    var btn = EW.addButton(ui, 'diff:' + d[0], x, 584, 224, 64, d[1], true);
    drawButton(ctx, ui, btn, d[0] === 'standard' ? 'primary' : 'plain');
    text(ctx, d[2], x + 112, 666, 12.5, '#b8aede', 'center');
  });
  text(ctx, 'Sound on for lantern chimes and ember crackle — ♪ toggles mute.', cx, 706, 12.5, '#8d84b8', 'center');
}

function drawEnd(ctx, state, ui, time) {
  dimBoard(ctx);
  var cx = EW.W / 2;
  var won = state.screen === 'victory';
  ctx.fillStyle = 'rgba(28,21,58,0.97)';
  rr(ctx, cx - 340, 150, 680, 470, 18); ctx.fill();
  ctx.strokeStyle = won ? '#ffc95e' : '#c94f43'; ctx.lineWidth = 3;
  rr(ctx, cx - 340, 150, 680, 470, 18); ctx.stroke();
  text(ctx, won ? 'THE PASS HOLDS' : 'THE LANTERNS GO DARK', cx, 222, 46,
    won ? '#ffc95e' : '#ff9a8a', 'center', 'bold', 'Georgia, serif');
  text(ctx, won ? 'Every ash-wraith is routed. Dawn finds the road open.'
                : 'The last keeper falls, and ash takes the pass.',
    cx, 266, 16.5, '#f3ead0', 'center');
  if (won) {
    text(ctx, state.grade, cx, 352, 110, '#ffd75e', 'center', 'bold', 'Georgia, serif');
    text(ctx, 'GRADE', cx, 414, 14, '#b8aede', 'center', 'bold');
  }
  var standing = state.units.filter(function (u) { return u.team === 'player' && u.hp > 0; }).length;
  text(ctx, 'Rounds used: ' + state.round + '      Keepers standing: ' + standing + '/5' +
    '      Wraiths routed: ' + state.kills,
    cx, won ? 452 : 360, 17, '#ffffff', 'center', 'bold');
  text(ctx, EW.DIFFICULTY[state.difficulty].label + ' difficulty', cx, won ? 482 : 392, 14, '#b8aede', 'center');
  var again = EW.addButton(ui, 'playAgain', cx - 250, 516, 240, 58, 'PLAY AGAIN', true);
  drawButton(ctx, ui, again, 'primary');
  var title = EW.addButton(ui, 'toTitle', cx + 10, 516, 240, 58, 'TITLE SCREEN', true);
  drawButton(ctx, ui, title, 'plain');
}

function drawHelp(ctx, ui) {
  dimBoard(ctx);
  var cx = EW.W / 2;
  ctx.fillStyle = 'rgba(28,21,58,0.98)';
  rr(ctx, cx - 400, 130, 800, 530, 16); ctx.fill();
  ctx.strokeStyle = '#ffc95e'; ctx.lineWidth = 2.4;
  rr(ctx, cx - 400, 130, 800, 530, 16); ctx.stroke();
  text(ctx, 'FIELD GUIDE', cx, 172, 32, '#ffc95e', 'center', 'bold', 'Georgia, serif');
  var lines = [
    ['Goal', 'Rout every ash-wraith. If all five keepers fall, you lose.'],
    ['Your phase', 'Each keeper may move once and act once, in any order. Blue = movement, red = strike range.'],
    ['Forecast', 'Click a foe in range: damage, hit %, crit and counterattack are shown before you commit.'],
    ['Terrain', 'Forest: +2 DEF, -20% to be hit, slow. Hill: +1 DEF, ranged +1 range. Stream: impassable.'],
    ['', 'Shrine: end a turn there to mend 6 HP. Road and plain: open ground.'],
    ['Abilities', 'Shield Bash stuns, Piercing Shot ignores DEF, Ember Nova splashes, Backstab rewards teamwork,'],
    ['', 'Mend heals. Cooldown pips refill one per round.'],
    ['Wraiths', 'Husks shamble, Spitters poison at range 2, Brutes crush, Shades flank the wounded.'],
    ['Keys', 'Arrows/WASD + Enter, Tab next keeper, Space wait, E end turn, Esc cancel.']
  ];
  lines.forEach(function (l, i) {
    if (l[0]) text(ctx, l[0], cx - 368, 222 + i * 34, 15, '#ffd75e', 'left', 'bold');
    text(ctx, l[1], cx - 238, 222 + i * 34, 14.5, '#e8e2f8');
  });
  var close = EW.addButton(ui, 'closeHelp', cx - 110, 574, 220, 52, 'CLOSE', true);
  drawButton(ctx, ui, close, 'primary');
}

/* ---------- frame ---------- */
EW.drawFrame = function (ctx, state, ui, time) {
  ui.buttons = [];
  var g = ctx.createLinearGradient(0, 0, 0, EW.H);
  g.addColorStop(0, '#2b2150'); g.addColorStop(0.55, '#1d1740'); g.addColorStop(1, '#14102a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, EW.W, EW.H);
  /* drifting embers */
  for (var i = 0; i < 26; i++) {
    var ex = (EW.tileRand(i, 3, 7) * EW.W + time * 0.012 * (1 + (i % 3))) % EW.W;
    var ey = EW.H - ((EW.tileRand(i, 8, 2) * EW.H + time * 0.02 * (1 + (i % 4))) % EW.H);
    ctx.fillStyle = 'rgba(255,180,90,' + (0.25 + 0.35 * Math.abs(Math.sin(time / 900 + i))) + ')';
    ctx.beginPath(); ctx.arc(ex, ey, 1.8, 0, 7); ctx.fill();
  }
  ctx.save();
  if (state.shakeUntil && time < state.shakeUntil) {
    var mag = 5 * (state.shakeUntil - time) / 320;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  drawTopBar(ctx, state, ui, time);
  drawBoard(ctx, state, ui, time);
  drawSidePanel(ctx, state, ui, time);
  drawBottomBar(ctx, state, ui);
  ctx.restore();

  /* phase banner */
  if (state.banner && time < state.banner.until) {
    var left = state.banner.until - time;
    var alpha = Math.min(1, left / 350, (1400 - left) / 250 + 0.2);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = 'rgba(16,11,40,0.82)';
    rr(ctx, EW.W / 2 - 330, 318, 660, 104, 16); ctx.fill();
    ctx.strokeStyle = state.banner.color; ctx.lineWidth = 2.6;
    rr(ctx, EW.W / 2 - 330, 318, 660, 104, 16); ctx.stroke();
    text(ctx, state.banner.text, EW.W / 2, 356, 38, state.banner.color, 'center', 'bold', 'Georgia, serif');
    text(ctx, state.banner.sub, EW.W / 2, 394, 15.5, '#f3ead0', 'center');
    ctx.restore();
  }

  if (state.screen === 'title') drawTitle(ctx, state, ui, time);
  if (state.screen === 'victory' || state.screen === 'defeat') drawEnd(ctx, state, ui, time);
  if (ui.helpOpen) drawHelp(ctx, ui);
};
