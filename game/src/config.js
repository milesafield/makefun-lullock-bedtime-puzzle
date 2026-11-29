// Lullock — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. Everything is slow on purpose: the ring turns gently, the sky dims
// gradually, the breaths are long.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The bloom: eight petals on one ring around the moon. */
export const BLOOM = {
  /** Petals on the ring. */
  count: 8,
  /** Centre of the bloom, in logical pixels. */
  cx: 640,
  cy: 410,
  /** Radius the petals and their star-slots sit on. */
  radius: 180,
  /** Petal shape: length along the radius, width across it. */
  petalLength: 66,
  petalWidth: 30,
  /** How far apart, in degrees, one petal's settling angle is from the next, so only one
   * petal can be near its slot at a time. 37 keeps the settled petals spread around the
   * rim too: each slot lands 82 degrees from the last, so no two settled petals crowd. */
  targetStepDeg: 37,
};

/** Ring turning: arrow keys turn it at this gentle rate (radians per second). */
export const ROT_SPEED = 0.55;
/** Within this many radians of its slot, a petal is caught by the ring's magnetism. */
export const SNAP_TOL = 0.14;
/** Within this many radians, the caught petal settles and locks into its slot. */
export const SETTLE_TOL = 0.009;
/** How fast a caught petal is eased onto its slot (fraction of the remaining error per step). */
export const SNAP_EASE = 0.35;

/** Seconds the finished bloom glows before the breathing cue begins. */
export const BLOOM_PAUSE = 1.5;
/** One breath: seconds in, seconds out. */
export const BREATH_IN = 4;
export const BREATH_OUT = 4;
/** Breaths that close a session. */
export const BREATHS = 5;

/** How fast the darkness chases the settled count (per second, as a lerp rate). */
export const DIM_RATE = 0.5;

/** The moon, a calm anchor that never dims away. */
export const MOON = { x: 205, y: 128, radius: 44 };

/** Petal colours, one soft pastel each, in petal order. */
export const PETAL_COLORS = [
  '#f0a6b8', // rose
  '#f6c69e', // peach
  '#f0d191', // gold
  '#a6d6b8', // mint
  '#a6c6e6', // sky
  '#c2aed6', // lilac
  '#f0a292', // coral
  '#b6c8a2', // sage
];

/** The sky, from soft dusk to deep night. Each is [red, green, blue]. */
export const SKY = {
  duskTop: [111, 99, 158],
  duskBottom: [233, 180, 137],
  nightTop: [10, 13, 34],
  nightBottom: [24, 34, 56],
};

export const PALETTE = {
  /** Warm off-white for the words that must stay readable as it darkens. */
  text: '#f5efe2',
  muted: '#cfc8de',
  moon: '#f6e7bd',
  ring: '#8f86b8',
  slot: '#b9b2d8',
};

export const FONT_TITLE = 'Georgia, "Times New Roman", serif';
export const FONT_BODY = 'system-ui, -apple-system, "Segoe UI", sans-serif';
