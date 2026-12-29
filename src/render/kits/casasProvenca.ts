import type { HouseKind } from '../../themes/types';
import { CANAL, IRON, type Vao, caixilho, capas, chamine, corpo, dado, duasAguas, moldura, peitoril, persianas, porta, quatroAguas, rect, tom, vao, vaso } from './esquadrias';
import { type Face, Obra, type P2, type P3, type Skin, vault } from './fachada';

/**
 * As casas da Provença vistas da rua: a casa alta de aldeia, com o portão em arco do estábulo e a polia do sótão; o mas comprido, com a
 * parreira armada na frente; a bastide de cunhais de pedra e quatro águas; a térrea e o cabanon. A cor está nas persianas e na porta, a
 * moldura é de pedra e o beiral, de telhas encaixadas na parede (`génoise`).
 */
const FRAME: Skin = { color: '#ece3cf' }, STONE: Skin = { color: '#d8ceb8' }, SASH: Skin = { color: '#f2ecdf' }, CLAY: Skin = { color: '#c98a62' }, LIME: Skin = { color: '#e4dac4' }, WOOD: Skin = { color: '#5a4636' };

interface Look { wall: Skin; blind: Skin; slat: Skin; door: Skin; dark: Skin; glass: Skin; rough: boolean }

function janela(f: Face, L: Look, v: Vao, leaves: readonly number[] | null, kind: 'ripas' | 'tabua' = 'ripas') {
  moldura(f, v, 0.34, FRAME, 0.1);
  caixilho(f, v, L.glass, SASH, 2, 3, { leaf: true });
  peitoril(f, [v[0], v[1], v[2] - 0.3, v[3]], STONE, 0.45, 0.3, 0.24);
  if (leaves) persianas(f, v, L.blind, L.rough ? 'tabua' : kind, { alt: L.slat, gap: 0.36, leaves, k: 0.52 });
}
/** Génoise: `rows` fiadas de telhas deitadas na parede, cada uma mais saliente, com o vão de cada telha à vista. */
function genoise(f: Face, half: number, h: number, rows: number) {
  for (let j = 0; j < rows; j++) {
    const y = h - 0.2 - (rows - j) * 0.52, n0 = 0.28 + j * 0.34, n = Math.round((half * 2) / (rows > 2 ? 1.36 : 0.92)), w = (half * 2 + n0 * 2) / n;
    f.slab(-half - n0, half + n0, y + 0.38, y + 0.52, 0, n0 + 0.04, LIME, 0.03);
    for (let i = 0; i < n; i++) {
      const u = -half - n0 + w * (i + 0.5), k = w * 0.47;
      f.band([[u + k, y], [u + k * 0.72, y + 0.28], [u, y + 0.39], [u - k * 0.72, y + 0.28], [u - k, y]], [[u + k * 0.68, y], [u + k * 0.46, y + 0.17], [u, y + 0.25], [u - k * 0.46, y + 0.17], [u - k * 0.68, y]], 0, n0, CLAY, false, 'dentro');
    }
  }
}
/** Porta com a moldura de pedra; `arch` = de verga em arco com a bandeira. */
function entrada(f: Face, L: Look, v: Vao, arch: boolean) {
  const [a, b, c, d] = v;
  if (arch) {
    const r = 0.75, out = vault(a - 0.55, b + 0.55, c, d + 0.6, r + 0.25, 8), inn = vault(a, b, c, d - 0.03, r, 8);
    f.band([...out.slice(1), out[0]], [...inn.slice(1), inn[0]], -0.46, 0.16, FRAME, false, 'ambas');
    f.slab((a + b) / 2 - 0.3, (a + b) / 2 + 0.3, d - 0.05, d + 0.85, 0, 0.26, STONE, 0.08);
  } else {
    moldura(f, v, 0.5, FRAME, 0.16, true);
    f.slab(a - 0.7, b + 0.7, d + 0.5, d + 0.82, 0, 0.34, STONE, 0.08);
  }
  porta(f, v, L.door, L.rough ? 'tabua' : 'almofada', { alt: L.dark, two: b - a > 2.8, rows: 3 });
  if (c < 0.5) f.slab(a - 0.6, b + 0.6, 0, c, 0, 1, STONE, 0.07);
}
/** Pedra à mostra onde o reboco gastou, e o soco. */
function pe(f: Face, half: number, seed: number, all: readonly Vao[], skip?: Vao) {
  for (const [a, b] of skip ? [[-half - 0.05, skip[0] - 0.55], [skip[1] + 0.55, half + 0.05]] : [[-half - 0.05, half + 0.05]]) f.slab(a, b, 0, 0.55, 0, 0.1, STONE, 0.06);
  // Uma pedra por fiada e por ponta, para nenhuma cair em cima da outra.
  for (let i = 0; i < 20; i++) {
    const side = i % 2 ? -1 : 1, k = 0.3 + dado(i, 3) * 0.28, u = side * (half - 0.7 - dado(i, seed + 2) ** 2 * 2.2), v = 0.85 + (i >> 1) * 0.47;
    if (dado(i, seed + 4) < 0.85 - i * 0.03 && all.every(([p, q, c, d]) => u + k < p - 1.6 || u - k > q + 1.6 || v + 0.3 < c - 0.7 || v - 0.3 > d + 0.5)) f.slab(u - k, u + k, v - 0.2, v + 0.2, -0.1, 0.05, { color: ['#cdbd9c', '#bfae8c', '#d9ccb0'][i % 3] }, 0.05);
  }
}
/** Folhas de parreira: um punhado de losangos virados para cima. */
function folhagem(o: Obra, x: number, y: number, z: number, n: number, rx: number, ry: number, rz: number, seed: number) {
  for (let i = 0; i < n; i++) {
    const a = x + (dado(i, seed) - 0.5) * 2 * rx, b = y + (dado(i, seed + 1) - 0.5) * 2 * ry, c = z + (dado(i, seed + 2) - 0.5) * 2 * rz, r = 0.3 + dado(i, seed + 3) * 0.26, t = dado(i, seed + 4) * 6.28, tip = (dado(i, seed + 5) - 0.5) * 0.5;
    const s: Skin = { color: ['#6f8a3e', '#5f7a34', '#829a4a', '#4f6a2e'][i % 4] }, p = (k: number, m: number): P3 => [a + Math.cos(t + k) * r * m, b + tip * Math.sin(t + k) * m, c - Math.sin(t + k) * r * m];
    o.quad(p(0, 1.2), p(1.57, 0.85), p(3.14, 1), p(4.71, 0.85), s, 0.9, 1.1);
    o.quad(p(4.71, 0.85), p(3.14, 1), p(1.57, 0.85), p(0, 1.2), s, 0.6);
  }
}
/** A parreira armada: esteios de ferro, varas, o tronco torto, a copa e os cachos. */
function parreira(o: Obra, z: number, span: number, y: number, out: number) {
  o.part = 'wall';
  for (const s of [-1, 1]) {
    o.tube([s * span, 0, z + out], [s * span, y, z + out], 0.11, 0.1, 6, IRON);
    o.tube([s * span, y, z], [s * span, y, z + out + 0.3], 0.08, 0.08, 5, IRON);
  }
  for (const t of [0.35, 0.68, 1]) o.tube([-span - 0.3, y, z + out * t], [span + 0.3, y, z + out * t], 0.07, 0.07, 5, IRON);
  const w: P3[] = [[-span + 0.35, 0.08, z + out - 0.1], [-span + 0.15, 1.6, z + out - 0.25], [-span + 0.42, 3.2, z + out - 0.15], [-span + 0.2, y, z + out - 0.4], [0.3, y + 0.2, z + out * 0.55]];
  for (let i = 0; i + 1 < w.length; i++) o.tube(w[i], w[i + 1], 0.24 - i * 0.035, 0.21 - i * 0.035, 6, WOOD);
  folhagem(o, 0, y + 0.3, z + out / 2 + 0.15, 170, span + 0.4, 0.38, out / 2 + 0.25, 3);
  folhagem(o, -span + 0.3, y - 0.9, z + out - 0.2, 16, 0.4, 0.8, 0.3, 11);
  for (let i = 0; i < 7; i++) vaso(o, -span + 0.9 + i * ((2 * span - 1.6) / 6), y - 0.75 - dado(i, 6) * 0.15, z + 0.7 + dado(i, 8) * (out - 1), [[0, 0], [0.13, 0.22], [0.2, 0.48], [0, 0.72]], { color: '#5a3a5e' }, 5);
  o.part = 'roof';
}
const vasinho = (o: Obra, x: number, z: number, k: number) => {
  o.part = 'wall';
  vaso(o, x, 0, z, [[0.38 * k, 0], [0.55 * k, 0.8 * k], [0.62 * k, 0.8 * k], [0.62 * k, 0.98 * k], [0.45 * k, 0.94 * k]], { color: '#b8683f' }, 8);
  for (let i = 0; i < 14; i++) {
    const a = dado(i, x) * 6.28, r = 0.4 * k * dado(i, 2), h = (1.7 + dado(i, 4) * 0.7) * k, c: P3 = [x + Math.cos(a) * r, 0.9 * k, z + Math.sin(a) * r], t: P3 = [x + Math.cos(a) * r * 2, h, z + Math.sin(a) * r * 2];
    o.tube(c, t, 0.05, 0.03, 3, { color: '#7d8c6c' });
    o.tube(t, [t[0], t[1] + 0.42 * k, t[2]], 0.1, 0.04, 4, { color: '#8a76b4' });
  }
  o.part = 'roof';
};

const BODIES: Record<string, { size: P3; rows: P2[]; cols: number[]; ww: number; door: Vao }> = {
  tall: { size: [10, 20, 13], rows: [[9, 12.2], [14.7, 17.8]], cols: [-2.45, 2.45], ww: 1.6, door: vao(0, 0.3, 6.6, 3.4) },
  long: { size: [24, 8.5, 11], rows: [[2.9, 5.9]], cols: [-8.3, 8.3], ww: 2, door: vao(0, 0.3, 5.9, 2.6) },
  cottage: { size: [14, 11, 12], rows: [[3.4, 6.4]], cols: [-4.7, 4.7], ww: 1.9, door: vao(0, 0.3, 6, 2.5) },
  sobrado: { size: [17, 15, 12], rows: [[2.7, 6.1], [9.2, 12.5]], cols: [-5.1, 0, 5.1], ww: 1.9, door: vao(0, 0.9, 6.5, 2.6) },
};

/** A casa do tipo `k` na forma da rua, ou nada se a Provença não a desenha. */
export function provencalHouse(k: HouseKind, win: string) {
  const B = k.trimStyle === 'persiana' && Object.hasOwn(BODIES, k.body) ? BODIES[k.body] : null, hip = k.roof === 'canal4';
  if (!B || (k.roof !== 'canal' && !hip)) return null;
  const [w, h, d] = B.size, o = new Obra(), blind = k.trim ?? '#8a7660', rough = !!k.minor || !!k.tone, body = k.body, rich = body === 'sobrado';
  const door = k.door ?? '#5a4636';
  const L: Look = { wall: { color: k.tone ?? '#ffffff', tint: 1 }, blind: { color: blind }, slat: { color: tom(blind, 0.84) }, door: { color: door }, dark: { color: tom(door, 0.8) }, glass: { color: win, glow: k.bright ?? 1 }, rough };
  const rise = hip ? 0 : 3.2, tall = body === 'tall';
  corpo(o, { w, d, h, wall: L.wall, rise: rise && rise - 0.1, eave: 1.3 }, (side) => {
    const us = side === 'lado' ? (tall ? [] : [0]) : B.cols, all = us.flatMap((u) => B.rows.map(([a, b]) => vao(u, a, b, B.ww)));
    if (side === 'lado' && tall) all.push(vao(-2.6, 9.4, 11.6, 1.4), vao(2.6, 15, 17.2, 1.4));
    if (side === 'fundo' && tall) all.push(vao(0, 3.4, 5.4, 1.5));
    return side === 'frente' ? [...all.filter((v) => v[2] > 7 || v[0] + v[1] !== 0), B.door] : all;
  }, (f, side, half, all) => {
    const front = side === 'frente';
    for (const v of all) {
      if (v === B.door) continue;
      const u = (v[0] + v[1]) / 2;
      janela(f, L, v, side === 'lado' || (tall && v[2] < 6) ? (tall ? null : [-1, 1]) : tall ? [Math.sign(u)] : [-1, 1]);
    }
    pe(f, half, side === 'lado' ? 7 : front ? 1 : 4, all, front ? B.door : undefined);
    if (side !== 'lado' || hip) genoise(f, half, h, rich ? 3 : 2);
    if (rich) {
      // Cunhais de pedra em blocos alternados e o cordão entre os andares.
      for (const s of [-1, 1]) for (let i = 0; i * 1.5 + 1.5 < h - 1.2; i++) {
        const a = s * (half + 0.12), b = s * (half - (i % 2 ? 0.75 : 1.25));
        f.slab(Math.min(a, b), Math.max(a, b), 0.55 + i * 1.5 + 0.03, 0.55 + (i + 1) * 1.5 - 0.03, 0, 0.14, FRAME, 0.07);
      }
      f.slab(-half + 1.3, half - 1.3, 7.75, 8.05, 0, 0.14, FRAME, 0.05);
    }
    if (!front) return;
    entrada(f, L, B.door, tall || rich);
    if (rich) for (let i = 0; i < 3; i++) f.slab(B.door[0] - 0.8 - i * 0.35, B.door[1] + 0.8 + i * 0.35, 0, 0.9 - i * 0.3, 0, 1 + i * 0.55, STONE, 0.06);
    if (tall) {
      // A trave da polia do sótão.
      f.slab(-0.16, 0.16, h - 1.75, h - 1.35, -0.2, 2.4, WOOD, 0.05);
      f.slab(-0.1, 0.1, h - 2.35, h - 1.75, 1.95, 2.25, IRON, 0.08);
      f.bar(-0.03, 0.03, 13.4, h - 2.2, 2.06, 2.12, { color: '#cfc2a0' });
      f.plate(rect(-0.09, 0.09, 13, 13.45), 2.02, 2.16, IRON);
    }
  });
  if (body === 'long') parreira(o, d / 2, 3.5, 6.5, 3.6);
  if (!tall && !k.minor && !k.tone) vasinho(o, B.door[1] + 1.15, d / 2 + 0.95, 1), body === 'cottage' && vasinho(o, B.door[0] - 1.1, d / 2 + 0.9, 0.8);
  const top = h + rise;
  if (hip) {
    const X = w / 2 + 1.35, Z = d / 2 + 1.35, r = X - Z, y = h - 0.1, t = h + 3.5;
    quatroAguas(o, CANAL, [X, Z, y], [r, 0.05, t]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) capas(o, [sx * X, y + 0.25, sz * Z], [sx * r, t + 0.2, 0], 0.42, CANAL.skin);
    capas(o, [-r - 0.1, t + 0.25, 0], [r + 0.1, t + 0.25, 0], 0.46, CANAL.skin);
  } else {
    const X = w / 2 + 0.7, Z = d / 2 + 1.3;
    duasAguas(o, CANAL, X, Z, h - (rise * 1.3) / (d / 2) + 0.35, top + 0.3);
    capas(o, [-X, top + 0.5, 0], [X, top + 0.5, 0], 0.46, CANAL.skin);
  }
  if (k.chimney) {
    const x = w * 0.26, y = top + (hip ? 5 : 1.5);
    chamine(o, x, -d * 0.12, h + 1, y, 0.9, 0.75, { color: '#cbb48c' }, CLAY);
    for (const e of [-1, 1]) o.quad([x - 1.1, y + (e < 0 ? 0.35 : 1.15), -d * 0.12 + 1], [x + 1.1, y + (e < 0 ? 0.35 : 1.15), -d * 0.12 + 1], [x + 1.1, y + (e < 0 ? 1.15 : 0.35), -d * 0.12 - 1], [x - 1.1, y + (e < 0 ? 1.15 : 0.35), -d * 0.12 - 1], CLAY, 0.9);
  }
  return o.build(k.scale, top + (hip ? 3.9 : 0.9));
}
