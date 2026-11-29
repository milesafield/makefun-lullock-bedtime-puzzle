// The screenshot scenes behind ?shot=start|play|dim|breath. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot that turns the ring toward the next unsettled petal's slot, so the frame is
// what a short session really looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { PHASE_BREATHING, PHASE_PLAY } from './world.js';

const START_SECONDS = 1;
const MAX_SECONDS = 240;

function wrap(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

/** Which way to turn the ring: toward the next unsettled petal's slot, or nowhere. */
function autopilotDirection(state) {
  for (const petal of state.petals) {
    if (petal.settled) continue;
    const err = wrap(petal.target - state.angle);
    // Close enough for the ring's magnetism to catch it: let go and let it settle.
    if (Math.abs(err) < 0.14) return 0;
    return err > 0 ? 1 : -1;
  }
  return 0;
}

function stepWorld(world, steps, settledTarget) {
  const input = { direction: 0, dragDelta: 0, confirm: false };
  for (let i = 0; i < steps; i += 1) {
    input.direction = autopilotDirection(world.state);
    world.step(STEP, input);
    if (settledTarget !== null && world.state.settled >= settledTarget) return;
  }
}

/**
 * Set `world` to the named scene (start, play, dim or breath; any other name is start).
 * start: the title at bright dusk. play: four petals settled, the sky dimming. dim:
 * seven petals settled, deep night. breath: the bloom complete, mid-breath of the
 * closing cue.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'dim' && name !== 'breath') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { direction: 0, dragDelta: 0, confirm: false });
    }
    return;
  }
  world.state.phase = PHASE_PLAY;
  const target = name === 'play' ? 4 : name === 'dim' ? 7 : 8;
  stepWorld(world, MAX_SECONDS / STEP, target);
  if (name === 'breath') {
    // Wait out the bloom's glow, then rest mid-breath of the closing cue.
    const input = { direction: 0, dragDelta: 0, confirm: false };
    for (let i = 0; i < MAX_SECONDS / STEP; i += 1) {
      world.step(STEP, input);
      if (world.state.phase === PHASE_BREATHING && world.state.breathTimer >= 2) return;
    }
  }
}
