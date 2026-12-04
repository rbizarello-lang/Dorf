import * as THREE from 'three/webgpu';
import type { KitPart, KitTools } from './brasil';
import type { KPart, Prims } from './inverno';
import { block, curve, lathe, sculpt, sweep, wedge, type SPart, type V3 } from './escultura';
import { prism } from './cidade';

// Kits da Provença (sul da França, 1880 a 1935): o telhado de telha-canal, a lavanda em fileiras do campo em faixas,
// a borie de pedra seca da garrigue, o moinho de torre de pedra e a abadia cisterciense do segredo. As primitivas vêm
// do lib.ts por injeção (`KitTools`, `Prims`), sem import em ciclo. Convenções do lib: a frente fica em +x, o pé em
// y = 0; `tint = 1` deixa a cor da instância tingir a parte; `glow` acende à noite.

type Col = THREE.ColorRepresentation;

/** Kits esculpidos daqui (material de normais suaves, `reliefSoft`, escolhido em `Lib.material`). */
export const PROV_SCULPTED: ReadonlySet<string> = new Set(['egg:abadia', 'egg:lavoir', 'ground:borie']);

// ---------------------------------------------------------------- telhado de telha-canal

/**
 * Telhado de telha-canal (tuile romaine) do mas e da casa de aldeia: duas águas baixas (~22°, bem menos que o `gable`),
 * cumeeira ao longo de x, as fiadas de telha descendo da cumeeira ao beiral em sulcos e a génoise, as duas ou três fiadas
 * de telha em balanço sob o beiral, na cor clara da cal. Sem empena saliente: a parede sobe até o telhado. ~110 triângulos.
 */
export function canalRoof(T: KitTools, w: number, h: number, d: number): { parts: KitPart[]; top: number } {
  const o = 0.012; // o beiral passa pouco da parede: quem segura é a génoise
  const rh = 0.032; // da parede à cumeeira
  const W = w + o * 2, D = d + o * 2;
  const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
  g.scale(W, rh / 1.5, D / 1.732).translate(0, h + rh / 3, 0);
  const parts: KitPart[] = [{ geo: g, color: '#fff', tint: 1, bands: T.roofBands(h, h + rh) }];
  // Os canais: fiadas de telha que descem cada água (um prisma fino por fiada, a cor do telhado mais escura nos sulcos).
  const slope = Math.atan2(rh, D / 2), len = Math.hypot(rh, D / 2);
  const n = Math.max(5, Math.round(W / 0.024));
  for (let k = 0; k < n; k++) {
    const x = -W / 2 + (W * (k + 0.5)) / n;
    for (const s of [1, -1]) {
      const rib = new THREE.CylinderGeometry(0.0042, 0.0042, len, 3, 1, true).rotateY(Math.PI / 6);
      rib.rotateX((Math.PI / 2 + slope) * s).translate(x, h + rh / 2 + 0.0012, (s * D) / 4);
      parts.push({ geo: rib, color: '#c8c8c8', tint: 1 });
    }
  }
  // Cumeeira de telhas de capa e a génoise clara nas duas frentes (duas fiadas, a de baixo mais recuada).
  parts.push({ geo: new THREE.CylinderGeometry(0.0055, 0.0055, W + 0.004, 4, 1).rotateZ(Math.PI / 2).rotateX(Math.PI / 4).translate(0, h + rh + 0.0006, 0), color: '#9c9c9c', tint: 1 });
  for (const z of [d / 2, -d / 2]) {
    const s = Math.sign(z);
    parts.push({ geo: T.box(w + 0.012, 0.0045, 0.008, 0, h - 0.002, z + s * 0.004), color: '#ece4d2' });
    parts.push({ geo: T.box(w + 0.006, 0.004, 0.005, 0, h - 0.0065, z + s * 0.0025), color: '#dcd2bc' });
  }
  return { parts, top: h + rh };
}

// ---------------------------------------------------------------- lavanda em fileiras

const SAGE = '#7d8c6c';

/**
 * Touceira de lavanda do campo em faixas: um monte comprido de folhagem cinza-esverdeada ao longo da fileira (+x) com as
 * espigas roxas por cima (a cor da instância, a da faixa). Os montes vizinhos quase se tocam, e a fileira lê contínua.
 * `shoot` = a muda do canteiro ainda sem encaixe: só o monte de folha, menor. ~60 triângulos (muda: 20).
 */
export function lavenderRowGeometry(P: Prims, shoot = false): THREE.BufferGeometry {
  const leaf: KPart = { geo: P.jitter(P.ico(1, 0), 0.12, 31).scale(0.056, 0.024, 0.026).translate(0, 0.016, 0), color: SAGE, grad: [0.66, 1.06, 0, 0.038] };
  if (shoot) return P.kit([{ ...leaf, geo: leaf.geo.scale(0.6, 0.7, 0.62) }]);
  // As espigas: uma capa roxa mais estreita que a folha, que deixa o cinza-sálvia à vista nos lados da fileira.
  return P.kit([
    leaf,
    { geo: P.jitter(P.ico(1, 0), 0.1, 37).scale(0.05, 0.012, 0.016).translate(-0.004, 0.034, 0.001), color: '#fff', tint: 1, grad: [0.74, 1.12, 0.024, 0.046] },
    { geo: P.jitter(P.ico(1, 0), 0.1, 41).scale(0.03, 0.011, 0.012).translate(0.022, 0.037, -0.002), color: '#fff', tint: 1, grad: [0.8, 1.16, 0.028, 0.048] },
  ]);
}

// ---------------------------------------------------------------- borie da garrigue

/**
 * Borie: a cabana de pedra seca dos pastores da garrigue, sem argamassa nem madeira, a abóbada em falsa cúpula de fiadas
 * em balanço, cada uma um pouco para dentro da de baixo (o degrau das fiadas fica à vista), e a porta baixa de lintel de
 * laje virada para +x. A cor da instância tinge a pedra (calcário claro ou mais ocre). ~300 triângulos, poucas por mapa.
 */
export function borieGeometry(P: Prims): THREE.BufferGeometry {
  // Perfil em degraus: a fiada desce reta e a seguinte recua; o chanfro do vinco deixa a quina viva.
  const prof: [number, number][] = [[0.034, 0], [0.033, 0.014]];
  let r = 0.033, y = 0.014;
  for (const step of [0.0034, 0.0036, 0.0042, 0.0048, 0.0052, 0.0056, 0.0056, 0.005]) {
    r -= step;
    prof.push([r + step * 0.25, y + 0.0006], [r, y + 0.0062]);
    y += 0.0062;
  }
  prof.push([0.004, y + 0.003], [0, y + 0.0042]);
  return sculpt(P, [
    { geo: P.jitter(lathe(prof, 12), 0.0012, 7), color: '#fff', tint: 1, soft: 34, grad: [0.86, 1.1, 0, y] },
    // Porta: o vão escuro, os umbrais e o lintel de laje que passa da parede.
    { geo: P.box(0.006, 0.017, 0.011, 0.0318, 0, 0), color: '#2e2822' },
    { geo: P.box(0.012, 0.0042, 0.019, 0.0312, 0.017, 0), color: '#d9d0bd' },
    { geo: P.jitter(P.ico(1, 0), 0.1, 3).scale(0.0058, 0.0034, 0.0052).translate(0.03, 0.0024, 0.0098), color: '#b8ae9a' },
  ]);
}

// ---------------------------------------------------------------- moinho de torre

/**
 * Moinho de torre de pedra (o moinho de Fontvieille e os da Provença): torre redonda e caiada, um pouco afunilada, sem
 * galeria, com o boné cônico de telha e madeira que gira com as pás, o rabo de orientação atrás e a porta e as janelinhas
 * na torre. O eixo das pás fica no mesmo lugar do moinho holandês (y = 0,255, à frente em +z), então as pás de sempre servem.
 */
export function towerMillParts(wall: Col, roof: Col, det: Col, win: Col, door: Col): KitPart[] {
  const cyl = (rt: number, rb: number, h: number, seg: number, y = 0) => new THREE.CylinderGeometry(rt, rb, h, seg, 1).translate(0, y + h / 2, 0);
  return [
    { geo: cyl(0.078, 0.084, 0.016, 10), color: '#a89c88' },
    { geo: cyl(0.06, 0.068, 0.214, 10, 0.016), color: wall, grad: [0.84, 1.06, 0.016, 0.23] },
    // Boné: o tambor de madeira e o cone baixo de telha.
    { geo: cyl(0.063, 0.063, 0.014, 10, 0.226), color: det },
    { geo: new THREE.ConeGeometry(0.068, 0.05, 10, 1).translate(0, 0.265, 0), color: roof },
    { geo: new THREE.CylinderGeometry(0.007, 0.007, 0.04, 6).rotateX(Math.PI / 2).translate(0, 0.255, 0.064), color: '#4a3a30' },
    // Rabo: a vara que desce do boné até o chão, atrás, e o cabrestante em que se prende.
    { geo: strutGeo([0, 0.235, -0.05], [0, 0.03, -0.17], 0.006), color: det },
    { geo: new THREE.CylinderGeometry(0.008, 0.008, 0.03, 5).translate(0, 0.015, -0.172), color: det },
    // Porta em arco e duas janelinhas em lados opostos.
    { geo: new THREE.BoxGeometry(0.022, 0.044, 0.006).translate(0, 0.038, 0.066), color: door },
    { geo: new THREE.BoxGeometry(0.012, 0.016, 0.006).translate(0, 0.15, 0.06), color: win, glow: 1 },
    { geo: new THREE.BoxGeometry(0.006, 0.016, 0.012).translate(-0.06, 0.11, 0), color: win, glow: 1 },
  ];
}

function strutGeo(a: V3, b: V3, t: number) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const g = new THREE.BoxGeometry(t, len, t);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return g.applyQuaternion(q).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

// ---------------------------------------------------------------- abadia (segredo)

const STONE = '#dec79c';
const LAUZE = '#a39380';
const DARK = '#3a332c';

/** Telhado de duas águas de lauze (laje de pedra): cumeeira em x de `x0` a `x1`, águas para ±z. */
function lauzeRoof(P: Prims, x0: number, x1: number, d: number, y: number, rise: number, z = 0): KPart[] {
  const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
  g.scale(x1 - x0, rise / 1.5, d / 1.732).translate((x0 + x1) / 2, y + rise / 3, z);
  return [
    { geo: g, color: LAUZE, grad: [0.8, 1.08, y, y + rise] },
    { geo: P.box(x1 - x0 + 0.002, 0.003, 0.004, (x0 + x1) / 2, y + rise - 0.0012, z), color: '#6e6a62' },
  ];
}

/**
 * Abadia de Sénanque (1148), a cisterciense do vale da Sénancole: igreja românica de pedra sem enfeite, nave comprida
 * com telhado de lauze, transepto, a abside em meia-roda com as capelinhas, a torre quadrada baixa sobre o cruzeiro com
 * o telhado em pirâmide, o claustro e a ala dos monges ao sul (-z) e, ao norte (+z), as fileiras de lavanda que os monges
 * cultivam. A cabeceira (a abside) olha para +x. Monumento: ~0,17 de comprimento antes da escala do ovo.
 */
export function abadiaGeometry(P: Prims): THREE.BufferGeometry {
  const NAVE_H = 0.05, TR_H = 0.047;
  const parts: SPart[] = [
    // Adro de terra batida.
    { geo: P.jitter(lathe([[1, -0.004], [0.95, 0.0016], [0, 0.0016]], 14).scale(0.115, 1, 0.12), 0.01, 9).translate(0.0, 0, -0.012), color: '#b9a98a', soft: 50 },
    // Nave e o oitão da fachada oeste com o óculo.
    { geo: block(0.112, NAVE_H, 0.05, 0.0015, -0.02, 0, 0), color: STONE, grad: [0.86, 1.06, 0, NAVE_H] },
    ...lauzeRoof(P, -0.078, 0.036, 0.058, NAVE_H, 0.026),
    { geo: new THREE.CylinderGeometry(0.0062, 0.0062, 0.004, 10).rotateZ(Math.PI / 2).translate(-0.0775, 0.06, 0), color: '#ffd59b', glow: 0.8 },
    // Transepto (águas para ±x) e a abside em meia-roda com o telhado em meio cone.
    { geo: block(0.034, TR_H, 0.096, 0.0015, 0.053, 0, 0), color: STONE, grad: [0.86, 1.06, 0, TR_H] },
    ...lauzeRoof(P, -0.054, 0.054, 0.042, TR_H, 0.022).map((p) => ({ ...p, geo: p.geo.rotateY(Math.PI / 2).translate(0.053, 0, 0) })),
    { geo: wedge([[0, 0], [0.024, 0], [0.024, 0.042], [0, 0.042]], 10, -Math.PI / 2, Math.PI / 2).translate(0.07, 0, 0), color: STONE, soft: 40, grad: [0.86, 1.06, 0, 0.042] },
    { geo: wedge([[0, 0.042], [0.027, 0.042], [0, 0.06]], 10, -Math.PI / 2, Math.PI / 2).translate(0.07, 0, 0), color: LAUZE, soft: 40 },
    ...[0.032, -0.032].flatMap((z): SPart[] => [
      { geo: wedge([[0, 0], [0.011, 0], [0.011, 0.03], [0, 0.03]], 6, -Math.PI / 2, Math.PI / 2).translate(0.07, 0, z), color: STONE, soft: 40 },
      { geo: wedge([[0, 0.03], [0.013, 0.03], [0, 0.04]], 6, -Math.PI / 2, Math.PI / 2).translate(0.07, 0, z), color: LAUZE, soft: 40 },
    ]),
    // Torre do cruzeiro: o tambor quadrado, as aberturas do sino e a pirâmide de lauze.
    { geo: block(0.032, 0.05, 0.032, 0.0012, 0.053, TR_H + 0.01, 0), color: STONE, grad: [0.9, 1.08, TR_H, 0.11] },
    ...[[0.0165, 0], [-0.0165, 0], [0, 0.0165], [0, -0.0165]].map(([dx, dz]): SPart => ({ geo: P.box(dx ? 0.003 : 0.008, 0.013, dz ? 0.003 : 0.008, 0.053 + dx, 0.09, dz), color: DARK })),
    { geo: new THREE.ConeGeometry(0.026, 0.026, 4, 1).rotateY(Math.PI / 4).translate(0.053, 0.107 + 0.013, 0), color: LAUZE },
    // Frestas das janelas da nave (acendem à noite: as vésperas).
    ...[-0.06, -0.035, -0.01, 0.015].flatMap((x) => [0.0255, -0.0255].map((z): SPart => ({ geo: P.box(0.005, 0.014, 0.002, x, 0.026, z), color: '#ffd59b', glow: 0.7 }))),
    // Claustro ao sul: as quatro galerias baixas de telhado de uma água em volta do pátio verde.
    { geo: P.box(0.07, 0.002, 0.05, -0.032, 0, -0.062), color: '#7f9060' },
    ...cloister(P, -0.032, -0.062, 0.078, 0.058),
    // Ala dos monges (dormitório e sala do capítulo), saindo do transepto para o sul.
    { geo: block(0.034, 0.044, 0.07, 0.0015, 0.023, 0, -0.068), color: STONE, grad: [0.86, 1.06, 0, 0.044] },
    ...lauzeRoof(P, -0.035, 0.035, 0.042, 0.044, 0.02).map((p) => ({ ...p, geo: p.geo.rotateY(Math.PI / 2).translate(0.023, 0, -0.068) })),
    // Fileiras de lavanda ao norte, do jeito da foto de sempre: monte de folha cinza e a flor roxa por cima.
    ...[0.05, 0.068, 0.086].flatMap((z, i): SPart[] => {
      const path = curve([[-0.085, 0, z], [-0.02, 0, z + 0.003 * (i - 1)], [0.07, 0, z - 0.002]], 10);
      return [
        { geo: sweep(path.map(([x, , zz]) => [x, 0.008, zz] as V3), () => [0.0062, 0.0075], 6, 2.2), color: SAGE, soft: 70 },
        { geo: sweep(path.map(([x, , zz]) => [x, 0.0135, zz] as V3), () => [0.0048, 0.0042], 6, 2.2), color: '#7b6bb5', soft: 70, grad: [0.84, 1.14, 0.009, 0.018] },
      ];
    }),
  ];
  return sculpt(P, parts);
}

/** As quatro galerias do claustro, em volta do pátio de centro (`cx`, `cz`) e medidas `w` × `d`. */
function cloister(P: Prims, cx: number, cz: number, w: number, d: number): SPart[] {
  const t = 0.012, h = 0.022;
  const out: SPart[] = [];
  for (const [x, z, gw, gd] of [[cx, cz + d / 2 - t / 2, w, t], [cx, cz - d / 2 + t / 2, w, t], [cx - w / 2 + t / 2, cz, t, d - t * 2], [cx + w / 2 - t / 2, cz, t, d - t * 2]] as const) {
    out.push({ geo: P.box(gw, h, gd, x, 0, z), color: STONE });
    out.push({ geo: P.box(gw + 0.002, 0.004, gd + 0.002, x, h, z), color: LAUZE });
    // A arcada: a faixa escura dos arcos virada para o pátio.
    const fx = gw > gd ? 0 : Math.sign(cx - x) * (t / 2 + 0.0006), fz = gw > gd ? Math.sign(cz - z) * (t / 2 + 0.0006) : 0;
    out.push({ geo: P.box(gw > gd ? gw - 0.006 : 0.001, 0.011, gw > gd ? 0.001 : gd - 0.006, x + fx, 0.004, z + fz), color: DARK });
  }
  return out;
}

// ---------------------------------------------------------------- lavadouro (segredo)

/**
 * O lavadouro da aldeia (lavoir), segredo causado: o tanque de pedra cheio d'água, com a borda inclinada onde se bate a roupa,
 * a parede do fundo com a bica que o enche, o telhado de telha-canal de uma água sobre dois pilares, a escada que desce ao
 * rio na frente (+x, a água), a roupa estendida no varal ao lado e o cesto. ~0,1 de lado antes da escala do ovo.
 */
export function lavoirGeometry(P: Prims): THREE.BufferGeometry {
  const PAVE = '#d6c8aa', WATER = '#7fb0b4', TILE = '#bb6a40', CANAL = '#94492c', LINEN = '#f4f1ea';
  const parts: SPart[] = [
    // O lajeado e o tanque: quatro muretes baixos com a capa clara e a água dentro.
    { geo: block(0.1, 0.006, 0.094, 0.002, 0, 0, 0), color: PAVE, grad: [0.9, 1.02, 0, 0.006] },
    { geo: P.box(0.058, 0.012, 0.04, 0.008, 0.004, 0), color: WATER },
  ];
  for (const [w, d, x, z] of [[0.072, 0.007, 0.008, 0.0235], [0.072, 0.007, 0.008, -0.0235], [0.007, 0.04, -0.0245, 0], [0.007, 0.04, 0.0405, 0]] as const) {
    parts.push({ geo: P.box(w, 0.018, d, x, 0, z), color: STONE, grad: [0.86, 1.04, 0, 0.018] });
    // A pedra de bater: a capa inclinada para dentro do tanque, nos lados compridos.
    const tilt = d < w ? -Math.sign(z) * 0.35 : 0;
    parts.push({ geo: new THREE.BoxGeometry(w + 0.002, 0.003, d + 0.004).rotateX(tilt).translate(x, 0.0195, z), color: '#e8dcc4' });
  }
  // A parede do fundo, a bica de bronze com o fio d'água e a máscara de pedra.
  parts.push({ geo: block(0.01, 0.058, 0.094, 0.0012, -0.045, 0, 0), color: STONE, grad: [0.86, 1.05, 0, 0.058] });
  // O cilindro nasce com o pé em y = 0: deitado, vai de x = -0,014 a 0, e a ponta da bica fica sobre a água (x > -0,021).
  parts.push({ geo: P.cyl(0.0022, 0.0022, 0.014, 6).rotateZ(Math.PI / 2).translate(-0.019, 0.034, 0), color: '#6a6a52' });
  parts.push({ geo: P.box(0.003, 0.018, 0.0024, -0.0175, 0.016, 0), color: '#cfe6ea' });
  parts.push({ geo: lathe([[0.008, 0], [0.008, 0.004], [0.006, 0.01], [0, 0.012]], 8).rotateZ(-Math.PI / 2).translate(-0.04, 0.034, 0), color: '#e8dcc4', soft: 40 });
  // Os dois pilares da frente e o telhado de uma água, caindo do fundo para a frente, com os canais das telhas.
  for (const z of [0.042, -0.042]) parts.push({ geo: block(0.009, 0.046, 0.009, 0.001, 0.046, 0, z), color: STONE, grad: [0.86, 1.04, 0, 0.046] });
  const ang = -Math.atan2(0.014, 0.1);
  parts.push({ geo: new THREE.BoxGeometry(0.112, 0.005, 0.104).rotateZ(ang).translate(0.002, 0.053, 0), color: TILE });
  for (let i = 0; i < 10; i++) parts.push({ geo: new THREE.BoxGeometry(0.114, 0.004, 0.005).rotateZ(ang).translate(0.002, 0.0565, -0.045 + i * 0.01), color: CANAL });
  // A escada que desce do lajeado para o rio.
  for (let i = 0; i < 3; i++) parts.push({ geo: P.box(0.008, 0.005 - i * 0.0015, 0.03, 0.054 + i * 0.008, 0, 0), color: PAVE });
  // A roupa: lençóis dobrados na borda do tanque, o cesto de vime e o varal com as peças estendidas ao lado.
  parts.push({ geo: new THREE.BoxGeometry(0.016, 0.002, 0.012).rotateX(0.35).translate(0.0, 0.022, 0.024), color: LINEN });
  parts.push({ geo: new THREE.BoxGeometry(0.014, 0.002, 0.011).rotateX(-0.35).translate(0.02, 0.022, -0.024), color: '#d6e2ec' });
  parts.push({ geo: lathe([[0.006, 0], [0.009, 0.006], [0.0095, 0.009], [0, 0.009]], 10, 0.03, 0.036).translate(0, 0.006, 0), color: '#a8834e', soft: 40 });
  parts.push({ geo: P.ico(0.0065, 0).scale(1, 0.5, 1).translate(0.03, 0.0155, 0.036), color: LINEN });
  for (const x of [-0.035, 0.04]) parts.push({ geo: P.box(0.003, 0.036, 0.003, x, 0, 0.066), color: '#7a6248' });
  parts.push({ geo: P.box(0.076, 0.0012, 0.0012, 0.0025, 0.034, 0.066), color: '#e8e2d4' });
  for (const [x, w, h, c] of [[-0.022, 0.016, 0.02, LINEN], [-0.003, 0.012, 0.016, '#c76a5a'], [0.016, 0.018, 0.022, LINEN], [0.032, 0.01, 0.014, '#8aa7c8']] as const)
    parts.push({ geo: P.box(w, h, 0.0015, x, 0.034 - h, 0.066), color: c });
  return sculpt(P, parts);
}

// ---------------------------------------------------------------- igreja românica (marco)

/**
 * Igreja românica da Provença (`romanica`, marco em escala, `Theme.landmarkScale`): a nave baixa de calcário claro sob o
 * telhado de telha-canal de pouca inclinação, a abside redonda atrás com a meia cúpula de lajes, e na fachada o campanário de
 * parede (clocher-mur): a empena sobe numa parede de pedra furada por dois arcos, com os sinos à vista e uma cruz no alto,
 * como nas capelas de Saint-Gabriel, Gordes e dos Alpilles. Na frente, o portal em arco de arquivoltas e o óculo; dois
 * ciprestes ao lado da porta. Cores: pedra, telha, cantaria. A frente fica em +z. `far` = versão leve do zoom aberto.
 */
export function romanicaGeometry(P: Prims, [wall, roof, det]: [string, string, string], win: Col, door: Col, far = false): THREE.BufferGeometry {
  const NW = 0.13, NL = 0.2, NH = 0.1, RH = 0.03; // nave e altura do telhado
  const FZ = NL / 2; // plano da fachada
  const BW = 0.086, BT = 0.022, BY = NH, BH = 0.174; // parede dos sinos: largura, espessura, pé (nasce da fachada; o telhado a abraça), altura
  const OY = BY + 0.096, OH = 0.042; // pé e altura dos vãos dos sinos
  const seg = far ? 6 : 12;
  const dark = '#3a2e26', bronze = '#8a6a32', cypress = '#2f4a2c';
  const parts: SPart[] = [
    // Soco e nave de pedra; o telhado de telha-canal quase plano.
    { geo: P.box(NW + 0.012, 0.01, NL + 0.012, 0, 0, 0), color: det },
    { geo: block(NW, NH - 0.01, NL, 0.002, 0, 0.01, 0), color: wall, grad: [0.84, 1.05, 0, NH] },
    { geo: prism(NW + 0.018, RH, NL + 0.01, NH), color: roof, grad: [0.88, 1.08, NH, NH + RH] },
    // Abside: meia torre redonda atrás, com a meia cúpula de lajes.
    { geo: wedge([[0, 0], [0.05, 0], [0.05, NH - 0.022], [0, NH - 0.022]], seg, Math.PI, Math.PI * 2).translate(0, 0, -FZ + 0.002), color: wall, grad: [0.84, 1.05, 0, NH] },
    { geo: wedge([[0, NH - 0.022], [0.056, NH - 0.022], [0.05, NH - 0.014], [0.034, NH + 0.004], [0, NH + 0.014]], seg, Math.PI, Math.PI * 2).translate(0, 0, -FZ + 0.002), color: roof },
    // Parede dos sinos sobre a fachada, em pedaços para os dois vãos ficarem abertos: o pano de baixo, os três pilares entre
    // os vãos e o pano de cima; o frontão em ponta e a cruz no alto.
    { geo: P.box(BW, OY - BY, BT, 0, BY, FZ - BT / 2), color: wall, grad: [0.86, 1.06, BY, BY + BH] },
    { geo: P.box(0.01, OH, BT, -BW / 2 + 0.005, OY, FZ - BT / 2), color: wall },
    { geo: P.box(0.018, OH, BT, 0, OY, FZ - BT / 2), color: wall },
    { geo: P.box(0.01, OH, BT, BW / 2 - 0.005, OY, FZ - BT / 2), color: wall },
    { geo: P.box(BW, BY + BH - OY - OH, BT, 0, OY + OH, FZ - BT / 2), color: wall, grad: [0.92, 1.06, OY + OH, BY + BH] },
    { geo: prism(BW + 0.008, 0.034, BT + 0.006, BY + BH, 0, FZ - BT / 2), color: roof },
    { geo: P.box(0.004, 0.03, 0.004, 0, BY + BH + 0.03, FZ - BT / 2), color: dark },
    { geo: P.box(0.018, 0.004, 0.004, 0, BY + BH + 0.048, FZ - BT / 2), color: dark },
  ];
  // Os dois vãos são abertos (dá para ver o céu por eles); o arco em cima é a sombra pintada no pano de cima, nas duas
  // faces. O sino pende no meio do vão, preso à trave.
  for (const s of [-1, 1]) {
    const x = s * 0.021;
    for (const face of [1, -1]) {
      parts.push({ geo: new THREE.CircleGeometry(0.012, far ? 4 : 8, 0, Math.PI).rotateY(face > 0 ? 0 : Math.PI).translate(x, OY + OH, FZ - BT / 2 + face * (BT / 2 + 0.0008)), color: dark });
    }
    if (!far) {
      parts.push({ geo: P.box(0.024, 0.003, 0.004, x, OY + OH - 0.004, FZ - BT / 2), color: dark });
      parts.push({ geo: lathe([[0.002, 0.03], [0.006, 0.028], [0.008, 0.016], [0.011, 0.002], [0.0115, 0], [0, 0]], 8, x, FZ - BT / 2).translate(0, OY + OH - 0.034, 0), color: bronze, soft: 60 });
    }
  }
  if (far) {
    parts.push({ geo: P.cone(0.017, 0.134, 5, -0.092, 0, FZ - 0.012), color: cypress }, { geo: P.cone(0.015, 0.114, 5, 0.094, 0, FZ - 0.012), color: cypress });
    return sculpt(P, parts);
  }
  // Portal em arco com duas arquivoltas de cantaria, o tímpano escuro e a porta; o óculo acima.
  parts.push({ geo: P.box(0.032, 0.046, 0.004, 0, 0.01, FZ + 0.0006), color: door });
  parts.push({ geo: new THREE.CircleGeometry(0.016, 10, 0, Math.PI).translate(0, 0.056, FZ + 0.0026), color: dark });
  for (const [r, z] of [[0.022, 0.0034], [0.028, 0.0028]] as const) {
    parts.push({ geo: new THREE.RingGeometry(r - 0.004, r, 10, 1, 0, Math.PI).translate(0, 0.056, FZ + z), color: det });
    for (const s of [-1, 1]) parts.push({ geo: P.box(0.004, 0.046, 0.004, s * (r - 0.002), 0.01, FZ + z - 0.001), color: det });
  }
  parts.push({ geo: new THREE.RingGeometry(0.0055, 0.008, 10).translate(0, 0.0925, FZ + 0.0026), color: det });
  parts.push({ geo: new THREE.CircleGeometry(0.0055, 10).translate(0, 0.0925, FZ + 0.0024), color: win, glow: 1 });
  // Janelas estreitas em arco dos lados (seteiras românicas) e os contrafortes.
  for (const s of [-1, 1]) {
    for (const z of [-0.055, 0.0, 0.055]) {
      parts.push({ geo: P.box(0.003, 0.026, 0.007, s * (NW / 2 + 0.0004), 0.05, z), color: win, glow: 1 });
      parts.push({ geo: new THREE.CircleGeometry(0.0035, 6, 0, Math.PI).rotateY((s * Math.PI) / 2).translate(s * (NW / 2 + 0.0018), 0.076, z), color: win, glow: 1 });
    }
    for (const z of [-0.082, -0.028, 0.028, 0.082]) parts.push({ geo: P.box(0.01, NH - 0.03, 0.01, s * (NW / 2 + 0.005), 0.01, z), color: wall });
    // Cornija sob o beiral.
    parts.push({ geo: P.box(0.006, 0.005, NL + 0.004, s * (NW / 2 + 0.002), NH - 0.006, 0), color: det });
  }
  // Ciprestes dos dois lados da porta: cones esguios de copa fechada.
  for (const [x, h, r] of [[-0.092, 0.13, 0.017], [0.094, 0.11, 0.015]] as const) {
    parts.push({ geo: P.box(0.004, 0.012, 0.004, x, 0, FZ - 0.012), color: '#5a4030' });
    parts.push({ geo: lathe([[0, 0.008], [r * 0.8, 0.014], [r, h * 0.35], [r * 0.7, h * 0.7], [0.002, h], [0, h + 0.004]], 7, x, FZ - 0.012), color: cypress, soft: 70, grad: [0.8, 1.1, 0.008, h] });
  }
  return sculpt(P, parts);
}
