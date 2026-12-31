import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FlagStyle } from '../../themes/types';
import { clothParts } from './bandeiras';
import { GOWN, HUMAN, PART } from '../gait';
import { DOG, PACE } from '../paws';
import { finish } from '../slices';
import type { Malha } from './pele';
import { loft, normalsJob, RUN, secX, secY, softenJob, sweep, type V3 } from './escultura';

// Oficina das figuras: gente, bichos, barcos e veículos (o que anda pelo mapa). Cada figura é desenhada em MILÉSIMOS da unidade do
// jogo (o aldeão tem 50, a vaca 60 de comprimento), olhando para +x, com o pé em y = 0, e sai em três níveis de detalhe da MESMA
// figura guardados numa geometria só: o lote mostra um trecho dela (`drawRange`), escolhido pela distância da câmera, sem lote,
// material nem draw call a mais. Só importa as ferramentas de escultura, então não há ciclo com o lib.ts.
//
// Atributos: os do `kit` (`color`, `tint`, `glow`) e `joint` = [pivô x, pivô y, quanto segue o pescoço, quanto segue o passo]. O
// material `figure` gira cada vértice em torno do pivô dele, no plano do corpo: pernas e braços no passo, cabeça no pasto, rodas e
// bielas na estrada. Vértice com os dois pesos em 0 fica parado.

/** 0 = zoom aberto, 1 = vista de jogo, 2 = de perto, 3 = a um palmo, no passeio na rua (fica fora da geometria do lote: `streetForm`). */
export type Detail = 0 | 1 | 2 | 3;
type Joint = [number, number, number, number];
/**
 * De que é feita a parte, para o acabamento de perto (`figureNear`, streetDetail.ts); vai no `glow`, negativa, só no nível da rua. A madeira
 * tem três nomes, pelo eixo em que o veio corre: `madeira` em x, `poste` em y, `tora` em z.
 */
const STUFF = { pano: 1, la: 2, pele: 3, pelo: 4, couro: 5, pena: 6, palha: 7, cabelo: 8, madeira: 9, poste: 10, tora: 11, barro: 12, folha: 13, fruta: 14, pedra: 15 } as const;
export type Stuff = keyof typeof STUFF;
type Range = { start: number; count: number };
/** Um pedaço do desenho: feito na hora ou, se demora, em fatias. */
type Obra = Generator<void> | void;
const rest = (o: Obra | Figure): Obra => (o instanceof Figure ? undefined : o);

const STILL: Joint = [0, 0, 0, 0];

/** Os mesmos pontos de controle com `n` trechos entre cada dois, em curva que passa por eles (o perfil arredonda, a ponta não sai do lugar). */
export function rounded<T extends number[]>(path: T[], n: number): T[] {
  if (path.length < 3) return path;
  const out: T[] = [path[0]];
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[Math.max(0, i - 1)], b = path[i], c = path[i + 1], d = path[Math.min(path.length - 1, i + 2)];
    for (let j = 1; j <= n; j++) {
      const t = j / n;
      out.push(b.map((_, k) => {
        // Tangente contida: o raio que afina até a ponta não passa do zero nem estufa entre dois anéis.
        const lo = Math.min(b[k], c[k]), hi = Math.max(b[k], c[k]), pad = (hi - lo) * 0.12;
        const v = 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
        return Math.min(hi + pad, Math.max(lo - pad, v));
      }) as T);
    }
  }
  return out;
}
const tmp = new THREE.Color(), inks = new Map<string, THREE.Color>();
/** A cor do texto, já em luz: uma figura de perto pede a mesma milhares de vezes. */
const ink = (hex: string | THREE.Color) => tmp.copy(typeof hex !== 'string' ? hex : inks.get(hex) ?? inks.set(hex, new THREE.Color(hex)).get(hex)!);

/** Cor de uma face: uma cor só ou uma função do centro dela (manchas do pelo, barriga clara). Com `tint`, a cor da instância multiplica. */
export type Paint = string | ((x: number, y: number, z: number) => string | [string, number]);
interface Opts {
  /** Ângulo de vinco das normais suaves (graus); 0 = faces planas. */
  soft?: number;
  tint?: number;
  glow?: number;
  /** Degradê vertical: fator embaixo e em cima, entre as alturas y0 e y1. */
  grad?: [number, number, number, number];
  /** De que é feita (só no nível da rua). */
  of?: Stuff;
}

/** Desenha as partes anotadas, uma por fatia. */
function* drawn(parts: (() => Obra)[]): Generator<void> {
  for (const draw of parts) {
    yield;
    const more = draw();
    if (more) yield* more;
  }
}

export class Figure {
  private pos: number[] = [];
  private col: number[] = [];
  private tin: number[] = [];
  private glo: number[] = [];
  private joi: number[] = [];
  private softs: [number, number, number][] = [];
  /** Junta das próximas partes (`at`). */
  private joint: (x: number, y: number, z: number) => Joint = () => STILL;
  /** De que são as próximas partes que não dizem. */
  stuff: Stuff | null = null;
  /**
   * No nível da rua a figura é só anotada (`later`) e `steps` a desenha um pedaço por vez: um cavaleiro leva mais que um quadro inteiro.
   * Nulo = desenha na hora.
   */
  private todo: (() => Obra)[] | null;
  /** Gente em pé, na proporção de verdade: o que está fora do corpo (cabo, cesto) sobe com ele (`tall`, gente.ts). */
  lift: ((y: number) => number) | null = null;
  /** Qual das pessoas do mesmo ofício está sendo desenhada no nível da rua: barba, cabelo e pele mudam. */
  static variant = 0;

  /** `banner` = a bandeira do tema (`Theme.flag`), que `flag` põe na popa. */
  constructor(readonly d: Detail, private banner?: FlagStyle) {
    this.todo = d === 3 ? [] : null;
  }

  /** Um pedaço do desenho, com a junta, a matéria e o corpo de agora; na rua fica para a vez dele. Conta demorada (`Pele.mesh`) vai aqui dentro. */
  later(fn: () => Obra | this) {
    if (this.todo) {
      const { joint, stuff, lift } = this;
      this.todo.push(() => {
        Object.assign(this, { joint, stuff, lift });
        return rest(fn());
      });
    } else {
      const more = rest(fn());
      if (more) finish(more);
    }
    return this;
  }

  /** Uma parte com muita conta antes do desenho (a pessoa, a cabeça): na rua `fn` só roda na vez dela, e o que ela pedir entra ali, pedaço por pedaço. */
  whole(fn: () => void) {
    const variant = Figure.variant, self = this;
    return this.later(function* () {
      Figure.variant = variant;
      const parts: (() => Obra)[] = (self.todo = []);
      try { fn(); } finally { self.todo = null; }
      yield* drawn(parts);
    });
  }

  get near() { return this.d >= 2; }
  /** O nível do passeio na rua. */
  get street() { return this.d === 3; }
  get far() { return this.d === 0; }
  /** Um valor por nível, do mais longe ao mais perto. */
  pick<T>(far: T, mid: T, near: T): T {
    return this.d === 0 ? far : this.d === 1 ? mid : near;
  }
  /** Lados de um corpo redondo: na rua, o dobro. */
  private sides(n: number) { return !this.street ? n : n < 4 ? 6 : Math.max(9, n * 2); }

  /** As partes postas por `fn` giram em torno de (x, y): `neck` acompanha o pasto, `step` o passo (negativo = o contrário). */
  at(x: number, y: number, neck: number, step: number, fn: () => void) {
    return this.moving(() => [x, y, neck, step], fn);
  }

  /**
   * Parte de uma pessoa (`gait.ts`): `k` = quanto cada altura segue a parte de baixo (joelho, cotovelo, barra da saia), `side` = o lado dela,
   * `more` = o ajuste da parte. Só para quem pisa em y = 0.
   */
  human(part: keyof typeof PART, x: number, y: number, k: number | ((y: number) => number), fn: () => void, side = 1, more = 0) {
    return this.moving((_x, h) => [x, y, typeof k === 'number' ? k : k(h), side * (PART[part] + more)], fn);
  }

  /**
   * O que veste o tronco: da cintura (`hip`) para baixo acompanha as pernas; para cima, com `twist`, os ombros (em `top`). `gown`: saia
   * comprida, que é dela até o cós; a aba do casaco segue a coxa do lado dela.
   */
  worn(x: number, hip: number, top: number, twist: boolean, fn: () => void, gown = false) {
    return this.moving((_x, y, z) => (y < hip * (gown ? 1.3 : 1) ? [x, hip, Math.max(0, hip - y) / (hip * 0.95), gown ? PART.skirt + GOWN : z < 0 ? -PART.skirt : PART.skirt] : twist ? [x, hip, Math.min(1, (y - hip) / (top - hip)), PART.body] : STILL), fn);
  }

  /**
   * Quem anda no mesmo kit das rodas (a junta e o carreiro do carro de boi): o passo do lote é o ângulo da roda, que dá a volta inteira. O peso
   * ganha 3 (de ±1 para ±4; na pele contínua, de 3 a 4) e o material (`joints`, materials.ts) troca o giro por um vaivém da perna, dois passos por volta.
   */
  onWheels(fn: () => void) {
    this.after(fn, (from) => {
      for (let i = from; i < this.tin.length; i++) if (Math.abs(this.joi[i * 4 + 3]) < HUMAN) this.joi[i * 4 + 3] += Math.sign(this.joi[i * 4 + 3]) * 3;
    });
  }

  /** Biela: anda em círculo de raio (rx, ry) com a roda, sem girar. */
  crank(rx: number, ry: number, fn: () => void) {
    return this.moving((x, y) => [x - rx, y - ry, 0, 1], fn);
  }

  /** Põe o que `fn` desenhar em (x, y, z), ampliado por `s`; `fixed` troca a cor da instância por uma cor do kit. */
  place(x: number, y: number, z: number, s: number, fn: () => void, fixed?: string) {
    return this.after(fn, (from) => {
      for (let i = from; i < this.tin.length; i++) {
        this.pos[i * 3] = this.pos[i * 3] * s + x;
        this.pos[i * 3 + 1] = this.pos[i * 3 + 1] * s + y;
        this.pos[i * 3 + 2] = this.pos[i * 3 + 2] * s + z;
        this.joi[i * 4] = this.joi[i * 4] * s + x;
        this.joi[i * 4 + 1] = this.joi[i * 4 + 1] * s + y;
        if (fixed && this.tin[i] > 0) {
          ink(fixed);
          const t = this.tin[i];
          this.col[i * 3] *= 1 - t + t * tmp.r;
          this.col[i * 3 + 1] *= 1 - t + t * tmp.g;
          this.col[i * 3 + 2] *= 1 - t + t * tmp.b;
          this.tin[i] = 0;
        }
      }
    });
  }

  /** O que `fn` desenhar sai meia-volta (de frente para -x), em (x, y, z). */
  turn(x: number, y: number, z: number, fn: () => void) {
    return this.after(fn, (from) => {
      for (let i = from; i < this.tin.length; i++) {
        this.pos[i * 3] = x - this.pos[i * 3];
        this.pos[i * 3 + 1] += y;
        this.pos[i * 3 + 2] = z - this.pos[i * 3 + 2];
        this.joi[i * 4] = x - this.joi[i * 4];
        this.joi[i * 4 + 1] += y;
        this.joi[i * 4 + 2] *= -1;
        this.joi[i * 4 + 3] *= -1;
      }
    });
  }

  /** Desenha com `fn` e depois mexe no que saiu dela, do vértice `from` em diante. */
  private after(fn: () => void, change: (from: number) => void) {
    let from = 0;
    this.later(() => void (from = this.tin.length));
    fn();
    return this.later(() => change(from));
  }

  /** Partes com a junta tirada do lugar de cada vértice (o cachorro, `rig` em paws.ts). */
  rigged(j: (x: number, y: number, z: number) => Joint, fn: () => void) {
    return this.moving(j, fn);
  }

  private moving(j: (x: number, y: number, z: number) => Joint, fn: () => void) {
    const was = this.joint;
    this.joint = j;
    fn();
    this.joint = was;
    return this;
  }

  /**
   * `by` = onde a cor é tirada: no meio do triângulo; no do par deles (anéis de `loft`: a divisa entre dois panos não sai em serra); ou em
   * cada vértice (o rosto, que não tem divisa: o degradê dele vem numa cor pronta, sem passar por texto).
   */
  add(geo: THREE.BufferGeometry, paint: Paint | ((x: number, y: number, z: number) => THREE.Color), o: Opts = {}, by: 'face' | 'par' | 'ponto' = 'face') {
    return this.later(() => {
      const g = geo.index ? geo.toNonIndexed() : geo;
      const p = g.attributes.position.array, from = this.tin.length;
      const of = this.street ? o.of ?? this.stuff : null, stuff = of ? -STUFF[of] : 0;
      let c: string | THREE.Color | [string, number] = '';
      for (let i = 0; i < p.length; i += 9) {
        if (typeof paint === 'string') c = paint;
        else if (by === 'face') c = paint((p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 1] + p[i + 4] + p[i + 7]) / 3, (p[i + 2] + p[i + 5] + p[i + 8]) / 3);
        else if (by === 'par' && i % 18 === 0) {
          const mid = [0, 0, 0];
          for (let k = 0; k < 18; k++) mid[k % 3] += (p[i + k] ?? 0) / 6;
          c = paint(mid[0], mid[1], mid[2]);
        }
        let [hex, tint] = Array.isArray(c) ? c : [c, o.tint ?? 0];
        ink(hex);
        for (let k = i; k < i + 9; k += 3) {
          let f = 1;
          if (by === 'ponto' && typeof paint !== 'string') {
            c = paint(p[k], p[k + 1], p[k + 2]);
            [hex, tint] = Array.isArray(c) ? c : [c, o.tint ?? 0];
            ink(hex);
          }
          if (o.grad) {
            const [a, b, y0, y1] = o.grad;
            f = a + (b - a) * THREE.MathUtils.clamp((p[k + 1] - y0) / (y1 - y0 || 1), 0, 1);
          }
          this.pos.push(p[k], this.lift ? this.lift(p[k + 1]) : p[k + 1], p[k + 2]);
          this.col.push(tmp.r * f, tmp.g * f, tmp.b * f);
          this.tin.push(tint);
          this.glo.push(o.glow ?? stuff);
          const j = this.joint(p[k], p[k + 1], p[k + 2]);
          this.joi.push(j[0], j[1], j[2], j[3]);
        }
      }
      if (o.soft) this.softs.push([from, this.tin.length - from, o.soft]);
    });
  }

  /** Pele contínua (`kits/pele.ts`): cor, matéria e junta saem de cada vértice e do gomo dele. */
  skin(mesh: () => Malha, paint: (x: number, y: number, z: number, group: number) => string | [string, number], joint: (x: number, y: number, group: number, z: number) => Joint, of: (group: number) => Stuff, shade: (y: number, x: number, z: number) => number) {
    const self = this;
    return this.later(function* () {
      const { geo, group } = mesh(), p = geo.attributes.position.array, from = self.tin.length;
      type Corner = { x: number; y: number; z: number; g: number; c: string; t: number };
      const corner = (x: number, y: number, z: number, g: number): Corner => { const c = paint(x, y, z, g); return typeof c === 'string' ? { x, y, z, g, c, t: 0 } : { x, y, z, g, c: c[0], t: c[1] }; };
      const same = (a: Corner, b: Corner) => a.c === b.c && a.t === b.t;
      // Onde a cor muda ao longo da aresta, sempre na mesma ordem: os dois triângulos vizinhos cortam no mesmo ponto.
      const border = (a: Corner, b: Corner): Corner => {
        if ((a.x - b.x || a.y - b.y || a.z - b.z) > 0) [a, b] = [b, a];
        let lo = 0, hi = 1;
        const at = (t: number) => corner(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t, t < 0.5 ? a.g : b.g);
        for (let n = 0; n < 6; n++) { const t = (lo + hi) / 2; if (same(at(t), a)) lo = t; else hi = t; }
        // Nem rente ao vértice: sobraria uma lasca sem área.
        return at(Math.min(0.94, Math.max(0.06, (lo + hi) / 2)));
      };
      const put = (c: string, t: number, ...three: Corner[]) => {
        ink(c);
        const { r, g, b } = tmp, stuff = -STUFF[of(three[0].g)];
        for (const v of three) {
          const f = shade(v.y, v.x, v.z);
          self.pos.push(v.x, v.y, v.z);
          self.col.push(r * f, g * f, b * f);
          self.tin.push(t);
          const j = joint(v.x, v.y, v.g, v.z);
          self.joi.push(j[0], j[1], j[2], j[3]);
          // A matéria é uma por triângulo: interpolada, daria a de outra coisa na divisa.
          self.glo.push(stuff);
        }
      };
      for (let i = 0; i < group.length; i += 3) {
        if (i % 1200 === 0) yield;
        const v = [0, 1, 2].map((k) => corner(p[(i + k) * 3], p[(i + k) * 3 + 1], p[(i + k) * 3 + 2], group[i + k]));
        // O canto que destoa dos outros dois: a mancha acaba numa linha limpa, e não nos dentes da malha.
        const odd = [0, 1, 2].findIndex((k) => same(v[(k + 1) % 3], v[(k + 2) % 3]) && !same(v[k], v[(k + 1) % 3]));
        if (odd < 0) { put(v[0].c, v[0].t, ...v); continue; }
        const a = v[odd], b = v[(odd + 1) % 3], c = v[(odd + 2) % 3], ab = border(a, b), ac = border(a, c);
        put(a.c, a.t, a, ab, ac);
        put(b.c, b.t, ab, b, c);
        put(b.c, b.t, ab, c, ac);
      }
      self.softs.push([from, self.tin.length - from, 180]);
    });
  }

  /** Caixa de verdade (tábua, caixote): pelo centro da base. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, paint: Paint, o?: Opts) {
    return this.later(() => this.add(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), paint, o));
  }

  /** Vara entre dois pontos, de 3 (ou `n`) lados e sem tampas: mastro, cabo, remo, braço. */
  rod(a: V3, b: V3, r0: number, paint: Paint, r1 = r0, n = 3, o?: Opts) {
    return this.later(() => this.add(sweep([a, b], (t) => [r0 + (r1 - r0) * t, r0 + (r1 - r0) * t], this.street ? 6 : n, 2, [false, true]), paint, this.street ? { soft: 70, ...o } : o));
  }

  /** Corpo ao longo de um caminho de pontos `[x, y, z, meia largura, meia altura]`. */
  limb(path: [number, number, number, number, number][], n: number, paint: Paint, o: Opts = { soft: 60 }, p = 2.2) {
    return this.later(() => {
      if (this.street) path = rounded(path, 2);
      const at = (t: number) => {
        const u = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(u)), k = u - i;
        return [path[i][3] + (path[i + 1][3] - path[i][3]) * k, path[i][4] + (path[i + 1][4] - path[i][4]) * k] as [number, number];
      };
      this.add(sweep(path.map(([x, y, z]) => [x, y, z] as V3), at, this.sides(n), p), paint, this.street ? { ...o, soft: Math.max(o.soft ?? 0, 75) } : o);
    });
  }

  /** Tronco deitado: anéis `[x, y de baixo, y de cima, meia largura]`, do quadril ao peito. No nível de longe, só os extremos e o meio. */
  trunk(rings: [number, number, number, number][], paint: Paint, o: Opts = { soft: 62 }, n = this.pick(5, 6, 9)) {
    return this.later(() => {
      const last = rings.length - 1;
      const keep = this.near ? rings : rings.filter((_, i) => i === 0 || i === last || (this.far ? i === Math.round(last / 2) : i % 2 === 1 || last < 4));
      if (this.street) return this.add(loft(rounded(rings, 4).map(([x, y0, y1, w]) => secX(x, y0, y1, w, 22, 2.2))), paint, { ...o, soft: 80 });
      this.add(loft(keep.map(([x, y0, y1, w]) => secX(x, y0, y1, w, n, 2.3))), paint, o);
    });
  }

  /** Volume em pé: anéis `[y, meia medida x, meia medida z, x do centro]`, de baixo para cima. */
  column(rings: [number, number, number, number?][], n: number, paint: Paint, o: Opts = { soft: 60 }, z = 0, caps: [boolean, boolean] = [false, true]) {
    return this.later(() => this.add(loft(rings.map(([y, rx, rz, x]) => secY(y, rx, rz, this.sides(n), 2.2, x ?? 0, z)), caps), paint, o));
  }

  /** Bola achatada barata: 8 faces de longe, 20 no resto. */
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, paint: Paint, o: Opts = { soft: 80 }) {
    return this.later(() => this.add((this.far ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, this.street ? 2 : 0)).scale(rx, ry, rz).translate(x, y, z), paint, o));
  }

  /** Lâmina de dois lados (orelha, asa, bandeira, pano): o polígono em leque e o avesso dele. */
  leaf(pts: V3[], paint: Paint, o: Opts = {}) {
    return this.later(() => {
      const v: number[] = [];
      for (let i = 1; i + 1 < pts.length; i++) v.push(...pts[0], ...pts[i], ...pts[i + 1], ...pts[0], ...pts[i + 1], ...pts[i]);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
      this.add(g, paint, o);
    });
  }

  /** Bandeira ao vento, presa em (x, y, z) e solta para -x: leva a cor da instância e o peso de tremular (`tint` acima de 1). */
  flag(x: number, y: number, z: number, w: number, h: number) {
    return this.later(() => {
      if (this.banner && !this.far) {
        // O peso de `flap.ts` é o de um pano na escala da peça; aqui a medida é o milésimo, e a ponta vale 1.
        for (const p of clothParts(this.banner, w * 1.15, h * 1.2, y + h / 2, this.pick(2, 3, 6), (t) => Math.min(0.999, Math.max(0, t) ** 1.4))) {
          const at = this.tin.length, flap = p.geo.attributes.flap?.array;
          this.add(p.geo.rotateY(Math.PI).translate(x, 0, z), p.color, { tint: p.tint });
          if (flap) for (let i = 0; i < flap.length; i++) this.tin[at + i] = p.tint ? 1 + flap[i] : -flap[i];
        }
        return this;
      }
      const n = this.pick(1, 2, 3), from = this.tin.length;
      for (let i = 0; i < n; i++) {
        const a = x - (w * i) / n, b = x - (w * (i + 1)) / n;
        this.leaf([[a, y, z], [b, y, z], [b, y + h, z], [a, y + h, z]], '#ffffff', { tint: 1 });
      }
      for (let i = from; i < this.tin.length; i++) this.tin[i] = 1 + ((x - this.pos[i * 3]) / w) ** 1.4;
    });
  }

  /** Vela enfunada: quatro cantos (de baixo atrás, de baixo à frente, de cima à frente, de cima atrás) e a barriga em `z`. */
  sail(a: V3, b: V3, c: V3, d: V3, belly: number, paint: Paint, o: Opts = {}) {
    return this.later(() => {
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
      this.add(g, paint, { soft: 60, ...o });
    });
  }

  /** Roda de raios que gira com o passo: aro, cubo e raios (de longe, um disco). `afoot`: a de quem anda empurrando, de cinco raios (`gait.ts`). */
  wheel(x: number, y: number, z: number, r: number, w: number, rim: string, spoke: string, spokes = 6, afoot = false) {
    return this.later(() => {
      const draw = () => {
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
      };
      return afoot ? this.human('wheel', x, y, 0, draw) : this.at(x, y, 0, 1, draw);
    });
  }

  /** Geometria em unidades do jogo. */
  build(scale = 1): THREE.BufferGeometry {
    return finish(this.steps(scale));
  }

  /** A mesma, em fatias (`slices.ts`): no nível da rua, um pedaço do desenho por vez e uma parte alisada por vez. */
  *steps(scale = 1): Generator<void, THREE.BufferGeometry> {
    const { todo } = this;
    this.todo = null;
    yield* drawn(todo ?? []);
    yield;
    const g = new THREE.BufferGeometry(), k = scale / 1000;
    const pos = new Float32Array(this.pos), nor = yield* normalsJob(pos);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    yield;
    for (const [from, n, deg] of this.softs) {
      yield* softenJob(g, from, n, deg);
      yield;
    }
    // Lavagem do modelista: o que olha para baixo escurece um pouco e fica no vão; assenta a figura sem pedir sombra de contato.
    for (let i = 0; i < this.tin.length; i++) {
      if (i % RUN === RUN - 1) yield;
      const f = 1 - 0.3 * Math.max(0, -nor[i * 3 + 1]);
      for (let c = 0; c < 3; c++) this.col[i * 3 + c] *= f;
    }
    yield;
    const joint = new Float32Array(this.joi);
    let afoot = false, gown = false, paws = false;
    for (let i = 0; i < joint.length; i += 4) {
      joint[i] *= k, joint[i + 1] *= k;
      const part = Math.abs(joint[i + 3]);
      afoot ||= part >= PART.leg && part < PART.arm;
      gown ||= part >= PART.skirt + GOWN && part < PART.head;
      paws ||= part >= DOG.body;
    }
    const part = (a: Float32Array, i: number) => new THREE.BufferAttribute(a.subarray(i, i + RUN * 3), 3);
    const size = new THREE.Matrix4().makeScale(k, k, k), turn = new THREE.Matrix3().getNormalMatrix(size);
    for (let i = 0; i < pos.length; i += RUN * 3) {
      yield;
      part(pos, i).applyMatrix4(size);
      part(nor, i).applyNormalMatrix(turn);
    }
    yield;
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    yield;
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tin, 1));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.glo, 1));
    g.setAttribute('joint', new THREE.BufferAttribute(joint, 4));
    // Leva gente que anda: a pose do lote diz a hora do passo, e não o ângulo da perna (`packWalk`).
    g.userData.afoot = afoot || paws;
    g.userData.gown = gown;
    // O cachorro (`paws.ts`): quanto ele anda num ciclo das quatro patas.
    if (paws) g.userData.pace = PACE * k;
    return g;
  }
}

/** Os três níveis da mesma figura numa geometria só; o lote desenha um trecho (`selectDetail`). Nasce na vista de jogo. */
export function withLods(make: (d: Detail) => Figure, scale = 1): THREE.BufferGeometry {
  const lods: Range[] = [];
  let start = 0, afoot = false, gown = false, pace: number | undefined;
  const g = mergeGeometries(([0, 1, 2] as const).map((d) => {
    const part = make(d).build(scale), count = part.attributes.position.count;
    lods.push({ start, count });
    start += count;
    afoot ||= part.userData.afoot;
    gown ||= part.userData.gown;
    pace ??= part.userData.pace;
    return part;
  }))!;
  g.computeBoundingSphere();
  g.userData.lods = lods;
  g.userData.afoot = afoot;
  g.userData.gown = gown;
  g.userData.pace = pace;
  g.userData.street = function* (variant: number): Generator<void, THREE.BufferGeometry> {
    Figure.variant = variant;
    const form = yield* make(3).steps(scale);
    form.userData.lods = [{ start: 0, count: form.attributes.position.count }];
    yield;
    form.computeBoundingSphere();
    return form;
  };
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
