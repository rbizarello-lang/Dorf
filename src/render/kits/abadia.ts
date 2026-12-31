import * as THREE from 'three/webgpu';
import { figureColors } from '../boardClarity';
import { tuft } from './arvore';
import { block, lathe, sculpt, wedge, type SPart } from './escultura';
import type { Prims } from './inverno';
import { arch, box, cut, foot, gateway, leaf, post, rect, XY, ZY, type P2, type Side } from './recorte';

// A abadia de Sénanque (1148), o segredo causado da Provença: igreja românica cisterciense de pedra sem enfeite. O que dá vida à parede
// lisa é o que a regra de São Bernardo deixava: contraforte, cornija de cachorros, a aduela em volta de cada fresta e a laje do telhado.
// A cabeceira (a abside) olha para +x e a fachada para -x; o claustro e a ala dos monges ficam ao sul (-z). Ao norte vai a lavanda do campo,
// de verdade (`bed` do efeito, em `src/themes/provenca.ts`), e não parte deste kit. ~0,17 de comprimento antes da escala do ovo.

// O calcário claro e a lauze cinza se afastam do campo em volta (`?bichos=base` volta).
const STONE = figureColors ? '#f0e3c6' : '#dec79c', PALE = '#f7eed8', EDGE = '#d9c9a4';
const LAUZE = figureColors ? ['#6e635a', '#7b7066', '#655b54', '#857a6e'] : ['#a39380'];
const DARK = '#3a332c', DUSK = '#ffd59b', WOOD = '#6a4a34';

const dado = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/**
 * Água de lauze: `rows` fiadas em degrau, da beira (`y`) à cumeeira, cada uma partida em lajes desiguais de tons vizinhos. Corre ao longo de x,
 * de `x0` a `x1`, e desce para o lado `s` de z; `half` é a meia largura com o beiral.
 */
function slope(x0: number, x1: number, y: number, rise: number, half: number, s: 1 | -1, rows: number, seed: number): SPart[] {
  const out: SPart[] = [], lip = 0.0016, tones = LAUZE.map(() => [] as THREE.BufferGeometry[]);
  for (let i = 0; i < rows; i++) {
    const a = half * (1 - i / rows), b = half * (1 - (i + 1.25) / rows), ya = y + (rise * i) / rows, yb = y + (rise * Math.min(rows, i + 1.25)) / rows;
    const section: P2[] = [[s * a, ya], [s * a, ya + lip], [s * Math.max(0, b), yb + lip * 0.3]];
    const n = Math.max(2, Math.round((x1 - x0) / 0.0125));
    for (let k = 0, at = x0; k < n; k++) {
      const to = k === n - 1 ? x1 : x0 + ((k + 1 + (dado(seed + i * 17 + k) - 0.5) * 0.7) * (x1 - x0)) / n;
      // O lado de baixo não se vê; as pontas só na primeira e na última laje da fiada.
      const g = cut(ZY, section, k === 0 ? at : to, k === 0 ? to : at, { front: k === 0 || k === n - 1, skip: (p, q) => p === section[2] && q === section[0] });
      tones[Math.floor(dado(seed + i * 31 + k * 7) * tones.length)].push(g);
      at = to;
    }
  }
  tones.forEach((list, t) => list.forEach((geo) => out.push({ geo, color: LAUZE[t], grad: [0.86, 1.08, y, y + rise] })));
  return out;
}

/** Telhado de duas águas, com a cumeeira de lajes em pé. */
function lauze(x0: number, x1: number, d: number, y: number, rise: number, seed: number, rows = 5): SPart[] {
  return [
    ...slope(x0, x1, y, rise, d / 2, 1, rows, seed),
    ...slope(x0, x1, y, rise, d / 2, -1, rows, seed + 50),
    { geo: box(x1 - x0 + 0.001, 0.0028, 0.0046, (x0 + x1) / 2, y + rise, 0), color: '#5d554d' },
  ];
}
const turned = (parts: SPart[], x: number, z: number): SPart[] => parts.map((p) => ({ ...p, geo: p.geo.rotateY(Math.PI / 2).translate(x, 0, z) }));

/** Fresta de arco pleno na parede `side`: a aduela clara em volta, o peitoril e o vidro que acende nas vésperas. */
function slit(side: Side, u: number, y: number, w: number, h: number, wall: number, n = 6): SPart[] {
  const hole = (g: number): P2[] => [[u - w / 2 - g, y - g * 0.6], [u + w / 2 + g, y - g * 0.6], ...arch(u, w / 2 + g, y + h - w / 2, n)];
  return [
    { geo: leaf(side, hole(0.0022), wall, 0.0008), color: PALE },
    { geo: leaf(side, hole(0), wall, 0.0014), color: DUSK, glow: 0.7 },
    { geo: leaf(side, rect(u, y - 0.0034, w + 0.0062, 0.0022), wall, 0.0016), color: EDGE },
  ];
}

/** Cornija: a fiada saliente e os cachorros sob ela, ao longo de x, na face `z` virada para `s`. */
function cornice(x0: number, x1: number, y: number, z: number, s: 1 | -1): SPart[] {
  const n = Math.round((x1 - x0) / 0.0085), list: SPart[] = [{ geo: box(x1 - x0, 0.003, 0.0032, (x0 + x1) / 2, y - 0.003, z + s * 0.0014), color: PALE }];
  for (let i = 0; i < n; i++) list.push({ geo: box(0.0026, 0.003, 0.0024, x0 + ((i + 0.5) * (x1 - x0)) / n, y - 0.006, z + s * 0.0011), color: EDGE });
  return list;
}

/** Contraforte com o rebaixo inclinado no alto. */
const buttress = (x: number, z: number, s: 1 | -1, h: number, w = 0.0062, d = 0.005): SPart => {
  const a = z - s * 0.001, b = z + s * d;
  return { geo: cut(ZY, [[a, 0], [b, 0], [b, h - 0.006], [a, h]], x - w / 2, x + w / 2, { back: true, skip: foot(0) }), color: STONE, grad: [0.8, 1.04, 0, h] };
};

/** Uma galeria do claustro: a arcada aberta de verdade para o pátio, com o fundo na sombra, e a água de lajes que desce para ele. */
function gallery(len: number, arches: number, seed: number): SPart[] {
  const t = 0.012, h = 0.021, step = len / arches, list: SPart[] = [];
  // Corre ao longo de x, com o pátio em +z: a parede de fora em -t/2 e a arcada em +t/2.
  list.push({ geo: box(len + t, h + 0.004, 0.003, 0, 0, -t / 2 + 0.0015), color: STONE, grad: [0.82, 1.04, 0, h] });
  list.push({ geo: cut(XY, rect(0, 0.0015, len, h - 0.002), 0, 0.001, { front: false, back: true, skip: () => true }), color: DARK });
  for (let i = 0; i < arches; i++) {
    const c = -len / 2 + (i + 0.5) * step, a = c - step / 2, b = c + step / 2;
    list.push({ geo: cut(XY, gateway(a, b, 0.0018, [[b, h], [a, h]], c, step * 0.36, 0.0095, 6), t / 2, t / 2 - 0.0028, { skip: (p, q) => foot(0.0018)(p, q) || (p[1] >= h - 1e-6 && q[1] >= h - 1e-6) || (Math.abs(p[0] - q[0]) < 1e-9 && (p[0] === a || p[0] === b)) }), color: STONE, grad: [0.86, 1.06, 0, h] });
    // As colunas gêmeas de Sénanque no meio de cada arco.
    list.push({ geo: post(0.0011, 0.0088, c, 0.0018, t / 2 - 0.0008, 5, 0.0011), color: PALE }, { geo: box(0.0034, 0.0018, 0.003, c, 0.0104, t / 2 - 0.0012), color: EDGE });
  }
  list.push({ geo: box(len, 0.002, 0.0044, 0, 0, t / 2 - 0.001), color: EDGE });
  return [...list, ...slope(-len / 2 - t / 2, len / 2 + t / 2, h - 0.0005, 0.007, t + 0.003, 1, 3, seed).map((p) => ({ ...p, geo: p.geo.translate(0, 0, -t / 2 - 0.0008) }))];
}

export function abadiaGeometry(P: Prims): THREE.BufferGeometry {
  const NAVE_H = 0.05, TR_H = 0.047, D = 0.05, HZ = D / 2, WEST = -0.076, TX = 0.053;
  const parts: SPart[] = [
    // Adro de terra batida, que acaba antes da lavanda, e o caminho até a porta.
    { geo: P.jitter(lathe([[1, -0.004], [0.95, 0.0016], [0, 0.0016]], 18).scale(0.112, 1, 0.082), 0.007, 9).translate(0.002, 0, -0.045), color: '#b9a98a', soft: 50 },
    // Nave: o embasamento, a parede e a empena da fachada oeste.
    { geo: block(0.115, 0.005, D + 0.004, 0.0012, -0.02, 0, 0), color: EDGE },
    { geo: block(0.112, NAVE_H, D, 0.0012, -0.02, 0, 0), color: STONE, grad: [0.84, 1.06, 0, NAVE_H] },
    { geo: cut(ZY, [[-HZ, NAVE_H - 0.001], [HZ, NAVE_H - 0.001], [0, NAVE_H + 0.0225]], WEST, WEST + 0.01), color: STONE, grad: [0.96, 1.1, NAVE_H, NAVE_H + 0.02] },
    ...lauze(WEST - 0.002, 0.036, D + 0.008, NAVE_H, 0.026, 3, 6),
    // A fachada: as duas portas baixas dos irmãos (sem portal no meio, como manda Cister), as duas frestas e a rosácea.
    ...[-0.0145, 0.0145].flatMap((z): SPart[] => [
      { geo: leaf('l', [[z - 0.0062, 0.001], [z + 0.0062, 0.001], ...arch(z, 0.0062, 0.0135, 8)], WEST, 0.0009), color: PALE },
      { geo: leaf('l', [[z - 0.0042, 0.001], [z + 0.0042, 0.001], ...arch(z, 0.0042, 0.0135, 8)], WEST, 0.0016), color: WOOD },
      { geo: box(0.005, 0.0022, 0.014, WEST - 0.002, 0, z), color: EDGE },
      ...slit('l', z * 0.62, 0.0285, 0.0042, 0.0135, WEST),
    ]),
    { geo: new THREE.RingGeometry(0.0058, 0.0082, 14).rotateY(-Math.PI / 2).translate(WEST - 0.0012, NAVE_H + 0.0058, 0), color: PALE },
    { geo: new THREE.CircleGeometry(0.0058, 14).rotateY(-Math.PI / 2).translate(WEST - 0.0009, NAVE_H + 0.0058, 0), color: DUSK, glow: 0.8 },
    ...[0, 1, 2].map((k): SPart => ({ geo: P.box(0.0008, 0.0112, 0.0009).translate(0, -0.0056, 0).rotateX((k * Math.PI) / 3).translate(WEST - 0.0016, NAVE_H + 0.0058, 0), color: PALE })),
    // Paredes compridas: contrafortes, frestas entre eles e a cornija de cachorros.
    ...([1, -1] as const).flatMap((s): SPart[] => [
      ...[-0.0735, -0.0475, -0.0215, 0.0045, 0.0305].map((x) => buttress(x, s * HZ, s, 0.041)),
      ...[-0.0605, -0.0345, -0.0085, 0.0175].flatMap((x) => slit(s > 0 ? 'b' : 'f', x, 0.0245, 0.0044, 0.0145, s * HZ)),
      ...cornice(WEST, 0.036, NAVE_H, s * HZ, s),
    ]),
    // Transepto, com a fresta e o óculo em cada ponta.
    { geo: block(0.034, TR_H, 0.096, 0.0012, TX, 0, 0), color: STONE, grad: [0.84, 1.06, 0, TR_H] },
    ...turned(lauze(-0.05, 0.05, 0.041, TR_H, 0.022, 11), TX, 0),
    ...([1, -1] as const).flatMap((s): SPart[] => {
      const side: Side = s > 0 ? 'b' : 'f', z = s * 0.048;
      return [
        { geo: cut(XY, [[TX - 0.0168, TR_H - 0.001], [TX + 0.0168, TR_H - 0.001], [TX, TR_H + 0.0186]], z, z - s * 0.01), color: STONE, grad: [0.96, 1.1, TR_H, TR_H + 0.02] },
        ...[-0.0068, 0.0068].flatMap((u) => slit(side, TX + u, 0.0175, 0.0042, 0.017, z)),
        { geo: leaf(side, arch(TX, 0.0044, TR_H - 0.001, 12).concat(arch(TX, -0.0044, TR_H - 0.001, 12)), z, 0.0008), color: PALE },
        { geo: leaf(side, arch(TX, 0.0028, TR_H - 0.001, 12).concat(arch(TX, -0.0028, TR_H - 0.001, 12)), z, 0.0014), color: DUSK, glow: 0.7 },
        ...[-0.0145, 0.0145].map((u) => buttress(TX + u, z, s, 0.039)),
      ];
    }),
    // Abside em meia-roda e as absidíolas, com o meio cone de lauze em fiadas e as três frestas da cabeceira.
    ...([[0, 0.024, 0.042, 0.018, 12, 5], [0.0335, 0.0112, 0.029, 0.01, 8, 3], [-0.0335, 0.0112, 0.029, 0.01, 8, 3]] as const).flatMap(([z, r, h, up, seg, rows]): SPart[] => [
      { geo: wedge([[0, 0], [r, 0], [r, h], [0, h]], seg, -Math.PI / 2, Math.PI / 2).translate(0.07, 0, z), color: STONE, soft: 40, grad: [0.84, 1.06, 0, h] },
      { geo: wedge([[r, h - 0.003], [r + 0.0018, h - 0.003], [r + 0.0018, h]], seg, -Math.PI / 2, Math.PI / 2, [false, false]).translate(0.07, 0, z), color: PALE },
      ...Array.from({ length: rows }, (_, i): SPart => {
        const a = (r + 0.0034) * (1 - i / rows), b = (r + 0.0034) * (1 - (i + 1) / rows), y0 = h + (up * i) / rows, y1 = h + (up * (i + 1)) / rows;
        return { geo: wedge([[a, y0 - 0.0004], [a, y0 + 0.0013], [b, y1 + 0.0002]], seg, -Math.PI / 2, Math.PI / 2, [false, false]).translate(0.07, 0, z), color: LAUZE[i % LAUZE.length], grad: [0.88, 1.06, h, h + up] };
      }),
      ...(r > 0.02 ? [-0.75, 0, 0.75] : [0]).flatMap((a) => slit('r', 0, h * 0.42, r * 0.17, h * 0.34, r).map((p) => ({ ...p, geo: p.geo.rotateY(-a).translate(0.0702, 0, z) }))),
    ]),
    // Torre do cruzeiro: a base, a cornija, o par de arcos do sino em cada face e a pirâmide de lajes com a cruz.
    { geo: block(0.034, 0.018, 0.034, 0.0012, TX, TR_H + 0.01, 0), color: STONE, grad: [0.9, 1.04, TR_H + 0.01, TR_H + 0.03] },
    { geo: box(0.0365, 0.0022, 0.0365, TX, 0.0745, 0), color: PALE },
    { geo: block(0.032, 0.031, 0.032, 0.0012, TX, 0.0765, 0), color: STONE, grad: [0.96, 1.08, 0.076, 0.108] },
    ...(['f', 'b', 'l', 'r'] as const).flatMap((side): SPart[] => {
      const c = side === 'f' || side === 'b' ? TX : 0, wall = (side === 'f' || side === 'l' ? -0.016 : 0.016) + (side === 'l' || side === 'r' ? TX : 0);
      return [-0.0056, 0.0056].flatMap((u): SPart[] => {
        const hole = (g: number): P2[] => [[c + u - 0.0034 - g, 0.084], [c + u + 0.0034 + g, 0.084], ...arch(c + u, 0.0034 + g, 0.0965, 7)];
        return [{ geo: leaf(side, hole(0.0016), wall, 0.0008), color: PALE }, { geo: leaf(side, hole(0), wall, 0.0014), color: DARK }];
      });
    }),
    { geo: box(0.0372, 0.0026, 0.0372, TX, 0.1062, 0), color: PALE },
    ...Array.from({ length: 5 }, (_, i): SPart => {
      const a = 0.0285 * (1 - i / 5), b = 0.0285 * (1 - (i + 1) / 5), y0 = 0.1086 + 0.0052 * i;
      return { geo: lathe([[a, y0], [a, y0 + 0.0014], [b, y0 + 0.0053]], 4).rotateY(Math.PI / 4).translate(TX, 0, 0), color: LAUZE[(i * 3) % LAUZE.length] };
    }),
    { geo: P.box(0.0011, 0.0105, 0.0011, TX, 0.1345, 0), color: DARK },
    { geo: P.box(0.0011, 0.0011, 0.006, TX, 0.1408, 0), color: DARK },
    // Ala dos monges (dormitório em cima, sala do capítulo embaixo), saindo do transepto para o sul, com a chaminé redonda do calefatório.
    { geo: block(0.034, 0.044, 0.07, 0.0012, 0.023, 0, -0.068), color: STONE, grad: [0.84, 1.06, 0, 0.044] },
    ...turned(lauze(-0.037, 0.035, 0.041, 0.044, 0.02, 23), 0.023, -0.068),
    { geo: cut(XY, [[0.0062, 0.043], [0.0398, 0.043], [0.023, 0.0605]], -0.103, -0.093), color: STONE },
    ...[-0.042, -0.054, -0.066, -0.078, -0.09].flatMap((z) => [...slit('r', z, 0.0295, 0.0032, 0.0085, 0.04, 4), ...slit('r', z, 0.0095, 0.0042, 0.0115, 0.04, 5)]),
    ...[0.0155, 0.0305].flatMap((x) => [...slit('f', x, 0.0295, 0.0034, 0.0095, -0.103, 4), ...slit('f', x, 0.0095, 0.0044, 0.012, -0.103, 5)]),
    { geo: lathe([[0.0042, 0.05], [0.0038, 0.0745], [0.0052, 0.0755], [0.0052, 0.0775], [0.0012, 0.086], [0, 0.0862]], 8, 0.034, -0.087), color: STONE, soft: 35 },
    // Claustro: o pátio de relva em cruz, o poço no meio, os buxos dos cantos e as quatro galerias.
    { geo: P.box(0.056, 0.0024, 0.036, -0.032, 0, -0.062), color: '#7f9060' },
    { geo: P.box(0.056, 0.0027, 0.004, -0.032, 0, -0.062), color: '#cdbd98' },
    { geo: P.box(0.004, 0.0027, 0.036, -0.032, 0, -0.062), color: '#cdbd98' },
    { geo: lathe([[0.0062, 0.002], [0.0062, 0.0078], [0.0044, 0.0078], [0.0044, 0.006], [0, 0.006]], 8, -0.032, -0.062), color: PALE },
    ...([[-0.047, -0.071], [-0.017, -0.071], [-0.047, -0.053], [-0.017, -0.053]] as const).map(([x, z], i): SPart => tuft(0.0044, [x, 0.0058, z], 500 + i, 1, { color: '#56703c', small: true, blunt: true })),
    ...([[0, 0.0195, 0.054, 5, Math.PI], [0, -0.0235, 0.054, 5, 0], [-0.033, -0.002, 0.034, 3, Math.PI / 2], [0.033, -0.002, 0.034, 3, -Math.PI / 2]] as const).flatMap(([x, z, len, n, turn], i) =>
      gallery(len, n, 70 + i * 9).map((p): SPart => ({ ...p, geo: p.geo.rotateY(turn).translate(x - 0.032, 0, z - 0.06) }))),
  ];
  return sculpt(P, parts);
}
