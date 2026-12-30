/* global registerPaint */
/**
 * CSS Houdini PaintWorklet: BG Interactive Particle Field
 *
 * Renders a deterministic grid of circular dot particles that react to pointer
 * proximity via CSS custom properties (`--pointer-x`, `--pointer-y`,
 * `--pointer-active`, `--particle-time`).
 */

const SPECTRUM_PALETTE = [
  '#ff4d6d', // rose
  '#ff7a00', // orange
  '#f59f00', // amber
  '#40c057', // emerald
  '#12b886', // teal
  '#15aabf', // cyan
  '#228be6', // azure
  '#4c6ef5', // indigo
  '#7950f2', // violet
  '#e64980', // magenta
];

class BgParticlesPainter {
  static get inputProperties() {
    return [
      '--pointer-x',
      '--pointer-y',
      '--pointer-active',
      '--particle-time',
      '--particle-muted',
      '--particle-spacing',
      '--particle-radius',
    ];
  }

  parseNumber(props, name, fallback) {
    const val = props.get(name);
    if (!val) return fallback;
    const num = parseFloat(val.toString());
    return Number.isFinite(num) ? num : fallback;
  }

  parseColor(props, name, fallback) {
    const val = props.get(name);
    if (!val) return fallback;
    const str = val.toString().trim();
    return str || fallback;
  }

  // Deterministic 2D hash -> [0, 1)
  hash(ix, iy, seed) {
    const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  paint(ctx, geom, properties) {
    const width = geom.width;
    const height = geom.height;
    if (width <= 0 || height <= 0) return;

    const px = this.parseNumber(properties, '--pointer-x', -9999);
    const py = this.parseNumber(properties, '--pointer-y', -9999);
    const active = Math.max(0, Math.min(1, this.parseNumber(properties, '--pointer-active', 0)));
    const time = this.parseNumber(properties, '--particle-time', 0);

    const mutedColor = this.parseColor(properties, '--particle-muted', 'rgba(148, 163, 184, 0.28)');
    const spacing = Math.max(16, this.parseNumber(properties, '--particle-spacing', 22));
    const radius = Math.max(80, this.parseNumber(properties, '--particle-radius', 290));
    const radiusSq = radius * radius;

    const cols = Math.ceil(width / spacing) + 1;
    const rows = Math.ceil(height / spacing) + 1;
    const offsetX = (width - (cols - 1) * spacing) * 0.5;
    const offsetY = (height - (rows - 1) * spacing) * 0.5;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const baseX = offsetX + col * spacing;
        const baseY = offsetY + row * spacing;

        const seed = this.hash(col, row, 3);
        const colorSeed = this.hash(col, row, 4);
        const dx = baseX - px;
        const dy = baseY - py;
        const distSq = dx * dx + dy * dy;

        let influence = 0;
        let drawX = baseX;
        let drawY = baseY;

        if (active > 0.005 && distSq < radiusSq) {
          const dist = Math.sqrt(distSq) || 0.001;
          const norm = 1 - dist / radius;
          influence = Math.pow(norm, 1.35) * active;

          const ux = dx / dist;
          const uy = dy / dist;

          const push = influence * 14 * (0.65 + seed * 0.7);
          const swirl = Math.sin(time * 1.8 + seed * 6.283) * influence * 4;
          drawX = baseX + ux * push - uy * swirl;
          drawY = baseY + uy * push + ux * swirl;
        }

        if (influence < 0.02) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = mutedColor;
          ctx.beginPath();
          ctx.arc(drawX, drawY, 1.25, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const colorIndex = Math.floor(colorSeed * SPECTRUM_PALETTE.length) % SPECTRUM_PALETTE.length;
          ctx.fillStyle = SPECTRUM_PALETTE[colorIndex];
          ctx.globalAlpha = Math.min(0.95, 0.35 + influence * 0.65);

          const dotR = 1.3 + influence * (1.8 + seed * 0.9);
          ctx.beginPath();
          ctx.arc(drawX, drawY, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.globalAlpha = 1;
  }
}

registerPaint('bg-particles', BgParticlesPainter);
