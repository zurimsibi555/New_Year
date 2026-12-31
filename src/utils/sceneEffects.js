/**
 * Live atmospheric & particle overlay helpers for the photorealistic Heart Tree scene:
 * - Translucent backlit 3D-tumbling red heart petals drifting in the breeze
 * - Soft golden bokeh sun motes and gentle diagonal light shafts
 * - Pointer/touch wind gust field
 */

export const PETAL_PALETTES = [
  { core: '#b9142c', mid: '#de2a46', rim: '#ff8da0', shadow: '#6c0818' },
  { core: '#c81c38', mid: '#eb3d58', rim: '#ffa5b4', shadow: '#7b0b1f' },
  { core: '#9e1026', mid: '#c7223d', rim: '#f47288', shadow: '#580614' },
  { core: '#d42742', mid: '#f14d65', rim: '#ffb6c2', shadow: '#840f22' },
];

/**
 * Samples a natural layered wind gust at normalized coordinates (nx, ny in [0, 1]).
 */
export function sampleBreeze(nx, ny, t, pointer) {
  const macro = 0.28 + 0.34 * Math.sin(t * 0.48) + 0.16 * Math.sin(t * 1.13 + 0.9);
  const ripple = Math.sin(t * 1.45 - nx * 3.8 + ny * 1.6) * 0.28;
  const flutter = Math.sin(t * 2.9 - nx * 9.5) * 0.08;

  let pointerGust = 0;
  if (pointer && pointer.strength > 0.01) {
    const dx = nx - pointer.nx;
    const dy = ny - pointer.ny;
    const distSq = dx * dx + dy * dy;
    const r = 0.22;
    if (distSq < r * r) {
      const f = 1 - Math.sqrt(distSq) / r;
      pointerGust = f * f * pointer.vx * pointer.strength * 1.25;
    }
  }

  return macro + ripple + flutter + pointerGust;
}

function traceNaturalHeart(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(0, s * 0.4);
  ctx.bezierCurveTo(s * 0.1, s * 0.14, s * 0.54, -s * 0.06, s * 0.54, -s * 0.36);
  ctx.bezierCurveTo(s * 0.54, -s * 0.68, s * 0.13, -s * 0.78, 0, -s * 0.42);
  ctx.bezierCurveTo(-s * 0.13, -s * 0.78, -s * 0.54, -s * 0.68, -s * 0.54, -s * 0.36);
  ctx.bezierCurveTo(-s * 0.54, -s * 0.06, -s * 0.1, s * 0.14, 0, s * 0.4);
  ctx.closePath();
}

/**
 * Draws a softly backlit, slightly translucent photographic-style heart petal
 * with realistic 3D flip foreshortening and depth-based softness.
 */
function drawNaturalPetal(ctx, p, allowBlur = true) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);

  // Realistic tumbling petal flip using cos(flipPhase)
  const flipX = Math.cos(p.flip);
  const scaleX = Math.sign(flipX || 1) * (0.28 + Math.abs(flipX) * 0.72);
  const scaleY = 0.86 + Math.sin(p.flip * 1.3) * 0.14;
  ctx.scale(scaleX, scaleY);
  ctx.globalAlpha = p.alpha;

  const s = p.size * 1.55;
  const g = ctx.createRadialGradient(-s * 0.16, -s * 0.34, s * 0.06, 0, -s * 0.05, s * 0.78);
  g.addColorStop(0, p.palette.rim);
  g.addColorStop(0.38, p.palette.mid);
  g.addColorStop(0.82, p.palette.core);
  g.addColorStop(1, p.palette.shadow);

  // Soft depth halo for far/near out-of-focus petals (skipped on narrow mobile GPUs)
  if (allowBlur && (p.depth > 0.72 || p.depth < 0.25)) {
    ctx.shadowColor = 'rgba(180, 32, 54, 0.28)';
    ctx.shadowBlur = p.depth > 0.72 ? 5 : 2.5;
  }

  traceNaturalHeart(ctx, s);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Delicate center vein & warm translucent rim highlight
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.32);
  ctx.quadraticCurveTo(s * 0.03, 0, 0, s * 0.31);
  ctx.strokeStyle = 'rgba(255, 224, 228, 0.22)';
  ctx.lineWidth = Math.max(0.5, s * 0.045);
  ctx.stroke();

  // Warm backlit rim catch-light
  traceNaturalHeart(ctx, s);
  ctx.strokeStyle = 'rgba(255, 210, 214, 0.28)';
  ctx.lineWidth = Math.max(0.4, s * 0.035);
  ctx.stroke();

  ctx.restore();
}

export function createInitialPetals(w, h, count = 18) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const depth = Math.random();
    const isNear = depth > 0.74;
    list.push({
      x: w * (0.08 + Math.random() * 0.88),
      y: h * (0.06 + Math.random() * 0.72),
      vx: -(18 + depth * 28 + Math.random() * 14),
      vy: 14 + depth * 18 + Math.random() * 10,
      size: isNear ? 7.5 + Math.random() * 5.2 : 3.6 + depth * 4.4,
      rot: (Math.random() - 0.5) * 1.4,
      vRot: (Math.random() - 0.5) * 1.15,
      flip: Math.random() * Math.PI * 2,
      vFlip: 1.0 + Math.random() * 1.6,
      swayPhase: Math.random() * Math.PI * 2,
      depth,
      alpha: isNear ? 0.62 + Math.random() * 0.22 : 0.76 + Math.random() * 0.2,
      baseAlpha: isNear ? 0.68 + Math.random() * 0.2 : 0.82 + Math.random() * 0.16,
      palette: PETAL_PALETTES[Math.floor(Math.random() * PETAL_PALETTES.length)],
      life: Math.random() * 6,
      maxLife: 9 + Math.random() * 6,
    });
  }
  return list;
}

export function updateAndDrawOverlayPetals(ctx, petals, w, h, dt, t, pointer) {
  const isMobile = w < 768;
  const targetCount = isMobile ? 10 : 24;
  if (petals.length < targetCount && Math.random() < dt * (isMobile ? 2.2 : 3.5)) {
    const depth = Math.random();
    const isNear = depth > 0.74;
    const baseAlpha = isNear ? 0.66 + Math.random() * 0.22 : 0.8 + Math.random() * 0.18;
    petals.push({
      // Spawn naturally from the sweeping right-to-center heart canopy
      x: w * (0.24 + Math.random() * 0.72),
      y: h * (0.02 + Math.random() * 0.42),
      vx: -(20 + depth * 30 + Math.random() * 18),
      vy: 15 + depth * 22 + Math.random() * 12,
      size: isNear ? 7.5 + Math.random() * 5.2 : 3.6 + depth * 4.6,
      rot: (Math.random() - 0.5) * 1.4,
      vRot: (Math.random() - 0.5) * 1.25,
      flip: Math.random() * Math.PI * 2,
      vFlip: 1.0 + Math.random() * 1.8,
      swayPhase: Math.random() * Math.PI * 2,
      depth,
      alpha: 0,
      baseAlpha,
      palette: PETAL_PALETTES[Math.floor(Math.random() * PETAL_PALETTES.length)],
      life: 0,
      maxLife: 9.5 + Math.random() * 6,
    });
  }

  for (let i = petals.length - 1; i >= 0; i--) {
    const p = petals[i];
    p.life += dt;

    const nx = p.x / Math.max(1, w);
    const ny = p.y / Math.max(1, h);
    const wind = sampleBreeze(nx, ny, t, pointer);

    // Gentle breeze carry + flutter side-to-side
    const depthSpeed = 0.68 + p.depth * 0.55;
    p.x += (p.vx - wind * 42 + Math.sin(t * 1.55 + p.swayPhase) * 20) * depthSpeed * dt;
    p.y += (p.vy + Math.cos(t * 1.25 + p.swayPhase) * 9) * depthSpeed * dt;
    p.rot += (p.vRot + wind * 0.65) * dt;
    p.flip += (p.vFlip + Math.abs(wind) * 0.6) * dt;

    // Smooth fade in & fade out
    const fadeIn = Math.min(1, p.life / 0.85);
    const fadeOut = p.life > p.maxLife - 1.8 ? Math.max(0, (p.maxLife - p.life) / 1.8) : 1;
    p.alpha = p.baseAlpha * fadeIn * fadeOut;

    if (p.y > h * 0.94 || p.x < -40 || p.life > p.maxLife) {
      petals.splice(i, 1);
      continue;
    }

    drawNaturalPetal(ctx, p, !isMobile);
  }
}

export function createBokehMotes(count = 28) {
  return Array.from({ length: count }, (_, i) => ({
    nx: ((i * 0.173) % 1),
    ny: 0.06 + ((i * 0.241) % 0.72),
    r: 1.6 + (i % 5) * 1.35,
    speed: 0.008 + (i % 4) * 0.004,
    phase: i * 1.07,
    warm: i % 2 === 0,
  }));
}

export function drawAtmosphereOverlay(ctx, motes, w, h, t) {
  const isMobile = w < 768;
  ctx.save();

  // Skip heavy full-screen screen-blend sunbeams on mobile GPUs for smooth 60fps
  if (!isMobile) {
    const rayOpacity = 0.055 + 0.02 * Math.sin(t * 0.45);
    const rayGrad = ctx.createLinearGradient(w * 0.08, 0, w * 0.56, h * 0.92);
    rayGrad.addColorStop(0, `rgba(255, 245, 214, ${rayOpacity * 1.4})`);
    rayGrad.addColorStop(0.55, `rgba(255, 232, 198, ${rayOpacity * 0.6})`);
    rayGrad.addColorStop(1, 'rgba(255, 232, 198, 0)');
    ctx.fillStyle = rayGrad;
    ctx.globalCompositeOperation = 'screen';

    const beams = [
      [0.02, 0.14, 0.34, 0.56],
      [0.18, 0.29, 0.52, 0.72],
    ];
    for (const [a, b, c, d] of beams) {
      const sway = Math.sin(t * 0.32 + a * 8) * 0.015;
      ctx.beginPath();
      ctx.moveTo(w * (a + sway), 0);
      ctx.lineTo(w * (b + sway), 0);
      ctx.lineTo(w * (d + sway * 1.5), h);
      ctx.lineTo(w * (c + sway * 1.5), h);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Soft sunlit floating bokeh dust motes (fast simple circles on mobile)
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const x = ((m.nx - t * m.speed + 10) % 1) * w + Math.sin(t * 0.5 + m.phase) * 14;
    const y = m.ny * h + Math.cos(t * 0.45 + m.phase) * 10;
    const pulse = 0.2 + 0.32 * (0.5 + 0.5 * Math.sin(t * 1.2 + m.phase));
    const rad = m.r * (1 + 0.22 * Math.sin(t * 0.8 + m.phase));
    if (isMobile) {
      ctx.fillStyle = m.warm
        ? `rgba(255, 244, 210, ${pulse * 0.72})`
        : `rgba(255, 224, 228, ${pulse * 0.65})`;
      ctx.beginPath();
      ctx.arc(x, y, rad * 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const grad = ctx.createRadialGradient(x, y, 0, x, y, rad * 2.8);
      if (m.warm) {
        grad.addColorStop(0, `rgba(255, 250, 226, ${pulse})`);
        grad.addColorStop(0.5, `rgba(255, 232, 185, ${pulse * 0.4})`);
        grad.addColorStop(1, 'rgba(255, 232, 185, 0)');
      } else {
        grad.addColorStop(0, `rgba(255, 236, 236, ${pulse * 0.9})`);
        grad.addColorStop(0.5, `rgba(255, 198, 204, ${pulse * 0.3})`);
        grad.addColorStop(1, 'rgba(255, 198, 204, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
