import type { HouseKind } from '../../themes/types';
import { CANAL, IRON, type Lado, type Vao, caixilho, capas, corpo, dado, duasAguas, folha, palha, porta, quatroAguas, vao } from './esquadrias';
import { type Face, Obra, type P3, type Skin, steps, vault } from './fachada';

/**
 * As casas do Brasil vistas da rua, pelo casario mineiro do século XVIII: parede caiada, cunhais, cimalha e vergas em arco de madeira
 * pintada, janela de guilhotina com a rótula de treliça, balcão de balaústres no sobrado, beiral de cachorros e telha de capa e canal. Na
 * primeira era, a casa de pau a pique coberta de sapé, com a taquara à vista onde o barro caiu.
 */
const WHITE: Skin = { color: '#f7f2e6' }, STONE: Skin = { color: '#b3a894' }, WOOD: Skin = { color: '#4a3326' }, POLE: Skin = { color: '#6e5238' };

interface Look { wall: Skin; trim: Skin; door: Skin; dark: Skin; glass: Skin }

/** Moldura de madeira de verga em arco; `open` = até o chão (porta). */
function verga(f: Face, [a, b, c, d]: Vao, s: Skin, t: number, rise: number, open = false, out = 0.18) {
  const foot = open ? c : c - t;
  const outer = vault(a - t, b + t, foot, d + t * 0.75, rise + 0.08), inner = vault(a, b, c, d - 0.02, rise);
  if (open) f.band([...outer.slice(1), outer[0]], [...inner.slice(1), inner[0]], -0.46, out, s, false, 'ambas');
  else f.band(outer, inner, -0.46, out, s, true, 'ambas');
}
/** Janela de guilhotina, de vidros miúdos, com a rótula na metade de baixo ou as folhas de calha abertas. */
function janela(f: Face, L: Look, v: Vao, kind: 'rotula' | 'folhas' | 'lisa') {
  const [a, b, c, d] = v;
  caixilho(f, v, L.glass, WHITE, 4, 6, { t: 0.14 });
  f.bar(a, b, c + (d - c) * 0.5 - 0.08, c + (d - c) * 0.5 + 0.08, -0.42, -0.2, WHITE);
  verga(f, v, L.trim, 0.42, (b - a) * 0.14);
  f.slab(a - 0.62, b + 0.62, c - 0.68, c - 0.4, 0, 0.36, L.trim, 0.07);
  if (kind === 'rotula') {
    const m = c + (d - c) * 0.52, n = 5;
    f.band([[a, c], [b, c], [b, m], [a, m]], [[a + 0.16, c + 0.16], [b - 0.16, c + 0.16], [b - 0.16, m - 0.16], [a + 0.16, m - 0.16]], -0.14, 0.08, L.trim, true, 'ambas');
    for (const t of steps(a + 0.16, b - 0.16, n).slice(1, -1)) f.bar(t - 0.05, t + 0.05, c + 0.16, m - 0.16, -0.14, 0.02, L.trim);
    for (const t of steps(c + 0.16, m - 0.16, 4).slice(1, -1)) f.bar(a + 0.16, b - 0.16, t - 0.05, t + 0.05, -0.14, 0, L.trim);
  } else if (kind === 'folhas') for (const e of [-1, 1]) folha(f, e < 0 ? [a - 0.5 - (b - a) * 0.42, a - 0.5, c, d - 0.2] : [b + 0.5, b + 0.5 + (b - a) * 0.42, c, d - 0.2], 0.02, L.door, 'almofada', L.dark, 3);
}
/** A porta da rua: portal em arco, duas folhas de almofadas e o degrau de pedra. */
function entrada(f: Face, L: Look, v: Vao) {
  verga(f, v, L.trim, 0.5, (v[1] - v[0]) * 0.13, true, 0.24);
  porta(f, v, L.door, 'almofada', { alt: L.dark, two: true, rows: 4 });
  f.slab(v[0] - 0.8, v[1] + 0.8, 0, v[2], 0, 1.1, STONE, 0.07);
  if (v[2] > 0.5) f.slab(v[0] - 1.2, v[1] + 1.2, 0, v[2] / 2, 1, 1.8, STONE, 0.07);
}
/** Cunhais com base e capitel, a cimalha e o soco de pedra; `skip` = a porta. */
function esqueleto(f: Face, L: Look, half: number, h: number, skip?: Vao, belt?: number) {
  for (const s of [-1, 1]) {
    const q = (e: number, d: number, v0: number, v1: number, n: number) => f.slab(Math.min(s * (half + e), s * (half - d)), Math.max(s * (half + e), s * (half - d)), v0, v1, 0, n, L.trim, 0.05);
    q(0.18, 0.85, 0.9, h - 0.9, 0.2);
    q(0.3, 1, 0.9, 1.5, 0.32);
    q(0.3, 1, h - 1.45, h - 1.05, 0.32);
  }
  if (belt) f.slab(-half, half, belt, belt + 0.42, 0, 0.22, L.trim, 0.06);
  f.slab(-half - 0.2, half + 0.2, h - 1.05, h - 0.68, 0, 0.3, L.trim, 0.07);
  f.slab(-half - 0.3, half + 0.3, h - 0.68, h - 0.3, 0, 0.5, WHITE, 0.1);
  for (const [a, b] of skip ? [[-half - 0.12, skip[0] - 0.5], [skip[1] + 0.5, half + 0.12]] : [[-half - 0.12, half + 0.12]]) f.slab(a, b, 0, 0.9, 0, 0.18, STONE, 0.07);
}
const cachorros = (f: Face, half: number, h: number) => steps(-half + 0.1, half - 0.1, Math.round(half / 0.6)).forEach((u) => f.slab(u - 0.14, u + 0.14, h - 0.62, h - 0.28, 0, 1.25, WOOD, 0.06));

/** Telhado de tacaniças com o contrafeito no beiral; devolve a cumeeira. */
function colonial(o: Obra, w: number, h: number, d: number, cx = 0) {
  const kick = h + 0.55, top = h + 5.5, X = w / 2 + 0.2, Z = d / 2 + 0.2, r = Math.max(0.5, X - Z * 0.62);
  const tile = w > 20 ? { ...CANAL, pitch: 1.18 } : CANAL;
  quatroAguas(o, tile, [w / 2 + 1.5, d / 2 + 1.5, h - 0.35], [X, Z, kick], cx);
  quatroAguas(o, tile, [X, Z, kick], [r, 0.05, top], cx);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c: P3 = [cx + sx * X, kick + 0.2, sz * Z];
    capas(o, [cx + sx * (w / 2 + 1.5), h - 0.12, sz * (d / 2 + 1.5)], c, 0.42, CANAL.skin);
    capas(o, c, [cx + sx * r, top + 0.15, 0], 0.42, CANAL.skin);
  }
  capas(o, [cx - r - 0.1, top + 0.2, 0], [cx + r + 0.1, top + 0.2, 0], 0.46, CANAL.skin);
  return top + 0.4;
}

/** O balcão do sobrado: piso sobre cães de madeira, balaústres torneados e o corrimão. */
function balcao(o: Obra, L: Look, X: number, y: number, z: number, out: number) {
  o.part = 'wall';
  o.block(-X, X, y, y + 0.32, z, z + out, L.trim, 0.8);
  for (const u of steps(-X + 0.5, X - 0.5, 3)) o.block(u - 0.18, u + 0.18, y - 0.75, y, z, z + out * 0.7, WOOD);
  const rail = (a: P3, b: P3, n: number, last = n) => {
    for (let i = 0; i <= last; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / n, q = a[2] + ((b[2] - a[2]) * i) / n, y0 = y + 0.32;
      if (i === 0 || i === n) o.block(x - 0.16, x + 0.16, y0, y0 + 2.35, q - 0.16, q + 0.16, L.trim);
      else o.tube([x, y0, q], [x, y0 + 0.85, q], 0.07, 0.15, 5, L.trim), o.tube([x, y0 + 0.85, q], [x, y0 + 2, q], 0.15, 0.07, 5, L.trim);
    }
    o.block(Math.min(a[0], b[0]) - 0.12, Math.max(a[0], b[0]) + 0.12, y + 2.3, y + 2.5, Math.min(a[2], b[2]) - 0.14, Math.max(a[2], b[2]) + 0.14, L.trim, 1);
  };
  const f = z + out - 0.18;
  rail([-X + 0.18, y, f], [X - 0.18, y, f], 14);
  for (const s of [-1, 1]) rail([s * (X - 0.18), y, z + 0.1], [s * (X - 0.18), y, f], 4, 3);
  o.part = 'roof';
}

/** A casa caiada: térrea, comprida ou sobrado de dois andares, com ou sem o anexo da cozinha. */
function casario(o: Obra, L: Look, w: number, h: number, d: number, annex: boolean) {
  const two = h > 13, long = w > 20, cx = annex ? -3.2 : 0, foot = 0.55;
  const cols = two ? [-5.6, 5.6] : long ? [-9, -5, 5, 9] : [-4.3, 4.3], ww = two ? 2.5 : long ? 2.1 : annex ? 2 : 2.4, row: [number, number] = two ? [2.7, 6.2] : [3, Math.min(6.7, h - 1.9)];
  const door = vao(0, foot, two ? 6.3 : Math.min(6.3, h - 1.9), two ? 3 : 2.7);
  corpo(o, { w, d, h, wall: L.wall, cx, eave: 1.5 }, (side) => {
    const flank = side === 'lado', us = flank ? [0] : cols;
    const out = us.map((u) => vao(u, ...row, ww));
    if (two) for (const u of flank ? [0] : side === 'frente' ? [-5.6, 5.6] : [-5.6, 0, 5.6]) out.push(vao(u, 9.3, 12.8, ww));
    if (side === 'frente') { if (two) out.push(vao(0, 7.9, 12.8, 2.7)); out.push(door); }
    return out;
  }, (f, side, half, holes) => {
    const front = side === 'frente';
    for (const v of holes) if (v !== door) {
      const french = two && front && v[2] === 7.9;
      if (french) {
        caixilho(f, v, L.glass, L.door, 4, 5, { leaf: true, t: 0.2 });
        verga(f, v, L.trim, 0.42, 0.36, true);
      } else janela(f, L, v, side === 'lado' ? 'lisa' : front && !long && !annex && !two ? 'rotula' : front && two && v[2] < 8 ? 'rotula' : front && long ? 'rotula' : 'lisa');
    }
    esqueleto(f, L, half, h, front ? door : undefined, two ? 7.05 : undefined);
    cachorros(f, half, h);
    if (front) entrada(f, L, door);
  });
  if (two) {
    balcao(o, L, 3.5, 7.45, d / 2, 2.15);
    // Lampião de ferro no cunhal.
    o.part = 'wall';
    o.tube([3.2, 6.9, d / 2], [3.2, 6.9, d / 2 + 1.2], 0.06, 0.06, 4, IRON);
    o.block(2.98, 3.42, 5.7, 6.6, d / 2 + 0.95, d / 2 + 1.4, IRON, 1);
    o.part = 'roof';
  }
  if (annex) {
    corpo(o, { w: 7.6, d: 8.8, h: 5.8, wall: L.wall, cx: 6.2, sides: [1], rise: 3.4 }, (side) => (side === 'fundo' ? [] : [vao(0, 2.7, 5, 1.9)]), (f, side, half, holes) => {
      for (const v of holes) janela(f, L, v, side === 'lado' ? 'lisa' : 'rotula');
      f.slab(-half - 0.1, half + 0.1, 0, 0.7, 0, 0.16, STONE, 0.07);
      if (side !== 'lado') f.slab(-half, half, 5.35, 5.75, 0, 0.35, L.trim, 0.06);
    });
    duasAguas(o, CANAL, 4.35, 5.5, 5.35, 9.5, { cx: 6.2 });
    capas(o, [1.9, 9.65, 0], [10.6, 9.65, 0], 0.42, CANAL.skin);
  }
  return colonial(o, w, h, d, cx);
}

/** A casa de pau a pique: esteios roliços, barro alisado à mão com a taquara à mostra e o sapé. */
function pauAPique(o: Obra, L: Look, w: number, h: number, d: number, annex: boolean) {
  const long = w > 20, cx = annex ? -3.2 : 0, cols = long ? [-8.4, -4.6, 4.6, 8.4] : [-4.2, 4.2], rise = 7.3, straw = palha({ color: '#c2a868', tint: 0.2 }, 0.9);
  const door = vao(0, 0.2, Math.min(6, h - 1.6), 2.5);
  const holes = (side: Lado) => (side === 'lado' ? [vao(0, 3.6, 5.9, 2)] : [...cols.map((u) => vao(u, 3.4, Math.min(6, h - 2), 2)), ...(side === 'frente' ? [door] : [])]);
  const mud = (f: Face, half: number, top: number, all: readonly Vao[], seed: number) => {
    // Esteios, baldrame e frechal de pau roliço.
    for (const u of [-half + 0.1, half - 0.1, ...(half > 10 ? [-6.5, 6.5] : [])]) f.slab(u - 0.3, u + 0.3, 0, top, -0.1, 0.26, POLE, 0.18);
    f.slab(-half, half, top - 0.55, top - 0.05, -0.1, 0.3, POLE, 0.18);
    // Onde o barro caiu aparece a trama de varas.
    const spots = [[-half + 1.9, 1.5], [half - 2.1, 1.3], [half - 2, top - 1.7]].filter(([u, v]) => all.every(([a, b, c, e]) => u < a - 1.2 || u > b + 1.2 || v < c - 1 || v > e + 1));
    spots.filter((_, i) => i !== seed % 3).forEach(([u, v], i) => {
      const r = 0.7 + dado(i, seed) * 0.75, ring = (k: number) => steps(0, Math.PI * 2, 9).slice(0, 9).map((t, j) => [u + r * k * (0.8 + dado(j, seed + i) * 0.4) * Math.cos(t), v + r * k * 0.72 * (0.8 + dado(j, i + 5) * 0.4) * Math.sin(t)] as const);
      f.plate(ring(1), 0, 0.03, { color: '#6a4c32' });
      for (const t of [-0.55, -0.2, 0.15, 0.5]) f.bar(u + t * r - 0.05, u + t * r + 0.05, v - r * (0.62 - Math.abs(t) * 0.4), v + r * (0.6 - Math.abs(t) * 0.4), 0, 0.07, POLE);
      for (const t of [-0.3, 0.02, 0.33]) f.bar(u - r * (0.8 - Math.abs(t)), u + r * (0.78 - Math.abs(t)), v + t * r - 0.04, v + t * r + 0.04, 0, 0.12, { color: '#a08a58' });
    });
  };
  const fresta = (f: Face, v: Vao) => {
    // Janela de tábua com a grade de paus.
    f.pane(...v, -0.42, L.glass);
    for (const u of steps(v[0], v[1], 4).slice(1, -1)) f.bar(u - 0.08, u + 0.08, v[2], v[3], -0.42, -0.1, POLE);
    for (const y of [v[2] - 0.28, v[3]]) f.slab(v[0] - 0.4, v[1] + 0.4, y, y + 0.28, -0.3, 0.16, POLE, 0.06);
    folha(f, [v[1] + 0.12, v[1] + 1.35, v[2], v[3]], 0.02, L.door, 'tabua', L.dark);
  };
  corpo(o, { w, d, h, wall: L.wall, cx, rise, eave: 1.5 }, holes, (f, side, half, all) => {
    mud(f, half, h, all, side === 'lado' ? 2 : side === 'frente' ? 1 : 3);
    for (const v of all) if (v !== door) fresta(f, v);
    if (side === 'lado') f.slab(-0.25, 0.25, h, h + rise - 1, -0.1, 0.24, POLE, 0.16);
    if (side !== 'frente') return;
    porta(f, door, L.door, 'tabua', { alt: L.dark });
    for (const u of [door[0] - 0.2, door[1] + 0.2]) f.slab(u - 0.2, u + 0.2, 0, door[3] + 0.3, -0.45, 0.2, POLE, 0.08);
    f.slab(door[0] - 0.7, door[1] + 0.7, door[3], door[3] + 0.38, -0.45, 0.24, POLE, 0.1);
    f.slab(door[0] - 0.4, door[1] + 0.4, 0, 0.2, 0, 1.3, STONE, 0.07);
  });
  const cover = (x: number, X: number, Z: number, y: number, top: number) => {
    duasAguas(o, straw, X, Z, y, top, { cx: x });
    o.tube([x - X - 0.1, top + 0.55, 0], [x + X + 0.1, top + 0.55, 0], 0.62, 0.62, 7, { color: '#9c8650' });
    for (const u of steps(-X + 0.9, X - 0.9, Math.round(X / 1.6))) for (const e of [-1, 1]) o.tube([x + u, top + 1.25, -e * 0.25], [x + u + 0.2, top - 0.8, e * 1.5], 0.1, 0.1, 4, POLE);
  };
  cover(cx, w / 2 + 1, d / 2 + 1.7, h - 1.55, h + rise - 0.35);
  if (annex) {
    corpo(o, { w: 7.6, d: 8.8, h: 5.4, wall: L.wall, cx: 6.2, sides: [1], rise: 3.4 }, (side) => (side === 'fundo' ? [] : [vao(0, 2.5, 4.4, 1.8)]), (f, _side, half, all) => {
      mud(f, half, 5.4, all, 6);
      for (const v of all) fresta(f, v);
    });
    cover(6.2, 4.2, 5.5, 4.55, 8.6);
  }
  return h + rise + 0.8;
}

/** A casa do tipo `k` na forma da rua, ou nada se o Brasil não a desenha. */
export function mineiraHouse(k: HouseKind, win: string) {
  const size = { cottage: [14, 11, 12], sobrado: [17, 15, 12], long: [24, 8.5, 11], annex: [12, 10, 12] }[k.body as string];
  if (k.trimStyle !== 'rotula' || !size || (k.roof !== 'colonial' && k.roof !== 'sape')) return null;
  const [w, h, d] = size, o = new Obra(), door = k.door ?? '#5a3b26';
  const L: Look = { wall: { color: k.tone ?? '#ffffff', tint: 1 }, trim: { color: k.trim ?? '#6e5238' }, door: { color: door }, dark: { color: DARK[door] ?? '#4a3326' }, glass: { color: win, glow: k.bright ?? 1 } };
  const ridge = k.roof === 'sape' ? pauAPique(o, L, w, h, d, k.body === 'annex') : casario(o, L, w, h, d, k.body === 'annex');
  return o.build(k.scale, ridge);
}
/** O tom das almofadas de cada cor de porta. */
const DARK: Record<string, string> = { '#28598a': '#204a75', '#276544': '#1f5439', '#8a5a2a': '#744a21', '#8c3526': '#762b1f' };
