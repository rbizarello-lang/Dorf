import * as THREE from 'three/webgpu';
import type { Part } from '../lib';

// Kits da Holanda Dourada (etapa T1). Arquivo à parte para o merge dos temas ser fácil: lib.ts só chama estas
// funções num `case`. Cada uma devolve `Part[]` (o lib.ts junta com o `kit()` dele). Só importa o TIPO de lib.ts,
// então não há ciclo de módulos; as primitivas abaixo são cópias mínimas das de lib.ts.

type V3 = [number, number, number];

const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
const cyl = (rt: number, rb: number, h: number, seg: number, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y + h / 2, z);
const cone = (r: number, h: number, seg: number, x = 0, y = 0, z = 0) => new THREE.ConeGeometry(r, h, seg).translate(x, y + h / 2, z);
const oct = (r: number) => new THREE.OctahedronGeometry(r, 0);

function tri(a: V3, b: V3, c: V3) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c]), 3));
  return g;
}

/** Barra de seção quadrada entre dois pontos (correntes, vigas inclinadas). */
function strut(a: V3, b: V3, t: number) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const g = new THREE.BoxGeometry(t, dir.length(), t);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

// ---------------------------------------------------------------- empenas

/**
 * Empena holandesa da fachada de uma casa de telhado de duas águas com cumeeira ao longo de z (a fachada fica em
 * z = ±d/2, com a largura `w` em x). Uma folha só (sem espessura), uma por fachada: `bell` é a empena de sino
 * (cintura estreita e remate arredondado, em arenito claro), `neck` é a de pescoço (ombros em rampa e um pescoço
 * reto e alto, em tijolo, com a viga de içamento no alto), `spout` é a de bico (tuitgevel, a do armazém: o triângulo de
 * tijolo que acompanha o telhado, com um remate quadrado no alto e a viga de içamento). A base acompanha o telhado
 * (y = h) e o perfil sobe além da cumeeira (`rh`), então a empena esconde o triângulo do telhado.
 */
export function dutchGableParts(style: 'bell' | 'neck' | 'spout', w: number, d: number, h: number, rh: number, brick: string, stone: string): Part[] {
  // Perfil da metade direita (x ≥ 0), de baixo para cima: [x em frações de w/2, y em frações de rh].
  const half: [number, number][] =
    style === 'bell'
      ? [[1.04, 0], [1.04, 0.22], [0.86, 0.4], [0.58, 0.52], [0.46, 0.68], [0.48, 0.9], [0.62, 1.08], [0.6, 1.22], [0.4, 1.34], [0.18, 1.4], [0, 1.42]]
      : style === 'spout'
        ? [[1.04, 0], [1.04, 0.12], [0.24, 0.98], [0.24, 1.2], [0, 1.2]]
        : [[1.04, 0], [1.04, 0.2], [0.84, 0.3], [0.7, 0.55], [0.5, 0.62], [0.5, 1.2], [0.58, 1.26], [0.58, 1.36], [0, 1.36]];
  const pts = [...half.map(([x, y]) => new THREE.Vector2((x * w) / 2, y * rh)), ...half.slice(0, -1).reverse().map(([x, y]) => new THREE.Vector2((-x * w) / 2, y * rh))];
  const shape = new THREE.Shape(pts);
  const face = (sign: 1 | -1) => {
    const g = new THREE.ShapeGeometry(shape);
    // A folha olha para fora da fachada: a ordem dos vértices do ShapeGeometry olha para +z.
    if (sign < 0) g.rotateY(Math.PI);
    // 7,5 mm à frente da parede: o prisma do telhado passa 5 mm dela, e a folha tem de ficar na frente da ponta dele.
    return g.translate(0, h, sign * (d / 2 + 0.0075));
  };
  const color = style === 'bell' ? stone : brick;
  const parts: Part[] = [{ geo: face(1), color }, { geo: face(-1), color }];
  const top = h + (style === 'spout' ? 1.2 : 1.36) * rh;
  // Cornija de arenito no remate e, no pescoço e no bico, a viga de içamento com a roldana (o gancho das mudanças).
  if (style !== 'bell') {
    for (const sg of [1, -1]) {
      // Cornija fina e viga curta: na escala da casa dominante (quase 2×) uma viga comprida lia como um T solto sobre a rua.
      parts.push({ geo: box(w * (style === 'spout' ? 0.3 : 0.5), 0.005, 0.008, 0, top - 0.002, sg * (d / 2 + 0.0085)), color: stone });
      parts.push({ geo: box(0.0045, 0.0045, 0.016, 0, top - 0.012, sg * (d / 2 + 0.0155)), color: '#3e3530' });
      parts.push({ geo: box(0.0025, 0.012, 0.0025, 0, top - 0.024, sg * (d / 2 + 0.021)), color: '#3e3530' });
    }
  } else {
    for (const sg of [1, -1]) parts.push({ geo: oct(0.008).translate(0, top + 0.004, sg * (d / 2 + 0.0075)), color: '#c9a24a' });
  }
  return parts;
}

// ---------------------------------------------------------------- árvore

/** Álamo (choupo-da-lombardia): coluna estreita e alta de três blocos, para as alamedas e os cortinados de pôlder. */
export function poplarParts(trunk: THREE.ColorRepresentation, far: boolean): Part[] {
  const blob = (r: number, sx: number, sy: number, y: number) => {
    const g = far ? new THREE.OctahedronGeometry(r, 0) : new THREE.IcosahedronGeometry(r, 0);
    return g.scale(sx, sy, sx).translate(0, y, 0);
  };
  return [
    ...(far ? [] : [{ geo: new THREE.CylinderGeometry(0.0105, 0.015, 0.07, 5, 1, true).translate(0, 0.035, 0), color: trunk, grad: [0.8, 1.05, 0, 0.07] as [number, number, number, number] }]),
    { geo: blob(0.082, 0.62, 1.55, 0.2), color: '#fff', tint: 1, grad: [0.78, 1.0, 0.06, 0.34] },
    { geo: blob(0.058, 0.55, 1.7, 0.37), color: '#fff', tint: 1, grad: [0.9, 1.1, 0.24, 0.5] },
  ];
}

// ---------------------------------------------------------------- plantação

/** As corolas do pé de tulipa: lugar, altura da haste, inclinação, rumo e tamanho. O pé se alonga em x, no sentido da fileira. */
const BLOOMS: readonly [x: number, z: number, stem: number, tilt: number, yaw: number, scale: number][] = [
  [0.002, -0.001, 0.0215, -0.05, 0.03, 1.12],
  [-0.017, -0.012, 0.0185, 0.14, 0.5, 1],
  [0.02, -0.013, 0.0195, -0.12, -0.5, 1.04],
  [-0.021, 0.009, 0.0205, 0.1, 1.1, 1.06],
  [0.016, 0.013, 0.018, -0.14, -1.2, 0.98],
  [-0.036, -0.003, 0.0175, 0.18, 2.2, 0.94],
  [0.037, 0.002, 0.0185, -0.16, 2.7, 0.96],
];
/** De longe, três copos largos no lugar das sete corolas: cobrem a mesma área vista de cima. */
const BLOOMS_FAR: typeof BLOOMS = [
  [0.002, -0.007, 0.014, -0.06, 0.03, 1.2],
  [-0.026, 0.004, 0.012, 0.12, 0.5, 1.08],
  [0.027, 0.005, 0.013, -0.12, -0.5, 1.12],
];

/**
 * Um pé de tulipas: sete corolas em alturas diferentes entre folhas lanceoladas, na altura do joelho à cintura do aldeão (0,038 para os
 * 0,07 dele; até 28/12/2026 eram três, mais altas que ele, e o Roger estranhou). A cor da fileira tinge só as corolas. `far` é a versão
 * leve do zoom aberto: três folhas largas de 2 triângulos e três copos de 4 lados, sem haste nem miolo.
 */
export function tulipParts(shoot = false, far = false): Part[] {
  const geo = (positions: number[]) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const leaves: [x: number, z: number, angle: number, size: number, color: string][] = [
    [0.012, 0.003, 0.32, 1.05, '#62874a'],
    [-0.012, 0.002, 2.83, 1, '#6e9152'],
    [0.006, -0.004, 1.52, 0.72, '#557a47'],
    [-0.004, 0.004, -1.5, 0.76, '#7c9a5c'],
  ];
  const parts: Part[] = leaves.slice(0, shoot || far ? 3 : 4).map(([x, z, angle, size, color]) => {
    const foot: V3 = [0, 0.002, 0], tip: V3 = [0.026, 0.021, 0];
    const mid: V3 = [0.011, 0.014, 0], left: V3 = [0.009, 0.01, -0.009], right: V3 = [0.009, 0.01, 0.009];
    // De longe, metade das folhas, cada uma num losango duas vezes mais largo: cobrem o mesmo chão.
    const blade = far ? geo([...foot, ...[0.009, 0.01, 0.014], ...tip, ...foot, ...tip, ...[0.009, 0.01, -0.014]]) : geo([...foot, ...right, ...mid, ...mid, ...right, ...tip, ...foot, ...mid, ...left, ...mid, ...tip, ...left]);
    return { geo: blade.scale(size, size * (shoot ? 0.85 : 1), size).rotateY(angle).translate(x, 0, z), color, grad: [0.65, 1.08, 0.002, 0.021] };
  });
  if (shoot) return parts;
  for (const [x, z, stem, tilt, yaw, scale] of far ? BLOOMS_FAR : BLOOMS) {
    const pose = (g: THREE.BufferGeometry) => g.rotateZ(tilt).rotateY(yaw).translate(x, 0, z);
    const base: V3 = [0, stem, 0];
    if (far) {
      const rim = Array.from({ length: 4 }, (_, i): V3 => [0.0165 * scale * Math.cos((i * Math.PI) / 2), stem + 0.0165 * scale, 0.0165 * scale * Math.sin((i * Math.PI) / 2)]);
      parts.push({ geo: pose(geo(rim.flatMap((v, i) => [...base, ...v, ...rim[(i + 1) % 4]]))), color: '#fff', tint: 1, grad: [0.75, 1.13, stem, stem + 0.0165 * scale] });
      continue;
    }
    // Cinco pétalas num copo só: a barriga larga embaixo e uma ponta entre cada dois pontos dela, então a boca alterna pontas e vales, e a
    // normal suave dá o bojo. O fundo do copo não se vê de cima e fica aberto; o miolo escuro fecha a boca por baixo das pontas.
    const ring = (r: number, h: number, turn: number): V3[] => Array.from({ length: 5 }, (_, i) => {
      const a = ((i + turn) / 5) * Math.PI * 2;
      return [r * scale * Math.cos(a), stem + h * scale, r * scale * Math.sin(a)];
    });
    const belly = ring(0.0098, 0.0045, 0), tips = ring(0.0078, 0.0165, 0.5), heart: V3 = [0, stem + 0.004 * scale, 0];
    const outer: number[] = [], inner: number[] = [];
    for (let i = 0; i < 5; i++) {
      const j = (i + 1) % 5;
      outer.push(...belly[i], ...tips[i], ...belly[j], ...belly[j], ...tips[i], ...tips[j]);
      if (i % 2 === 0) inner.push(...tips[i], ...heart, ...tips[(i + 2) % 5]);
    }
    // A haste é uma lâmina só, virada de lado: sob a corola, só se vê de muito perto.
    parts.push({ geo: pose(geo([-0.0014, 0, 0.0008, 0.0014, 0, -0.0008, 0, stem + 0.005 * scale, 0])), color: '#547444' });
    parts.push({ geo: pose(geo(outer)), color: '#fff', tint: 1, round: true, grad: [0.74, 1.14, stem + 0.002, stem + 0.0165 * scale] });
    parts.push({ geo: pose(geo(inner)), color: '#e4e4e4', tint: 1, round: true, grad: [0.6, 1.1, stem + 0.004 * scale, stem + 0.0165 * scale] });
  }
  return parts;
}

/** Jacinto: espiga cônica de florzinhas sobre duas folhas largas (a cor da flor vem da fileira). */
export function bulbParts(): Part[] {
  const spike = (r: number, h: number, y: number) => ({ geo: new THREE.ConeGeometry(r, h, 5, 1, true).translate(0, y + h / 2, 0), color: '#fff', tint: 1, grad: [0.8, 1.14, 0.03, 0.08] as [number, number, number, number] });
  // 13 triângulos: duas folhas, o caule e a espiga em dois cones abertos.
  return [
    { geo: tri([-0.005, 0, 0], [0.005, 0, 0], [0.004, 0.034, 0.014]), color: '#4f8a3a' },
    { geo: tri([0, 0, -0.005], [0, 0, 0.005], [-0.014, 0.03, -0.004]), color: '#4f8a3a' },
    { geo: tri([-0.002, 0, 0], [0.002, 0, 0], [0, 0.034, 0]), color: '#5f8a3a' },
    spike(0.0125, 0.034, 0.03),
    spike(0.008, 0.026, 0.052),
  ];
}

// ---------------------------------------------------------------- bichos

/** Pato: corpo gordo e baixo de cor da instância, cabeça verde-escura (ou da instância) e bico laranja. */
export function duckParts(): Part[] {
  return [
    { geo: new THREE.IcosahedronGeometry(0.014, 0).scale(1.5, 0.8, 0.95).translate(0, 0.012, 0), color: '#fff', tint: 1 },
    { geo: tri([-0.02, 0.014, 0.0], [-0.032, 0.026, 0.0], [-0.014, 0.02, 0.006]), color: '#fff', tint: 1 },
    { geo: oct(0.0075).translate(0.018, 0.027, 0), color: '#2d5a3a' },
    { geo: box(0.01, 0.003, 0.006, 0.026, 0.024, 0), color: '#e0902a' },
  ];
}

// ---------------------------------------------------------------- barco

/** Casco de fundo chato: proa e popa afinadas, com a quina arredondada pela inclinação do costado. */
function flatHull(len: number, w: number, h: number) {
  const g = new THREE.BoxGeometry(len, h, w, 4, 1, 1).toNonIndexed();
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = Math.abs(x) / (len / 2);
    const taper = t > 0.62 ? 1 - ((t - 0.62) / 0.38) * 0.82 : 1;
    p.setXYZ(i, x, y + h / 2 + (t > 0.8 && y > 0 ? (t - 0.8) * h * 1.4 : 0), z * taper * (y < 0 ? 0.82 : 1));
  }
  return g;
}

/**
 * Tjalk: barco de carga de fundo chato dos rios e do Zuiderzee, com as quilhas laterais (leeboards) em pá, mastro
 * curto, vela de gávea marrom-ferrugem, buja na proa e a cabine pequena na popa. ~110 triângulos. `part` separa o
 * velame (`rig`) do casco: o barco que anda é casco + velame em dois lotes, para baixar o mastro sob a ponte levadiça.
 */
export function tjalkParts(hull: string, sail: string, part: 'all' | 'hull' | 'rig' = 'all'): Part[] {
  const wood = '#4a3a30';
  const body: Part[] = [
    { geo: flatHull(0.15, 0.044, 0.024), color: hull },
    { geo: box(0.15, 0.004, 0.046, 0, 0.022), color: '#7a5a3c' },
    { geo: box(0.03, 0.02, 0.028, -0.052, 0.024), color: '#f1e6d2' },
    { geo: box(0.034, 0.004, 0.032, -0.052, 0.044), color: '#3e3530' },
    // Leeboards: pás arredondadas que pendem dos dois bordos, inclinadas para fora.
    ...[1, -1].map((s) => ({ geo: new THREE.BoxGeometry(0.036, 0.004, 0.026).rotateX(s * 0.55).translate(0.01, 0.014, s * 0.034), color: '#6a4a32' })),
  ];
  // Mastro, retranca e vela de gávea (um quadrilátero de dois triângulos) mais a buja.
  const rig: Part[] = [
    { geo: cyl(0.0025, 0.003, 0.14, 4, 0.012, 0.02), color: wood },
    { geo: strut([-0.05, 0.05, 0], [0.012, 0.06, 0], 0.003), color: wood },
    { geo: strut([-0.044, 0.07, 0], [0.0, 0.16, 0], 0.0025), color: wood },
    { geo: tri([0.01, 0.052, 0], [0.01, 0.15, 0], [-0.05, 0.052, 0]), color: sail },
    { geo: tri([0.01, 0.15, 0], [0.01, 0.052, 0], [-0.05, 0.052, 0]), color: sail },
    { geo: tri([-0.05, 0.052, 0], [-0.044, 0.138, 0], [0.01, 0.15, 0]), color: sail },
    { geo: tri([-0.044, 0.138, 0], [-0.05, 0.052, 0], [0.01, 0.15, 0]), color: sail },
    { geo: tri([0.016, 0.05, 0], [0.016, 0.13, 0], [0.07, 0.034, 0]), color: '#e8dcc4' },
    { geo: tri([0.016, 0.13, 0], [0.016, 0.05, 0], [0.07, 0.034, 0]), color: '#e8dcc4' },
  ];
  return part === 'hull' ? body : part === 'rig' ? rig : [...body, ...rig];
}

/** Ponto em que o mastro do tjalk nasce (x, y no espaço do barco): o eixo da escala que baixa o velame sob a ponte. */
export const TJALK_MAST_FOOT = { x: 0.012, y: 0.02 };

// ---------------------------------------------------------------- ponte e portão

/**
 * Ponte levadiça de contrapeso, como a Magere Brug de Amsterdam (aqui fechada): tabuleiro de tábuas entre dois
 * encontros de tijolo e, sobre cada encontro, um par de pórticos em A de madeira branca. De cada pórtico sai a viga
 * de balanço longa, que sobe sobre o vão e leva uma corrente até a borda do tabuleiro; atrás, a ponta curta da viga
 * carrega o contrapeso. A ponte atravessa ao longo de x (a água corre em z), como as outras. O tabuleiro fica a
 * `deckY` (0,07), alto o bastante para o casco do tjalk passar por baixo; o velame dele baixa (life.ts).
 */
export function drawbridgeParts(main: string, det: string): Part[] {
  const L = 0.31;
  const deckY = 0.07;
  const wood = '#8a6a46';
  const parts: Part[] = [];
  // Tabuleiro de tábuas com a junta das duas folhas no meio e as vigas de borda escuras.
  parts.push({ geo: box(2 * L - 0.1, 0.012, 0.078, 0, deckY - 0.012), color: wood, grad: [0.85, 1.05, deckY - 0.012, deckY] });
  parts.push({ geo: box(0.004, 0.0015, 0.078, 0, deckY), color: main });
  for (const z of [0.039, -0.039]) parts.push({ geo: box(2 * L - 0.1, 0.008, 0.005, 0, deckY - 0.014, z), color: main });
  // Guarda-corpo branco ao longo do tabuleiro.
  for (const z of [0.04, -0.04]) {
    parts.push({ geo: box(2 * L - 0.1, 0.005, 0.005, 0, deckY + 0.024, z), color: det });
    for (let i = 0; i <= 8; i++) parts.push({ geo: box(0.005, 0.026, 0.005, -L + 0.05 + ((2 * L - 0.1) * i) / 8, deckY, z), color: det });
  }
  for (const s of [1, -1]) {
    const x = s * (L - 0.05);
    // Encontro de tijolo, do fundo do leito ao tabuleiro, com a rampa de tijolo que desce ao chão do lado de terra.
    parts.push({ geo: box(0.1, deckY + 0.02, 0.11, x, -0.03), color: '#a0553a', grad: [0.75, 1.05, -0.03, deckY] });
    parts.push({ geo: box(0.106, 0.008, 0.116, x, deckY - 0.004), color: '#d8cdb6' });
    const ramp = new THREE.Shape();
    ramp.moveTo(0, -0.03);
    ramp.lineTo(0.075, -0.03);
    ramp.lineTo(0.0, deckY + 0.004);
    ramp.closePath();
    const wedge = new THREE.ExtrudeGeometry(ramp, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05);
    if (s < 0) wedge.rotateY(Math.PI);
    parts.push({ geo: wedge.translate(s * (L - 0.0), 0, 0), color: '#a0553a', grad: [0.75, 1.05, -0.03, deckY] });
    // Pares de pórticos em A (um de cada lado do tabuleiro), a viga de balanço, a corrente e o contrapeso.
    const xc = s * 0.25;
    const apex = deckY + 0.14;
    const tip: V3 = [s * 0.08, deckY + 0.215, 0];
    const tail: V3 = [s * 0.31, deckY + 0.105, 0];
    for (const z of [0.046, -0.046]) {
      for (const d of [-1, 1]) parts.push({ geo: strut([xc + d * 0.032, deckY, z], [xc, apex, z], 0.009), color: det });
      parts.push({ geo: box(0.05, 0.006, 0.008, xc, deckY + 0.05, z), color: det });
      parts.push({ geo: strut([tip[0], tip[1], z], [tail[0], tail[1], z], 0.009), color: det });
      parts.push({ geo: strut([tip[0], tip[1], z], [tip[0], deckY + 0.026, z * 0.93], 0.0028), color: main });
      parts.push({ geo: box(0.01, 0.01, 0.01, tip[0], tip[1] - 0.004, z), color: main });
    }
    // Travessas entre os dois pórticos (no alto e a meia altura) e o contrapeso pendurado na ponta curta das vigas.
    parts.push({ geo: box(0.012, 0.01, 0.104, xc, apex - 0.005), color: det });
    parts.push({ geo: box(0.008, 0.008, 0.092, xc, deckY + 0.05), color: det });
    parts.push({ geo: box(0.022, 0.044, 0.1, tail[0], tail[1] - 0.046), color: '#6e675c' });
    parts.push({ geo: box(0.01, 0.012, 0.1, tail[0], tail[1] - 0.004), color: det });
  }
  return parts;
}

/**
 * Portão de cidade de tijolo (stadspoort): dois pilares de tijolo, o arco do passadiço, um frontão de degraus e,
 * no alto, a torrezinha com o relógio. A via passa ao longo de z (os pilares ficam em x).
 */
export function brickGateParts(brick: string, stone: string): Part[] {
  const parts: Part[] = [];
  for (const x of [-0.13, 0.13]) {
    parts.push({ geo: box(0.07, 0.17, 0.09, x), color: brick, grad: [0.75, 1.05, 0, 0.17] });
    parts.push({ geo: box(0.078, 0.01, 0.098, x, 0.0), color: stone });
    parts.push({ geo: box(0.078, 0.008, 0.098, x, 0.17), color: stone });
  }
  parts.push({ geo: box(0.2, 0.05, 0.09, 0, 0.14), color: brick });
  for (let i = 0; i < 3; i++) parts.push({ geo: box(0.28 - i * 0.07, 0.014, 0.092, 0, 0.19 + i * 0.014), color: i % 2 ? brick : stone });
  parts.push({ geo: box(0.05, 0.05, 0.05, 0, 0.232), color: stone });
  parts.push({ geo: cone(0.04, 0.05, 4, 0, 0.282).rotateY(Math.PI / 4), color: '#3e4a56' });
  parts.push({ geo: new THREE.CircleGeometry(0.014, 10).translate(0, 0.258, 0.0255), color: '#f4ecd8', glow: 0.25 });
  parts.push({ geo: new THREE.CircleGeometry(0.014, 10).rotateY(Math.PI).translate(0, 0.258, -0.0255), color: '#f4ecd8', glow: 0.25 });
  return parts;
}

// ---------------------------------------------------------------- easter eggs

// ---------------------------------------------------------------- moinho de vento

/**
 * Moinho de vento holandês (grondzeiler): torre octogonal afunilada sobre um soco de pedra, galeria baixa em volta,
 * boné redondo no alto, eixo das pás saindo à frente e o rabo (a vara de girar o boné) descendo atrás. O cubo das
 * pás fica em (0, 0,255, +0,078), a mesma posição do moinho antigo (as pás de `sailsGeometry` não mudam).
 */
export function windmillParts(wall: string, roof: string, det: string, win: string, door: string): Part[] {
  return [
    { geo: cyl(0.074, 0.084, 0.03, 8), color: '#8a7a6a' },
    { geo: cyl(0.04, 0.066, 0.2, 8, 0, 0.03), color: wall, grad: [0.88, 1.06, 0.03, 0.23] },
    // Galeria: o passadiço de madeira a meio da torre, com a mureta.
    { geo: cyl(0.078, 0.078, 0.012, 8, 0, 0.098), color: det },
    // Boné: meia-esfera achatada e o eixo das pás à frente.
    { geo: new THREE.SphereGeometry(0.052, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.8, 1).translate(0, 0.228, 0), color: roof },
    { geo: cyl(0.007, 0.007, 0.05, 6).rotateX(Math.PI / 2).translate(0, 0.255, 0.06), color: '#4a3a30' },
    // Rabo e escadinha atrás.
    { geo: strut([0, 0.245, -0.045], [0, 0.04, -0.15], 0.006), color: det },
    { geo: box(0.036, 0.006, 0.006, 0, 0.05, -0.138), color: det },
    { geo: box(0.02, 0.04, 0.006, 0, 0.03, 0.066), color: door },
    { geo: box(0.014, 0.018, 0.006, 0, 0.14, 0.056), color: win, glow: 1 },
    { geo: box(0.014, 0.018, 0.006, 0, 0.17, -0.049), color: win, glow: 1 },
  ];
}

// ---------------------------------------------------------------- segredo (Tulipomania)

/**
 * Concha de uma pétala de tulipa: faixa curva em volta do eixo y, centrada no ângulo `th`, com `half` de meia abertura (radianos).
 * O raio segue o perfil de taça (estreito no pé, barriga, boca um pouco fechada) e a ponta é arredondada. As duas faces, porque de
 * cima se vê o lado de dentro.
 */
function petalShell(th: number, half: number, r0: number, h: number, y0: number, open: number): THREE.BufferGeometry {
  const NU = 4, NV = 6;
  const at = (iu: number, iv: number): V3 => {
    const v = iv / NV;
    // A ponta arredondada: a largura cai a zero no alto como um quarto de elipse.
    const wv = v < 0.72 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.72) / 0.28) ** 2));
    const a = th + (iu / NU - 0.5) * 2 * half * wv;
    const r = r0 * (0.32 + 0.95 * Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.62) + open * v * v);
    // A pétala é côncava: o meio dela fica um pouco mais para fora que as beiras.
    const bulge = 1 + 0.12 * Math.cos((iu / NU - 0.5) * Math.PI) * Math.sin(v * Math.PI);
    return [Math.cos(a) * r * bulge, y0 + v * h, Math.sin(a) * r * bulge];
  };
  const out: number[] = [];
  for (let iv = 0; iv < NV; iv++)
    for (let iu = 0; iu < NU; iu++) {
      const a = at(iu, iv), b = at(iu + 1, iv), c = at(iu + 1, iv + 1), d = at(iu, iv + 1);
      out.push(...a, ...c, ...b, ...a, ...d, ...c); // fora
      out.push(...a, ...b, ...c, ...a, ...c, ...d); // dentro
    }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
}

/** Folha larga e arqueada de tulipa, do pé do caule para fora (ângulo `th`), afinando até a ponta. Duas faces. */
function tulipLeaf(th: number, len: number, y0: number, lean: number): THREE.BufferGeometry {
  const N = 5;
  const c = Math.cos(th), s = Math.sin(th);
  const at = (k: number, side: number): V3 => {
    const t = k / N;
    const w = 0.011 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) * (1 - t * 0.6);
    // Sobe e se debruça para fora: a curva da folha.
    const out = len * (0.12 + lean * t * t), up = len * (t * 0.95 - lean * 0.35 * t * t);
    return [c * out - s * w * side, y0 + up, s * out + c * w * side];
  };
  const out: number[] = [];
  for (let k = 0; k < N; k++) {
    const a = at(k, -1), b = at(k, 1), cc = at(k + 1, 1), d = at(k + 1, -1);
    out.push(...a, ...b, ...cc, ...a, ...cc, ...d, ...a, ...cc, ...b, ...a, ...d, ...cc);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
}

/**
 * A tulipa de ouro da Tulipomania: uma Semper Augustus dourada, alta como uma casa, sobre um pedestal de tijolo com degrau e
 * capitel de arenito, como um monumento no meio do campo. Pétalas em duas voltas (três de fora, três de dentro, mais altas),
 * folhas largas e arqueadas e o caule; o ouro acende de leve à noite.
 */
export function goldenTulipParts(): Part[] {
  const gold = '#e9b83c', leafGold = '#c99a2e', brick = '#a04c34', stone = '#e4d8bc';
  const parts: Part[] = [
    { geo: cyl(0.07, 0.074, 0.01, 8), color: stone },
    { geo: cyl(0.05, 0.055, 0.036, 8, 0, 0.01), color: brick, grad: [0.82, 1.04, 0.01, 0.046] },
    { geo: cyl(0.06, 0.053, 0.009, 8, 0, 0.046), color: stone },
  ];
  const y0 = 0.055;
  parts.push({ geo: cyl(0.0042, 0.0062, 0.082, 6, 0, y0), color: leafGold, grad: [0.85, 1.05, y0, y0 + 0.08], glow: 0.12 });
  parts.push({ geo: tulipLeaf(0.4, 0.06, y0 + 0.004, 0.55), color: leafGold, grad: [0.8, 1.1, y0, y0 + 0.06], glow: 0.1 });
  parts.push({ geo: tulipLeaf(0.4 + Math.PI * 0.95, 0.07, y0 + 0.002, 0.45), color: leafGold, grad: [0.8, 1.1, y0, y0 + 0.07], glow: 0.1 });
  const cup = y0 + 0.078;
  for (let i = 0; i < 3; i++) {
    parts.push({ geo: petalShell((i * Math.PI * 2) / 3, 0.62, 0.019, 0.05, cup, 0.06), color: gold, grad: [0.78, 1.22, cup, cup + 0.05], glow: 0.35 });
    parts.push({ geo: petalShell((i * Math.PI * 2) / 3 + Math.PI / 3, 0.6, 0.016, 0.055, cup + 0.002, 0), color: gold, grad: [0.85, 1.28, cup, cup + 0.055], glow: 0.35 });
  }
  return parts;
}
