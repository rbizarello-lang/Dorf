import type { HouseKind } from '../../themes/types';
import { IRON, type Lado, type Telha, type Vao, alicerce, boards, caixilho, corpo, dado, duasAguas, empena, gableBoards, moldura, pedra, porta, troncos, vao } from './esquadrias';
import { type Face, Obra, type P3, type Skin, steps } from './fachada';

/**
 * As casas do Inverno Nórdico vistas da rua: a de troncos encaixados (`laft`), com as cabeças cruzadas nos cantos e o telhado de turfa sobre
 * casca de bétula, e a casa de tábuas em pé pintada do vermelho de Falun, com os cantos e as molduras brancas, telha e chaminé de pedra.
 */
const GAP: Skin = { color: '#4a3626' }, STONE: Skin = { color: '#8a8781' }, BIRCH: Skin = { color: '#b8a888' }, TURF = '#6f6a46', GLAZE: Skin = { color: '#f3f1ea' };
const PANTILE: Telha = { row: 1.2, pitch: 1.05, cols: 3, lip: 0.24, wave: (i) => [0.18, -0.03, -0.12][i % 3], skin: { color: '#ffffff', tint: 1 } };

interface Look { wall: Skin; trim: Skin; end: Skin; door: Skin; dark: Skin; glass: Skin; logs: readonly Skin[] }

/** Janela pequena de caixilho, com a moldura de tábua e a verga recortada. */
function janela(f: Face, L: Look, v: Vao, white: boolean) {
  const [a, b, c, d] = v, out = white ? 0.24 : 0.56;
  moldura(f, v, 0.36, L.trim, out);
  caixilho(f, v, L.glass, white ? GLAZE : L.trim, 2, 3, { leaf: true, deep: 0.36 });
  if (white) {
    f.plate([[a - 0.6, d + 0.34], [b + 0.6, d + 0.34], [b + 0.5, d + 0.66], [(a + b) / 2, d + 1.05], [a - 0.5, d + 0.66]], 0, 0.36, L.trim);
    f.slab(a - 0.55, b + 0.55, c - 0.62, c - 0.34, 0, 0.42, L.trim, 0.06);
  } else f.slab(a - 0.6, b + 0.6, d + 0.3, d + 0.62, 0, 0.66, L.end, 0.08);
}

/** Telhado de turfa: a casca de bétula no beiral, o tronco que segura a terra e o capim. */
function turfa(o: Obra, X: number, Z: number, y: number, top: number, cx = 0) {
  const t: Telha = { row: 1.3, pitch: 0.95, cols: 1, lip: 0.03, wave: (i, r) => dado(i, r) * 0.24, skin: { color: TURF }, thick: 0.75 };
  duasAguas(o, t, X, Z, y, top, { cx });
  o.tube([cx - X, top + 0.72, 0], [cx + X, top + 0.72, 0], 0.55, 0.55, 6, { color: '#5c583a' });
  for (const s of [1, -1]) {
    const u: P3 = [0, (top - y) / Z, -s], n: P3 = [0, 1, (s * (top - y)) / Z], at = (x: number, k: number, up: number): P3 => [x, y + u[1] * k + n[1] * up, s * Z + u[2] * k + n[2] * up];
    for (let i = 0; i < 16; i++) {
      const a = cx - X + (2 * X * i) / 16, b = a + (2 * X) / 16 + 0.06, drop = 0.35 + dado(i, s + 9) * 0.25;
      const q = [at(a, -drop, -0.12), at(b, -drop, -0.12), at(b, 0.5, 0.14), at(a, 0.5, 0.14)];
      if (s < 0) q.reverse();
      o.quad(q[0], q[1], q[2], q[3], BIRCH, 0.85, 1);
    }
    o.tube([cx - X - 0.3, y + 0.62, s * (Z + 0.12)], [cx + X + 0.3, y + 0.62, s * (Z + 0.12)], 0.36, 0.36, 7, { color: '#5e4a36' });
    for (const x of steps(-X + 0.8, X - 0.8, Math.round(X / 2.6))) o.tube([cx + x, y + 0.2, s * (Z + 0.5)], [cx + x, y + 1.35, s * (Z + 0.3)], 0.13, 0.1, 5, { color: '#4e3b2c' });
    // O capim: folhas soltas de dois lados, mais altas na cumeeira.
    const L = Math.hypot(Z, top - y);
    for (let i = 0; i < X * 24; i++) {
      const x = cx - X + 0.2 + dado(i, s) * (2 * X - 0.4), k = (0.05 + 0.93 * dado(i, s + 3)) * Z, hh = 0.55 + dado(i, s + 5) * 0.75, w = 0.1, lean = (dado(i, s + 7) - 0.5) * 0.9, g = at(x, k, (0.8 * Z) / L);
      const tip: P3 = [g[0] + lean, g[1] + hh, g[2] + s * 0.25], c: Skin = { color: ['#7d7a4c', '#8f8a55', '#686a3e', '#a39a62'][i % 4] };
      o.quad([g[0] - w, g[1], g[2]], [g[0] + w, g[1], g[2]], tip, [g[0] - w, g[1], g[2]], c, 0.75, 1.15);
      o.quad([g[0] + w, g[1], g[2]], [g[0] - w, g[1], g[2]], tip, [g[0] + w, g[1], g[2]], c, 0.7, 1.05);
    }
  }
}
/** O `ljore`: a caixinha de tábua por onde sai a fumaça da casa de turfa. */
function ljore(o: Obra, x: number, y: number, z: number, top: number) {
  o.block(x - 1.1, x + 1.1, y, top, z - 0.9, z + 0.9, GAP);
  for (const e of [-1, 1]) o.block(x - 1.15, x + 1.15, top - 1.1, top - 0.9, z + e * 0.92 - 0.06, z + e * 0.92 + 0.06, { color: '#6e5236' });
  o.block(x - 1.5, x + 1.5, top, top + 0.4, z - 1.3, z + 1.3, { color: TURF }, 0.8);
}

const COLS: Record<string, readonly number[]> = { cottage: [-4.4, 4.4], long: [-9.2, -5, 5, 9.2], annex: [-3.9, 3.9], sobrado: [-5.5, 0, 5.5], tall: [-2.6, 2.6] };
/** Os vãos de cada fachada, por andar; a porta é o último da frente. */
function vaos(body: string, h: number, side: Lado, ww: number, dw: number, dh: number): Vao[] {
  const rows: readonly (readonly [number, number])[] = body === 'sobrado' ? [[3.2, 6.3], [9.7, 12.8]] : body === 'tall' ? [[9.4, 12.1], [15, 17.7]] : [[3.6, Math.min(6.7, h - 2)]];
  const all = (side === 'lado' ? [0] : COLS[body]).flatMap((u) => rows.map(([a, b]) => vao(u, a, b, ww)));
  return side === 'frente' ? [...all.filter((v) => v[2] > 8 || v[0] + v[1] !== 0), vao(0, 0.45, dh, dw)] : all;
}

/** A casa de troncos com o telhado de turfa. */
function laft(o: Obra, L: Look, body: string, w: number, h: number, d: number) {
  const annex = body === 'annex', cx = annex ? -3.2 : 0, rise = 6.4, ww = body === 'long' ? 2.3 : body === 'tall' ? 2 : 2.4, dh = Math.min(6.1, h - 1.9);
  const wood = (c: Parameters<typeof corpo>[1], holes: (side: Lado) => Vao[], hh: number, rr: number, main: boolean) => corpo(o, c, holes, (f, side, half, all) => {
    const front = main && side === 'frente';
    troncos(f, L.logs, half, hh, side === 'lado' ? rr : 0, all, side === 'lado' ? 1 : 0);
    alicerce(f, half, STONE, front ? all[all.length - 1] : undefined);
    all.forEach((v, i) => { if (!front || i < all.length - 1) janela(f, L, v, false); });
    if (side === 'lado') empena(f, half, hh - 1.35, hh + rr + 0.1, 1.55, 0.75, 0.9, L.end);
    if (!front) return;
    // Portal de pranchas largas entalhadas e a porta de tábua com ferragens.
    const v = all[all.length - 1];
    for (const u of [v[0] - 0.42, v[1] + 0.42]) {
      f.slab(u - 0.42, u + 0.42, 0.3, v[3] + 0.3, -0.45, 0.72, L.end, 0.12);
      for (let i = 0; i < 6; i++) f.slab(u - 0.2, u + 0.2, 1 + i * 0.72, 1.36 + i * 0.72, 0.7, 0.8, L.trim, 0.1);
    }
    f.slab(v[0] - 1.1, v[1] + 1.1, v[3], v[3] + 0.75, -0.45, 0.85, L.end, 0.16);
    porta(f, v, L.door, 'tabua', { alt: IRON });
    f.slab(v[0] - 0.7, v[1] + 0.7, 0, 0.45, 0, 1.7, STONE, 0.12);
  });
  wood({ w, d, h, wall: GAP, cx, rise: rise - 0.4, eave: 1.4 }, (side) => vaos(body, h, side, ww, 2.5, dh), h, rise - 0.4, true);
  turfa(o, w / 2 + 1.15, d / 2 + 1.5, h - 1.3, h + rise - 0.3, cx);
  if (annex) {
    wood({ w: 7.6, d: 8.8, h: 5.8, wall: GAP, cx: 6.2, sides: [1], rise: 3.5 }, (side) => (side === 'fundo' ? [] : [vao(0, 2.7, 4.7, 1.9)]), 5.8, 3.5, false);
    turfa(o, 4.2, 5.4, 5, 9.1, 6.2);
  }
  const x = w * 0.26 + cx, z = -d * 0.12;
  ljore(o, x, h + rise * 0.55, z, h + rise + 1.7);
  return h + rise + 0.7;
}

/** A casa de tábuas em pé pintada, com os cantos e as molduras brancas. */
function falu(o: Obra, L: Look, body: string, w: number, h: number, d: number, steep: boolean) {
  const rise = steep ? 12.5 : 7, ww = body === 'tall' ? 2 : 2.4, over = steep ? 0.7 : 1.5, top = h + rise, loft: Vao = vao(0, h + 1.6, h + (steep ? 4.6 : 3.9), steep ? 1.9 : 1.7);
  corpo(o, { w, d, h, wall: L.wall, rise: rise - 0.4, eave: 1.3 }, (side) => [...(side === 'lado' ? [loft] : []), ...vaos(body, h, side, ww, 2.6, 6.2)], (f, side, half, all) => {
    const front = side === 'frente', wins = front ? all.slice(0, -1) : all;
    boards(f, L.wall, L.trim, STONE, half, h, all);
    if (h > 13) for (const y of body === 'tall' ? [7.6, 13.3] : [7.6]) f.slab(-half - 0.05, half + 0.05, y, y + 0.42, 0, 0.26, L.trim, 0.06);
    alicerce(f, half, STONE, front ? all[all.length - 1] : undefined);
    for (const v of wins) janela(f, L, v, true);
    if (side === 'lado') {
      gableBoards(f, L.wall, half, h, rise - 0.4, (u) => (Math.abs(u) < 1.6 ? loft[3] + 1.1 : h));
      empena(f, half, h - rise * (over / half) + 0.1, top - 0.35, over, 0.85, steep ? 0.7 : 1, L.trim);
      return;
    }
    if (!front) return;
    // Portal branco com a sobreporta e o alpendre de duas aguinhas.
    const v = all[all.length - 1];
    moldura(f, v, 0.5, L.trim, 0.3, true);
    porta(f, v, L.door, 'almofada', { alt: L.dark, rows: 3 });
    f.plate([[v[0] - 1, v[3] + 0.5], [v[1] + 1, v[3] + 0.5], [v[1] + 1, v[3] + 0.75], [(v[0] + v[1]) / 2, v[3] + 1.5], [v[0] - 1, v[3] + 0.75]], 0, 1.1, L.trim);
    f.slab(v[0] - 0.9, v[1] + 0.9, 0, 0.45, 0, 1.9, STONE, 0.1);
  });
  const X = w / 2 + (steep ? 0.65 : 1.2), Z = d / 2 + over;
  duasAguas(o, PANTILE, X, Z, h - (rise * over) / (d / 2) + 0.42, top);
  for (let i = 0, n = Math.round(X * 1.3); i < n; i++) o.tube([-X + (i * 2 * X) / n, top + 0.12, 0], [-X + ((i + 1) * 2 * X) / n + 0.12, top + 0.12, 0], 0.48, 0.4, 7, PANTILE.skin);
  pedra(o, w * 0.26, -d * 0.12, h + rise * 0.6, top + 1.5);
  return top + 0.4;
}

/** A casa do tipo `k` na forma da rua, ou nada se o Inverno não a desenha. */
export function nordicHouse(k: HouseKind, win: string) {
  const size = { cottage: [14, 11, 12], sobrado: [17, 15, 12], long: [24, 8.5, 11], annex: [12, 10, 12], tall: [10, 20, 13] }[k.body as string];
  if (!size) return null;
  const [w, h, d] = size, o = new Obra(), glass: Skin = { color: win, glow: k.bright ?? 1 };
  let ridge: number;
  if (k.trimStyle === 'laft' && k.roof === 'turf') {
    const old = k.tone ? 0.9 : 1, shade = (r: number, g: number, b: number): Skin => ({ color: `rgb(${Math.round(r * old)}, ${Math.round(g * old)}, ${Math.round(b * old)})` });
    ridge = laft(o, { wall: GAP, trim: { color: '#8a6a48' }, end: { color: '#6e5236' }, door: { color: '#5e4530' }, dark: GAP, glass, logs: [shade(160, 122, 82), shade(148, 111, 73), shade(170, 131, 90), shade(154, 118, 82)] }, k.body, w, h, d);
  } else if (k.trimStyle === 'tabuado' && (k.roof === 'gable' || k.roof === 'steep')) {
    ridge = falu(o, { wall: { color: k.tone ?? '#ffffff', tint: 1 }, trim: { color: k.trim ?? '#f4f7fb' }, end: STONE, door: { color: '#4d6a62' }, dark: { color: '#3f5a53' }, glass, logs: [] }, k.body, w, h, d, k.roof === 'steep');
  } else return null;
  return o.build(k.scale, ridge);
}
