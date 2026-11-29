// Keyboard and pointer input. Held keys give a turning direction; a pointer drag turns
// the ring by the pointer's own angle around the bloom; a tap (or Space / Enter) is a
// one-shot confirm, taken once by the loop, so a press between two frames is never lost
// and never counted twice.

import { BLOOM, FIELD } from './config.js';

export const ACTION_CONFIRM = 1;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const MUTE = new Set(['KeyM']);

/** A tap, not a drag: the pointer barely moved. */
const TAP_SLOP = 8;

/** The most of a drag handed out in one step (radians): a fast flick is spread over
 * frames, so the ring never jumps and no part of the drag is dropped. */
const MAX_DRAG_PER_TAKE = 0.02;

export function createInput(canvas) {
  let left = false;
  let right = false;
  let actions = 0;
  let muted = false;
  let dragging = false;
  let dragAngle = 0;
  let dragDelta = 0;
  let downX = 0;
  let downY = 0;
  let moved = 0;

  /** The pointer's angle around the bloom's centre, in canvas coordinates. */
  function pointerAngle(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    return Math.atan2(y - BLOOM.cy, x - BLOOM.cx);
  }

  function wrapDelta(delta) {
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    return delta;
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) muted = !muted;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    dragging = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    dragAngle = pointerAngle(event);
    dragDelta = 0;
    downX = event.clientX;
    downY = event.clientY;
    moved = 0;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const angle = pointerAngle(event);
    dragDelta += wrapDelta(angle - dragAngle);
    dragAngle = angle;
    moved = Math.max(moved, Math.hypot(event.clientX - downX, event.clientY - downY));
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!dragging) return;
    dragging = false;
    if (moved <= TAP_SLOP) actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointercancel', () => {
    dragging = false;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The ring's turn from the pointer drag since the last call, in radians. A fast
     * flick is handed out a little at a time; what is left waits for the next call. */
    takeDragDelta() {
      const take = Math.max(-MAX_DRAG_PER_TAKE, Math.min(MAX_DRAG_PER_TAKE, dragDelta));
      dragDelta -= take;
      return take;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Whether the sound is muted (M toggles it). */
    isMuted() {
      return muted;
    },
  };
}
