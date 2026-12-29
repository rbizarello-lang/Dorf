import type { HouseKind } from '../../themes/types';
import { TABUINHA, type Lado, type Telha, type Vao, alicerce, boards, caixilho, corpo, dado, duasAguas, empena, folha, gableBoards, moldura, pedra, persianas, porta, quatroAguas, tom, troncos, vao, vaso } from './esquadrias';
import { type Face, Obra, type P2, type P3, type Skin, arc, steps } from './fachada';

/**
 * As casas da Nova Inglaterra vistas da rua: a Cape de um andar e meio, a saltbox, o sobrado Federal da porta em leque, o Revival Grego de
 * frontão para a rua e pilastras, o celeiro vermelho com a porta de correr e o lanternim; e, na primeira era, a cabana de troncos. As tábuas
 * sobrepostas da parede são pintadas pelo material da rua (`streetDetail.ts`).
 */
const GRANITE: Skin = { color: '#a5a29b' }, BRICK = ['#8a3e2c', '#964834', '#7c3626'], CAP: Skin = { color: '#4a2e26' };
const CEDAR: Telha = { ...TABUINHA, row: 1.05, lip: 0.17 }, SLATE: Telha = { ...TABUINHA, row: 1.1, pitch: 0.9, lip: 0.1, wave: (i, r) => dado(i, r) * 0.05 };

interface Look { wall: Skin; trim: Skin; blind: Skin; slat: Skin; door: Skin; dark: Skin; glass: Skin }

/** Janela de guilhotina com a moldura branca, a cimalha e as venezianas almofadadas da cor da porta. */
function janela(f: Face, L: Look, v: Vao, o: { ny?: number; blinds?: boolean; cap?: boolean; nx?: number } = {}) {
  const [a, b, c, d] = v, m = (c + d) / 2, ny = o.ny ?? 4;
  moldura(f, v, 0.3, L.trim, 0.16);
  caixilho(f, v, L.glass, L.trim, o.nx ?? 3, ny, { t: 0.13, thin: 0.03 });
  f.bar(a + 0.1, b - 0.1, m - 0.09, m + 0.09, -0.42, -0.2, L.trim);
  f.slab(a - 0.42, b + 0.42, c - 0.48, c - 0.24, 0, 0.32, L.trim, 0.05);
  if (o.cap !== false) f.slab(a - 0.4, b + 0.4, d + 0.3, d + 0.62, 0, 0.24, L.trim, 0.04), f.slab(a - 0.55, b + 0.55, d + 0.62, d + 0.8, 0, 0.42, L.trim, 0.05);
  if (o.blinds !== false) persianas(f, v, L.blind, 'ripas', { alt: L.slat, gap: 0.33, k: 0.46 });
}
/** A porta com a bandeira de vidros, as pilastras e o entablamento; `leque` = a do Federal, com o leque e as duas luzes laterais. */
function entrada(f: Face, L: Look, v: Vao, leque: boolean) {
  const [a, b, c, d] = v, top = d - (leque ? 1.35 : 1.05), x = leque ? 1.15 : 0;
  porta(f, [a, b, c, top], L.door, 'almofada', { alt: L.dark, rows: 3, knob: { color: '#c9a24a' } });
  f.slab(a, b, top, top + 0.16, -0.46, -0.1, L.trim, 0.03);
  if (leque) {
    const m = (a + b) / 2, y = top + 0.16, bow = arc(a, b, y, d - y, 10);
    f.pane(a, b, y, d, -0.42, L.glass);
    f.band(bow.map(([u]): P2 => [u, d]), bow, -0.44, -0.08, L.trim, false);
    for (let i = 1; i < 6; i++) {
      const t = (i * Math.PI) / 6, p = Math.cos(t), q = Math.sin(t), g: P2 = [m + p * (b - m), y + q * (d - y)];
      f.plate([[m + q * 0.03, y - p * 0.03], [g[0] + q * 0.03, g[1] - p * 0.03], [g[0] - q * 0.03, g[1] + p * 0.03], [m - q * 0.03, y + p * 0.03]], -0.42, -0.3, L.trim);
    }
    f.plate(arc(m - 0.36, m + 0.36, y, 0.3, 6), -0.42, -0.26, L.trim);
  } else caixilho(f, [a, b, top + 0.12, d], L.glass, L.trim, 5, 1, { t: 0.1, thin: 0.035 });
  for (const s of [-1, 1]) {
    const e = s < 0 ? a - x : b + x, p = s < 0 ? [e - 0.72, e] : [e, e + 0.72];
    if (leque) f.slab(s < 0 ? a - 0.24 : b, s < 0 ? a : b + 0.24, c, d, -0.3, 0.16, L.trim, 0.04);
    f.slab(p[0], p[1], c, d + 0.12, -0.3, 0.3, L.trim, 0.06);
    f.slab(p[0] + 0.18, p[1] - 0.18, c + 0.7, d - 0.35, 0.28, 0.36, L.trim, 0.04);
    f.slab(p[0] - 0.1, p[1] + 0.1, c, c + 0.42, 0, 0.42, L.trim, 0.05);
    f.slab(p[0] - 0.1, p[1] + 0.1, d - 0.14, d + 0.14, 0, 0.44, L.trim, 0.05);
  }
  const l = a - x - 0.72, r = b + x + 0.72;
  f.slab(l, r, d + 0.14, d + 0.72, 0, 0.36, L.trim, 0.04);
  f.slab(l - 0.16, r + 0.16, d + 0.72, d + 0.92, 0, 0.62, L.trim, 0.05);
  f.slab(l - 0.3, r + 0.3, d + 0.92, d + 1.14, 0, 0.85, L.trim, 0.07);
  f.slab(l, r, 0, c, 0, 1.3, GRANITE, 0.07);
  f.slab(l - 0.3, r + 0.3, 0, c * 0.5, 0, 2, GRANITE, 0.07);
}
/** O que toda casa de tábua leva: o alicerce de granito, a régua do pé, os cunhais (ou pilastras) e o friso do beiral. */
function vestir(f: Face, L: Look, half: number, h: number, corner: number, frieze: number, skip?: Vao, order = false) {
  alicerce(f, half - 0.2, GRANITE, skip && [skip[0] - 1.6, skip[1] + 1.6, 0, 1]);
  for (const [a, b] of skip ? [[-half - 0.1, skip[0] - 0.72], [skip[1] + 0.72, half + 0.1]] : [[-half - 0.1, half + 0.1]]) f.slab(a, b, 0.5, 0.95, 0, 0.2, L.trim, 0.04);
  for (const s of [-1, 1]) {
    const a = s * (half + 0.2), b = s * (half - corner), p: P2 = [Math.min(a, b), Math.max(a, b)];
    f.slab(p[0], p[1], 0.5, h, 0, 0.24, L.trim, 0.05);
    if (order) for (const [y, t, n] of [[0.5, 0.75, 0.38], [h - frieze - 0.5, 0.22, 0.34], [h - frieze - 0.24, 0.26, 0.42]]) f.slab(p[0] - 0.1, p[1] + 0.1, y, y + t, 0, n, L.trim, 0.05);
  }
  f.slab(-half - 0.2, half + 0.2, h - frieze, h - 0.25, 0, 0.28, L.trim, 0.05);
}
/** Cimalha com dentículos sob o beiral. */
function cimalha(f: Face, L: Look, half: number, h: number, dent: boolean) {
  f.slab(-half - 0.45, half + 0.45, h - 0.32, h - 0.04, 0, 0.62, L.trim, 0.08);
  if (dent) for (const u of steps(-half + 0.1, half - 0.1, Math.round(half * 1.7))) f.slab(u - 0.16, u + 0.16, h - 0.66, h - 0.32, 0, 0.46, L.trim, 0.02);
}
/** Chaminé de tijolo, fiada por fiada, com a boca alargada e os potes. */
function tijolo(o: Obra, x: number, z: number, y0: number, y1: number, w: number, d: number) {
  for (let y = y0, i = 0; y < y1 - 0.01; i++) {
    const e = Math.min(y1, y + 0.3), out = y1 - e < 0.95 ? (y1 - e < 0.35 ? 0.08 : 0.2) : 0;
    o.block(x - w - out, x + w + out, y, e, z - d - out, z + d + out, { color: BRICK[Math.floor(dado(i, x) * 3)] }, 0.8);
    y = e;
  }
  o.block(x - w - 0.12, x + w + 0.12, y1, y1 + 0.18, z - d - 0.12, z + d + 0.12, CAP, 0.9);
  for (const e of w > 1.2 ? [-0.55, 0.55] : [0]) vaso(o, x + e, y1 + 0.15, z, [[0.34, 0], [0.28, 0.5], [0.34, 0.62], [0.2, 0.62], [0.2, 0.2]], { color: '#a8583c' }, 8);
}
const vasos = (o: Obra, x: number, z: number, seed: number) => {
  // Abóboras de outubro ao lado da porta.
  o.part = 'wall';
  for (let i = 0; i < 3; i++) {
    const r = [0.62, 0.45, 0.36][i], u = x + [0, 0.95, 0.35][i], w = z + [0, 0.15, 0.8][i], n = 10;
    const p = (k: number, t: number): P3 => { const g = r * (1 - 0.09 * (k % 2)) * Math.sin(t), a = (-k / n) * Math.PI * 2; return [u + g * Math.cos(a), r * 0.78 * (1 - Math.cos(t)), w + g * Math.sin(a)]; };
    const s: Skin = { color: ['#d9721f', '#e08030', '#c86418'][(i + seed) % 3] }, T = [0.35, 0.95, 1.6, 2.3, 2.95];
    for (let j = 0; j + 1 < T.length; j++) for (let k = 0; k < n; k++) o.quad(p(k, T[j]), p(k + 1, T[j]), p(k + 1, T[j + 1]), p(k, T[j + 1]), s, 0.6 + j * 0.13, 0.73 + j * 0.13);
    o.tube([u, r * 1.4, w], [u + 0.08, r * 1.4 + 0.32, w], 0.08, 0.06, 5, { color: '#5e6a34' });
  }
  o.part = 'roof';
};
/** Cumeeira de duas tábuas. */
const cumeeira = (o: Obra, X: number, y: number, z: number, tan: number) => {
  for (const s of [1, -1]) {
    const q = [[-X, y - 0.55 * tan, z + s * 0.55], [X, y - 0.55 * tan, z + s * 0.55], [X, y, z], [-X, y, z]] as const;
    if (s > 0) o.quad(...q, { color: '#5e5852' }, 0.9, 1.05);
    else o.quad(q[1], q[0], q[3], q[2], { color: '#5e5852' }, 0.9, 1.05);
  }
};

/** Cape e saltbox: empena para os lados, a chaminé grossa no meio. */
function colonial(o: Obra, L: Look, w: number, h: number, d: number, salt: boolean) {
  const two = h > 13, ridge = salt ? d * 0.2 : 0, rise = salt ? 4 : d / 2, tan = rise / (d / 2 - ridge), back = rise / (d / 2 + ridge), top = h + rise;
  const cols = two ? [-5.4, 0, 5.4] : [-4.15, 4.15], rows: P2[] = two ? [[2.6, 6], [9.2, 12.4]] : [[3.4, 7]], door = vao(0, 0.7, two ? 6.5 : 7.1, 2.4), loft = vao(0, h + (salt ? -1.1 : 0.6), h + (salt ? 1.1 : 3), 1.7);
  const holes = (side: Lado): Vao[] => {
    if (side === 'lado') return [...(two ? [-2.8, 2.8] : [-2.6, 2.6]).flatMap((u) => rows.map(([a, b]) => vao(u, a, b, 1.7))), ...(two ? [] : [loft])];
    const all = cols.flatMap((u) => rows.map(([a, b]) => vao(u, a, b, two ? 2 : 1.8)));
    return side === 'frente' ? [...all.filter((v) => v[2] > 8 || v[0] + v[1] !== 0), door] : all;
  };
  corpo(o, { w, d, h, wall: L.wall, rise, ridge, eave: 0.9 }, holes, (f, side, half, all) => {
    const front = side === 'frente';
    vestir(f, L, half, h, 0.7, side === 'lado' ? 0.25 : 1, front ? door : undefined);
    for (const v of all) if (v !== door) janela(f, L, v, { blinds: side !== 'lado', ny: v === loft ? 2 : 4, nx: side === 'lado' ? 2 : 3, cap: v[3] < h - 1.8 });
    // A cornija fica por baixo da água íngreme.
    if (side !== 'lado') cimalha(f, L, half, h - 0.62 * (front ? tan : back) - 0.05, false);
    if (front) entrada(f, L, door, false);
    if (side === 'lado' && !salt) empena(f, half, h - 0.75 * tan, top - 0.1, 0.75, 0.6, 0.7, L.trim);
  });
  if (salt) for (const s of [-1, 1]) {
    // As tábuas da empena torta da saltbox, uma por água.
    const x = s * (w / 2 + 0.55), line = [[d / 2 + 0.75, h - 0.75 * tan], [ridge, top], [-d / 2 - 0.75, h - 0.75 * back]] as const;
    o.part = 'wall';
    for (let i = 0; i < 2; i++) {
      const [z0, y0] = line[i], [z1, y1] = line[i + 1], q: P3[] = [[x, y0 - 0.6, z0], [x, y1 - 0.6, z1], [x, y1, z1], [x, y0, z0]];
      if (s > 0) o.quad(q[0], q[1], q[2], q[3], L.trim);
      else o.quad(q[3], q[2], q[1], q[0], L.trim);
    }
    o.part = 'roof';
  }
  vasos(o, 3, d / 2 + 1.2, two ? 1 : 0);
  const X = w / 2 + 0.6, Z = d / 2 + 0.95;
  // A água de trás da saltbox desce mais deitada: cada lado tem o beiral na altura dele.
  if (salt) for (const s of [1, -1]) {
    const run = s > 0 ? Z - ridge : Z + ridge, y = top - run * (s > 0 ? tan : back) + 0.15;
    o.slope([-s * X, y, s * Z], [s * X, y, s * Z], [0, top + 0.15 - y, -s * run], Math.round(Math.hypot(run, top - y) / CEDAR.row), Math.round((2 * X) / CEDAR.pitch), CEDAR.lip, CEDAR.wave, CEDAR.skin);
  } else duasAguas(o, CEDAR, X, Z, top - Z * tan + 0.15, top + 0.15);
  cumeeira(o, X, top + 0.6, ridge, (tan + back) / 2);
  tijolo(o, 0, ridge - 0.4, top - 1.6, top + 1.9, 1.6, 1.15);
  return top + 0.6;
}

/** Sobrado Federal: quatro águas baixas, dentículos e a porta em leque. */
function federal(o: Obra, L: Look, w: number, h: number, d: number) {
  const door = vao(0, 0.8, 7, 2.4), side1: Vao[] = [-1, 1].map((s) => vao(s * 1.78, 2.9, 5.6, 0.62));
  corpo(o, { w, d, h, wall: L.wall, eave: 1 }, (side) => {
    if (side === 'lado') return [-2.9, 2.9].flatMap((u) => [vao(u, 2.7, 6.1, 1.8), vao(u, 9, 12.2, 1.8)]);
    const all = [-5.5, 0, 5.5].flatMap((u) => [vao(u, 2.7, 6.1, 1.9), vao(u, 9.3, 12.4, 1.9)]);
    return side === 'frente' ? [...all.filter((v) => v[2] > 8 || v[0] + v[1] !== 0), ...side1, door] : all;
  }, (f, side, half, all) => {
    const front = side === 'frente';
    vestir(f, L, half, h, 0.85, 1.35, front ? [door[0] - 1, door[1] + 1, 0, 1] : undefined, true);
    f.slab(-half + 0.85, half - 0.85, 8.05, 8.4, 0, 0.18, L.trim, 0.04);
    cimalha(f, L, half, h, true);
    for (const v of all) if (v !== door && !side1.includes(v)) janela(f, L, v, { blinds: side !== 'lado', cap: v[2] < 8, nx: side === 'lado' ? 2 : 3 });
    if (!front) return;
    for (const v of side1) caixilho(f, v, L.glass, L.trim, 1, 4, { t: 0.1 }), f.slab(v[0] - 0.02, v[1] + 0.02, 0.8, v[2], 0, 0.14, L.trim, 0.05);
    entrada(f, L, door, true);
  });
  const X = w / 2 + 1, Z = d / 2 + 1, top = h + 3.6, r = (w - d) / 2;
  quatroAguas(o, SLATE, [X, Z, h - 0.1], [r, 0.05, top + 0.1]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) o.tube([sx * X, h + 0.12, sz * Z], [sx * r, top + 0.3, 0], 0.17, 0.17, 5, { color: '#5e646c' });
  o.tube([-r, top + 0.3, 0], [r, top + 0.3, 0], 0.2, 0.2, 5, { color: '#5e646c' });
  for (const s of [-1, 1]) tijolo(o, s * 5, 0, h + 1, top + 1.7, 1.05, 0.85);
  return top + 0.6;
}

/** Revival Grego: a empena vira frontão sobre as pilastras. */
function grega(o: Obra, L: Look, w: number, h: number, d: number) {
  const tan = 0.5317, rise = (w / 2) * tan, top = h + rise, door = vao(0, 0.7, 6.8, 2.4), rows: P2[] = [[2.6, 6.1], [9, 12.1]];
  corpo(o, { w, d, h, wall: L.wall, rise, gable: 'frente', eave: 0.9 }, (side) => {
    if (side === 'lado') return [-2.8, 2.8].flatMap((u) => rows.map(([a, b]) => vao(u, a, b, 1.8)));
    const all = [-5.3, 0, 5.3].flatMap((u) => rows.map(([a, b]) => vao(u, a, b, 1.8)));
    return side === 'frente' ? [...all.filter((v) => v[2] > 8 || v[0] + v[1] !== 0), door] : all;
  }, (f, side, half, all) => {
    const front = side === 'frente', fr = 1.7;
    vestir(f, L, half, h, 1.1, fr, front ? door : undefined, true);
    if (front) for (const s of [-1, 1]) {
      const u = s * 2.78;
      f.slab(u - 0.36, u + 0.36, 0.95, h - fr, 0, 0.26, L.trim, 0.05);
      f.slab(u - 0.46, u + 0.46, h - fr - 0.24, h - fr + 0.02, 0, 0.42, L.trim, 0.05);
    }
    // Entablamento: arquitrave em duas faixas, friso liso e a cornija.
    f.slab(-half - 0.24, half + 0.24, h - 1.15, h - 1, 0, 0.36, L.trim, 0.04);
    cimalha(f, L, half, h, false);
    for (const v of all) if (v !== door) janela(f, L, v, { nx: 2, blinds: side !== 'lado', cap: false });
    if (side === 'lado') return;
    f.slab(-half - 0.6, half + 0.6, h - 0.04, h + 0.2, 0, 0.85, L.trim, 0.08);
    empena(f, half, h - 0.35, top + 0.1, 0.85, 0.85, 0.8, L.trim);
    // O leque de ripas no tímpano.
    const y = h + 0.95, bow = arc(-1.7, 1.7, y, 1.45, 10);
    f.plate(bow, 0, 0.08, L.blind);
    f.band(arc(-2, 2, y - 0.02, 1.75, 10), bow, 0, 0.18, L.trim, false, 'ambas');
    f.slab(-2.1, 2.1, y - 0.24, y, 0, 0.24, L.trim, 0.04);
    for (let i = 1; i < 8; i++) { const t = (i * Math.PI) / 8, p = Math.cos(t), q = Math.sin(t); f.plate([[q * 0.04 + p * 0.3, y + q * 0.3], [p * 1.62 + q * 0.07, y + q * 1.36], [p * 1.62 - q * 0.07, y + q * 1.36], [p * 0.3 - q * 0.04, y + q * 0.3]], 0.06, 0.13, L.slat); }
    if (front) entrada(f, L, door, false);
  });
  vasos(o, 3.1, d / 2 + 1.2, 2);
  const X = w / 2 + 0.95, Z = d / 2 + 0.95;
  duasAguas(o, CEDAR, X, Z, h - 0.95 * tan + 0.3, top + 0.3, { along: 'z' });
  for (const s of [1, -1]) o.quad([s < 0 ? -0.6 : 0, top + (s < 0 ? 0.42 : 0.74), Z], [s < 0 ? 0 : 0.6, top + (s < 0 ? 0.74 : 0.42), Z], [s < 0 ? 0 : 0.6, top + (s < 0 ? 0.74 : 0.42), -Z], [s < 0 ? -0.6 : 0, top + (s < 0 ? 0.42 : 0.74), -Z], { color: '#5e5852' }, 1);
  tijolo(o, 0, -d * 0.18, top - 1, top + 1.6, 1.2, 1);
  return top + 0.8;
}

/** Celeiro de tábuas em pé: porta de correr em X, a portinhola do feno e o lanternim com o cata-vento. */
function celeiro(o: Obra, L: Look, w: number, h: number, d: number) {
  const rise = 7, top = h + rise, tan = rise / (d / 2), D: Vao = [-2.9, 2.9, 0.35, 6.9], X = w / 2 + 0.8, Z = d / 2 + 1;
  const cruz = (f: Face, [a, b, c, e]: Vao, n: number) => {
    folha(f, [a, b, c, e], n, L.wall, 'tabua', L.wall);
    f.band([[a, c], [b, c], [b, e], [a, e]], [[a + 0.3, c + 0.3], [b - 0.3, c + 0.3], [b - 0.3, e - 0.3], [a + 0.3, e - 0.3]], n + 0.1, n + 0.26, L.trim, true, 'ambas');
    const k = 0.17;
    f.plate([[a + 0.25, c + 0.25 + k], [a + 0.25 + k, c + 0.25], [b - 0.25, e - 0.25 - k], [b - 0.25 - k, e - 0.25]], n + 0.1, n + 0.23, L.trim);
    f.plate([[b - 0.25 - k, c + 0.25], [b - 0.25, c + 0.25 + k], [a + 0.25 + k, e - 0.25], [a + 0.25, e - 0.25 - k]], n + 0.1, n + 0.24, L.trim);
  };
  corpo(o, { w, d, h, wall: L.wall, rise: rise - 0.15, eave: 1 }, (side) => (side === 'lado' ? [vao(-3, 3.4, 5.8, 1.7), vao(3, 3.4, 5.8, 1.7)] : [-9.2, -5.6, 5.6, 9.2].map((u) => vao(u, 3.6, 6, 1.7))), (f, side, half, all) => {
    boards(f, L.wall, L.trim, GRANITE, half, h, side === 'frente' ? [...all, D] : all);
    alicerce(f, half, GRANITE, side === 'frente' ? D : undefined);
    for (const v of all) moldura(f, v, 0.3, L.trim, 0.18), caixilho(f, v, L.glass, L.trim, 2, 3, { t: 0.12 }), f.slab(v[0] - 0.42, v[1] + 0.42, v[2] - 0.46, v[2] - 0.26, 0, 0.3, L.trim, 0.04);
    if (side === 'lado') {
      const hay = vao(0, h + 0.5, h + 3.4, 2.5);
      gableBoards(f, L.wall, half, h, rise - 0.15, (u) => (Math.abs(u) < 1.5 ? hay[3] + 0.3 : h));
      cruz(f, hay, 0.05);
      f.slab(-0.17, 0.17, hay[3] + 0.8, hay[3] + 1.15, 0, 1.9, L.trim, 0.04);
      return empena(f, half, h - Z * tan + rise + 0.1, top + 0.05, 1, 0.65, 0.8, L.trim);
    }
    if (side !== 'frente') return;
    // O trilho e as duas folhas de correr, com as roldanas.
    f.slab(D[0] - 2.2, D[1] + 0.4, D[3] + 0.35, D[3] + 0.6, 0, 0.42, { color: '#3a3634' }, 0.04);
    cruz(f, [D[0], -0.03, D[2], D[3]], 0.16);
    cruz(f, [0.03, D[1], D[2], D[3]], 0.16);
    for (const u of [-2.3, -0.6, 0.6, 2.3]) f.slab(u - 0.14, u + 0.14, D[3] - 0.3, D[3] + 0.72, 0.4, 0.5, { color: '#3a3634' }, 0.04);
    f.slab(D[0] - 0.4, D[1] + 0.4, 0, 0.35, 0, 1.9, GRANITE, 0.07);
  });
  duasAguas(o, CEDAR, X, Z, top - Z * tan + 0.15, top + 0.15);
  cumeeira(o, X, top + 0.6, 0, tan);
  // Lanternim branco de venezianas, por onde o feno respira.
  const y = top - 0.9;
  o.block(-1.5, 1.5, y, y + 2.9, -1.5, 1.5, L.trim, 0.9);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const v = y + 1.35 + i * 0.22;
    o.block(-1.05, 1.05, v, v + 0.12, s > 0 ? 1.5 : -1.58, s > 0 ? 1.58 : -1.5, L.slat, 0.8);
    o.block(s > 0 ? 1.5 : -1.58, s > 0 ? 1.58 : -1.5, v, v + 0.12, -1.05, 1.05, L.slat, 0.8);
  }
  quatroAguas(o, { ...CEDAR, row: 0.75 }, [1.95, 1.95, y + 2.85], [0.05, 0.05, y + 4.5]);
  o.tube([0, y + 4.4, 0], [0, y + 6, 0], 0.07, 0.05, 5, { color: '#3a3634' });
  o.block(-0.9, 0.9, y + 5.45, y + 5.55, -0.04, 0.04, { color: '#c9a24a' }, 1);
  o.quad([0.9, y + 5.25, 0.02], [1.35, y + 5.5, 0.02], [0.9, y + 5.75, 0.02], [0.9, y + 5.25, 0.02], { color: '#c9a24a' });
  return top + 0.6;
}

/** A cabana de troncos da primeira era, com o barro claro entre as fiadas e a chaminé de pedra do campo. */
function cabana(o: Obra, L: Look, tone: string, w: number, h: number, d: number) {
  const long = w > 20, rise = d / 2, top = h + rise, tan = 1, cols = long ? [-8.6, -4.8, 4.8, 8.6] : [-4.3, 4.3], door = vao(0, 0.5, Math.min(6.2, h - 1.7), 2.5), logs: Skin[] = [1, 0.88, 1.1, 0.96].map((k) => ({ color: tom(tone, k), tint: 0.97 }));
  corpo(o, { w, d, h, wall: { color: '#b3a58a' }, rise: rise - 0.2, eave: 1 }, (side) => [...(side === 'lado' ? [0] : cols).map((u) => vao(u, 3.4, 5.8, 2)), ...(side === 'frente' ? [door] : [])], (f, side, half, all) => {
    const front = side === 'frente';
    troncos(f, logs, half, h, side === 'lado' ? rise - 0.2 : 0, all, side === 'lado' ? 1 : 0);
    alicerce(f, half, GRANITE, front ? door : undefined);
    for (const v of all) if (v !== door) {
      moldura(f, v, 0.32, L.trim, 0.54);
      caixilho(f, v, L.glass, L.trim, 2, 2, { deep: 0.3 });
      f.slab(v[0] - 0.45, v[1] + 0.45, v[3] + 0.28, v[3] + 1.05, -0.1, 0.5, L.trim, 0.1);
      if (side !== 'lado') folha(f, [v[1] + 0.36, v[1] + 1.5, v[2], v[3]], 0.44, L.trim, 'tabua', L.dark);
    }
    if (!front) return;
    moldura(f, door, 0.5, L.trim, 0.6, true);
    porta(f, door, L.door, 'tabua', { alt: L.dark });
    f.slab(door[0] - 0.6, door[1] + 0.6, 0, 0.5, 0, 1.8, GRANITE, 0.12);
  });
  // A lenha empilhada ao lado da porta.
  o.part = 'wall';
  for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - (r % 2); i++) {
    const x = 1.85 + (r % 2) * 0.22 + i * 0.44, y = 0.25 + r * 0.38;
    o.tube([x, y, d / 2 + 0.5], [x, y, d / 2 + 1.5 + dado(i, r) * 0.15], 0.2, 0.2, 6, { color: i % 2 ? '#7a5a40' : '#8a6a4c' });
  }
  o.part = 'roof';
  const X = w / 2 + 1, Z = d / 2 + 1.1;
  duasAguas(o, { ...CEDAR, row: 1.5, pitch: 1.25, lip: 0.26 }, X, Z, top - Z * tan + 0.35, top + 0.35);
  cumeeira(o, X, top + 0.95, 0, tan);
  pedra(o, 0, 0, top - 1.4, top + 1.5, 1.35);
  return top + 0.9;
}

/** A casa do tipo `k` na forma da rua, ou nada se a Nova Inglaterra não a desenha. */
export function yankeeHouse(k: HouseKind, win: string) {
  const size = { cottage: [14, 11, 12], sobrado: [17, 15, 12], long: [24, 8.5, 11] }[k.body as string];
  if (!size) return null;
  const [w, h, d] = size, o = new Obra(), white = k.trim ?? '#f2eee4', door = k.door ?? '#5a4030';
  const L: Look = { wall: { color: k.tone ?? '#ffffff', tint: 1 }, trim: { color: white }, blind: { color: door }, slat: { color: tom(door, 1.35) }, door: { color: door }, dark: { color: tom(door, 0.82) }, glass: { color: win, glow: k.bright ?? 1 } };
  let ridge: number;
  if (k.trimStyle === 'troncos' && k.roof === 'cape') ridge = cabana(o, L, k.tone ?? '#8a6a4c', w, h, d);
  else if (k.trimStyle === 'tabuado' && w > 20) ridge = celeiro(o, L, w, h, d);
  else if (k.trimStyle !== 'ianque' || w > 20) return null;
  else if (k.roof === 'cape' || k.roof === 'saltbox') ridge = colonial(o, L, w, h, d, k.roof === 'saltbox');
  else if (k.roof === 'federal' && h > 13) ridge = federal(o, L, w, h, d);
  else if (k.roof === 'grega' && h > 13) ridge = grega(o, L, w, h, d);
  else return null;
  return o.build(k.scale, ridge);
}
