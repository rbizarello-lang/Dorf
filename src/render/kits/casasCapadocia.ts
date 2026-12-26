import type { HouseKind } from '../../themes/types';
import { type Telha, type Vao, corpo, dado, duasAguas, folha, porta, quatroAguas, rect, tom, vao, vaso } from './esquadrias';
import { CHAMINE, PATIO, ROCHA } from './escavadas';
import { softenJob } from './escultura';
import { type Face, Obra, type P2, type P3, type Skin, arc, steps } from './fachada';

/**
 * As casas da Capadócia vistas da rua, com as medidas das do mapa (`escavadas.ts`): o morrote de tufo com a fachada talhada a prumo, a porta
 * em arco, as janelas de duas luzes, a cruz de ocre e o pombal; o conjunto de pátio com os dois registros de arcos cegos; a cela na chaminé
 * de fada; e a casa de cantaria com o portal de aduelas em duas cores e o terraço. A fachada é parede da oficina; o resto da rocha, anéis.
 */
const OCHRE: Skin = { color: '#a8442f' }, HOLE: Skin = { color: '#3a2a24' }, SILL: Skin = { color: '#bfa88c' }, WOOD: Skin = { color: '#6a4a34' }, CLAY = ['#b8683f', '#a8583a', '#c47a4c'];

interface Look { rock: Skin; cut: Skin; pale: Skin; door: Skin; dark: Skin; glass: Skin; paint: boolean }

/** Uma pedra de tufo: alturas `ys` com os raios `rx` e `rz`, cortada a prumo em `z = zf`. */
interface Rocha { ys: readonly number[]; rx: readonly number[]; k: number; zf: number; p: number; cx?: number; cz?: number; lean?: number; rough?: number }
/** `pts` = a volta por trás, da beira esquerda à direita da fachada; `front` = a frente, da direita à esquerda, onde não há mais fachada. */
interface Anel { y: number; pts: P3[]; front: P3[]; lo: number; hi: number; cut: boolean }
const FRENTE = 12;

/** Curva suave pelos pontos de `v`, em índice fracionário. */
function liso(v: readonly number[], t: number) {
  const i = Math.min(v.length - 2, Math.floor(t)), u = t - i, at = (j: number) => v[Math.max(0, Math.min(v.length - 1, j))], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}
/** Os anéis da pedra. Onde o plano da fachada corta, o anel vai de uma beira à outra por trás; acima dela, fecha pela frente. */
function aneis(r: Rocha, each: number, n: number): Anel[] {
  const last = r.ys.length - 1, top = r.ys[last], cx = r.cx ?? 0, cz = r.cz ?? 0, q = 2 / r.p, rough = r.rough ?? 0.012;
  const ponto = (t: number, a: number): P3 => {
    const y = Math.max(0, liso(r.ys, t)), rx = Math.max(0, liso(r.rx, t)), c = Math.cos(a), s = Math.sin(a), g = Math.min(1, rx / r.rx[0] + 0.2);
    // O mesmo desenho das do mapa: os lados incham e o alto pende para trás; de perto entram os sulcos da chuva.
    const f = 1 + 0.06 * Math.sin(3 * a + 1.3) + 0.035 * Math.sin(5 * a + t * 0.9) + rough * g * (Math.sin(17 * a + 1.7 * Math.sin(y * 0.6)) + 0.7 * Math.sin(y * 2.1 + 2 * Math.sin(4 * a)));
    return [cx + rx * Math.sign(c) * Math.abs(c) ** q * f, y, cz + rx * r.k * Math.sign(s) * Math.abs(s) ** q * f + (r.lean ?? 0) * (y / top) ** 2];
  };
  /** Os ângulos em que a pedra cruza o plano da fachada, ou nada acima dela. */
  const corte = (t: number): [number, number] | null => {
    const M = 120, passa = (a: number) => ponto(t, a)[2] >= r.zf, dentro = steps(0, Math.PI, M).filter(passa);
    if (!dentro.length) return null;
    const fina = (inn: number, out: number) => { for (let i = 0; i < 18; i++) { const m = (inn + out) / 2; if (passa(m)) inn = m; else out = m; } return inn; };
    return [fina(dentro[0], dentro[0] - Math.PI / M), fina(dentro.at(-1)!, dentro.at(-1)! + Math.PI / M)];
  };
  // O último nível da fachada entra na lista: dele para cima a pedra se fecha pela frente, a partir da mesma beira.
  let open = 0, shut = last;
  for (let i = 0; i < 26; i++) { const m = (open + shut) / 2; if (corte(m)) open = m; else shut = m; }
  const crest = corte(open)!, ts = [...steps(0, last - 0.02, Math.round(last / each)).filter((t) => Math.abs(t - open) > each * 0.3), open].sort((a, b) => a - b);
  // Os ângulos são os mesmos em toda altura e param na beira da fachada: a malha não torce onde ela se estreita.
  const volta = steps(crest[1], crest[0] + Math.PI * 2, n);
  return ts.map((t) => {
    const cut = t <= open, [a0, a1] = cut ? corte(t)! : crest, pts = volta.map((a) => ponto(t, Math.max(a1, Math.min(a0 + Math.PI * 2, a)))), front = t < open ? [] : steps(a0, a1, FRENTE).map((a) => ponto(t, a));
    if (cut) for (const l of [pts, front]) l.forEach((p, i) => { if (l === front || volta[i] <= a1 || volta[i] >= a0 + Math.PI * 2) l[i] = [p[0], p[1], r.zf]; });
    return { y: pts[0][1], pts, front, lo: pts[0][0], hi: pts[n][0], cut };
  });
}
/** Monta a pedra: a fachada (com os vãos de `holes` e o que `draw` puser) e o resto, tudo no lote da parede, para a rocha ser de uma cor só. */
function pedra(o: Obra, L: Look, r: Rocha, holes: Vao[], draw: (f: Face) => void, each = 0.4, n = 34) {
  const A = aneis(r, each, n), cx = r.cx ?? 0, face = A.filter((a) => a.cut), top = A[A.length - 1].y;
  const half = Math.max(...face.map((a) => Math.max(cx - a.lo, a.hi - cx))), crest = face[face.length - 1].y;
  const beira = (y: number): P2 => {
    let i = 1;
    while (i < face.length - 1 && face[i].y < y) i++;
    const p = face[i - 1], q = face[i], t = Math.max(0, Math.min(1, (y - p.y) / (q.y - p.y)));
    return [p.lo + (q.lo - p.lo) * t - cx, p.hi + (q.hi - p.hi) * t - cx];
  };
  o.body(half * 2, 0, crest + 2, (f, side) => {
    if (side !== 'frente') return;
    f.wall(steps(-half, half, Math.round(half * 1.1)), face.map((a) => a.y), beira, holes, 0.7, L.rock);
    draw(f);
  }, cx, [], r.zf);
  const tone = (a: Anel, j: number) => (0.8 + 0.24 * Math.min(1, a.y / top) + 0.035 * Math.sin(a.y * 2.4 + j * 0.3)) * (1 - 0.3 * Math.exp(-a.y / 1.1));
  o.part = 'wall';
  for (let i = 0; i + 1 < A.length; i++) {
    const a = A[i], b = A[i + 1];
    for (let j = 0; j < n; j++) {
      const p = a.pts[j], q = a.pts[j + 1], u = b.pts[j], v = b.pts[j + 1], same = (g: P3, h: P3) => Math.abs(g[0] - h[0]) + Math.abs(g[2] - h[2]) < 1e-6;
      if (!same(p, q)) o.quad(q, p, u, same(u, v) ? q : v, L.rock, tone(a, j), tone(b, j));
      else if (!same(u, v)) o.quad(p, u, v, p, L.rock, tone(a, j), tone(b, j));
    }
    if (a.front.length) for (let j = 0; j < FRENTE; j++) o.quad(a.front[j + 1], a.front[j], b.front[j], b.front[j + 1], L.rock, tone(a, j), tone(b, j));
  }
  // O fecho do alto.
  const z = A[A.length - 1], m: P3 = [z.pts.reduce((k, p) => k + p[0], 0) / z.pts.length, z.y + 0.05, z.pts.reduce((k, p) => k + p[2], 0) / z.pts.length];
  for (const l of [z.pts, z.front]) for (let j = 0; j + 1 < l.length; j++) o.quad(l[j + 1], l[j], m, l[j + 1], L.rock, 1.04);
}

/** Enche os cantos de um vão retangular até o arco, da frente (`n1`) a `n0`. */
function arco(f: Face, [a, b, , d]: Vao, rise: number, n0: number, n1: number, s: Skin, seg = 10) {
  const bow = arc(a, b, d - rise, rise, seg);
  f.band(bow.map(([u]): P2 => [u, d]), bow, n0, n1, s, false);
}
/** Faixa em arco em volta do vão, do pé ao pé. */
function aro(f: Face, [a, b, c, d]: Vao, rise: number, t: number, n0: number, n1: number, s: Skin, seg = 10, foot = c) {
  const inn = arc(a, b, d - rise, rise, seg), out = arc(a - t, b + t, d - rise, rise + t, seg);
  f.band([[b + t, foot], ...out, [a - t, foot]], [[b, foot], ...inn, [a, foot]], n0, n1, s, false, 'ambas');
}
/** Janela de duas luzes em arco, com a coluna no meio. */
function bifora(f: Face, L: Look, v: Vao, wall: Skin) {
  const [a, b, c, d] = v, m = (a + b) / 2, w = (b - a) / 2;
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? a : m + 0.13, x1 = s < 0 ? m - 0.13 : b, y = c + (d - c) * 0.5;
    f.pane(x0, x1, c, y, -0.5, L.glass), f.pane(x0, x1, y, d, -0.5, L.glass);
    arco(f, [x0, x1, c, d], w * 0.42, -0.5, -0.12, wall, 8);
    f.bar(x0, x1, y - 0.04, y + 0.04, -0.5, -0.42, WOOD), f.bar((x0 + x1) / 2 - 0.035, (x0 + x1) / 2 + 0.035, c, d - 0.2, -0.5, -0.42, WOOD);
  }
  f.slab(m - 0.13, m + 0.13, c, d, -0.5, -0.1, L.pale, 0.05);
  f.slab(m - 0.24, m + 0.24, d - w * 0.62, d - w * 0.42, -0.5, -0.04, L.pale, 0.05);
  f.slab(m - 0.22, m + 0.22, c, c + 0.18, -0.5, -0.05, L.pale, 0.04);
  f.slab(a - 0.2, b + 0.2, c - 0.24, c, -0.2, 0.2, L.pale, 0.06);
  if (L.paint) aro(f, v, w * 0.5, 0.2, 0, 0.04, OCHRE, 10, c);
}
/** Arco cego escavado na rocha: fundo mais escuro, a aresta em ferradura e, às vezes, a pintura. */
function nicho(f: Face, L: Look, v: Vao) {
  f.plate(rect(v[0], v[1], v[2], v[3]), -0.72, -0.45, L.cut);
  arco(f, v, (v[1] - v[0]) / 2 - 0.02, -0.45, 0, L.rock, 9);
  const y = v[3] - (v[1] - v[0]) / 2;
  for (const [a, b] of [[v[0] - 0.12, v[0] + 0.16], [v[1] - 0.16, v[1] + 0.12]]) f.slab(a, b, y - 0.14, y + 0.08, -0.3, 0.1, L.pale, 0.04);
}
/** Porta em arco funda, com a folha de tábuas e o aro pintado (ou o vão cru da primeira era). */
function portal(f: Face, L: Look, v: Vao, rise: number, two = false) {
  if (L.paint) {
    porta(f, v, L.door, 'tabua', { alt: L.dark, two });
    aro(f, v, rise, 0.42, 0, 0.06, OCHRE, 12);
    aro(f, [v[0] - 0.58, v[1] + 0.58, v[2], v[3] + 0.58], rise + 0.58, 0.12, 0, 0.05, OCHRE, 12);
  } else {
    // Sem porta: uma esteira pendurada no escuro.
    f.plate(rect(...v), -0.72, -0.66, HOLE);
    f.slab(v[0] + 0.1, v[1] - 0.5, v[2] + 1.1, v[3], -0.5, -0.4, { color: '#a08a5e' }, 0.03);
    for (let y = v[2] + 1.4; y < v[3] - 0.2; y += 0.42) f.bar(v[0] + 0.1, v[1] - 0.5, y, y + 0.07, -0.42, -0.36, { color: '#7e6a44' });
  }
  arco(f, v, rise, -0.62, 0, L.rock, 12);
  f.slab(v[0] - 0.5, v[1] + 0.5, 0, v[2], 0, 1.4, SILL, 0.1);
}
/** Cruz de braços abertos dentro de um círculo. */
function cruz(f: Face, u: number, v: number, r: number) {
  const roda = (k: number) => steps(0, Math.PI * 2, 16).slice(0, 16).map((t): P2 => [u + k * Math.cos(t), v + k * Math.sin(t)]);
  f.band(roda(r), roda(r * 0.84), 0, 0.05, OCHRE);
  for (let i = 0; i < 4; i++) {
    const c = Math.cos((i * Math.PI) / 2), s = Math.sin((i * Math.PI) / 2), p = (a: number, b: number): P2 => [u + r * (a * c - b * s), v + r * (a * s + b * c)];
    f.plate([p(0.06, -0.08), p(0.7, -0.26), p(0.7, 0.26), p(0.06, 0.08)], 0, 0.06, OCHRE);
  }
}
/** Pombal: uma fileira de buracos com o poleiro, num quadro caiado e riscado. */
function pombal(f: Face, L: Look, u: number, v: number, n: number, rows: number) {
  const w = n * 0.42, h = rows * 0.62;
  f.band(rect(u - w - 0.35, u + w + 0.35, v - 0.3, v + h + 0.15), rect(u - w - 0.22, u + w + 0.22, v - 0.17, v + h + 0.02), 0, 0.05, OCHRE);
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const x = u - w + (i + 0.5) * 0.84, y = v + r * 0.62;
    f.plate([[x - 0.17, y], [x + 0.17, y], [x + 0.17, y + 0.26], [x + 0.08, y + 0.38], [x - 0.08, y + 0.38], [x - 0.17, y + 0.26]], 0, 0.03, HOLE);
    f.slab(x - 0.22, x + 0.22, y - 0.09, y, 0, 0.18, L.pale, 0.03);
  }
}
/** Faixa pintada de triângulos, como nas igrejas escavadas. */
function friso(f: Face, u0: number, u1: number, v: number, h: number) {
  for (const y of [v, v + h - 0.09]) f.bar(u0, u1, y, y + 0.09, 0, 0.05, OCHRE);
  const n = Math.round((u1 - u0) / 0.62), k = (u1 - u0) / n;
  for (let i = 0; i < n; i++) f.plate([[u0 + k * i + 0.04, v + 0.13], [u0 + k * (i + 1) - 0.04, v + 0.13], [u0 + k * (i + 0.5), v + h - 0.13]], 0, 0.045, OCHRE);
}
/** Talhas de barro, no lote do telhado: na rocha ele não tem mais nada. */
function talhas(o: Obra, spots: readonly (readonly [number, number, number])[], y = 0) {
  o.part = 'roof';
  spots.forEach(([x, z, k], i) => vaso(o, x, y, z, ([[0.24, 0], [0.55, 0.55], [0.6, 0.95], [0.34, 1.5], [0.26, 1.62], [0.36, 1.78], [0.24, 1.76], [0.2, 1.4]] as const).map(([r, h]): P2 => [r * k, h * k]), { color: CLAY[i % 3] }, 10));
}

/** O morrote com a fachada talhada. */
function rocha(o: Obra, L: Look) {
  const r: Rocha = { ys: ROCHA.ys.map((v) => v * 100), rx: ROCHA.rx.map((v) => v * 100), k: ROCHA.k, zf: ROCHA.zf * 100, p: 2.6, lean: -1.2 };
  const door = vao(0, 0.35, 5.1, 2.4), wins = L.paint ? [vao(-3.7, 4.2, 6.5, 1.9), vao(3.7, 4.2, 6.5, 1.9)] : [vao(3.5, 4.2, 6.4, 1.8)];
  pedra(o, L, r, [door, ...wins], (f) => {
    portal(f, L, door, 1.15);
    for (const v of wins) bifora(f, L, v, L.rock);
    if (!L.paint) return void f.plate(steps(0, Math.PI * 2, 8).slice(0, 8).map((t): P2 => [-3.2 + 0.45 * Math.cos(t), 5.2 + 0.45 * Math.sin(t)]), 0, 0.03, HOLE);
    cruz(f, 0, 7.05, 0.82);
    pombal(f, L, 0, 8.75, 5, 1);
    for (const s of [-1, 1]) f.slab(s * 5.6 - 0.55, s * 5.6 + 0.55, 0, 0.75, 0, 0.8, L.pale, 0.14);
  });
  talhas(o, [[2.5, 5.5, 0.85], [3.4, 5.15, 0.62], [-2.4, 5.2, 0.55]]);
  return ROCHA.ys.at(-1)! * 100;
}

/** O conjunto de pátio: a fachada de dois registros entre as alas. */
function patio(o: Obra, L: Look) {
  const r: Rocha = { ys: PATIO.ys.map((v) => v * 100), rx: PATIO.rx.map((v) => v * 100), k: PATIO.k, zf: PATIO.zf * 100, p: 3.4, lean: -1.2 };
  const door = vao(0, 0.3, 4.7, 2.5), low = [-4.6, -2.75, 2.75, 4.6].map((u) => vao(u, 0.8, 4.1, 1.35)), lit = [-4.2, 4.2].map((u) => vao(u, 6.1, 8.4, 1.8)), up = [-7.2, -2.1, 0, 2.1, 7.2].map((u) => vao(u, 6, 8.5, 1.45));
  pedra(o, L, r, [door, ...low, ...lit, ...up], (f) => {
    portal(f, L, door, 1.2, true);
    for (const v of [...low, ...up]) nicho(f, L, v);
    for (const v of lit) bifora(f, L, v, L.rock);
    f.slab(-9.6, 9.6, 5.05, 5.25, 0, 0.22, L.pale, 0.06);
    if (!L.paint) return;
    friso(f, -6.4, 6.4, 5.3, 0.5);
    cruz(f, 0, 9.55, 0.62);
    for (const s of [-1, 1]) pombal(f, L, s * 3.4, 9.35, 4, 1);
  }, 0.4, 38);
  for (const s of [-1, 1]) {
    const cx = s * 9.8, barn = vao(0, 0.15, 3.2, 1.7);
    pedra(o, L, { ys: [0, 3, 6, 7.8, 8.6], rx: [3.6, 3.4, 2.8, 1.8, 0], k: 1.12, zf: 8.1, p: 2.8, cx, cz: 5.2 }, [barn], (f) => {
      f.plate(rect(...barn), -0.72, -0.64, HOLE);
      folha(f, [barn[0], barn[1], 0.15, 1.9], -0.5, WOOD, 'tabua');
      arco(f, barn, 0.82, -0.62, 0, L.rock, 9);
      if (L.paint) aro(f, barn, 0.82, 0.22, 0, 0.05, OCHRE, 9);
      f.plate([[-0.22, 4.4], [0.22, 4.4], [0.22, 4.85], [0, 5.1], [-0.22, 4.85]], 0, 0.03, HOLE);
    }, 0.4, 22);
  }
  // O chão batido do pátio, o forno e as talhas.
  o.part = 'wall';
  o.block(-6.6, 6.6, 0, 0.16, 2.8, 8, { color: '#e4d6c0' }, 0.9);
  vaso(o, -4.6, 0.1, 6.2, [[0.95, 0], [0.9, 0.45], [0.62, 0.85], [0.3, 1], [0.24, 0.8]], { color: '#c4926a' }, 12);
  talhas(o, [[4.4, 4, 0.9], [5.2, 4.7, 0.7], [4.3, 5.1, 0.55]], 0.12);
  return PATIO.ys.at(-1)! * 100;
}

/** A cela na chaminé de fada, com o chapéu de basalto. */
function chamine(o: Obra, L: Look) {
  const R = CHAMINE.r * 100, H = CHAMINE.H * 100, prof: P2[] = [[1.14, 0], [1, 0.06], [0.9, 0.2], [0.8, 0.35], [0.7, 0.5], [0.58, 0.63], [0.5, 0.72], [0.42, CHAMINE.neck]];
  const neck = H * CHAMINE.neck, door = vao(0, 0.35, 4.4, 1.9), win = vao(0, 7.2, 8.9, 1.25);
  pedra(o, L, { ys: prof.map((p) => p[1] * H), rx: prof.map((p) => p[0] * R), k: 1, zf: 4.1, p: 2, rough: 0.02 }, [door, win], (f) => {
    portal(f, L, door, 0.92);
    bifora(f, L, win, L.rock);
    if (L.paint) cruz(f, 0, 6, 0.5);
  }, 0.3, 30);
  // As janelas dos lados: um quadro de pedra que aflora do fuste.
  corpo(o, { w: 6.7, d: 2, h: 2.7, y: 12.7, wall: L.rock, deep: 0.6 }, (side) => (side === 'lado' ? [vao(0, 0.45, 2.25, 1.3)] : []), (f, side, half, all) => {
    if (side !== 'lado') return;
    bifora(f, L, all[0], L.rock);
    f.slab(-half - 0.08, half + 0.08, 2.55, 2.8, 0, 0.14, L.pale, 0.05);
  });
  // Acima dela a rocha volta ao fuste numa rampa: sem isso o quadro acaba num degrau.
  o.part = 'wall';
  for (const s of [-1, 1]) {
    const e: P3[] = [[s * 3.36, 15.36, s], [s * 3.36, 15.36, -s], [s * 2.1, 17.3, -s * 0.8], [s * 2.1, 17.3, s * 0.8]], pe: P3[] = [[s * 1.9, 15.36, s], [s * 1.9, 15.36, -s]];
    o.quad(e[0], e[1], e[2], e[3], L.rock, 0.98, 1.02);
    o.quad(pe[0], e[0], e[3], pe[0], L.rock, 0.96, 1);
    o.quad(e[1], pe[1], e[2], e[1], L.rock, 0.96, 1);
  }
  o.part = 'roof';
  // O chapéu, tombado e lascado.
  const hat: P2[] = [[2.2, -0.5], [4, 0.05], [4.05, 0.75], [3.5, 1.5], [2.3, 2.7], [1.1, 3.35], [0, 3.5]], n = 16;
  const at = ([rr, y]: P2, j: number): P3 => { const a = (-j / n) * Math.PI * 2, k = rr * (1 + 0.07 * Math.sin(3 * a + 1) + 0.05 * Math.sin(7 * a + y)); return [k * Math.cos(a), neck + y - 0.1 + k * Math.cos(a) * 0.06, k * Math.sin(a)]; };
  for (let i = 0; i + 1 < hat.length; i++) for (let j = 0; j < n; j++) o.quad(at(hat[i], j), at(hat[i], (j + 1) % n), at(hat[i + 1], (j + 1) % n), at(hat[i + 1], j), { color: '#ffffff', tint: 1 }, 0.6 + i * 0.09, 0.69 + i * 0.09);
  talhas(o, [[2, 5, 0.6]]);
  return neck + 3.4;
}

/** A casa de cantaria: portal de aduelas em duas cores, janelas de duas luzes, a cimalha de tijolo e o terraço de beira de telha. */
function cantaria(o: Obra, L: Look, trim: Skin) {
  const w = 12, h = 10, d = 12, door = vao(0, 0.45, 5.6, 2.7), wall = L.rock, brick: Skin = { color: tom('#a8583a', 1.05) };
  corpo(o, { w, d, h, wall, eave: 0.9, deep: 0.6 }, (side) => (side === 'frente' ? [vao(-3.95, 3.1, 6.3, 2.1), vao(3.95, 3.1, 6.3, 2.1), door] : side === 'lado' ? [vao(-2.7, 3.1, 6.3, 2.1), vao(2.7, 3.1, 6.3, 2.1)] : [vao(0, 3.1, 6.3, 2.1)]), (f, side, half, all) => {
    for (let u = -half - 0.12, i = 0; u < half; i++) {
      const e = Math.min(half + 0.12, u + 1.2 + dado(i, half) * 0.8);
      if (side !== 'frente' || e < door[0] - 0.9 || u > door[1] + 0.9) f.slab(u + 0.02, e - 0.02, 0, 0.95, 0, 0.16, L.cut, 0.08);
      u = e;
    }
    for (const v of all) if (v !== door) {
      bifora(f, { ...L, paint: false }, v, wall);
      aduelas(f, v, 1.05, 0.5, trim, L.pale);
    }
    // Duas fiadas de tijolo e, entre elas, os dentes de serra.
    for (const y of [7.55, 8.45]) f.slab(-half - 0.03, half + 0.03, y, y + 0.2, 0, 0.1, brick, 0.03);
    const n = Math.round(half / 0.42);
    for (let i = 0; i < n; i++) { const u = -half + ((i + 0.5) * 2 * half) / n, k = (half / n) * 0.86; f.plate([[u - k, 7.8], [u + k, 7.8], [u, 8.4]], 0, 0.08, brick); }
    f.slab(-half - 0.2, half + 0.2, h - 0.75, h - 0.45, 0, 0.3, L.pale, 0.08);
    f.slab(-half - 0.4, half + 0.4, h - 0.45, h - 0.1, 0, 0.55, L.pale, 0.1);
    if (side !== 'frente') return;
    porta(f, door, L.door, 'tabua', { alt: L.dark, two: true, step: SILL });
    arco(f, door, 1.3, -0.6, 0, wall, 12);
    aduelas(f, door, 1.3, 0.75, trim, L.pale);
    for (const s of [door[0] - 0.75, door[1]]) f.slab(s, s + 0.75, 0.45, door[3] - 1.3, 0, 0.18, L.pale, 0.06), f.slab(s - 0.08, s + 0.83, door[3] - 1.55, door[3] - 1.3, 0, 0.28, L.pale, 0.05);
  });
  // Terraço: a beira de telha sobre o parapeito, o piso de barro, a claraboia e as talhas.
  const beira: Telha = { row: 0.95, pitch: 0.95, cols: 3, lip: 0.16, wave: (i) => [-0.06, 0.2, 0.2][i % 3], skin: { color: '#ffffff', tint: 1 } }, X = w / 2 + 0.75, x = w / 2 - 0.55, t = h + 1.15;
  quatroAguas(o, beira, [X, X, h - 0.05], [x, x, t]);
  for (const s of [-1, 1]) {
    o.block(-x, x, h - 0.1, t + 0.2, s > 0 ? x - 0.35 : -x, s > 0 ? x : -x + 0.35, L.pale, 0.7);
    o.block(s > 0 ? x - 0.35 : -x, s > 0 ? x : -x + 0.35, h - 0.1, t + 0.2, -x + 0.35, x - 0.35, L.pale, 0.7);
  }
  o.quad([-x, h + 0.35, x], [x, h + 0.35, x], [x, h + 0.35, -x], [-x, h + 0.35, -x], { color: '#c9a684' }, 0.9);
  corpo(o, { w: 4.2, d: 3.6, h: 2.6, y: h + 0.3, cx: -2.2, cz: -2.4, wall, deep: 0.4 }, (side) => (side === 'frente' ? [vao(0, 0.1, 2.1, 1.3)] : []), (f, side, half, all) => {
    if (side === 'frente') f.plate(rect(...all[0]), -0.45, -0.38, HOLE), arco(f, all[0], 0.6, -0.4, 0, wall, 8);
    f.slab(-half - 0.1, half + 0.1, 2.35, 2.6, 0, 0.16, L.pale, 0.05);
  });
  o.part = 'roof';
  duasAguas(o, beira, 2.5, 2.2, h + 2.75, h + 3.9, { cx: -2.2, cz: -2.4 });
  talhas(o, [[2.6, -2.6, 0.9], [3.5, -2, 0.7], [3.2, 2.8, 0.55]], h + 0.35);
  return h + 4.2;
}
/** Aduelas em volta do arco, alternando pedra e ocre. */
function aduelas(f: Face, [a, b, , d]: Vao, rise: number, t: number, s: Skin, pale: Skin) {
  const n = 11, inn = arc(a, b, d - rise, rise, n), out = arc(a - t, b + t, d - rise, rise + t, n);
  for (let i = 0; i < n; i++) f.plate([inn[i], out[i], out[i + 1], inn[i + 1]], 0, i % 2 ? 0.13 : 0.17, i % 2 ? pale : s);
}

/** A casa do tipo `k` na forma da rua, ou nada se a Capadócia não a desenha. */
export function caveHouse(k: HouseKind, win: string) {
  const o = new Obra(), stone = k.tone ?? '#ffffff', door = k.door ?? '#84382a';
  const L: Look = { rock: { color: stone, tint: 1 }, cut: { color: tom(stone, 0.8), tint: 0.97 }, pale: { color: tom(stone, 1.04), tint: 0.9 }, door: { color: door }, dark: { color: tom(door, 0.75) }, glass: { color: win, glow: k.bright ?? 1 }, paint: !!k.trim };
  let ridge: number;
  if (k.roof === 'rocha') ridge = rocha(o, L);
  else if (k.roof === 'patio') ridge = patio(o, L);
  else if (k.roof === 'chamine') ridge = chamine(o, L);
  else if (k.architecture === 'ashlar' && k.roof === 'flat' && k.body === 'cube') return o.build(k.scale, cantaria(o, L, { color: k.trim ?? '#9a4a32' }));
  else return null;
  return lisa(o.build(k.scale, ridge));
}
/** A rocha é redonda e o material dela lê a normal do kit: as quinas da fachada seguem vivas. */
function* lisa(obra: ReturnType<Obra['build']>): ReturnType<Obra['build']> {
  const made = yield* obra;
  for (const g of [made.wall, made.roof]) yield* softenJob(g, 0, g.attributes.position.count, 38);
  return made;
}
