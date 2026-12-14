'use strict';
/* Emberline Watch - game controller: state, input, combat, turn flow. */
var EW = window.EW || {};
window.EW = EW;

(function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var params = new URLSearchParams(window.location.search);
  var seed = parseInt(params.get('seed') || '0', 10) || (Math.random() * 1e9) | 0;

  function makeRng(s) {
    var a = s >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var state = null;
  var ui = {
    selected: null, mode: 'idle', moveRange: null, hover: null, hoverUnit: null,
    mouse: { x: -99, y: -99 }, buttons: [], abilityMode: false,
    forecast: null, forecastTarget: null, forecastLocked: false,
    cursor: { x: 3, y: 4 }, cursorOn: false, helpOpen: false, undoFrom: null
  };

  function makeUnit(id, cls, name, team, x, y, hpMul, atkBonus) {
    var c = EW.CLASSES[cls];
    var hp = Math.round(c.hp * (hpMul || 1));
    return {
      id: id, cls: cls, name: name, team: team, x: x, y: y,
      hp: hp, maxHp: hp, move: c.move, atk: c.atk + (atkBonus || 0), def: c.def,
      rMin: c.rMin, rMax: c.rMax, acted: false, cooldown: 0,
      stunned: false, poison: 0, animX: 0, animY: 0, flashUntil: 0, shrineUsed: false
    };
  }

  var FOE_NAMES = { husk: 'Husk', spitter: 'Spitter', brute: 'Brute', shade: 'Shade' };

  function newGame(difficulty) {
    var diff = EW.DIFFICULTY[difficulty] || EW.DIFFICULTY.standard;
    var units = [];
    var id = 1;
    EW.PLAYER_START.forEach(function (p) {
      units.push(makeUnit(id++, p.cls, p.name, 'player', p.x, p.y, 1, 0));
    });
    var counts = {};
    diff.foes.forEach(function (f) {
      counts[f[0]] = (counts[f[0]] || 0) + 1;
      units.push(makeUnit(id++, f[0], FOE_NAMES[f[0]] + ' ' + counts[f[0]],
        'enemy', f[1], f[2], diff.hpMul, diff.atkBonus));
    });
    state = {
      screen: 'play', phase: 'player', round: 1, difficulty: difficulty,
      units: units, log: ['Round 1: rout the ash-wraiths!'],
      floaters: [], particles: [], banner: null, busy: false,
      kills: 0, grade: '', activeEnemy: null, shakeUntil: 0,
      rng: makeRng(seed)
    };
    clearSelection();
    showBanner('ROUND 1', 'Rout the ash-wraiths — click a keeper to begin.', '#ffc95e');
    return state;
  }

  /* Mid-battle setups used to check specific moments (forecast, nova, endings). */
  function applyScene(scene) {
    if (!scene) return;
    var byCls = {};
    state.units.forEach(function (u) { if (u.team === 'player') byCls[u.cls] = u; });
    function place(u, x, y, hp) { u.x = x; u.y = y; if (hp) u.hp = hp; }
    if (scene === 'battle' || scene === 'win') {
      state.round = 3;
      place(byCls.warden, 5, 4, 27);
      place(byCls.archer, 4, 3, 22);
      place(byCls.mage, 4, 4, 16);
      place(byCls.scout, 4, 5, 19);
      place(byCls.mender, 3, 4, 20);
      var foes = state.units.filter(function (u) { return u.team === 'enemy'; });
      /* one of each wraith kind on show, clustered where the nova can bite */
      var cast = [
        ['husk', 6, 4, 17], ['spitter', 7, 5, 14], ['husk', 8, 3, 21],
        ['shade', 7, 2, 20], ['brute', 9, 4, 36], ['spitter', 9, 6, 18]
      ];
      foes.forEach(function (f) { f.hp = 0; });
      cast.forEach(function (c) {
        var f = foes.find(function (u) { return u.cls === c[0] && u.hp <= 0; });
        if (f) place(f, c[1], c[2], Math.min(f.maxHp, c[3]));
      });
      foes = foes.filter(function (u) { return u.hp > 0; });
      if (scene === 'win') {
        foes.forEach(function (f, i) { f.hp = i === 0 ? 5 : 0; });
        state.kills = 7;
        state.round = 4;
      }
      state.log = ['Sola scorched the Spitter for 8.', 'Bram holds the bridge.',
        'Round ' + state.round + ': rout the ash-wraiths!'];
      showBanner('ROUND ' + state.round, 'The wraiths press the bridge.', '#ffc95e');
    } else if (scene === 'lose') {
      state.round = 5;
      var spotsP = [[5, 4], [4, 3], [4, 5], [4, 6], [3, 4]];
      state.units.filter(function (u) { return u.team === 'player'; })
        .forEach(function (u, i) { place(u, spotsP[i][0], spotsP[i][1], 1); });
      var foes2 = state.units.filter(function (u) { return u.team === 'enemy'; });
      var spotsE = [[6, 4], [5, 3], [5, 5], [4, 4], [3, 3], [3, 5], [4, 2], [4, 7]];
      foes2.forEach(function (f, i) {
        if (i < spotsE.length && EW.terrainChar(spotsE[i][0], spotsE[i][1]) !== 'W') {
          place(f, spotsE[i][0], spotsE[i][1]);
        }
      });
      state.log = ['The line is breaking…'];
    }
  }

  function showBanner(text, sub, color) {
    state.banner = { text: text, sub: sub, color: color, until: performance.now() + 1400 };
  }
  function log(msg) { state.log.push(msg); }
  function sleep(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }

  function tileCenter(u) {
    return { x: EW.BOARD_X + u.x * EW.TILE + 35, y: EW.BOARD_Y + u.y * EW.TILE + 35 };
  }
  function floater(unit, str, color, size) {
    var c = tileCenter(unit);
    state.floaters.push({ x: c.x, y: c.y - 34, str: str, color: color, size: size || 21, life: 1.25 });
  }
  function burst(unit, color, n, speed) {
    var c = tileCenter(unit);
    for (var i = 0; i < (n || 14); i++) {
      var ang = Math.random() * Math.PI * 2;
      var v = (0.4 + Math.random()) * (speed || 1.6);
      state.particles.push({
        x: c.x, y: c.y - 6, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 0.8,
        r: 1.6 + Math.random() * 2.6, color: color, life: 0.7 + Math.random() * 0.6
      });
    }
  }

  function clearSelection() {
    ui.selected = null; ui.mode = 'idle'; ui.moveRange = null;
    ui.abilityMode = false; ui.forecast = null; ui.forecastTarget = null;
    ui.forecastLocked = false; ui.undoFrom = null;
  }

  function select(unit) {
    ui.selected = unit;
    ui.abilityMode = false;
    ui.forecast = null; ui.forecastTarget = null; ui.forecastLocked = false;
    ui.undoFrom = null;
    if (unit.team === 'player' && !unit.acted && state.phase === 'player') {
      ui.mode = 'selected';
      ui.moveRange = EW.movementRange(state, unit);
    } else {
      ui.mode = 'inspect';
      ui.moveRange = null;
    }
    ui.cursor = { x: unit.x, y: unit.y };
    EW.Audio.select();
  }

  function checkEnd() {
    if (state.screen !== 'play') return true;
    var foes = state.units.some(function (u) { return u.team === 'enemy' && u.hp > 0; });
    var squad = state.units.some(function (u) { return u.team === 'player' && u.hp > 0; });
    if (!foes) {
      var standing = state.units.filter(function (u) { return u.team === 'player' && u.hp > 0; }).length;
      state.grade = (state.round <= 5 && standing === 5) ? 'S' :
        (state.round <= 7 && standing >= 4) ? 'A' :
        (state.round <= 10 && standing >= 3) ? 'B' : 'C';
      state.screen = 'victory';
      EW.Audio.victory();
      log('Victory in ' + state.round + ' rounds!');
      return true;
    }
    if (!squad) {
      state.screen = 'defeat';
      EW.Audio.defeat();
      log('The pass has fallen.');
      return true;
    }
    return false;
  }

  async function applyDamage(unit, amount, color, label) {
    if (unit.hp <= 0) return;
    unit.hp = Math.max(0, unit.hp - amount);
    unit.flashUntil = performance.now() + 220;
    floater(unit, '-' + amount + (label ? ' ' + label : ''), color || '#ffd75e');
    burst(unit, unit.team === 'enemy' ? '#ffb84e' : '#ff8a7a', 12, 1.7);
    if (unit.hp <= 0) {
      burst(unit, '#ffc95e', 30, 2.6);
      floater(unit, unit.team === 'enemy' ? 'ROUTED!' : 'FALLEN', '#ffffff', 24);
      log(unit.name + (unit.team === 'enemy' ? ' is routed!' : ' has fallen!'));
      if (unit.team === 'enemy') state.kills += 1;
      EW.Audio.death();
      if (ui.selected === unit) clearSelection();
    }
    await sleep(340);
    checkEnd();
  }

  async function animateMove(unit, path) {
    for (var i = 1; i < path.length; i++) {
      var from = path[i - 1], to = path[i];
      var steps = 6;
      for (var s = 1; s <= steps; s++) {
        unit.animX = (to.x - from.x) * EW.TILE * (s / steps - 1);
        unit.animY = (to.y - from.y) * EW.TILE * (s / steps - 1);
        if (s === steps) { unit.x = to.x; unit.y = to.y; unit.animX = 0; unit.animY = 0; }
        await sleep(22);
      }
      EW.Audio.step();
    }
  }

  function finishAction(unit) {
    unit.acted = true;
    if (EW.terrainChar(unit.x, unit.y) === 'S' && !unit.shrineUsed && unit.hp > 0) {
      unit.shrineUsed = true;
      var healed = Math.min(6, unit.maxHp - unit.hp);
      if (healed > 0) {
        unit.hp += healed;
        floater(unit, '+' + healed + ' shrine', '#8fe388');
        log(unit.name + ' mends at the lantern shrine (+' + healed + ').');
        EW.Audio.heal();
      }
    }
    clearSelection();
    checkEnd();
  }

  /* One attack (or ability) from attacker onto defender, with counterattack. */
  async function strike(attacker, defender, ability) {
    var kind = ability ? ability.kind : 'basic';
    var f = EW.forecast(state, attacker, defender, ability);
    /* lunge / projectile flavour */
    var dx = Math.sign(defender.x - attacker.x), dy = Math.sign(defender.y - attacker.y);
    var ranged = EW.dist(attacker, defender) > 1;
    if (attacker.cls === 'archer') EW.Audio.bow();
    else if (attacker.cls === 'mage' || kind === 'nova') EW.Audio.fire();
    if (!ranged) {
      attacker.animX = dx * 16; attacker.animY = dy * 16;
      await sleep(130);
      attacker.animX = 0; attacker.animY = 0;
    } else {
      burst(defender, '#ffd75e', 8, 1.2);
      await sleep(200);
    }

    var roll = state.rng() * 100;
    if (roll >= f.hit) {
      floater(defender, 'MISS', '#cfc8e8', 20);
      var coverTerr = EW.terrainAt(defender.x, defender.y);
      log(attacker.name + ' misses ' + defender.name + ' (' + f.hit + '% to hit' +
        (coverTerr.cover ? ', ' + coverTerr.name + ' cover' : '') + ').');
      EW.Audio.miss();
      await sleep(380);
    } else {
      var crit = kind !== 'nova' && state.rng() < 0.10;
      var dmg = f.dmg + Math.floor(state.rng() * 3) - 1;
      if (crit) {
        dmg = Math.round(dmg * 1.5);
        state.shakeUntil = performance.now() + 320;
        EW.Audio.crit();
        log(attacker.name + ' lands a CRITICAL hit on ' + defender.name + ' for ' + dmg + '!');
      } else {
        EW.Audio.hit();
        log(attacker.name + ' hits ' + defender.name + ' for ' + dmg + '.');
      }
      await applyDamage(defender, dmg, crit ? '#ff5e4e' : '#ffd75e', crit ? 'CRIT' : '');
      if (defender.hp > 0 && kind === 'stun') {
        defender.stunned = true;
        floater(defender, 'STUNNED', '#aef2ff');
        log(defender.name + ' is stunned!');
        EW.Audio.stun();
        await sleep(300);
      }
      if (defender.hp > 0 && attacker.cls === 'spitter' && kind === 'basic') {
        defender.poison = 2;
        floater(defender, 'POISONED', '#b8e986');
        log(defender.name + ' is poisoned.');
      }
      /* Pyre Mage basic attacks splash */
      if (attacker.cls === 'mage' && kind === 'basic') {
        var neighbours = state.units.filter(function (u) {
          return u.hp > 0 && u.team === defender.team && u !== defender && EW.dist(u, defender) === 1;
        });
        for (var i = 0; i < neighbours.length; i++) {
          log('Ember splash scorches ' + neighbours[i].name + ' for 3.');
          await applyDamage(neighbours[i], 3, '#ffab5e', 'splash');
        }
      }
    }

    /* counterattack */
    if (defender.hp > 0 && attacker.hp > 0 && kind !== 'nova' && !defender.stunned &&
        EW.inRange(defender, attacker, null)) {
      await sleep(220);
      var cf = EW.forecast(state, defender, attacker, null);
      var counterDmg = Math.max(1, Math.floor(cf.dmg / 2));
      if (state.rng() * 100 < cf.hit) {
        log(defender.name + ' counterattacks ' + attacker.name + ' for ' + counterDmg + '.');
        EW.Audio.hit();
        await applyDamage(attacker, counterDmg, '#ffb3a8', 'counter');
      } else {
        floater(attacker, 'MISS', '#cfc8e8', 18);
        log(defender.name + '\'s counterattack misses.');
        EW.Audio.miss();
        await sleep(320);
      }
    }
    checkEnd();
  }

  async function castNova(mage, tx, ty) {
    EW.Audio.fire();
    state.shakeUntil = performance.now() + 320;
    var targets = state.units.filter(function (u) {
      return u.hp > 0 && u.team === 'enemy' &&
        Math.abs(u.x - tx) + Math.abs(u.y - ty) <= 1;
    });
    burst({ x: tx, y: ty }, '#ffab5e', 36, 3);
    log(mage.name + ' unleashes Ember Nova!');
    await sleep(260);
    for (var i = 0; i < targets.length; i++) {
      await applyDamage(targets[i], 9, '#ffab5e', 'nova');
    }
    if (!targets.length) log('The nova scorches empty ground.');
  }

  async function playerAttack(target, ability) {
    var unit = ui.selected;
    if (!unit || state.busy) return;
    state.busy = true;
    ui.forecast = null; ui.forecastTarget = null; ui.forecastLocked = false;
    if (ability) unit.cooldown = ability.cd;
    if (ability && ability.kind === 'heal') {
      var healed = Math.min(14, target.maxHp - target.hp);
      target.hp += healed;
      floater(target, '+' + healed, '#8fe388', 24);
      burst(target, '#ffe9a8', 16, 1.2);
      log(unit.name + ' mends ' + target.name + ' (+' + healed + ' HP).');
      EW.Audio.heal();
      await sleep(420);
    } else if (ability && ability.kind === 'nova') {
      await castNova(unit, target.x, target.y);
    } else {
      await strike(unit, target, ability);
    }
    state.busy = false;
    if (unit.hp > 0) finishAction(unit); else clearSelection();
  }

  async function endTurn() {
    if (state.phase !== 'player' || state.busy || state.screen !== 'play') return;
    clearSelection();
    state.phase = 'enemy';
    state.busy = true;
    showBanner('ASH-WRAITHS MOVE', 'They hunt the nearest and weakest keeper.', '#ff9a8a');
    EW.Audio.enemyTurn();
    log('— Wraiths move —');
    await sleep(650);
    await EW.runEnemyPhase(state, {
      sleep: sleep,
      animateMove: animateMove,
      strike: strike,
      applyDamage: applyDamage,
      log: log,
      floater: floater,
      checkEnd: checkEnd
    });
    state.busy = false;
    if (checkEnd()) return;
    /* new round */
    state.round += 1;
    state.phase = 'player';
    var poisoned = [];
    state.units.forEach(function (u) {
      if (u.team === 'player' && u.hp > 0) {
        u.acted = false;
        u.shrineUsed = false;
        if (u.cooldown > 0) u.cooldown -= 1;
        if (u.poison > 0) { u.poison -= 1; poisoned.push(u); }
      }
    });
    showBanner('ROUND ' + state.round, 'Your move — every keeper acts once.', '#8fe388');
    EW.Audio.turn();
    log('Round ' + state.round + ': your move.');
    for (var i = 0; i < poisoned.length; i++) {
      log(poisoned[i].name + ' suffers poison.');
      await applyDamage(poisoned[i], 2, '#b8e986', 'poison');
    }
    checkEnd();
  }

  function cycleUnits() {
    var ready = state.units.filter(function (u) {
      return u.team === 'player' && u.hp > 0 && !u.acted;
    });
    if (!ready.length) return;
    var idx = ui.selected ? ready.indexOf(ui.selected) : -1;
    select(ready[(idx + 1) % ready.length]);
  }

  /* ---------- input ---------- */
  function fitCanvas() {
    var scale = Math.min(window.innerWidth / EW.W, window.innerHeight / EW.H);
    canvas.style.width = Math.floor(EW.W * scale) + 'px';
    canvas.style.height = Math.floor(EW.H * scale) + 'px';
  }
  window.addEventListener('resize', fitCanvas);
  fitCanvas();

  function eventPos(ev) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * EW.W / rect.width,
      y: (ev.clientY - rect.top) * EW.H / rect.height
    };
  }
  function tileAt(pos) {
    var x = Math.floor((pos.x - EW.BOARD_X) / EW.TILE);
    var y = Math.floor((pos.y - EW.BOARD_Y) / EW.TILE);
    return EW.inBoard(x, y) ? { x: x, y: y } : null;
  }

  canvas.addEventListener('mousemove', function (ev) {
    ui.mouse = eventPos(ev);
    ui.hover = tileAt(ui.mouse);
    ui.hoverUnit = ui.hover ? EW.unitAt(state, ui.hover.x, ui.hover.y) : null;
    var overButton = ui.buttons.some(function (b) {
      return b.enabled && ui.mouse.x >= b.x && ui.mouse.x <= b.x + b.w &&
        ui.mouse.y >= b.y && ui.mouse.y <= b.y + b.h;
    });
    canvas.style.cursor = overButton || ui.hover ? 'pointer' : 'default';
  });

  function handleButton(id) {
    EW.Audio.unlock();
    if (id === 'mute') { EW.Audio.toggleMute(); return; }
    if (id === 'help') { ui.helpOpen = true; return; }
    if (id === 'closeHelp') { ui.helpOpen = false; return; }
    if (id.indexOf('diff:') === 0) {
      newGame(id.slice(5));
      EW.Audio.turn();
      return;
    }
    if (id === 'playAgain') { newGame(state.difficulty); EW.Audio.turn(); return; }
    if (id === 'toTitle') { newGame(state.difficulty); state.screen = 'title'; return; }
    if (state.screen !== 'play' || state.busy) return;
    if (id === 'endTurn') { endTurn(); return; }
    if (!ui.selected) return;
    var sel = ui.selected;
    if (id === 'ability') {
      ui.abilityMode = !ui.abilityMode;
      ui.forecast = null; ui.forecastTarget = null; ui.forecastLocked = false;
      EW.Audio.select();
    } else if (id === 'wait') {
      if (!sel.acted) { log(sel.name + ' waits.'); finishAction(sel); }
    } else if (id === 'undo') {
      if (ui.undoFrom) {
        sel.x = ui.undoFrom.x; sel.y = ui.undoFrom.y;
        ui.undoFrom = null; ui.mode = 'selected';
        ui.moveRange = EW.movementRange(state, sel);
        log(sel.name + ' steps back.');
      }
    } else if (id === 'deselect') {
      clearSelection();
    } else if (id === 'confirmAttack') {
      if (ui.forecastTarget) {
        playerAttack(ui.forecastTarget,
          ui.abilityMode ? EW.CLASSES[sel.cls].ability : null);
      }
    } else if (id === 'cancelForecast') {
      ui.forecast = null; ui.forecastTarget = null; ui.forecastLocked = false;
    }
  }

  async function handleTile(tile) {
    if (state.screen !== 'play' || state.phase !== 'player' || state.busy || ui.helpOpen) return;
    var clicked = EW.unitAt(state, tile.x, tile.y);
    var sel = ui.selected;

    /* ability targeting */
    if (sel && ui.abilityMode && !sel.acted) {
      var ability = EW.CLASSES[sel.cls].ability;
      if (ability.kind === 'nova') {
        if (EW.inRange(sel, tile, ability)) { playerAttack(tile, ability); return; }
      } else if (ability.kind === 'heal') {
        if (clicked && clicked.team === 'player' && EW.inRange(sel, clicked, ability)) {
          playerAttack(clicked, ability); return;
        }
      } else if (clicked && clicked.team === 'enemy' && EW.inRange(sel, clicked, ability)) {
        if (ui.forecastLocked && ui.forecastTarget === clicked) {
          playerAttack(clicked, ability);
        } else {
          ui.forecastTarget = clicked; ui.forecastLocked = true; EW.Audio.select();
        }
        return;
      }
      ui.abilityMode = false;
      return;
    }

    /* attack a foe in range (before or after moving) */
    if (sel && sel.team === 'player' && !sel.acted && clicked && clicked.team === 'enemy' &&
        EW.inRange(sel, clicked, null)) {
      if (ui.forecastLocked && ui.forecastTarget === clicked) {
        playerAttack(clicked, null);
      } else {
        ui.forecastTarget = clicked; ui.forecastLocked = true; EW.Audio.select();
      }
      return;
    }

    /* select a keeper */
    if (clicked && clicked.team === 'player') { select(clicked); return; }

    /* move */
    if (sel && sel.team === 'player' && !sel.acted && ui.mode === 'selected' && ui.moveRange) {
      var cell = ui.moveRange[EW.key(tile.x, tile.y)];
      if (cell && cell.stoppable === false) cell = null;
      if (cell && cell.cost > 0) {
        var path = EW.pathTo(ui.moveRange, tile.x, tile.y);
        ui.undoFrom = { x: sel.x, y: sel.y };
        state.busy = true;
        await animateMove(sel, path);
        state.busy = false;
        ui.mode = 'moved';
        ui.moveRange = null;
        EW.Audio.moveDone();
        log(sel.name + ' moves to ' + EW.terrainAt(sel.x, sel.y).name + '.');
        return;
      }
      if (cell && cell.cost === 0) {
        ui.mode = 'moved'; ui.moveRange = null; ui.undoFrom = null;
        return;
      }
    }

    /* inspect an enemy, or clear */
    if (clicked) { select(clicked); return; }
    clearSelection();
  }

  canvas.addEventListener('click', function (ev) {
    EW.Audio.unlock();
    var pos = eventPos(ev);
    ui.mouse = pos;
    for (var i = ui.buttons.length - 1; i >= 0; i--) {
      var b = ui.buttons[i];
      if (b.enabled && pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
        handleButton(b.id);
        return;
      }
    }
    var tile = tileAt(pos);
    if (tile) { ui.cursor = tile; handleTile(tile); }
  });

  document.addEventListener('keydown', function (ev) {
    var k = ev.key;
    if (k === 'Tab') { ev.preventDefault(); if (state.screen === 'play') cycleUnits(); return; }
    if (state.screen !== 'play') return;
    var dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
                 a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
    if (dirs[k]) {
      ui.cursorOn = true;
      ui.cursor.x = Math.max(0, Math.min(EW.COLS - 1, ui.cursor.x + dirs[k][0]));
      ui.cursor.y = Math.max(0, Math.min(EW.ROWS - 1, ui.cursor.y + dirs[k][1]));
      ui.hover = { x: ui.cursor.x, y: ui.cursor.y };
      ui.hoverUnit = EW.unitAt(state, ui.hover.x, ui.hover.y);
      ev.preventDefault();
    } else if (k === 'Enter') {
      EW.Audio.unlock();
      handleTile({ x: ui.cursor.x, y: ui.cursor.y });
    } else if (k === 'Escape') {
      if (ui.helpOpen) ui.helpOpen = false;
      else if (ui.abilityMode) ui.abilityMode = false;
      else if (ui.forecastLocked) {
        ui.forecastLocked = false; ui.forecastTarget = null; ui.forecast = null;
      } else clearSelection();
    } else if (k === 'e' || k === 'E') {
      endTurn();
    } else if (k === ' ') {
      ev.preventDefault();
      if (ui.selected && !ui.selected.acted && state.phase === 'player' && !state.busy) {
        log(ui.selected.name + ' waits.');
        finishAction(ui.selected);
      }
    }
  });

  /* forecast follows hover unless locked by a click */
  function updateForecast() {
    ui.hoverUnit = ui.hover ? EW.unitAt(state, ui.hover.x, ui.hover.y) : null;
    var sel = ui.selected;
    if (!sel || sel.team !== 'player' || sel.acted || state.phase !== 'player') {
      if (!ui.forecastLocked) { ui.forecast = null; ui.forecastTarget = null; }
      return;
    }
    var ability = ui.abilityMode ? EW.CLASSES[sel.cls].ability : null;
    if (ability && (ability.kind === 'heal' || ability.kind === 'nova')) {
      ui.forecast = null;
      if (!ui.forecastLocked) ui.forecastTarget = null;
      return;
    }
    if (!ui.forecastLocked) {
      var hov = ui.hoverUnit;
      ui.forecastTarget = (hov && hov.team === 'enemy' && EW.inRange(sel, hov, ability)) ? hov : null;
    }
    ui.forecast = ui.forecastTarget
      ? EW.forecast(state, sel, ui.forecastTarget, ability) : null;
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(50, now - last);
    last = now;
    state.floaters.forEach(function (f) { f.y -= dt * 0.035; f.life -= dt / 1000; });
    state.floaters = state.floaters.filter(function (f) { return f.life > 0; });
    state.particles.forEach(function (p) {
      p.x += p.vx * dt / 16; p.y += p.vy * dt / 16; p.vy += 0.03 * dt / 16;
      p.life -= dt / 1000;
    });
    state.particles = state.particles.filter(function (p) { return p.life > 0; });
    updateForecast();
    EW.drawFrame(ctx, state, ui, now);
    requestAnimationFrame(frame);
  }

  /* boot: title over a live board, or straight into a named scene */
  newGame(params.get('difficulty') || 'standard');
  var scene = params.get('scene');
  if (scene) {
    applyScene(scene);
  } else {
    state.screen = 'title';
    state.banner = null;
  }

  /* small handle for automated play checks */
  window.EmberlineWatch = {
    state: function () { return state; },
    ui: function () { return ui; },
    start: function (d) { newGame(d || 'standard'); },
    endTurn: endTurn
  };

  requestAnimationFrame(frame);
})();
