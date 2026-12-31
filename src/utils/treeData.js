/**
 * Deterministic PRNG (mulberry32) so the hand-drawn tree layout
 * stays artistic, balanced, and consistent across reloads.
 */
function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a hierarchical, wind-animatable tree structure faithful
 * to the uploaded sketch:
 * - Trunk anchored on the right side with wide curving roots
 * - Short cut stub branch on the lower right side
 * - Slender right-side ascending branch with red heart twigs
 * - Dramatic sweeping left boughs arching across the open sky
 * - Delicate forked twigs holding vibrant red hearts
 *
 * All coordinates are expressed in a virtual design canvas (1280 x 720)
 * so aspect ratio scaling stays clean on desktop and mobile.
 */
export const DESIGN_WIDTH = 1280;
export const DESIGN_HEIGHT = 720;

const HEART_PALETTE = [
  { main: '#d9263e', light: '#ff6b7e', dark: '#8f1024' },
  { main: '#e12d45', light: '#ff7d8e', dark: '#9a1226' },
  { main: '#c91f37', light: '#f45b6e', dark: '#7c0d1f' },
  { main: '#ec3c52', light: '#ff96a3', dark: '#a6172d' },
  { main: '#bf1b32', light: '#e84d63', dark: '#730c1c' },
];

export function generateTreeData(seed = 20270101) {
  const rng = createRng(seed);
  const branches = [];
  const hearts = [];

  const pickHeartColor = () =>
    HEART_PALETTE[Math.floor(rng() * HEART_PALETTE.length)];

  /**
   * Builds a recursive organic branch tree in local hierarchical coordinates.
   * Each branch stores:
   * - parentId, attachT (if attached to another branch) or anchor (root point)
   * - segLen, baseAngle, curveBias, baseWidth, tipWidth, depth
   * - swayFlex (how strongly wind bends this branch)
   * - phase (unique oscillation phase offset)
   */
  function addBranch({
    parentId = null,
    attachOffset = 0, // segment index on parent? We use normalized t along parent
    parentT = 1,
    origin = null,
    angle,
    length,
    segments = 6,
    baseWidth,
    tipWidth,
    curve = 0,
    depth = 0,
    swayFlex = 1,
    wobble = 0.04,
    isCrown = false,
  }) {
    const id = branches.length;
    const offsets = [];
    const curStep = curve / segments;

    let runningAngle = angle;
    for (let i = 0; i < segments; i++) {
      const jitter = (rng() - 0.5) * wobble * (depth > 1 ? 1.5 : 1);
      // Slight graceful wave along twig
      const wave = Math.sin((i / segments) * Math.PI) * curStep * 0.45;
      if (i > 0) {
        runningAngle += curStep + wave + jitter;
      }
      offsets.push({
        deltaAngle: i === 0 ? 0 : runningAngle - (i === 1 ? angle : angle),
        relAngle: i === 0 ? angle : curStep + wave + jitter,
        len: (length / segments) * (0.9 + rng() * 0.2),
      });
    }

    const branch = {
      id,
      parentId,
      parentT,
      origin,
      baseAngle: angle,
      offsets,
      segments,
      baseWidth,
      tipWidth,
      depth,
      swayFlex,
      phase: rng() * Math.PI * 2,
      freq: 0.85 + rng() * 0.45,
      isCrown,
      // Runtime computed world points (mutated each frame, zero GC)
      pts: Array.from({ length: segments + 1 }, () => ({ x: 0, y: 0, angle: 0 })),
    };

    branches.push(branch);
    return branch;
  }

  function addHeart(branchId, t, scale = 1, sideAngle = 0) {
    hearts.push({
      branchId,
      t,
      size: (5.2 + rng() * 4.2) * scale,
      tilt: sideAngle + (rng() - 0.5) * 0.9,
      phase: rng() * Math.PI * 2,
      flutterAmp: 0.14 + rng() * 0.18,
      color: pickHeartColor(),
      depthBias: rng(),
    });
  }

  function growTwig(parentId, parentT, angle, length, width, depth, maxDepth, curveDir) {
    const segs = depth <= 2 ? 5 : 4;
    const curve =
      curveDir * (0.18 + rng() * 0.34) + (rng() - 0.5) * 0.28;

    const twig = addBranch({
      parentId,
      parentT,
      angle,
      length,
      segments: segs,
      baseWidth: width,
      tipWidth: Math.max(0.75, width * 0.42),
      curve,
      depth,
      swayFlex: 0.42 + depth * 0.28,
      wobble: 0.08 + depth * 0.04,
      isCrown: true,
    });

    // Attach delicate sub-twigs mimicking the airy ink sketch
    if (depth < maxDepth) {
      const subCount = depth === 1 ? (rng() > 0.3 ? 3 : 2) : rng() > 0.38 ? 2 : 1;
      for (let i = 0; i < subCount; i++) {
        const spawnT = 0.36 + (i / Math.max(1, subCount)) * 0.52 + (rng() - 0.5) * 0.1;
        const clampedT = Math.min(0.92, Math.max(0.28, spawnT));
        const spreadSign = i % 2 === 0 ? -1 : 1;
        const spread = (0.34 + rng() * 0.36) * spreadSign;
        growTwig(
          twig.id,
          clampedT,
          angle + spread * 0.72,
          length * (0.48 + rng() * 0.22),
          width * 0.62,
          depth + 1,
          maxDepth,
          spreadSign * (0.5 + rng() * 0.5)
        );
      }

      // Tip fork
      if (rng() > 0.25) {
        const forkSign = rng() > 0.5 ? 1 : -1;
        growTwig(
          twig.id,
          0.98,
          angle + forkSign * (0.24 + rng() * 0.24),
          length * (0.44 + rng() * 0.16),
          width * 0.56,
          depth + 1,
          maxDepth,
          forkSign * 0.6
        );
      }
    }

    // Place red hearts generously at outer twig tips & delicate pairs
    if (depth >= maxDepth - 1) {
      addHeart(twig.id, 1.0, depth === maxDepth ? 1.12 : 0.94, 0);
      if (rng() > 0.32) {
        addHeart(twig.id, 0.92, 0.85, (rng() > 0.5 ? 1 : -1) * 0.65);
      }
      if (rng() > 0.52) {
        addHeart(twig.id, 0.64, 0.82, (rng() > 0.5 ? 1 : -1) * 0.78);
      }
    } else if (rng() > 0.58) {
      addHeart(twig.id, 0.72 + rng() * 0.2, 0.76, (rng() > 0.5 ? 1 : -1) * 0.8);
    }

    return twig;
  }

  // --- Helper: grow a hero primary sweeping bough ---
  function growPrimaryBough({
    origin,
    angle,
    length,
    segments,
    baseWidth,
    tipWidth,
    curve,
    swayFlex,
    twigSpecs,
  }) {
    const bough = addBranch({
      origin,
      angle,
      length,
      segments,
      baseWidth,
      tipWidth,
      curve,
      depth: 0,
      swayFlex,
      wobble: 0.03,
      isCrown: true,
    });

    for (const spec of twigSpecs) {
      growTwig(
        bough.id,
        spec.t,
        spec.angle,
        spec.len,
        spec.width,
        1,
        spec.maxDepth ?? 3,
        spec.curveDir ?? -1
      );
    }
    return bough;
  }

  // 1) Grand sweeping leftmost hero bough (reaches far left across the open sky!)
  growPrimaryBough({
    origin: { x: 1020, y: 342 },
    angle: -Math.PI + 0.56, // sweeping strongly left and gently up
    length: 560,
    segments: 12,
    baseWidth: 11,
    tipWidth: 1.6,
    curve: -0.34, // gentle upward then leveling arc just like sketch
    swayFlex: 0.26,
    twigSpecs: [
      { t: 0.22, angle: -Math.PI + 0.16, len: 145, width: 3.6, maxDepth: 2, curveDir: -0.6 },
      { t: 0.34, angle: -Math.PI + 0.34, len: 165, width: 3.8, maxDepth: 3, curveDir: 0.45 },
      { t: 0.42, angle: -Math.PI + 0.82, len: 150, width: 3.4, maxDepth: 3, curveDir: -0.5 },
      { t: 0.52, angle: -Math.PI + 0.14, len: 180, width: 3.5, maxDepth: 3, curveDir: -0.35 },
      { t: 0.62, angle: -Math.PI + 0.72, len: 155, width: 3.0, maxDepth: 3, curveDir: -0.45 },
      { t: 0.72, angle: -Math.PI - 0.12, len: 140, width: 2.7, maxDepth: 2, curveDir: 0.5 },
      { t: 0.81, angle: -Math.PI + 0.48, len: 135, width: 2.6, maxDepth: 2, curveDir: -0.5 },
      { t: 0.90, angle: -Math.PI + 0.10, len: 120, width: 2.3, maxDepth: 2, curveDir: -0.3 },
      { t: 0.98, angle: -Math.PI + 0.32, len: 105, width: 2.0, maxDepth: 2, curveDir: 0.35 },
    ],
  });

  // 2) Secondary sweeping mid-left lower drooping bough (frames the bench below!)
  growPrimaryBough({
    origin: { x: 1018, y: 356 },
    angle: -Math.PI + 0.38,
    length: 440,
    segments: 10,
    baseWidth: 7.5,
    tipWidth: 1.4,
    curve: -0.18,
    swayFlex: 0.32,
    twigSpecs: [
      { t: 0.28, angle: -Math.PI + 0.08, len: 118, width: 2.7, maxDepth: 2, curveDir: 0.45 },
      { t: 0.46, angle: -Math.PI - 0.08, len: 125, width: 2.6, maxDepth: 2, curveDir: 0.5 },
      { t: 0.64, angle: -Math.PI + 0.22, len: 132, width: 2.5, maxDepth: 2, curveDir: -0.35 },
      { t: 0.78, angle: -Math.PI - 0.14, len: 110, width: 2.2, maxDepth: 2, curveDir: 0.4 },
      { t: 0.95, angle: -Math.PI + 0.06, len: 100, width: 1.9, maxDepth: 2, curveDir: -0.25 },
    ],
  });

  // 3) High diagonal sweeping upper-left bough (reaches upper center-left)
  growPrimaryBough({
    origin: { x: 1034, y: 322 },
    angle: -Math.PI + 0.94,
    length: 470,
    segments: 10,
    baseWidth: 8.5,
    tipWidth: 1.5,
    curve: -0.24,
    swayFlex: 0.24,
    twigSpecs: [
      { t: 0.22, angle: -Math.PI + 0.52, len: 128, width: 3.1, maxDepth: 2, curveDir: -0.4 },
      { t: 0.38, angle: -Math.PI + 1.15, len: 138, width: 3.0, maxDepth: 2, curveDir: 0.45 },
      { t: 0.50, angle: -Math.PI + 0.44, len: 148, width: 2.9, maxDepth: 3, curveDir: -0.5 },
      { t: 0.65, angle: -Math.PI + 1.02, len: 125, width: 2.6, maxDepth: 2, curveDir: 0.4 },
      { t: 0.78, angle: -Math.PI + 0.58, len: 118, width: 2.3, maxDepth: 2, curveDir: -0.4 },
      { t: 0.95, angle: -Math.PI + 0.85, len: 102, width: 2.0, maxDepth: 2, curveDir: -0.25 },
    ],
  });

  // 4) Central lacy upright canopy bough (just left of the upper trunk)
  growPrimaryBough({
    origin: { x: 1052, y: 312 },
    angle: -Math.PI / 2 - 0.34,
    length: 310,
    segments: 8,
    baseWidth: 6.5,
    tipWidth: 1.3,
    curve: -0.14,
    swayFlex: 0.26,
    twigSpecs: [
      { t: 0.26, angle: -Math.PI / 2 - 0.72, len: 108, width: 2.6, maxDepth: 2, curveDir: -0.45 },
      { t: 0.45, angle: -Math.PI / 2 - 0.04, len: 115, width: 2.6, maxDepth: 2, curveDir: 0.45 },
      { t: 0.64, angle: -Math.PI / 2 - 0.66, len: 102, width: 2.3, maxDepth: 2, curveDir: -0.4 },
      { t: 0.82, angle: -Math.PI / 2 + 0.08, len: 92, width: 2.1, maxDepth: 2, curveDir: 0.35 },
      { t: 0.96, angle: -Math.PI / 2 - 0.36, len: 82, width: 1.8, maxDepth: 2, curveDir: -0.3 },
    ],
  });

  // 5) Upright right-crown lacy bough framing top-right edge
  growPrimaryBough({
    origin: { x: 1094, y: 294 },
    angle: -Math.PI / 2 + 0.16,
    length: 265,
    segments: 7,
    baseWidth: 6.0,
    tipWidth: 1.3,
    curve: 0.12,
    swayFlex: 0.22,
    twigSpecs: [
      { t: 0.30, angle: -Math.PI / 2 - 0.34, len: 95, width: 2.4, maxDepth: 2, curveDir: -0.45 },
      { t: 0.50, angle: -Math.PI / 2 + 0.55, len: 98, width: 2.4, maxDepth: 2, curveDir: 0.4 },
      { t: 0.72, angle: -Math.PI / 2 - 0.22, len: 86, width: 2.1, maxDepth: 2, curveDir: -0.35 },
      { t: 0.94, angle: -Math.PI / 2 + 0.28, len: 78, width: 1.9, maxDepth: 2, curveDir: 0.35 },
    ],
  });

  // 6) Slender right-side ascending branch emerging above the cut stub (exact sketch detail!)
  growPrimaryBough({
    origin: { x: 1126, y: 382 },
    angle: -Math.PI / 2 + 0.58,
    length: 205,
    segments: 7,
    baseWidth: 4.8,
    tipWidth: 1.2,
    curve: -0.22,
    swayFlex: 0.36,
    twigSpecs: [
      { t: 0.32, angle: -Math.PI / 2 + 0.14, len: 68, width: 2.1, maxDepth: 2, curveDir: -0.35 },
      { t: 0.54, angle: -Math.PI / 2 + 0.88, len: 62, width: 1.9, maxDepth: 2, curveDir: 0.4 },
      { t: 0.74, angle: -Math.PI / 2 + 0.26, len: 60, width: 1.8, maxDepth: 2, curveDir: -0.3 },
      { t: 0.96, angle: -Math.PI / 2 + 0.62, len: 52, width: 1.6, maxDepth: 2, curveDir: 0.2 },
    ],
  });

  // Extra delicate accent sprigs directly from trunk shoulder (matches dense fine twigs near hub in sketch)
  const shoulderSprigs = [
    { origin: { x: 1004, y: 378 }, angle: -Math.PI + 0.92, len: 105, curve: -0.2 },
    { origin: { x: 1018, y: 346 }, angle: -Math.PI + 1.22, len: 112, curve: -0.15 },
    { origin: { x: 1068, y: 318 }, angle: -Math.PI / 2 - 0.10, len: 120, curve: 0.14 },
  ];

  for (const s of shoulderSprigs) {
    const base = addBranch({
      origin: s.origin,
      angle: s.angle,
      length: s.len * 0.65,
      segments: 5,
      baseWidth: 3.1,
      tipWidth: 1.3,
      curve: s.curve,
      depth: 1,
      swayFlex: 0.52,
      wobble: 0.08,
      isCrown: true,
    });
    growTwig(base.id, 0.58, s.angle - 0.36, s.len * 0.6, 1.9, 2, 2, -0.4);
    growTwig(base.id, 0.94, s.angle + 0.26, s.len * 0.55, 1.8, 2, 2, 0.35);
    addHeart(base.id, 1.0, 0.9, 0);
  }

  return { branches, hearts, seed };
}

/**
 * Generates grass blade layers, tiny wildflowers, and fallen hearts
 * seated along the curved meadow hill.
 */
export function getHillY(x) {
  // Smooth rolling meadow rising slightly beneath the right-side tree trunk
  const t = x / DESIGN_WIDTH;
  const base = 588;
  const moundLeft = Math.sin(t * Math.PI * 1.15 - 0.25) * -12;
  const treeMound = Math.exp(-Math.pow((t - 0.85) / 0.22, 2)) * -24;
  return base + moundLeft + treeMound;
}

export function generateMeadowData(seed = 88421) {
  const rng = createRng(seed);
  const blades = [];
  const flowers = [];
  const fallenHearts = [];

  // 3 depth layers of grass blades across the full width (+ slight bleed)
  const layers = [
    { count: 165, hMin: 18, hMax: 38, yOffMin: -4, yOffMax: 16, layer: 0, width: 2.3 },
    { count: 210, hMin: 22, hMax: 48, yOffMin: 6, yOffMax: 52, layer: 1, width: 2.7 },
    { count: 190, hMin: 26, hMax: 56, yOffMin: 26, yOffMax: 128, layer: 2, width: 3.1 },
  ];

  for (const cfg of layers) {
    for (let i = 0; i < cfg.count; i++) {
      const x = -20 + rng() * (DESIGN_WIDTH + 40);
      const baseY = getHillY(x) + cfg.yOffMin + rng() * (cfg.yOffMax - cfg.yOffMin);
      if (baseY > DESIGN_HEIGHT + 24) continue;

      blades.push({
        x,
        y: baseY,
        height: cfg.hMin + rng() * (cfg.hMax - cfg.hMin),
        width: cfg.width * (0.75 + rng() * 0.55),
        lean: (rng() - 0.5) * 14,
        phase: x * 0.008 + rng() * Math.PI * 2,
        layer: cfg.layer,
        hueShift: rng(),
        // Blades in front of bench feet sit on top visually
        isBenchFront: cfg.layer >= 1 && x > 265 && x < 635 && baseY > 560 && baseY < 615,
      });
    }
  }

  // Tiny soft white/blush meadow daisies
  for (let i = 0; i < 24; i++) {
    const x = 25 + rng() * (DESIGN_WIDTH - 50);
    const y = getHillY(x) + 12 + rng() * 88;
    if (x > 300 && x < 600 && y < 600) continue; // keep right behind bench neat
    flowers.push({
      x,
      y,
      r: 2.4 + rng() * 2.2,
      phase: x * 0.01 + rng() * 4,
      tint: rng() > 0.45 ? '#fff8f3' : '#ffd8de',
    });
  }

  // Scattered red fallen hearts resting naturally in the grass
  for (let i = 0; i < 34; i++) {
    const bias = rng() < 0.72 ? rng() * 0.78 : rng();
    const x = 80 + bias * 1120;
    const y = getHillY(x) + 6 + rng() * 94;
    fallenHearts.push({
      x,
      y,
      size: 4.5 + rng() * 4.5,
      rot: (rng() - 0.5) * 1.4,
      color: HEART_PALETTE[Math.floor(rng() * HEART_PALETTE.length)],
    });
  }

  return { blades, flowers, fallenHearts };
}
