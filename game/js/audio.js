'use strict';
/* Emberline Watch - synthesized WebAudio sound effects, no audio files. */
var EW = window.EW || {};
window.EW = EW;

EW.Audio = (function () {
  var ctx = null;
  var muted = false;

  function ensure() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (muted) return;
    var ac = ensure();
    if (!ac) return;
    var t = ac.currentTime + (delay || 0);
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, delay) {
    if (muted) return;
    var ac = ensure();
    if (!ac) return;
    var t = ac.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(ac.sampleRate * dur));
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ac.createBufferSource();
    src.buffer = buf;
    var filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    var gain = ac.createGain();
    gain.gain.setValueAtTime(vol || 0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t);
  }

  return {
    unlock: function () { ensure(); },
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
    select: function () { tone(660, 0.07, 'triangle', 0.08, 880); },
    step: function () { noise(0.05, 0.05, 700); },
    moveDone: function () { tone(440, 0.09, 'triangle', 0.08, 554); },
    bow: function () { noise(0.16, 0.12, 2600); tone(1180, 0.14, 'sine', 0.05, 520); },
    fire: function () { noise(0.4, 0.2, 900); tone(180, 0.35, 'sawtooth', 0.05, 70); },
    hit: function () { noise(0.12, 0.18, 1500); tone(150, 0.12, 'square', 0.07, 80); },
    crit: function () { noise(0.25, 0.24, 2000); tone(880, 0.22, 'square', 0.09, 220); },
    miss: function () { noise(0.14, 0.07, 3200); },
    heal: function () { tone(523, 0.18, 'sine', 0.09); tone(784, 0.24, 'sine', 0.09, null, 0.12); },
    stun: function () { tone(220, 0.25, 'square', 0.08, 110); },
    death: function () { tone(320, 0.45, 'triangle', 0.12, 55); noise(0.35, 0.1, 600); },
    turn: function () { tone(392, 0.14, 'triangle', 0.09); tone(587, 0.18, 'triangle', 0.09, null, 0.12); },
    enemyTurn: function () { tone(233, 0.22, 'triangle', 0.1, 196); tone(175, 0.3, 'triangle', 0.1, 147, 0.16); },
    victory: function () {
      [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.34, 'triangle', 0.12, null, i * 0.15); });
    },
    defeat: function () {
      [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.4, 'triangle', 0.11, null, i * 0.18); });
    }
  };
})();
