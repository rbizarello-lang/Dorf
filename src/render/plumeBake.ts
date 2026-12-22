import { mulberry32 } from '../core/rng';

/**
 * Coluna de fumaça calculada na abertura (protótipo `?ar=fumaca`) e gravada num atlas de quadros em ciclo exato: 260 bolhas saem da
 * chaminé, serpenteiam conforme o instante em que nasceram, giram nos redemoinhos da borda, alargam e se desfazem. Nenhum arquivo
 * de arte: a folha nasce do código, como o ruído. Canais por texel: luz que chega da esquerda, da direita e de cima (a iluminação
 * em seis vias, reduzida às três que a vista de jogo usa) e densidade.
 */
export const PLUME = { w: 48, h: 96, cols: 8, rows: 4 } as const;
const PUFFS = 260;

export function bakePlume(seed = 7): Uint8Array {
  const { w, h, cols, rows } = PLUME, frames = cols * rows, n = w * h, TAU = Math.PI * 2;
  const R = mulberry32(seed);
  const puffs = Array.from({ length: PUFFS }, (_, i) => ({ t0: (i + R()) / PUFFS, a: R() * TAU, s: 0.6 + R() * 0.75, k: R() < 0.5 ? -1 : 1, j: R() - 0.5 }));
  const out = new Uint8Array(cols * w * rows * h * 4);
  const den = new Float32Array(n), L = new Float32Array(n), Q = new Float32Array(n), T = new Float32Array(n);
  for (let f = 0; f < frames; f++) {
    den.fill(0);
    for (const p of puffs) {
      const age = (((f / frames - p.t0) % 1) + 1) % 1;
      const hgt = 1 - (1 - age) ** 1.25;
      const wave = Math.sin(TAU * 2 * p.t0 + 0.6) + 0.55 * Math.sin(TAU * 5 * p.t0 + 2);
      const th = TAU * 6 * p.t0 + p.a * 0.35 + p.k * age * 5;
      const x = w * (0.5 + 0.1 * hgt ** 1.15 * wave + 0.085 * hgt ** 0.8 * Math.cos(th) + p.j * 0.035);
      const y = 1.5 + h * (hgt * 0.86 + 0.035 * hgt * Math.sin(th));
      const r = (1.5 + 6.2 * hgt ** 0.85) * p.s, m = ((1 - age) ** 1.15 * 1.5) / r ** 1.15;
      const x0 = Math.max(0, Math.floor(x - r * 1.8)), x1 = Math.min(w - 1, Math.ceil(x + r * 1.8)), y0 = Math.max(0, Math.floor(y - r * 1.8)), y1 = Math.min(h - 1, Math.ceil(y + r * 1.8));
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const d2 = ((i - x) ** 2 + (j - y) ** 2) / (r * r);
        if (d2 < 3.2) den[j * w + i] += m * Math.exp(-d2 * 1.6);
      }
    }
    const K = 0.16;
    for (let j = 0; j < h; j++) {
      for (let i = 0, s = 0; i < w; i++) { L[j * w + i] = Math.exp(-K * s); s += den[j * w + i]; }
      for (let i = w - 1, s = 0; i >= 0; i--) { Q[j * w + i] = Math.exp(-K * s); s += den[j * w + i]; }
    }
    // De cima a coluna se faz sombra só no trecho próximo (a soma esquece o que está longe).
    for (let i = 0; i < w; i++) for (let j = h - 1, s = 0; j >= 0; j--) { T[j * w + i] = Math.exp(-K * s); s = s * 0.86 + den[j * w + i]; }
    const ox = (f % cols) * w, oy = Math.floor(f / cols) * h;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i, o = ((oy + j) * cols * w + ox + i) * 4;
      const edge = Math.min(1, Math.min(i, w - 1 - i) / 4) * Math.min(1, (h - 1 - j) / 14);
      out[o] = L[k] * 255;
      out[o + 1] = Q[k] * 255;
      out[o + 2] = T[k] * 255;
      out[o + 3] = (1 - Math.exp(-den[k] * 1.1)) * edge * 255;
    }
  }
  return out;
}
