import { useEffect, useRef } from 'react';

const FLOWER_PALETTES = [
  // Sakura blush pink
  { petal: '#ffb7c5', inner: '#ff6f91', rim: '#fff2f5', center: '#f7b731', stamen: '#d97706' },
  // Crimson heart rose
  { petal: '#e02f4b', inner: '#a3132b', rim: '#ff96a8', center: '#fde047', stamen: '#b45309' },
  // Soft coral peach
  { petal: '#ff9a76', inner: '#f25c54', rim: '#ffe0d4', center: '#fff3b0', stamen: '#d97706' },
  // Warm golden marigold
  { petal: '#fbbf24', inner: '#f59e0b', rim: '#fef3c7', center: '#92400e', stamen: '#78350f' },
  // Creamy ivory daisy
  { petal: '#fff9f2', inner: '#f6d6c9', rim: '#ffffff', center: '#f59e0b', stamen: '#b45309' },
  // Soft lavender bloom
  { petal: '#c4b5fd', inner: '#8b5cf6', rim: '#f5f3ff', center: '#fde68a', stamen: '#d97706' },
];

const PETAL_COLORS = [
  { main: '#ff6b8b', tip: '#ffd1dc', dark: '#c91f42' },
  { main: '#d92643', tip: '#ff8da1', dark: '#8c1024' },
  { main: '#ffa07a', tip: '#ffe4d6', dark: '#e05a3b' },
  { main: '#fcd34d', tip: '#fef9c3', dark: '#d97706' },
  { main: '#fff1f2', tip: '#ffffff', dark: '#fda4af' },
  { main: '#c4b5fd', tip: '#ede9fe', dark: '#7c3aed' },
];

function drawHeartShape(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(0, s * 0.36);
  ctx.bezierCurveTo(s * 0.1, s * 0.12, s * 0.54, -s * 0.08, s * 0.54, -s * 0.36);
  ctx.bezierCurveTo(s * 0.54, -s * 0.68, s * 0.14, -s * 0.78, 0, -s * 0.42);
  ctx.bezierCurveTo(-s * 0.14, -s * 0.78, -s * 0.54, -s * 0.68, -s * 0.54, -s * 0.36);
  ctx.bezierCurveTo(-s * 0.54, -s * 0.08, -s * 0.1, s * 0.12, 0, s * 0.36);
  ctx.closePath();
}

function drawBlossom(ctx, p) {
  const { size, petals, palette } = p;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);

  const flipScale = 0.42 + Math.abs(Math.cos(p.flip)) * 0.58;
  ctx.scale(p.scale * (0.88 + Math.sin(p.flip * 0.7) * 0.12), p.scale * flipScale);
  ctx.globalAlpha = p.alpha;

  const step = (Math.PI * 2) / petals;
  for (let i = 0; i < petals; i++) {
    ctx.save();
    ctx.rotate(i * step);

    const g = ctx.createRadialGradient(0, -size * 0.25, size * 0.06, 0, -size * 0.55, size * 0.8);
    g.addColorStop(0, palette.inner);
    g.addColorStop(0.55, palette.petal);
    g.addColorStop(1, palette.rim);

    // Sculpted notched cherry/garden petal
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.08);
    ctx.bezierCurveTo(
      -size * 0.46,
      -size * 0.26,
      -size * 0.48,
      -size * 0.88,
      -size * 0.1,
      -size * 0.96
    );
    ctx.quadraticCurveTo(0, -size * 0.82, size * 0.1, -size * 0.96);
    ctx.bezierCurveTo(
      size * 0.48,
      -size * 0.88,
      size * 0.46,
      -size * 0.26,
      0,
      -size * 0.08
    );
    ctx.closePath();

    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(0.5, size * 0.04);
    ctx.strokeStyle = 'rgba(130, 32, 54, 0.16)';
    ctx.stroke();

    ctx.restore();
  }

  // Luminous flower center + tiny stamen dots
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.24, 0, Math.PI * 2);
  ctx.fillStyle = palette.center;
  ctx.fill();

  const stamenCount = 6;
  ctx.fillStyle = palette.stamen;
  for (let s = 0; s < stamenCount; s++) {
    const a = (s * Math.PI * 2) / stamenCount;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * size * 0.28, Math.sin(a) * size * 0.28, size * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawLoosePetal(ctx, p) {
  const s = p.size;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  const flipX = Math.cos(p.flip);
  ctx.scale(Math.sign(flipX || 1) * (0.28 + Math.abs(flipX) * 0.72), 1);
  ctx.globalAlpha = p.alpha;

  const g = ctx.createRadialGradient(-s * 0.12, -s * 0.22, s * 0.05, 0, 0, s * 0.9);
  g.addColorStop(0, p.color.tip);
  g.addColorStop(0.55, p.color.main);
  g.addColorStop(1, p.color.dark);

  ctx.beginPath();
  ctx.moveTo(0, s * 0.55);
  ctx.bezierCurveTo(s * 0.52, s * 0.18, s * 0.46, -s * 0.48, 0, -s * 0.58);
  ctx.bezierCurveTo(-s * 0.46, -s * 0.48, -s * 0.52, s * 0.18, 0, s * 0.55);
  ctx.closePath();

  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

function drawHeartParticle(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  const flipX = Math.cos(p.flip);
  ctx.scale(Math.sign(flipX || 1) * (0.34 + Math.abs(flipX) * 0.66), 1);
  ctx.globalAlpha = p.alpha;

  const s = p.size * 1.4;
  const g = ctx.createRadialGradient(-s * 0.15, -s * 0.3, s * 0.05, 0, 0, s * 0.75);
  g.addColorStop(0, '#ffa5b4');
  g.addColorStop(0.45, '#e02f4b');
  g.addColorStop(1, '#8c1024');

  drawHeartShape(ctx, s);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

function drawSparkle(ctx, p) {
  const s = p.size * (0.7 + 0.3 * Math.sin(p.flip * 2.5));
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;

  ctx.fillStyle = p.sparkColor;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.quadraticCurveTo(s * 0.18, -s * 0.18, s, 0);
  ctx.quadraticCurveTo(s * 0.18, s * 0.18, 0, s);
  ctx.quadraticCurveTo(-s * 0.18, s * 0.18, -s, 0);
  ctx.quadraticCurveTo(-s * 0.18, -s * 0.18, 0, -s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function spawnBurst(w, h, originX, originY, spread, count, isCannon = false) {
  const items = [];
  const isMobile = w < 640;
  const minDim = Math.min(w, h);
  const powerScale = Math.max(0.68, Math.min(1.3, minDim / 720));

  for (let i = 0; i < count; i++) {
    const r = Math.random();
    let kind = 'petal';
    if (r < 0.34) kind = 'flower';
    else if (r < 0.74) kind = 'petal';
    else if (r < 0.86) kind = 'heart';
    else kind = 'sparkle';

    const angle = isCannon
      ? spread.base + (Math.random() - 0.5) * spread.arc
      : Math.random() * Math.PI * 2;
    const speed =
      (isCannon ? 360 + Math.random() * 480 : 170 + Math.random() * 520) * powerScale;

    items.push({
      kind,
      x: originX + (Math.random() - 0.5) * 18,
      y: originY + (Math.random() - 0.5) * 18,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (isCannon ? 110 : 140) * powerScale,
      gravity: kind === 'sparkle' ? 140 : kind === 'flower' ? 245 : 195,
      drag: kind === 'sparkle' ? 0.94 : 0.968,
      size:
        kind === 'flower'
          ? (isMobile ? 9.5 + Math.random() * 10 : 12 + Math.random() * 14)
          : kind === 'heart'
            ? (isMobile ? 6 + Math.random() * 5.5 : 7 + Math.random() * 7)
            : kind === 'sparkle'
              ? 4 + Math.random() * 5
              : (isMobile ? 5.5 + Math.random() * 6.5 : 7 + Math.random() * 8.5),
      scale: 0.25,
      targetScale: 0.85 + Math.random() * 0.45,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * (kind === 'flower' ? 3.2 : 5.4),
      flip: Math.random() * Math.PI * 2,
      vFlip: 1.8 + Math.random() * 3.8,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: kind === 'sparkle' ? 12 : 34 + Math.random() * 36,
      alpha: 1,
      life: 0,
      maxLife: kind === 'sparkle' ? 1.4 + Math.random() * 1.1 : 3.2 + Math.random() * 2.2,
      petals: Math.random() > 0.3 ? 5 : 6,
      palette: FLOWER_PALETTES[Math.floor(Math.random() * FLOWER_PALETTES.length)],
      color: PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)],
      sparkColor: Math.random() > 0.4 ? '#fde68a' : '#fff5f7',
    });
  }

  return items;
}

/**
 * Full-viewport celebratory blast of blossoms, tumbling petals, crimson hearts,
 * and golden sparkles. Re-fires fresh every time `burstKey` increments.
 */
export default function FlowerBlastOverlay({ burstKey, active }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!active || !burstKey) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = window.innerWidth || 1280;
    let h = window.innerHeight || 720;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = Math.max(1, window.innerWidth || 1280);
      h = Math.max(1, window.innerHeight || 720);
      dpr = Math.min(window.devicePixelRatio || 1, w < 768 ? 1.25 : 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };

    resize();
    window.addEventListener('resize', resize);

    const isMobile = w < 640;
    const particles = [
      // Center explosive bloom burst right behind the popup card
      ...spawnBurst(w, h, w * 0.5, h * 0.46, null, isMobile ? 54 : 88, false),
    ];

    // Secondary dual celebration cannons staggered slightly for a rich blast feel
    let secondWaveTimer = 0;
    let secondWaveFired = false;

    if (prefersReducedMotion) {
      // Gentle static floral scatter for reduced motion users
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const count = isMobile ? 20 : 32;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const rad = Math.min(w, h) * (0.28 + (i % 3) * 0.08);
        const p = {
          x: w * 0.5 + Math.cos(angle) * rad,
          y: h * 0.5 + Math.sin(angle) * rad * 0.72,
          size: 13 + (i % 4) * 3,
          petals: 5,
          rot: angle,
          flip: 0,
          scale: 1,
          alpha: 0.9,
          palette: FLOWER_PALETTES[i % FLOWER_PALETTES.length],
        };
        drawBlossom(ctx, p);
      }
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      secondWaveTimer += dt;

      if (!secondWaveFired && secondWaveTimer > 0.22) {
        secondWaveFired = true;
        particles.push(
          ...spawnBurst(
            w,
            h,
            w * (isMobile ? 0.1 : 0.14),
            h * (isMobile ? 0.84 : 0.88),
            { base: isMobile ? -Math.PI * 0.36 : -Math.PI * 0.34, arc: isMobile ? 0.62 : 0.78 },
            isMobile ? 22 : 38,
            true
          ),
          ...spawnBurst(
            w,
            h,
            w * (isMobile ? 0.9 : 0.86),
            h * (isMobile ? 0.84 : 0.88),
            { base: isMobile ? -Math.PI * 0.64 : -Math.PI * 0.66, arc: isMobile ? 0.62 : 0.78 },
            isMobile ? 22 : 38,
            true
          )
        );
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;

        // Exponential drag + gravity + gentle fluttering wind
        const dragPow = Math.pow(p.drag, dt * 60);
        p.vx *= dragPow;
        p.vy = p.vy * dragPow + p.gravity * dt;
        p.x += (p.vx + Math.sin(p.life * 2.6 + p.swayPhase) * p.swayAmp) * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
        p.flip += p.vFlip * dt;
        p.scale += (p.targetScale - p.scale) * Math.min(1, dt * 9);

        const fadeWindow = p.kind === 'sparkle' ? 0.55 : 1.1;
        const fadeOut =
          p.life > p.maxLife - fadeWindow
            ? Math.max(0, (p.maxLife - p.life) / fadeWindow)
            : 1;
        p.alpha = fadeOut;

        if (p.life >= p.maxLife || p.y > h + 60) {
          particles.splice(i, 1);
          continue;
        }

        if (p.kind === 'flower') drawBlossom(ctx, p);
        else if (p.kind === 'heart') drawHeartParticle(ctx, p);
        else if (p.kind === 'sparkle') drawSparkle(ctx, p);
        else drawLoosePetal(ctx, p);
      }

      if (particles.length > 0 || !secondWaveFired) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, burstKey]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      className="flower-blast-canvas"
      aria-hidden="true"
    />
  );
}
