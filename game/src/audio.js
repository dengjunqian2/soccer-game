// Grand Soccer — synthesised audio. WebAudio only, no audio files.
// Crowd ambience is looped filtered noise; whistle, kick and cheer are
// built from oscillators and noise bursts. Everything starts on a user
// gesture (browsers block audio before that) and respects the mute flag.

export function createAudio() {
  let ctx = null;
  let master = null;
  let crowdGain = null;
  let crowdSrc = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
      return true;
    } catch (e) {
      return false;
    }
  }

  function noiseBuffer(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function startCrowd() {
    if (!ctx || crowdSrc) return;
    crowdSrc = ctx.createBufferSource();
    crowdSrc.buffer = noiseBuffer(3);
    crowdSrc.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.05;
    // Slow swell so the crowd breathes.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain);
    lfoGain.connect(crowdGain.gain);
    lfo.start();
    crowdSrc.connect(filter);
    filter.connect(crowdGain);
    crowdGain.connect(master);
    crowdSrc.start();
  }

  return {
    get muted() { return muted; },
    /** Call from a user gesture; safe to call repeatedly. */
    unlock() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume();
      if (!started) {
        started = true;
        startCrowd();
      }
    },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.9;
    },
    /** Short thump for a kick or a tackle. */
    kick(power = 1) {
      if (!ensure() || muted) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.35 * power, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + 0.14);
    },
    /** Two-blast referee whistle. */
    whistle(long = false) {
      if (!ensure() || muted) return;
      const t0 = ctx.currentTime;
      const blasts = long ? [0, 0.35, 0.7] : [0];
      const dur = long ? 0.3 : 0.45;
      for (const off of blasts) {
        const t = t0 + off;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 2350;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
        g.gain.setValueAtTime(0.12, t + dur - 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        // Warble: a second oscillator wobbles the pitch.
        const wob = ctx.createOscillator();
        wob.frequency.value = 28;
        const wg = ctx.createGain();
        wg.gain.value = 160;
        wob.connect(wg); wg.connect(osc.frequency);
        osc.connect(g); g.connect(master);
        osc.start(t); osc.stop(t + dur + 0.02);
        wob.start(t); wob.stop(t + dur + 0.02);
      }
    },
    /** Crowd roar that swells and fades over ~2.5 seconds. */
    cheer() {
      if (!ensure() || muted) return;
      const t = ctx.currentTime;
      if (crowdGain) {
        crowdGain.gain.cancelScheduledValues(t);
        crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
        crowdGain.gain.linearRampToValueAtTime(0.34, t + 0.25);
        crowdGain.gain.exponentialRampToValueAtTime(0.05, t + 2.6);
      }
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(1.5);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.2);
      g.gain.exponentialRampToValueAtTime(0.001, t + 2.4);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t); src.stop(t + 2.5);
    },
    /** A disappointed groan when a big chance is missed. */
    groan() {
      if (!ensure() || muted) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(0.9);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 320;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t); src.stop(t + 1);
    },
  };
}
