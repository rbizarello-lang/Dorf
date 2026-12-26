import * as THREE from 'three/webgpu';
import type { Prims } from '../inverno';
import { IRON, PALE, tone, type OficioColors } from '../oficios';
import { block, lathe, loft, sculpt, tube, type SPart, type V3 } from '../escultura';
import { onFace } from '../cidade';

type Col = THREE.ColorRepresentation;
type Make = (P: Prims, c: OficioColors) => THREE.BufferGeometry;
const PI = Math.PI;

/** Tira as faces que olham direto para baixo (fundos de caixa): a câmera está sempre acima e nunca as vê. */
function noBottoms(g: THREE.BufferGeometry) {
  const pos = g.attributes.position, keep: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    if (b.sub(a).cross(c.sub(a)).normalize().y > -0.995) keep.push(i, i + 1, i + 2);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, at] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) {
    const Array_ = at.array.constructor as new (n: number) => Float32Array, v = new Array_(keep.length * at.itemSize);
    keep.forEach((k, i) => { for (let j = 0; j < at.itemSize; j++) v[i * at.itemSize + j] = at.array[k * at.itemSize + j]; });
    out.setAttribute(name, new THREE.BufferAttribute(v, at.itemSize, at.normalized));
  }
  return out;
}

function tools(P: Prims) {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => { parts.push({ geo, color, ...extra }); };
  /** Pedra irregular assentada em `y`, girada em torno de si. */
  const rock = (w: number, h: number, d: number, x: number, y: number, z: number, color: Col, seed: number, ry = 0) =>
    add(P.jitter(P.box(w, h, d), Math.min(w, h, d) * 0.28, seed).rotateY(ry).translate(x, y, z), color);
  /** Matacão arredondado (20 faces). */
  const boulder = (r: number, x: number, y: number, z: number, color: Col, seed: number, sy = 0.7) =>
    add(P.jitter(P.ico(r, 0), r * 0.3, seed).scale(1.15, sy, 1).rotateY(seed).translate(x, y, z), color);
  /** Tufo de capim: lâminas em leque. */
  const tuft = (x: number, z: number, h: number, color: Col, y = 0) => {
    for (let i = 0; i < 4; i++) {
      const a = i * 1.9 + x * 40, l = h * (0.34 + (i % 3) * 0.08);
      add(P.cone(h * 0.09, h * (0.75 + (i % 2) * 0.3), 3).rotateZ(-Math.atan2(l, h)).rotateY(a).translate(x + Math.cos(a) * h * 0.1, y, z - Math.sin(a) * h * 0.1), tone(color, 0.9 + (i % 3) * 0.1));
    }
  };
  return { parts, add, rock, boulder, tuft, done: () => noBottoms(sculpt(P, parts)) };
}

/** Pano de muro recortado: o contorno (u, y) e os vãos, extrudados na espessura `t`, centrado em z = 0. */
function plate(out: [number, number][], t: number, holes: [number, number][][] = []) {
  const v = (p: [number, number][]) => p.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(v(out));
  for (const h of holes) shape.holes.push(new THREE.Path(v(h)));
  return new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2);
}
/** Remendo plano virado para +z (junta, tijolo ou pedra na face): 2 triângulos. */
const patch = (x: number, y: number, w: number, h: number, z: number) => new THREE.PlaneGeometry(w, h).translate(x, y + h / 2, z);
/** Anel aberto (cinta, junta de tambor): só a volta, sem tampas. */
const hoop = (r: number, y0: number, y1: number, seg: number, x = 0, z = 0) => new THREE.CylinderGeometry(r, r, y1 - y0, seg, 1, true).translate(x, (y0 + y1) / 2, z);
/** Quadriláteros soltos (dois triângulos cada), na ordem anti-horária de quem os vê. */
function quads(list: V3[][]) {
  const v = list.flatMap(([a, b, c, d]) => [...a, ...b, ...c, ...a, ...c, ...d]);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}
/** O vão (x0, x1) contém `x`? */
const within = (x: number, spans: [number, number][]) => spans.some(([a, b]) => x > a && x < b);

// ---------------------------------------------------------------- Holanda: canto de muralha de tijolo

const ruinHolanda: Make = (P, c) => {
  const { add, rock, boulder, tuft, done } = tools(P);
  const BRICK = '#a9553b', LIME = '#d9cdb4', IVY = ['#4c6b35', '#5d7f3f', '#3f5a30'];
  // A torre redonda do canto, oca, com a boca esfarelada: a borda sobe e desce volta a volta.
  const N = 12, TX = -0.05, TZ = -0.022, Y0 = 0.012, FLOOR = 0.07;
  const rim = [0.168, 0.176, 0.17, 0.152, 0.146, 0.128, 0.106, 0.094, 0.1, 0.122, 0.139, 0.158];
  const at = (i: number, r: number, y: number): V3 => { const a = (i / N) * PI * 2 + 0.6; return [TX + Math.cos(a) * r, y, TZ - Math.sin(a) * r]; };
  const wall: V3[][] = [], inside: V3[][] = [], top: V3[][] = [];
  for (let i = 0; i < N; i++) {
    const j = i + 1, h = rim[i], k = rim[j % N], R = 0.0445, r = 0.0335, foot = 0.048;
    wall.push([at(i, foot, Y0), at(j, foot, Y0), at(j, R, k), at(i, R, h)]);
    inside.push([at(j, r, FLOOR), at(i, r, FLOOR), at(i, r, h - 0.004), at(j, r, k - 0.004)]);
    top.push([at(i, R, h), at(j, R, k), at(j, r, k - 0.004), at(i, r, h - 0.004)]);
  }
  add(quads(wall), BRICK, { soft: 40, grad: [0.8, 1.1, Y0, 0.17] });
  add(quads(inside), tone(BRICK, 0.62), { grad: [0.55, 1, FLOOR, 0.17] });
  add(quads(top), tone(BRICK, 1.22));
  add(new THREE.CircleGeometry(0.0338, N).rotateX(-PI / 2).translate(TX, FLOOR + 0.001, TZ), '#5d5136');
  // Fiadas de pedra clara (speklagen) na torre, embasamento e as seteiras.
  const taper = (y: number) => 0.048 - ((y - Y0) / 0.14) * 0.0035 + 0.0008;
  for (const y of [0.036, 0.062, 0.088]) add(new THREE.CylinderGeometry(taper(y + 0.005), taper(y), 0.005, N, 1, true).rotateY(0.6 + PI / 2).translate(TX, y + 0.0025, TZ), LIME, { soft: 40 });
  add(P.cyl(0.0515, 0.054, 0.012, N, TX, 0, TZ), tone(c.stone, 0.95));
  for (const a of [0.5, -0.9]) {
    const g = (w: number, h: number, y: number, o: number) => patch(0, y, w, h, 0.0472 + o).rotateY(a).translate(TX, 0, TZ);
    add(g(0.013, 0.031, 0.096, 0), LIME);
    add(g(0.0065, 0.024, 0.0995, 0.001), '#33201a');
  }
  // O pano de muro que saía dela, com a janela ogival e o topo gasto em dentes pequenos.
  const T = 0.021, WZ = -0.034, CX = 0.031, hw = 0.0165, sill = 0.036, spring = 0.068;
  const crown: [number, number][] = [[-0.012, 0.139], [-0.004, 0.142], [0.002, 0.134], [0.012, 0.136], [0.021, 0.128], [0.034, 0.127], [0.04, 0.118], [0.05, 0.115], [0.056, 0.098], [0.063, 0.095], [0.066, 0.079], [0.075, 0.073], [0.079, 0.056], [0.09, 0.05], [0.094, 0.034], [0.106, 0.029], [0.111, 0.012]];
  const ogive = (w: number, y0: number, rise: number): [number, number][] => [[CX - w, y0], [CX + w, y0], [CX + w, spring], [CX + w * 0.82, spring + rise * 0.46], [CX + w * 0.46, spring + rise * 0.8], [CX, spring + rise], [CX - w * 0.46, spring + rise * 0.8], [CX - w * 0.82, spring + rise * 0.46], [CX - w, spring]];
  add(plate([[-0.012, 0.012], ...crown].reverse() as [number, number][], T, [ogive(hw, sill, 0.029)]).translate(0, 0, WZ), BRICK, { grad: [0.8, 1.1, 0.012, 0.14] });
  add(plate(ogive(hw + 0.0052, sill - 0.004, 0.036), T + 0.005, [ogive(hw, sill, 0.029)]).translate(0, 0, WZ), LIME, { grad: [0.9, 1.05, sill, 0.1] });
  // O mainel que sobrou: o toco de baixo e a forquilha presa no alto do arco.
  add(P.box(0.0042, 0.026, 0.007, CX, sill, WZ), LIME);
  for (const s of [-1, 1]) add(P.strut([CX, 0.079, WZ], [CX + s * 0.0085, 0.092, WZ], 0.0034), LIME);
  for (const y of [0.0345, 0.0605, 0.1045]) for (const [a, b] of [[-0.004, CX - hw - 0.006], [CX + hw + 0.006, y < 0.05 ? 0.09 : y < 0.1 ? 0.074 : 0]] as const) {
    if (b - a < 0.004 || y > 0.1) continue;
    for (const s of [-1, 1]) add(P.box(b - a, 0.005, 0.0012, (a + b) / 2, y, WZ + s * (T / 2 + 0.0002)), LIME);
  }
  // Tijolos de tom diferente, espalhados: a alvenaria aparece sem virar grade.
  for (let i = 0; i < 26; i++) {
    const u = ((i * 37) % 100) / 100, v = ((i * 61) % 100) / 100, x = 0.0 + u * 0.082, y = 0.016 + v * 0.105;
    const lim = crown.find(([k]) => k > x + 0.007)?.[1] ?? 0;
    if (y + 0.007 > lim || (Math.abs(x - CX) < hw + 0.012 && y > sill - 0.012 && y < 0.108)) continue;
    add(patch(x, y, 0.0105, 0.0042, WZ + T / 2 + 0.0005), tone(BRICK, [1.3, 0.72, 1.16][i % 3]));
  }
  for (let i = 0; i < 16; i++) {
    const y = [0.02, 0.049, 0.076, 0.112, 0.028, 0.055][i % 6] + (i % 3) * 0.002, a = ((i * 41) % 63) / 10 + 0.3;
    const h = rim[Math.floor((((a - PI / 2 - 0.6) % (PI * 2) + PI * 2) % (PI * 2)) / (PI * 2) * N) % N];
    if (y + 0.01 > h) continue;
    add(patch(0, y, 0.0105, 0.0042, taper(y) - 0.0004).rotateY(a).translate(TX, 0, TZ), tone(BRICK, [1.28, 0.74, 1.14][i % 3]));
  }
  add(P.box(0.124, 0.012, T + 0.009, 0.05, 0, WZ), tone(c.stone, 1.02));
  // Hera em folhas miúdas: sobe pela torre e cai do muro.
  for (let i = 0; i < 13; i++) {
    const y = 0.014 + i * 0.0092, a = 0.98 + Math.sin(i * 1.9) * 0.17 * (1 - i / 16);
    add(P.oct(0.0092 - i * 0.00032).scale(1.15, 0.95, 0.42).rotateZ(i * 1.3).translate(0, y, taper(y) + 0.001).rotateY(a).translate(TX, 0, TZ), IVY[i % 3]);
  }
  for (const [x, y, s] of [[0.004, 0.13, 1], [0.0, 0.119, 0.9], [0.007, 0.116, 0.8], [0.052, 0.107, 0.9], [0.056, 0.096, 0.75]] as const) add(P.oct(0.0085 * s).scale(1.15, 0.95, 0.45).rotateZ(x * 90).translate(x, y, WZ + T / 2 + 0.001), IVY[Math.round(y * 1000) % 3]);
  // O que caiu: tijolos, uma quina de alvenaria e pedras entre o capim.
  for (const [x, z, a, k] of [[0.02, 0.0, 0.3, 1.1], [0.036, 0.013, 1.4, 0.86], [0.052, -0.006, 2.3, 1.2], [0.07, 0.008, 0.8, 0.95], [0.088, -0.012, 1.9, 1.1], [0.012, 0.028, 2.7, 0.9], [-0.012, 0.046, 0.5, 1.15]] as const) add(P.box(0.0125, 0.0058, 0.0068).rotateZ((k - 1) * 1.4).rotateY(a).translate(x, 0.0008, z), tone(BRICK, k));
  rock(0.036, 0.017, 0.024, 0.057, 0.004, 0.032, BRICK, 5, 0.6);
  add(P.box(0.03, 0.005, 0.0205).rotateY(0.6).translate(0.058, 0.0155, 0.032), LIME);
  boulder(0.011, 0.1, 0.004, 0.004, c.stone, 3);
  boulder(0.0085, -0.008, 0.003, 0.034, tone(c.stone, 0.9), 6);
  tuft(0.04, 0.03, 0.024, '#6f8a3e');
  tuft(-0.085, 0.036, 0.022, '#7d9546');
  tuft(0.083, 0.02, 0.02, '#6f8a3e');
  return done().rotateY(-0.35);
};

// ---------------------------------------------------------------- Egito: obelisco partido e colunas

const ruinEgito: Make = (P, c) => {
  const { add, rock, done } = tools(P);
  const STONE = '#cf9a68', SAND = '#dcc084', PINK = '#b9765a';
  const rect = (y: number, h: number, x: number, z: number): V3[] => [[x + h, y, z - h], [x + h, y, z + h], [x - h, y, z + h], [x - h, y, z - h]];
  // Areia: montes baixos de contorno irregular.
  for (const [x, z, r, h, s] of [[0, -0.005, 0.12, 0.009, 1], [-0.05, -0.04, 0.062, 0.02, 2], ] as const)
    add(P.jitter(P.cyl(r * 0.45, r, h, 8), r * 0.09, s).translate(x, 0, z), tone(SAND, 0.96 + s * 0.02), { soft: 50 });
  // Obelisco de pé: soco em dois degraus e o toco com a quebra em bisel.
  const OX = -0.064, OZ = 0.012;
  add(P.box(0.062, 0.014, 0.062, OX, 0.004, OZ), tone(PINK, 0.86));
  add(P.box(0.049, 0.013, 0.049, OX, 0.018, OZ), PINK);
  add(loft([rect(0.031, 0.019, OX, OZ), [[OX + 0.0162, 0.088, OZ - 0.0162], [OX + 0.0162, 0.079, OZ + 0.0162], [OX - 0.0162, 0.098, OZ + 0.0162], [OX - 0.0162, 0.11, OZ - 0.0162]]]), PINK, { grad: [0.88, 1.12, 0.03, 0.11] });
  // Cartelas e faixas gravadas (sinais, sem escrita).
  for (const [y, w, h] of [[0.04, 0.02, 0.003], [0.048, 0.009, 0.009], [0.061, 0.016, 0.003], [0.068, 0.006, 0.006]] as const) add(P.box(w, h, 0.0012, OX, y, OZ + 0.0188 - (y - 0.031) * 0.047), tone(PINK, 0.62));
  // A ponta caída, deitada na areia, com o piramídio dourado.
  const tip = (g: THREE.BufferGeometry) => g.rotateZ(-PI / 2 - 0.07).rotateY(-0.34).translate(-0.022, 0.022, 0.058);
  add(tip(loft([[[0.0135, 0.004, -0.0135], [0.0135, -0.006, 0.0135], [-0.0135, 0.006, 0.0135], [-0.0135, 0.012, -0.0135]], rect(0.072, 0.0105, 0, 0)])), PINK, { grad: [0.9, 1.08, 0, 0.04] });
  add(tip(loft([rect(0.072, 0.0105, 0, 0), rect(0.096, 0.0006, 0, 0)])), '#e2b445', { glow: 0.25 });
  add(tip(P.box(0.0012, 0.03, 0.009, 0.0125, 0.024, 0)), tone(PINK, 0.62));
  // Colunas de papiro: fuste em feixe com anéis, capitel aberto pintado. A de trás inteira; a outra quebrada.
  const shaft = (x: number, z: number, h: number, r: number) => {
    add(lathe([[r * 1.4, 0.004], [r * 1.3, 0.02]], 7, x, z), tone(STONE, 0.84), { soft: 40 });
    add(lathe([[r * 0.88, 0.02], [r * 1.05, 0.034], [r * 0.9, h]], 7, x, z), STONE, { soft: 35, grad: [0.88, 1.1, 0.02, h] });
    // Juntas dos tambores.
    for (let y = 0.044; y < h - 0.008; y += 0.036) add(hoop(r * 1.06, y, y + 0.0022, 7, x, z), tone(STONE, 0.74));
  };
  shaft(0.024, -0.056, 0.122, 0.0155);
  for (const [y, col] of [[0.112, '#3d6c9c'], [0.117, '#c25a3c'], [0.122, '#e0b64c']] as const) add(hoop(0.0165, y, y + 0.0047, 8, 0.024, -0.056), col);
  add(lathe([[0.0145, 0.1265], [0.0165, 0.14], [0.0225, 0.153], [0.031, 0.163], [0.029, 0.166]], 9, 0.024, -0.056), '#6f9a62', { soft: 50, grad: [0.86, 1.14, 0.127, 0.165] });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; add(P.cone(0.0048, 0.028, 3).rotateX(0.34).translate(0, 0.128, 0.0145).rotateY(a).translate(0.012, 0, -0.05), '#c9a14c'); }
  add(P.box(0.036, 0.009, 0.036, 0.024, 0.166, -0.056), STONE);
  shaft(0.072, -0.022, 0.074, 0.0145);
  rock(0.02, 0.014, 0.018, 0.075, 0.068, -0.024, tone(STONE, 1.05), 4, 0.7);
  // Tambor caído, meio enterrado.
  add(lathe([[0.0145, -0.014], [0.0145, 0.014]], 7).rotateX(PI / 2).rotateY(1.1).translate(0.068, 0.014, 0.036), tone(STONE, 0.95), { soft: 30 });
  add(lathe([[0.0075, -0.0148], [0.0075, 0.0148]], 7).rotateX(PI / 2).rotateY(1.1).translate(0.068, 0.014, 0.036), tone(STONE, 0.78), { soft: 30 });
  for (const [x, z, s] of [[-0.09, -0.02, 1], [0.038, 0.012, 2]] as const) rock(0.016, 0.01, 0.013, x, 0.002, z, tone(STONE, 0.86 + s * 0.04), s, s);
  // Um jarro de barro esquecido, de boca para cima.
  add(lathe([[0.005, 0], [0.0105, 0.01], [0.0042, 0.022], [0.0055, 0.027]], 6, -0.004, 0.092), '#a8613c', { soft: 60 });
  add(new THREE.CircleGeometry(0.0046, 6).rotateX(-PI / 2).translate(-0.004, 0.0268, 0.092), '#4a2c1e');
  void c;
  return done();
};

// ---------------------------------------------------------------- Oriente: torii tombado e tōrō

const ruinOriental: Make = (P, c) => {
  const { add, rock, boulder, tuft, done } = tools(P);
  const RED = '#c4472f', DARK = '#33282a', STONE = tone(c.stone, 1.08), MOSS = '#6f8f45';
  const PX = -0.082, Z = -0.028;
  const base = (x: number) => { add(lathe([[0.024, 0], [0.022, 0.009], [0.016, 0.011]], 7, x, Z), STONE, { soft: 30 }); add(lathe([[0.0138, 0.01], [0.0134, 0.026]], 7, x, Z), DARK, { soft: 40 }); };
  // Pilar de pé, com a travessa de baixo (nuki) ainda encaixada e partida.
  base(PX);
  add(lathe([[0.0118, 0.025], [0.0102, 0.158]], 8, PX, Z), RED, { soft: 60, grad: [0.82, 1.1, 0.02, 0.16] });
  add(lathe([[0.0128, 0.155], [0.0128, 0.163]], 6, PX, Z), DARK, { soft: 40 });
  add(P.box(0.052, 0.012, 0.01, PX + 0.014, 0.116, Z), tone(RED, 0.94));
  add(P.box(0.012, 0.007, 0.004).rotateZ(0.5).translate(PX + 0.043, 0.121, Z), PALE);
  add(P.box(0.0045, 0.02, 0.013, PX - 0.0125, 0.112, Z), DARK);
  // Toco do outro pilar, lascado.
  const QX = 0.066;
  base(QX);
  add(loft([[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = -(i / 8) * PI * 2; return [QX + Math.cos(a) * 0.0115, 0.025, Z + Math.sin(a) * 0.0115] as V3; }), [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = -(i / 8) * PI * 2; return [QX + Math.cos(a) * 0.011, [0.066, 0.05, 0.058, 0.044, 0.052, 0.042, 0.054, 0.048][i], Z + Math.sin(a) * 0.011] as V3; })]), RED, { soft: 50 });
  // A viga de cima caída (kasagi): curva, de capa preta e pontas erguidas; uma ponta no chão, a outra escorada no toco.
  const fall = (g: THREE.BufferGeometry) => g.rotateX(-0.55).rotateZ(0.3).rotateY(-0.26).translate(0.022, 0.04, 0.018);
  const bar = (y0: number, h: number, hz: number, half: number, lift: number, color: Col) => {
    const ring = (i: number): V3[] => { const x = -half + (i / 8) * half * 2, u = lift * Math.abs(x / half) ** 3; return [[x, y0 + u, -hz], [x, y0 + u, hz], [x, y0 + u + h, hz], [x, y0 + u + h, -hz]]; };
    add(fall(loft([0, 1, 2, 4, 6, 7, 8].map(ring))), color);
  };
  bar(-0.012, 0.012, 0.0095, 0.098, 0.014, RED);
  bar(0, 0.01, 0.0125, 0.106, 0.018, DARK);
  // A segunda travessa solta no chão.
  add(P.box(0.082, 0.011, 0.01).rotateZ(-0.05).rotateY(0.42).translate(0.018, 0.008, 0.074), tone(RED, 0.9));
  // Lanterna de pedra (tōrō): base, fuste, prato, caixa do fogo com as aberturas, chapéu de seis águas e a joia.
  const LX = -0.044, LZ = 0.056;
  add(lathe([[0.022, 0], [0.021, 0.007], [0.013, 0.012]], 6, LX, LZ), STONE);
  add(lathe([[0.0085, 0.011], [0.0068, 0.028], [0.0085, 0.044]], 6, LX, LZ), STONE, { soft: 50 });
  add(lathe([[0.008, 0.043], [0.019, 0.051], [0.019, 0.055]], 6, LX, LZ), tone(STONE, 1.05));
  add(lathe([[0.0118, 0.055], [0.0118, 0.075]], 6, LX, LZ), STONE);
  for (const a of [PI / 6, -PI / 6]) add(onFace(P.box(0.008, 0.012, 0.001), a, 0.0103, 0.059, LX, LZ), '#3a2c22');
  add(lathe([[0.014, 0.074], [0.028, 0.078], [0.029, 0.082], [0.015, 0.088], [0.006, 0.095]], 6, LX, LZ), tone(STONE, 0.9));
  add(lathe([[0.004, 0.094], [0.0075, 0.101], [0.005, 0.107], [0, 0.113]], 6, LX, LZ), STONE, { soft: 60 });
  // Musgo no chapéu, na base e nas pedras.
  for (const [x, y, z, r] of [[LX - 0.012, 0.086, LZ + 0.008, 0.011], [LX + 0.01, 0.089, LZ - 0.006, 0.008], [PX + 0.016, 0.009, Z + 0.012, 0.01], ] as const)
    add(P.oct(r * 1.15).scale(1.2, 0.45, 1).rotateY(x * 90).translate(x, y, z), MOSS);
  boulder(0.015, 0.094, 0.006, 0.02, tone(c.stone, 0.95), 2);
  
    for (const [x, z] of [[0.01, -0.01], [-0.085, 0.075]] as const) rock(0.024, 0.004, 0.018, x, 0, z, tone(c.stone, 1.15), 7 + x * 100, x * 9);
  tuft(-0.096, 0.012, 0.022, '#7c9c4a');
      return done();
};

// ---------------------------------------------------------------- Brasil: arco de pedra e muro de taipa

const ruinBrasil: Make = (P, c) => {
  const { add, rock, tuft, done } = tools(P);
  const STONE = '#9b8c7a', TAIPA = ['#bd9068', '#a8754c', '#c9a178', '#97664a'];
  const AX = -0.04, Z = -0.02, R = 0.032, SY = 0.082;
  // Pilares de cantaria e o arco inteiro, com a chave saliente.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) rock(i % 2 ? 0.027 : 0.031, 0.0158, 0.036, AX + s * (R + 0.006), i * 0.0164, Z, tone(STONE, 0.9 + ((i * 3 + s + 4) % 4) * 0.09), i + s * 7 + 12);
    add(P.box(0.038, 0.007, 0.043, AX + s * (R + 0.005), 0.082, Z), tone(STONE, 1.22));
  }
  for (let i = 0; i < 7; i++) {
    const a = PI - ((i + 0.5) / 7) * PI, key = i === 3;
    add(P.box(key ? 0.026 : 0.0228, 0.0132, key ? 0.041 : 0.035, 0, -0.008 + (key ? 0.002 : 0), 0).rotateZ(a - PI / 2).translate(AX + Math.cos(a) * (R + 0.008), SY + 0.007 + Math.sin(a) * (R + 0.006), Z), key ? tone(STONE, 1.25) : tone(STONE, 0.92 + (i % 3) * 0.1));
  }
  // Muro de taipa à direita: pano roído no alto, com as camadas socadas em faixas de tons alternados.
  const CH = 0.0145;
  const edge: [number, number][] = [[0.0, 0.122], [0.012, 0.126], [0.016, 0.106], [0.028, 0.104], [0.034, 0.12], [0.046, 0.116], [0.05, 0.09], [0.064, 0.082], [0.068, 0.062], [0.08, 0.066], [0.086, 0.046], [0.098, 0.048], [0.112, 0.022]];
  add(plate([[0, 0.008], ...edge, [0.112, 0.008]], 0.025, [[[0.02, 0.05], [0.04, 0.05], [0.04, 0.076], [0.02, 0.076]]]).translate(0, 0, Z), TAIPA[0], { grad: [0.84, 1.08, 0, 0.12] });
  const topAt = (x: number) => { for (let i = 1; i < edge.length; i++) if (x <= edge[i][0]) { const [a, p] = edge[i - 1], [b, q] = edge[i]; return p + ((q - p) * (x - a)) / (b - a); } return 0; };
  for (let j = 0; j < 8; j++) {
    const y = 0.01 + j * CH;
    let x0 = 0;
    for (let x = 0; x <= 0.1121; x += 0.002) {
      if (x >= 0.111 || y + CH * 0.6 > topAt(x) || (within(x, [[0.019, 0.041]]) && y + CH > 0.05 && y < 0.076)) {
        if (x - x0 > 0.006) {
          if (j % 2 && j < 6) add(patch((x0 + x) / 2, y, x - x0, CH * 0.8, Z + 0.0129), TAIPA[j % 4 === 1 ? 1 : 3]);
          add(patch((x0 + x) / 2, y + CH * 0.85, x - x0, 0.0016, Z + 0.0132), '#8a5230');
        }
        x0 = x + 0.002;
      }
    }
  }
  // Furos das formas (os cabodás).
  for (const [x, y] of [[0.012, 0.035], [0.054, 0.035], [0.012, 0.093], [0.048, 0.064], [0.092, 0.024]] as const) add(patch(x, y, 0.005, 0.005, Z + 0.0135), '#4a2e1e');
  add(block(0.116, 0.01, 0.033, 0.002, 0.056, 0, Z), tone(STONE, 0.92));
  add(P.box(0.03, 0.006, 0.031, 0.03, 0.076, Z), '#6a4a30');
  add(P.box(0.026, 0.005, 0.029, 0.03, 0.045, Z), '#6a4a30');
  // Torrões no alto quebrado e o monte de terra desfeita.
  for (const [x, y, r] of [[0.006, 0.124, 0.009], [0.056, 0.092, 0.01], [0.094, 0.052, 0.008]] as const) add(P.oct(r * 1.1).scale(1.2, 0.6, 1.1).rotateY(x * 70).translate(x, y - 0.004, Z), tone(TAIPA[0], 1.02));
  add(P.jitter(P.cone(0.028, 0.022, 7), 0.006, 3).translate(0.085, 0, 0.0), tone(TAIPA[1], 1.05));
  // Resto de parede à esquerda do arco.
  add(plate([[-0.11, 0], [-0.11, 0.022], [-0.101, 0.026], [-0.096, 0.05], [-0.088, 0.046], [-0.082, 0.062], [-0.076, 0.058], [-0.076, 0]], 0.024).translate(0, 0, Z), TAIPA[0], { grad: [0.84, 1.08, 0, 0.06] });
  for (const [y, w] of [[0.014, 0.033], [0.029, 0.024]] as const) add(patch(-0.076 - w / 2, y, w, 0.0016, Z + 0.0125), '#8a5230');
  // Pedras da lavra e o cascalho.
  for (const [x, z, s] of [[-0.088, 0.024, 1], [-0.066, 0.044, 2], [0.1, 0.028, 5], [-0.012, 0.038, 6]] as const) rock(0.022 - (s % 3) * 0.004, 0.012, 0.017, x, 0, z, tone(STONE, 0.86 + (s % 4) * 0.1), s + 30, s * 1.4);
  // Bateia de madeira e a picareta encostada no pilar.
  add(lathe([[0.006, 0.001], [0.021, 0.008], [0.023, 0.0105], [0.019, 0.0092], [0.006, 0.0045]], 7, 0.034, 0.052), '#6b4429', { soft: 30 });
  add(new THREE.CircleGeometry(0.0065, 8).rotateX(-PI / 2).translate(0.034, 0.0052, 0.052), '#e8bb45', { glow: 0.3 });
  add(P.strut([-0.004, 0.002, 0.026], [-0.002, 0.052, -0.001], 0.0034), '#8a5f3a');
  add(tube([[-0.018, 0.046, 0.0], [-0.002, 0.056, -0.001], [0.015, 0.045, 0.0]], 0.0016, 0.0016, 4), IRON);
  for (const [x, z, h] of [[-0.098, -0.004, 0.032], [-0.058, 0.012, 0.022], [0.106, -0.004, 0.03]] as const) tuft(x, z, h, '#a7a64a');
  void c;
  return done();
};

// ---------------------------------------------------------------- Norte: pedra rúnica

const ruinInverno: Make = (P, c) => {
  const { add, tuft, done } = tools(P);
  const STONE = tone(c.stone, 0.98), SNOW = '#f4f7fb', RED = '#b23b2c';
  const out: [number, number][] = [[-0.048, 0], [0.046, 0], [0.052, 0.05], [0.044, 0.112], [0.026, 0.148], [0.002, 0.163], [-0.024, 0.152], [-0.044, 0.122], [-0.05, 0.07]];
  const lean = (g: THREE.BufferGeometry) => g.rotateZ(0.1).rotateX(-0.06).translate(0.004, 0.002, -0.006);
  const ring = (z: number, k: number): V3[] => out.map(([x, y]) => [x * k, 0.075 + (y - 0.075) * k, z]);
  add(lean(loft([ring(-0.016, 0.88), ring(-0.009, 1), ring(0.009, 1), ring(0.015, 0.95)])), STONE, { grad: [0.78, 1.08, 0, 0.16] });
  // A serpente: fita clara, com o filete pintado de vermelho, que contorna a pedra e se cruza embaixo; a cabeça de perfil.
  const F = 0.0152;
  const path: [number, number][] = [[0.02, 0.05], [-0.004, 0.032], [-0.027, 0.028], [-0.036, 0.048], [-0.035, 0.086], [-0.029, 0.116], [-0.013, 0.136], [0.004, 0.145], [0.021, 0.134], [0.032, 0.108], [0.037, 0.07], [0.033, 0.038], [0.016, 0.022], [-0.006, 0.026], [-0.02, 0.046], [-0.019, 0.07], [-0.006, 0.08]];
  const smooth = (pts: [number, number][], z: number, n: number) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, z)), false, 'centripetal').getPoints(n).map((p) => [p.x, p.y, p.z] as V3);
  const band = smooth(path, F, 18);
  const ribbon = (w: number, z: number, color: Col, extra: number, depth = 0.0018) => add(lean(loft(band.map(([x, y], i) => {
    const a = band[Math.max(0, i - 1)], b = band[Math.min(band.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const h = w * Math.min(1, 0.25 + i / 6), nx = (-dy / l) * h, ny = (dx / l) * h, zz = z + i * extra;
    // Sem relevo (`depth` 0) é só o filete pintado; com ele, a fita ganha o topo e os dois lados.
    return (depth ? [[x + nx, y + ny, zz - depth], [x + nx, y + ny, zz], [x - nx, y - ny, zz], [x - nx, y - ny, zz - depth]] : [[x + nx, y + ny, zz], [x - nx, y - ny, zz]]) as V3[];
  }), [false, false])), color);
  ribbon(0.0064, F + 0.0012, '#e4ddd0', 0.000012);
  ribbon(0.0028, F + 0.0018, RED, 0.000012, 0);
  // Cabeça: focinho em gota, o olho e a crista enrolada.
  const head = (g: THREE.BufferGeometry) => lean(g.rotateZ(0.5).translate(-0.001, 0.084, F + 0.0016));
  add(head(loft([[[-0.009, -0.009, 0], [0.006, -0.006, 0], [0.018, 0.0, 0], [0.006, 0.008, 0], [-0.008, 0.007, 0]].map(([x, y]) => [x, y, -0.001] as V3), [[-0.009, -0.009, 0], [0.006, -0.006, 0], [0.018, 0.0, 0], [0.006, 0.008, 0], [-0.008, 0.007, 0]].map(([x, y]) => [x, y, 0.002] as V3)])), RED);
  add(head(new THREE.CircleGeometry(0.0034, 8).translate(0.001, 0.0008, 0.0024)), '#f1ead8');
  add(head(new THREE.CircleGeometry(0.0014, 6).translate(0.0016, 0.0008, 0.0028)), IRON);
  add(lean(tube(smooth([[-0.008, 0.09], [-0.012, 0.102], [-0.002, 0.11], [0.008, 0.102], [0.002, 0.097]], F + 0.001, 6), 0.0022, 0.001, 3)), '#e4ddd0');
  // Neve no topo da pedra.
  const cap = (pts: [number, number][]) => add(lean(tube(pts.map(([x, y]) => [x, y, -0.001] as V3), 0.0075, 0.0055, 5)), SNOW, { soft: 70 });
  cap([[-0.043, 0.123], [-0.024, 0.154], [0.002, 0.165]]);
  cap([[0.0, 0.165], [0.027, 0.149], [0.042, 0.118]]);
  // Círculo de pedras com neve.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2 + 0.55, r = 0.098 + (i % 3) * 0.005, x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.015 + ((i * 5) % 4) * 0.0022;
    add(P.jitter(P.cyl(s * 0.45, s * 0.95, s * 1.7, 5), s * 0.45, i + 2).scale(1.1, 1, 0.85).rotateY(-a + PI / 2).translate(x, 0, z), tone(c.stone, 0.82 + (i % 4) * 0.08));
    add(P.jitter(P.oct(s * 0.7), s * 0.12, i + 20).scale(1.0, 0.5, 0.95).rotateY(i + 0.4).translate(x, s * 1.72, z), SNOW);
  }
  // Manto de neve ao pé e capim seco.
  for (const [x, z, r] of [[-0.035, -0.012, 0.03], [0.038, 0.008, 0.026]] as const) add(P.jitter(P.cyl(r * 0.4, r, 0.008, 7), r * 0.12, x * 100).translate(x, 0, z), SNOW, { soft: 60 });
  tuft(0.052, 0.038, 0.022, '#a89a66');
  tuft(-0.052, -0.04, 0.024, '#a89a66');
  return done();
};

// ---------------------------------------------------------------- Alpes: torre medieval

const ruinChamonix: Make = (P, c) => {
  const { add, tuft, done } = tools(P);
  const S = (k: number) => tone(['#a8a294', '#bab19d', '#66676a', '#978d7c'][(k * 3) % 4], 1);
  const H = 0.066, T = 0.026, W = H - T;
  let seed = 1;
  /** Um pano da torre: o contorno quebrado, os vãos e as pedras aparelhadas na face de fora; `a` gira em torno do eixo (0 = frente). */
  const side = (a: number, edge: [number, number][], holes: [number, number][][] = [], shade = 0) => {
    const x0 = edge[0][0], x1 = edge[edge.length - 1][0];
    const put = (g: THREE.BufferGeometry) => g.translate(0, 0, H - T / 2).rotateY(a);
    add(put(plate([[x0, 0.006], ...edge, [x1, 0.006]], T, holes)), tone('#87847b', 1 + shade), { grad: [0.82, 1.08, 0, 0.18] });
    const topAt = (x: number) => { for (let i = 1; i < edge.length; i++) if (x <= edge[i][0]) { const [p, q] = [edge[i - 1], edge[i]]; return p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0] || 1); } return 0; };
    for (let j = 0, y = 0.012; y < 0.17; j++, y += 0.0165) for (let x = x0 + 0.013 + (j % 2) * 0.012; x < x1 - 0.01; x += 0.027) {
      const k = seed++;
      if (y + 0.014 > Math.min(topAt(x - 0.01), topAt(x + 0.01)) || holes.some((h) => x > h[0][0] - 0.014 && x < h[1][0] + 0.014 && y > h[0][1] - 0.014 && y < h[2][1] + 0.012)) continue;
      // Pedra de face: quadrilátero torto, plano.
      const w = 0.011 + (k % 3) * 0.001, d = (n: number) => (((k * n) % 5) - 2) * 0.0012, z = T / 2 + 0.0008;
      const q: V3[] = [[x - w + d(3), y + d(7), z], [x + w + d(11), y + d(2), z], [x + w + d(13), y + 0.013 + d(9), z], [x - w + d(17), y + 0.013 + d(4), z]];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([q[0], q[1], q[2], q[0], q[2], q[3]].flat()), 3));
      add(put(g), S(k));
    }
    // Pedras soltas coroando o alto quebrado.
    if (a <= 0) for (let i = 1; i < edge.length - 1; i += 3) add(put(P.jitter(P.box(0.018, 0.009, T), 0.004, seed++).translate(edge[i][0], edge[i][1] - 0.004, 0)), S(i));
  };
  // Frente: porta em arco. Esquerda: seteira. O canto de trás-esquerda é o que ficou alto.
  // (contorno do vão da porta)
  const door: [number, number][] = [[-0.014, 0.006], [0.022, 0.006], [0.022, 0.052], [0.016, 0.063], [0.004, 0.067], [-0.008, 0.063], [-0.014, 0.052]];
  side(0, [[-H, 0.112], [-0.042, 0.106], [-0.038, 0.092], [-0.02, 0.096], [-0.012, 0.082], [0.026, 0.08], [0.032, 0.056], [0.046, 0.052], [0.05, 0.034], [H, 0.032]], [door]);
  side(-PI / 2, [[-W, 0.184], [-0.02, 0.188], [-0.016, 0.16], [0.002, 0.162], [0.008, 0.13], [0.024, 0.126], [0.028, 0.11], [W, 0.112]], [[[-0.01, 0.058], [0.002, 0.058], [0.002, 0.102], [-0.01, 0.102]]], 0.04);
  side(PI, [[-H, 0.036], [-0.022, 0.04], [-0.014, 0.066], [0.006, 0.072], [0.012, 0.11], [0.026, 0.116], [0.032, 0.152], [0.046, 0.15], [0.05, 0.186], [H, 0.188]], [[[0.008, 0.052], [0.018, 0.052], [0.018, 0.09], [0.008, 0.09]]], -0.06);
  side(PI / 2, [[-W, 0.03], [-0.014, 0.032], [-0.008, 0.046], [0.014, 0.044], [0.02, 0.032], [W, 0.034]]);
  // Escuro atrás da seteira e verga e ombreiras da porta.
  add(P.box(0.002, 0.048, 0.014, -H + 0.016, 0.056, -0.004), '#2a2a2c');
  for (const s of [-1, 1]) add(P.box(0.009, 0.05, T + 0.005, 0.004 + s * 0.022, 0.004, H - T / 2), '#a8a294');
  for (let i = 0; i < 5; i++) { const a = PI - ((i + 0.5) / 5) * PI; add(P.box(0.016, 0.01, T + 0.005, 0, -0.005, 0).rotateZ(a - PI / 2).translate(0.004 + Math.cos(a) * 0.022, 0.054 + Math.sin(a) * 0.018, H - T / 2), tone('#a8a294', 0.93 + (i % 2) * 0.1)); }
  // Moldura da seteira.
  for (const s of [-1, 1]) add(P.box(0.004, 0.048, 0.0045, -H - 0.001, 0.056, 0.004 + s * 0.0085), '#aaa496');
  add(P.box(0.005, 0.006, 0.023, -H - 0.001, 0.104, 0.004), '#aaa496');
  // Cunhais aparelhados no canto alto e embasamento.
  for (let i = 0; i < 6; i++) add(P.box(i % 2 ? 0.036 : 0.026, 0.027, i % 2 ? 0.026 : 0.036, -H + (i % 2 ? 0.0165 : 0.0115), 0.006 + i * 0.03, -H + (i % 2 ? 0.0115 : 0.0165)), tone('#a39e90', 0.93 + (i % 3) * 0.06));
  for (const s of [-1, 1]) { add(P.box(0.05, 0.009, 0.032, s * 0.045, 0, H - 0.012), '#6f726f'); add(P.box(0.032, 0.009, 0.108, s * 0.057, 0, 0), '#6f726f'); }
  // Sombra do interior atrás do vão da porta.
  add(patch(0.004, 0.004, 0.044, 0.066, H - T - 0.001), '#2f2b28');
  // Chão de terra dentro e um barrote queimado atravessado.
  add(P.box(0.082, 0.004, 0.082, 0, 0, 0), '#6b5c48');
  add(P.strut([-0.04, 0.07, -0.002], [0.036, 0.008, 0.012], 0.007), '#4a3524');
  // Pedras caídas.
  for (const [x, z, r, s] of [[0.084, 0.05, 0.016, 1], [0.062, 0.088, 0.012, 3], [-0.038, 0.09, 0.01, 5], [0.02, 0.012, 0.013, 6]] as const) add(P.jitter(P.box(r * 1.9, r, r * 1.5), r * 0.6, s + 40).rotateY(s).translate(x, 0, z), S(s));
  for (const [x, z] of [[-0.084, 0.05]] as const) tuft(x, z, 0.022, '#738c48');
  void c;
  return done().scale(0.95, 0.9, 0.95);
};

// ---------------------------------------------------------------- Nova Inglaterra: porão abandonado

const ruinNovaInglaterra: Make = (P, c) => {
  const { add, rock, tuft, done } = tools(P);
  const G = ['#9a968c', '#86837c', '#aba598', '#77766f'], BRICK = ['#9c4a36', '#ac5a42', '#88402f'];
  // Fundo do porão: terra escura com folhas secas.
  add(P.box(0.186, 0.003, 0.136), '#4c3d2e');
  // Muro de pedra solta: pedras compridas em fiada, com algumas no coroamento; falha na frente (a escada do porão).
  let s = 1;
  const run = (ax: number, az: number, bx: number, bz: number, n: number, gap: number[] = []) => {
    const ry = -Math.atan2(bz - az, bx - ax), len = Math.hypot(bx - ax, bz - az) / n;
    for (let j = 0; j < 2; j++) for (let i = 0; i < n - j; i++) {
      s++;
      if (gap.includes(i) || (j && (s % 2 === 0 || s % 7 === 0))) continue;
      const t = (i + 0.5 + j * 0.5) / n;
      rock(len * (j ? 0.9 : 1.04), 0.016 - (s % 3) * 0.0012, 0.019 - j * 0.003, ax + (bx - ax) * t, j * 0.0146, az + (bz - az) * t, G[(s * 3) % 4], s, ry + ((s % 5) - 2) * 0.03);
    }
  };
  run(-0.1, -0.072, 0.1, -0.072, 5);
  run(-0.1, -0.058, -0.1, 0.072, 3);
  run(0.1, 0.072, 0.1, -0.058, 3);
  run(-0.088, 0.074, 0.088, 0.074, 5, [2]);
  // Degraus de granito na falha e a soleira.
  for (let i = 0; i < 2; i++) add(P.box(0.032, 0.007, 0.014, 0.012, i * 0.006, 0.066 - i * 0.015 + 0.01), tone('#bcb6aa', 1 - i * 0.08));
  // Chaminé central de tijolo: a lareira com a boca, a verga de pedra, o cano que afina e quebra em degraus.
  const Z = -0.014, X = -0.008;
  // Cada corpo é um bloco só, com as juntas claras riscadas por fora.
  const body = (w: number, h: number, d: number, x: number, y: number) => {
    add(P.box(w, h, d, x, y, Z), BRICK[0], { grad: [0.86, 1.1, y, y + h] });
    for (let j = 0, yy = y; yy < y + h - 0.006; j++, yy += 0.0115) {
      if (j) add(patch(x, yy - 0.0006, w, 0.0013, Z + d / 2 + 0.0004), '#c9bda8');
      // Juntas em pé, desencontradas: é o que faz ler tijolo.
      for (let u = -w / 2 + (j % 2 ? 0.006 : 0.012); u < w / 2 - 0.003; u += 0.013) add(patch(x + u, yy, 0.0014, 0.011, Z + d / 2 + 0.0004), '#c9bda8');
    }
  };
  for (const sd of [-1, 1]) body(0.019, 0.042, 0.044, X + sd * 0.022, 0);
  add(P.box(0.026, 0.042, 0.004, X, 0, Z - 0.006), '#2b211d');
  add(P.box(0.07, 0.01, 0.05, X, 0.042, Z), '#b4aea2');
  body(0.052, 0.032, 0.037, X - 0.001, 0.052);
  body(0.036, 0.046, 0.03, X, 0.084);
  body(0.025, 0.014, 0.03, X - 0.0055, 0.13);
  body(0.012, 0.011, 0.03, X - 0.012, 0.144);
  add(P.box(0.06, 0.006, 0.02, X, 0, Z + 0.03), '#8f8a80');
  // Dois tijolos soltos tortos no alto quebrado.
  add(P.box(0.017, 0.008, 0.012).rotateZ(0.35).translate(X + 0.012, 0.132, Z), BRICK[1]);
  add(P.box(0.014, 0.008, 0.012).rotateZ(-0.4).translate(X - 0.008, 0.155, Z), BRICK[2]);
  // Panela de ferro na lareira.
  add(lathe([[0.003, 0.002], [0.0065, 0.008], [0.005, 0.013]], 6, X, Z + 0.006), IRON, { soft: 40 });
  // Tijolos caídos.
  for (let i = 0; i < 3; i++) add(P.box(0.017, 0.008, 0.009).rotateZ((i % 3 - 1) * 0.2).rotateY(i * 1.7).translate([0.038, 0.052, 0.03, 0.062, -0.052, 0.046, 0.07, -0.04][i], 0.007, [-0.004, 0.018, 0.03, -0.022, 0.026, -0.038, 0.036, -0.036][i]), BRICK[i % 3]);
  // Muda de bétula: tronco branco com os talhos escuros e a copa rala.
  const bx = 0.062, bz = 0.014;
  add(tube([[bx, 0, bz], [bx + 0.006, 0.06, bz - 0.002], [bx + 0.002, 0.135, bz + 0.002]], 0.0052, 0.0022, 5), '#efeae0', { soft: 60 });
  for (const [y, dx] of [[0.022, 0.0025], [0.046, 0.0048], [0.072, 0.0055], [0.096, 0.0042]] as const) add(patch(bx + dx, y, 0.0065, 0.0024, bz + 0.0052), IRON);
  for (const [dx, y, dz, r] of [[-0.018, 0.108, 0.004, 0.015], [0.022, 0.116, -0.006, 0.017], [0.003, 0.14, 0.003, 0.02], [-0.008, 0.124, -0.012, 0.014], [0.014, 0.096, 0.012, 0.012]] as const) {
    add(P.jitter(P.ico(r, 0), r * 0.35, y * 900).scale(1, 0.75, 1).translate(bx + dx, y, bz + dz), tone('#d8b23c', 0.92 + r * 6));
  }
  // Samambaias: frondes arqueadas, de duas faces.
  for (const [x, z, k] of [[-0.06, 0.024, 1], [0.112, 0.058, 0.85]] as const) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2 + k * 5, L = 0.032 * k;
      const o: V3 = [0, 0, 0], l: V3 = [L * 0.6, 0.019 * k, -0.0065 * k], r: V3 = [L * 0.6, 0.019 * k, 0.0065 * k], e: V3 = [L * 1.15, 0.009 * k, 0];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([o, r, l, l, r, e, o, l, r, l, e, r].flat()), 3));
      add(g.rotateY(a).translate(x, 0.002, z), tone('#6e8c3e', 0.9 + (i % 3) * 0.12));
    }
  }
  tuft(-0.105, -0.042, 0.022, '#9a9a4c');
  void c;
  return done().scale(0.92, 0.92, 0.92);
};

// ---------------------------------------------------------------- faróis

type Add = (geo: THREE.BufferGeometry, color: Col, extra?: Partial<SPart>) => void;

/** A ilhota do farol de hoje, com o soco de pedra no alto (topo em y = 0,092). */
function islet(P: Prims, add: Add, rockCol: Col, snow = false) {
  add(P.jitter(P.cyl(0.092, 0.122, 0.076, 11), 0.012, 11), rockCol, { grad: [0.66, 1.02, 0, 0.078] });
  for (let i = 0; i < 9; i++) {
    const a = i * 0.72 + 0.2, r = 0.106 + ((i * 7) % 4) * 0.007, s = 0.024 + ((i * 5) % 4) * 0.005, y = 0.022 + ((i * 3) % 3) * 0.009;
    add(P.jitter(P.ico(s, 0), s * 0.3, 60 + i).scale(1.15, 0.8, 1).rotateY(a * 2).translate(Math.cos(a) * r, y, Math.sin(a) * r), tone(rockCol, 0.88 + (i % 4) * 0.07), { grad: [0.62, 1.06, 0, 0.05] });
    if (snow) add(P.jitter(P.oct(s * 0.95), s * 0.14, 80 + i).scale(1.1, 0.36, 0.95).rotateY(a).translate(Math.cos(a) * r * 0.99, y + s * 0.66, Math.sin(a) * r * 0.99), '#f4f7fb');
  }
}

/** Labareda: línguas torcidas, de fora (laranja) para dentro (amarelo claro), todas acesas. */
function flames(add: Add, y: number, r: number, h: number) {
  const tongue = (x: number, z: number, br: number, th: number, bend: number, turn: number, color: Col) => {
    const ring = (k: number, rr: number): V3[] => [0, 1, 2, 3].map((i) => { const a = -(i / 4) * PI * 2 - turn; return [x + Math.cos(turn) * bend * Math.sin(k * PI * 1.4) + Math.cos(a) * rr, y + th * k, z + Math.sin(turn) * bend * Math.sin(k * PI * 1.4) + Math.sin(a) * rr] as V3; });
    add(loft([ring(0, br * 0.7), ring(0.28, br * 1.08), ring(0.66, br * 0.48), ring(1, 0.0002)]), color, { glow: 1 });
  };
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; tongue(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.42, h * (0.52 + (i % 3) * 0.13), r * 0.3, a, i % 2 ? '#ff6a1e' : '#f2501a'); }
  tongue(0, 0, r * 0.66, h, r * 0.3, 1, '#ff9a24');
  tongue(r * 0.28, r * 0.42, r * 0.34, h * 0.66, r * 0.2, 4, '#ffd23c');
  tongue(-r * 0.36, r * 0.3, r * 0.3, h * 0.5, r * 0.2, 2, '#ffe25a');
}

const sq = (y: number, h: number): V3[] => [[h, y, -h], [h, y, h], [-h, y, h], [-h, y, -h]];

const faroEgito: Make = (P) => {
  const { add, done } = tools(P);
  const STONE = '#d6ad72', LIGHT = '#e6c48c', BLUE = '#2f5f96', RED = '#b8482f', GOLD = '#e2b445';
  islet(P, add, '#b39a74');
  add(block(0.15, 0.02, 0.15, 0.003, 0, 0.07, 0), tone(STONE, 0.86));
  const y0 = 0.09, y1 = 0.34, h0 = 0.058, h1 = 0.041, hw = (y: number) => h0 + ((h1 - h0) * (y - y0)) / (y1 - y0);
  // Corpo em talude, com as juntas das fiadas de arenito.
  add(loft([sq(y0, h0), sq(y1, h1)]), STONE, { grad: [0.86, 1.08, y0, y1] });
  for (let y = 0.116; y < 0.33; y += 0.027) add(loft([sq(y, hw(y) + 0.0006), sq(y + 0.0016, hw(y + 0.0016) + 0.0006)], [false, false]), tone(STONE, 0.74));
  // Blocos de tom diferente nas quatro faces.
  for (let i = 0; i < 12; i++) {
    const y = 0.1178 + ((i * 3) % 8) * 0.027, u = (((i * 7) % 5) - 2) * 0.012;
    add(onFace(P.box(0.022, 0.0246, 0.0016), (i % 4) * PI / 2, hw(y + 0.024) - 0.0002, y).translate(i % 2 ? 0 : u, 0, i % 2 ? u : 0), tone(STONE, i % 3 ? 1.07 : 0.92));
  }
  // Toros (cordões roliços) nas quatro quinas, como nos pilones.
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) add(tube([[x * h0, y0, z * h0], [x * h1, y1, z * h1]], 0.0052, 0.0046, 6), tone(LIGHT, 1.02), { soft: 70 });
  // Faixa pintada: azul, ouro e vermelho desbotados.
  for (const [y, h, col] of [[0.296, 0.008, BLUE], [0.304, 0.004, GOLD], [0.308, 0.008, RED], [0.316, 0.003, GOLD]] as const) add(loft([sq(y, hw(y) + 0.0022), sq(y + h, hw(y + h) + 0.0022)]), col);
  // Cornija em gola: o cordão, a garganta curva que abre e o filete do topo, com as palmas pintadas.
  add(loft([sq(y1 - 0.004, h1 + 0.006), sq(y1 + 0.004, h1 + 0.006)]), LIGHT);
  add(loft([sq(y1 + 0.004, h1), sq(y1 + 0.016, h1 + 0.004), sq(y1 + 0.027, h1 + 0.013), sq(y1 + 0.032, h1 + 0.021)]), LIGHT, { grad: [0.94, 1.1, y1, y1 + 0.032] });
  for (let f = 0; f < 4; f++) for (let i = -2; i <= 2; i++) add(P.box(0.006, 0.026, 0.0015).rotateX(0.34).translate(i * 0.0165, y1 + 0.005, h1 + 0.0058).rotateY(f * PI / 2), i % 2 ? RED : BLUE);
  add(loft([sq(y1 + 0.032, h1 + 0.022), sq(y1 + 0.042, h1 + 0.022)]), tone(STONE, 1.05));
  // Porta em talude, a moldura com a sua golinha e o disco alado.
  add(onFace(P.box(0.036, 0.052, 0.012), 0, hw(0.115) - 0.005, y0), LIGHT);
  add(onFace(P.box(0.044, 0.007, 0.017), 0, hw(0.145) - 0.006, y0 + 0.052), tone(LIGHT, 1.05));
  add(onFace(P.box(0.019, 0.04, 0.002), 0, hw(0.115) + 0.0065, y0), '#4a2e20');
  add(new THREE.CircleGeometry(0.008, 10).translate(0, 0.172, hw(0.172) + 0.003), GOLD, { glow: 0.3 });
  for (const s of [-1, 1]) add(loft([[[s * 0.008, 0.168, hw(0.17) + 0.001], [s * 0.008, 0.176, hw(0.17) + 0.001], [s * 0.008, 0.172, hw(0.17) + 0.003]], [[s * 0.033, 0.175, hw(0.175) + 0.001], [s * 0.033, 0.179, hw(0.175) + 0.001], [s * 0.033, 0.177, hw(0.175) + 0.002]]]), BLUE);
  // Janelinhas altas.
  for (let f = 0; f < 4; f++) add(onFace(P.box(0.009, 0.018, 0.002), f * PI / 2, hw(0.25) - 0.0004, 0.247), '#4a2e20');
  // Degraus na frente, com as muretas.
  for (let i = 0; i < 5; i++) add(P.box(0.044, 0.008, 0.012, 0, 0.082 - i * 0.012, 0.08 + i * 0.0105), tone(LIGHT, 0.95 + (i % 2) * 0.08));
  for (const s of [-1, 1]) add(loft([[[s * 0.022, 0.07, 0.072], [s * 0.031, 0.07, 0.072], [s * 0.031, 0.102, 0.072], [s * 0.022, 0.102, 0.072]], [[s * 0.022, 0.026, 0.128], [s * 0.031, 0.026, 0.128], [s * 0.031, 0.05, 0.128], [s * 0.022, 0.05, 0.128]]]), tone(STONE, 0.9));
  // Braseiro grande: pé de pedra, a bacia de bronze, as brasas e as labaredas.
  const T = y1 + 0.042;
  add(lathe([[0.022, T], [0.012, T + 0.008], [0.013, T + 0.013]], 10), tone(STONE, 0.8), { soft: 50 });
  add(lathe([[0.012, T + 0.012], [0.034, T + 0.024], [0.04, T + 0.034], [0.036, T + 0.034], [0.03, T + 0.028]], 14), '#8a5a2e', { soft: 40 });
  add(lathe([[0.033, T + 0.028], [0.02, T + 0.036], [0.001, T + 0.038]], 10), '#ff7a1e', { glow: 1 });
  flames(add, T + 0.031, 0.031, 0.082);
  return done();
};

/** Telhado de quatro águas com os cantos erguidos: anel de oito pontos (cantos e meios). */
const eave = (y: number, h: number, lift: number): V3[] => [[h, y + lift, -h], [h * 0.9, y, 0], [h, y + lift, h], [0, y, h * 0.9], [-h, y + lift, h], [-h * 0.9, y, 0], [-h, y + lift, -h], [0, y, -h * 0.9]];

const faroOriente: Make = (P, c) => {
  const { add, done } = tools(P);
  const S = tone(c.stone, 1.02), WOOD = '#6a4430', TILE = '#596170';
  islet(P, add, c.stone);
  // Base alta em talude côncavo (o ishigaki), com as pedras encaixadas nas faces e os cantos aparelhados.
  const Y0 = 0.072, Y1 = 0.296, prof: [number, number][] = [[Y0, 0.082], [0.12, 0.069], [0.19, 0.058], [Y1, 0.05]];
  const hw = (y: number) => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) { const [a, p] = prof[i - 1], [b, q] = prof[i]; return p + ((q - p) * (y - a)) / (b - a); } return prof[3][1]; };
  add(loft(prof.map(([y, h]) => sq(y, h))), tone(S, 0.68));
  for (let f = 0; f < 4; f++) for (let j = 0; j < 6; j++) {
    const y = Y0 + 0.004 + j * 0.037, h = 0.034, a = hw(y), b = hw(y + h), n = j % 2 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const u0 = -1 + (2 * i) / n + (i ? ((i * 7 + j + f) % 3 - 1) * 0.08 : 0.0), u1 = -1 + (2 * (i + 1)) / n + (i < n - 1 ? (((i + 1) * 7 + j + f) % 3 - 1) * 0.08 : 0);
      const g = 0.0016, q = (u: number, yy: number, hh: number, out: number): V3 => [u * hh, yy, hh + out];
      add(loft([[q(u0, y, a, -0.002), q(u1, y, a, -0.002), q(u1, y + h, b, -0.002), q(u0, y + h, b, -0.002)].map(([x, yy, z]) => [x, yy, z] as V3), [[u0 * a + g * 1.5, y + g, a + 0.0028], [u1 * a - g * 1.5, y + g, a + 0.0028], [u1 * b - g * 1.5, y + h - g, b + 0.0028], [u0 * b + g * 1.5, y + h - g, b + 0.0028]]], [false, true]).rotateY(f * PI / 2), tone(S, 0.9 + ((i * 3 + j * 5 + f) % 5) * 0.07));
    }
  }
  add(block(0.122, 0.01, 0.122, 0.002, 0, Y1, 0), tone(S, 1.12));
  // Varanda de madeira com o guarda-corpo.
  add(P.box(0.116, 0.007, 0.116, 0, Y1 + 0.01, 0), tone(WOOD, 0.85));
  const BY = Y1 + 0.017;
  for (let f = 0; f < 4; f++) {
    for (const u of [-0.054, -0.024]) add(P.box(0.0034, 0.018, 0.0034, u, BY, 0.054).rotateY(f * PI / 2), WOOD);
    for (const s of f === 2 ? [0] : [-1, 1]) add(P.box(f === 0 ? 0.032 : f === 2 ? 0.112 : 0.056, 0.003, 0.004, s * (f === 0 ? 0.041 : 0.028), BY + 0.016, 0.054).rotateY(f * PI / 2), '#a8482f');
  }
  // Câmara da luz: os painéis acesos, a treliça e os esteios.
  const CY = BY, CH = 0.072, w = 0.038;
  add(P.box(w * 2 - 0.004, CH, w * 2 - 0.004, 0, CY, 0), '#ffeeb4', { glow: 1 });
  for (let f = 0; f < 4; f++) {
    for (const u of [-0.019, 0, 0.019]) add(P.box(u ? 0.0026 : 0.0036, CH, 0.002, u, CY, w - 0.001).rotateY(f * PI / 2), WOOD);
    for (const y of [0.026, 0.047]) add(P.box(w * 2 - 0.006, 0.0022, 0.0022, 0, CY + y, w - 0.0008).rotateY(f * PI / 2), WOOD);
    add(P.box(w * 2, 0.012, 0.004, 0, CY, w - 0.001).rotateY(f * PI / 2), tone(WOOD, 0.8));
    add(P.box(w * 2 + 0.008, 0.008, 0.006, 0, CY + CH - 0.006, w - 0.001).rotateY(f * PI / 2), WOOD);
  }
  for (const x of [-w, w]) for (const z of [-w, w]) add(P.box(0.008, CH + 0.004, 0.008, x, CY, z), tone(WOOD, 0.75));
  // Telhado de telha cinza: beiral com os cantos arrebitados, barriga côncava, espigões claros e o remate.
  const R = CY + CH;
  add(loft([eave(R, 0.07, 0.014), eave(R + 0.008, 0.072, 0.016)], [true, false]), tone(TILE, 0.72));
  add(loft([eave(R + 0.008, 0.072, 0.016), eave(R + 0.024, 0.045, 0.004), eave(R + 0.044, 0.024, 0), eave(R + 0.062, 0.009, 0)], [false, true]), TILE, { grad: [0.86, 1.18, R, R + 0.062] });
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) add(tube([[x * 0.074, R + 0.027, z * 0.074], [x * 0.058, R + 0.02, z * 0.058], [x * 0.045, R + 0.0295, z * 0.045], [x * 0.024, R + 0.0455, z * 0.024], [x * 0.008, R + 0.063, z * 0.008]], 0.0034, 0.0042, 4), tone(TILE, 1.45), { soft: 60 });
  // Fiadas de telha nas quatro águas.
  for (let f = 0; f < 4; f++) for (const u of [-0.45, 0.45]) add(tube([[u * 0.068, R + 0.019, 0.067], [u * 0.044, R + 0.027, 0.043], [u * 0.008, R + 0.063, 0.009]], 0.002, 0.0016, 3, [false, false]).rotateY(f * PI / 2), tone(TILE, 1.14));
  add(P.box(0.022, 0.008, 0.022, 0, R + 0.06, 0), tone(TILE, 0.8));
  add(lathe([[0.007, R + 0.068], [0.0125, R + 0.078], [0.0085, R + 0.088], [0.002, R + 0.094], [0, R + 0.102]], 8), tone(S, 1.2), { soft: 50 });
  // Escada de pedra na frente, até a varanda, entre duas vigas de pedra.
  const n = 10, za = 0.13, zb = 0.058, ya = 0.052, yb = BY - 0.008;
  for (let i = 0; i < n; i++) { const t = i / (n - 1); add(P.box(0.042, (yb - ya) / n + 0.002, 0.01, 0, ya + (yb - ya) * t - 0.004, za + (zb - za) * t), tone(S, i % 2 ? 1.2 : 1.06)); }
  for (const s of [-1, 1]) add(tube([[s * 0.026, ya, za + 0.004], [s * 0.026, yb + 0.004, zb]], 0.0048, 0.0048, 4), tone(S, 0.9));
  return done();
};

const faroNorte: Make = (P, c) => {
  const { add, done } = tools(P);
  const SNOW = '#f4f7fb', S = tone(c.stone, 1.02);
  islet(P, add, tone(c.stone, 0.92), true);
  // Torre cônica de pedra seca: miolo escuro nas juntas e as fiadas de pedras soltas.
  const Y0 = 0.074, CH = 0.0327, N = 8, rad = (y: number) => 0.084 - ((y - Y0) / (N * CH)) * 0.04;
  add(lathe([[rad(Y0) - 0.008, Y0], [rad(Y0 + N * CH) - 0.008, Y0 + N * CH]], 14), tone(S, 0.48));
  for (let j = 0; j < N; j++) {
    const y = Y0 + j * CH, n = 10 - Math.floor(j / 2), r = rad(y + CH / 2);
    for (let i = 0; i < n; i++) {
      // Postigo da porta na frente, nas três fiadas de baixo.
      const a = ((i + (j % 2) * 0.5) / n) * PI * 2, k = i * 7 + j * 3;
      if (j < 2 && Math.cos(a) > 0.91) continue;
      add(P.jitter(P.box((2 * PI * r) / n - 0.002, CH - 0.0025, 0.018), 0.005, k + 1).translate(0, y, r - 0.007).rotateY(a), tone(S, 0.82 + (k % 5) * 0.09));
    }
  }
  // Vão da porta com a verga.
  add(P.box(0.026, 0.07, 0.008, 0, Y0 + 0.004, rad(0.11) - 0.012), '#241c18');
  add(P.box(0.02, 0.06, 0.004, -0.001, Y0 + 0.008, rad(0.11) - 0.007), c.door);
  add(block(0.042, 0.012, 0.02, 0.002, 0, Y0 + 0.075, rad(0.155) - 0.008), tone(S, 1.2));
  const T = Y0 + N * CH;
  // Laje do alto e a neve na beirada.
  add(lathe([[0.042, T - 0.002], [0.056, T + 0.002], [0.056, T + 0.01], [0.04, T + 0.012]], 14), tone(S, 1.1));
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.1; add(P.jitter(P.oct(0.016), 0.004, i + 5).scale(1.2, 0.45, 0.85).rotateY(-a + PI / 2).translate(Math.cos(a) * 0.048, T + 0.012, Math.sin(a) * 0.048), SNOW); }
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.4, j = 2 + ((i * 3) % 5), y = Y0 + j * CH; add(P.oct(0.012).scale(1.3, 0.3, 0.7).rotateY(-a + PI / 2).translate(Math.cos(a) * rad(y), y + 0.001, Math.sin(a) * rad(y)), SNOW); }
  // Pira: toras cruzadas em gaiola e as achas em pé.
  const log = (a: V3, b: V3, col: Col) => add(tube([a, b], 0.0055, 0.005, 5), col);
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
    const y = T + 0.016 + k * 0.0098, d = s * (0.024 - k * 0.002), col = tone('#6e4a30', 0.85 + ((k + s + 2) % 3) * 0.14);
    if (k % 2) log([-0.04, y, d], [0.04, y, d], col); else log([d, y, -0.04], [d, y, 0.04], col);
  }
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.5; log([Math.cos(a) * 0.032, T + 0.012, Math.sin(a) * 0.032], [Math.cos(a) * 0.004, T + 0.08, Math.sin(a) * 0.004], '#57392a'); }
  flames(add, T + 0.046, 0.034, 0.1);
  // Escada de madeira encostada.
  const foot = 0.13, head = 0.056, a = -1.05;
  const lad = (g: THREE.BufferGeometry) => g.rotateY(a);
  for (const s of [-1, 1]) add(lad(P.strut([s * 0.014, 0.05, foot], [s * 0.012, T + 0.032, head], 0.0048)), '#9a7048');
  for (let i = 1; i < 10; i++) { const t = i / 10; add(lad(P.box(0.028, 0.0032, 0.0036, 0, 0.05 + (T - 0.018) * t, foot + (head - foot) * t)), '#b88a5a'); }
  // Lenha de reserva ao pé, coberta de neve.
  for (const [x, y] of [[0, 0], [0.011, 0], [0.0055, 0.0095]] as const) add(P.strut([-0.09 + x, 0.082 + y, 0.012], [-0.084 + x, 0.082 + y, 0.052], 0.009), '#7a5436');
  add(P.box(0.016, 0.003, 0.03, -0.083, 0.097, 0.033), SNOW);
  return done();
};

/** Provença: dois arcos de um aqueduto romano, o terceiro pilar quebrado e as aduelas caídas entre a lavanda. */
const aqueduto: Make = (P) => {
  const { add, rock, boulder, tuft, done } = tools(P);
  const STONE = '#dcc79c', D = 0.032, HW = 0.0125, R = 0.0205, SP = 0.078, TOP = 0.122, X = [-0.079, -0.013, 0.053];
  // Pilares em fiadas de blocos: cada uma um pouco mais larga ou recuada, com o soco e a imposta salientes.
  X.forEach((x, i) => {
    const rows = i === 2 ? 4 : 5, h = (SP - 0.012) / 5;
    add(P.box(HW * 2 + 0.01, 0.012, D + 0.01, x, 0, 0), tone(STONE, 0.82));
    for (let j = 0; j < rows; j++) {
      const w = HW * 2 - (j % 2 ? 0.0012 : 0), k = 0.9 + ((i * 5 + j * 3) % 4) * 0.06;
      add(P.jitter(P.box(w, h - 0.0008, D - (j % 2 ? 0.0012 : 0), x, 0.012 + j * h, 0), 0.0009, 11 + i * 7 + j), tone(STONE, k), { grad: [0.86, 1.06, 0, SP] });
      add(patch(x + ((j % 2) - 0.5) * 0.009, 0.0125 + j * h, 0.0011, h - 0.0016, D / 2 + 0.0008), tone(STONE, 0.66));
    }
    if (i < 2) add(P.box(HW * 2 + 0.006, 0.0056, D + 0.006, x, SP - 0.0042, 0), tone(STONE, 1.1));
  });
  // O pano por cima dos arcos: inteiro no primeiro vão, gasto em degraus no segundo, que perdeu o fecho.
  const half = (cx: number, from: number, to: number): [number, number][] => Array.from({ length: 7 }, (_, i) => { const a = from + ((to - from) * i) / 6; return [cx + Math.cos(a) * R, SP + Math.sin(a) * R] as [number, number]; });
  const C0 = (X[0] + X[1]) / 2, C1 = (X[1] + X[2]) / 2;
  add(plate([[X[0] - HW, SP], [C0 - R, SP], ...half(C0, PI, 0), [C1 - R, SP], ...half(C1, PI, PI * 0.42), [C1 + 0.0055, 0.104], [C1 - 0.0045, 0.107], [C1 - 0.0065, TOP - 0.006], [C1 - 0.018, TOP - 0.004], [C1 - 0.0195, TOP], [X[0] - HW, TOP]], D - 0.003), tone(STONE, 0.97), { grad: [0.92, 1.06, SP, TOP] });
  // Aduelas salientes nos arcos.
  for (const [cx, n] of [[C0, 9], [C1, 5]] as const) for (let i = 0; i < n; i++) {
    const a0 = PI - (i / 9) * PI, a1 = PI - ((i + 0.93) / 9) * PI, at = (a: number, r: number): [number, number] => [cx + Math.cos(a) * r, SP + Math.sin(a) * r];
    add(plate([at(a0, R - 0.0008), at(a0, R + 0.0098), at(a1, R + 0.0098), at(a1, R - 0.0008)].reverse(), D + 0.001), tone(STONE, i % 2 ? 1.12 : 0.88));
  }
  // A cornija e o canal da água no alto, com os lados quebrados.
  add(P.box(0.112, 0.0052, D + 0.006, -0.0355, TOP, 0), tone(STONE, 1.12));
  for (const s of [-1, 1]) add(P.jitter(P.box(s > 0 ? 0.062 : 0.09, 0.0125, 0.0075, s > 0 ? -0.0605 : -0.0465, TOP + 0.005, s * 0.0118), 0.0011, 40 + s), tone(STONE, 0.95));
  add(P.box(0.09, 0.0012, 0.0165, -0.0465, TOP + 0.005, 0), '#8d8468');
  // O que caiu do lado partido.
  for (const [x, z, s, ry, k] of [[0.021, 0.036, 1, 0.5, 1.05], [0.05, 0.044, 0.85, 1.7, 0.9], [0.087, 0.012, 1.1, 0.2, 1], [0.079, -0.034, 0.8, 2.2, 0.92], [0.024, -0.03, 0.75, 1.1, 1.1]] as const) rock(0.021 * s, 0.0125 * s, 0.017 * s, x, 0.0045 * s, z, tone(STONE, k), Math.round(ry * 10), ry);
  boulder(0.0085, 0.103, 0.003, -0.012, tone(STONE, 0.86), 4);
  // Lavanda e capim seco no pé, e a figueira miúda que nasce na junta.
  for (const [x, z, h] of [[-0.046, 0.034, 0.02], [-0.058, 0.041, 0.017], [0.068, 0.034, 0.02], [-0.098, 0.026, 0.018]] as const) { tuft(x, z, h, '#7f8f5a'); for (let i = 0; i < 4; i++) add(P.cone(0.0021, 0.0085, 4).translate(x + Math.cos(i * 1.7) * 0.0055, h * 0.8, z + Math.sin(i * 1.7) * 0.0055), '#8a6fb8'); }
  tuft(0.037, -0.036, 0.023, '#c2b06a');
  for (let i = 0; i < 4; i++) add(P.oct(0.0072).scale(1.1, 0.8, 0.9).rotateY(i).translate(-0.099 + (i % 2) * 0.008, TOP + 0.013 + i * 0.0028, 0.005 - (i % 3) * 0.006), ['#6f8a48', '#5c7a3c', '#7f9a52'][i % 3]);
  return done().rotateY(-0.3);
};
/** Capadócia: a abside de uma igreja bizantina sem teto, de fiadas de pedra e tijolo, com o azul do afresco ainda na concha. */
const abside: Make = (P, c) => {
  const { add, rock, boulder, tuft, done } = tools(P);
  const TUFO = '#dcbf92', BRICK = '#b7694a', N = 10, R = 0.056, r = 0.044, CZ = -0.022, SPR = 0.088;
  // De -90° a +90° em torno do fundo (-z): o vão da abside olha para +z.
  const ang = (i: number) => PI * (i / N), at = (i: number, rr: number, y: number): V3 => [Math.cos(ang(i)) * rr, y, CZ - Math.sin(ang(i)) * rr];
  const rim = [0.07, 0.086, 0.112, 0.128, 0.139, 0.142, 0.138, 0.131, 0.12, 0.111, 0.102];
  // A concha: acima do nascimento, o raio fecha em abóbada até onde ela partiu.
  const shell = (rr: number, y: number) => (y <= SPR ? rr : rr * Math.sqrt(Math.max(0, 1 - ((y - SPR) / rr) ** 2)));
  const face = (rr: number, y0: (i: number) => number, y1: (i: number) => number, out: boolean) => quads(Array.from({ length: N }, (_, i) => {
    const q: V3[] = [at(i, shell(rr, y0(i)), y0(i)), at(i + 1, shell(rr, y0(i + 1)), y0(i + 1)), at(i + 1, shell(rr, y1(i + 1)), y1(i + 1)), at(i, shell(rr, y1(i)), y1(i))];
    return out ? q : [q[1], q[0], q[3], q[2]];
  }));
  // Por fora, pedra e tijolo em faixas; por dentro, o reboco, a faixa vermelha e o azul da concha.
  const cuts = [0.01, 0.03, 0.037, 0.057, 0.064, 0.084, 0.091, 0.112, 0.128, 0.145], lim = (y: number) => (i: number) => Math.min(rim[i], y);
  for (let j = 0; j + 1 < cuts.length; j++) add(face(R, lim(cuts[j]), lim(cuts[j + 1]), true), j % 2 ? BRICK : tone(TUFO, 0.94 + (j % 4) * 0.03), { soft: 30, grad: [0.84, 1.06, 0.01, 0.13] });
  const inner = (i: number) => Math.min(rim[i], SPR + r * 0.93);
  add(face(r, () => 0.01, (i) => Math.min(rim[i], 0.052), false), '#e5d3ae', { soft: 30 });
  add(face(r, (i) => Math.min(rim[i], 0.052), (i) => Math.min(rim[i], 0.057), false), '#a8442f', { soft: 30 });
  add(face(r, (i) => Math.min(rim[i], 0.057), (i) => Math.min(rim[i], SPR), false), '#cfa75f', { soft: 30 });
  add(face(r, (i) => Math.min(rim[i], SPR), inner, false), '#3f6f9c', { soft: 40 });
  add(quads(Array.from({ length: N }, (_, i) => [at(i, shell(R, rim[i]), rim[i]), at(i + 1, shell(R, rim[i + 1]), rim[i + 1]), at(i + 1, shell(r, inner(i + 1)), inner(i + 1)), at(i, shell(r, inner(i)), inner(i))])), tone(TUFO, 1.12));
  // As figuras do afresco, só o halo dourado e o manto; e as janelas do fundo.
  for (const [a, col] of [[-0.62, '#8f3d32'], [0.62, '#4a6a4a']] as const) {
    const on = (g: THREE.BufferGeometry) => g.translate(0, 0, -(r - 0.0014)).rotateY(a).translate(0, 0, CZ);
    add(on(patch(0, 0.058, 0.0125, 0.018, 0)), col);
    add(on(new THREE.CircleGeometry(0.0058, 9).translate(0, 0.0805, 0.0002)), '#e6bd58', { glow: 0.2 });
    add(on(new THREE.CircleGeometry(0.0031, 7).translate(0, 0.0802, 0.0006)), '#8a6242');
  }
  add(patch(0, 0.026, 0.0125, 0.024, CZ - r + 0.0012), '#59402f');
  add(new THREE.CircleGeometry(0.00625, 8, 0, PI).translate(0, 0.05, CZ - r + 0.0013), '#59402f');
  add(patch(0, 0.026, 0.0125, 0.024, 0).rotateY(PI).translate(0, 0, CZ - R - 0.0008), '#59402f');
  // Pés-direitos do arco, o que resta das paredes da nave e o piso.
  for (const [s, h, z1] of [[-1, 0.074, 0.074], [1, 0.05, 0.046]] as const) {
    add(P.jitter(P.box(0.017, h, 0.016, s * 0.0505, 0.008, CZ + 0.006), 0.0012, 20 + s), tone(TUFO, 1.05), { grad: [0.86, 1.06, 0, h] });
    for (let k = 0; k < 3; k++) { const d = (z1 + 0.008) / 3, hh = [0.034, 0.024, 0.014][k] * (s < 0 ? 1 : 0.8); add(P.jitter(P.box(0.013, hh, d + 0.001, s * 0.0525, 0.006, CZ + 0.014 + d * (k + 0.5)), 0.0014, 30 + k + s), tone(TUFO, 0.9 + (k % 2) * 0.1)); if (hh > 0.02) add(P.box(0.0142, 0.0036, d, s * 0.0525, 0.016, CZ + 0.014 + d * (k + 0.5)), BRICK); }
  }
  add(P.jitter(P.box(0.118, 0.009, 0.112, 0, 0, 0.016), 0.002, 9), tone(c.stone, 0.98));
  for (let i = 0; i < 6; i++) add(P.box(0.0225, 0.0016, 0.0225, -0.026 + (i % 3) * 0.026, 0.0085, 0.012 + Math.floor(i / 3) * 0.026), tone('#cdb48a', 0.86 + ((i * 5) % 4) * 0.08));
  // O altar partido, a pedra com a cruz e o que caiu da concha.
  add(P.box(0.022, 0.0135, 0.012, 0, 0.009, CZ - 0.006), '#efe2c6'); add(P.box(0.027, 0.0035, 0.016, 0, 0.0225, CZ - 0.006), '#f6ecd6');
  const slab = (g: THREE.BufferGeometry) => g.rotateX(-0.42).rotateY(-0.4).translate(0.077, 0.004, 0.052);
  add(slab(P.box(0.024, 0.036, 0.0065)), '#e6d5b3');
  add(slab(P.box(0.0036, 0.023, 0.001, 0, 0.007, 0.0036)), BRICK); add(slab(P.box(0.0135, 0.0036, 0.001, 0, 0.019, 0.0036)), BRICK);
  rock(0.03, 0.013, 0.02, 0.082, 0.004, -0.004, TUFO, 5, 0.7); rock(0.019, 0.01, 0.015, 0.092, 0.003, 0.022, tone(BRICK, 1.05), 2, 1.6); rock(0.016, 0.01, 0.013, -0.014, 0.012, 0.045, tone(TUFO, 0.92), 8, 0.3);
  boulder(0.011, -0.082, 0.004, -0.03, tone(TUFO, 0.86), 3); boulder(0.0085, -0.074, 0.003, 0.074, TUFO, 6);
  tuft(-0.074, 0.012, 0.022, '#a59a55'); tuft(0.064, -0.052, 0.024, '#b3a55e'); tuft(0.026, 0.066, 0.018, '#a59a55');
  return done().rotateY(-0.25);
};

export const RUINAS = {
  'aqueduto': aqueduto,
  'abside': abside,
  'muralha-tijolo': ruinHolanda,
  'obelisco': ruinEgito,
  'torii': ruinOriental,
  'lavra': ruinBrasil,
  'pedra-runica': ruinInverno,
  'torre-medieval': ruinChamonix,
  'porao': ruinNovaInglaterra,
  'torre-arenito': faroEgito,
  'lanterna-edo': faroOriente,
  'pira': faroNorte,
};
