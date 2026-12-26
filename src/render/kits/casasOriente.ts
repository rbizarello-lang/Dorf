import type { HouseKind } from '../../themes/types';
import { type Lado, KAWARA, type Vao, agua, caixilho, corpo, duasAguas, folha, moldura, palha, porta, quatroAguas, rect, vao, vaso } from './esquadrias';
import { type Face, Obra, type P2, type P3, type Skin, steps } from './fachada';

/**
 * As casas do Oriente vistas da rua, no Japão de Edo: a machiya do comerciante, de esteios à vista, com a treliça de ripas (`koshi`), a
 * cortina de pano (`noren`), o alpendre de telha e, em cima, o reboco com as janelas de fenda (`mushiko`); o armazém de taipa caiada
 * (`kura`) com o rodapé de ladrilho em losangos; e a casa de lavrador (`minka`), de colmo, com a varanda de tábua, que é a da primeira era.
 */
const TIMBER: Skin = { color: '#43332a' }, PLASTER: Skin = { color: '#e9e0cc' }, SLATE: Skin = { color: '#4b5462' }, STONE: Skin = { color: '#8f8a80' };
const DECK: Skin = { color: '#7a5e44' }, CREST: Skin = { color: '#efe6d2' }, LIME: Skin = { color: '#f1ece0' }, BAMBOO: Skin = { color: '#8f7a4a' };
const THATCH: Skin = { color: '#c4a86c', tint: 0.2 };

interface Look { wall: Skin; lattice: Skin; glass: Skin; noren: Skin | null; pale: boolean }

/** Treliça de ripas em pé sobre a janela de papel, com as travessas; `n` ripas. */
function koshi(f: Face, L: Look, [a, b, c, d]: Vao, n: number, s: Skin, out = 0.16) {
  f.pane(a, b, c, d, -0.4, L.glass);
  f.bar(a, b, (c + d) / 2 - 0.04, (c + d) / 2 + 0.04, -0.4, -0.3, s);
  for (let i = 0; i <= n; i++) {
    const u = a + 0.1 + ((b - a - 0.2) * i) / n;
    f.bar(u - 0.065, u + 0.065, c, d, -0.05, out, s);
  }
  for (const v of [c + 0.05, c + (d - c) * 0.68, d - 0.05]) f.bar(a, b, v - 0.08, v + 0.08, -0.1, out - 0.05, s);
}
/** Porta corrediça de grade, com o papel aceso por trás e o rodapé de tábua. */
function deslizante(f: Face, L: Look, [a, b, c, d]: Vao) {
  const m = (a + b) / 2;
  for (const [p, q, n] of [[a, m + 0.1, -0.42], [m - 0.1, b, -0.3]] as const) {
    f.band(rect(p, q, c, d), rect(p + 0.14, q - 0.14, c + 0.14, d - 0.14), n - 0.06, n + 0.08, TIMBER);
    f.slab(p + 0.1, q - 0.1, c + 0.1, c + 1.2, n - 0.05, n, L.lattice, 0.03);
    f.pane(p + 0.1, q - 0.1, c + 1.2, d - 0.1, n, L.glass);
    for (const u of steps(p + 0.14, q - 0.14, 5).slice(1, -1)) f.bar(u - 0.035, u + 0.035, c + 1.2, d - 0.1, n, n + 0.06, L.lattice);
    f.bar(p, q, c + 1.15, c + 1.3, n, n + 0.07, TIMBER);
  }
}
/** Noren: a vara e os panos fendidos, com o emblema no do meio. */
function noren(f: Face, s: Skin, a: number, b: number, v: number, n = 0.42) {
  const w = (b - a) / 3;
  f.slab(a - 0.35, b + 0.35, v, v + 0.1, n - 0.08, n + 0.06, BAMBOO, 0.03);
  for (let i = 0; i < 3; i++) f.plate([[a + w * i + 0.05, v - 1.6 + (i % 2) * 0.08], [a + w * (i + 1) - 0.05, v - 1.66 + (i % 2) * 0.12], [a + w * (i + 1) - 0.03, v + 0.02], [a + w * i + 0.03, v + 0.02]], n - 0.06, n + (i % 2) * 0.05, s);
  const m = (a + b) / 2, y = v - 0.8;
  f.plate([[m, y - 0.42], [m + 0.36, y], [m, y + 0.42], [m - 0.36, y]], n, n + 0.08, CREST);
}
/** Esteios, travessas e o alicerce de pedra; `us` = os esteios, `vs` = as travessas [altura, espessura]. */
function frame(f: Face, half: number, h: number, us: readonly number[], vs: readonly P2[], skip?: Vao) {
  for (const u of us) f.slab(u - 0.28, u + 0.28, 0.35, h, 0, 0.16, TIMBER, 0.05);
  for (const s of [-1, 1]) f.slab(Math.min(s * (half + 0.12), s * (half - 0.5)), Math.max(s * (half + 0.12), s * (half - 0.5)), 0.3, h, 0, 0.18, TIMBER, 0.05);
  for (const [v, t] of vs) f.slab(-half, half, v, v + t, 0, 0.12, TIMBER, 0.04);
  for (const [a, b] of skip ? [[-half - 0.2, skip[0] - 0.4], [skip[1] + 0.4, half + 0.2]] : [[-half - 0.2, half + 0.2]]) f.slab(a, b, 0, 0.35, 0, 0.3, STONE, 0.08);
}
/** Rodapé de tábuas em pé sob a treliça. */
function lambri(f: Face, a: number, b: number, v0: number, v1: number, s: Skin) {
  const n = Math.max(2, Math.round((b - a) / 0.85));
  for (let i = 0; i < n; i++) f.slab(a + ((b - a) * i) / n + 0.02, a + ((b - a) * (i + 1)) / n - 0.02, v0, v1, 0, 0.09, s, 0.03);
}
/** Pontas dos caibros sob o beiral. */
const caibros = (f: Face, half: number, v: number, out: number, s = TIMBER) => steps(-half + 0.3, half - 0.3, Math.round(half / 0.62)).forEach((u) => f.slab(u - 0.11, u + 0.11, v, v + 0.26, 0, out, s, 0.03));

/** Cumeeira de telhas empilhadas com o remate (`onigawara`) nas pontas. */
function cumeeira(o: Obra, X: number, y: number) {
  const s = KAWARA.skin;
  o.block(-X, X, y - 0.5, y + 0.02, -0.52, 0.52, { ...s, color: '#c4c4c4' });
  o.block(-X - 0.05, X + 0.05, y + 0.02, y + 0.2, -0.62, 0.62, { ...s, color: '#9c9c9c' }, 1);
  o.block(-X, X, y + 0.2, y + 0.42, -0.42, 0.42, { ...s, color: '#c4c4c4' }, 0.8);
  o.tube([-X - 0.1, y + 0.5, 0], [X + 0.1, y + 0.5, 0], 0.3, 0.3, 7, s);
  for (const e of [-1, 1]) {
    const x = e * (X + 0.22);
    o.block(x - 0.2, x + 0.2, y - 0.55, y + 0.95, -0.6, 0.6, { ...s, color: '#9c9c9c' }, 0.8);
    o.block(x - 0.16, x + 0.16, y + 0.95, y + 1.3, -0.3, 0.3, { ...s, color: '#a8a8a8' }, 0.9);
    for (const z of [-0.72, 0.72]) o.tube([x - 0.18, y - 0.3, z], [x + 0.18, y - 0.3, z], 0.32, 0.32, 7, { ...s, color: '#9c9c9c' });
  }
}

type Coberta = 'kirizuma' | 'irimoya' | 'kayabuki';
/** O telhado de cada casa; devolve a altura da cumeeira. */
function telhado(o: Obra, style: Coberta, w: number, h: number, d: number) {
  if (style === 'kayabuki') {
    // Colmo de quatro águas, grosso, com a cumeeira de casca presa por paus cruzados.
    const x = Math.max(1.4, w * 0.3), top = h + 7.6, t = { ...palha(THATCH, 1), pitch: w > 20 ? 0.7 : 0.64 };
    quatroAguas(o, t, [w / 2 + 1.7, d / 2 + 1.7, h - 1.15], [x, 0.35, top]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) o.tube([sx * (w / 2 + 1.55), h - 0.55, sz * (d / 2 + 1.55)], [sx * x, top + 0.2, sz * 0.35], 0.62, 0.55, 6, THATCH);
    o.block(-x - 0.7, x + 0.7, top + 0.1, top + 1.15, -1.05, 1.05, { color: '#7d6c4a' }, 0.75);
    for (const u of steps(-x, x, Math.max(2, Math.round(x / 1.1)))) for (const e of [-1, 1]) o.tube([u + e * 0.12, top - 0.7, e * 1.5], [u + e * 0.12, top + 1.95, -e * 0.55], 0.15, 0.12, 5, { color: '#5c4c36' });
    o.tube([-x - 0.9, top + 1.3, 0], [x + 0.9, top + 1.3, 0], 0.17, 0.17, 6, BAMBOO);
    return top + 1.5;
  }
  if (style === 'irimoya') {
    const X = w * 0.31, Z = d * 0.25, y = h + 1.75, top = h + 5.2;
    quatroAguas(o, KAWARA, [w / 2 + 2, d / 2 + 2, h - 0.5], [w / 2 - 0.4, d / 2 - 0.4, h + 0.55]);
    quatroAguas(o, KAWARA, [w / 2 - 0.4, d / 2 - 0.4, h + 0.55], [X, Z, y]);
    duasAguas(o, KAWARA, X + 0.75, Z + 0.35, y - 0.2, top);
    for (const e of [-1, 1]) {
      // A empena de reboco, com a tábua e o pendente.
      const x = e * (X + 0.05), g = (z: number, v: number, n = 0): P3 => [x + e * n, v, -e * z];
      o.quad(g(-Z, y), g(Z, y), g(0, top - 0.2), g(-Z, y), PLASTER, 0.8, 1);
      for (const s of [-1, 1]) o.quad(...(s > 0 ? ([g(Z + 0.3, y - 0.15, 0.55), g(0, top + 0.05, 0.55), g(0, top - 0.5, 0.55), g(Z - 0.35, y - 0.15, 0.55)] as const) : ([g(-Z + 0.35, y - 0.15, 0.55), g(0, top - 0.5, 0.55), g(0, top + 0.05, 0.55), g(-Z - 0.3, y - 0.15, 0.55)] as const)), TIMBER);
      o.block(x + e * 0.5 - 0.08, x + e * 0.5 + 0.08, top - 1.3, top - 0.35, -0.28, 0.28, TIMBER);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      o.tube([sx * (w / 2 + 2), h - 0.2, sz * (d / 2 + 2)], [sx * (w / 2 - 0.4), h + 0.8, sz * (d / 2 - 0.4)], 0.34, 0.34, 6, KAWARA.skin);
      o.tube([sx * (w / 2 - 0.4), h + 0.8, sz * (d / 2 - 0.4)], [sx * X, y + 0.2, sz * Z], 0.34, 0.34, 6, KAWARA.skin);
    }
    cumeeira(o, X + 0.8, top + 0.35);
    return top + 0.8;
  }
  // Duas águas levemente côncavas: a de baixo, do beiral, é mais deitada.
  const rise = d * 0.32 + 1.2, X = w / 2 + 0.95, z = d / 2 - 0.9, y = h + 0.95, top = h + rise + 0.15;
  for (const s of [1, -1]) {
    agua(o, KAWARA, [-s * X, h - 0.55, s * (d / 2 + 1.95)], [s * X, h - 0.55, s * (d / 2 + 1.95)], [0, y - h + 0.55, -s * 2.85]);
    agua(o, KAWARA, [-s * X, y, s * z], [s * X, y, s * z], [0, top - y, -s * z]);
  }
  cumeeira(o, X, top + 0.4);
  return top + 0.9;
}
/** A empena da machiya: a tábua do beiral, as vigas à vista e o pendente. */
function gable(f: Face, half: number, h: number) {
  const top = h + half * 0.64 + 1.1;
  for (const e of [-1, 1]) f.plate([[e * (half + 1.9), h - 0.75], [e * (half - 0.9), h + 0.7], [0, top], [0, top - 0.6], [e * (half - 0.8), h + 0.1], [e * (half + 1.7), h - 1.15]], 0.55, 0.92, TIMBER);
  f.slab(-0.3, 0.3, top - 1.5, top - 0.5, 0.5, 0.98, TIMBER, 0.12);
  f.slab(-half, half, h - 0.2, h + 0.15, 0, 0.16, TIMBER, 0.04);
  f.slab(-half * 0.55, half * 0.55, h + 2, h + 2.26, 0, 0.14, TIMBER, 0.04);
  for (const u of [-half * 0.4, 0, half * 0.4]) f.slab(u - 0.16, u + 0.16, h + 0.15, h + (u ? 2 : top - h - 0.9), 0, 0.12, TIMBER, 0.04);
}

/** A casa de esteios: de um andar ou dois, com telha ou colmo; sem `noren` é a de lavrador. */
function machiya(o: Obra, L: Look, w: number, h: number, d: number, style: Coberta) {
  const two = h > 13, low = two ? 7.2 : h, farm = !L.noren, cols = w > 20 ? [-9.4, -4.9, 4.9, 9.4] : w > 16 ? [-5.5, 5.5] : w > 13 ? [-4.5, 4.5] : [-3.9, 3.9];
  const ww = w > 20 ? 3.7 : w > 16 ? 4.6 : w > 13 ? 3.9 : 3, head = Math.min(6, low - 1.6), tiled = style === 'kirizuma', sill = farm ? 1.7 : 2.1;
  const door = vao(0, 0.35, head, w > 13 ? 3.1 : 2.8);
  const shell = (side: Lado) => (side === 'frente' ? [...cols.map((u) => vao(u, sill, head, ww)), door] : side === 'fundo' ? cols.map((u) => vao(u, 2.8, head, ww * 0.7)) : [vao(0, 2.8, head, 2.7)]);
  corpo(o, { w, d, h: low, wall: L.wall, eave: two ? 0.3 : 1.7, rise: two || !tiled ? 0 : d * 0.32 + 1 }, shell, (f, side, half, holes) => {
    const front = side === 'frente';
    const posts = side === 'lado' ? [-half / 2, half / 2] : [...new Set(cols.flatMap((u) => [u - ww / 2 - 0.3, u + ww / 2 + 0.3]))].filter((u) => Math.abs(u) < half - 0.7);
    frame(f, half, low, front ? posts : posts.filter((_, i) => i % 2 === 0 || side === 'lado'), [[head + 0.05, 0.42], [low - 0.5, 0.5]], front ? door : undefined);
    if (!two) (side === 'lado' ? tiled && gable(f, half, h) : caibros(f, half, h - 0.75, 1.5));
    for (const v of holes) {
      if (v === holes[holes.length - 1] && front) continue;
      if (front) {
        koshi(f, L, v, Math.round((v[1] - v[0]) * 2.6), farm ? TIMBER : L.lattice, farm ? 0 : 0.2);
        lambri(f, v[0], v[1], 0.35, v[2] - 0.05, farm ? L.wall : TIMBER);
      } else moldura(f, v, 0.2, TIMBER, 0.14), caixilho(f, v, L.glass, TIMBER, 4, 4);
      f.slab(v[0] - 0.15, v[1] + 0.15, v[2] - 0.2, v[2] + 0.02, 0, 0.3, TIMBER, 0.04);
    }
    if (!front) {
      // Tábuas escuras no pé da parede, contra a chuva.
      if (!L.pale || farm) return;
      return lambri(f, -half + 0.55, half - 0.55, 0.35, 2.4, TIMBER);
    }
    deslizante(f, L, door);
    f.slab(door[0] - 0.5, door[1] + 0.5, 0, 0.32, 0, 1.3, STONE, 0.09);
    if (L.noren) noren(f, L.noren, door[0] - 0.1, door[1] + 0.1, head + 0.05);
    // Varanda de tábua corrida, dos dois lados da entrada.
    else for (const [a, b] of [[-half + 0.2, door[0] - 0.7], [door[1] + 0.7, half - 0.2]]) {
      for (let i = 0; i < 4; i++) f.slab(a, b, 1.15, 1.38, 0.1 + i * 0.42, 0.49 + i * 0.42, DECK, 0.03);
      for (const u of [a + 0.3, (a + b) / 2, b - 0.3]) f.slab(u - 0.12, u + 0.12, 0, 1.15, 1.35, 1.6, TIMBER, 0.03);
    }
  });
  if (two) {
    // O andar de cima, baixo, de reboco com as janelas de fenda para a rua.
    corpo(o, { w: w - 0.1, d: d - 0.1, h: h - low, y: low, wall: (side) => (side === 'frente' ? PLASTER : L.wall), eave: 1.7, rise: tiled ? d * 0.32 + 1 : 0 }, (side) => (side === 'lado' ? [vao(0, 2.5, 5.4, 2.6)] : [-5.5, 0, 5.5].map((u) => vao(u, 2.6, 5.7, 3.3))), (f, side, half, holes) => {
      const top = h - low;
      for (const v of holes) {
        if (side !== 'frente') { moldura(f, v, 0.2, TIMBER, 0.14), caixilho(f, v, L.glass, TIMBER, 4, 4); continue; }
        f.pane(...v, -0.42, L.glass);
        for (const u of steps(v[0], v[1], 6).slice(1, -1)) f.bar(u - 0.13, u + 0.13, v[2], v[3], -0.42, -0.02, PLASTER);
        moldura(f, v, 0.24, L.lattice, 0.12);
      }
      frame(f, half, top, side === 'lado' ? [-half / 2, half / 2] : [-2.75, 2.75], [[top - 0.55, 0.5], [0.1, 0.4]]);
      if (side === 'lado') tiled && gable(f, half, top);
      else caibros(f, half, top - 0.75, 1.5);
    });
    // Alpendre de telha entre os andares, sobre mãos de madeira.
    agua(o, KAWARA, [-w / 2 - 0.6, low - 0.3, d / 2 + 2.5], [w / 2 + 0.6, low - 0.3, d / 2 + 2.5], [0, 1.35, -2.55]);
    o.block(-w / 2 - 0.5, w / 2 + 0.5, low + 0.95, low + 1.35, d / 2 - 0.1, d / 2 + 0.25, { ...KAWARA.skin, color: '#9c9c9c' }, 0.9);
    for (const u of steps(-w / 2 + 0.3, w / 2 - 0.3, 5)) {
      o.block(u - 0.13, u + 0.13, low - 0.55, low - 0.3, d / 2, d / 2 + 2.2, TIMBER);
      o.tube([u, low - 1.5, d / 2 + 0.05], [u, low - 0.45, d / 2 + 1.5], 0.12, 0.12, 5, TIMBER);
    }
  }
  if (L.noren) {
    // Lanterna de papel à porta e o balde de água contra incêndio.
    const x = door[1] + 0.75, z = d / 2 + 0.95;
    o.tube([x, head + 0.1, d / 2], [x, head + 0.1, z + 0.1], 0.05, 0.05, 4, TIMBER);
    vaso(o, x, head - 1.65, z, [[0.2, 0], [0.42, 0.25], [0.48, 0.75], [0.42, 1.25], [0.2, 1.5]], CREST, 8);
    vaso(o, x, head - 1.72, z, [[0.24, 0], [0.24, 0.12]], TIMBER, 8);
    vaso(o, -w / 2 + 1, 0, d / 2 + 0.9, [[0.45, 0], [0.55, 1], [0.5, 1.02], [0.45, 0.8]], DECK, 9);
  }
  return telhado(o, style, w, h, d);
}

/** O armazém de taipa: reboco grosso, rodapé de ladrilho em losangos de junta branca e portas de folha pesada. */
function kura(o: Obra, L: Look, w: number, h: number, d: number) {
  corpo(o, { w, d, h, wall: L.wall, eave: 1.2, rise: d * 0.32 + 1, deep: 0.8 }, (side) => (side === 'frente' ? [vao(-4.1, 4.6, 6.9, 1.9), vao(4.1, 4.6, 6.9, 1.9), vao(0, 0.35, 5.7, 2.6)] : [vao(0, 5, 7.3, 2)]), (f, side, half, holes) => {
    const front = side === 'frente', door = holes[2], top = 3.4;
    for (const [a, b] of front ? [[-half - 0.1, door[0] - 0.75], [door[1] + 0.75, half + 0.1]] : [[-half - 0.1, half + 0.1]]) {
      f.slab(a, b, 0.3, top, 0, 0.12, LIME, 0.05);
      const n = Math.round((b - a) / 1.02), p = (b - a) / n, q = (top - 0.45) / 3;
      for (let j = 0; j < 5; j++) for (let i = 0; i < n + (j % 2 ? 0 : 1); i++) {
        const u = a + (i + (j % 2 ? 0.5 : 0)) * p, v = 0.38 + (j * q) / 2 + q / 2, k = 0.42;
        const l = Math.max(a + 0.04, u - p * k), r = Math.min(b - 0.04, u + p * k);
        // Na ponta do rodapé o losango sai pela metade.
        f.plate([[u, v - q * k], ...(r > u ? [[r, v] as P2] : []), [u, v + q * k], ...(l < u ? [[l, v] as P2] : [])], 0.1, 0.17, SLATE);
      }
      f.slab(a - 0.05, b + 0.05, 0, 0.3, 0, 0.3, STONE, 0.08);
      f.slab(a, b, top, top + 0.22, 0, 0.2, LIME, 0.06);
    }
    for (const v of holes) {
      if (front && v === door) continue;
      moldura(f, v, 0.42, LIME, 0.2, false, -0.8);
      caixilho(f, v, L.glass, IRONWOOD, 4, 2, { deep: 0.65 });
      for (const e of [-1, 1]) if (!front || e * v[0] > 0) folha(f, e < 0 ? [v[0] - 1.45, v[0] - 0.5, v[2] - 0.1, v[3] + 0.1] : [v[1] + 0.5, v[1] + 1.45, v[2] - 0.1, v[3] + 0.1], 0.02, LIME, 'almofada', LIME, 1);
    }
    f.slab(-half - 0.12, half + 0.12, h - 0.9, h - 0.45, 0, 0.4, LIME, 0.12);
    f.slab(-half - 0.2, half + 0.2, h - 0.45, h, 0, 0.75, LIME, 0.12);
    if (side === 'lado') {
      const peak = h + half * 0.64 + 0.8;
      for (const e of [-1, 1]) f.plate([[e * (half + 1.7), h - 0.7], [e * (half - 0.9), h + 0.7], [0, peak], [0, peak - 0.7], [e * (half - 0.7), h], [e * (half + 1.4), h - 1.2]], 0.3, 0.8, LIME);
      return;
    }
    if (!front) return;
    moldura(f, door, 0.5, LIME, 0.28, true, -0.8);
    porta(f, door, IRONWOOD, 'tabua', { two: true, alt: { color: '#2b2a2c' }, step: STONE });
  });
  // A aba de telha sobre a porta.
  agua(o, KAWARA, [-2.9, 6.6, d / 2 + 1.7], [2.9, 6.6, d / 2 + 1.7], [0, 0.85, -1.7]);
  for (const u of [-2.4, 2.4]) o.tube([u, 5.6, d / 2 + 0.1], [u, 6.6, d / 2 + 1.3], 0.13, 0.13, 5, TIMBER);
  return telhado(o, 'kirizuma', w, h, d);
}
const IRONWOOD: Skin = { color: '#3a2f28' };

/** A casa do tipo `k` na forma da rua, ou nada se o Oriente não a desenha. */
export function edoHouse(k: HouseKind, win: string) {
  if (k.trimStyle !== 'machiya' || (k.roof !== 'kirizuma' && k.roof !== 'irimoya' && k.roof !== 'kayabuki')) return null;
  const farm = !k.trim, size = { cottage: [14, 11, 12], sobrado: [17, 15, 12], long: [24, 8.5, 11], cube: [12, 10, 12] }[k.body as string];
  if (!size) return null;
  const [w, h, d] = size, o = new Obra();
  const L: Look = { wall: { color: k.tone ?? '#ffffff', tint: 1 }, lattice: { color: k.trim ?? '#5a4632' }, glass: { color: win, glow: k.bright ?? 1 }, noren: farm ? null : { color: k.body === 'long' ? '#8a3a2c' : '#2f4f7a' }, pale: k.roof !== 'kirizuma' };
  const ridge = k.body === 'cube' && !farm ? kura(o, L, w, h, d) : machiya(o, L, w, h, d, k.roof);
  return o.build(k.scale, ridge);
}
