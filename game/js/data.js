'use strict';
/* Emberline Watch - static data: terrain, map, unit classes, difficulties. */
var EW = window.EW || {};
window.EW = EW;

EW.COLS = 12;
EW.ROWS = 9;
EW.TILE = 70;
EW.BOARD_X = 24;
EW.BOARD_Y = 84;
EW.W = 1280;
EW.H = 800;

EW.TERRAIN = {
  '.': { name: 'Ember Plain', cost: 1, def: 0, cover: 0,  desc: 'Open ground. No cover.' },
  'R': { name: 'Old Road',    cost: 1, def: 0, cover: 0,  desc: 'Firm footing through the pass.' },
  'F': { name: 'Pine Forest', cost: 2, def: 2, cover: 20, desc: 'Slow going. +2 DEF, attackers -20% to hit.' },
  'H': { name: 'High Hill',   cost: 2, def: 1, cover: 10, desc: 'Slow climb. +1 DEF, ranged units +1 range and +10% to hit.' },
  'W': { name: 'Cold Stream', cost: 99, def: 0, cover: 0, desc: 'Impassable. The bridge is the only crossing.' },
  'S': { name: 'Lantern Shrine', cost: 1, def: 1, cover: 10, desc: 'End a unit\'s turn here to mend 6 HP. +1 DEF.' }
};

/* The pass: a stream splits the map, one road bridge at the middle row. */
EW.MAP = [
  '..FF.HH...F.',
  '.F...HH.F...',
  '..RR.WW..FF.',
  'F.RR.WW.HH..',
  '.SR....HH.F.',
  'F.RR.WW.HH..',
  '..RR.WW..FF.',
  '.F...HH.F...',
  '..FF.HH...F.'
];

EW.CLASSES = {
  warden: { name: 'Warden',    glyph: 'W', hp: 34, move: 4, atk: 11, def: 4, rMin: 1, rMax: 1,
            color: '#f2b04e', dark: '#8a5a1d',
            ability: { name: 'Shield Bash', cd: 3, rMin: 1, rMax: 1, kind: 'stun',
                       desc: '6 damage and stun: the wraith loses its next turn.' },
            blurb: 'Melee tank. Holds the bridge.' },
  archer: { name: 'Archer',    glyph: 'A', hp: 22, move: 5, atk: 10, def: 1, rMin: 2, rMax: 3,
            color: '#7fd08a', dark: '#2e6b3a',
            ability: { name: 'Piercing Shot', cd: 3, rMin: 2, rMax: 4, kind: 'pierce',
                       desc: 'Long shot that ignores all DEF.' },
            blurb: 'Range 2-3. Cannot shoot adjacent foes.' },
  mage:   { name: 'Pyre Mage', glyph: 'M', hp: 20, move: 4, atk: 12, def: 0, rMin: 2, rMax: 3,
            color: '#ff8a5c', dark: '#9c3d1e',
            ability: { name: 'Ember Nova', cd: 4, rMin: 2, rMax: 3, kind: 'nova',
                       desc: '9 damage to a tile and every tile beside it.' },
            blurb: 'Fire splashes onto neighbours of the target.' },
  scout:  { name: 'Scout',     glyph: 'S', hp: 24, move: 7, atk: 9,  def: 2, rMin: 1, rMax: 1,
            color: '#6fc3df', dark: '#275d75',
            ability: { name: 'Backstab', cd: 3, rMin: 1, rMax: 1, kind: 'backstab',
                       desc: '14 damage if an ally stands beside the target, else 9.' },
            blurb: 'Fast flanker. Strikes hardest with help.' },
  mender: { name: 'Mender',    glyph: 'H', hp: 22, move: 5, atk: 7,  def: 1, rMin: 1, rMax: 2,
            color: '#f6e3a1', dark: '#8f7a2e',
            ability: { name: 'Mend', cd: 2, rMin: 0, rMax: 3, kind: 'heal',
                       desc: 'Restore 14 HP to an ally (or herself).' },
            blurb: 'Heals the line, bolts wraiths when free.' },
  husk:   { name: 'Husk',    glyph: 'h', hp: 26, move: 4, atk: 9,  def: 2, rMin: 1, rMax: 1,
            color: '#9a8fb8', dark: '#4a4166', blurb: 'Shambling melee wraith.' },
  spitter:{ name: 'Spitter', glyph: 'p', hp: 18, move: 4, atk: 8,  def: 0, rMin: 2, rMax: 2,
            color: '#a8c46a', dark: '#55682c', blurb: 'Range 2. Its hits poison for 2 rounds.' },
  brute:  { name: 'Brute',   glyph: 'B', hp: 42, move: 3, atk: 14, def: 3, rMin: 1, rMax: 1,
            color: '#c46a6a', dark: '#6e2f2f', blurb: 'Slow, huge, hits like a falling gate.' },
  shade:  { name: 'Shade',   glyph: 's', hp: 20, move: 6, atk: 10, def: 1, rMin: 1, rMax: 1,
            color: '#7d7fd0', dark: '#34356e', blurb: 'Fast flanker that hunts the wounded.' }
};

EW.PLAYER_START = [
  { cls: 'warden', name: 'Bram',  x: 3, y: 4 },
  { cls: 'archer', name: 'Wren',  x: 2, y: 3 },
  { cls: 'mage',   name: 'Sola',  x: 2, y: 5 },
  { cls: 'scout',  name: 'Pell',  x: 3, y: 6 },
  { cls: 'mender', name: 'Iona',  x: 1, y: 4 }
];

EW.DIFFICULTY = {
  story:    { label: 'Story',    hpMul: 0.8,  atkBonus: -1,
              foes: [['husk',9,3],['husk',9,5],['spitter',10,4],['shade',10,2],
                     ['husk',10,6],['spitter',11,3],['brute',11,5]] },
  standard: { label: 'Standard', hpMul: 1.0,  atkBonus: 0,
              foes: [['husk',9,3],['husk',9,5],['spitter',10,2],['spitter',10,6],
                     ['shade',10,1],['shade',10,7],['husk',11,4],['brute',10,4]] },
  hard:     { label: 'Hard',     hpMul: 1.2,  atkBonus: 1,
              foes: [['husk',9,2],['husk',9,6],['spitter',10,3],['spitter',10,5],
                     ['shade',10,1],['shade',10,7],['husk',11,4],['brute',10,4],['shade',11,2]] }
};
