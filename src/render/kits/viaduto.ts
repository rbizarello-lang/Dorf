import * as THREE from 'three/webgpu';
import { VIADUCT as VIA_PLAN, type ViaductPlan } from '../../core/wonderSpan';
import type { KPart, Prims } from './inverno';
import { stillCloth } from './bandeiras';
import type { FlagStyle } from '../../themes/types';
import { block, loft, sculpt, type SPart, type V3 } from './escultura';
import { prism } from './cidade';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PEAK, PEAK_REACH } from '../relief';

// O viaduto de paisagem dos Alpes (`Theme.wonder.span: 'viaduto'`): a mesma obra do kit `landwasser`, mas do tamanho do vale. A
// planta sai de `core/wonderSpan.ts` (as peças do vão, a curva, os pilares); a altura, do chão de verdade em cada ponto (a encosta das
// peças, os platôs): cada pilar desce até o chão dele, e a rocha do túnel assenta na ponta. A malha é desenhada no mundo, com a origem no
// meio do canteiro (a instância só a leva até lá).

type Col = THREE.ColorRepresentation;

const DARK = '#241d19';
const GOLD = '#d9b44a';
const WOOD = '#6b4630';
const SLATE = '#59606a';
const GRASS = '#7f9a52';
const FIR = '#2f4a38';
/** Altura do terrapleno a partir da qual ele abre em arcos (um bloco cheio mais alto lia como torre). */
const ARCADE = 0.24;

/** Medidas da obra, em unidades do mundo (a casa tem ~0,3 de largura; a locomotiva, 0,08 de comprimento e 0,04 de largura). */
export const VIA = {
  /** Largura do tabuleiro (entre os parapeitos) e espessura da laje. */
  width: 0.074,
  slab: 0.024,
  /** Altura do parapeito e espessura dele. */
  rail: 0.012,
  /** Lastro e trilhos: meia largura do lastro, bitola (metade) e o topo do trilho sobre a laje. */
  ballast: 0.022,
  gauge: 0.0125,
  railTop: 0.0065,
  /** Largura do pilar no alto (ao longo da via) e o quanto ele engrossa até o pé, nos dois sentidos. */
  pier: 0.044,
  pierFoot: [0.03, 0.026],
  /** Altura do tabuleiro sobre o chão: no terrapleno da estação, na boca do túnel e, no meio do vale, o mínimo. */
  head: 0.14,
  tip: 0.1,
  clear: 0.32,
  /** Rampa máxima da via (subida por unidade de comprimento): a Ferrovia Rética sobe pouco. */
  grade: 0.06,
  /** O quanto a obra pode subir para ganhar o vão livre no meio, e o terrapleno mais alto que isso pode deixar sobre o canteiro. */
  lift: 0.45,
  stand: 0.32,
  /** Meia largura do terrapleno da estação, a altura do paredão da boca acima do tabuleiro e a do cume da montanha. */
  terrace: 0.145,
  crag: 0.2,
  mount: 0.52,
  /**
   * A serra do tema atrás da boca: o quanto o meio dela fica além do centro do que sai da ponta (`VIADUCT.mountBack`), a escala no plano
   * e a da altura (a das peças é 0,6 a 1,2 no plano; esta passa delas na altura), e a escala das serras das peças de além.
   */
  mountAhead: 0.1,
  peak: 0.95,
  peakTall: 1.4,
  ridge: 0.7,
  /** Os ombros da serra da ponta, dos dois lados da boca: escala no plano, da altura, e o quanto ficam para trás e para o lado. */
  shoulder: 0.58,
  shoulderTall: 1.15,
  shoulderBack: 0.18,
  shoulderSide: 0.36,
  /** A serra baixa da sela, entre a ponta e cada peça de além. */
  saddle: 0.5,
  saddleTall: 1.0,
} as const;

/**
 * Altura do tabuleiro: no canteiro (`a`) e na boca do túnel (`b`); entre os dois a via sobe ou desce em reta. `portal`, quando há, é
 * onde a via encontra o morro da ponta antes do lugar de sempre: a planta é refeita com ele (`viaductPlan(span, portal)`).
 */
export interface ViaductDeck {
  a: number;
  b: number;
  portal?: number;
}

/** Topo da laje do tabuleiro em `s` (comprimento ao longo da via, do meio do canteiro). */
export function deckAt(plan: ViaductPlan, deck: ViaductDeck, s: number): number {
  if (s <= plan.start) return deck.a;
  if (s >= plan.portal) return deck.b;
  return deck.a + ((deck.b - deck.a) * (s - plan.start)) / (plan.portal - plan.start);
}

/**
 * A altura do tabuleiro, pelo chão (`ground(x, z)`, a altura do chão desenhado). O canteiro manda: a via sai um pouco acima dele e só
 * sobe ou desce na rampa da Ferrovia Rética (`VIA.grade`). Quando a ponta é mais baixa, a rocha do túnel cresce do chão até a via;
 * quando é mais alta (o platô de cima, o morro da mata), a via entra no túnel onde encontra o morro, e a boca vem para ali (`portal`).
 * Depois a obra toda sobe, com teto, até deixar o vão livre no meio do vale (`VIA.clear`).
 */
export function viaductDeck(plan: ViaductPlan, ground: (x: number, z: number) => number): ViaductDeck {
  const L = plan.len, W = VIA.width / 2 + 0.01;
  const [hx, hz] = plan.at(0);
  /** O chão mais alto de través na via, em `s`. */
  const gAt = (s: number) => {
    const [x, z] = plan.at(s / L), h = plan.heading(s / L), nx = -Math.sin(h), nz = Math.cos(h);
    return Math.max(ground(x, z), ground(x + nx * W, z + nz * W), ground(x - nx * W, z - nz * W));
  };
  let gB = -Infinity;
  for (const s of [plan.portal, plan.crag]) {
    const [x, z] = plan.at(s / L);
    gB = Math.max(gB, ground(x, z));
  }
  const run = plan.portal - plan.start, rise = VIA.grade * run;
  let a = ground(hx, hz) + VIA.head, b = gB + VIA.tip;
  if (a - b > rise) b = a - rise;
  else b = Math.min(b, a + rise);
  const line = (a: number, b: number, s: number) => a + ((b - a) * (s - plan.start)) / run;
  // A via entra no morro: o primeiro ponto, já na ponta, em que o chão chega à laje. Antes disso, sempre ponte.
  const from = Math.max(plan.start + 0.3 * run, L - 1);
  const meet = (a: number, b: number) => {
    for (let s = from; s < plan.portal; s += 0.02) if (gAt(s) > line(a, b, s) - VIA.slab * 0.5) return Math.max(from, s - 0.03);
    return plan.portal;
  };
  let p = meet(a, b), lift = 0;
  for (let i = 3; i <= 17; i++) {
    const s = plan.start + ((p - plan.start) * i) / 20;
    lift = Math.max(lift, VIA.clear - (line(a, b, s) - gAt(s)));
  }
  // A subida não faz do terrapleno uma torre sobre o canteiro: a obra se ajeita ao chão.
  lift = Math.max(0, Math.min(lift, VIA.lift, VIA.stand - (a - ground(hx, hz))));
  a += lift;
  b += lift;
  p = meet(a, b);
  if (p >= plan.portal - 1e-6) return { a, b };
  return { a, b: line(a, b, p), portal: p };
}

export interface ViaductGeo {
  /** Terrapleno com a estação e a rocha com a boca do túnel: aparecem já no canteiro. */
  base: THREE.BufferGeometry;
  /** Pilares, arcos e tabuleiro, arco por arco do canteiro para a ponta; `bays[i]` = vértices até o fim do arco i. */
  body: THREE.BufferGeometry;
  bays: number[];
  /** Bandeiras e lampiões da obra pronta (as bandeiras na cor da casa). */
  crown: THREE.BufferGeometry;
  /** Por arco: o meio do vão no chão, o fecho do arco e o rumo (o cimbre de madeira da obra). */
  works: { x: number; z: number; y0: number; y1: number; ry: number }[];
}

const count = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count);

/**
 * Monta o viaduto no mundo, com a origem em (`ox`, `oz`) (o meio do canteiro). `ground` é a altura do chão desenhado; `side` é o lado
 * da estação (1 ou -1, à esquerda ou à direita de quem vai para o túnel). Cores: [pedra, lastro e parapeito, vagões], a rocha e a janela.
 */
export function viaductGeometry(P: Prims, plan: ViaductPlan, deck: ViaductDeck, ground: (x: number, z: number) => number, ox: number, oz: number, side: 1 | -1, [stone, bed]: [string, string, string], rock: Col, win: Col, peak: THREE.BufferGeometry | null = null, banner?: FlagStyle): ViaductGeo {
  const L = plan.len;
  /** Ponto do mundo em `s`, deslocado `off` para a esquerda da via, já na origem da malha. */
  const pt = (s: number, off = 0): [number, number] => {
    const [x, z] = plan.at(s / L), h = plan.heading(s / L);
    return [x - Math.sin(h) * off - ox, z + Math.cos(h) * off - oz];
  };
  const gr = (s: number, off = 0) => {
    const [x, z] = pt(s, off);
    return ground(x + ox, z + oz);
  };
  const top = (s: number) => deckAt(plan, deck, s);
  /** Barra ao longo da via, de `s0` a `s1`: seção de `l0` a `l1` (de través, + à esquerda) e de `y0` a `y1` sobre o topo da laje. */
  const bar = (s0: number, s1: number, l0: number, l1: number, y0: number, y1: number, n: number, caps: [boolean, boolean] = [false, false]) => {
    const rings: V3[][] = [];
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n, y = top(s);
      const [ax, az] = pt(s, l0), [bx, bz] = pt(s, l1);
      rings.push([[ax, y + y0, az], [ax, y + y1, az], [bx, y + y1, bz], [bx, y + y0, bz]]);
    }
    return loft(rings, caps);
  };
  /** Retângulo deitado em `s`, girado para o rumo da via: meia medida ao longo e de través. */
  const quad = (s: number, y: number, along: number, across: number): V3[] => {
    const h = plan.heading(s / L), c = Math.cos(h), sn = Math.sin(h);
    const [x, z] = pt(s);
    return ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([u, v]) => [x + c * u * along - sn * v * across, y, z + sn * u * along + c * v * across]);
  };
  /** Forma do kit em coordenadas locais (+x ao longo da via, +z à esquerda) levada ao ponto `s`, deslocada `off` de través, na altura `y`. */
  const place = (g: THREE.BufferGeometry, s: number, off: number, y: number) => {
    const [x, z] = pt(s, off);
    return g.rotateY(-plan.heading(s / L)).translate(x, y, z);
  };

  const W = VIA.width / 2;
  // ---------------------------------------------------------------- base: terrapleno, estação, rocha e túnel
  const base: SPart[] = [];
  /** As serras da montanha do túnel, já no lugar (entram na malha da base depois do resto). */
  const peaks: THREE.BufferGeometry[] = [];
  const addB = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => base.push({ geo, color, ...extra });
  const back = -0.2, T = VIA.terrace, tTop = deck.a - VIA.slab;
  {
    // O pé do terrapleno vai abaixo do chão mais baixo em volta dele (a encosta pode cair para um lado).
    let foot = Infinity;
    for (const s of [back, 0, plan.start]) for (const o of [-T, 0, T]) foot = Math.min(foot, gr(s, o));
    foot -= 0.05;
    const hgt = tTop - foot;
    // Alto demais, o bloco cheio vira torre: o terrapleno abre em dois arcos largos de través, como o encontro de um viaduto.
    const arcade = hgt > ARCADE;
    if (!arcade) {
      const rings: V3[][] = [];
      for (const s of [back, (back + plan.start) / 2, plan.start]) {
        const [lx, lz] = pt(s, T), [rx, rz] = pt(s, -T);
        rings.push([[lx, foot, lz], [lx, tTop, lz], [rx, tTop, rz], [rx, foot, rz]]);
      }
      addB(loft(rings), stone, { grad: [0.72, 1.0, foot, tTop] });
    } else {
      const pw = 0.052, mid = (back + plan.start) / 2;
      // Os três pilares cheios (as duas pontas e o do meio), com o pé engrossando.
      for (const c of [back + pw / 2, mid, plan.start - pw / 2]) {
        const f = Math.min(0.03, hgt * 0.12);
        addB(loft([quad(c, foot, pw / 2 + 0.012, T + 0.008), quad(c, foot + f, pw / 2 + 0.012, T + 0.008), quad(c, foot + f + 0.002, pw / 2, T), quad(c, tTop, pw / 2, T)], [false, true]), stone, { grad: [0.68, 1.0, foot, tTop] });
      }
      // Os dois tímpanos com o arco de volta inteira; sem vão livre embaixo, muro cheio.
      for (const [s0, s1] of [[back + pw, mid - pw / 2], [mid + pw / 2, plan.start - pw]]) {
        const [ax, az] = pt(s0), [bx, bz] = pt(s1), sm = (s0 + s1) / 2;
        const chord = Math.hypot(bx - ax, bz - az), hw = chord / 2 + 0.003, ar = chord / 2 - 0.002, ys = tTop - 0.034 - ar;
        const gm = Math.max(gr(sm), gr(sm, T), gr(sm, -T));
        const sh = new THREE.Shape();
        if (ys - gm < 0.04) {
          sh.moveTo(-hw, foot);
          sh.lineTo(hw, foot);
          sh.lineTo(hw, tTop);
          sh.lineTo(-hw, tTop);
          sh.lineTo(-hw, foot);
        } else {
          sh.moveTo(-hw, ys);
          sh.lineTo(-hw, tTop);
          sh.lineTo(hw, tTop);
          sh.lineTo(hw, ys);
          sh.lineTo(ar, ys);
          sh.absarc(0, ys, ar, 0, Math.PI, false);
          sh.lineTo(-hw, ys);
          // O fecho de pedra clara no alto do arco, dos dois lados.
          for (const sd of [1, -1]) addB(place(P.box(0.016, 0.02, 0.004, 0, ys + ar - 0.008, 0), sm, sd * (T + 0.002), 0), '#b8b0a2');
        }
        const ex = new THREE.ExtrudeGeometry(sh, { depth: 2 * T, bevelEnabled: false, curveSegments: 10 });
        const g = ex.index ? ex.toNonIndexed() : ex;
        g.deleteAttribute('uv');
        g.deleteAttribute('normal');
        addB(g.translate(0, 0, -T).rotateY(-Math.atan2(bz - az, bx - ax)).translate((ax + bx) / 2, 0, (az + bz) / 2), stone, { grad: [0.74, 1.02, ys, tTop] });
      }
    }
    // Cornija e o piso da plataforma, de pedra clara.
    addB(bar(back - 0.006, plan.start + 0.004, -T - 0.006, T + 0.006, -VIA.slab, -VIA.slab + 0.008, 2, [true, true]), stone, { grad: [1.02, 1.1, tTop, tTop + 0.008] });
    addB(bar(back, plan.start, -T, T, -VIA.slab + 0.008, 0, 2, [true, true]), bed, { grad: [0.86, 0.94, tTop, deck.a] });
    // A escada de pedra do lado de trás, do chão do canteiro ao alto do terrapleno.
    const g0 = gr(back - 0.04, side * 0.06), n = Math.max(0, Math.min(18, Math.ceil((deck.a - g0) / 0.024)));
    for (let i = 0; i < n; i++) {
      const y = deck.a - (i + 1) * ((deck.a - g0) / n), y0 = Math.min(g0, gr(back - 0.012 - i * 0.022, side * 0.06)) - 0.03;
      addB(place(P.box(0.023, y - y0, 0.062), back - 0.012 - i * 0.022, side * 0.06, y0), stone, { grad: [0.8, 1.0, g0, deck.a] });
    }
    // Talude de pedra no pé, cunhais de blocos alternados, a cinta a meia altura e os arcos cegos dos dois lados.
    /** Contorno do terrapleno na altura `y`, afastado `o` das paredes (a frente encosta na ponte). */
    const corners = (y: number, o: number): V3[] => [pt(back - o, T + o), pt(plan.start, T + o), pt(plan.start, -T - o), pt(back - o, -T - o)].map(([x, z]) => [x, y, z] as V3);
    const band = (y0: number, y1: number, o: number, color: Col, f: [number, number]) => addB(loft([corners(y0, o), corners(y1, o)], [false, true]), color, { grad: [f[0], f[1], y0, y1] });
    if (!arcade) band(foot, foot + Math.min(0.07, hgt * 0.25), 0.014, stone, [0.6, 0.7]);
    // A cinta: a meia altura no bloco cheio, logo acima dos fechos na arcada.
    const cy = arcade ? tTop - 0.03 : foot + hgt * 0.55;
    if (hgt > 0.14) band(cy, cy + 0.01, 0.005, stone, [1.05, 1.12]);
    for (const [s, o] of [[back, 1], [back, -1], [plan.start, 1], [plan.start, -1]] as const) {
      for (let y = foot + 0.06, k = 0; y < tTop - 0.02; y += 0.03, k++) {
        const w = k % 2 ? 0.026 : 0.04;
        addB(place(P.box(w, 0.026, w), s + (s === back ? w / 2 - 0.004 : 0.004 - w / 2), o * (T - w / 2 + 0.004), y), '#a49c90', { grad: [0.86, 1.0, foot, tTop] });
      }
    }
    if (hgt > 0.14 && !arcade) {
      for (const sd of [1, -1]) for (let s = back + 0.11; s < plan.start - 0.08; s += 0.17) {
        const lo = Math.max(gr(s, sd * T), foot) + 0.07, hi = tTop - 0.045, r = 0.042;
        if (hi - lo < r + 0.03) continue;
        const g = P.box(2 * r, hi - lo - r, 0.003, 0, lo, 0);
        const arc = new THREE.CircleGeometry(r, 10, 0, Math.PI).translate(0, hi - r, 0);
        for (const geo of [g, arc]) addB(place(geo.rotateY(sd > 0 ? 0 : Math.PI), s, sd * (T + 0.0018), 0), DARK);
        // O fecho de pedra clara sobre cada arco.
        addB(place(P.box(0.012, 0.016, 0.004, 0, hi - 0.006, 0), s, sd * (T + 0.002), 0), '#b8b0a2');
      }
    }
  }
  // A via sobre o terrapleno, até o para-choque do fim da linha.
  addB(bar(back + 0.03, plan.start, -VIA.ballast, VIA.ballast, 0, 0.004, 2), bed, { grad: [0.72, 0.8, 0, 1] });
  for (const g of [-VIA.gauge, VIA.gauge]) addB(bar(back + 0.03, plan.start, g - 0.0016, g + 0.0016, 0.004, VIA.railTop, 2), '#2a2622');
  addB(place(P.box(0.012, 0.016, 0.04), back + 0.04, 0, deck.a), '#b8322c');
  addB(place(P.box(0.013, 0.004, 0.041), back + 0.04, 0, deck.a + 0.012), '#f2ede2');
  // A estação: térreo de pedra, andar de madeira, telhado de duas águas de beiral largo, como as da Ferrovia Rética.
  {
    const s = 0.02, off = side * 0.092, y = deck.a;
    const L2 = 0.165, D = 0.08, H1 = 0.042, H2 = 0.034;
    const local: KPart[] = [
      { geo: P.box(L2, H1, D), color: '#d8d0c0', grad: [0.82, 1.0, 0, H1] },
      { geo: P.box(L2 + 0.004, 0.006, D + 0.004, 0, H1), color: stone },
      { geo: P.box(L2 - 0.006, H2, D - 0.006, 0, H1 + 0.006), color: WOOD, grad: [0.86, 1.04, H1, H1 + H2] },
      { geo: prism(D + 0.05, 0.05, L2 + 0.05, H1 + H2 + 0.004, 0, 0, true), color: SLATE, grad: [0.9, 1.08, H1 + H2, H1 + H2 + 0.05] },
      { geo: P.box(0.008, 0.022, 0.008, 0.04, H1 + H2 + 0.03, 0.012), color: '#8a7a70' },
    ];
    for (const x of [-0.05, 0, 0.05]) {
      for (const sd of [1, -1]) {
        local.push({ geo: P.box(0.018, 0.022, 0.003, x, 0.012, sd * (D / 2 + 0.0008)), color: win, glow: 0.9 });
        local.push({ geo: P.box(0.016, 0.018, 0.003, x, H1 + 0.01, sd * (D / 2 - 0.002)), color: win, glow: 0.7 });
      }
    }
    // Placa com o nome e o relógio do lado da via; a marquise da plataforma.
    local.push({ geo: P.box(0.06, 0.012, 0.003, 0, H1 - 0.002, -side * (D / 2 + 0.002)), color: '#2c4a73' });
    local.push({ geo: P.box(0.11, 0.004, 0.03, 0, H1 - 0.004, -side * (D / 2 + 0.015)), color: SLATE });
    for (const x of [-0.045, 0.045]) local.push({ geo: P.box(0.003, H1 - 0.004, 0.003, x, 0, -side * (D / 2 + 0.028)), color: '#3a342c' });
    for (const part of local) addB(place(part.geo, s, off, y), part.color, { tint: part.tint, glow: part.glow, grad: part.grad && [part.grad[0], part.grad[1], part.grad[2] + y, part.grad[3] + y] });
    // Lampiões da plataforma.
    for (const ls of [back + 0.1, plan.start - 0.06]) {
      addB(place(P.cyl(0.002, 0.003, 0.05, 5), ls, -side * 0.05, y), '#2a2622');
      addB(place(P.box(0.009, 0.01, 0.009), ls, -side * 0.05, y + 0.05), '#ffd98a', { glow: 1 });
    }
  }
  // A montanha do túnel (pedido do Roger em 04/12/2026: maior, mais extensa, verossímil, como o paredão do Landwasser): o paredão de
  // rocha em que a via entra (a face do lado do canteiro é a boca), o maciço atrás dele, bem mais alto, com a mata subindo as encostas e
  // o cume de rocha nevado, os ombros dos lados e, nas peças de além (`plan.ridges`), os espinhaços que continuam a serra, com a sela da
  // emenda. Cada parte é um lóbulo de anéis irregulares com degraus de estrato, como as serras do jogo; talude de blocos no pé.
  const cragTop = deck.b + VIA.crag;
  /** O alto da rocha da boca (a bandeira fica nele). */
  let cragY = cragTop;
  {
    const ca = plan.crag, h = plan.heading(1), ch = Math.cos(h), sh = Math.sin(h);
    const [c0x, c0z] = pt(ca);
    let k = 9173;
    const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
    /** Do mundo (já na origem da malha) para (ao longo, de través) a partir do centro da rocha. */
    const local = (x: number, z: number): [number, number] => [(x - c0x) * ch + (z - c0z) * sh, -(x - c0x) * sh + (z - c0z) * ch];
    const fir = (x: number, y: number, z: number, hh: number) => {
      addB(P.cyl(0.004, 0.005, 0.016, 5, x, y, z), '#4a3324');
      addB(P.cone(0.026, hh * 0.62, 6, x, y + 0.012, z), FIR, { grad: [0.78, 1.1, y, y + hh] });
      addB(P.cone(0.018, hh * 0.55, 6, x, y + 0.012 + hh * 0.4, z), '#35523d', { grad: [0.85, 1.15, y, y + hh] });
    };
    type Lobe = { face?: boolean; top?: number; slope?: number; snow?: boolean; talus?: number };
    /**
     * Um lóbulo: centro (ao longo, de través, a partir da rocha), meias medidas e o alto. `face`: o lado da boca fica no lugar (a parede
     * do túnel); `top`: abetos no alto; `slope`: abetos nas encostas; `snow`: o cume nevado no lugar da relva; `talus`: blocos no pé.
     */
    const lobe = (du: number, dv: number, rA: number, rB: number, top: number, o: Lobe = {}) => {
      let foot = Infinity, hi = -Infinity;
      for (const [u, v] of [[0, 0], [-1, 0], [1, 0], [0, 1], [0, -1], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7], [0.7, 0.7]]) {
        const g = gr(ca + du + u * rA, dv + v * rB);
        foot = Math.min(foot, g);
        if (Math.abs(u) + Math.abs(v) < 1.2) hi = Math.max(hi, g);
      }
      foot -= 0.06;
      // Na encosta do morro a rocha passa do chão mais alto em volta dela (a via entra por baixo).
      const topY = Math.max(top, hi + 0.07);
      const H = topY - foot;
      // Estratos: cada anel sai um pouco para fora ou para dentro do anterior, como as camadas da rocha. Os lóbulos grandes variam menos
      // de raio (a montanha não vira estrela) e sobem com a encosta mais deitada no pé, como o talude de uma serra.
      const big = Math.max(rA, rB) > 0.3;
      const lv: [number, number][] = big
        ? [[0, 1.08], [0.06, 1.0], [0.2, 0.9], [0.24, 0.82], [0.42, 0.74], [0.47, 0.66], [0.66, 0.54], [0.84, 0.38], [0.95, 0.24], [1, 0.1]]
        : [[0, 1.08], [0.08, 1.0], [0.3, 0.97], [0.34, 0.9], [0.58, 0.88], [0.62, 0.8], [0.84, 0.74], [0.96, 0.6], [1, 0.42]];
      const [cx, cz] = pt(ca + du, dv);
      const N = big ? 12 : 10;
      const rings: V3[][] = lv.map(([f, fr], n) => Array.from({ length: N }, (_, j): V3 => {
        const a = ((j + (n % 2) * 0.5) / N) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
        const flat = o.face && c < -0.55 && f > 0.02 && f < 0.97;
        const w = flat ? 0.86 / fr : big ? 0.82 + rnd() * 0.3 : 0.74 + rnd() * 0.48;
        const u = c * rA * fr * w, v = sn * rB * fr * (flat ? 1 : w);
        const y = n === 0 ? foot : n === lv.length - 1 ? topY : foot + H * f + (rnd() - 0.5) * 0.03;
        return [cx + ch * u - sh * v, y, cz + sh * u + ch * v];
      }));
      if (o.face) cragY = topY;
      addB(loft(rings), rock, { grad: [0.58, 1.1, foot, topY] });
      if (o.snow) {
        // O cume nevado: a neve cobre o alto e escorre um pouco pelas faces.
        addB(P.jitter(P.ico(1, 1), 0.2, 53).scale(rA * 0.34, 0.05, rB * 0.34).rotateY(-h).translate(cx, topY - 0.022, cz), '#eef2f5', { grad: [0.86, 1.04, topY - 0.06, topY + 0.02] });
      } else addB(P.jitter(P.ico(1, 1), 0.14, 31 + (o.top ?? 0)).scale(rA * 0.42, 0.016, rB * 0.46).rotateY(-h).translate(cx, topY - 0.004, cz), GRASS);
      for (let i = 0; i < (o.top ?? 0); i++) {
        const a = rnd() * Math.PI * 2, r = 0.25 + rnd() * 0.45;
        const [x, z] = pt(ca + du + Math.cos(a) * rA * 0.36 * r, dv + Math.sin(a) * rB * 0.36 * r);
        fir(x, topY - 0.006, z, 0.06 + rnd() * 0.04);
      }
      // A mata sobe a encosta: abetos nos estratos de baixo e do meio, nunca na face da boca.
      for (let i = 0; i < (o.slope ?? 0); i++) {
        const n = 1 + Math.floor(rnd() * (big ? 5 : 4)), j = Math.floor(rnd() * N);
        const a = ((j + (n % 2) * 0.5) / N) * Math.PI * 2;
        if (o.face && Math.cos(a) < -0.2) continue;
        const [px, py, pz] = rings[n][j];
        fir(cx + (px - cx) * 0.93, py - 0.006, cz + (pz - cz) * 0.93, 0.055 + rnd() * 0.045);
      }
      // Talude: blocos caídos no pé, do lado do vale.
      for (let i = 0; i < (o.talus ?? 4); i++) {
        const a = Math.PI * (0.55 + rnd() * 0.9), r = 1.02 + rnd() * 0.12;
        const [x, z] = pt(ca + du + Math.cos(a) * rA * r, dv + Math.sin(a) * rB * r);
        const sz = 0.018 + rnd() * 0.02;
        addB(P.jitter(P.ico(1, 0), 0.25, 7 + i + (o.slope ?? 0) * 13).scale(sz, sz * 0.7, sz).translate(x, ground(x + ox, z + oz) + sz * 0.2, z), rock, { grad: [0.7, 0.95, 0, 2] });
      }
    };
    const early = plan.len + VIA_PLAN.crag - ca;
    if (early < 0.1 && peak) {
      // Com a serra do tema, a rocha da boca é só o paredão ao pé dela, mais largo: os ombros são serras (abaixo), não torres de rocha.
      lobe(0, 0, 0.24, 0.36, cragTop, { face: true, top: 2, slope: 2 });
    } else if (early < 0.1) {
      lobe(0, 0, 0.25, 0.32, cragTop, { face: true, top: 3, slope: 2 });
      lobe(0.12, 0.36, 0.2, 0.2, cragTop + 0.08 + rnd() * 0.05, { top: 2, slope: 3, talus: 2 });
      lobe(0.12, -0.36, 0.2, 0.2, cragTop + 0.05 + rnd() * 0.05, { top: 1, slope: 3, talus: 2 });
    } else {
      // A via entrou no morro antes do meio da ponta: a rocha da boca, mais estreita, e um espinhaço de rocha por cima do túnel até lá.
      lobe(0, 0, 0.24, 0.24, cragTop, { face: true, top: 3, slope: 2 });
      for (let du = 0.24; du < early + 0.08; du += 0.22) lobe(du, (rnd() - 0.5) * 0.06, 0.15, 0.19, 0, { top: 1 + Math.floor(rnd() * 2) });
    }
    // O maciço atrás da boca: a serra do próprio tema (`peak`, a mesma das peças), maior que as delas, com os ombros para os lados e para
    // trás (nenhum na frente da boca) e a mata de abetos no pé. Sem a serra no tema, um lóbulo de rocha nevado.
    const mu = plan.len + VIA_PLAN.mountBack + VIA.mountAhead - ca;
    const [mx, mz] = pt(ca + mu, 0);
    const massif = (x: number, z: number, s: number, tall: number, turn: number, firs: number) => {
      if (!peak) return false;
      const reach = PEAK_REACH * PEAK.r * s;
      let f = ground(x + ox, z + oz);
      for (let i = 0; i < 8; i++) f = Math.min(f, ground(x + ox + Math.cos(i * 0.785) * reach * 0.7, z + oz + Math.sin(i * 0.785) * reach * 0.7));
      peaks.push(peak.clone().scale(s, s * tall, s).rotateY(-(h + turn)).translate(x, f - 0.015, z));
      // A mata no pé da serra: abetos num anel em volta do cone principal, no chão.
      for (let i = 0; i < firs; i++) {
        const a = rnd() * Math.PI * 2, r = PEAK.r * s * (0.98 + rnd() * 0.2);
        const fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r;
        const [lu] = local(fx, fz);
        if (lu < -0.02 && Math.abs(local(fx, fz)[1]) < 0.2) continue;
        fir(fx, ground(fx + ox, fz + oz) - 0.004, fz, 0.06 + rnd() * 0.05);
      }
      return true;
    };
    const summit = Math.max(deck.b + VIA.mount, cragTop + 0.2);
    if (!massif(mx, mz, VIA.peak, VIA.peakTall, 1.2, 14)) lobe(mu, (rnd() - 0.5) * 0.08, 0.34, 0.4, summit + rnd() * 0.05, { slope: 10, snow: true, talus: 3 });
    else if (early < 0.1) {
      // Os ombros: duas serras menores dos lados da boca, um pouco para trás, para o paredão ficar no pé de um maciço e não sozinho.
      for (const sd of [1, -1]) {
        const [x, z] = pt(ca + mu - VIA.shoulderBack, sd * VIA.shoulderSide);
        massif(x, z, VIA.shoulder * (0.9 + rnd() * 0.2), VIA.shoulderTall * (0.9 + rnd() * 0.2), rnd() * Math.PI * 2, 6);
      }
    }
    // A serra continua pelas peças de além: uma serra em cada uma, um pouco menor, e a sela baixa na emenda com a ponta.
    for (const [x, z] of plan.ridges) {
      const [ru, rv] = local(x - ox, z - oz);
      if (!massif(x - ox, z - oz, VIA.ridge * (0.92 + rnd() * 0.16), VIA.peakTall * (0.85 + rnd() * 0.2), rnd() * Math.PI * 2, 10)) lobe(ru, rv, 0.36, 0.36, summit - 0.12 - rnd() * 0.1, { top: 2, slope: 8, talus: 2 });
      const sx = (x - ox + mx) / 2, sz = (z - oz + mz) / 2;
      if (!massif(sx, sz, VIA.saddle, VIA.saddleTall, rnd() * Math.PI * 2, 6)) {
        const [su, sv] = local(sx, sz);
        lobe(su, sv, 0.22, 0.22, summit - 0.3 - rnd() * 0.06, { top: 2, slope: 4, talus: 0 });
      }
    }
  }
  // A boca do túnel: moldura de cantaria e o vão escuro de volta inteira.
  {
    const s = plan.portal, y = deck.b;
    addB(place(block(0.03, 0.09, 0.096, 0.004, 0, y - VIA.slab, 0), s - 0.004, 0, 0), stone, { grad: [0.94, 1.1, y, y + 0.09] });
    addB(place(P.box(0.004, 0.05, 0.05, -0.0155, y, 0), s - 0.004, 0, 0), DARK);
    addB(place(P.cyl(0.025, 0.025, 0.004, 10).rotateZ(Math.PI / 2).translate(-0.0155, y + 0.05, 0), s - 0.004, 0, 0), DARK);
    addB(place(P.box(0.004, 0.008, 0.028, -0.0158, y + 0.072, 0), s - 0.004, 0, 0), '#cfc6b4');
  }

  // ---------------------------------------------------------------- corpo: arco por arco
  const stops = [plan.start, ...plan.piers, plan.portal];
  const nB = stops.length - 1;
  /** Por arco: fecho (alto do vão livre), nascença do arco e se o chão está alto demais para o arco (vira muro cheio). */
  const bay = stops.slice(0, -1).map((s0, i) => {
    const s1 = stops[i + 1], sm = (s0 + s1) / 2;
    const [ax, az] = pt(s0), [bx, bz] = pt(s1);
    const chord = Math.hypot(bx - ax, bz - az);
    const yT = top(sm) - VIA.slab, ar = (chord - VIA.pier) / 2, ys = yT - 0.014 - ar;
    const gm = Math.max(gr(sm), gr(sm, W), gr(sm, -W));
    return { s0, s1, sm, chord, yT, ar, ys, gm, solid: ys - gm < 0.03, mx: (ax + bx) / 2, mz: (az + bz) / 2, ry: Math.atan2(bz - az, bx - ax) };
  });
  const body: SPart[] = [];
  const bays: number[] = [];
  const works: ViaductGeo['works'] = [];
  let verts = 0;
  const addC = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => {
    body.push({ geo, color, ...extra });
    verts += count(geo);
  };
  for (let i = 0; i < nB; i++) {
    const B = bay[i];
    // O pilar do fim do arco (o último arco acaba na rocha): do pé, abaixo do chão mais baixo, até a nascença dos dois arcos.
    if (i < nB - 1) {
      const s = B.s1, [fa, fc] = VIA.pierFoot;
      let foot = Infinity;
      for (const [u, v] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) foot = Math.min(foot, gr(s + u * fa, v * (W + fc)));
      foot -= 0.06;
      const pTop = Math.max(B.ys, bay[i + 1].ys) + 0.006;
      if (pTop > foot + 0.03) {
        const plinth = Math.min(0.03, (pTop - foot) * 0.3);
        addC(loft([quad(s, foot, VIA.pier / 2 + fa, W + fc), quad(s, foot + 0.06 + plinth, VIA.pier / 2 + fa, W + fc), quad(s, foot + 0.06 + plinth + 0.002, VIA.pier / 2 + fa * 0.7, W + fc * 0.7), quad(s, pTop, VIA.pier / 2, W + 0.002)]), stone, { grad: [0.66, 1.0, foot, pTop] });
      }
    }
    // O tímpano: a parede entre dois pilares com o arco de volta inteira recortado; sem vão livre embaixo, um muro cheio.
    {
      const sh = new THREE.Shape();
      const hw = B.chord / 2 + 0.002, d = VIA.width - 0.004;
      if (B.solid) {
        const y0 = Math.min(B.gm, Math.min(gr(B.s0), gr(B.s1))) - 0.06;
        sh.moveTo(-hw, y0);
        sh.lineTo(hw, y0);
        sh.lineTo(hw, B.yT);
        sh.lineTo(-hw, B.yT);
        sh.lineTo(-hw, y0);
      } else {
        sh.moveTo(-hw, B.ys);
        sh.lineTo(-hw, B.yT);
        sh.lineTo(hw, B.yT);
        sh.lineTo(hw, B.ys);
        sh.lineTo(B.ar, B.ys);
        sh.absarc(0, B.ys, B.ar, 0, Math.PI, false);
        sh.lineTo(-hw, B.ys);
      }
      const ex = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 9 });
      const g = ex.index ? ex.toNonIndexed() : ex;
      g.deleteAttribute('uv');
      g.deleteAttribute('normal');
      addC(g.translate(0, 0, -d / 2).rotateY(-B.ry).translate(B.mx, 0, B.mz), stone, { grad: [0.8, 1.04, B.ys, B.yT] });
    }
    // Tabuleiro: laje com a cornija, os dois parapeitos, o lastro e os trilhos.
    const s0 = i === 0 ? B.s0 - 0.002 : B.s0, s1 = i === nB - 1 ? B.s1 + 0.02 : B.s1, n = 4;
    addC(bar(s0, s1, -W - 0.006, W + 0.006, -VIA.slab, 0, n), stone, { grad: [0.96, 1.08, B.yT, B.yT + VIA.slab] });
    for (const sd of [1, -1]) addC(bar(s0, s1, sd * (W + 0.006) - 0.0035, sd * (W + 0.006) + 0.0035, 0, VIA.rail, n), bed);
    addC(bar(s0, s1, -VIA.ballast, VIA.ballast, 0, 0.004, n), bed, { grad: [0.72, 0.8, 0, 1] });
    for (const g of [-VIA.gauge, VIA.gauge]) addC(bar(s0, s1, g - 0.0016, g + 0.0016, 0.004, VIA.railTop, n), '#2a2622');
    bays.push(verts);
    const gW = Math.min(gr(B.sm), B.gm);
    works.push({ x: B.mx + ox, z: B.mz + oz, y0: gW - 0.02, y1: B.solid ? B.yT : B.ys + B.ar, ry: B.ry });
  }

  // ---------------------------------------------------------------- remate: bandeiras e lampiões
  const crown: SPart[] = [];
  const addR = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => crown.push({ geo, color, ...extra });
  const flag = (x: number, y: number, z: number, h: number, ry: number) => {
    addR(P.cyl(0.0022, 0.003, h, 5, x, y, z), '#e6dfcf');
    if (!banner) return addR(P.box(0.03, 0.02, 0.002, 0.015, h - 0.024, 0).rotateY(ry).translate(x, y, z), '#ffffff', { tint: 1 });
    for (const p of stillCloth(banner, 0.034, 0.022, h - 0.014)) addR(p.geo.rotateY(ry).translate(x, y, z), p.color, { tint: p.tint });
  };
  {
    const [ax, az] = pt(back + 0.06, -side * (T - 0.02)), [bx, bz] = pt(plan.start - 0.02, -side * (T - 0.02));
    flag(ax, deck.a, az, 0.1, 0.3);
    flag(bx, deck.a, bz, 0.1, 0.3);
    const [cx, cz] = pt(plan.crag, 0);
    flag(cx, cragY, cz, 0.12, 0.3);
  }
  // Um lampião sobre o parapeito em cada pilar, dos dois lados alternados: a obra acesa à noite.
  plan.piers.forEach((s, i) => {
    const sd = i % 2 ? 1 : -1, [x, z] = pt(s, sd * (W + 0.006)), y = top(s) + VIA.rail;
    addR(P.cyl(0.0018, 0.0025, 0.03, 5, x, y, z), '#2a2622');
    addR(P.box(0.007, 0.008, 0.007, x, y + 0.03, z), '#ffd98a', { glow: 1 });
  });

  const bodyGeo = sculpt(P, body);
  // `kit` monta as partes na ordem e sem índice: a contagem por arco vale se o total bater.
  if (bodyGeo.attributes.position.count !== verts) bays.fill(bodyGeo.attributes.position.count);
  const baseGeo = sculpt(P, base);
  return { base: peaks.length ? mergeGeometries([baseGeo, ...peaks]) ?? baseGeo : baseGeo, body: bodyGeo, bays, crown: sculpt(P, crown), works };
}

/**
 * O trem da Ferrovia Rética sobre o viaduto: a locomotiva a vapor e os vagões vermelhos de faixa creme. O +x é a frente, as rodas
 * pousam em y = 0 (o topo do trilho).
 */
export function viaductTrain(P: Prims, red: Col, win: Col): { loco: THREE.BufferGeometry; car: THREE.BufferGeometry } {
  const wheels = (xs: number[], r: number): KPart[] => xs.flatMap((x) => [1, -1].map((s) => ({ geo: P.cyl(r, r, 0.004, 8).rotateX(Math.PI / 2).translate(x, r, s * 0.015), color: '#1f2226' })));
  const loco = P.kit([
    { geo: P.box(0.074, 0.006, 0.034, 0, 0.008), color: '#2a2622' },
    { geo: P.cyl(0.0125, 0.0125, 0.046, 10).rotateZ(Math.PI / 2).translate(0.01, 0.028, 0), color: '#30343a' },
    { geo: P.box(0.024, 0.032, 0.034, -0.024, 0.014), color: '#30343a' },
    { geo: P.box(0.028, 0.004, 0.038, -0.024, 0.046), color: '#1f2226' },
    { geo: P.box(0.025, 0.009, 0.0352, -0.024, 0.028), color: win, glow: 1 },
    { geo: P.cyl(0.0055, 0.0042, 0.016, 7, 0.026, 0.038, 0), color: '#1f2226' },
    { geo: P.cyl(0.005, 0.005, 0.006, 7, 0.006, 0.04, 0), color: GOLD },
    { geo: P.box(0.004, 0.008, 0.008, 0.037, 0.024, 0), color: '#ffd98a', glow: 1 },
    { geo: P.box(0.004, 0.006, 0.034, 0.036, 0.008), color: '#b8322c' },
    ...wheels([0.024, 0.004, -0.016], 0.008),
  ]);
  const car = P.kit([
    { geo: P.box(0.064, 0.005, 0.03, 0, 0.007), color: '#2a2622' },
    { geo: P.box(0.066, 0.026, 0.036, 0, 0.011), color: red, grad: [0.84, 1.06, 0.011, 0.037] },
    { geo: P.box(0.0665, 0.008, 0.0365, 0, 0.024), color: win, glow: 1 },
    { geo: P.box(0.0668, 0.003, 0.0368, 0, 0.021), color: '#e6dfcf' },
    { geo: P.box(0.068, 0.004, 0.038, 0, 0.037), color: '#3a3430' },
    ...wheels([0.022, -0.022], 0.007),
  ]);
  return { loco, car };
}
