(function () {
  "use strict";

  let audioCtx = null;
  let muted = false;
  const lastPlayed = {};

  function ensureCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function canPlay(tag, minGapMs) {
    if (muted) return false;
    const now = performance.now();
    if (lastPlayed[tag] && now - lastPlayed[tag] < minGapMs) return false;
    lastPlayed[tag] = now;
    return true;
  }

  function tone(freq, freqEnd, dur, type, vol, delay) {
    const ctx = ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd && freqEnd !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.05, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, delay) {
    const ctx = ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + (delay || 0);
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(filterFreq || 900, t0);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.05, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  window.VL_AUDIO = {
    setMuted(m) {
      muted = !!m;
    },
    isMuted() {
      return muted;
    },
    recruit() {
      if (!canPlay("recruit", 35)) return;
      tone(460, 620, 0.07, "triangle", 0.05);
    },
    remove() {
      if (!canPlay("remove", 35)) return;
      tone(420, 280, 0.07, "triangle", 0.045);
    },
    reorder() {
      if (!canPlay("reorder", 40)) return;
      tone(540, 680, 0.05, "sine", 0.035);
    },
    horn() {
      if (!canPlay("horn", 200)) return;
      tone(196, 196, 0.16, "sawtooth", 0.055, 0);
      tone(293.66, 293.66, 0.28, "sawtooth", 0.06, 0.14);
      tone(392, 370, 0.34, "triangle", 0.05, 0.14);
    },
    arrow() {
      if (!canPlay("arrow", 70)) return;
      tone(780, 420, 0.055, "triangle", 0.024);
    },
    frost() {
      if (!canPlay("frost", 110)) return;
      tone(980, 1480, 0.09, "sine", 0.028);
    },
    cannon() {
      if (!canPlay("cannon", 130)) return;
      tone(130, 42, 0.2, "sine", 0.075);
      noise(0.18, 0.055, 480);
    },
    laser() {
      if (!canPlay("laser", 90)) return;
      tone(660, 1120, 0.1, "sawtooth", 0.024);
    },
    tesla() {
      if (!canPlay("tesla", 110)) return;
      tone(920, 320, 0.08, "square", 0.022);
      noise(0.06, 0.025, 2200);
    },
    sapper() {
      if (!canPlay("sapper", 120)) return;
      tone(170, 38, 0.28, "sawtooth", 0.085);
      noise(0.26, 0.07, 650);
    },
    phase() {
      if (!canPlay("phase", 120)) return;
      tone(740, 310, 0.18, "sine", 0.042);
      noise(0.14, 0.03, 1800);
    },
    split() {
      if (!canPlay("split", 90)) return;
      tone(320, 560, 0.08, "sine", 0.04);
      tone(440, 680, 0.08, "sine", 0.035, 0.05);
    },
    heal() {
      if (!canPlay("heal", 260)) return;
      tone(523.25, 783.99, 0.14, "sine", 0.028);
    },
    smoke() {
      if (!canPlay("smoke", 150)) return;
      noise(0.32, 0.065, 700);
      tone(260, 140, 0.2, "sine", 0.04);
    },
    rage() {
      if (!canPlay("rage", 150)) return;
      tone(220, 520, 0.22, "sawtooth", 0.06);
      tone(330, 660, 0.22, "triangle", 0.05, 0.06);
    },
    shield() {
      if (!canPlay("shield", 150)) return;
      tone(392, 587.33, 0.16, "sine", 0.055);
      tone(587.33, 783.99, 0.2, "triangle", 0.045, 0.08);
    },
    tech() {
      if (!canPlay("tech", 100)) return;
      tone(587.33, 880, 0.14, "triangle", 0.055);
    },
    breach() {
      if (!canPlay("breach", 60)) return;
      tone(620, 880, 0.1, "triangle", 0.055);
    },
    win() {
      if (!canPlay("win", 300)) return;
      tone(523.25, 523.25, 0.14, "triangle", 0.07, 0);
      tone(659.25, 659.25, 0.14, "triangle", 0.07, 0.11);
      tone(783.99, 783.99, 0.22, "triangle", 0.075, 0.22);
      tone(1046.5, 1046.5, 0.36, "triangle", 0.075, 0.34);
    },
    lose() {
      if (!canPlay("lose", 300)) return;
      tone(260, 220, 0.18, "sawtooth", 0.06, 0);
      tone(210, 150, 0.34, "sawtooth", 0.065, 0.18);
    }
  };
})();
