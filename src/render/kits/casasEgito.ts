import type { HouseKind } from '../../themes/types';
import { type Vao, corpo, dado, moldura, porta, rect, vao, vaso } from './esquadrias';
import { type Face, Obra, type P3, type Skin, steps } from './fachada';

/**
 * As casas do Egito vistas da rua, pela vila dos artesãos de Deir el-Medina: tijolo de barro caiado sobre soco de pedra, janela pequena e
 * alta com a grade de barro (claustra), pontas de tronco de palmeira sob o parapeito, porta pintada com o nome do dono no batente, o banco
 * de barro à porta e, no terraço, a esteira, o celeiro em colmeia e as talhas. Na primeira era, sem pintura: só o barro e a madeira crua.
 */
const SOCK: Skin = { color: '#cdbf9f' }, OCHRE: Skin = { color: '#b9793f' }, PALM: Skin = { color: '#7a5a38' }, POT: Skin = { color: '#a8553a' };
const STONE: Skin = { color: '#d8cba8' }, INK: Skin = { color: '#3a3026' }, FLOOR: Skin = { color: '#ffffff', tint: 1 };
const REED: Skin = { color: '#b89a5c' };

interface Look { wall: Skin; frame: Skin; door: Skin; dark: Skin; glass: Skin; paint: boolean }

/** Janela alta com a claustra: ripas de barro em pé, a verga de madeira e o peitoril. */
function claustra(f: Face, L: Look, [a, b, c, d]: Vao) {
  f.pane(a, b, c, d, -0.44, L.glass);
  for (let i = 1; i < 4; i++) f.bar(a + ((b - a) * i) / 4 - 0.07, a + ((b - a) * i) / 4 + 0.07, c, d, -0.44, -0.12, L.wall);
  f.bar(a, b, (c + d) / 2 - 0.06, (c + d) / 2 + 0.06, -0.44, -0.14, L.wall);
  f.slab(a - 0.35, b + 0.35, d, d + 0.32, -0.2, 0.12, PALM, 0.05);
  f.slab(a - 0.2, b + 0.2, c - 0.24, c, -0.2, 0.2, L.wall, 0.08);
}

/** Portal de madeira pintada: batentes com o nome do dono, verga e a cornija que abre para cima. */
function portal(f: Face, L: Look, v: Vao) {
  const [a, b, c, d] = v, t = 0.62;
  moldura(f, v, t, L.frame, 0.2, true);
  f.slab(a - t - 0.12, b + t + 0.12, d + t, d + t + 0.3, 0, 0.34, L.frame, 0.06);
  f.slab(a - t - 0.3, b + t + 0.3, d + t + 0.3, d + t + 0.72, 0, 0.52, L.frame, 0.1);
  porta(f, v, L.door, 'tabua', { alt: L.dark, step: STONE });
  if (!L.paint) return;
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const u = s < 0 ? a - t / 2 : b + t / 2, y = c + 0.8 + i * 0.72, k = 0.08 + dado(i, s + 3) * 0.09;
    f.slab(u - 0.17, u + 0.17, y, y + k + 0.1, 0.18, 0.25, STONE, 0.02);
    f.slab(u - 0.03 - k, u + 0.03 + k, y + 0.28, y + 0.4, 0.18, 0.25, STONE, 0.02);
  }
  for (const s of steps(a + 0.2, b - 0.2, 5)) f.slab(s - 0.1, s + 0.1, d + 0.18, d + 0.44, 0.18, 0.25, STONE, 0.02);
}

/** O que toda parede leva: o soco de pedra, o filete de ocre e as pontas de palmeira sob o parapeito. */
function wallTrim(f: Face, L: Look, half: number, h: number, skip: readonly Vao[], logs = true) {
  const gap = skip.find((v) => v[2] < 1), top = 1.05;
  for (let u = -half - 0.08, i = 0; u < half; i++) {
    const w = 1.3 + dado(i, half) * 0.9, e = Math.min(half + 0.08, u + w);
    if (!gap || e < gap[0] - 0.5 || u > gap[1] + 0.5) f.slab(u + 0.03, e - 0.03, 0, top - dado(i, 7) * 0.25, 0, 0.14 + dado(i, 3) * 0.06, SOCK, 0.07);
    u = e;
  }
  if (L.paint) f.slab(-half - 0.05, half + 0.05, h - 0.95, h - 0.62, 0, 0.08, OCHRE, 0.03);
  if (logs) for (const u of steps(-half + 0.9, half - 0.9, Math.round(half / 1.15))) f.plate(steps(0, Math.PI * 2, 6).slice(0, 6).map((t) => [u + 0.2 * Math.cos(t), h - 0.3 + 0.2 * Math.sin(t)] as const), -0.1, 0.55, PALM);
}

/** Parapeito em volta do terraço, com a beira gasta: mais alto nos cantos. */
function parapet(o: Obra, L: Look, x0: number, x1: number, z0: number, z1: number, y: number, hh: number, open = false) {
  const t = 0.85, e = 0.3;
  o.part = 'wall';
  const run = (a0: number, a1: number, b0: number, b1: number, alongX: boolean) => {
    const n = Math.max(2, Math.round((a1 - a0) / 2.6));
    for (let i = 0; i < n; i++) {
      const p = a0 + ((a1 - a0) * i) / n, q = a0 + ((a1 - a0) * (i + 1)) / n, top = y + hh * (i === 0 || i === n - 1 ? 1.12 : 0.93 + dado(i, a0) * 0.08);
      if (alongX) o.block(p, q, y - 0.05, top, b0, b1, L.wall, 0.95);
      else o.block(b0, b1, y - 0.05, top, p, q, L.wall, 0.95);
    }
  };
  run(x0 - e, x1 + e, z1 + e - t, z1 + e, true);
  run(x0 - e, x1 + e, z0 - e, z0 - e + t, true);
  run(z0 - e + t, z1 + e - t, x0 - e, x0 - e + t, false);
  run(open ? 1.2 : z0 - e + t, z1 + e - t, x1 + e - t, x1 + e, false);
  o.part = 'roof';
}

/** Esteira de junco sobre forquilhas: o abrigo do terraço. */
function esteira(o: Obra, x0: number, x1: number, zb: number, zf: number, yb: number, yf: number, y0: number) {
  o.slope([x0, yf, zf], [x1, yf, zf], [0, yb - yf, zb - zf], 5, Math.round((x1 - x0) * 1.6), 0.1, (i) => [0.02, 0.09][i % 2], REED);
  for (const x of [x0 + 0.4, x1 - 0.4]) {
    o.tube([x, y0, zf - 0.35], [x, yf + 0.1, zf - 0.35], 0.17, 0.13, 6, PALM);
    o.tube([x, yf - 0.02, zf], [x, yb - 0.02, zb], 0.1, 0.1, 5, PALM);
  }
}
const jar = (o: Obra, x: number, y: number, z: number, k = 1) => vaso(o, x, y, z, [[0.22 * k, 0], [0.55 * k, 0.5 * k], [0.52 * k, 0.95 * k], [0.26 * k, 1.3 * k], [0.34 * k, 1.5 * k], [0.2 * k, 1.42 * k]], POT);
/** O celeiro de barro em colmeia, com a portinhola. */
function silo(o: Obra, x: number, y: number, z: number, k = 1) {
  vaso(o, x, y, z, [[1.7 * k, 0], [1.72 * k, 0.8 * k], [1.5 * k, 1.7 * k], [1.05 * k, 2.4 * k], [0.4 * k, 2.85 * k], [0, 2.95 * k]], { color: '#c9ae80' }, 12);
  o.block(x - 0.35, x + 0.35, y + 0.35, y + 1.15, z + 1.45 * k, z + 1.78 * k, PALM);
}

/** Casa de um ou dois andares com terraço; o `terrace` tem a sala de cima e a escada por fora. */
function adobe(o: Obra, L: Look, w: number, h: number, d: number, style: 'casa' | 'anexo' | 'escada') {
  const cx = style === 'anexo' ? -3.2 : 0, two = h > 13, cols = w > 16 ? [-5.6, 0, 5.6] : w > 13.5 ? [-4.5, 4.5] : [-4, 4];
  const rows: [number, number][] = two ? [[5, 7.1], [11, 13.1]] : [[h - 4.1, h - 2]];
  corpo(o, { w, d, h, wall: L.wall, cx, deep: 0.5 }, (side) => {
    const all = rows.flatMap(([a, b]) => (side === 'lado' ? [-2.6, 2.6] : cols).map((u) => vao(u, a, b, 1.7)));
    return side === 'frente' ? [...all.filter((v) => v[2] > 8 || Math.abs(v[0] + v[1]) > 1), vao(0, 0.3, 5.7, 2.5)] : all;
  }, (f, side, half, holes) => {
    const door = side === 'frente';
    for (const v of holes) if (v[2] > 1) claustra(f, L, v);
    wallTrim(f, L, half, h, door ? holes : []);
    if (two && L.paint) f.slab(-half - 0.04, half + 0.04, 7.95, 8.2, 0, 0.07, OCHRE, 0.03);
    if (!door) return;
    portal(f, L, holes[holes.length - 1]);
    // O banco de barro encostado na parede.
    if (half > 5.5) f.slab(2.6, half - 0.5, 0, 1.15, 0, 1.35, L.wall, 0.16);
  });
  o.block(cx - w / 2 + 0.3, cx + w / 2 - 0.3, h - 0.3, h + 0.25, -d / 2 + 0.3, d / 2 - 0.3, FLOOR);
  o.part = 'wall';
  jar(o, cx - 3.1, 0, d / 2 + 1.05, 1.1);
  if (w > 13) jar(o, cx - 4.4, 0, d / 2 + 0.95, 0.85);
  o.part = 'roof';
  if (style === 'escada') {
    // A sala de cima no fundo, a escada pela lateral e a esteira sobre a frente do terraço.
    const y = h + 0.25;
    parapet(o, L, -w / 2, w / 2, -d / 2, d / 2, h, 1.7, true);
    corpo(o, { w: 7.4, d: 5.8, h: 5.2, wall: L.wall, cx: -2.2, cz: -2.9, y, deep: 0.35 }, (side) => (side === 'frente' ? [vao(-1.5, 0.1, 3.9, 1.8), vao(1.9, 2.2, 3.9, 1.5)] : side === 'lado' ? [] : [vao(0, 2.4, 3.9, 1.5)]), (f, side, half, holes) => {
      for (const v of holes) if (v[2] > 1) claustra(f, L, v);
      if (side === 'frente') moldura(f, holes[0], 0.3, L.frame, 0.12, true, -0.3), porta(f, holes[0], L.door, 'tabua', { alt: L.dark });
      if (L.paint) f.slab(-half, half, 4.55, 4.8, 0, 0.07, OCHRE, 0.03);
    });
    o.block(-6.3, 1.9, y + 5.1, y + 5.75, -6.15, 0.35, FLOOR);
    esteira(o, -5, 5.6, 0.1, d / 2 + 0.7, y + 4.9, y + 3.3, y);
    jar(o, 4.6, y, -3.4, 1.1);
    jar(o, 3.4, y, -4.4, 0.9);
    o.part = 'wall';
    for (let i = 0; i < 9; i++) o.block(w / 2 - 0.05, w / 2 + 2.3, 0, ((i + 1) / 9) * (h + 0.2), d / 2 - 1 - (i + 1) * 1.08, d / 2 - 1 - i * 1.08, L.wall, 0.75);
    o.part = 'roof';
    return h + 6;
  }
  parapet(o, L, cx - w / 2, cx + w / 2, -d / 2, d / 2, h, 1.8);
  esteira(o, cx - w / 2 + 1, cx - w / 2 + 6.6, -d / 2 + 0.6, -d / 2 + 5, h + 3.3, h + 2.7, h);
  silo(o, cx + w / 2 - 2.9, h + 0.25, d / 2 - 3.1, 0.95);
  jar(o, cx + w / 2 - 5.6, h + 0.25, d / 2 - 2, 0.9);
  jar(o, cx + w / 2 - 6.5, h + 0.25, d / 2 - 2.9, 0.75);
  if (style === 'anexo') {
    // A cozinha baixa, coberta de ramos sobre troncos.
    corpo(o, { w: 7.6, d: 8.8, h: 5.8, wall: L.wall, cx: 6.2, sides: [1], deep: 0.45 }, (side) => [side === 'frente' ? vao(0, 0.3, 4.9, 2.6) : vao(0, 2.8, 4.6, 1.9)], (f, side, half, holes) => {
      wallTrim(f, L, half, 5.8, holes, false);
      if (side !== 'frente') claustra(f, L, holes[0]);
      else f.plate(rect(...holes[0]), -0.5, -0.46, INK), moldura(f, holes[0], 0.35, PALM, 0.1, true);
    });
    o.block(2.6, 9.95, 5.6, 6.25, -4.2, 4.2, PALM);
    o.slope([10.7, 5.75, 4.9], [10.7, 5.75, -4.9], [-8, 0.9, 0], 6, 22, 0.28, (i, r) => dado(i, r) * 0.2, REED, 0.35);
    for (const z of steps(-3.9, 3.9, 4)) o.tube([11, 5.6, z], [2.8, 6.5, z], 0.17, 0.17, 5, PALM);
  }
  return h + 2.4;
}

/** O armazém comprido de duas abóbadas de tijolo de barro, com o tímpano à vista nas pontas. */
function granary(o: Obra, L: Look, w: number, h: number, d: number) {
  const r = d / 4 + 0.25, top = 3.1, bow = (z: number, k: number, n = 8): [number, number][] => steps(0, Math.PI, n).map((t) => [z + r * k * Math.cos(t), h + top * k * Math.sin(t)]);
  corpo(o, { w, d, h, wall: L.wall }, (side) => {
    if (side === 'lado') return [vao(-2.75, 4.7, 6.3, 1.5), vao(2.75, 4.7, 6.3, 1.5)];
    const wins = [-9.4, -5.9, 5.9, 9.4].map((u) => vao(u, 4.7, 6.5, 1.6));
    return side === 'frente' ? [...wins, vao(0, 0.3, 5.9, 3.4)] : wins;
  }, (f, side, half, holes) => {
    for (const v of holes) if (v[2] > 1) claustra(f, L, v);
    wallTrim(f, L, half, h, side === 'frente' ? holes : [], side !== 'lado');
    if (side === 'lado') for (const z of [-d / 4, d / 4]) {
      f.plate(bow(z, 0.97), -0.4, 0, L.wall);
      f.band(bow(z, 1.04), bow(z, 0.86), 0, 0.16, { ...L.wall, color: '#cdbfa6' }, false, 'ambas');
      f.slab(z - 0.4, z + 0.4, h + 0.9, h + 1.7, -0.05, 0.05, INK, 0.02);
    }
    if (side !== 'frente') return;
    const v = holes[holes.length - 1];
    moldura(f, v, 0.5, L.frame, 0.18, true);
    f.slab(v[0] - 0.8, v[1] + 0.8, v[3] + 0.5, v[3] + 0.95, 0, 0.36, L.frame, 0.08);
    porta(f, v, L.door, 'tabua', { alt: L.dark, two: true, step: STONE });
  });
  // As abóbadas em anéis de tijolo, cada um um pouco mais alto ou mais baixo que o vizinho.
  const n = 22, X = w / 2 + 0.3, seg = 9;
  for (const z of [-d / 4, d / 4]) for (let i = 0; i < n; i++) {
    const x0 = -X + (2 * X * i) / n, x1 = -X + (2 * X * (i + 1)) / n, k = 1.02 + (i % 2) * 0.022 + dado(i, z) * 0.012;
    const p = (x: number, j: number, q: number): P3 => { const t = (j / seg) * Math.PI; return [x, h + top * q * Math.sin(t), z + r * q * Math.cos(t)]; };
    for (let j = 0; j < seg; j++) {
      const lit = (t: number) => 0.62 + 0.42 * Math.sin((t / seg) * Math.PI) ** 0.6;
      o.quad(p(x0, j, k), p(x1, j, k), p(x1, j + 1, k), p(x0, j + 1, k), FLOOR, lit(j), lit(j + 1));
      for (const [x, e] of [[x0, -1], [x1, 1]]) if (i % 2 || (e < 0 ? !i : i === n - 1)) {
        const q = [p(x, j, 1), p(x, j, k), p(x, j + 1, k), p(x, j + 1, 1)];
        if (e > 0) q.reverse();
        o.quad(q[0], q[1], q[2], q[3], FLOOR, 0.6);
      }
    }
  }
  o.block(-X, X, h - 0.25, h + 0.35, -d / 2 - 0.35, d / 2 + 0.35, FLOOR);
  o.part = 'wall';
  for (const [x, k] of [[-3.4, 1.25], [-4.9, 1.05], [3.6, 1.15]]) jar(o, x, 0, d / 2 + 1.1, k);
  o.part = 'roof';
  return h + top;
}

/** A casa do tipo `k` na forma da rua, ou nada se o Egito não a desenha. */
export function nileHouse(k: HouseKind, win: string) {
  if (k.trimStyle !== 'batente') return null;
  const wall: Skin = { color: k.tone ?? '#ffffff', tint: 1 }, paint = !!k.trim, door = paint ? k.door! : '#7a5a38';
  const L: Look = { wall, frame: { color: k.trim ?? '#8a6844' }, door: { color: door }, dark: { color: paint ? '#5a3a28' : '#5e452c' }, glass: { color: win, glow: k.bright ?? 1 }, paint };
  const o = new Obra();
  let ridge: number;
  if (k.roof === 'berco') ridge = granary(o, L, 24, 8.5, 11);
  else if (k.roof !== 'terraco') return null;
  else if (k.body === 'terrace') ridge = adobe(o, L, 13, 8.5, 12, 'escada');
  else if (k.body === 'cube') ridge = adobe(o, L, 12, 10, 12, 'casa');
  else if (k.body === 'cottage') ridge = adobe(o, L, 14, 11, 12, 'casa');
  else if (k.body === 'sobrado') ridge = adobe(o, L, 17, 15, 12, 'casa');
  else if (k.body === 'annex') ridge = adobe(o, L, 12, 10, 12, 'anexo');
  else return null;
  return o.build(k.scale, ridge);
}
