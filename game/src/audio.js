// Lullock's sound, all generated in code with the Web Audio API: a soft ambient pad
// that quiets as the night deepens, a gentle chime each time a petal settles, and a low
// swell that breathes with the closing cue. Nothing is loaded from a file, and nothing
// plays until the player first touches the game (browsers require a gesture).

/** The pad's chord, three soft sines a fifth apart. */
const PAD_FREQUENCIES = [110, 164.81, 220];
/** One pentatonic note per petal, rising as the bloom fills. */
const CHIME_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
/** The breathing swell's tone. */
const BREATH_FREQUENCY = 196;

export function createAudio() {
  let ctx = null;
  let padGain = null;
  let padFilter = null;
  let breathGain = null;
  let started = false;

  /** Start the audio on the first gesture; safe to call again, it does nothing twice. */
  function ensure() {
    if (started) {
      if (ctx !== null && ctx.state === 'suspended') ctx.resume();
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      ctx = new AudioContext();
      // The pad: three sines through a low-pass filter, very quiet, with a slow swell.
      padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 700;
      padFilter.Q.value = 0.4;
      padGain = ctx.createGain();
      padGain.gain.value = 0.05;
      padFilter.connect(padGain);
      padGain.connect(ctx.destination);
      for (const freq of PAD_FREQUENCIES) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        osc.connect(padFilter);
        osc.start();
      }
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.05;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 250;
      lfo.connect(lfoGain);
      lfoGain.connect(padFilter.frequency);
      lfo.start();
      // The breathing swell, silent until the cue begins.
      breathGain = ctx.createGain();
      breathGain.gain.value = 0;
      const breathOsc = ctx.createOscillator();
      breathOsc.type = 'sine';
      breathOsc.frequency.value = BREATH_FREQUENCY;
      breathOsc.connect(breathGain);
      breathGain.connect(ctx.destination);
      breathOsc.start();
      started = true;
    } catch {
      // No audio on this browser: the game plays on silently.
      ctx = null;
    }
  }

  /** A petal settled: one soft chime, higher as the bloom fills. */
  function chime(petalIndex) {
    if (ctx === null) return;
    const freq = CHIME_NOTES[petalIndex % CHIME_NOTES.length];
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 2.1);
  }

  /** The night deepens: the pad quiets and dulls, smoothly, never in a jump. */
  function setDim(darkness) {
    if (ctx === null) return;
    const now = ctx.currentTime;
    padGain.gain.setTargetAtTime(0.05 * (1 - darkness * 0.7), now, 0.4);
    padFilter.frequency.setTargetAtTime(700 - darkness * 300, now, 0.4);
  }

  /** Follow the breathing circle: swell on the in-breath, fade on the out-breath. */
  function setBreath(amount) {
    if (ctx === null) return;
    breathGain.gain.setTargetAtTime(0.035 * amount, ctx.currentTime, 0.3);
  }

  /** Silence the breathing swell when the cue is over. */
  function stopBreath() {
    if (ctx === null) return;
    breathGain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
  }

  return { ensure, chime, setDim, setBreath, stopBreath, isStarted: () => started };
}
