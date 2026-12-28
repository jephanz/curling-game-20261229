// All sound is synthesised with WebAudio — no audio files, no network.
// Granite clack, ice rumble, broom swish and a small harbour-bell chime.

export function createSoundBank() {
  let ctx = null;
  let muted = false;
  let slideNodes = null;

  function ensureContext() {
    if (!ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) ctx = new AudioCtor();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function tone(freq, seconds, type, gainValue, when = 0) {
    if (!ensureContext() || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + when;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds);
  }

  return {
    unlock() {
      ensureContext();
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopSlide();
      return muted;
    },
    isMuted() {
      return muted;
    },
    throwStone() {
      tone(180, 0.18, 'sine', 0.08);
      tone(90, 0.3, 'triangle', 0.06, 0.02);
    },
    clack(strength) {
      if (!ensureContext() || muted) return;
      const level = Math.min(0.5, 0.08 + strength / 500);
      tone(2100 + Math.random() * 500, 0.07, 'square', level * 0.35);
      tone(640, 0.12, 'triangle', level);
    },
    sweepSwish() {
      if (!ensureContext() || muted) return;
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer(0.16);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2600;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
    },
    startSlide() {
      if (!ensureContext() || muted || slideNodes) return;
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer(2);
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = ctx.createGain();
      gain.gain.value = 0.0;
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
      slideNodes = { source, gain, filter };
    },
    slideLevel(speed) {
      if (!slideNodes) return;
      const level = Math.min(0.09, speed / 6000);
      slideNodes.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.08);
      slideNodes.filter.frequency.setTargetAtTime(300 + speed * 0.9, ctx.currentTime, 0.1);
    },
    stopSlide() {
      if (!slideNodes) return;
      try {
        slideNodes.source.stop();
      } catch (err) {
        // already stopped; nothing to clean up
      }
      slideNodes = null;
    },
    scoreChime(points) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i <= Math.min(3, points); i++) {
        tone(notes[i], 0.5, 'sine', 0.12, i * 0.13);
      }
    },
    blankEnd() {
      tone(392, 0.4, 'sine', 0.09);
      tone(329.63, 0.55, 'sine', 0.09, 0.16);
    },
    matchBell() {
      [659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) =>
        tone(freq, 0.8, 'sine', 0.13, i * 0.18));
    },
  };
}
