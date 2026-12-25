import * as THREE from 'three/webgpu';
import type { WallPlan } from '../../core/wonderSpan';
import type { KPart, Prims } from './inverno';
import { stillCloth } from './bandeiras';
import type { FlagStyle } from '../../themes/types';
import { loft, sculpt, type SPart, type V3 } from './escultura';
import { prism } from './cidade';

// A Muralha do Oriente (`Theme.wonder.span: 'muralha'`): o trecho Ming de tijolo cinza sobre base de granito, como em Badaling e em
// Mutianyu. Corre pela crista ao lado da Torre de Porcelana (que fica no canteiro), com a passagem fortificada (o portão em arco com
// o pavilhão de dois beirais em cima), as torres de vigia de dois andares com janelas em arco e ameias, as casinhas de guarda e os
// braseiros dos faróis. A planta sai de `core/wonderSpan.ts` (`wallPlan`); a altura, do chão de verdade em cada ponto: a muralha
// sobe e desce com a encosta, e o passadiço segue o chão alisado. A malha é desenhada no mundo, com a origem no meio do canteiro.

type Col = THREE.ColorRepresentation;
type C3 = [string, string, string];

const DARK = '#231d1a';
const GOLD = '#d9b44a';
const DOOR = '#5a2620';
const PLASTER = '#d6cebf';
const PAVE = '#aaa498';

/** Medidas da muralha, em unidades do mundo (a casa tem ~0,3 de largura e o aldeão ~0,05 de altura; a muralha passa da altura da beira das casas, como a de verdade, de 7 a 8 m). */
export const MUR = {
  /** Largura do passadiço (de face a face no alto) e o quanto o pé alarga de cada lado (o talude da muralha). */
  width: 0.12,
  batter: 0.012,
  /** Altura do passadiço sobre o chão alisado. */
  height: 0.17,
  /** Parapeito de fora e as ameias (altura, largura e passo); o mureta de dentro; a espessura dos dois. */
  parapet: 0.016,
  merlon: 0.017,
  merlonW: 0.02,
  merlonGap: 0.036,
  inner: 0.011,
  wallT: 0.008,
  /** Base de granito acima do chão. */
  plinth: 0.026,
  /** Torre de vigia: lado e altura acima do passadiço. */
  tower: 0.17,
  towerH: 0.1,
  /** Passagem fortificada: comprimento (ao longo da muralha), profundidade (de través) e a altura mínima sobre o chão. */
  gateLen: 0.4,
  gateDepth: 0.22,
  gateH: 0.21,
  /** Meia largura e nascença do arco do portão sobre o chão. */
  arch: 0.048,
  spring: 0.07,
} as const;

export interface WallGeo {
  /** Os alicerces de granito por todo o traçado, das torres e da passagem: aparecem já com o canteiro. */
  base: THREE.BufferGeometry;
  /** A passagem, os trechos de muro com as torres (da passagem para as pontas, os dois braços juntos) e o pavilhão por último; `bays[i]` = vértices até o fim da etapa i. */
  body: THREE.BufferGeometry;
  bays: number[];
  /** Bandeiras, lanternas e o fogo dos braseiros da obra pronta. */
  crown: THREE.BufferGeometry;
  /** Por etapa: as frentes da obra (o andaime), no mundo. */
  works: { x: number; z: number; y0: number; y1: number; ry: number }[][];
  /** O passadiço: a altura em cada ponto do caminho (`plan.s`). */
  walk: number[];
  /** Braseiros dos faróis (no mundo) e a distância de cada um ao longo do caminho (`plan.s`): um por torre. */
  beacons: [number, number, number, number][];
  /** O meio da passagem (no mundo) e a altura do alto dela. */
  gateTop: number;
}

const count = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count);

/**
 * Monta a muralha no mundo, com a origem em (`ox`, `oz`) (o meio do canteiro). `ground` é a altura do chão desenhado. Cores: [tijolo,
 * telha, laca], o granito da base e a janela acesa.
 */
export function wallGeometry(P: Prims, plan: WallPlan, ground: (x: number, z: number) => number, ox: number, oz: number, [brick, tile, red]: C3, stone: Col, win: Col, banner?: FlagStyle): WallGeo {
  const L = plan.len, side = plan.side, W = MUR.width / 2, B = W + MUR.batter;
  /** Ponto do mundo em `s`, deslocado `off` para a esquerda do caminho, já na origem da malha. */
  const pt = (s: number, off = 0): [number, number] => {
    const [x, z] = plan.at(s), h = plan.heading(s);
    return [x - Math.sin(h) * off - ox, z + Math.cos(h) * off - oz];
  };
  const gr = (s: number, off = 0) => {
    const [x, z] = pt(s, off);
    return ground(x + ox, z + oz);
  };
  // O passadiço: o chão mais alto de través, alisado ao longo do caminho; nunca fica a menos de `height` − 0,02 do chão debaixo.
  const n = plan.s.length;
  const gMax = plan.s.map((s) => Math.max(gr(s), gr(s, B), gr(s, -B)));
  const walk = plan.s.map((_, i) => {
    let a = 0, c = 0;
    for (let j = Math.max(0, i - 3); j <= Math.min(n - 1, i + 3); j++) {
      const w = 4 - Math.abs(j - i);
      a += gMax[j] * w;
      c += w;
    }
    return Math.max(a / c, gMax[i] - 0.02) + MUR.height;
  });
  const top = (s: number) => {
    const q = Math.min(L, Math.max(0, s));
    let i = 0;
    while (i < n - 2 && plan.s[i + 1] < q) i++;
    const f = (q - plan.s[i]) / Math.max(1e-9, plan.s[i + 1] - plan.s[i]);
    return walk[i] + (walk[i + 1] - walk[i]) * Math.min(1, Math.max(0, f));
  };
  const foot = (s: number) => Math.min(gr(s, B), gr(s, -B), gr(s)) - 0.05;
  /** As amostras do caminho entre `s0` e `s1`, com as duas pontas. */
  const samples = (s0: number, s1: number) => [s0, ...plan.s.filter((s) => s > s0 + 1e-4 && s < s1 - 1e-4), s1];
  /** Barra ao longo do caminho, de `s0` a `s1`: de través de `l0` a `l1` (+ à esquerda), de `y0` a `y1` sobre o passadiço (ou com `fy`). */
  const bar = (s0: number, s1: number, l0: number, l1: number, y0: number, y1: number, fy?: (s: number) => number) =>
    loft(samples(s0, s1).map((s) => {
      const y = top(s), [ax, az] = pt(s, l0), [bx, bz] = pt(s, l1), lo = fy ? fy(s) : y + y0;
      return [[ax, lo, az], [ax, y + y1, az], [bx, y + y1, bz], [bx, lo, bz]] as V3[];
    }), [false, false]);
  /** Forma do kit em coordenadas locais (+x ao longo do caminho, +z à esquerda) levada ao ponto `s`, deslocada `off`, na altura `y`. */
  const place = (g: THREE.BufferGeometry, s: number, off: number, y: number, h = plan.heading(s)) => {
    const [x, z] = pt(s, off);
    return g.rotateY(-h).translate(x, y, z);
  };
  /** Arco escuro (vão de janela ou de porta) de largura `w` e altura `h` até a nascença, numa face virada para +z local. */
  const archHole = (w: number, h: number): THREE.BufferGeometry[] => [P.box(w, h, 0.003), new THREE.CircleGeometry(w / 2, 8, 0, Math.PI).translate(0, h, 0.0016)];

  // As etapas da obra: a passagem, depois os trechos de cada lado até a próxima torre (os dois braços juntos), o pavilhão no fim.
  const sg = plan.gate, gh = MUR.gateLen / 2;
  const back = plan.towers.filter((t) => t < sg).reverse(), fwd = plan.towers.filter((t) => t > sg);
  /** Um trecho de muro: de `a` a `b` (b pode ser menor que a), parando na face da torre ou da passagem das duas pontas. */
  type Seg = { a: number; b: number; tower: number };
  const segs = (list: number[], dir: 1 | -1): Seg[] => list.map((t, i) => ({ a: i === 0 ? sg + dir * gh : list[i - 1] + dir * (MUR.tower / 2), b: t - dir * (MUR.tower / 2), tower: t }));
  const fs = segs(fwd, 1), bs = segs(back, -1);

  // ---------------------------------------------------------------- base: alicerces
  const base: SPart[] = [];
  const addB = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => base.push({ geo, color, ...extra });
  {
    const lo = (s: number) => foot(s);
    const pl = (s: number) => Math.max(gr(s, B), gr(s, -B), gr(s)) + MUR.plinth * 0.55;
    for (const [s0, s1] of [[0, sg - gh], [sg + gh, L]]) {
      if (s1 - s0 < 0.02) continue;
      addB(loft(samples(s0, s1).map((s) => {
        const y = pl(s), f = lo(s), [ax, az] = pt(s, -B - 0.008), [bx, bz] = pt(s, B + 0.008);
        return [[ax, f, az], [ax, y, az], [bx, y, bz], [bx, f, bz]] as V3[];
      }), [true, true]), stone, { grad: [0.7, 0.95, 0, 1] });
    }
  }

  // ---------------------------------------------------------------- corpo
  const body: SPart[] = [];
  const bays: number[] = [];
  const works: WallGeo['works'] = [];
  const beacons: WallGeo['beacons'] = [];
  let verts = 0;
  const addC = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => {
    body.push({ geo, color, ...extra });
    verts += count(geo);
  };
  const crown: SPart[] = [];
  const addR = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => crown.push({ geo, color, ...extra });
  const flag = (x: number, y: number, z: number, h: number, ry: number) => {
    addR(P.cyl(0.0022, 0.003, h, 5, x, y, z), '#e6dfcf');
    if (!banner) return addR(P.box(0.03, 0.02, 0.002, 0.015, h - 0.024, 0).rotateY(ry).translate(x, y, z), '#ffffff', { tint: 1 });
    for (const p of stillCloth(banner, 0.034, 0.022, h - 0.014)) addR(p.geo.rotateY(ry).translate(x, y, z), p.color, { tint: p.tint });
  };
  const lantern = (x: number, y: number, z: number) => {
    addR(P.cyl(0.0008, 0.0008, 0.012, 3, x, y - 0.012, z), DARK);
    addR(P.jitter(P.ico(1, 1), 0.04, 5).scale(0.0075, 0.009, 0.0075).translate(x, y - 0.02, z), '#d8402c', { glow: 1 });
  };

  /** Um trecho de muro: o corpo de tijolo em talude, o passadiço, o parapeito de fora com as ameias e a mureta de dentro. */
  const wallRun = (a: number, b: number) => {
    const s0 = Math.min(a, b), s1 = Math.max(a, b);
    if (s1 - s0 < 0.01) return;
    addC(loft(samples(s0, s1).map((s) => {
      const y = top(s), f = foot(s), [rx, rz] = pt(s, -W), [lx, lz] = pt(s, W), [rfx, rfz] = pt(s, -B), [lfx, lfz] = pt(s, B);
      return [[rfx, f, rfz], [rx, y, rz], [lx, y, lz], [lfx, f, lfz]] as V3[];
    }), [false, false]), brick, { grad: [0.74, 1.0, 0, 1] });
    // A base de granito por fora do tijolo.
    addC(loft(samples(s0, s1).map((s) => {
      const f = foot(s), [ax, az] = pt(s, -B - 0.004), [bx, bz] = pt(s, B + 0.004);
      const ya = gr(s, -B) + MUR.plinth, yb = gr(s, B) + MUR.plinth;
      return [[ax, f, az], [ax, ya, az], [bx, yb, bz], [bx, f, bz]] as V3[];
    }), [false, false]), stone, { grad: [0.78, 0.98, 0, 1] });
    addC(bar(s0, s1, -W + MUR.wallT, W - MUR.wallT, 0, 0.002), PAVE);
    const o = side > 0 ? [W - MUR.wallT, W] : [-W, -W + MUR.wallT], i = side > 0 ? [-W, -W + MUR.wallT] : [W - MUR.wallT, W];
    addC(bar(s0, s1, o[0], o[1], -0.002, MUR.parapet), brick, { grad: [0.9, 1.04, 0, 1] });
    addC(bar(s0, s1, i[0], i[1], -0.002, MUR.inner), brick, { grad: [0.9, 1.04, 0, 1] });
    // As ameias: do lado de fora, cada uma na altura do passadiço ali (na encosta elas descem em degraus).
    const m = Math.max(1, Math.floor((s1 - s0) / MUR.merlonGap));
    for (let k = 0; k < m; k++) {
      const s = s0 + ((s1 - s0) * (k + 0.5)) / m;
      addC(place(P.box(MUR.merlonW, MUR.merlon, MUR.wallT), s, side * (W - MUR.wallT / 2), top(s) + MUR.parapet - 0.001), brick, { grad: [0.92, 1.06, 0, 1] });
    }
    // Os degraus do passadiço onde a encosta é forte: frisos escuros de través, um a cada degrau.
    for (let s = s0 + 0.01; s < s1 - 0.01; s += 0.012) {
      const d = (top(s + 0.006) - top(s - 0.006)) / 0.012;
      if (Math.abs(d) < 0.32) continue;
      addC(place(P.box(0.003, 0.0026, 2 * (W - MUR.wallT) - 0.002), s, 0, top(s) + 0.001), '#6e6a63');
    }
  };

  /** Torre de vigia de dois andares: o pé maciço até o passadiço, o andar das janelas em arco, as ameias e, em algumas, a casinha de guarda. */
  const tower = (t: number, hut: boolean) => {
    const T = MUR.tower / 2, h = plan.heading(t);
    let f = Infinity, g = -Infinity;
    for (const [u, v] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const [x, z] = pt(t + u * T, v * T), y = ground(x + ox, z + oz);
      f = Math.min(f, y);
      g = Math.max(g, y);
    }
    f -= 0.05;
    const y = top(t), yt = y + MUR.towerH;
    const local: KPart[] = [
      { geo: P.box(2 * T + 0.012, g + MUR.plinth + 0.006 - f, 2 * T + 0.012), color: stone, grad: [0.72, 0.98, 0, g - f] },
      { geo: P.box(2 * T, yt - f, 2 * T), color: brick, grad: [0.74, 1.02, 0, yt - f] },
      { geo: P.box(2 * T + 0.008, 0.006, 2 * T + 0.008, 0, y - f - 0.004), color: PAVE },
      { geo: P.box(2 * T + 0.01, 0.007, 2 * T + 0.01, 0, yt - f - 0.007), color: PAVE },
    ];
    // Portas em arco para o passadiço (as duas faces ao longo da muralha) e três janelas em arco de cada lado.
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const along = Math.abs(Math.sin(a)) > 0.5;
      const ws = along ? [0] : [-0.042, 0, 0.042];
      for (const x of ws) {
        for (const g2 of archHole(along ? 0.026 : 0.016, along ? 0.03 : 0.022)) local.push({ geo: g2.translate(x, y - f + (along ? 0.002 : 0.022), T + 0.0016).rotateY(a), color: DARK });
      }
    }
    // O parapeito do terraço e as ameias, quatro por lado.
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      local.push({ geo: P.box(2 * T, 0.01, MUR.wallT, 0, yt - f, T - MUR.wallT / 2).rotateY(a), color: brick });
      for (const x of [-0.054, -0.018, 0.018, 0.054]) local.push({ geo: P.box(0.02, 0.016, MUR.wallT, x, yt - f + 0.01, T - MUR.wallT / 2).rotateY(a), color: brick, grad: [0.92, 1.06, 0, 1] });
    }
    // O braseiro do farol num canto do terraço (o fogo é do remate).
    const bx = -T * 0.5, bz = -side * T * 0.5;
    local.push({ geo: P.cyl(0.013, 0.016, 0.014, 7, bx, yt - f, bz), color: stone });
    if (hut) {
      // Casinha de guarda: paredes de cal, porta de laca, telhado cinza de duas águas com a cumeeira ao longo da muralha.
      local.push({ geo: P.box(0.07, 0.04, 0.05, 0.014, yt - f, side * 0.016), color: PLASTER, grad: [0.88, 1.04, yt - f, yt - f + 0.04] });
      local.push({ geo: P.box(0.012, 0.024, 0.003, 0.014, yt - f, side * 0.016 - 0.0255), color: red });
      local.push({ geo: P.box(0.012, 0.01, 0.003, -0.012, yt - f + 0.02, side * 0.016 - 0.0255), color: win, glow: 0.9 });
      local.push({ geo: prism(0.066, 0.026, 0.084, yt - f + 0.04, 0.014, side * 0.016, true), color: tile, grad: [0.86, 1.06, yt - f + 0.04, yt - f + 0.066] });
      local.push({ geo: P.box(0.088, 0.005, 0.007, 0.014, yt - f + 0.064, side * 0.016), color: DARK });
    }
    for (const p of local) addC(place(p.geo, t, 0, f, h), p.color, { tint: p.tint, glow: p.glow, grad: p.grad && [p.grad[0], p.grad[1], p.grad[2] + f, p.grad[3] + f] });
    const [x, z] = pt(t), c = Math.cos(h), sn = Math.sin(h);
    beacons.push([x + ox + c * bx - sn * bz, yt + 0.014, z + oz + sn * bx + c * bz, t]);
    return { x: x + ox, z: z + oz, yt, h };
  };

  // ---- etapa 0: a passagem fortificada
  const gx = pt(sg), hg = plan.heading(sg);
  let gTop = 0, gFoot = 0, gMid = 0;
  {
    const D = MUR.gateDepth / 2;
    let lo = Infinity, hi = -Infinity;
    for (const [u, v] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1]]) {
      const y = gr(sg + u * gh, v * D);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    gMid = gr(sg);
    gFoot = lo - 0.05;
    gTop = Math.max(top(sg) + 0.026, hi + MUR.gateH);
    const ow = MUR.arch, ys = gMid + MUR.spring;
    // O bloco do portão com o túnel em arco de través: a forma no plano (ao longo, y), extrudada de través.
    const sh = new THREE.Shape();
    sh.moveTo(-gh, gFoot);
    sh.lineTo(-ow, gFoot);
    sh.lineTo(-ow, ys);
    sh.absarc(0, ys, ow, Math.PI, 0, true);
    sh.lineTo(ow, gFoot);
    sh.lineTo(gh, gFoot);
    sh.lineTo(gh, gTop);
    sh.lineTo(-gh, gTop);
    sh.lineTo(-gh, gFoot);
    const ex = new THREE.ExtrudeGeometry(sh, { depth: 2 * D, bevelEnabled: false, curveSegments: 10 });
    const g = ex.index ? ex.toNonIndexed() : ex;
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    const at = (geo: THREE.BufferGeometry) => geo.rotateY(-hg).translate(gx[0], 0, gx[1]);
    addC(at(g.translate(0, 0, -D)), brick, { grad: [0.72, 1.0, gFoot, gTop] });
    // A base de granito dos dois lados do túnel e as ombreiras e a aduela de pedra clara do arco, nas duas faces.
    for (const sx of [-1, 1]) addC(at(P.box(gh - ow - 0.002 + 0.008, hi + MUR.plinth + 0.012 - gFoot, 2 * D + 0.012, sx * ((gh + ow) / 2 + 0.003), gFoot)), stone, { grad: [0.72, 0.98, gFoot, hi] });
    for (const sz of [-1, 1]) {
      const ring = new THREE.RingGeometry(ow, ow + 0.009, 10, 1, 0, Math.PI).translate(0, ys, sz * (D + 0.0012));
      if (sz < 0) ring.rotateY(Math.PI);
      addC(at(ring), '#c6bfb0');
      for (const sx of [-1, 1]) addC(at(P.box(0.009, ys - gMid + 0.01, 0.004, sx * (ow + 0.0045), gMid - 0.01, sz * (D + 0.0005))), '#c6bfb0');
    }
    // As duas folhas do portão, de laca escura, abertas para dentro contra as paredes do túnel, perto da face de fora.
    for (const sx of [-1, 1]) addC(at(P.box(0.004, ys - gMid + ow * 0.7, 0.034, sx * (ow - 0.003), gMid, side * (D - 0.022))), DOOR);
    // A placa com o nome do passo, na face de fora, sobre o arco.
    addC(at(P.box(0.078, 0.032, 0.004, 0, ys + ow + 0.014, side * (D + 0.001))), GOLD);
    addC(at(P.box(0.07, 0.025, 0.004, 0, ys + ow + 0.0175, side * (D + 0.002))), '#1f2b3c');
    // O piso do alto, o parapeito e as ameias dos dois lados compridos.
    addC(at(P.box(2 * gh, 0.003, 2 * D, 0, gTop)), PAVE);
    for (const sz of [-1, 1]) {
      addC(at(P.box(2 * gh, MUR.parapet, MUR.wallT, 0, gTop - 0.002, sz * (D - MUR.wallT / 2))), brick);
      for (let k = 0; k < 9; k++) addC(at(P.box(MUR.merlonW, MUR.merlon, MUR.wallT, -gh + ((k + 0.5) * 2 * gh) / 9, gTop + MUR.parapet - 0.003, sz * (D - MUR.wallT / 2))), brick, { grad: [0.92, 1.06, 0, 1] });
    }
  }
  bays.push(verts);
  works.push([{ x: gx[0] + ox, z: gx[1] + oz, y0: gMid - 0.02, y1: gTop, ry: hg }]);

  // ---- etapas do meio: os trechos e as torres, da passagem para fora, os dois lados juntos
  const steps = Math.max(fs.length, bs.length);
  let hut = 0;
  for (let i = 0; i < steps; i++) {
    const heads: WallGeo['works'][number] = [];
    for (const seg of [fs[i], bs[i]]) {
      if (!seg) continue;
      wallRun(seg.a, seg.b);
      const last = seg === fs[fs.length - 1] || seg === bs[bs.length - 1];
      const tw = tower(seg.tower, last || hut++ % 2 === 0);
      const sm = (seg.a + seg.b) / 2, [mx, mz] = pt(sm);
      heads.push({ x: mx + ox, z: mz + oz, y0: Math.min(gr(sm), gr(seg.b)) - 0.02, y1: tw.yt, ry: plan.heading(sm) });
    }
    bays.push(verts);
    works.push(heads);
  }
  // Sem o segundo braço, o toco de muro do outro lado da passagem.
  if (!plan.ends[1] && L - sg - gh > 0.02) {
    wallRun(sg + gh, L);
    bays[bays.length - 1] = verts;
  }

  // ---- última etapa: o pavilhão da passagem (dois beirais, colunas de laca, telhado cinza de beirais erguidos)
  {
    const at = (geo: THREE.BufferGeometry) => geo.rotateY(-hg).translate(gx[0], 0, gx[1]);
    const y0 = gTop;
    addC(at(P.box(0.24, 0.01, 0.16, 0, y0)), '#c6bfb0');
    const yc = y0 + 0.01;
    addC(at(P.box(0.17, 0.062, 0.1, 0, yc)), '#7a2e24', { grad: [0.86, 1.04, yc, yc + 0.062] });
    for (const x of [-0.1, -0.05, 0, 0.05, 0.1]) for (const z of [-0.064, 0.064]) addC(at(P.cyl(0.0045, 0.0045, 0.062, 6, x, yc, z)), red);
    for (const z of [-0.051, 0.051]) for (const x of [-0.06, 0.06]) addC(at(P.box(0.03, 0.03, 0.003, x, yc + 0.018, z)), win, { glow: 0.6 });
    addC(at(P.box(0.022, 0.04, 0.003, 0, yc, side * 0.051)), DOOR);
    const hip = (y: number, w0: number, d0: number, w1: number, d1: number, hh: number) =>
      loft([
        [[w0, y, -d0], [w0, y, d0], [-w0, y, d0], [-w0, y, -d0]],
        [[w1, y + hh, -d1], [w1, y + hh, d1], [-w1, y + hh, d1], [-w1, y + hh, -d1]],
      ] as V3[][], [true, true]);
    const eave = (y: number, w0: number, d0: number) => {
      // Os cantos do beiral erguidos, como os da China.
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) addC(at(P.strut([sx * (w0 - 0.006), y + 0.002, sz * (d0 - 0.006)], [sx * (w0 + 0.012), y + 0.016, sz * (d0 + 0.012)], 0.005)), tile);
    };
    const y1 = yc + 0.062;
    addC(at(hip(y1, 0.135, 0.1, 0.098, 0.064, 0.022)), tile, { grad: [0.84, 1.04, y1, y1 + 0.022] });
    eave(y1, 0.135, 0.1);
    const y2 = y1 + 0.02;
    addC(at(P.box(0.15, 0.036, 0.082, 0, y2)), '#7a2e24', { grad: [0.86, 1.04, y2, y2 + 0.036] });
    for (const x of [-0.07, -0.035, 0, 0.035, 0.07]) for (const z of [-0.043, 0.043]) addC(at(P.cyl(0.0035, 0.0035, 0.036, 6, x, y2, z)), red);
    for (const z of [-0.0425, 0.0425]) for (const x of [-0.05, 0.05]) addC(at(P.box(0.028, 0.02, 0.003, x, y2 + 0.009, z)), win, { glow: 0.6 });
    // A placa do pavilhão, azul-escura com moldura de ouro.
    addC(at(P.box(0.046, 0.02, 0.003, 0, y2 + 0.012, side * 0.045)), GOLD);
    addC(at(P.box(0.04, 0.015, 0.003, 0, y2 + 0.0145, side * 0.046)), '#1f2b3c');
    const y3 = y2 + 0.036;
    addC(at(hip(y3, 0.122, 0.086, 0.086, 0.034, 0.026)), tile, { grad: [0.84, 1.04, y3, y3 + 0.026] });
    eave(y3, 0.122, 0.086);
    const y4 = y3 + 0.026;
    addC(at(prism(0.068, 0.026, 0.172, y4, 0, 0, true)), tile, { grad: [0.88, 1.08, y4, y4 + 0.026] });
    addC(at(P.box(0.18, 0.007, 0.008, 0, y4 + 0.023)), DARK);
    for (const sx of [-1, 1]) addC(at(P.box(0.008, 0.018, 0.007, sx * 0.088, y4 + 0.02)), DARK);
  }
  bays.push(verts);
  works.push([{ x: gx[0] + ox, z: gx[1] + oz, y0: gTop, y1: gTop + 0.17, ry: hg }]);

  // ---------------------------------------------------------------- remate: bandeiras, lanternas e o fogo dos faróis
  {
    const D = MUR.gateDepth / 2, c = Math.cos(hg), sn = Math.sin(hg);
    const w = (x: number, z: number): [number, number] => [gx[0] + c * x - sn * z, gx[1] + sn * x + c * z];
    for (const [x, z] of [[-gh + 0.02, D - 0.02], [gh - 0.02, D - 0.02], [-gh + 0.02, -D + 0.02], [gh - 0.02, -D + 0.02]]) {
      const [fx, fz] = w(x, z);
      flag(fx, gTop, fz, 0.12, -hg + 0.4);
    }
    // As lanternas vermelhas sob o beiral de baixo do pavilhão, nas duas faces.
    for (const z of [-0.09, 0.09]) for (const x of [-0.07, 0.07]) {
      const [lx, lz] = w(x, z);
      lantern(lx, gTop + 0.084, lz);
    }
  }
  for (const [x, y, z] of beacons) addR(P.jitter(P.oct(1), 0.2, 3).scale(0.008, 0.011, 0.008).translate(x - ox, y - 0.004, z - oz), '#ff9a3c', { glow: 1 });
  // Bandeiras nas torres das pontas.
  for (const t of [plan.towers[0], plan.ends[1] ? plan.towers[plan.towers.length - 1] : -1]) {
    if (t === undefined || t < 0) continue;
    const [x, z] = pt(t, -side * 0.05);
    flag(x, top(t) + MUR.towerH, z, 0.1, -plan.heading(t) + 0.4);
  }

  const bodyGeo = sculpt(P, body);
  if (bodyGeo.attributes.position.count !== verts) bays.fill(bodyGeo.attributes.position.count);
  return { base: sculpt(P, base), body: bodyGeo, bays, crown: sculpt(P, crown), works, walk, beacons, gateTop: gTop };
}

/** O guarda Ming da ronda: o casaco acolchoado vermelho, o capacete de ferro e a lança. +x é a frente; os pés em y = 0. */
export function guardGeometry(P: Prims, coat: Col): THREE.BufferGeometry {
  return P.kit([
    { geo: P.box(0.009, 0.01, 0.013), color: '#3a322c' },
    { geo: P.cyl(0.0088, 0.0115, 0.024, 6, 0, 0.009), color: coat, grad: [0.85, 1.05, 0.009, 0.033] },
    { geo: P.box(0.004, 0.012, 0.022, 0, 0.022), color: '#2e2a26' },
    { geo: P.ico(0.0075).translate(0, 0.04, 0), color: '#c99a72' },
    { geo: P.cone(0.0105, 0.012, 7, 0, 0.042), color: '#4a4c50' },
    { geo: P.cyl(0.0012, 0.0012, 0.004, 4, 0, 0.054), color: '#b8322c' },
    { geo: P.cyl(0.0011, 0.0011, 0.07, 4, 0.004, 0.0, 0.012), color: '#5a4030' },
    { geo: P.cone(0.0025, 0.012, 4, 0.004, 0.07, 0.012), color: '#b8bcc2' },
  ]);
}
