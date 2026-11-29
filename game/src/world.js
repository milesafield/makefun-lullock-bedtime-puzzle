// Lullock's world: one slow rotating puzzle that dims and quiets as it is settled.
// A ring of eight petals turns around the moon. Each petal has one star-slot on the rim,
// and each slot is reached at a different turn of the ring, so the petals settle one by
// one as the ring turns. A petal that comes near its slot is caught by the ring's
// magnetism and eases into place with a soft chime. As petals settle the dusk dims
// toward deep night; when all eight rest, a breathing cue closes the session.
// There is no score, no timer and no fail state anywhere here.

import {
  BLOOM,
  BREATHS,
  BREATH_IN,
  BREATH_OUT,
  BLOOM_PAUSE,
  DIM_RATE,
  PETAL_COLORS,
  ROT_SPEED,
  SETTLE_TOL,
  SNAP_EASE,
  SNAP_TOL,
} from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_BREATHING = 'breathing';
export const PHASE_END = 'end';

export const EVENT_SETTLE = 1;
export const EVENT_BREATHE = 2;
export const EVENT_END = 4;

/** Wrap an angle to [-PI, PI]. */
function wrap(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function createWorld(random) {
  const petals = [];
  for (let i = 0; i < BLOOM.count; i += 1) {
    const base = (i / BLOOM.count) * Math.PI * 2;
    // The turn of the ring at which this petal meets its slot: each petal's turn is
    // 47 degrees from the last, so only one petal can be near its slot at a time.
    const target = (i * BLOOM.targetStepDeg * Math.PI) / 180;
    petals.push({
      index: i,
      base,
      color: PETAL_COLORS[i % PETAL_COLORS.length],
      target,
      slot: base + target,
      settled: false,
      settleT: 0,
    });
  }
  // Stars, scattered over the upper sky, that fade in as the night deepens.
  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({
      x: random() * 1280,
      y: random() * 500,
      r: 0.6 + random() * 1.2,
      phase: random() * Math.PI * 2,
    });
  }

  const state = {
    phase: PHASE_TITLE,
    angle: 0,
    time: 0,
    petals,
    stars,
    settled: 0,
    darkness: 0,
    bloomTimer: 0,
    breathTimer: 0,
    lastSettled: -1,
  };

  function reset() {
    state.phase = PHASE_TITLE;
    state.angle = 0;
    state.time = 0;
    state.settled = 0;
    state.darkness = 0;
    state.bloomTimer = 0;
    state.breathTimer = 0;
    state.lastSettled = -1;
    for (const petal of petals) {
      petal.settled = false;
      petal.settleT = 0;
    }
  }

  /** The petal whose slot is nearest the ring's current turn, if it is close enough to catch. */
  function nearestCatchable() {
    let best = null;
    let bestErr = Infinity;
    for (const petal of petals) {
      if (petal.settled) continue;
      const err = wrap(petal.target - state.angle);
      if (Math.abs(err) < Math.abs(bestErr)) {
        bestErr = err;
        best = petal;
      }
    }
    return Math.abs(bestErr) <= SNAP_TOL ? { petal: best, err: bestErr } : null;
  }

  /**
   * Advance the world one fixed step. `input` is { direction, dragDelta, confirm }:
   * direction -1/0/1 from the arrow keys, dragDelta the ring's turn from a pointer drag
   * this step, confirm a one-shot press. Returns { events, settledIndex }.
   */
  function step(dt, input) {
    let events = 0;
    let settledIndex = -1;
    state.time += dt;

    if (input.confirm) {
      if (state.phase === PHASE_TITLE) {
        state.phase = PHASE_PLAY;
      } else if (state.phase === PHASE_END) {
        reset();
        state.phase = PHASE_PLAY;
      }
    }

    if (state.phase === PHASE_TITLE) {
      // A gentle idle rock while the title is shown.
      state.angle = Math.sin(state.time * 0.15) * 0.04;
    } else if (state.phase === PHASE_PLAY) {
      // Turn the ring: keys turn it at a gentle rate, a drag turns it by the pointer.
      // The drag is already rate-limited where it is read, so a fast flick spreads
      // smoothly over frames instead of jumping or being dropped.
      let turn = input.direction * ROT_SPEED * dt;
      turn += input.dragDelta;
      state.angle = wrap(state.angle + turn);

      // The ring's magnetism: a petal near its slot is eased onto it, then locks.
      const caught = nearestCatchable();
      if (caught !== null) {
        state.angle = wrap(state.angle + caught.err * SNAP_EASE);
        if (Math.abs(wrap(caught.petal.target - state.angle)) <= SETTLE_TOL) {
          caught.petal.settled = true;
          caught.petal.settleT = 0;
          state.settled += 1;
          state.lastSettled = caught.petal.index;
          state.bloomTimer = 0;
          events |= EVENT_SETTLE;
          settledIndex = caught.petal.index;
        }
      }

      // The finished bloom glows a moment, then the breathing cue begins.
      if (state.settled >= BLOOM.count) {
        state.bloomTimer += dt;
        if (state.bloomTimer >= BLOOM_PAUSE) {
          state.phase = PHASE_BREATHING;
          state.breathTimer = 0;
          events |= EVENT_BREATHE;
        }
      }
    } else if (state.phase === PHASE_BREATHING) {
      state.breathTimer += dt;
      const total = BREATHS * (BREATH_IN + BREATH_OUT);
      if (state.breathTimer >= total) {
        state.phase = PHASE_END;
        events |= EVENT_END;
      }
    }

    // The sky dims toward the settled count, smoothly, never in a jump.
    const targetDark = state.settled / BLOOM.count;
    state.darkness += (targetDark - state.darkness) * Math.min(1, DIM_RATE * dt);
    for (const petal of petals) {
      if (petal.settled) petal.settleT += dt;
    }
    return { events, settledIndex };
  }

  /** 0..1 through the current breath: which breath, and how far in or out. */
  function breath() {
    const cycle = BREATH_IN + BREATH_OUT;
    const t = state.breathTimer % cycle;
    const index = Math.min(BREATHS - 1, Math.floor(state.breathTimer / cycle));
    if (t < BREATH_IN) return { index, inhale: true, t: t / BREATH_IN };
    return { index, inhale: false, t: (t - BREATH_IN) / BREATH_OUT };
  }

  return { state, reset, step, breath };
}
