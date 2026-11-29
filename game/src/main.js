// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The session moves between four screens: title, play, breathing and rest.
// Audio starts on the first touch, as browsers require, and quiets as the night deepens.
//
// ?seed=N fixes the stars and the shimmer. ?shot=start|play|dim|breath (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?auto=1 plays the session with the screenshot
// autopilot instead of the player's hands, for testing the whole arc.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { ACTION_CONFIRM, createInput } from './input.js';
import { createAudio } from './audio.js';
import { EVENT_BREATHE, EVENT_END, EVENT_SETTLE, PHASE_BREATHING, createWorld } from './world.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const auto = params.get('auto') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

// A handle for testing and screenshots: the live world and audio, nothing else.
window.__lullock = { world, audio };

function runShot(name) {
  stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, world.breath());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();
  let muted = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  // The autopilot's turn, used only with ?auto=1: toward the next unsettled petal.
  function autopilotDirection() {
    for (const petal of world.state.petals) {
      if (petal.settled) continue;
      const err = petal.target - world.state.angle;
      const wrapped = ((err + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      if (Math.abs(wrapped) < 0.14) return 0;
      return wrapped > 0 ? 1 : -1;
    }
    return 0;
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const actions = input.takeActions();
      const confirm = (actions & ACTION_CONFIRM) !== 0;
      if (confirm) audio.ensure();
      if (input.isMuted() !== muted) {
        muted = input.isMuted();
        announce(muted ? 'Sound off.' : 'Sound on.');
      }
      const direction = auto ? autopilotDirection() : input.direction();
      const result = world.step(STEP, {
        direction,
        dragDelta: auto ? 0 : input.takeDragDelta(),
        confirm,
      });
      if ((result.events & EVENT_SETTLE) !== 0) {
        audio.chime(result.settledIndex);
        announce(`A petal rests. ${world.state.settled} of 8 settled.`);
      }
      if ((result.events & EVENT_BREATHE) !== 0) {
        announce('The bloom is complete. Breathe in, slowly, and breathe out.');
      }
      if ((result.events & EVENT_END) !== 0) {
        audio.stopBreath();
        announce('Rest well.');
      }
      audio.setDim(world.state.darkness);
      if (world.state.phase === PHASE_BREATHING) {
        const breath = world.breath();
        audio.setBreath(breath.inhale ? breath.t : 1 - breath.t);
      }
    }
    renderer.draw(world.state, world.breath());
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
