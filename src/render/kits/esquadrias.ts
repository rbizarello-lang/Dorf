import { type Face, type Obra, type P2, type P3, type Skin, steps } from './fachada';

/**
 * O que as casas da rua dos vários temas têm em comum, montado com a oficina de `fachada.ts`: o corpo com os vãos, molduras, caixilhos,
 * folhas de janela, portas, tábuas, beirais e as águas de telhado. Cada tema (`casas*.ts`) escolhe as peças, as medidas e as cores.
 * Medidas em centésimos.
 */
/** Vão retangular na régua da fachada: de `u0` a `u1`, de `v0` a `v1`. */
export type Vao = readonly [number, number, number, number];
export type Lado = 'frente' | 'fundo' | 'lado';

export const IRON: Skin = { color: '#2b2a2c' };
export const rect = (u0: number, u1: number, v0: number, v1: number): P2[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
/** Vão de `w` por `v1 - v0` com o meio em `u`. */
export const vao = (u: number, v0: number, v1: number, w: number): Vao => [u - w / 2, u + w / 2, v0, v1];
/** Sorteio fixo, de 0 a 1, pelo lugar da peça: a mesma casa sai sempre igual. */
export const dado = (i: number, j = 0) => Math.abs((Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1);

/** A cor `c` escurecida ou clareada por `k`. */
export const tom = (c: string, k: number) => `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`;

export interface Corpo {
  w: number;
  d: number;
  h: number;
  wall: Skin | ((side: Lado) => Skin);
  cx?: number;
  cz?: number;
  y?: number;
  sides?: readonly (-1 | 1)[];
  /** Quanto a empena sobe, para que lado ela olha e onde fica a cumeeira (fora do meio, na `saltbox`). */
  rise?: number;
  gable?: 'lado' | 'frente';
  ridge?: number;
  /** Balanço do beiral, que faz sombra no alto da parede. */
  eave?: number;
  deep?: number;
}

/** Um corpo da casa: as quatro paredes com a empena e os vãos de `vaos`; `draw` põe o resto em cada fachada. */
export function corpo(o: Obra, c: Corpo, vaos: (side: Lado, dir: number) => Vao[], draw: (f: Face, side: Lado, half: number, holes: Vao[], dir: number) => void) {
  const rise = c.rise ?? 0, top = c.h + rise;
  o.body(c.w, c.d, top + 2, (f, side, half, dir) => {
    const holes = vaos(side, dir), gabled = rise > 0 && (side === 'lado') === (c.gable !== 'frente'), peak = side === 'lado' ? -dir * (c.ridge ?? 0) : 0;
    const edge = (v: number): P2 => { const k = v <= c.h ? 1 : Math.max(0, (top - v) / rise); return [peak - (half + peak) * k, peak + (half - peak) * k]; };
    if (c.eave && !gabled) f.eave(c.h, c.eave);
    f.wall([...steps(-half, half, Math.ceil(half / 1.3)), peak], [0, 0.7, ...steps(2.2, c.h, Math.ceil((c.h - 2.2) / 2.4)), ...(gabled ? steps(c.h, top - 0.02, 6) : [])], edge, holes, c.deep ?? 0.5, typeof c.wall === 'function' ? c.wall(side) : c.wall);
    draw(f, side, half, holes, dir);
  }, c.cx, c.sides, c.cz, c.y);
}

/** Moldura de largura `t` em volta do vão, saliente `out`; `open` = sem a peça de baixo (porta). */
export function moldura(f: Face, [a, b, c, d]: Vao, t: number, s: Skin, out = 0.14, open = false, deep = -0.45) {
  if (open) f.band([[b + t, c], [b + t, d + t], [a - t, d + t], [a - t, c]], [[b, c], [b, d], [a, d], [a, c]], deep, out, s, false, 'ambas');
  else f.band(rect(a - t, b + t, c - t, d + t), rect(a, b, c, d), deep, out, s, true, 'ambas');
}

/** Caixilho recuado no vão: o quadro, o vidro e os pinázios (`nx` por `ny` vidros). `leaf` = o montante do meio é o encontro de duas folhas. */
export function caixilho(f: Face, [a, b, c, d]: Vao, glass: Skin, s: Skin, nx = 2, ny = 3, o: { deep?: number; t?: number; leaf?: boolean; thin?: number } = {}) {
  const deep = o.deep ?? 0.42, t = o.t ?? 0.18, k = o.thin ?? 0.035;
  f.band(rect(a, b, c, d), rect(a + t, b - t, c + t, d - t), -deep - 0.04, -deep + 0.2, s);
  f.pane(a + t / 2, b - t / 2, c + t / 2, d - t / 2, -deep, glass);
  for (let i = 1; i < nx; i++) {
    const u = a + t + ((b - a - 2 * t) * i) / nx, w = o.leaf && i * 2 === nx ? 0.1 : k;
    f.bar(u - w, u + w, c + t, d - t, -deep, -deep + (w > k ? 0.17 : 0.09), s);
  }
  for (let i = 1; i < ny; i++) {
    const v = c + t + ((d - c - 2 * t) * i) / ny;
    f.bar(a + t, b - t, v - k, v + k, -deep, -deep + 0.09, s);
  }
}

/** Peitoril sob o vão. */
export const peitoril = (f: Face, [a, b, c]: Vao, s: Skin, side = 0.25, out = 0.32, h = 0.28) => f.slab(a - side, b + side, c - h, c + 0.02, -0.3, out, s);

/** Folha de madeira num retângulo da fachada: de tábuas com travessas, de almofadas ou de ripas (veneziana). */
export function folha(f: Face, [a, b, c, d]: Vao, n0: number, s: Skin, kind: 'tabua' | 'almofada' | 'ripas', alt: Skin = s, rows = 2) {
  const w = b - a, h = d - c;
  if (kind === 'tabua') {
    const n = Math.max(2, Math.round(w / 0.55));
    for (let i = 0; i < n; i++) f.slab(a + (w * i) / n + 0.012, a + (w * (i + 1)) / n - 0.012, c, d, n0, n0 + 0.13 - (i % 2) * 0.03, s, 0.03);
    for (const t of [0.14, 0.78]) f.slab(a + 0.04, b - 0.04, c + h * t, c + h * t + 0.2, n0 + 0.1, n0 + 0.2, alt, 0.03);
    return;
  }
  f.slab(a, b, c, d, n0, n0 + 0.12, s, 0.03);
  const m = Math.min(0.16, w * 0.16);
  if (kind === 'almofada') for (let i = 0; i < rows; i++) f.slab(a + m, b - m, c + m + ((h - m) * i) / rows, c + ((h - m) * (i + 1)) / rows, n0 + 0.08, n0 + 0.19, alt, 0.06);
  else {
    const n = Math.round((h - 2 * m) / 0.26);
    for (let i = 0; i < n; i++) f.bar(a + m, b - m, c + m + ((h - 2 * m) * (i + 0.12)) / n, c + m + ((h - 2 * m) * (i + 0.72)) / n, n0 + 0.1, n0 + 0.17, alt);
  }
}
/** As duas folhas da janela abertas contra a parede. */
export function persianas(f: Face, [a, b, c, d]: Vao, s: Skin, kind: 'tabua' | 'almofada' | 'ripas', o: { alt?: Skin; gap?: number; leaves?: readonly number[]; k?: number } = {}) {
  const w = (b - a) * (o.k ?? 0.5), g = o.gap ?? 0.1;
  for (const e of o.leaves ?? [-1, 1]) folha(f, e < 0 ? [a - g - w, a - g, c, d] : [b + g, b + g + w, c, d], 0.02, s, kind, o.alt);
}
/** Porta no vão, de uma ou duas folhas, com a soleira. */
export function porta(f: Face, [a, b, c, d]: Vao, s: Skin, kind: 'tabua' | 'almofada', o: { alt?: Skin; two?: boolean; step?: Skin; rows?: number; knob?: Skin } = {}) {
  const m = (a + b) / 2;
  for (const q of o.two ? ([[a, m - 0.025, c, d], [m + 0.025, b, c, d]] as const) : ([[a, b, c, d]] as const)) {
    if (kind === 'tabua' || o.two) folha(f, q, -0.46, s, kind, o.alt ?? s, o.rows ?? 3);
    else {
      // Folha larga: almofadas aos pares.
      f.slab(a, b, c, d, -0.46, -0.34, s, 0.02);
      const n = o.rows ?? 3, h = d - c;
      for (const e of [-1, 1]) for (let i = 0; i < n; i++) f.slab(m + e * (b - a) * 0.23 - (b - a) * 0.17, m + e * (b - a) * 0.23 + (b - a) * 0.17, c + 0.18 + ((h - 0.18) * i) / n, c + ((h - 0.18) * (i + 1)) / n, -0.38, -0.26, o.alt ?? s, 0.07);
    }
  }
  f.slab((o.two ? m + 0.1 : b - 0.42), (o.two ? m + 0.24 : b - 0.28), c + (d - c) * 0.42, c + (d - c) * 0.5, -0.36, -0.14, o.knob ?? IRON, 0.03);
  if (o.step) f.slab(a - 0.45, b + 0.45, 0, Math.max(0.24, c), 0, 1.2, o.step, 0.05);
}

/** Fiadas de tronco de uma fachada até a altura `top` (e pela empena), interrompidas nos vãos; `shift` desencontra as fachadas vizinhas. */
export function troncos(f: Face, logs: readonly Skin[], half: number, h: number, rise: number, holes: readonly Vao[], shift: number) {
  const t = 1.02;
  for (let i = 0, v = 0.45 + shift * t * 0.5; v < h + rise - 0.8; i++, v += t) {
    const b = Math.min(v + t - 0.03, h + rise), over = v + t <= h + 0.2;
    const e = over ? half + 0.78 : (half * (h + rise - b)) / rise - 0.1;
    if (e < 0.6) break;
    let u = -e;
    const s = logs[Math.floor(dado(i, shift + half) * logs.length)];
    for (const [a, q] of [...holes.filter((o) => o[2] < b - 0.1 && o[3] > v + 0.1).sort((p, q) => p[0] - q[0]).map((o) => [o[0], o[1]]), [e, e]]) {
      if (a - u > 0.3) f.slab(u, a, v, b, -0.1, 0.42, s, 0.3);
      u = q;
    }
  }
}
/** Pedras do alicerce, desiguais. */
export function alicerce(f: Face, half: number, s: Skin, skip?: Vao) {
  for (let u = -half - 0.2, i = 0; u < half + 0.1; i++) {
    const e = Math.min(half + 0.2, u + 1 + dado(i, half) * 1.1);
    if (!skip || e < skip[0] - 0.4 || u > skip[1] + 0.4) f.slab(u + 0.03, e - 0.03, 0, 0.42 + dado(i, 2) * 0.12, 0, 0.35 + dado(i, 4) * 0.2, s, 0.12);
    u = e;
  }
}

/** Tábuas em pé com o mata-junta, cantoneiras e o soco. */
export function boards(f: Face, wall: Skin, trim: Skin, sock: Skin, half: number, h: number, holes: readonly Vao[]) {
  for (let u = -half + 1.15; u < half - 0.6; u += 1.15) {
    const cut = holes.filter(([a, b]) => u > a - 0.35 && u < b + 0.35);
    let v = 0.7;
    for (const [, , a, b] of [...cut].sort((p, q) => p[2] - q[2])) {
      if (a - 0.35 > v) f.bar(u - 0.09, u + 0.09, v, a - 0.35, 0, 0.1, wall);
      v = b + 0.35;
    }
    if (v < h - 0.6) f.bar(u - 0.09, u + 0.09, v, h - 0.6, 0, 0.1, wall);
  }
  for (const s of [-1, 1]) f.slab(Math.min(s * (half + 0.2), s * (half - 0.7)), Math.max(s * (half + 0.2), s * (half - 0.7)), 0.7, h, 0, 0.2, trim, 0.06);
  f.slab(-half - 0.15, half + 0.15, 0, 0.7, 0, 0.18, sock);
  f.slab(-half - 0.1, half + 0.1, h - 0.7, h, 0, 0.24, trim, 0.06);
}
/** O mata-junta das tábuas em pé na empena, até a água do telhado; `free(u)` = onde a tábua recomeça por cima de um vão. */
export function gableBoards(f: Face, wall: Skin, half: number, h: number, rise: number, free: (u: number) => number) {
  for (let u = -half + 1.15; u < half - 0.6; u += 1.15) {
    const v1 = h + ((half - Math.abs(u)) * rise) / half - 0.5, v0 = free(u);
    if (v1 > v0 + 0.3) f.bar(u - 0.09, u + 0.09, v0, v1, 0, 0.1, wall);
  }
}
/** As duas tábuas do beiral da empena, do canto (`half` + `over`, `low`) à cumeeira. */
export function empena(f: Face, half: number, low: number, top: number, over: number, t: number, out: number, s: Skin, peak = 0) {
  for (const e of [-1, 1]) f.plate([[e * (half + over), low], [peak, top], [peak, top - t], [e * (half + over) - e * t * 0.95, low]], 0, out, s);
}

// ---------------------------------------------------------------- telhados

/** A cara de uma água: fiadas por medida, colunas por medida, espessura da borda e a onda ao longo da fiada. */
export interface Telha { row: number; pitch: number; cols: number; lip: number; wave: (i: number, row: number) => number; skin: Skin; thick?: number }
const onda = (l: readonly number[]) => (i: number) => l[i % l.length];
/** Telha de barro de capa e canal; telha japonesa de forno; tabuinha de madeira; capim. */
export const CANAL: Telha = { row: 1.55, pitch: 1.12, cols: 3, lip: 0.2, wave: onda([-0.08, 0.26, 0.26]), skin: { color: '#ffffff', tint: 1 } };
export const KAWARA: Telha = { row: 1.2, pitch: 1.24, cols: 3, lip: 0.2, wave: onda([0.2, -0.08, -0.04]), skin: { color: '#ffffff', tint: 1 } };
export const TABUINHA: Telha = { row: 1.15, pitch: 1, cols: 1, lip: 0.2, wave: (i, r) => dado(i, r) * 0.13, skin: { color: '#ffffff', tint: 1 } };
export const palha = (skin: Skin, thick: number): Telha => ({ row: 0.95, pitch: 0.64, cols: 1, lip: 0.07, wave: (i, r) => dado(i, r) * 0.15, skin, thick });

/** Uma água de `e0` a `e1` (vista de fora, da esquerda para a direita) subindo `up`, com a telha `t`. */
export function agua(o: Obra, t: Telha, e0: P3, e1: P3, up: P3, hip: P2 = [0, 0]) {
  const long = Math.hypot(e1[0] - e0[0], e1[1] - e0[1], e1[2] - e0[2]);
  o.slope(e0, e1, up, Math.max(1, Math.round(Math.hypot(...up) / t.row)), Math.max(1, Math.round(long / t.pitch)) * t.cols, t.lip, t.wave, t.skin, t.thick, hip);
}
/** Telhado de duas águas com a cumeeira ao comprido (`x`) ou para a rua (`z`): meio comprimento `X` e `Z` do beiral em `y`, cumeeira em `top`. */
export function duasAguas(o: Obra, t: Telha, X: number, Z: number, y: number, top: number, p: { cx?: number; cz?: number; along?: 'x' | 'z'; ridge?: number } = {}) {
  const x = p.cx ?? 0, z = p.cz ?? 0, r = p.ridge ?? 0;
  for (const s of [1, -1]) {
    if (p.along === 'z') agua(o, t, [x + s * X, y, z + s * Z], [x + s * X, y, z - s * Z], [-s * X, top - y, 0]);
    else agua(o, t, [x - s * X, y, z + s * Z], [x + s * X, y, z + s * Z], [0, top - y, r - s * Z]);
  }
}
/** Quatro águas entre dois retângulos (o de cima pode ser uma linha): telhado de tacaniça, saia ou contrafeito. */
export function quatroAguas(o: Obra, t: Telha, [X, Z, y]: P3, [x, z, top]: P3, cx = 0) {
  for (const s of [1, -1]) {
    agua(o, t, [cx - s * X, y, s * Z], [cx + s * X, y, s * Z], [0, top - y, -s * (Z - z)], [(X - x) / (2 * X), (X - x) / (2 * X)]);
    agua(o, t, [cx + s * X, y, s * Z], [cx + s * X, y, -s * Z], [-s * (X - x), top - y, 0], [(Z - z) / (2 * Z), (Z - z) / (2 * Z)]);
  }
}
/** Fiada de capas de `a` a `b`, cada uma por cima da seguinte (cumeeira, espigão). */
export function capas(o: Obra, a: P3, b: P3, r: number, s: Skin, each = 1.5, seg = 7) {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / each));
  const at = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < n; i++) o.tube(at(i / n), at(Math.min(1, (i + 1.1) / n)), r, r * 0.83, seg, s);
}

/** Chaminé de alvenaria com a cinta e o chapéu. */
export function chamine(o: Obra, x: number, z: number, y0: number, y1: number, w: number, d: number, wall: Skin, cap: Skin) {
  o.block(x - w, x + w, y0, y1, z - d, z + d, wall);
  o.block(x - w - 0.12, x + w + 0.12, y1 - 0.75, y1 - 0.45, z - d - 0.12, z + d + 0.12, wall, 1);
  o.block(x - w - 0.2, x + w + 0.2, y1, y1 + 0.35, z - d - 0.2, z + d + 0.2, cap, 0.9);
}
/** Chaminé de pedra com a laje sobre quatro pés. */
export function pedra(o: Obra, x: number, z: number, y0: number, y1: number, w = 1.05) {
  for (let y = y0, i = 0; y < y1 - 0.01; i++) {
    const e = Math.min(y1, y + 0.62), k = (dado(i, x) - 0.5) * 0.12;
    o.block(x - w - k, x + w + k, y, e, z - w + k, z + w - k, { color: ['#8a8781', '#96928a', '#7e7b76'][i % 3] }, 0.82);
    y = e;
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) o.block(x + a * w * 0.72 - 0.16, x + a * w * 0.72 + 0.16, y1, y1 + 0.55, z + b * w * 0.72 - 0.16, z + b * w * 0.72 + 0.16, { color: '#8a8781' }, 0.6);
  o.block(x - w - 0.4, x + w + 0.4, y1 + 0.55, y1 + 0.85, z - w - 0.4, z + w + 0.4, { color: '#5f5c57' }, 0.9);
}
/** Vaso, pote, talha: um perfil de [raio, altura] em volta do eixo (x, z). */
export function vaso(o: Obra, x: number, y: number, z: number, prof: readonly P2[], s: Skin, seg = 8) {
  for (let i = 0; i + 1 < prof.length; i++) {
    const [r0, y0] = prof[i], [r1, y1] = prof[i + 1];
    for (let k = 0; k < seg; k++) {
      const p = (r: number, h: number, j: number): P3 => [x + r * Math.cos((-j / seg) * Math.PI * 2), y + h, z + r * Math.sin((-j / seg) * Math.PI * 2)];
      o.quad(p(r0, y0, k), p(r0, y0, k + 1), p(r1, y1, k + 1), p(r1, y1, k), s, 0.72 + (0.3 * i) / prof.length, 0.72 + (0.3 * (i + 1)) / prof.length);
    }
  }
}
