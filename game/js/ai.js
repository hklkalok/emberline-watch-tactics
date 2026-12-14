'use strict';
/* Emberline Watch - ash-wraith AI: hunt the nearest and weakest, take kills,
   use cover, and avoid bunching up where the Pyre Mage can splash them. */
var EW = window.EW || {};
window.EW = EW;

EW.chooseEnemyAction = function (state, enemy) {
  var players = state.units.filter(function (u) { return u.team === 'player' && u.hp > 0; });
  if (!players.length) return null;
  var mageAlive = players.some(function (u) { return u.cls === 'mage'; });
  var range = EW.movementRange(state, enemy);
  var homeX = enemy.x, homeY = enemy.y;
  var best = null;

  Object.keys(range).forEach(function (k) {
    var cell = range[k];
    if (cell.stoppable === false) return;
    enemy.x = cell.x; enemy.y = cell.y;
    var terr = EW.terrainAt(cell.x, cell.y);
    var coverScore = terr.def * 3 + terr.cover * 0.08;
    /* Do not cluster beside other wraiths while the mage lives: Ember Nova bait. */
    var neighbours = state.units.filter(function (u) {
      return u.team === 'enemy' && u !== enemy && u.hp > 0 &&
        Math.abs(u.x - cell.x) + Math.abs(u.y - cell.y) === 1;
    }).length;
    var clusterPenalty = mageAlive ? neighbours * 5 : neighbours * 1.5;

    var attacked = false;
    players.forEach(function (target) {
      if (!EW.inRange(enemy, target, null)) return;
      attacked = true;
      var f = EW.forecast(state, enemy, target, null);
      var expected = Math.min(f.dmg, target.hp) * f.hit / 100;
      var score = expected * 4 + coverScore - clusterPenalty;
      if (f.kills) score += 70;                                  /* prefer kills */
      score += (target.maxHp - target.hp) * 0.35;                /* finish the wounded */
      if (enemy.cls === 'shade') score += (30 - target.hp) * 0.5;
      if (enemy.cls === 'spitter' && target.poison === 0) score += 7;
      if (target.cls === 'mender' || target.cls === 'mage') score += 5;
      if (f.counter !== null) score -= f.counter * 1.6;          /* mind the counter */
      score -= cell.cost * 0.4;
      if (!best || score > best.score) {
        best = { score: score, x: cell.x, y: cell.y, target: target };
      }
    });

    if (!attacked) {
      /* Advance on the most tempting keeper: close, wounded, or fragile. */
      var prey = null, preyScore = -Infinity;
      players.forEach(function (target) {
        var d = Math.abs(target.x - cell.x) + Math.abs(target.y - cell.y);
        var s = -d * 6 + (target.maxHp - target.hp) * 0.25 +
          (target.cls === 'mage' || target.cls === 'mender' ? 4 : 0);
        if (s > preyScore) { preyScore = s; prey = target; }
      });
      var score2 = preyScore + coverScore - clusterPenalty - cell.cost * 0.2;
      if (!best || score2 > best.score) {
        best = { score: score2, x: cell.x, y: cell.y, target: null };
      }
    }
  });

  enemy.x = homeX; enemy.y = homeY;
  if (best) best.path = EW.pathTo(range, best.x, best.y);
  return best;
};

/* Runs the whole enemy phase, one wraith at a time, with animation hooks
   supplied by the game controller. Resolves when the phase is over. */
EW.runEnemyPhase = async function (state, hooks) {
  var foes = state.units.filter(function (u) { return u.team === 'enemy' && u.hp > 0; });
  for (var i = 0; i < foes.length; i++) {
    var enemy = foes[i];
    if (enemy.hp <= 0) continue;
    if (state.screen !== 'play') return;
    state.activeEnemy = enemy;
    if (enemy.poison > 0) {
      enemy.poison -= 1;
      await hooks.applyDamage(enemy, 2, '#b8e986', 'poison');
      if (enemy.hp <= 0) continue;
    }
    if (enemy.stunned) {
      enemy.stunned = false;
      hooks.log(enemy.name + ' is stunned and loses its turn.');
      hooks.floater(enemy, 'STUNNED', '#aef2ff');
      await hooks.sleep(420);
      continue;
    }
    var action = EW.chooseEnemyAction(state, enemy);
    if (!action) continue;
    if (action.path && action.path.length > 1) {
      await hooks.animateMove(enemy, action.path);
    }
    if (action.target && action.target.hp > 0 && EW.inRange(enemy, action.target, null)) {
      await hooks.strike(enemy, action.target, null);
    } else {
      await hooks.sleep(160);
    }
    if (hooks.checkEnd()) return;
  }
  state.activeEnemy = null;
};
