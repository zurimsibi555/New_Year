import { DESIGN_WIDTH, DESIGN_HEIGHT, getHillY } from './treeData.js';

/**
 * Draws a crisp, balanced heart centered near (0, 0) with size ~ radius.
 */
export function traceHeart(ctx, size) {
  const s = size;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.36);
  ctx.bezierCurveTo(s * 0.08, s * 0.14, s * 0.52, -s * 0.06, s * 0.52, -s * 0.36);
  ctx.bezierCurveTo(s * 0.52, -s * 0.68, s * 0.12, -s * 0.76, 0, -s * 0.42);
  ctx.bezierCurveTo(-s * 0.12, -s * 0.76, -s * 0.52, -s * 0.68, -s * 0.52, -s * 0.36);
  ctx.bezierCurveTo(-s * 0.52, -s * 0.06, -s * 0.08, s * 0.14, 0, s * 0.36);
  ctx.closePath();
}

function drawStylizedHeart(ctx, x, y, size, rotation, palette, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = alpha;

  // Soft glossy gradient matching a luminous red heart
  const grad = ctx.createRadialGradient(-size * 0.18, -size * 0.38, size * 0.06, 0, -size * 0.1, size * 0.85);
  grad.addColorStop(0, palette.light);
  grad.addColorStop(0.45, palette.main);
  grad.addColorStop(1, palette.dark);

  traceHeart(ctx, size * 1.48);
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle dark ink rim reminiscent of the hand-drawn sketch
  ctx.lineWidth = Math.max(0.55, size * 0.085);
  ctx.strokeStyle = 'rgba(72, 12, 24, 0.55)';
  ctx.stroke();

  // Tiny sunlit specular dot
  ctx.beginPath();
  ctx.ellipse(-size * 0.28, -size * 0.52, size * 0.15, size * 0.09, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 240, 242, 0.62)';
  ctx.fill();

  ctx.restore();
}

/**
 * Evaluates a gentle layered breeze wave at position (x, y) and time t.
 * Returns normalized wind force roughly in [-0.6, 1.35].
 */
export function sampleWind(x, y, t, pointer) {
  const macroGust = 0.32 + 0.38 * Math.sin(t * 0.55) + 0.18 * Math.sin(t * 1.25 + 1.1);
  const wave = Math.sin(t * 1.65 - x * 0.0042 + y * 0.0018) * 0.34;
  const flutter = Math.sin(t * 3.1 - x * 0.011) * 0.1;

  let pointerBoost = 0;
  if (pointer && pointer.active && pointer.strength > 0.01) {
    const dx = x - pointer.x;
    const dy = y - pointer.y;
    const distSq = dx * dx + dy * dy;
    const radius = 210;
    if (distSq < radius * radius) {
      const falloff = 1 - Math.sqrt(distSq) / radius;
      pointerBoost = falloff * falloff * pointer.vx * pointer.strength * 0.85;
    }
  }

  return macroGust + wave + flutter + pointerBoost;
}

/**
 * Computes world-space polyline positions for every branch based on current wind.
 * Because branches are ordered parent-before-child, a single linear pass updates all.
 */
export function updateBranchKinematics(tree, t, pointer) {
  const branches = tree.branches;
  for (let i = 0; i < branches.length; i++) {
    const b = branches[i];
    let sx = 0;
    let sy = 0;
    let inheritedAngle = 0;

    if (b.parentId !== null) {
      const p = branches[b.parentId];
      const fIdx = Math.min(p.segments, Math.max(0, b.parentT * p.segments));
      const idx0 = Math.floor(fIdx);
      const idx1 = Math.min(p.segments, idx0 + 1);
      const frac = fIdx - idx0;

      const p0 = p.pts[idx0];
      const p1 = p.pts[idx1];
      sx = p0.x + (p1.x - p0.x) * frac;
      sy = p0.y + (p1.y - p0.y) * frac;
      // Inherit the parent's local wind bend delta (angle - baseAngle)
      const parentAngle = p0.angle + (p1.angle - p0.angle) * frac;
      inheritedAngle = parentAngle - p.baseAngle;
    } else {
      sx = b.origin.x;
      sy = b.origin.y;
    }

    const windLocal = sampleWind(sx, sy, t, pointer);
    const localOsc =
      windLocal * 0.055 * b.swayFlex +
      Math.sin(t * (1.25 * b.freq) + b.phase) * 0.018 * b.swayFlex;

    let x = sx;
    let y = sy;
    let angle = b.baseAngle + inheritedAngle * 0.92 + localOsc * 0.3;

    b.pts[0].x = x;
    b.pts[0].y = y;
    b.pts[0].angle = angle;

    for (let s = 0; s < b.segments; s++) {
      const off = b.offsets[s];
      const tipRatio = (s + 1) / b.segments;
      const segSway = localOsc * (0.28 + tipRatio * 0.95);
      if (s > 0) {
        angle += off.relAngle + segSway * 0.16;
      } else {
        angle += segSway * 0.12;
      }
      x += Math.cos(angle) * off.len;
      y += Math.sin(angle) * off.len;

      b.pts[s + 1].x = x;
      b.pts[s + 1].y = y;
      b.pts[s + 1].angle = angle;
    }
  }
}

/**
 * Sky backdrop: warm cream-parchment meeting subtle sunlit blush horizon,
 * honoring the sketch's gentle paper warmth while feeling alive and romantic.
 */
export function drawSkyAndAtmosphere(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, DESIGN_HEIGHT);
  sky.addColorStop(0, '#fdfaf3');
  sky.addColorStop(0.45, '#fbf4ec');
  sky.addColorStop(0.76, '#f8e6df');
  sky.addColorStop(1, '#f4dbd2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);

  // Soft golden sun glow diffusing gently behind the sweeping heart canopy
  const sunX = 390 + Math.sin(t * 0.18) * 14;
  const sunY = 470;
  const glow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 520);
  glow.addColorStop(0, 'rgba(255, 250, 232, 0.72)');
  glow.addColorStop(0.32, 'rgba(255, 230, 214, 0.36)');
  glow.addColorStop(0.68, 'rgba(249, 210, 206, 0.10)');
  glow.addColorStop(1, 'rgba(249, 210, 206, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);

  // Very delicate distant paper-soft clouds drifting slowly
  ctx.save();
  ctx.fillStyle = 'rgba(255, 252, 248, 0.42)';
  const cloudDrift = (t * 6) % (DESIGN_WIDTH + 320);
  const clouds = [
    { x: 140, y: 150, w: 190, h: 36 },
    { x: 520, y: 112, w: 220, h: 32 },
    { x: 860, y: 205, w: 170, h: 28 },
  ];
  for (const c of clouds) {
    const cx = ((c.x + cloudDrift) % (DESIGN_WIDTH + 320)) - 160;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, c.w * 0.5, c.h * 0.55, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - c.w * 0.24, c.y + 6, c.w * 0.32, c.h * 0.45, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + c.w * 0.24, c.y + 5, c.w * 0.34, c.h * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Gentle warm sunlight shafts slanting down from upper-left through canopy
  ctx.save();
  const rayGrad = ctx.createLinearGradient(240, 0, 560, 620);
  rayGrad.addColorStop(0, 'rgba(255, 249, 232, 0.19)');
  rayGrad.addColorStop(1, 'rgba(255, 249, 232, 0)');
  ctx.fillStyle = rayGrad;
  const rays = [
    [120, 220, 520, 360],
    [300, 380, 690, 560],
  ];
  for (const [x1, x2, x3, x4] of rays) {
    ctx.beginPath();
    ctx.moveTo(x1, 0);
    ctx.lineTo(x2, 0);
    ctx.lineTo(x4, DESIGN_HEIGHT);
    ctx.lineTo(x3, DESIGN_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Subtle ambient warm paper vignette around far frame edge
  const vig = ctx.createRadialGradient(
    DESIGN_WIDTH * 0.48,
    DESIGN_HEIGHT * 0.48,
    DESIGN_WIDTH * 0.3,
    DESIGN_WIDTH * 0.5,
    DESIGN_HEIGHT * 0.5,
    DESIGN_WIDTH * 0.72
  );
  vig.addColorStop(0, 'rgba(255, 255, 255, 0)');
  vig.addColorStop(1, 'rgba(130, 88, 78, 0.08)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
}

/**
 * Draws the sculpted right-side trunk faithful to the uploaded drawing:
 * warm hand-tinted cream/taupe bark with dark charcoal ink outlines,
 * flared roots seated firmly in the meadow hill, the right-side cut stub,
 * and the sweeping upper-right upper trunk limb.
 */
export function drawTrunk(ctx, t) {
  const sway = Math.sin(t * 0.6) * 2.5 + sampleWind(1090, 350, t, null) * 1.4;

  ctx.save();
  // Soft bark fill matching the refined sketch aesthetic
  const trunkGrad = ctx.createLinearGradient(980, 0, 1185, 0);
  trunkGrad.addColorStop(0, '#eadfd2');
  trunkGrad.addColorStop(0.55, '#dfd0c0');
  trunkGrad.addColorStop(1, '#cbb7a4');

  ctx.beginPath();
  // Left sweeping root curving gracefully across the hill
  ctx.moveTo(862, 622);
  ctx.bezierCurveTo(968, 598, 1020, 560, 1028, 496);
  ctx.bezierCurveTo(1034, 444, 1036, 405, 1026 + sway * 0.3, 358);
  // Up toward the sweeping left crown shoulder
  ctx.bezierCurveTo(1018 + sway * 0.35, 336, 1018 + sway * 0.4, 326, 1036 + sway * 0.5, 312);
  // Continuing to the upper right edge limb (exact sketch silhouette)
  ctx.bezierCurveTo(1118 + sway * 0.8, 224, 1188 + sway, 146, 1280 + sway, 72);
  ctx.lineTo(1280 + sway, 198);
  ctx.bezierCurveTo(1224 + sway * 0.8, 240, 1168 + sway * 0.55, 294, 1134 + sway * 0.35, 358);
  // Right slender shoulder descending toward stub
  ctx.bezierCurveTo(1124 + sway * 0.25, 384, 1122 + sway * 0.15, 412, 1126, 434);
  // Iconic right-side cut stub branch
  ctx.bezierCurveTo(1154, 410, 1178, 384, 1190, 366);
  ctx.quadraticCurveTo(1202, 368, 1199, 382);
  ctx.bezierCurveTo(1182, 412, 1158, 446, 1132, 474);
  // Right trunk down into wide root base
  ctx.bezierCurveTo(1134, 534, 1152, 578, 1236, 622);
  ctx.lineTo(862, 622);
  ctx.closePath();

  ctx.fillStyle = trunkGrad;
  ctx.fill();

  // Warm ink-style shading along right inner edge of trunk
  const shadeGrad = ctx.createLinearGradient(1080, 400, 1140, 410);
  shadeGrad.addColorStop(0, 'rgba(92, 64, 52, 0)');
  shadeGrad.addColorStop(1, 'rgba(92, 64, 52, 0.15)');
  ctx.fillStyle = shadeGrad;
  ctx.fill();

  // Subtle bark contour strokes
  ctx.strokeStyle = 'rgba(46, 32, 27, 0.90)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Inner oval wood-grain cap on the cut stub branch
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(1193, 374, 6.2, 12.5, 0.56, 0, Math.PI * 2);
  ctx.fillStyle = '#d3bea8';
  ctx.fill();
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = 'rgba(46, 32, 27, 0.85)';
  ctx.stroke();
  // Tiny growth ring lines inside stub
  ctx.beginPath();
  ctx.ellipse(1193, 374, 3.0, 6.4, 0.56, 0, Math.PI * 2);
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = 'rgba(84, 58, 46, 0.55)';
  ctx.stroke();
  ctx.restore();

  // Delicate hand-drawn bark hatch lines
  ctx.strokeStyle = 'rgba(72, 50, 42, 0.24)';
  ctx.lineWidth = 1.25;
  const hatches = [
    [1048, 525, 1054, 480],
    [1066, 560, 1068, 512],
    [1106, 510, 1110, 460],
    [1116, 420, 1120, 386],
    [1060, 420, 1062, 372],
    [1092, 336, 1118, 304],
    [1156, 260, 1192, 224],
    [1020, 566, 976, 586],
    [1146, 570, 1184, 594],
  ];
  for (const [x1, y1, x2, y2] of hatches) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) * 0.5 + 3, (y1 + y2) * 0.5, x2, y2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws all wind-animated branches as smoothly tapered ink strokes.
 */
export function drawBranches(ctx, tree) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < tree.branches.length; i++) {
    const b = tree.branches[i];
    const pts = b.pts;
    const n = b.segments;

    // Slight atmospheric tint softening very fine outer twigs
    ctx.strokeStyle =
      b.depth === 0
        ? '#261916'
        : b.depth === 1
          ? '#2e1f1b'
          : '#382520';

    for (let s = 0; s < n; s++) {
      const ratio = s / n;
      const width = b.baseWidth + (b.tipWidth - b.baseWidth) * ratio;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(pts[s].x, pts[s].y);
      ctx.lineTo(pts[s + 1].x, pts[s + 1].y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Draws every red heart attached to the moving twigs with independent gentle flutter.
 */
export function drawTreeHearts(ctx, tree, t, pointer) {
  const branches = tree.branches;
  const hearts = tree.hearts;

  for (let i = 0; i < hearts.length; i++) {
    const h = hearts[i];
    const b = branches[h.branchId];
    const fIdx = Math.min(b.segments, Math.max(0, h.t * b.segments));
    const idx0 = Math.floor(fIdx);
    const idx1 = Math.min(b.segments, idx0 + 1);
    const frac = fIdx - idx0;

    const p0 = b.pts[idx0];
    const p1 = b.pts[idx1];
    const x = p0.x + (p1.x - p0.x) * frac;
    const y = p0.y + (p1.y - p0.y) * frac;
    const wind = sampleWind(x, y, t, pointer);
    const flutter = Math.sin(t * 2.4 + h.phase) * h.flutterAmp + wind * 0.16;

    drawStylizedHeart(ctx, x, y, h.size, h.tilt + flutter, h.color, 0.96);
  }
}

/**
 * Draws the rolling grassy meadow hill behind the bench and roots.
 */
export function drawMeadowHill(ctx) {
  // Distant soft sage ridge for depth
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, DESIGN_HEIGHT);
  for (let x = 0; x <= DESIGN_WIDTH; x += 24) {
    const distY = getHillY(x) - 10 + Math.sin(x * 0.006 + 1.2) * 8;
    ctx.lineTo(x, distY);
  }
  ctx.lineTo(DESIGN_WIDTH, DESIGN_HEIGHT);
  ctx.closePath();

  const farGrad = ctx.createLinearGradient(0, 540, 0, DESIGN_HEIGHT);
  farGrad.addColorStop(0, '#9cb976');
  farGrad.addColorStop(0.5, '#7c9f58');
  farGrad.addColorStop(1, '#55763a');
  ctx.fillStyle = farGrad;
  ctx.fill();

  // Foreground meadow base
  ctx.beginPath();
  ctx.moveTo(0, DESIGN_HEIGHT);
  for (let x = 0; x <= DESIGN_WIDTH; x += 20) {
    ctx.lineTo(x, getHillY(x) + 4);
  }
  ctx.lineTo(DESIGN_WIDTH, DESIGN_HEIGHT);
  ctx.closePath();

  const hillGrad = ctx.createLinearGradient(0, 560, 0, DESIGN_HEIGHT);
  hillGrad.addColorStop(0, '#78a350');
  hillGrad.addColorStop(0.35, '#598439');
  hillGrad.addColorStop(0.75, '#3f6728');
  hillGrad.addColorStop(1, '#2b4b1b');
  ctx.fillStyle = hillGrad;
  ctx.fill();

  // Warm sunlit highlight strip along the crest of the hill
  ctx.beginPath();
  for (let x = 0; x <= DESIGN_WIDTH; x += 20) {
    const y = getHillY(x) + 5;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(218, 232, 148, 0.36)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Soft shadow beneath tree trunk root mound
  const trunkShadow = ctx.createRadialGradient(1070, 616, 18, 1070, 618, 200);
  trunkShadow.addColorStop(0, 'rgba(30, 48, 18, 0.42)');
  trunkShadow.addColorStop(1, 'rgba(30, 48, 18, 0)');
  ctx.fillStyle = trunkShadow;
  ctx.beginPath();
  ctx.ellipse(1070, 618, 200, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws the romantic wooden & wrought-iron garden long chair (park bench)
 * resting under the sweeping left heart canopy.
 */
export function drawGardenBench(ctx, fallenColorPalette) {
  // Position bench harmoniously beneath the left canopy sweep
  const bx = 445;
  const by = getHillY(bx) + 12;

  ctx.save();
  ctx.translate(bx, by);

  // Soft grounded oval shadow on grass directly below bench
  const shadow = ctx.createRadialGradient(0, 6, 12, 0, 8, 185);
  shadow.addColorStop(0, 'rgba(22, 42, 14, 0.46)');
  shadow.addColorStop(0.65, 'rgba(22, 42, 14, 0.18)');
  shadow.addColorStop(1, 'rgba(22, 42, 14, 0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(0, 8, 188, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  const ironDark = '#242528';
  const ironEdge = '#43464c';

  // Helper for rounded wooden slat
  function drawWoodSlat(x, y, w, h, cTop, cBot) {
    const r = Math.min(4, h * 0.45);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, cTop);
    g.addColorStop(1, cBot);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = 'rgba(54, 30, 14, 0.72)';
    ctx.stroke();

    // Subtle woodgrain highlight
    ctx.beginPath();
    ctx.moveTo(x + 8, y + h * 0.3);
    ctx.lineTo(x + w - 8, y + h * 0.3);
    ctx.strokeStyle = 'rgba(255, 224, 184, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // --- Back legs (slightly deeper perspective) ---
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const side of [-1, 1]) {
    const lx = side * 124;
    ctx.beginPath();
    ctx.moveTo(lx + side * 6, -42);
    ctx.quadraticCurveTo(lx + side * 10, -14, lx + side * 16, 4);
    ctx.strokeStyle = ironDark;
    ctx.lineWidth = 7;
    ctx.stroke();
  }

  // --- Curved backrest wooden slats ---
  const backSlats = [
    { y: -112, h: 15, w: 282, c1: '#c68a52', c2: '#9a6234' },
    { y: -92, h: 14.5, w: 280, c1: '#b97e48', c2: '#8d572c' },
    { y: -72, h: 14, w: 278, c1: '#ab713e', c2: '#7e4d25' },
  ];
  for (const s of backSlats) {
    drawWoodSlat(-s.w / 2, s.y, s.w, s.h, s.c1, s.c2);
  }

  // --- Seat wooden slats (layered front to back) ---
  drawWoodSlat(-148, -48, 296, 12, '#be834b', '#8d562b');
  drawWoodSlat(-152, -37, 304, 13, '#cc9157', '#9b6334');

  // --- Subtle brass carriage bolts on slats ---
  ctx.fillStyle = '#e2be79';
  for (const side of [-1, 1]) {
    const bxBolt = side * 116;
    for (const byBolt of [-104.5, -84.5, -65, -42, -30.5]) {
      ctx.beginPath();
      ctx.arc(bxBolt, byBolt, 1.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- Decorative wrought-iron side frames, scrolled armrests & cabriole front legs ---
  for (const side of [-1, 1]) {
    const fx = side * 134;

    // Back spine supporting backrest slats
    ctx.beginPath();
    ctx.moveTo(side * 120, -118);
    ctx.bezierCurveTo(side * 122, -92, side * 124, -64, fx - side * 8, -32);
    ctx.strokeStyle = ironDark;
    ctx.lineWidth = 6.5;
    ctx.stroke();
    ctx.strokeStyle = ironEdge;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Sweeping scrolled armrest
    ctx.beginPath();
    ctx.moveTo(side * 124, -74);
    ctx.bezierCurveTo(side * 142, -74, side * 162, -70, side * 166, -56);
    ctx.bezierCurveTo(side * 168, -48, side * 158, -44, side * 152, -48);
    ctx.strokeStyle = ironDark;
    ctx.lineWidth = 6.8;
    ctx.stroke();
    ctx.strokeStyle = ironEdge;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Front cabriole leg curving firmly down into grass
    ctx.beginPath();
    ctx.moveTo(side * 142, -48);
    ctx.bezierCurveTo(side * 148, -28, side * 144, -8, side * 150, 9);
    ctx.strokeStyle = ironDark;
    ctx.lineWidth = 7.2;
    ctx.stroke();

    // Iron scroll under armrest
    ctx.beginPath();
    ctx.arc(side * 144, -36, 11, side === -1 ? 0 : Math.PI * 0.1, side === -1 ? Math.PI * 1.1 : Math.PI * 1.2);
    ctx.strokeStyle = ironDark;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Small foot pad seated in turf
    ctx.beginPath();
    ctx.ellipse(side * 150, 9, 6.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fillStyle = ironDark;
    ctx.fill();
  }

  // Cross-brace tie rod under seat
  ctx.beginPath();
  ctx.moveTo(-136, -15);
  ctx.lineTo(136, -15);
  ctx.strokeStyle = 'rgba(36, 37, 40, 0.85)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Cute decorative center cast-iron filigree beneath backrest? Keep simple, classic & clean!
  // Tiny pair of fallen red hearts resting tenderly on the garden bench seat
  if (fallenColorPalette && fallenColorPalette.length >= 2) {
    drawStylizedHeart(ctx, -62, -32, 6.2, -0.45, fallenColorPalette[0], 0.96);
    drawStylizedHeart(ctx, 84, -34, 5.4, 0.52, fallenColorPalette[1], 0.94);
  }

  ctx.restore();
}

/**
 * Draws a layer of grass blades swaying smoothly with the wind field.
 */
export function drawGrassLayer(ctx, meadow, targetLayer, t, pointer, onlyBenchFront = false, excludeBenchFront = false) {
  const layerColors = [
    ['#689143', '#7ea856'],
    ['#4f7b31', '#679641'],
    ['#365d21', '#4d7a31'],
  ];
  const palette = layerColors[targetLayer];
  const blades = meadow.blades;

  ctx.save();
  for (let i = 0; i < blades.length; i++) {
    const g = blades[i];
    if (g.layer !== targetLayer) continue;
    if (onlyBenchFront && !g.isBenchFront) continue;
    if (excludeBenchFront && g.isBenchFront) continue;

    const wind = sampleWind(g.x, g.y, t, pointer);
    const sway = (wind * 13 + Math.sin(t * 2.1 + g.phase) * 4.5) * (0.55 + targetLayer * 0.28);
    const tipX = g.x + g.lean + sway;
    const tipY = g.y - g.height + Math.abs(sway) * 0.14;
    const ctrlX = g.x + (g.lean + sway) * 0.36;
    const ctrlY = g.y - g.height * 0.56;

    ctx.beginPath();
    ctx.moveTo(g.x - g.width * 0.5, g.y);
    ctx.quadraticCurveTo(ctrlX - g.width * 0.2, ctrlY, tipX, tipY);
    ctx.quadraticCurveTo(ctrlX + g.width * 0.2, ctrlY, g.x + g.width * 0.5, g.y);
    ctx.closePath();

    ctx.fillStyle = g.hueShift > 0.5 ? palette[1] : palette[0];
    ctx.fill();
  }
  ctx.restore();
}

export function drawMeadowDetails(ctx, meadow, t) {
  // Fallen red hearts nestled in the meadow grass
  for (let i = 0; i < meadow.fallenHearts.length; i++) {
    const fh = meadow.fallenHearts[i];
    drawStylizedHeart(ctx, fh.x, fh.y, fh.size, fh.rot, fh.color, 0.9);
  }

  // Tiny soft wildflowers nodding gently in the breeze
  ctx.save();
  for (let i = 0; i < meadow.flowers.length; i++) {
    const f = meadow.flowers[i];
    const nod = Math.sin(t * 1.9 + f.phase) * 2.5;
    // Tiny stem
    ctx.beginPath();
    ctx.moveTo(f.x, f.y + 8);
    ctx.quadraticCurveTo(f.x + nod * 0.4, f.y + 3, f.x + nod, f.y);
    ctx.strokeStyle = '#3d6326';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Petals
    ctx.fillStyle = f.tint;
    ctx.beginPath();
    ctx.arc(f.x + nod, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c95e';
    ctx.beginPath();
    ctx.arc(f.x + nod, f.y, f.r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Updates and draws drifting red hearts carried off the tree by the breeze.
 */
export function updateAndDrawPetals(ctx, petals, tree, dt, t, pointer) {
  // Spawn a petal occasionally from a random tree heart
  if (petals.length < 22 && Math.random() < dt * 2.6 && tree.hearts.length > 0) {
    const h = tree.hearts[Math.floor(Math.random() * tree.hearts.length)];
    const b = tree.branches[h.branchId];
    const fIdx = Math.min(b.segments, Math.max(0, h.t * b.segments));
    const idx0 = Math.floor(fIdx);
    const p = b.pts[idx0];
    if (p && p.x > 80 && p.x < DESIGN_WIDTH - 30) {
      petals.push({
        x: p.x,
        y: p.y,
        vx: -28 - Math.random() * 26,
        vy: 18 + Math.random() * 22,
        size: 5.5 + Math.random() * 3.8,
        rot: (Math.random() - 0.5) * 1.2,
        vRot: (Math.random() - 0.5) * 2.0,
        swayPhase: Math.random() * Math.PI * 2,
        alpha: 0.96,
        color: h.color,
        life: 0,
        maxLife: 8.5 + Math.random() * 5,
      });
    }
  }

  for (let i = petals.length - 1; i >= 0; i--) {
    const pt = petals[i];
    pt.life += dt;
    const wind = sampleWind(pt.x, pt.y, t, pointer);

    // Drift gently leftward and downward like real wind-blown heart petals
    pt.x += (pt.vx - wind * 28 + Math.sin(t * 1.8 + pt.swayPhase) * 18) * dt;
    pt.y += (pt.vy + Math.cos(t * 1.4 + pt.swayPhase) * 7) * dt;
    pt.rot += (pt.vRot + Math.sin(t * 2.6 + pt.swayPhase) * 1.4) * dt;

    const fadeStart = pt.maxLife - 1.8;
    if (pt.life > fadeStart) {
      pt.alpha = Math.max(0, 1 - (pt.life - fadeStart) / 1.8);
    }

    const groundY = getHillY(pt.x) + 46;
    if (pt.y > groundY || pt.x < -40 || pt.life > pt.maxLife) {
      petals.splice(i, 1);
      continue;
    }

    drawStylizedHeart(ctx, pt.x, pt.y, pt.size, pt.rot, pt.color, pt.alpha);
  }
}

/**
 * Tiny floating golden dust motes adding magical depth to the sunlight.
 */
export function drawSunMotes(ctx, motes, t) {
  ctx.save();
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const x = (m.x + Math.sin(t * 0.4 + m.phase) * 18 - t * m.speed + DESIGN_WIDTH) % DESIGN_WIDTH;
    const y = m.y + Math.cos(t * 0.55 + m.phase) * 12;
    const pulse = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.4 + m.phase * 2));
    ctx.fillStyle = `rgba(255, 248, 222, ${pulse})`;
    ctx.beginPath();
    ctx.arc(x, y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
