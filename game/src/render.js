// Lullock's renderer: plain Canvas 2D, soft art, a calm low-contrast palette. The sky
// is a gradient that slides from soft dusk to deep night as petals settle; the stars fade
// in with the dark; the moon never dims away. Every word is drawn warm off-white so it
// stays readable even at the darkest hour.

import { BLOOM, FIELD, FONT_BODY, FONT_TITLE, MOON, PALETTE, SKY } from './config.js';
import { PHASE_BREATHING, PHASE_END, PHASE_PLAY, PHASE_TITLE } from './world.js';

/** Breathe in / out circle: smallest and largest radius, in logical pixels. */
const BREATH_MIN = 90;
const BREATH_MAX = 200;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

function rgb(c, alpha = 1) {
  return `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${alpha})`;
}

function hexToRgb(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

/** A colour darkened by a factor (1 keeps it, 0 makes it black). */
function shade(hex, factor) {
  const c = hexToRgb(hex);
  return rgb([c[0] * factor, c[1] * factor, c[2] * factor]);
}

/** Smoothstep: a slow ease in and out, so nothing ever jumps. */
function smooth(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

/** A four-point star sparkle, drawn at (x, y) with radius r. */
function drawSparkle(ctx, x, y, r, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.lineTo(x + r, y);
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y + r);
  ctx.stroke();
  ctx.restore();
}

/** A petal: a soft ellipse pointing outward from the bloom's centre, with a glow. */
function drawPetal(ctx, x, y, angle, color, glow) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, BLOOM.petalLength / 2, BLOOM.petalWidth / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function drawSky(d) {
    const top = lerpColor(SKY.duskTop, SKY.nightTop, d);
    const bottom = lerpColor(SKY.duskBottom, SKY.nightBottom, d);
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, rgb(top));
    g.addColorStop(1, rgb(bottom));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawStars(state) {
    const d = state.darkness;
    if (d <= 0.01) return;
    for (const star of state.stars) {
      const twinkle = 0.6 + 0.4 * Math.sin(state.time * 0.7 + star.phase);
      ctx.fillStyle = `rgba(235, 238, 255, ${(d * twinkle * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawMoon() {
    const g = ctx.createRadialGradient(MOON.x, MOON.y, MOON.radius * 0.2, MOON.x, MOON.y, MOON.radius * 2.6);
    g.addColorStop(0, 'rgba(246, 231, 189, 0.35)');
    g.addColorStop(1, 'rgba(246, 231, 189, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(MOON.x, MOON.y, MOON.radius * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath();
    ctx.arc(MOON.x, MOON.y, MOON.radius, 0, Math.PI * 2);
    ctx.fill();
    // Two quiet craters, barely there.
    ctx.fillStyle = 'rgba(214, 196, 150, 0.5)';
    ctx.beginPath();
    ctx.arc(MOON.x - 14, MOON.y - 8, 7, 0, Math.PI * 2);
    ctx.arc(MOON.x + 12, MOON.y + 14, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBloom(state) {
    const d = state.darkness;
    const { cx, cy, radius } = BLOOM;
    // The finished bloom glows a moment before the breathing cue.
    if (state.settled >= BLOOM.count && state.phase === PHASE_PLAY) {
      const pulse = 0.22 + 0.12 * Math.sin(state.time * 2);
      const g = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius * 1.5);
      g.addColorStop(0, `rgba(246, 231, 189, ${pulse.toFixed(3)})`);
      g.addColorStop(1, 'rgba(246, 231, 189, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // The ring itself, a faint circle the petals ride on.
    ctx.strokeStyle = `rgba(143, 134, 184, ${(0.5 - d * 0.2).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    for (const petal of state.petals) {
      const slotX = cx + Math.cos(petal.slot) * radius;
      const slotY = cy + Math.sin(petal.slot) * radius;
      // Its star-slot on the rim: faint, brighter while its petal is near.
      let slotAlpha = 0.28;
      if (!petal.settled) {
        const err = Math.abs(((petal.target - state.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (err < 0.45) slotAlpha = 0.28 + (1 - err / 0.45) * 0.5;
      }
      drawSparkle(ctx, slotX, slotY, 9, shade(petal.color, 1 - d * 0.3));
      ctx.globalAlpha = slotAlpha;
      ctx.fillStyle = shade(petal.color, 1 - d * 0.3);
      ctx.beginPath();
      ctx.arc(slotX, slotY, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // The petal: on the ring while it turns, at its slot once it has settled.
      const angle = petal.settled ? petal.slot : petal.base + state.angle;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      const dim = 1 - d * 0.35;
      const glow = petal.settled ? 22 + 8 * Math.sin(state.time * 1.5 + petal.index) : 12;
      drawPetal(ctx, x, y, angle, shade(petal.color, dim), glow);
      if (petal.settled) {
        // A fresh settle shimmers, then rests in a steady glow.
        const shimmer = Math.max(0, 1 - petal.settleT / 1.2);
        if (shimmer > 0) {
          drawSparkle(ctx, x, y, 10 + shimmer * 14, `rgba(255, 250, 230, ${(shimmer * 0.9).toFixed(3)})`);
        }
      }
    }
  }

  function drawDots(count, total, y) {
    const gap = 26;
    const startX = FIELD.width / 2 - ((total - 1) * gap) / 2;
    for (let i = 0; i < total; i += 1) {
      ctx.fillStyle = i < count ? PALETTE.text : 'rgba(245, 239, 226, 0.25)';
      ctx.beginPath();
      ctx.arc(startX + i * gap, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawText(text, x, y, font, color, align = 'center') {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  }

  function drawTitle(state) {
    drawText('Lullock', FIELD.width / 2, 150, `64px ${FONT_TITLE}`, PALETTE.text);
    drawText('turn the bloom, settle each petal, drift to sleep', FIELD.width / 2, 208, `20px ${FONT_BODY}`, PALETTE.muted);
    drawText('drag the ring, or press ← →  ·  click to begin', FIELD.width / 2, 660, `17px ${FONT_BODY}`, PALETTE.muted);
  }

  function drawPlayHint(state) {
    if (state.time < 6) {
      const fade = state.time < 4 ? 1 : Math.max(0, 1 - (state.time - 4) / 2);
      drawText('drag the ring, or press ← → to turn it', FIELD.width / 2, 660, `17px ${FONT_BODY}`, `rgba(207, 200, 222, ${fade.toFixed(3)})`);
    }
    drawDots(state.settled, BLOOM.count, 622);
  }

  function drawBreathing(state, breath) {
    const { cx, cy } = BLOOM;
    const r = lerp(BREATH_MIN, BREATH_MAX, smooth(breath.t));
    const g = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
    g.addColorStop(0, 'rgba(246, 231, 189, 0.20)');
    g.addColorStop(0.75, 'rgba(246, 231, 189, 0.08)');
    g.addColorStop(1, 'rgba(246, 231, 189, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 239, 226, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    drawText(breath.inhale ? 'breathe in' : 'breathe out', cx, cy, `30px ${FONT_TITLE}`, PALETTE.text);
    drawText('five slow breaths', FIELD.width / 2, 660, `17px ${FONT_BODY}`, PALETTE.muted);
    drawDots(breath.index + (breath.inhale ? 0 : 1), 5, 622);
  }

  function drawEnd() {
    drawText('rest well', FIELD.width / 2, 330, `56px ${FONT_TITLE}`, PALETTE.text);
    drawText('the bloom is asleep now  ·  press any key or click to begin again', FIELD.width / 2, 400, `18px ${FONT_BODY}`, PALETTE.muted);
  }

  function draw(state, breath) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a0d22';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawSky(state.darkness);
    drawStars(state);
    drawMoon();
    if (state.phase === PHASE_BREATHING) {
      // The bloom rests behind the breathing circle, fully settled and glowing.
      drawBloom(state);
      drawBreathing(state, breath);
    } else if (state.phase === PHASE_END) {
      drawBloom(state);
      drawEnd();
    } else {
      drawBloom(state);
      if (state.phase === PHASE_TITLE) drawTitle(state);
      else drawPlayHint(state);
    }
  }

  return { draw, resize };
}
