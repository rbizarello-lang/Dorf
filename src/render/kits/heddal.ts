import * as THREE from 'three/webgpu';
import type { Prims } from './inverno';
import { onFace } from './cidade';
import { curve, loft, lathe, sweep, wedge, type SPart, type V3 } from './escultura';

// A maravilha do Inverno Nórdico: a stavkirke de Heddal (Telemark, c. 1250, a maior da Noruega), esculpida. O eixo longo
// corre em x (a fachada oeste, com o portal, fica em -x; a abside, em +x). Nave alta de telhado íngreme, coro e abside em
// degraus, três torres de agulha (nave, coro, abside), a galeria baixa (svalgang) em volta, paredes de pranchas e telhados
// de ripas (spon) em fiadas, cabeças de dragão nas pontas das cumeeiras e cruzes no alto.

type Col = THREE.ColorRepresentation;
type P2 = [number, number];

const DARK = '#1c1511';
const shade = (c: Col, k: number) => new THREE.Color(c).multiplyScalar(k);
/** Folha plana virada para +z, com a base em y = 0: depois `onFace` a encosta numa parede. */
const pane = (w: number, h: number) => new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);

/** Contorno deslocado `d` para fora (mitra nos cantos); `d` negativo encolhe. Serve para qualquer polígono simples. */
function offsetPoly(poly: P2[], d: number): P2[] {
  const n = poly.length;
  let A = 0;
  for (let i = 0; i < n; i++) { const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % n]; A += x0 * z1 - x1 * z0; }
  const s = A > 0 ? 1 : -1;
  const nor = poly.map(([x0, z0], i) => {
    const [x1, z1] = poly[(i + 1) % n], dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1;
    return [(s * dz) / l, (-s * dx) / l] as P2;
  });
  return poly.map(([x, z], i) => {
    const a = nor[(i + n - 1) % n], b = nor[i];
    let mx = a[0] + b[0], mz = a[1] + b[1];
    const ml = Math.hypot(mx, mz) || 1;
    mx /= ml; mz /= ml;
    const k = 1 / Math.max(0.3, mx * b[0] + mz * b[1]);
    return [x + mx * d * k, z + mz * d * k] as P2;
  });
}

/** Faixa que corre em volta do contorno, com a seção `prof` (pares [afastamento, altura]) em cada canto. */
function band(poly: P2[], prof: P2[]): THREE.BufferGeometry {
  const n = poly.length, offs = prof.map(([d]) => offsetPoly(poly, d)), rings: V3[][] = [];
  for (let i = 0; i <= n; i++) rings.push(prof.map(([, y], k) => [offs[k][i % n][0], y, offs[k][i % n][1]] as V3));
  return loft(rings, [false, false]);
}

/** Parede de pranchas verticais: o contorno em zigue-zague de meio centímetro dá uma faceta por prancha e o brilho listrado. */
function plankWall(poly: P2[], y0: number, y1: number, pw = 0.016, zz = 0.0035): THREE.BufferGeometry {
  const n = poly.length;
  let A = 0;
  for (let i = 0; i < n; i++) { const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % n]; A += x0 * z1 - x1 * z0; }
  const s = A > 0 ? 1 : -1, pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % n], dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), m = Math.max(1, Math.round(l / pw));
    for (let k = 0; k < m; k++) {
      const o = k % 2 ? zz : 0;
      pts.push([x0 + (dx * k) / m + ((s * dz) / l) * o, z0 + (dz * k) / m + ((-s * dx) / l) * o]);
    }
  }
  return loft([y0, y1].map((y) => pts.map(([x, z]) => [x, y, z] as V3)), [false, false]);
}

/** Fiadas de ripas entre dois pontos de uma seção (afastamento, altura): cada fiada é uma rampa que termina num degrau de `lip`. */
function stepped(a: P2, b: P2, N: number, lip: number, flip: 1 | -1): P2[] {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = ((-dy / l) * flip), ny = ((dx / l) * flip), out: P2[] = [];
  const S = (t: number): P2 => [a[0] + dx * t, a[1] + dy * t];
  for (let j = 0; j < N; j++) {
    const o = S(j / N);
    out.push([o[0] + nx * lip, o[1] + ny * lip], S((j + 1) / N));
  }
  return out;
}

/** Telhado de duas águas de ripas em fiadas, a cumeeira em x, de `x0` a `x1`. `W` = meia largura no beiral (com o beirado). */
function gableRoof(x0: number, x1: number, yE: number, W: number, yR: number, N: number, lip = 0.0042): THREE.BufferGeometry {
  const L = stepped([-W, yE], [0, yR], N, lip, 1), R = stepped([W, yE], [0, yR], N, lip, -1).reverse().slice(1);
  const prof: P2[] = [...L, ...R, [W, yE - 0.005], [-W, yE - 0.005]];
  return loft([x0, x1].map((x) => prof.map(([z, y]) => [x, y, z] as V3)), [true, true]);
}

/** A empena de pranchas que tampa a ponta do telhado (`x` é a face do telhado, `dir` o lado para onde ela olha). */
function gableBoard(x: number, dir: 1 | -1, yE: number, W: number, yR: number): THREE.BufferGeometry {
  const w = W - 0.012, t = 0.005, top = yR - 0.014;
  const ring = (xx: number): V3[] => [[xx, yE + 0.002, -w], [xx, yE + 0.002, w], [xx, top, 0]];
  return loft([ring(x), ring(x + dir * t)], [true, true]);
}

/** Cruz de ouro no alto de uma agulha. */
function cross(P: Prims, x: number, y: number, s: number): THREE.BufferGeometry[] {
  return [
    P.oct(0.0085 * s).scale(1, 1.1, 1).translate(x, y, 0),
    P.box(0.005 * s, 0.06 * s, 0.005 * s, x, y + 0.005 * s, 0),
    P.box(0.005 * s, 0.005 * s, 0.03 * s, x, y + 0.04 * s, 0),
    P.box(0.005 * s, 0.005 * s, 0.018 * s, x, y + 0.054 * s, 0),
  ];
}

/** Cabeça de dragão de proa de cumeeira: o pescoço sobe em S, a cabeça se inclina para fora, com a mandíbula e a crista enrolada. */
function dragon(add: (g: THREE.BufferGeometry, c: Col, e?: Partial<SPart>) => void, x: number, y: number, dir: 1 | -1, k: number, c: Col) {
  const m = (pts: [number, number][]): V3[] => pts.map(([u, v]) => [x + dir * u * k, y + v * k, 0] as V3);
  const neck = curve(m([[-0.016, -0.008], [0.004, 0], [0.02, 0.012], [0.03, 0.03], [0.031, 0.05], [0.04, 0.064], [0.056, 0.07], [0.074, 0.066]]), 14);
  add(sweep(neck, (t) => (t < 0.72 ? [0.0075 - 0.0035 * t, 0.0075 - 0.0035 * t] : t < 0.88 ? [0.0058 + 0.004 * ((t - 0.72) / 0.16), 0.0058 + 0.0035 * ((t - 0.72) / 0.16)] : [0.0098 - 0.0075 * ((t - 0.88) / 0.12), 0.0093 - 0.0065 * ((t - 0.88) / 0.12)]), 6), c, { soft: 40 });
  const jaw = curve(m([[0.046, 0.06], [0.058, 0.057], [0.068, 0.05], [0.07, 0.046]]), 6);
  add(sweep(jaw, (t) => [0.0045 - 0.003 * t, 0.003 - 0.0015 * t], 5), c, { soft: 40 });
  const crest = curve(m([[0.04, 0.066], [0.031, 0.078], [0.03, 0.092], [0.038, 0.1]]), 7);
  add(sweep(crest, (t) => [0.0034 - 0.002 * t, 0.0034 - 0.002 * t], 5), c, { soft: 40 });
  const ear = curve(m([[0.05, 0.07], [0.052, 0.084], [0.062, 0.09]]), 5);
  add(sweep(ear, (t) => [0.0026 - 0.0016 * t, 0.0026 - 0.0016 * t], 4), c, { soft: 40 });
}

/** Partes da stavkirke de Heddal. `c0` = madeira das paredes, `c1` = telhado de ripas, `c2` = detalhe (ouro, cruz, dragões). */
export function heddalParts(P: Prims, [c0, c1, c2]: [Col, Col, Col], win: Col): SPart[] {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => parts.push({ geo, color, ...extra });
  const gold = shade(c2, 0.92);

  // Medidas: nave (x de -0.245 a 0.08, meia largura 0.165, beiral a 0.2, cumeeira a 0.43), coro (a 0.19, 0.11, 0.16, 0.32) e
  // abside de meio octógono (raio 0.08, beiral a 0.135, ponta a 0.25). A galeria dá a volta com o telhado de uma água a 0.118.
  const NX0 = -0.245, NX1 = 0.08, NW = 0.165, NE = 0.2, NR = 0.43;
  const CX1 = 0.19, CW = 0.11, CE = 0.16, CR = 0.32;
  const AC = 0.185, AR = 0.08, AE = 0.14, AT = 0.25;
  const GY = 0.118;
  const apse: P2[] = [-90, -45, 0, 45, 90].map((a) => [AC + AR * Math.cos((a * Math.PI) / 180), AR * Math.sin((a * Math.PI) / 180)] as P2);
  // O contorno das paredes, de oeste a leste, sem recortes nos degraus (gira no sentido horário visto de cima, como a galeria).
  const outer: P2[] = [[NX0, -NW], [NX1, -NW], [NX1, -CW], [CX1, -CW], [CX1, -AR], [apse[1][0], apse[1][1]], [apse[2][0], 0], [apse[3][0], apse[3][1]], [CX1, AR], [CX1, CW], [NX1, CW], [NX1, NW], [NX0, NW]];

  // Paredes de pranchas: nave, coro e abside, cada uma com o friso mais claro sob o beiral.
  const nave: P2[] = [[NX0, -NW], [NX1, -NW], [NX1, NW], [NX0, NW]];
  const choir: P2[] = [[NX1 - 0.02, -CW], [CX1, -CW], [CX1, CW], [NX1 - 0.02, CW]];
  const apseW: P2[] = [[AC, -AR], ...apse.slice(1, 4), [AC, AR]];
  add(plankWall(nave, 0, NE), c0, { grad: [0.72, 1.08, 0, NE] });
  add(plankWall(choir, 0, CE), c0, { grad: [0.72, 1.08, 0, CE] });
  add(plankWall(apseW, 0, AE), c0, { grad: [0.72, 1.08, 0, AE] });
  add(band(nave, [[0.004, NE - 0.012], [0.009, NE - 0.012], [0.009, NE], [0.004, NE]]), shade(c0, 1.35));
  add(band(choir, [[0.004, CE - 0.01], [0.009, CE - 0.01], [0.009, CE], [0.004, CE]]), shade(c0, 1.35));

  // Galeria baixa (svalgang): soleira, telhado de uma água em fiadas e as colunas da arcada.
  const gProf: P2[] = [...stepped([0.064, 0.082], [-0.012, GY], 4, 0.0038, -1), [-0.012, GY - 0.02], [0.064, 0.078]];
  add(band(outer, gProf), c1, { grad: [0.8, 1.1, 0.078, GY] });
  add(band(outer, [[0.05, 0], [0.059, 0], [0.059, 0.024], [0.05, 0.024]]), shade(c0, 0.9));
  add(band(outer, [[0.048, 0.07], [0.061, 0.07], [0.061, 0.082], [0.048, 0.082]]), shade(c0, 1.1));
  const post = offsetPoly(outer, 0.0545);
  for (let i = 0; i < post.length; i++) {
    const [x0, z0] = post[i], [x1, z1] = post[(i + 1) % post.length], l = Math.hypot(x1 - x0, z1 - z0), m = Math.max(1, Math.round(l / 0.032));
    for (let k = 0; k < m; k++) {
      const x = x0 + ((x1 - x0) * k) / m, z = z0 + ((z1 - z0) * k) / m;
      if (x < NX0 - 0.04 && Math.abs(z) < 0.06) continue;
      add(P.box(0.0075, 0.058, 0.0075, x, 0.024, z), c0, { grad: [0.85, 1.1, 0.02, 0.082] });
    }
  }

  // Telhados em cascata: nave, coro e a abside (meio cone).
  const nW = NW + 0.03, cW = CW + 0.022, nx0 = NX0 - 0.032, nx1 = NX1 + 0.027, cx0 = NX1 - 0.02, cx1 = CX1 + 0.016;
  add(gableRoof(nx0, nx1, NE, nW, NR, 11), c1, { grad: [0.78, 1.14, NE, NR] });
  add(gableRoof(cx0, cx1, CE, cW, CR, 8), c1, { grad: [0.78, 1.14, CE, CR] });
  {
    const R0 = AR + 0.026, N = 6, prof: [number, number][] = [];
    for (let j = 0; j < N; j++) prof.push([R0 * (1 - j / N) + 0.0042, AE + ((AT - AE) * j) / N], [R0 * (1 - (j + 1) / N), AE + ((AT - AE) * (j + 1)) / N]);
    prof.push([0, AE - 0.005], [R0, AE - 0.005]);
    add(wedge(prof, 4, -Math.PI / 2, Math.PI / 2).translate(AC, 0, 0), c1, { grad: [0.78, 1.14, AE, AT] });
  }
  // As empenas de pranchas: oeste da nave (com a janela acesa), leste da nave e do coro, por cima do telhado de baixo.
  add(gableBoard(nx0, -1, NE, nW, NR), c0, { grad: [0.8, 1.1, NE, NR] });
  add(gableBoard(nx1, 1, NE, nW, NR), c0, { grad: [0.8, 1.1, NE, NR] });
  add(gableBoard(cx1, 1, CE, cW, CR), c0, { grad: [0.8, 1.1, CE, CR] });
  add(onFace(pane(0.026, 0.044), -Math.PI / 2, 0, 0.27, nx0 - 0.0058, 0), shade(c2, 0.8));
  add(onFace(pane(0.018, 0.034), -Math.PI / 2, 0, 0.275, nx0 - 0.0066, 0), win, { glow: 1 });
  add(onFace(pane(0.018, 0.03), Math.PI / 2, 0, 0.2, cx1 + 0.0066, 0), win, { glow: 1 });

  // Janelas acesas no alto da nave, acima da galeria.
  for (let i = 0; i < 5; i++) {
    const x = -0.19 + i * 0.062;
    for (const sg of [1, -1]) {
      const a = sg > 0 ? 0 : Math.PI, z = sg * (NW + 0.0045);
      add(onFace(pane(0.02, 0.04), a, 0, 0.138, x, z), shade(c2, 0.8));
      add(onFace(pane(0.014, 0.034), a, 0.0008, 0.141, x, z), win, { glow: 1 });
    }
  }

  // O portal oeste: pórtico de duas águas diante da galeria, com a porta entalhada e emoldurada de ouro.
  {
    const PW = 0.058, py0 = -0.335, py1 = -0.26;
    add(gableRoof(py0, py1, 0.088, PW + 0.014, 0.152, 5, 0.0036), c1, { grad: [0.8, 1.12, 0.088, 0.152] });
    add(gableBoard(py0, -1, 0.088, PW + 0.014, 0.152), c0);
    for (const sg of [1, -1]) {
      add(P.box(0.07, 0.085, 0.006, -0.298, 0, sg * PW), c0, { grad: [0.7, 1.05, 0, 0.085] });
      add(P.box(0.009, 0.088, 0.009, py0 + 0.008, 0, sg * (PW - 0.002)), gold);
    }
    const dx = py0 + 0.011, arch = new THREE.CircleGeometry(0.023, 8, 0, Math.PI).translate(0, 0.056, 0);
    add(onFace(pane(0.056, 0.058), -Math.PI / 2, 0, 0.005, dx, 0), gold);
    add(onFace(arch.clone().scale(1.15, 1, 1), -Math.PI / 2, 0.0002, 0.005, dx, 0), gold);
    add(onFace(pane(0.04, 0.052), -Math.PI / 2, 0.0006, 0.005, dx - 0.0004, 0), DARK);
    add(onFace(arch.clone(), -Math.PI / 2, 0.0006, 0.005, dx - 0.0004, 0), DARK);
    for (const sg of [1, -1]) add(onFace(pane(0.004, 0.058), -Math.PI / 2, 0.001, 0.005, dx - 0.001, sg * 0.0275), gold);
  }

  // Três torres de agulha, de belfrei quadrado, sino, lanterna e agulha de ripas, cada uma com a sua cruz.
  const tower = (cx: number, yR: number, s: number) => {
    const sq = (y: number, hw: number): V3[] => { const c = hw * 0.28; return [[hw, y, -hw + c], [hw, y, hw - c], [hw - c, y, hw], [-hw + c, y, hw], [-hw, y, hw - c], [-hw, y, -hw + c], [-hw + c, y, -hw], [hw - c, y, -hw]].map(([x, yy, z]) => [x + cx, yy, z] as V3); };
    const w0 = 0.058 * s, w1 = 0.05 * s, yb = yR - 0.1 * s, yt = yR + 0.075 * s;
    add(loft([sq(yb, w0), sq(yt, w1)], [false, false]), c0, { grad: [0.8, 1.1, yb, yt] });
    add(loft([sq(yt - 0.006 * s, w1 + 0.002), sq(yt, w1 + 0.01 * s), sq(yt + 0.007 * s, w1 + 0.01 * s)], [false, true]), shade(c0, 1.3));
    for (let k = 0; k < 4; k++) {
      // O belfrei afina para cima: a folha encosta na parede onde ela é mais larga, na base da folha (senão some dentro dela).
      const wy = yt - 0.048 * s, a = (k * Math.PI) / 2, r = w0 + ((w1 - w0) * (wy - 0.004 * s - yb)) / (yt - yb) + 0.001;
      add(onFace(pane(0.026 * s, 0.04 * s), a, r - 0.0003, wy - 0.002 * s, cx, 0), shade(c2, 0.8));
      add(onFace(pane(0.018 * s, 0.032 * s), a, r + 0.0005, wy + 0.001 * s, cx, 0), win, { glow: 1 });
    }
    // Sino (beiral côncavo) e lanterna octogonal com janelas acesas.
    const b0 = yt + 0.007 * s;
    add(lathe([[0.09 * s, b0], [0.094 * s, b0 + 0.005 * s], [0.07 * s, b0 + 0.018 * s], [0.045 * s, b0 + 0.038 * s], [0.03 * s, b0 + 0.06 * s], [0.026 * s, b0 + 0.068 * s]], 8, cx, 0), c1, { soft: 38, grad: [0.8, 1.12, b0, b0 + 0.07 * s] });
    const l0 = b0 + 0.066 * s, l1 = l0 + 0.034 * s;
    add(lathe([[0.025 * s, l0], [0.025 * s, l1]], 8, cx, 0), c0);
    for (let k = 0; k < 4; k++) {
      const t = (22.5 + 90 * k) * (Math.PI / 180), r = 0.025 * s * Math.cos(Math.PI / 8) + 0.0006;
      add(onFace(pane(0.011 * s, 0.02 * s), Math.PI / 2 - t, 0, l0 + 0.007 * s, cx + Math.cos(t) * r, Math.sin(t) * r), win, { glow: 1 });
    }
    // Segundo sino e a agulha alta e fina, em fiadas.
    const u0 = l1 - 0.002 * s, prof: [number, number][] = [[0.04 * s, u0], [0.042 * s, u0 + 0.004 * s], [0.03 * s, u0 + 0.016 * s]];
    const N = 10, ys = u0 + 0.018 * s, Hs = 0.25 * s, r0 = 0.027 * s, ylip = 0.0026 * s;
    for (let j = 0; j < N; j++) prof.push([r0 * (1 - j / N) ** 1.2 + ylip, ys + (Hs * j) / N], [r0 * (1 - (j + 1) / N) ** 1.2, ys + (Hs * (j + 1)) / N]);
    prof.push([0, ys + Hs]);
    add(lathe(prof, 8, cx, 0), c1, { soft: 38, grad: [0.78, 1.18, u0, ys + Hs] });
    for (const g of cross(P, cx, ys + Hs - 0.004 * s, s)) add(g, gold, { glow: 0.2 });
    return ys + Hs;
  };
  tower(-0.085, NR, 1);
  tower(0.115, CR, 0.68);
  tower(0.19, AT, 0.5);

  // Cabeças de dragão nas pontas das cumeeiras: as duas da nave e a do coro, olhando para fora.
  dragon(add, nx0 + 0.004, NR, -1, 1, gold);
  dragon(add, nx1 - 0.004, NR, 1, 0.95, gold);
  dragon(add, cx1 - 0.004, CR, 1, 0.8, gold);
  return parts;
}
