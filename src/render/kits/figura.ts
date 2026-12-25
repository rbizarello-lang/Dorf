import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FlagStyle } from '../../themes/types';
import { clothParts } from './bandeiras';
import { loft, secX, secY, soften, sweep, type V3 } from './escultura';

// Oficina das figuras: gente, bichos, barcos e veículos (o que anda pelo mapa). Cada figura é desenhada em MILÉSIMOS da unidade do
// jogo (o aldeão tem 50, a vaca 60 de comprimento), olhando para +x, com o pé em y = 0, e sai em três níveis de detalhe da MESMA
// figura guardados numa geometria só: o lote mostra um trecho dela (`drawRange`), escolhido pela distância da câmera, sem lote,
// material nem draw call a mais. Só importa as ferramentas de escultura, então não há ciclo com o lib.ts.
//
// Atributos: os do `kit` (`color`, `tint`, `glow`) e `joint` = [pivô x, pivô y, quanto segue o pescoço, quanto segue o passo]. O
// material `figure` gira cada vértice em torno do pivô dele, no plano do corpo: pernas e braços no passo, cabeça no pasto, rodas e
// bielas na estrada. Vértice com os dois pesos em 0 fica parado.

/** 0 = zoom aberto, 1 = vista de jogo, 2 = de perto. */
export type Detail = 0 | 1 | 2;
type Joint = [number, number, number, number];
type Range = { start: number; count: number };

const STILL: Joint = [0, 0, 0, 0];
const tmp = new THREE.Color();

/** Cor de uma face: uma cor só ou uma função do centro dela (manchas do pelo, barriga clara). Com `tint`, a cor da instância multiplica. */
export type Paint = string | ((x: number, y: number, z: number) => string | [string, number]);
interface Opts {
  /** Ângulo de vinco das normais suaves (graus); 0 = faces planas. */
  soft?: number;
  tint?: number;
  glow?: number;
  /** Degradê vertical: fator embaixo e em cima, entre as alturas y0 e y1. */
  grad?: [number, number, number, number];
}

export class Figure {
  private pos: number[] = [];
  private col: number[] = [];
  private tin: number[] = [];
  private glo: number[] = [];
  private joi: number[] = [];
  private softs: [number, number, number][] = [];
  /** Junta das próximas partes (`at`). */
  private joint: (x: number, y: number) => Joint = () => STILL;

  /** `banner` = a bandeira do tema (`Theme.flag`), que `flag` põe na popa. */
  constructor(readonly d: Detail, private banner?: FlagStyle) {}

  get near() { return this.d === 2; }
  get far() { return this.d === 0; }
  /** Um valor por nível, do mais longe ao mais perto. */
  pick<T>(far: T, mid: T, near: T): T {
    return this.d === 0 ? far : this.d === 1 ? mid : near;
  }

  /** As partes postas por `fn` giram em torno de (x, y): `neck` acompanha o pasto, `step` o passo (negativo = o contrário). */
  at(x: number, y: number, neck: number, step: number, fn: () => void) {
    return this.moving(() => [x, y, neck, step], fn);
  }

  /**
   * Quem anda no mesmo kit das rodas (a junta e o carreiro do carro de boi): o passo do lote é o ângulo da roda, que dá a volta inteira. O peso
   * passa de ±1 para ±3 e o material (`joints`, materials.ts) troca o giro por um vaivém da perna, dois passos por volta.
   */
  onWheels(fn: () => void) {
    const from = this.joi.length;
    fn();
    for (let i = from + 3; i < this.joi.length; i += 4) this.joi[i] *= 3;
  }

  /** Biela: anda em círculo de raio (rx, ry) com a roda, sem girar. */
  crank(rx: number, ry: number, fn: () => void) {
    return this.moving((x, y) => [x - rx, y - ry, 0, 1], fn);
  }

  /** Põe o que `fn` desenhar em (x, y, z), ampliado por `s`; `fixed` troca a cor da instância por uma cor do kit. */
  place(x: number, y: number, z: number, s: number, fn: () => void, fixed?: string) {
    const from = this.tin.length;
    fn();
    for (let i = from; i < this.tin.length; i++) {
      this.pos[i * 3] = this.pos[i * 3] * s + x;
      this.pos[i * 3 + 1] = this.pos[i * 3 + 1] * s + y;
      this.pos[i * 3 + 2] = this.pos[i * 3 + 2] * s + z;
      this.joi[i * 4] = this.joi[i * 4] * s + x;
      this.joi[i * 4 + 1] = this.joi[i * 4 + 1] * s + y;
      if (fixed && this.tin[i] > 0) {
        tmp.set(fixed);
        const t = this.tin[i];
        this.col[i * 3] *= 1 - t + t * tmp.r;
        this.col[i * 3 + 1] *= 1 - t + t * tmp.g;
        this.col[i * 3 + 2] *= 1 - t + t * tmp.b;
        this.tin[i] = 0;
      }
    }
    return this;
  }

  /** O que `fn` desenhar sai meia-volta (de frente para -x), em (x, y, z). */
  turn(x: number, y: number, z: number, fn: () => void) {
    const from = this.tin.length;
    fn();
    for (let i = from; i < this.tin.length; i++) {
      this.pos[i * 3] = x - this.pos[i * 3];
      this.pos[i * 3 + 1] += y;
      this.pos[i * 3 + 2] = z - this.pos[i * 3 + 2];
      this.joi[i * 4] = x - this.joi[i * 4];
      this.joi[i * 4 + 1] += y;
      this.joi[i * 4 + 2] *= -1;
      this.joi[i * 4 + 3] *= -1;
    }
    return this;
  }

  private moving(j: (x: number, y: number) => Joint, fn: () => void) {
    const was = this.joint;
    this.joint = j;
    fn();
    this.joint = was;
    return this;
  }

  add(geo: THREE.BufferGeometry, paint: Paint, o: Opts = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position.array, from = this.tin.length;
    for (let i = 0; i < p.length; i += 9) {
      const c = typeof paint === 'string' ? paint : paint((p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 1] + p[i + 4] + p[i + 7]) / 3, (p[i + 2] + p[i + 5] + p[i + 8]) / 3);
      const [hex, tint] = typeof c === 'string' ? [c, o.tint ?? 0] : c;
      tmp.set(hex);
      for (let k = i; k < i + 9; k += 3) {
        let f = 1;
        if (o.grad) {
          const [a, b, y0, y1] = o.grad;
          f = a + (b - a) * THREE.MathUtils.clamp((p[k + 1] - y0) / (y1 - y0 || 1), 0, 1);
        }
        this.pos.push(p[k], p[k + 1], p[k + 2]);
        this.col.push(tmp.r * f, tmp.g * f, tmp.b * f);
        this.tin.push(tint);
        this.glo.push(o.glow ?? 0);
        this.joi.push(...this.joint(p[k], p[k + 1]));
      }
    }
    if (o.soft) this.softs.push([from, this.tin.length - from, o.soft]);
    return this;
  }

  /** Caixa de verdade (tábua, caixote): pelo centro da base. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, paint: Paint, o?: Opts) {
    return this.add(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), paint, o);
  }

  /** Vara entre dois pontos, de 3 (ou `n`) lados e sem tampas: mastro, cabo, remo, braço. */
  rod(a: V3, b: V3, r0: number, paint: Paint, r1 = r0, n = 3, o?: Opts) {
    return this.add(sweep([a, b], (t) => [r0 + (r1 - r0) * t, r0 + (r1 - r0) * t], n, 2, [false, true]), paint, o);
  }

  /** Corpo ao longo de um caminho de pontos `[x, y, z, meia largura, meia altura]`. */
  limb(path: [number, number, number, number, number][], n: number, paint: Paint, o: Opts = { soft: 60 }, p = 2.2) {
    const at = (t: number) => {
      const u = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(u)), k = u - i;
      return [path[i][3] + (path[i + 1][3] - path[i][3]) * k, path[i][4] + (path[i + 1][4] - path[i][4]) * k] as [number, number];
    };
    return this.add(sweep(path.map(([x, y, z]) => [x, y, z] as V3), at, n, p), paint, o);
  }

  /** Tronco deitado: anéis `[x, y de baixo, y de cima, meia largura]`, do quadril ao peito. No nível de longe, só os extremos e o meio. */
  trunk(rings: [number, number, number, number][], paint: Paint, o: Opts = { soft: 62 }, n = this.pick(5, 6, 9)) {
    const last = rings.length - 1;
    const keep = this.near ? rings : rings.filter((_, i) => i === 0 || i === last || (this.far ? i === Math.round(last / 2) : i % 2 === 1 || last < 4));
    return this.add(loft(keep.map(([x, y0, y1, w]) => secX(x, y0, y1, w, n, 2.3))), paint, o);
  }

  /** Volume em pé: anéis `[y, meia medida x, meia medida z, x do centro]`, de baixo para cima. */
  column(rings: [number, number, number, number?][], n: number, paint: Paint, o: Opts = { soft: 60 }, z = 0, caps: [boolean, boolean] = [false, true]) {
    return this.add(loft(rings.map(([y, rx, rz, x]) => secY(y, rx, rz, n, 2.2, x ?? 0, z)), caps), paint, o);
  }

  /** Bola achatada barata: 8 faces de longe, 20 no resto. */
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, paint: Paint, o: Opts = { soft: 80 }) {
    return this.add((this.far ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, 0)).scale(rx, ry, rz).translate(x, y, z), paint, o);
  }

  /** Lâmina de dois lados (orelha, asa, bandeira, pano): o polígono em leque e o avesso dele. */
  leaf(pts: V3[], paint: Paint, o: Opts = {}) {
    const v: number[] = [];
    for (let i = 1; i + 1 < pts.length; i++) v.push(...pts[0], ...pts[i], ...pts[i + 1], ...pts[0], ...pts[i + 1], ...pts[i]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
    return this.add(g, paint, o);
  }

  /** Bandeira ao vento, presa em (x, y, z) e solta para -x: leva a cor da instância e o peso de tremular (`tint` acima de 1). */
  flag(x: number, y: number, z: number, w: number, h: number) {
    if (this.banner && !this.far) {
      for (const p of clothParts(this.banner, w * 1.15, h * 1.2, y + h / 2, this.pick(2, 3, 6))) {
        const at = this.tin.length, flap = p.geo.attributes.flap?.array;
        this.add(p.geo.rotateY(Math.PI).translate(x, 0, z), p.color, { tint: p.tint });
        // O peso de `flap.ts` é o de um pano na escala da peça; aqui a medida é o milésimo, e a ponta vale 1.
        if (flap) for (let i = 0; i < flap.length; i++) this.tin[at + i] = p.tint ? 1 + this.sway(x, at + i, w) : -this.sway(x, at + i, w);
      }
      return this;
    }
    const n = this.pick(1, 2, 3), from = this.tin.length;
    for (let i = 0; i < n; i++) {
      const a = x - (w * i) / n, b = x - (w * (i + 1)) / n;
      this.leaf([[a, y, z], [b, y, z], [b, y + h, z], [a, y + h, z]], '#ffffff', { tint: 1 });
    }
    for (let i = from; i < this.tin.length; i++) this.tin[i] = 1 + ((x - this.pos[i * 3]) / w) ** 1.4;
    return this;
  }

  /** Quanto o vértice `i` do pano tremula: 0 no mastro (em `x`), 1 na ponta. */
  private sway(x: number, i: number, w: number) {
    return Math.min(0.999, Math.max(0, (x - this.pos[i * 3]) / (w * 1.15)) ** 1.4);
  }

  /** Vela enfunada: quatro cantos (de baixo atrás, de baixo à frente, de cima à frente, de cima atrás) e a barriga em `z`. */
  sail(a: V3, b: V3, c: V3, d: V3, belly: number, paint: Paint, o: Opts = {}) {
    const nu = this.pick(1, 2, 4), nv = this.pick(1, 2, 4);
    const P = (u: number, v: number): V3 => {
      const f = (k: number) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v;
      return [f(0), f(1), f(2) + belly * 4 * u * (1 - u) * (1 - v * 0.55) * Math.min(1, 0.45 + v * 1.4)];
    };
    const v: number[] = [];
    // Duas faces, com o avesso um fio atrás, para a normal suave de um lado não misturar com a do outro.
    for (const s of [0, 1]) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const q = [P(i / nu, j / nv), P((i + 1) / nu, j / nv), P((i + 1) / nu, (j + 1) / nv), P(i / nu, (j + 1) / nv)].map(([x, y, z]) => [x, y, z - s * 0.5] as V3);
      const t = s ? [q[0], q[2], q[1], q[0], q[3], q[2]] : [q[0], q[1], q[2], q[0], q[2], q[3]];
      for (const p of t) v.push(...p);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
    return this.add(g, paint, { soft: 60, ...o });
  }

  /** Roda de raios que gira com o passo: aro, cubo e raios (de longe, um disco). */
  wheel(x: number, y: number, z: number, r: number, w: number, rim: string, spoke: string, spokes = 6) {
    return this.at(x, y, 0, 1, () => {
      const s = Math.sign(z) || 1;
      if (this.far) {
        this.add(new THREE.CylinderGeometry(r, r, w, 6, 1).rotateX(Math.PI / 2).translate(x, y, z), rim);
        return;
      }
      const n = this.pick(6, 8, 12);
      // Aro vazado: a banda de rodagem e a face de fora, com o vão entre os raios aberto.
      const v: number[] = [], P = (rr: number, a: number, zz: number): V3 => [x + Math.cos(a) * rr, y + Math.sin(a) * rr, zz];
      const quad = (a: V3, b: V3, c: V3, d: V3) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
      const ri = r * 0.76, zo = z + (s * w) / 2, zi = z - (s * w) / 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
        const [p, q] = s > 0 ? [a, b] : [b, a];
        quad(P(r, p, zi), P(r, q, zi), P(r, q, zo), P(r, p, zo));
        quad(P(ri, p, zo), P(r, p, zo), P(r, q, zo), P(ri, q, zo));
        if (this.near) quad(P(r, p, zi), P(ri, p, zi), P(ri, q, zi), P(r, q, zi)), quad(P(ri, q, zi), P(ri, p, zi), P(ri, p, zo), P(ri, q, zo));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
      this.add(g, rim);
      const ns = this.near ? spokes : Math.min(4, spokes);
      for (let i = 0; i < ns; i++) {
        const a = (i / ns) * Math.PI * 2 + 0.2, t = r * 0.09;
        const c = Math.cos(a), k = Math.sin(a);
        this.leaf([[x - k * t, y + c * t, z], [x + k * t, y - c * t, z], [x + c * ri + k * t, y + k * ri - c * t, z], [x + c * ri - k * t, y + k * ri + c * t, z]], spoke);
      }
      if (this.near) this.add(new THREE.CylinderGeometry(r * 0.2, r * 0.24, w * 1.5, 5, 1).rotateX((s * Math.PI) / 2).translate(x, y, z + s * w * 0.2), spoke);
    });
  }

  /** Geometria em unidades do jogo. */
  build(scale = 1): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), k = scale / 1000;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.computeVertexNormals();
    for (const [from, n, deg] of this.softs) soften(g, from, n, deg);
    // Lavagem do modelista: o que olha para baixo escurece um pouco e fica no vão; assenta a figura sem pedir sombra de contato.
    const nor = g.attributes.normal.array;
    for (let i = 0; i < this.tin.length; i++) {
      const f = 1 - 0.3 * Math.max(0, -nor[i * 3 + 1]);
      for (let c = 0; c < 3; c++) this.col[i * 3 + c] *= f;
    }
    const joint = new Float32Array(this.joi);
    for (let i = 0; i < joint.length; i += 4) joint[i] *= k, joint[i + 1] *= k;
    g.scale(k, k, k);
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tin, 1));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.glo, 1));
    g.setAttribute('joint', new THREE.BufferAttribute(joint, 4));
    return g;
  }
}

/** Os três níveis da mesma figura numa geometria só; o lote desenha um trecho (`selectDetail`). Nasce na vista de jogo. */
export function withLods(make: (d: Detail) => Figure, scale = 1): THREE.BufferGeometry {
  const lods: Range[] = [];
  let start = 0;
  const g = mergeGeometries(([0, 1, 2] as const).map((d) => {
    const part = make(d).build(scale), count = part.attributes.position.count;
    lods.push({ start, count });
    start += count;
    return part;
  }))!;
  g.computeBoundingSphere();
  g.userData.lods = lods;
  g.setDrawRange(lods[1].start, lods[1].count);
  return g;
}

/** Escolhe o trecho pela distância da câmera (já dividida pelo alcance da qualidade), com folga para não piscar no limite. */
export function selectDetail(g: THREE.BufferGeometry, distance: number) {
  const lods = g.userData.lods as Range[], was = lods.findIndex((r) => r.start === g.drawRange.start);
  const level = distance < (was === 2 ? 5.4 : 5) ? 2 : distance < (was > 0 ? 16.6 : 16) ? 1 : 0;
  if (level !== was) g.setDrawRange(lods[level].start, lods[level].count);
}

/** Um nível só, sem as juntas: para soldar a figura num kit parado (`deco`). */
export function still(f: Figure, scale = 1) {
  const g = f.build(scale);
  g.deleteAttribute('joint');
  return g;
}
