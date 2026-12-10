// EMBERCREST — Lightweight Procedural Retro Web Audio Engine
window.EC = window.EC || {};

EC.Audio = (function () {
  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let musicGain = null;
  let settings = { masterVol: 0.7, sfxVol: 0.85, musicVol: 0.4, muted: false };
  let musicTimer = null;
  let musicStep = 0;
  let musicIntensity = 'calm'; // 'calm' | 'action' | 'boss'
  let lastChargeCueAt = 0;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      masterGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain = ctx.createGain();
      sfxGain.connect(masterGain);
      musicGain.connect(masterGain);
      masterGain.connect(ctx.destination);
      applyVolumes();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  function applyVolumes() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const m = settings.muted ? 0 : settings.masterVol;
    masterGain.gain.setTargetAtTime(m, now, 0.02);
    sfxGain.gain.setTargetAtTime(settings.sfxVol, now, 0.02);
    musicGain.gain.setTargetAtTime(settings.musicVol * 0.28, now, 0.04);
  }

  function tone(freq, dur, type = 'square', vol = 0.2, slideTo = null, delay = 0, dest = null) {
    if (!ensureContext() || settings.muted) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(dest || sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, vol = 0.16, filterFreq = 1200, delay = 0) {
    if (!ensureContext() || settings.muted) return;
    const now = ctx.currentTime + delay;
    const bufSize = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(sfxGain);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  // Gentle retro adventure arpeggio loop (16-bit SNES/GBA warm pulse)
  const CALM_NOTES = [261.6, 329.6, 392.0, 493.9, 392.0, 329.6, 293.7, 349.2, 440.0, 523.3, 440.0, 349.2, 220.0, 261.6, 329.6, 392.0];
  const ACTION_NOTES = [196.0, 246.9, 293.7, 392.0, 349.2, 293.7, 261.6, 329.6, 220.0, 261.6, 329.6, 440.0, 392.0, 329.6, 293.7, 246.9];
  const BOSS_NOTES = [146.8, 174.6, 220.0, 293.7, 261.6, 220.0, 196.0, 233.1, 146.8, 220.0, 277.2, 329.6, 293.7, 233.1, 220.0, 174.6];

  function startMusic() {
    if (musicTimer) return;
    musicTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running' || settings.muted || settings.musicVol <= 0.01) return;
      const bank = musicIntensity === 'boss' ? BOSS_NOTES : (musicIntensity === 'action' ? ACTION_NOTES : CALM_NOTES);
      const note = bank[musicStep % bank.length];
      const bassStep = musicStep % 4 === 0;
      const wave = musicIntensity === 'boss' ? 'sawtooth' : 'triangle';
      tone(note, 0.22, wave, 0.14, null, 0, musicGain);
      if (bassStep) {
        tone(note * 0.5, 0.34, 'triangle', 0.18, null, 0, musicGain);
      }
      if (musicIntensity !== 'calm' && musicStep % 2 === 1) {
        tone(note * 2, 0.08, 'square', 0.04, null, 0, musicGain);
      }
      musicStep++;
    }, 240);
  }

  return {
    init(savedSettings) {
      if (savedSettings) settings = { ...settings, ...savedSettings };
      startMusic();
    },

    unlock() {
      ensureContext();
      startMusic();
    },

    updateSettings(newSettings) {
      settings = { ...settings, ...newSettings };
      applyVolumes();
    },

    setIntensity(mode) {
      musicIntensity = mode;
    },

    play(name, param) {
      switch (name) {
        case 'slash': {
          const step = param || 1;
          const base = step === 3 ? 220 : (step === 2 ? 320 : 280);
          noise(step === 3 ? 0.14 : 0.09, step === 3 ? 0.24 : 0.16, 1500 + step * 350);
          tone(base, 0.11, 'sawtooth', 0.13, base * 0.45);
          if (step === 3) tone(440, 0.14, 'triangle', 0.16, 140, 0.02);
          break;
        }
        case 'hit':
          noise(0.06, 0.18, 900);
          tone(180, 0.08, 'square', 0.15, 70);
          break;
        case 'crit':
          noise(0.09, 0.22, 1800);
          tone(520, 0.09, 'square', 0.18, 820);
          tone(220, 0.12, 'sawtooth', 0.16, 90, 0.02);
          break;
        case 'hurt':
          noise(0.1, 0.2, 500);
          tone(160, 0.16, 'sawtooth', 0.2, 65);
          break;
        case 'dash':
          noise(0.11, 0.15, 2200);
          tone(360, 0.1, 'triangle', 0.12, 720);
          break;
        case 'perfect_dodge':
          tone(587.3, 0.1, 'triangle', 0.24, 880);
          tone(880, 0.18, 'sine', 0.22, 1318.5, 0.05);
          tone(1174.6, 0.22, 'triangle', 0.15, 1760, 0.09);
          break;
        case 'lance':
          tone(760, 0.14, 'sawtooth', 0.16, 260);
          noise(0.09, 0.14, 2800);
          break;
        case 'slam':
          noise(0.22, 0.28, 360);
          tone(140, 0.26, 'sawtooth', 0.24, 42);
          tone(95, 0.28, 'triangle', 0.25, 34, 0.03);
          break;
        case 'chakram':
          tone(540, 0.16, 'triangle', 0.15, 920);
          tone(820, 0.12, 'square', 0.09, 640, 0.06);
          break;
        case 'barrier':
          tone(330, 0.18, 'sine', 0.18, 660);
          tone(495, 0.2, 'triangle', 0.14, 740, 0.04);
          break;
        case 'parry':
          tone(660, 0.14, 'square', 0.22, 1320);
          tone(990, 0.22, 'triangle', 0.2, 1480, 0.05);
          noise(0.1, 0.18, 2600);
          break;
        case 'turret_deploy':
          tone(220, 0.08, 'square', 0.16, 330);
          tone(440, 0.1, 'square', 0.16, 660, 0.07);
          break;
        case 'turret_shot':
          tone(880, 0.06, 'square', 0.08, 420);
          break;
        case 'charge_cue': {
          const nowMs = performance.now();
          if (nowMs - lastChargeCueAt < 90) break;
          lastChargeCueAt = nowMs;
          tone(420, 0.11, 'triangle', 0.10, 780);
          break;
        }
        case 'snare':
          tone(420, 0.24, 'sine', 0.18, 130);
          tone(210, 0.26, 'triangle', 0.14, 90, 0.04);
          break;
        case 'surge':
          noise(0.28, 0.26, 900);
          tone(220, 0.25, 'sawtooth', 0.22, 660);
          tone(330, 0.3, 'square', 0.18, 880, 0.06);
          tone(440, 0.36, 'triangle', 0.22, 1174, 0.12);
          break;
        case 'harvest':
          tone(310 + Math.random() * 90, 0.08, 'triangle', 0.16, 520);
          noise(0.05, 0.1, 1400);
          break;
        case 'pickup':
          tone(660, 0.07, 'sine', 0.12, 990);
          break;
        case 'build':
          tone(261.6, 0.09, 'square', 0.14);
          tone(329.6, 0.09, 'square', 0.14, null, 0.08);
          tone(392.0, 0.1, 'square', 0.16, null, 0.16);
          tone(523.3, 0.22, 'triangle', 0.2, null, 0.24);
          break;
        case 'beacon':
          tone(392, 0.12, 'triangle', 0.2);
          tone(493.9, 0.12, 'triangle', 0.2, null, 0.1);
          tone(587.3, 0.14, 'triangle', 0.2, null, 0.2);
          tone(784, 0.32, 'square', 0.18, null, 0.3);
          break;
        case 'relic':
          tone(523.3, 0.1, 'sine', 0.2);
          tone(659.3, 0.1, 'sine', 0.2, null, 0.08);
          tone(784.0, 0.12, 'sine', 0.2, null, 0.16);
          tone(1046.5, 0.3, 'triangle', 0.22, null, 0.25);
          break;
        case 'boss_horn':
          tone(146.8, 0.35, 'sawtooth', 0.22, 138);
          tone(220.0, 0.4, 'sawtooth', 0.18, 207, 0.12);
          break;
        case 'victory':
          [523.3, 659.3, 784.0, 1046.5].forEach((f, i) => {
            tone(f, i === 3 ? 0.42 : 0.12, 'triangle', 0.22, null, i * 0.1);
          });
          break;
        case 'ko':
          [329.6, 293.7, 246.9, 196.0].forEach((f, i) => {
            tone(f, 0.18, 'triangle', 0.18, f * 0.92, i * 0.11);
          });
          break;
        case 'ui':
          tone(520, 0.05, 'triangle', 0.1, 680);
          break;
      }
    }
  };
})();
