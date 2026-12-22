import * as THREE from 'three/webgpu';
import type { V3 } from './escultura';
import type { KPart } from './inverno';

// Ferramentas de recorte das construções pequenas (fim de linha, moinho d'água): o contorno desenhado num plano vira parede com o
// vão de verdade, empena, telhado com espessura ou folha colada (janela, porta, faixa). Só saem as faces que alguém vê: a janela com
// aro e pinázio custa 6 triângulos, contra os 12 de uma caixa lisa. Saem triângulos soltos só de posição, como o `kit()` espera.

type Col = THREE.ColorRepresentation;
export type P2 = [number, number];
export type Map3 = (u: number, v: number, w: number) => V3;

/** Triângulos soltos com a face virada para a direção pedida: quem desenha não precisa pensar na ordem dos vértices. */
class Faces {
  private v: number[] = [];
  tri(a: V3, b: V3, c: V3, to: V3) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    const s = (uy * wz - uz * wy) * to[0] + (uz * wx - ux * wz) * to[1] + (ux * wy - uy * wx) * to[2];
    if (s < 0) this.v.push(...a, ...c, ...b);
    else this.v.push(...a, ...b, ...c);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.v), 3));
    return g;
  }
}

/** Planos em que os contornos são desenhados: de frente (x, y), de cima (x, z) e de lado (z, y). */
export const XY: Map3 = (u, v, w) => [u, v, w];
export const XZ: Map3 = (u, v, w) => [u, w, v];
export const ZY: Map3 = (u, v, w) => [w, v, u];

/**
 * Chapa recortada: o contorno no plano de `map`, levado de `w0` a `w1`. É a ferramenta de quase tudo aqui: o muro com o arco de
 * verdade, a empena escalonada, o telhado com espessura, o piso de canto cortado. A face de `w0` é a que se vê; `back` desenha também
 * a de `w1` (quase sempre dentro da casa), e `skip` tira os lados que ninguém vê (o pé no chão, a linha sob o telhado).
 */
export function cut(map: Map3, contour: P2[], w0: number, w1: number, o: { front?: boolean; back?: boolean; skip?: (a: P2, b: P2) => boolean } = {}): THREE.BufferGeometry {
  const f = new Faces(), n = contour.length;
  const dir = (u: number, v: number, w: number): V3 => { const p = map(u, v, w), q = map(0, 0, 0); return [p[0] - q[0], p[1] - q[1], p[2] - q[2]]; };
  const ccw = contour.reduce((s, [x, y], i) => { const q = contour[(i + 1) % n]; return s + x * q[1] - q[0] * y; }, 0) > 0 ? 1 : -1;
  const at = (i: number, w: number) => map(contour[i][0], contour[i][1], w);
  const out = Math.sign(w0 - w1) || 1;
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour.map(([x, y]) => new THREE.Vector2(x, y)), [])) {
    if (o.front !== false) f.tri(at(i, w0), at(j, w0), at(k, w0), dir(0, 0, out));
    if (o.back) f.tri(at(i, w1), at(j, w1), at(k, w1), dir(0, 0, -out));
  }
  if (w0 !== w1) contour.forEach((a, i) => {
    const j = (i + 1) % n, b = contour[j];
    if (o.skip?.(a, b)) return;
    const to = dir((b[1] - a[1]) * ccw, (a[0] - b[0]) * ccw, 0);
    f.tri(at(i, w0), at(j, w0), at(j, w1), to);
    f.tri(at(i, w0), at(j, w1), at(i, w1), to);
  });
  return f.build();
}
/** Aresta deitada na altura `y` ou abaixo: o pé da parede. */
export const foot = (y: number) => (a: P2, b: P2) => a[1] <= y + 1e-6 && b[1] <= y + 1e-6;
export const rect = (u: number, v: number, w: number, h: number): P2[] => [[u - w / 2, v], [u + w / 2, v], [u + w / 2, v + h], [u - w / 2, v + h]];

/** Caixa sem o fundo (10 triângulos), com a base em `y`. */
export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => cut(XZ, rect(x, z - d / 2, w, d), y + h, y);
/** Poste redondo sem tampas (a de cima some sob a viga). */
export const post = (r: number, h: number, x: number, y: number, z: number, n = 5, rt = r * 0.85) => new THREE.CylinderGeometry(rt, r, h, n, 1, true).translate(x, y + h / 2, z);
/** Casa de duas águas sem o telhado (10 triângulos): paredes e as duas empenas. `houseX` tem a cumeeira ao longo de x; `houseZ`, de z. */
const gable = (c: number, w: number, y: number, h: number, rise: number): P2[] => [[c - w / 2, y], [c + w / 2, y], [c + w / 2, y + h], [c, y + h + rise], [c - w / 2, y + h]];
export const covered = (y: number, h: number) => (a: P2, b: P2) => foot(y)(a, b) || Math.max(a[1], b[1]) > y + h + 1e-6;
export const houseX = (w: number, d: number, h: number, rise: number, x: number, y: number, z: number) => cut(ZY, gable(z, d, y, h, rise), x - w / 2, x + w / 2, { back: true, skip: covered(y, h) });
export const houseZ = (w: number, d: number, h: number, rise: number, x: number, y: number, z: number) => cut(XY, gable(x, w, y, h, rise), z - d / 2, z + d / 2, { back: true, skip: covered(y, h) });
/** Telhado de duas águas com espessura `t`: `span` de beiral a beiral, `h` de subida, `y` = altura do beiral por baixo. */
const chevron = (c: number, span: number, h: number, y: number, t: number): P2[] => [[c - span / 2, y], [c, y + h], [c + span / 2, y], [c + span / 2, y + t], [c, y + h + t], [c - span / 2, y + t]];
export const roofX = (len: number, span: number, h: number, y: number, x: number, z: number, t = 0.006) => cut(ZY, chevron(z, span, h, y, t), x - len / 2, x + len / 2, { back: true });
export const roofZ = (len: number, span: number, h: number, y: number, x: number, z: number, t = 0.006) => cut(XY, chevron(x, span, h, y, t), z - len / 2, z + len / 2, { back: true });
/** Fio da cumeeira, ao longo de x ou de z. */
export const crest = (len: number, x: number, y: number, z: number, along: 'x' | 'z' = 'x', r = 0.0045) => {
  const g = new THREE.CylinderGeometry(r, r, len, 4, 1, true);
  return (along === 'x' ? g.rotateZ(Math.PI / 2) : g.rotateX(Math.PI / 2)).translate(x, y, z);
};

export type Side = 'f' | 'b' | 'l' | 'r';
/** Folha sem espessura colada numa parede: a frente é -z, `l` é -x. `wall` é a coordenada da parede e `out` quanto a folha salta dela. */
export function leaf(side: Side, contour: P2[], wall: number, out = 0.0015): THREE.BufferGeometry {
  const s = side === 'f' || side === 'l' ? -1 : 1, w = wall + s * out;
  // `w1` só diz o lado que a face olha; com `front` sozinha e nenhum lado, nada mais é desenhado.
  return cut(side === 'f' || side === 'b' ? XY : ZY, contour, w, w - s, { skip: () => true });
}
/** Janela com aro, vidro que acende e pinázio (6 triângulos); `shut` põe as duas folhas abertas (mais 4). */
export function pane(c: { window: Col }, side: Side, u: number, y: number, w: number, h: number, wall: number, frame: Col, shut?: Col): KPart[] {
  return [
    { geo: leaf(side, rect(u, y - 0.0025, w + 0.005, h + 0.005), wall, 0.0012), color: frame },
    { geo: leaf(side, rect(u, y, w, h), wall, 0.0022), color: c.window, glow: 1 },
    { geo: leaf(side, rect(u, y, 0.0018, h), wall, 0.003), color: frame },
    ...(shut ? [-1, 1].map((s) => ({ geo: leaf(side, rect(u + s * (w * 0.75 + 0.003), y - 0.001, w * 0.5, h + 0.002), wall, 0.0028), color: shut })) : []),
  ];
}

/** Curva do arco da direita para a esquerda, do nascimento ao nascimento: pleno (`point` 0) ou ogival. */
export function arch(cx: number, hw: number, spring: number, n: number, point = 0): P2[] {
  if (!point) return Array.from({ length: n + 1 }, (_, i): P2 => [cx + hw * Math.cos((i / n) * Math.PI), spring + hw * Math.sin((i / n) * Math.PI)]);
  // Ogiva: dois arcos de raio maior que o vão, com o centro do outro lado do eixo.
  const R = hw * (1 + point), a = Math.acos(point / (1 + point)), m = Math.max(1, Math.round(n / 2));
  const half = Array.from({ length: m + 1 }, (_, i): P2 => [R * Math.cos((i / m) * a) - hw * point, spring + R * Math.sin((i / m) * a)]);
  return [...half.map(([x, y]): P2 => [cx + x, y]), ...half.slice(0, -1).reverse().map(([x, y]): P2 => [cx - x, y])];
}
/** Muro com o vão do arco: o contorno do pé esquerdo ao direito, com `top` (da direita para a esquerda) por cima. */
export const gateway = (x0: number, x1: number, y: number, top: P2[], cx: number, hw: number, spring: number, n: number, point = 0): P2[] =>
  [[x0, y], [cx - hw, y], ...arch(cx, hw, spring, n, point).reverse(), [cx + hw, y], [x1, y], ...top];
/** Ameias de `x1` a `x0` (da direita para a esquerda): `n` dentes de altura `h` sobre `y`. */
export function merlons(x1: number, x0: number, y: number, h: number, n: number): P2[] {
  const s = (x1 - x0) / (n * 2 - 1), out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = x1 - i * 2 * s;
    out.push([a, y + h], [a - s, y + h]);
    if (i < n - 1) out.push([a - s, y], [a - 2 * s, y]);
  }
  return out;
}
