import * as THREE from 'three/webgpu';
import type { KitPart, KitTools } from './brasil';
import type { KPart, Prims } from './inverno';
import { block, curve, lathe, sculpt, sweep, wedge, type SPart, type V3 } from './escultura';
import { MARK_LIGHTS } from './luzes';
import { onFace, prism } from './cidade';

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

// ---------------------------------------------------------------- Centro da vila (a praça)

export interface PracaColors {
  /** Reboco ocre, telha-canal, calcário, persiana, ferro batido, janela e porta. */
  wall: Col; roof: Col; stone: Col; shutter: Col; iron: Col; win: Col; door: Col;
}

/**
 * As quatro eras do Centro da vila da Provença (`center: 'praca'`): a praça de aldeia à sombra dos plátanos, com a
 * fonte sempre à vista, no meio da praça ou na frente do prédio. Começa com a fonte de pedra entre dois cabanons, ganha o mercado coberto de pilares (a halle), depois a
 * prefeitura de aldeia com o relógio e o campanário de ferro batido, e acaba na prefeitura grande com a torre do relógio
 * (como a de Aix e a de Salon), a fonte monumental de quatro bicas com o obelisco e o café de toldo listrado. Medidas na escala
 * das casas, antes do `centerScale`. `flags` = [x, y, z, altura] dos mastros, que levam a cor da casa.
 */
export function pracaCenterParts(P: Prims, era: number, c: PracaColors): { parts: SPart[]; flags: [number, number, number, number][] } {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => parts.push({ geo, color, ...extra });
  const lit = { glow: 1 };
  const water = '#7fb8c0', leaf = '#6c8a46', bark = '#b9ad92', cream = '#efe4c8';
  /** Plátano: tronco claro e malhado, copa larga e redonda (a sombra de toda praça do Midi). */
  const platane = (x: number, z: number, h = 0.16, r = 0.05) => {
    add(P.cyl(0.006, 0.009, h * 0.56, 6, x, 0, z), bark, { grad: [0.8, 1.06, 0, h * 0.5] });
    add(lathe([[0, h * 0.44], [r * 0.7, h * 0.5], [r, h * 0.66], [r * 0.92, h * 0.84], [r * 0.5, h * 0.97], [0, h]], 9, x, z), leaf, { soft: 70, grad: [0.78, 1.12, h * 0.44, h] });
  };
  /** Fonte de pedra: a bacia redonda com a água e a coluna da bica no meio; `big` põe as quatro bicas e o obelisco. */
  const fountain = (x: number, z: number, big = false) => {
    const R = big ? 0.06 : 0.04;
    add(lathe([[0, 0], [R + 0.004, 0], [R + 0.004, 0.014], [R, 0.018], [R - 0.006, 0.018], [R - 0.006, 0.006], [0, 0.006]], 16, x, z), c.stone, { grad: [0.84, 1.04, 0, 0.018] });
    add(P.cyl(R - 0.006, R - 0.006, 0.009, 16, x, 0.006, z), water);
    if (!big) {
      add(lathe([[0.008, 0], [0.006, 0.03], [0.014, 0.036], [0.012, 0.042], [0.004, 0.046], [0.005, 0.054], [0, 0.058]], 8, x, z), c.stone, { soft: 50 });
      add(P.cyl(0.0012, 0.0012, 0.018, 4, x + 0.011, 0.014, z), water);
      return;
    }
    // Pedestal com as quatro bicas, cada uma com o fio de água até a bacia, e o obelisco por cima.
    add(P.box(0.03, 0.03, 0.03, x, 0.006, z), c.stone, { grad: [0.84, 1.04, 0.006, 0.036] });
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2, dx = Math.cos(a), dz = Math.sin(a);
      add(P.box(0.004, 0.004, 0.004, x + dx * 0.017, 0.028, z + dz * 0.017), c.iron);
      add(P.cyl(0.0012, 0.0012, 0.016, 4, x + dx * 0.021, 0.012, z + dz * 0.021), water);
    }
    add(P.box(0.036, 0.006, 0.036, x, 0.036, z), c.stone);
    add(P.taper(P.box(0.014, 0.08, 0.014, x, 0.042, z), 0.55), c.stone, { grad: [0.86, 1.06, 0.042, 0.122] });
    add(P.cone(0.0054, 0.012, 4, 0, 0, 0).rotateY(Math.PI / 4).translate(x, 0.122, z), c.stone);
  };
  /** Telhado de telha-canal: duas águas baixas, cumeeira ao longo de x, com a génoise clara sob o beiral. */
  const canal = (w: number, d: number, y: number, x: number, z: number) => {
    const h = d * 0.2;
    add(prism(d + 0.014, h, w + 0.012, y, x, z, true), c.roof, { grad: [0.88, 1.08, y, y + h] });
    for (const s of [-1, 1]) add(P.box(w + 0.004, 0.005, 0.006, x, y - 0.005, z + s * (d / 2 + 0.001)), cream);
    return h;
  };
  /** Janela com as duas persianas abertas, na face +z de um prédio cujo plano da fachada está em `fz`. */
  const window2 = (x: number, y: number, fz: number, w = 0.013, h = 0.022) => {
    add(P.box(w, h, 0.002, x, y, fz + 0.0006), c.win, lit);
    for (const s of [-1, 1]) add(P.box(w * 0.5, h, 0.002, x + s * (w * 0.75 + 0.0012), y, fz + 0.0012), c.shutter);
  };
  /** Gaiola de ferro batido do sino (o campanário de ferro, que deixa passar o mistral): quatro hastes em bulbo, o sino e a cruz. */
  const ironCage = (x: number, y: number, z: number, s = 1) => {
    const r = 0.016 * s, h = 0.04 * s;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4, dx = Math.cos(a), dz = Math.sin(a);
      add(P.strut([x + dx * r * 0.7, y, z + dz * r * 0.7], [x + dx * r, y + h * 0.45, z + dz * r], 0.0016), c.iron);
      add(P.strut([x + dx * r, y + h * 0.45, z + dz * r], [x, y + h, z], 0.0016), c.iron);
    }
    add(lathe([[0.002, 0.016], [0.005, 0.014], [0.007, 0.006], [0.009, 0], [0, 0]], 8).scale(s, s, s).translate(x, y + h * 0.18, z), '#8a6a32', { soft: 60 });
    // A haste que prende o sino no alto da gaiola.
    add(P.box(0.0016, h * 0.82 - 0.016 * s + 0.002, 0.0016, x, y + h * 0.18 + 0.016 * s - 0.001, z), c.iron);
    add(P.box(0.0016, 0.014 * s, 0.0016, x, y + h, z), c.iron);
    add(P.box(0.008 * s, 0.0016, 0.0016, x, y + h + 0.009 * s, z), c.iron);
  };
  if (era <= 0) {
    // A fonte entre dois cabanons de pedra, à sombra de dois plátanos, e o banco.
    fountain(0, 0);
    for (const [x, z, a] of [[-0.14, -0.06, 0.5], [0.13, -0.1, -0.4]] as const) {
      const hut: SPart[] = [];
      const push = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => hut.push({ geo, color, ...extra });
      push(P.box(0.07, 0.05, 0.06), c.stone, { grad: [0.84, 1.04, 0, 0.05] });
      push(prism(0.074, 0.016, 0.08, 0.05, 0, 0, true), c.roof);
      push(P.box(0.018, 0.032, 0.003, 0, 0, 0.0305), c.door);
      // A janela do cabanon, acesa à noite (estudo da luz, onda 2).
      if (MARK_LIGHTS) push(P.box(0.011, 0.012, 0.002, 0.021, 0.022, 0.0305), c.win, lit);
      for (const p of hut) add(p.geo.rotateY(a).translate(x, 0, z), p.color, p);
    }
    platane(-0.07, 0.12);
    platane(0.12, 0.08, 0.15, 0.045);
    add(P.box(0.05, 0.004, 0.012, 0.03, 0.012, 0.1), '#8a6a44');
    for (const s of [-1, 1]) add(P.box(0.004, 0.012, 0.01, 0.03 + s * 0.02, 0, 0.1), c.stone);
    return { parts, flags: [] };
  }
  if (era === 1) {
    // O mercado coberto: seis pilares de pedra sob o telhado de telha-canal, com as bancas de frutas e lavanda embaixo.
    const W = 0.18, D = 0.11, H = 0.07, Z = -0.05;
    add(P.box(W + 0.01, 0.008, D + 0.01, 0, 0, Z), c.stone);
    for (const x of [-W / 2 + 0.008, 0, W / 2 - 0.008]) for (const z of [-D / 2 + 0.008, D / 2 - 0.008]) add(P.box(0.012, H, 0.012, x, 0.008, Z + z), c.stone, { grad: [0.84, 1.04, 0, H] });
    add(P.box(W + 0.006, 0.008, D + 0.006, 0, H + 0.004, Z), cream);
    canal(W, D, H + 0.012, 0, Z);
    for (const [x, col] of [[-0.045, '#e0a040'], [0.045, '#8a6ab0']] as const) {
      add(P.box(0.06, 0.004, 0.03, x, 0.024, Z), '#8a6a44');
      for (const s of [-1, 1]) add(P.box(0.004, 0.024, 0.026, x + s * 0.026, 0, Z), '#6e5236');
      for (let i = 0; i < 5; i++) add(P.oct(0.006).translate(x - 0.022 + i * 0.011, 0.031, Z + (i % 2) * 0.008 - 0.004), col);
    }
    // Lanternas de ferro penduradas na viga da frente do mercado, uma em cada vão (estudo da luz, onda 2).
    if (MARK_LIGHTS)
      for (const x of [-0.043, 0.043]) {
        add(P.box(0.0014, 0.012, 0.0014, x, H - 0.008, Z + D / 2 - 0.008), c.iron);
        add(P.box(0.009, 0.011, 0.009, x, H - 0.019, Z + D / 2 - 0.008), c.win, lit);
        add(P.cone(0.0075, 0.005, 4, x, H - 0.008, Z + D / 2 - 0.008), c.iron);
      }
    fountain(0.02, 0.1);
    platane(-0.15, 0.1);
    platane(0.16, 0.08, 0.15, 0.045);
    return { parts, flags: [[-0.09, 0, 0.12, 0.2]] };
  }
  /** Prefeitura de reboco ocre: dois ou três andares de janelas com persianas, a porta em arco, a cornija, o frontão com o relógio
   * e a gaiola do sino em cima. A fachada olha para +z. */
  const mairie = (W: number, D: number, floors: number, x: number, z: number) => {
    const FH = 0.058, H = 0.012 + floors * FH;
    add(P.box(W + 0.008, 0.012, D + 0.008, x, 0, z), c.stone);
    add(P.box(W, H - 0.012, D, x, 0.012, z), c.wall, { grad: [0.86, 1.05, 0, H] });
    add(P.box(W + 0.006, 0.006, D + 0.006, x, H - 0.002, z), cream);
    canal(W, D, H + 0.004, x, z);
    const fz = z + D / 2;
    // Cunhais de pedra nos cantos e o soco do térreo.
    for (const s of [-1, 1]) add(P.box(0.008, H - 0.012, 0.008, x + s * (W / 2 - 0.003), 0.012, fz - 0.003), c.stone);
    add(P.box(0.03, 0.044, 0.003, x, 0.012, fz + 0.0006), c.door);
    add(new THREE.CircleGeometry(0.015, 10, 0, Math.PI).translate(x, 0.056, fz + 0.0016), c.door);
    add(new THREE.RingGeometry(0.015, 0.019, 10, 1, 0, Math.PI).translate(x, 0.056, fz + 0.0022), c.stone);
    const cols = 2 * Math.round((W / 0.04 - 1) / 2) + 1; // ímpar: sempre há a janela do meio, a do balcão
    for (let f = 0; f < floors; f++) {
      for (let i = 0; i < cols; i++) {
        const wx = x - W / 2 + (W / cols) * (i + 0.5);
        if (f === 0 && Math.abs(wx - x) < 0.03) continue;
        window2(wx, 0.026 + f * FH, fz);
      }
    }
    // Balcão de ferro sob a janela do meio do primeiro andar.
    add(P.box(0.03, 0.002, 0.008, x, 0.012 + FH + 0.012, fz + 0.004), c.iron);
    add(P.box(0.03, 0.01, 0.0012, x, 0.012 + FH + 0.013, fz + 0.0078), c.iron);
    // Frontão com o relógio e a gaiola do sino.
    const ty = H + 0.004;
    add(P.box(0.05, 0.03, 0.012, x, ty, fz - 0.006), c.wall, { grad: [0.9, 1.04, ty, ty + 0.03] });
    add(prism(0.056, 0.014, 0.02, ty + 0.03, x, fz - 0.006), c.roof);
    add(new THREE.CircleGeometry(0.0095, 12).translate(x, ty + 0.016, fz + 0.0012), '#f4ecd8', { glow: 0.3 });
    add(new THREE.RingGeometry(0.0095, 0.0115, 12).translate(x, ty + 0.016, fz + 0.0014), c.iron);
    ironCage(x, ty + 0.04, fz - 0.006); // os pés pousam nas águas do frontão
    return H;
  };
  if (era === 2) {
    mairie(0.17, 0.1, 2, 0, -0.07);
    fountain(0, 0.09);
    platane(-0.15, 0.06);
    platane(0.15, 0.06, 0.15, 0.045);
    platane(-0.12, 0.16, 0.14, 0.04);
    // Os mastros ficam nas quinas da fachada, sem tapar as janelas.
    return { parts, flags: [[-0.11, 0, -0.01, 0.2], [0.11, 0, -0.01, 0.2]] };
  }
  // A prefeitura grande, a torre do relógio ao lado, a fonte monumental e o café de toldo.
  mairie(0.2, 0.11, 3, 0.03, -0.08);
  const TX = -0.12, TZ = -0.06, T = 0.05, TH = 0.25;
  add(P.box(T + 0.008, 0.012, T + 0.008, TX, 0, TZ), c.stone);
  add(block(T, TH - 0.012, T, 0.0015, TX, 0.012, TZ), c.stone, { grad: [0.84, 1.06, 0, TH] });
  for (const y of [0.09, 0.17]) add(P.box(T + 0.004, 0.004, T + 0.004, TX, y, TZ), cream);
  add(P.box(T + 0.008, 0.008, T + 0.008, TX, TH, TZ), cream);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    add(onFace(new THREE.CircleGeometry(0.012, 12), a, T / 2 + 0.0012, TH - 0.03, TX, TZ), '#f4ecd8', { glow: 0.3 });
    add(onFace(new THREE.RingGeometry(0.012, 0.0145, 12), a, T / 2 + 0.0016, TH - 0.03, TX, TZ), c.iron);
    add(onFace(P.box(0.008, 0.02, 0.002), a, T / 2 + 0.0004, 0.12, TX, TZ), c.win, lit);
  }
  add(P.box(0.022, 0.036, 0.003, TX, 0.012, TZ + T / 2 + 0.0006), c.door);
  ironCage(TX, TH + 0.008, TZ, 1.6);
  fountain(0.02, 0.1, true);
  // Café de toldo listrado na quina da praça, com as mesinhas de ferro e as cadeiras.
  const CX = 0.17, CZ = 0.1;
  add(P.box(0.06, 0.06, 0.05, CX + 0.01, 0.004, CZ - 0.03), c.wall, { grad: [0.86, 1.04, 0, 0.06] });
  add(prism(0.064, 0.014, 0.054, 0.064, CX + 0.01, CZ - 0.03), c.roof);
  add(P.box(0.026, 0.034, 0.002, CX + 0.01, 0.004, CZ - 0.0045), c.win, lit);
  // O toldo cai para a frente: cada faixa gira em torno da beira presa à parede.
  for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.012, 0.0022, 0.03).translate(0, 0, 0.015).rotateX(0.3).translate(CX - 0.014 + i * 0.012, 0.05, CZ - 0.005), i % 2 ? cream : '#b5643c');
  for (const [x, z] of [[CX - 0.012, CZ + 0.016], [CX + 0.022, CZ + 0.02]] as const) {
    add(P.cyl(0.0012, 0.0012, 0.018, 4, x, 0, z), c.iron);
    add(P.cyl(0.008, 0.008, 0.002, 8, x, 0.018, z), c.iron);
    for (const s of [-1, 1]) add(P.box(0.007, 0.011, 0.007, x + s * 0.012, 0, z), '#4a5a3a');
  }
  // Os plátanos ficam dos lados: na frente, tapariam a fonte.
  platane(-0.16, 0.12);
  platane(0.19, -0.09, 0.15, 0.045);
  return { parts, flags: [[-0.085, 0, 0.0, 0.22], [0.15, 0, -0.02, 0.22]] };
}

// ---------------------------------------------------------------- pombal (marco)

/** Caixa de topo inclinado: altura `hb` atrás (-z) e `hf` na frente (+z), pé em `y`. */
const slopedBox = (w: number, hb: number, hf: number, d: number, x: number, y: number, z: number) => {
  const g = new THREE.BoxGeometry(w, 1, d).translate(0, 0.5, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.5) p.setY(i, hb + ((hf - hb) * (p.getZ(i) + d / 2)) / d);
  return g.translate(x, y, z);
};

/**
 * Pombal de torre da Provença (`pigeonnier`, marco em escala, `Theme.landmarkScale`): a torre quadrada de pedra que os
 * fazendeiros erguiam no campo depois da Revolução, quando ter pombos deixou de ser privilégio do senhor (o pombo dava carne e
 * o adubo da horta). Telhado de uma água para o norte (atrás), a parede da frente subindo acima dele com a fileira de buracos e
 * o peitoril de pedra onde os pombos pousam, e a faixa de azulejo vidrado em volta da torre, lisa demais para o rato subir.
 * Cunhais de pedra, a porta baixa e um cipreste ao lado. Cores: pedra, telha, azulejo. A frente fica em +z. `far` = versão
 * leve do zoom aberto.
 */
export function pigeonnierGeometry(P: Prims, [wall, roof, glaze]: [Col, Col, Col], win: Col, door: Col, far = false): THREE.BufferGeometry {
  const T = 0.09, H = 0.19, RS = 0.035; // lado, altura atrás e quanto a frente sobe
  const fz = T / 2;
  const cypress = '#2f4a2c';
  /** Leva a peça para cima da torre, com a mesma inclinação do topo dela (o beiral de trás desce um pouco além da parede). */
  const onSlope = (g: THREE.BufferGeometry) => {
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.012 + H + (RS * (p.getZ(i) + T / 2)) / T);
    return g;
  };
  const parts: SPart[] = [
    { geo: P.box(T + 0.012, 0.012, T + 0.012, 0, 0, 0), color: new THREE.Color(wall).multiplyScalar(0.82) },
    { geo: slopedBox(T, H, H + RS, T, 0, 0.012, 0), color: wall, grad: [0.84, 1.05, 0, H + RS] },
    // Faixa de azulejo vidrado contra os ratos, com a cornija de pedra por baixo.
    { geo: P.box(T + 0.008, 0.012, T + 0.008, 0, 0.122, 0), color: glaze },
    { geo: P.box(T + 0.006, 0.004, T + 0.006, 0, 0.118, 0), color: STONE },
    // Telhado de telha-canal de uma água, com o beiral atrás e dos lados.
    { geo: onSlope(P.box(T + 0.014, 0.006, 0.091, 0, 0, -0.0065)), color: roof },
    // A parede da frente sobe acima do telhado, com o capeamento de telha; a mureta começa no topo da parede (sem face em comum com ela).
    { geo: P.box(T + 0.002, 0.03, 0.012, 0, H + RS + 0.012, fz - 0.006), color: wall, grad: [0.9, 1.04, H + RS + 0.012, H + RS + 0.042] },
    { geo: P.box(T + 0.008, 0.005, 0.018, 0, H + RS + 0.042, fz - 0.006), color: roof },
  ];
  if (far) {
    parts.push({ geo: P.cone(0.016, 0.12, 5, -0.075, 0, 0.06), color: cypress });
    return sculpt(P, parts);
  }
  // Cunhais de pedra clara nos quatro cantos.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const y = 0.016 + k * 0.026, long = k % 2 === 0;
      if (y > H - 0.01) break;
      parts.push({ geo: P.box(long ? 0.016 : 0.009, 0.012, long ? 0.009 : 0.016, sx * (T / 2 - (long ? 0.006 : 0.0025)), y, sz * (T / 2 - (long ? 0.0025 : 0.006))), color: STONE });
    }
  }
  // Os buracos dos pombos na parede alta, o peitoril de pouso e dois pombos nele.
  const py = H + RS + 0.014;
  for (let i = 0; i < 5; i++) {
    const x = -0.032 + i * 0.016;
    parts.push({ geo: P.box(0.007, 0.01, 0.002, x, py, fz + 0.0006), color: DARK });
    parts.push({ geo: new THREE.CircleGeometry(0.0035, 6, 0, Math.PI).translate(x, py + 0.01, fz + 0.0012), color: DARK });
  }
  parts.push({ geo: P.box(T + 0.006, 0.004, 0.012, 0, py - 0.005, fz + 0.005), color: STONE });
  for (const [x, ry] of [[-0.02, 0.4], [0.026, 2.6]] as const) parts.push({ geo: P.oct(0.005).scale(1.5, 0.9, 0.9).rotateY(ry).translate(x, py + 0.0035, fz + 0.007), color: '#e8e4dc' });
  // A porta baixa de madeira com a verga de pedra, a janelinha de cima e a seteira do lado.
  parts.push({ geo: P.box(0.024, 0.036, 0.003, 0, 0.012, fz + 0.0006), color: door });
  parts.push({ geo: P.box(0.032, 0.006, 0.006, 0, 0.048, fz + 0.002), color: STONE });
  parts.push({ geo: P.box(0.012, 0.016, 0.002, 0, 0.08, fz + 0.0006), color: win, glow: 1 });
  parts.push({ geo: P.box(0.002, 0.024, 0.006, T / 2 + 0.0006, 0.07, 0), color: DARK });
  // Cipreste ao lado da torre.
  const x = -0.075, z = 0.06, h = 0.13, r = 0.016;
  parts.push({ geo: P.box(0.004, 0.012, 0.004, x, 0, z), color: '#5a4030' });
  parts.push({ geo: lathe([[0, 0.008], [r * 0.8, 0.014], [r, h * 0.35], [r * 0.7, h * 0.7], [0.002, h], [0, h + 0.004]], 7, x, z), color: cypress, soft: 70, grad: [0.8, 1.1, 0.008, h] });
  return sculpt(P, parts);
}

// ---------------------------------------------------------------- celeiro do cultivo

/**
 * Placa de telhado de duas águas com a cumeeira ao longo de x: a água da frente (`sd` = 1) desce para +z. A placa assenta
 * por baixo na reta da cumeeira (y `top`) ao beiral, que passa `e` da parede (meia largura `hd`).
 */
const ridgeSlab = (len: number, hd: number, rh: number, top: number, e: number, sd: number, t = 0.005) => {
  const th = Math.atan2(rh, hd), s = (hd + e) / Math.cos(th);
  const mz = (sd * (hd + e)) / 2, my = top - ((hd + e) / 2) * Math.tan(th);
  return new THREE.BoxGeometry(len, t, s).translate(0, t / 2, 0).rotateX(sd * th).translate(0, my, mz);
};

/**
 * Celeiro do cultivo da Provença (`barn.style: 'bergerie'`): o aprisco de pedra do mas, comprido e baixo, de telhado de
 * telha-canal de pouca inclinação com a génoise (as duas fiadas de telha sob o beiral), a porta larga em arco de cantaria, uma
 * janela de persianas, o puxado de uma água do lado com a lenha, o cocho de pedra e um cipreste atrás, o quebra-vento do
 * mistral. Kit comum (uma instância por lavoura que cresce): faces planas e poucas partes. Frente em +z.
 */
export function bergerieGeometry(P: Prims, [wall, roof, det]: [Col, Col, Col]): THREE.BufferGeometry {
  const W = 0.1, D = 0.058, H = 0.042, RH = 0.017, E = 0.007, top = H + RH;
  const dark = '#3a2e26', lime = '#ece2cc', shutter = '#7f9a92';
  const fz = D / 2;
  const parts: KPart[] = [
    { geo: P.box(W + 0.006, 0.006, D + 0.006), color: det },
    { geo: P.box(W, H - 0.006, D, 0, 0.006), color: wall, grad: [0.82, 1.05, 0, H] },
    { geo: prism(D, RH, W, H - 0.001, 0, 0, true), color: wall, grad: [0.9, 1.04, H, top] },
    // Génoise: a fiada de cal e a de telha sob o beiral, na frente e atrás.
    { geo: P.box(W - 0.002, 0.003, D + 0.005, 0, H - 0.007), color: lime },
    { geo: P.box(W + 0.002, 0.003, D + 0.009, 0, H - 0.004), color: roof },
    { geo: ridgeSlab(W + 0.012, D / 2, RH, top, E, 1), color: roof, grad: [0.86, 1.06, H, top] },
    { geo: ridgeSlab(W + 0.012, D / 2, RH, top, E, -1), color: roof, grad: [0.86, 1.06, H, top] },
    { geo: P.box(W + 0.014, 0.004, 0.007, 0, top + 0.001), color: new THREE.Color(roof).multiplyScalar(0.85) },
    // Porta larga em arco, com a aduela de pedra.
    { geo: P.box(0.026, 0.016, 0.003, -0.014, 0.006, fz + 0.0006), color: dark },
    { geo: new THREE.CircleGeometry(0.013, 8, 0, Math.PI).translate(-0.014, 0.022, fz + 0.0016), color: dark },
    { geo: new THREE.RingGeometry(0.013, 0.017, 8, 1, 0, Math.PI).translate(-0.014, 0.022, fz + 0.0022), color: det },
    // Janela de persianas.
    { geo: P.box(0.009, 0.011, 0.003, 0.026, 0.02, fz + 0.0006), color: dark },
    { geo: P.box(0.006, 0.012, 0.003, 0.0175, 0.0195, fz + 0.001), color: shutter },
    { geo: P.box(0.006, 0.012, 0.003, 0.0345, 0.0195, fz + 0.001), color: shutter },
    // Óculo do palheiro na empena.
    { geo: P.box(0.003, 0.009, 0.012, W / 2 + 0.0006, H - 0.003, 0), color: dark },
  ];
  // Puxado de uma água no lado -x, aberto na frente, com a lenha empilhada.
  const LX = -W / 2 - 0.015, LW = 0.03, LD = D - 0.012, lh = 0.03, a = 0.3;
  // A parede do puxado acompanha a placa: o topo cai de dentro (junto do celeiro) para fora, sem cunha aberta.
  const y0 = lh + 0.002 + Math.tan(a) * (LW + 0.002), slope = (d: number) => y0 - d * Math.tan(a) - 0.0005;
  parts.push({ geo: slopedBox(LD, slope(LW + 0.002), slope(0.002), LW, 0, 0, 0).rotateY(Math.PI / 2).translate(LX, 0, 0), color: wall, grad: [0.82, 1.04, 0, y0] });
  parts.push({ geo: P.box(LW - 0.006, lh - 0.008, 0.003, LX, 0, LD / 2 + 0.0006), color: dark });
  for (let i = 0; i < 3; i++) parts.push({ geo: P.cyl(0.003, 0.003, LW - 0.01, 5).rotateZ(Math.PI / 2).translate(LX + (LW - 0.01) / 2, 0.004 + i * 0.005, LD / 2 + 0.0035), color: '#8a6a4a' });
  const sl = LW + 0.01;
  parts.push({ geo: new THREE.BoxGeometry(sl, 0.004, LD + 0.008).translate(-sl / 2, 0.002, 0).rotateZ(a).translate(-W / 2 + 0.002, y0, 0), color: roof });
  // Cocho de pedra e o cipreste atrás.
  parts.push({ geo: P.box(0.028, 0.008, 0.01, 0.026, 0, fz + 0.012), color: det });
  parts.push({ geo: P.box(0.024, 0.002, 0.006, 0.026, 0.0065, fz + 0.012), color: '#5f8aa0' });
  parts.push({ geo: P.box(0.003, 0.008, 0.003, 0.04, 0, -fz - 0.02), color: '#5a4030' });
  parts.push({ geo: lathe([[0, 0.006], [0.011, 0.012], [0.013, 0.03], [0.009, 0.06], [0.002, 0.085], [0, 0.088]], 6, 0.04, -fz - 0.02), color: '#2f4a2c', grad: [0.8, 1.1, 0.006, 0.085] });
  return P.kit(parts);
}

// ---------------------------------------------------------------- Palácio dos Papas (maravilha)

/**
 * O Palácio dos Papas de Avignon (`wonder.core: 'papas'`), a maior construção gótica de pedra do século XIV: o Palácio
 * Novo na frente, com a fachada de grandes arcos ogivais entre contrafortes que sobem até as ameias (os matacães sobre
 * arcos), o portal dos Champeaux entre as duas torrinhas de agulha; atrás, o Palácio Velho mais baixo e as torres quadradas
 * de alturas diferentes, com o cinto de matacães e as ameias: a de Trouillas (a mais alta), a dos Anjos, a da Campana e a
 * da Gâche. Ao lado, a catedral de Notre-Dame des Doms com o campanário e a Virgem dourada no alto. Calcário claro, a
 * sombra dos arcos e a telha da catedral (`[pedra, sombra, telha]`). A frente fica em +z.
 */
export function papasParts(P: Prims, [stone, shade, tile]: [Col, Col, Col], win: Col): KPart[] {
  const parts: KPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<KPart> = {}) => parts.push({ geo, color, ...extra });
  const deep = new THREE.Color(stone).multiplyScalar(0.84), dark = '#3a2e26', gold = '#d8b04a';
  /** Ameias em volta de um retângulo: merlões de 0,01 a cada ~0,022, no topo `y`. */
  const crenel = (x0: number, x1: number, z0: number, z1: number, y: number, back = true) => {
    const row = (a: number, b: number, f: (t: number) => [number, number]) => {
      const n = Math.max(2, Math.round((b - a) / 0.022));
      for (let i = 0; i <= n; i++) {
        const [x, z] = f(a + ((b - a) * i) / n);
        add(P.box(0.01, 0.014, 0.01, x, y, z), stone);
      }
    };
    row(x0, x1, (t) => [t, z0]);
    if (back) row(x0, x1, (t) => [t, z1]);
    row(z0 + 0.022, z1 - 0.022, (t) => [x0, t]);
    row(z0 + 0.022, z1 - 0.022, (t) => [x1, t]);
  };
  /** Bloco de pedra com o cinto de matacães (a cornija que avança, com a sombra embaixo) e as ameias por cima; `front` = false tira a fileira de +z (encostada noutro bloco mais alto). */
  const keep = (x0: number, x1: number, z0: number, z1: number, h: number, front = true) => {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    add(P.box(w, h, d, cx, 0, cz), stone, { grad: [0.8, 1.04, 0, h] });
    add(P.box(w + 0.012, 0.006, d + 0.012, cx, h - 0.02, cz), shade);
    add(P.box(w + 0.014, 0.016, d + 0.014, cx, h - 0.014, cz), stone);
    crenel(x0 - 0.002, x1 + 0.002, z0 - 0.002, z1 + 0.002, h + 0.002, front);
  };
  /** Lanceta (janela estreita de ponta) numa face: `nz`/`nx` dizem a face (+z, -z, +x, -x). */
  const lancet = (x: number, y: number, z: number, face: 'z' | '-z' | 'x' | '-x', h = 0.03) => {
    const g = P.box(0.008, h, 0.003, 0, y, 0);
    const t = prism(0.008, 0.006, 0.003, y + h);
    const a = face === 'z' ? 0 : face === '-z' ? Math.PI : face === 'x' ? Math.PI / 2 : -Math.PI / 2;
    add(g.rotateY(a).translate(x, 0, z), win, { glow: 0.9 });
    add(t.rotateY(a).translate(x, 0, z), win, { glow: 0.9 });
  };

  // Palácio Velho (atrás, mais baixo) e Palácio Novo (na frente).
  const FZ = 0.16, FH = 0.22;
  keep(-0.2, 0.16, -0.24, 0.0, 0.19, false);
  keep(-0.22, 0.22, 0.0, FZ, FH);
  // A fachada de grandes arcos: cinco vãos ogivais rebaixados entre contrafortes; o do meio guarda o portal.
  const BW = 0.088;
  for (let k = 0; k < 5; k++) {
    const x = -0.22 + BW * (k + 0.5);
    add(P.box(BW - 0.02, 0.15, 0.002, x, 0.012, FZ + 0.0008), deep);
    add(prism(BW - 0.02, 0.034, 0.002, 0.162, x, FZ + 0.0008), deep);
  }
  for (let k = 0; k <= 5; k++) {
    const x = -0.22 + BW * k;
    if (k === 2 || k === 3) continue; // as torrinhas do portal tomam o lugar destes dois
    add(P.box(0.016, FH - 0.016, 0.014, x, 0, FZ + 0.007), stone, { grad: [0.82, 1.04, 0, FH] });
  }
  // Portal dos Champeaux: a porta em ogiva e as duas torrinhas de agulha.
  add(P.box(0.04, 0.06, 0.003, 0, 0, FZ + 0.0026), dark);
  add(prism(0.04, 0.022, 0.003, 0.06, 0, FZ + 0.0026), dark);
  add(prism(0.05, 0.028, 0.004, 0.056, 0, FZ + 0.0016), stone);
  for (const s of [-1, 1]) {
    const x = s * BW / 2;
    add(P.cyl(0.017, 0.019, 0.27, 6, x, 0, FZ + 0.012), stone, { grad: [0.82, 1.05, 0, 0.27] });
    add(P.cyl(0.022, 0.022, 0.008, 6, x, 0.27, FZ + 0.012), shade);
    add(P.cone(0.02, 0.07, 6, x, 0.278, FZ + 0.012), stone, { grad: [0.9, 1.08, 0.278, 0.348] });
    lancet(x, 0.18, FZ + 0.012 + 0.018, 'z', 0.024);
  }
  // As torres quadradas, de alturas diferentes.
  const towers: [number, number, number, number, number][] = [
    [-0.16, -0.17, 0.12, 0.12, 0.42], // Trouillas, a mais alta
    [0.11, -0.2, 0.12, 0.1, 0.36], // dos Anjos (passa 1 cm do Palácio Velho atrás e do lado: sem face em comum com ele)
    [0.235, 0.11, 0.08, 0.08, 0.32], // da Campana, nas quinas da fachada, atrás do plano dos arcos
    [-0.23, 0.11, 0.07, 0.08, 0.28], // da Gâche
  ];
  for (const [x, z, w, d, h] of towers) {
    keep(x - w / 2, x + w / 2, z - d / 2, z + d / 2, h);
    for (const y of [h - 0.095, h - 0.05]) {
      // A face +z das torres da fachada fica atrás do Palácio Novo até a cornija dele: lá a lanceta só vai acima dela.
      if (!(z + d / 2 < FZ + 0.01 && z + d / 2 > 0 && y < FH + 0.018)) lancet(x, y, z + d / 2 + 0.0008, 'z');
      lancet(x + (x > 0 ? 1 : -1) * (w / 2 + 0.0008), y, z, x > 0 ? 'x' : '-x');
    }
  }
  // Notre-Dame des Doms, à esquerda: a nave de telha e o campanário com a lanterna e a Virgem dourada.
  const CX = -0.3;
  add(P.box(0.07, 0.11, 0.19, CX, 0, -0.05), stone, { grad: [0.8, 1.04, 0, 0.11] });
  add(prism(0.08, 0.03, 0.2, 0.11, CX, -0.05), tile, { grad: [0.86, 1.06, 0.11, 0.14] });
  add(P.box(0.056, 0.2, 0.056, CX, 0, 0.07), stone, { grad: [0.8, 1.04, 0, 0.2] });
  add(P.box(0.062, 0.008, 0.062, CX, 0.2, 0.07), shade);
  for (const y of [0.13, 0.17]) lancet(CX, y, 0.07 + 0.0288, 'z', 0.022);
  add(P.cyl(0.018, 0.02, 0.04, 8, CX, 0.208, 0.07), stone);
  add(P.cone(0.022, 0.016, 8, CX, 0.248, 0.07), shade);
  add(P.cone(0.012, 0.044, 6, CX, 0.254, 0.07), gold, { glow: 0.35 });
  add(P.oct(0.0077).scale(1, 1.3, 1).translate(CX, 0.296, 0.07), gold, { glow: 0.35 });
  // O conjunto pende para a catedral: desloca tudo para o meio do pódio.
  for (const p of parts) p.geo.translate(0.03, 0, 0);
  return parts;
}
