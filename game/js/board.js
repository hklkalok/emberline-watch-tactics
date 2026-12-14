'use strict';
/* Emberline Watch - board rules: terrain, movement ranges, paths, forecasts. */
var EW = window.EW || {};
window.EW = EW;

EW.key = function (x, y) { return x + ',' + y; };
EW.inBoard = function (x, y) { return x >= 0 && y >= 0 && x < EW.COLS && y < EW.ROWS; };
EW.terrainAt = function (x, y) { return EW.TERRAIN[EW.MAP[y].charAt(x)]; };
EW.terrainChar = function (x, y) { return EW.MAP[y].charAt(x); };
EW.dist = function (a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); };

EW.unitAt = function (state, x, y) {
  for (var i = 0; i < state.units.length; i++) {
    var u = state.units[i];
    if (u.hp > 0 && u.x === x && u.y === y) return u;
  }
  return null;
};

/* Dijkstra over movement costs. Allies may be passed through but not stopped on;
   enemies block their tile outright. Returns map key -> {x,y,cost,prev}. */
EW.movementRange = function (state, unit) {
  var start = EW.key(unit.x, unit.y);
  var best = {};
  best[start] = { x: unit.x, y: unit.y, cost: 0, prev: null };
  var queue = [best[start]];
  var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length) {
    queue.sort(function (a, b) { return a.cost - b.cost; });
    var cur = queue.shift();
    if (cur.cost > best[EW.key(cur.x, cur.y)].cost) continue;
    for (var d = 0; d < 4; d++) {
      var nx = cur.x + dirs[d][0], ny = cur.y + dirs[d][1];
      if (!EW.inBoard(nx, ny)) continue;
      var terr = EW.terrainAt(nx, ny);
      if (terr.cost >= 99) continue;
      var occ = EW.unitAt(state, nx, ny);
      if (occ && occ.team !== unit.team) continue;
      var cost = cur.cost + terr.cost;
      if (cost > unit.move) continue;
      var k = EW.key(nx, ny);
      if (!best[k] || cost < best[k].cost) {
        best[k] = { x: nx, y: ny, cost: cost, prev: EW.key(cur.x, cur.y) };
        queue.push(best[k]);
      }
    }
  }
  /* Tiles occupied by allies are pass-through only: keep them in the map so
     path reconstruction can walk through them, but mark them not stoppable. */
  Object.keys(best).forEach(function (k) {
    var cell = best[k];
    var occ = EW.unitAt(state, cell.x, cell.y);
    cell.stoppable = !(occ && occ !== unit);
  });
  return best;
};

EW.pathTo = function (range, x, y) {
  var k = EW.key(x, y);
  if (!range[k]) return null;
  var path = [];
  while (k) {
    var cell = range[k];
    if (!cell) return null;
    path.unshift({ x: cell.x, y: cell.y });
    k = cell.prev;
  }
  return path;
};

/* Effective attack range: standing on a hill extends ranged attacks by one. */
EW.rangeOf = function (unit, ability) {
  var rMin = ability ? ability.rMin : unit.rMin;
  var rMax = ability ? ability.rMax : unit.rMax;
  if (rMax > 1 && EW.terrainChar(unit.x, unit.y) === 'H') rMax += 1;
  return { rMin: rMin, rMax: rMax };
};

EW.inRange = function (unit, target, ability) {
  var r = EW.rangeOf(unit, ability);
  var d = EW.dist(unit, target);
  return d >= r.rMin && d <= r.rMax;
};

/* All tiles a unit could strike from where it stands (for the red overlay). */
EW.attackTiles = function (unit, ability) {
  var r = EW.rangeOf(unit, ability);
  var tiles = [];
  for (var y = 0; y < EW.ROWS; y++) {
    for (var x = 0; x < EW.COLS; x++) {
      var d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= r.rMin && d <= r.rMax) tiles.push({ x: x, y: y });
    }
  }
  return tiles;
};

EW.hitChance = function (attacker, defender) {
  var chance = 90;
  chance -= EW.terrainAt(defender.x, defender.y).cover;
  if (EW.terrainChar(attacker.x, attacker.y) === 'H') chance += 10;
  if (defender.cls === 'shade') chance -= 10;
  return Math.max(35, Math.min(100, chance));
};

EW.baseDamage = function (attacker, defender, ignoreDef) {
  var def = ignoreDef ? 0 : defender.def + EW.terrainAt(defender.x, defender.y).def;
  return Math.max(1, attacker.atk - def);
};

/* Damage forecast shown before committing to an attack. */
EW.forecast = function (state, attacker, defender, ability) {
  var kind = ability ? ability.kind : 'basic';
  var dmg, hit = EW.hitChance(attacker, defender), note = '';
  if (kind === 'stun') { dmg = 6; note = 'Stuns on hit'; }
  else if (kind === 'pierce') { dmg = EW.baseDamage(attacker, defender, true); note = 'Ignores DEF'; }
  else if (kind === 'nova') { dmg = 9; hit = 100; note = 'Splashes neighbours'; }
  else if (kind === 'backstab') {
    var helped = state.units.some(function (u) {
      return u.hp > 0 && u.team === attacker.team && u !== attacker && EW.dist(u, defender) === 1;
    });
    dmg = helped ? 14 : 9;
    note = helped ? 'Ally beside target: full backstab' : 'No ally beside target';
  } else {
    dmg = EW.baseDamage(attacker, defender, false);
    if (attacker.cls === 'mage') note = 'Splash 3 to neighbours';
    if (attacker.cls === 'spitter') note = 'Poisons on hit';
  }
  var counter = null;
  var kills = dmg >= defender.hp;
  if (!kills && kind !== 'nova' && EW.inRange(defender, attacker, null)) {
    counter = Math.max(1, Math.floor(EW.baseDamage(defender, attacker, false) / 2));
  }
  return {
    dmg: dmg, dmgLo: Math.max(1, dmg - 1), dmgHi: dmg + 1, hit: hit,
    crit: 10, counter: counter, kills: kills, note: note
  };
};

/* Deterministic per-tile randomness so terrain speckles never flicker. */
EW.tileRand = function (x, y, salt) {
  var n = Math.sin(x * 127.1 + y * 311.7 + (salt || 0) * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
