import * as THREE from 'three/webgpu';

/**
 * Oficina das casas de perto (passeio na rua): monta parede e telhado com vãos recortados, caixilhos, molduras e telhas, e escurece os
 * cantos como o Cycles escurece a amostra do Blender (`docs/propostas/passeio/amostra/casa.py`). Medidas em centésimos da unidade do
 * jogo. Cada fachada é desenhada de frente: `u` para a direita, `v` para cima, `n` para fora da parede.
 */
export type P2 = readonly [number, number];
export type P3 = readonly [number, number, number];
/** Cor, quanto dela é a cor sorteada da casa (1 = parede ou telha) e brilho de janela. */
export interface Skin { color: THREE.ColorRepresentation; tint?: number; glow?: number }

/** Passo da grade de alturas da fachada, que dá a sombra dos cantos. */
const CELL = 0.2;
const DIRS = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4 + 0.2), Math.sin((i * Math.PI) / 4 + 0.2)] as const);
const REACH = [0.3, 0.7, 1.4, 2.6];
const tint = new THREE.Color();

/** Triângulos soltos de um lote. */
class Heap {
  pos: number[] = [];
  col: number[] = [];
  tint: number[] = [];
  glow: number[] = [];
  put(p: P3, r: number, g: number, b: number, s: Skin) {
    this.pos.push(p[0], p[1], p[2]);
    this.col.push(r, g, b);
    this.tint.push(s.tint ?? 0);
    this.glow.push(s.glow ?? 0);
  }
}

interface Tri { p: P3[]; n: P3; s: Skin }

/** Uma fachada em obra: guarda os triângulos na régua dela e a altura de cada ponto, e só escurece os cantos no fim (`close`). */
export class Face {
  private tris: Tri[] = [];
  private readonly w: number;
  private readonly h: number;
  private readonly map: Float32Array;
  constructor(private readonly half: number, top: number) {
    this.w = Math.ceil((half * 2 + 6) / CELL);
    this.h = Math.ceil((top + 3) / CELL);
    this.map = new Float32Array(this.w * this.h).fill(-9);
  }

  /** Levanta a grade até `n` dentro do contorno. */
  private raise(poly: readonly P2[], n: number) {
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [u, v] of poly) (u0 = Math.min(u0, u)), (u1 = Math.max(u1, u)), (v0 = Math.min(v0, v)), (v1 = Math.max(v1, v));
    const o = this.half + 3;
    for (let j = Math.max(0, Math.floor(v0 / CELL)); j < Math.min(this.h, v1 / CELL); j++) for (let i = Math.max(0, Math.floor((u0 + o) / CELL)); i < Math.min(this.w, (u1 + o) / CELL); i++) {
      const u = (i + 0.5) * CELL - o, v = (j + 0.5) * CELL, k = j * this.w + i;
      if (this.map[k] >= n) continue;
      let inside = false;
      for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
        const [au, av] = poly[a], [bu, bv] = poly[b];
        if (av > v !== bv > v && u < ((bu - au) * (v - av)) / (bv - av) + au) inside = !inside;
      }
      if (inside) this.map[k] = n;
    }
  }
  private at(u: number, v: number) {
    const i = Math.floor((u + this.half + 3) / CELL), j = Math.floor(v / CELL);
    return i < 0 || i >= this.w || j < 0 || j >= this.h ? -9 : this.map[j * this.w + i];
  }

  private poly(p: P3[], n: P3, s: Skin) {
    for (let i = 1; i + 1 < p.length; i++) this.tris.push({ p: [p[0], p[i], p[i + 1]], n, s });
  }
  /** Lateral entre dois pontos do contorno (anti-horário visto de frente), de `n1` (fora) a `n0` (dentro). */
  private side(a: P2, b: P2, n0: number, n1: number, s: Skin) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    this.poly([[a[0], a[1], n0], [b[0], b[1], n0], [b[0], b[1], n1], [a[0], a[1], n1]], [(b[1] - a[1]) / l, (a[0] - b[0]) / l, 0], s);
  }

  /** Contorno cheio, com a frente em `n1` e as laterais até `n0`. */
  plate(c: readonly P2[], n0: number, n1: number, s: Skin) {
    let area = 0;
    c.forEach(([u, v], i) => (area += u * c[(i + 1) % c.length][1] - c[(i + 1) % c.length][0] * v));
    const p = area < 0 ? [...c].reverse() : c;
    this.raise(p, n1);
    for (const f of THREE.ShapeUtils.triangulateShape(p.map(([u, v]) => new THREE.Vector2(u, v)), [])) this.poly(f.map((i): P3 => [p[i][0], p[i][1], n1]), [0, 0, 1], s);
    p.forEach((a, i) => this.side(a, p[(i + 1) % p.length], n0, n1, s));
  }

  /** Bloco com as quinas da frente chanfradas. */
  slab(u0: number, u1: number, v0: number, v1: number, n0: number, n1: number, s: Skin, bevel = 0.06) {
    const o: P2[] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const b = Math.min(bevel, (u1 - u0) / 3, (v1 - v0) / 3);
    this.raise(o, n1);
    if (b < 0.02) return this.plate(o, n0, n1, s);
    const q: P2[] = [[u0 + b, v0 + b], [u1 - b, v0 + b], [u1 - b, v1 - b], [u0 + b, v1 - b]];
    this.poly(q.map(([u, v]): P3 => [u, v, n1]), [0, 0, 1], s);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, l = Math.hypot(o[j][0] - o[i][0], o[j][1] - o[i][1]);
      this.poly([[o[i][0], o[i][1], n1 - b], [o[j][0], o[j][1], n1 - b], [q[j][0], q[j][1], n1], [q[i][0], q[i][1], n1]], [((o[j][1] - o[i][1]) / l) * 0.7, ((o[i][0] - o[j][0]) / l) * 0.7, 0.7], s);
      this.side(o[i], o[j], n0, n1 - b, s);
    }
  }

  /** Sarrafo: a frente e as duas laterais compridas (as pontas morrem na moldura). */
  bar(u0: number, u1: number, v0: number, v1: number, n0: number, n1: number, s: Skin) {
    this.raise([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], n1);
    this.poly([[u0, v0, n1], [u1, v0, n1], [u1, v1, n1], [u0, v1, n1]], [0, 0, 1], s);
    if (u1 - u0 > v1 - v0) this.side([u0, v0], [u1, v0], n0, n1, s), this.side([u1, v1], [u0, v1], n0, n1, s);
    else this.side([u1, v0], [u1, v1], n0, n1, s), this.side([u0, v1], [u0, v0], n0, n1, s);
  }

  /** Beiral ou balcão que não é desta fachada: não desenha nada, só faz sombra no que está embaixo dele. */
  eave(v: number, out: number) {
    this.raise([[-this.half - 3, v], [this.half + 3, v], [this.half + 3, v + 1.5], [-this.half - 3, v + 1.5]], out);
  }

  /** Faixa entre duas linhas de mesmo número de pontos: a frente e a lateral da linha de dentro (a moldura do vão), da de fora ou de ambas. */
  band(outer: readonly P2[], inner: readonly P2[], n0: number, n1: number, s: Skin, shut = true, edge: 'dentro' | 'fora' | 'ambas' = 'dentro') {
    const m = outer.length;
    for (let i = 0; i < (shut ? m : m - 1); i++) {
      const j = (i + 1) % m, q: P2[] = [outer[i], outer[j], inner[j], inner[i]];
      this.raise(q, n1);
      this.poly(q.map(([u, v]): P3 => [u, v, n1]), [0, 0, 1], s);
      if (edge !== 'fora') this.side(inner[j], inner[i], n0, n1, s);
      if (edge !== 'dentro') this.side(outer[i], outer[j], n0, n1, s);
    }
  }

  /** Pano liso virado para dentro (as costas da empena, por cima do telhado). */
  reverse(q: readonly P2[], n: number, s: Skin) {
    this.poly([...q].reverse().map(([u, v]): P3 => [u, v, n]), [0, 0, 1], { ...s, color: '#b0b0b0' });
  }
  /** As beiras em pé de uma empena em degraus, entre as alturas `vs`. */
  edges(vs: readonly number[], hw: (v: number) => number, n0: number, n1: number, s: Skin) {
    for (let i = 0; i + 1 < vs.length; i++) {
      const h = hw(vs[i] + 0.02);
      this.side([h, vs[i]], [h, vs[i + 1]], n0, n1, s);
      this.side([-h, vs[i + 1]], [-h, vs[i]], n0, n1, s);
    }
  }

  /** Vidro: dois triângulos só, porque o jogo acende a janela por par. */
  pane(u0: number, u1: number, v0: number, v1: number, n: number, s: Skin) {
    this.raise([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], n);
    this.poly([[u0, v0, n], [u1, v0, n], [u1, v1, n], [u0, v1, n]], [0, 0, 1], s);
  }

  /**
   * A parede: uma malha de linhas `us` × `vs` cortada pela meia largura `hw(v)` da empena (ou pelas duas beiras dela, se a cumeeira não é
   * no meio) e pelos vãos, com o batente de cada vão até `deep`. As linhas são as mesmas em toda a altura, para não abrir fresta entre as fiadas.
   */
  wall(us: readonly number[], vs: readonly number[], hw: (v: number) => number | P2, holes: readonly (readonly [number, number, number, number])[], deep: number, s: Skin) {
    const clean = (l: readonly number[]) => [...l].sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > 0.02);
    const U = clean([...us, ...holes.flatMap((o) => [o[0], o[1]])]), V = clean([...vs, ...holes.flatMap((o) => [o[2], o[3]])]);
    for (let j = 0; j + 1 < V.length; j++) {
      const a = V[j], b = V[j + 1], ha = hw(a + 0.01), hb = hw(b - 0.01), at = (u: number, h: number | P2) => (typeof h === 'number' ? Math.max(-h, Math.min(h, u)) : Math.max(h[0], Math.min(h[1], u)));
      for (let i = 0; i + 1 < U.length; i++) {
        const cu = (U[i] + U[i + 1]) / 2, cv = (a + b) / 2;
        if (holes.some((o) => cu > o[0] && cu < o[1] && cv > o[2] && cv < o[3])) continue;
        const q: P2[] = [[at(U[i], ha), a], [at(U[i + 1], ha), a], [at(U[i + 1], hb), b], [at(U[i], hb), b]];
        if (q[1][0] - q[0][0] < 0.001 && q[2][0] - q[3][0] < 0.001) continue;
        this.raise(q, 0);
        this.poly(q.map(([u, v]): P3 => [u, v, 0]), [0, 0, 1], s);
      }
    }
    for (const [u0, u1, v0, v1] of holes) {
      const c: P2[] = [[u0, v0], [u0, v1], [u1, v1], [u1, v0]];
      c.forEach((p, i) => this.side(p, c[(i + 1) % 4], -deep, 0, s));
    }
  }

  /** Quanto do céu o ponto vê, 0 a 1: o horizonte da grade em oito direções. */
  private sky([u, v, n]: P3, [nu, nv, nn]: P3) {
    const front = nn > 0.5;
    let shade = 0, sum = 0;
    for (const [du, dv] of DIRS) {
      const w = front ? 1 : du * nu + dv * nv;
      if (w <= 0.05) continue;
      let top = 0;
      for (const r of REACH) {
        const rise = this.at(u + nu * 0.12 + du * r, v + nv * 0.12 + dv * r) - n - 0.03;
        if (rise > 0) top = Math.max(top, rise / Math.hypot(rise, r));
      }
      shade += top * w;
      sum += w;
    }
    // O pé da parede perde o céu que o chão tapa.
    return Math.max(0, 1 - (sum ? shade / sum : 0)) * (front ? 1 : 0.62 + Math.max(0, nv) * 0.25) * (1 - 0.35 * Math.exp(-Math.max(0, v) / 1.3));
  }

  /** Passa a fachada ao lote, no lugar dela. `place` leva (u, v, n) ao mundo do kit. */
  *close(out: Heap, glass: Heap, place: (p: P3) => P3): Generator<void> {
    // Os dois triângulos de um quadrilátero dividem dois cantos: a conta do canto repetido se aproveita.
    let was: Tri | null = null, shades: number[] = [], done = 0;
    for (const t of this.tris) {
      if (++done % 400 === 0) yield;
      const { p, n, s } = t, same: Tri | null = was && was.n === n ? was : null, prev = shades;
      tint.set(s.color);
      was = t;
      shades = [];
      for (const q of p) {
        const old = same ? same.p.indexOf(q) : -1, k = s.glow ? 1 : old >= 0 ? prev[old] : 0.34 + 0.72 * this.sky(q, n) ** 0.85;
        shades.push(k);
        (s.glow ? glass : out).put(place(q), tint.r * k, tint.g * k, tint.b * k, s);
      }
    }
  }
}

/** A casa em obra: os dois lotes que o jogo já tem, parede e telhado. */
export class Obra {
  private readonly wall = new Heap();
  private readonly glass = new Heap();
  private readonly roof = new Heap();
  /** O lote das peças soltas (`quad`, `block`, `tube`, `slope`): o do telhado ou o da parede, que levam cores sorteadas diferentes. */
  part: 'roof' | 'wall' = 'roof';
  /** O que falta erguer, na ordem: a casa só anota aqui, e `build` levanta um pedaço por vez. */
  private readonly todo: (() => void | Generator<void>)[] = [];
  private raising = false;
  private later(fn: () => void) {
    const { part } = this;
    if (this.raising) fn();
    else this.todo.push(() => {
      this.part = part;
      fn();
    });
  }

  /** As quatro fachadas de um corpo de `w` por `d`, com o meio em (`cx`, `cz`) e o pé em `y`; `draw` desenha a que lhe pedem. */
  body(w: number, d: number, top: number, draw: (f: Face, side: 'frente' | 'fundo' | 'lado', half: number, dir: number) => void, cx = 0, sides: readonly (-1 | 1)[] = [-1, 1], cz = 0, y = 0) {
    const raise = (half: number, side: 'frente' | 'fundo' | 'lado', s: number, place: (p: P3) => P3) => {
      const f = new Face(half, top);
      this.todo.push(() => draw(f, side, half, s), () => f.close(this.wall, this.glass, place));
    };
    for (const s of [1, -1]) raise(w / 2, s > 0 ? 'frente' : 'fundo', s, ([u, v, n]) => [cx + s * u, y + v, cz + s * (d / 2 + n)]);
    for (const s of sides) raise(d / 2, 'lado', s, ([u, v, n]) => [cx + s * (w / 2 + n), y + v, cz - s * u]);
  }

  /** Quadrilátero solto, com um tom por canto. */
  quad(a: P3, b: P3, c: P3, d: P3, s: Skin, ka = 1, kc = ka) {
    this.later(() => {
      tint.set(s.color);
      const all = [[a, ka], [b, ka], [c, kc], [a, ka], [c, kc], [d, kc]] as const;
      for (const [p, k] of d === a ? all.slice(0, 3) : all) this[this.part].put(p, tint.r * k, tint.g * k, tint.b * k, s);
    });
  }

  /** Caixa no telhado (chaminé, viga), escurecida no pé. */
  block(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, s: Skin, foot = 0.7) {
    this.later(() => {
      const c: P2[] = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
      c.forEach(([x, z], i) => { const [p, q] = c[(i + 1) % 4]; this.quad([x, y0, z], [p, y0, q], [p, y1, q], [x, y1, z], s, foot, 1); });
      this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], s);
      this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], s, 0.45);
    });
  }

  /** Tubo deitado ou em pé entre dois pontos (cumeeira, vareta, pote de chaminé). */
  tube(a: P3, b: P3, r0: number, r1: number, seg: number, s: Skin) {
    this.later(() => {
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const e = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), f = d.clone().cross(e);
      const at = (o: P3, r: number, i: number): P3 => { const t = (i / seg) * Math.PI * 2, c = Math.cos(t) * r, k = Math.sin(t) * r; return [o[0] + e.x * c + f.x * k, o[1] + e.y * c + f.y * k, o[2] + e.z * c + f.z * k]; };
      for (let i = 0; i < seg; i++) {
        this.quad(at(a, r0, i), at(a, r0, i + 1), at(b, r1, i + 1), at(b, r1, i), s, 0.92, 1);
        this.quad(b, at(b, r1, i), at(b, r1, i + 1), b, s, 0.8);
        this.quad(a, at(a, r0, i + 1), at(a, r0, i), a, s, 0.6);
      }
    });
  }

  /**
   * Água do telhado em fiadas sobrepostas: `e0` e `e1` são as pontas do beiral (da esquerda para a direita, vista de fora) e `up` sobe até
   * a cumeeira. `wave(i)` dá a saliência ao longo da fiada (a onda da telha, o desfiado do junco), `lip`, a espessura da borda
   * e `thick`, a do colchão por baixo (o junco). `hip` = quanto cada ponta recua até a cumeeira, em fração do beiral (o espigão).
   */
  slope(e0: P3, e1: P3, up: P3, rows: number, cols: number, lip: number, wave: (i: number, row: number) => number, s: Skin, thick = 0, hip: P2 = [0, 0]) {
    this.later(() => {
      const E = new THREE.Vector3(...e0), A = new THREE.Vector3(...e1).sub(E), S = new THREE.Vector3(...up), N = A.clone().cross(S).normalize();
      const cut = (i: number, t: number) => Math.max(hip[0] * t, Math.min(1 - hip[1] * t, i / cols));
      const at = (i: number, t: number, h: number): P3 => { const p = E.clone().addScaledVector(A, cut(i, t)).addScaledVector(S, t).addScaledVector(N, h); return [p.x, p.y, p.z]; };
      for (let r = 0; r < rows; r++) {
        const a = r / rows, b = Math.min(1, (r + 1.08) / rows);
        for (let i = 0; i < cols; i++) {
          if (cut(i + 1, a) - cut(i, a) < 1e-4) continue;
          const low = r ? thick : 0, h0 = thick + lip + wave(i, r), h1 = thick + lip + wave(i + 1, r);
          this.quad(at(i, a, low), at(i + 1, a, low), at(i + 1, a, h1), at(i, a, h0), s, 0.42, 0.8);
          this.quad(at(i, a, h0), at(i + 1, a, h1), at(i + 1, b, h1 - lip * 0.82), at(i, b, h0 - lip * 0.82), s, 1.05, 0.72);
        }
        // As beiras de lado fecham a fiada, senão a empena mostra o vão por baixo dela.
        for (const [i, k] of [[0, 1], [cols, -1]] as const) {
          const h = thick + lip + wave(i, r), q = [at(i, a, 0), at(i, a, h), at(i, b, h - lip * 0.82), at(i, b, 0)];
          if (k > 0) this.quad(q[0], q[1], q[2], q[3], s, 0.7);
          else this.quad(q[3], q[2], q[1], q[0], s, 0.7);
        }
      }
      // O forro do beiral, visto de baixo.
      this.quad(at(0, 0, 0), at(0, 1, 0), at(cols, 1, 0), at(cols, 0, 0), { ...s, tint: 0, color: '#4a3c30' }, 0.6);
    });
  }

  /**
   * Levanta a casa, um pedaço por vez (`slices.ts`), e devolve os dois lotes, prontos para o jogo, na escala da era, e a altura da cumeeira
   * (`ridge`), onde vai a flâmula.
   */
  *build(scale = 1, ridge = 0): Generator<void, { wall: THREE.BufferGeometry; roof: THREE.BufferGeometry; ridge: number }> {
    this.raising = true;
    for (const work of this.todo) {
      const more = work();
      if (more) yield* more;
      yield;
    }
    const geo = (...heaps: Heap[]) => {
      const g = new THREE.BufferGeometry(), k = 0.01 * scale;
      const all = (key: 'pos' | 'col' | 'tint' | 'glow', size: number, mul = 1) => {
        const out = new Float32Array(heaps.reduce((n, h) => n + h[key].length, 0));
        let o = 0;
        for (const h of heaps) for (const x of h[key]) out[o++] = x * mul;
        return new THREE.BufferAttribute(out, size);
      };
      g.setAttribute('position', all('pos', 3, k));
      g.setAttribute('color', all('col', 3));
      g.setAttribute('tint', all('tint', 1));
      g.setAttribute('glow', all('glow', 1));
      g.computeVertexNormals();
      return g;
    };
    // Os vidros primeiro: os pares que o jogo acende começam no zero.
    const wall = geo(this.glass, this.wall);
    yield;
    return { wall, roof: geo(this.roof), ridge: ridge * 0.01 * scale };
  }
}

/**
 * Fecha por baixo o que passa da beira do alicerce (`hw` por `hd`, meia largura e meio fundo): na encosta a casa pisa num bloco de pedra
 * mais alto que os olhos de quem anda, e pela sobra da rocha, do anexo ou do degrau via-se o céu por dentro da casa. De cada aresta do pé
 * sai uma aba até a beira do bloco, na sombra. Sem sobra, devolve a mesma malha.
 */
export function fechaPorBaixo(g: THREE.BufferGeometry, hw: number, hd: number): THREE.BufferGeometry {
  const p = g.attributes.position.array, add: number[] = [], SOLO = 4e-4, fit = (x: number, z: number) => [Math.max(-hw, Math.min(hw, x)), Math.max(-hd, Math.min(hd, z))];
  for (let t = 0; t < p.length; t += 9) for (let e = 0; e < 3; e++) {
    const i = t + e * 3, j = t + ((e + 1) % 3) * 3, k = t + ((e + 2) % 3) * 3, ax = p[i], az = p[i + 2], bx = p[j], bz = p[j + 2];
    if (p[i + 1] > SOLO || p[j + 1] > SOLO || p[k + 1] <= SOLO || Math.hypot(ax - bx, az - bz) < 1e-5) continue;
    const [cx, cz] = fit(ax, az), [dx, dz] = fit(bx, bz);
    if (Math.max(Math.hypot(ax - cx, az - cz), Math.hypot(bx - dx, bz - dz)) < 1e-4) continue;
    for (const [u, v, w] of [[[ax, az], [bx, bz], [dx, dz]], [[ax, az], [dx, dz], [cx, cz]]]) {
      const area = (v[1] - u[1]) * (w[0] - u[0]) - (v[0] - u[0]) * (w[1] - u[1]);
      if (Math.abs(area) < 1e-9) continue;
      // Virada para baixo, venha a aresta de que lado vier.
      for (const [x, z] of area < 0 ? [u, v, w] : [u, w, v]) add.push(x, 0, z);
    }
  }
  if (!add.length) return g;
  const n = add.length / 3, out = new THREE.BufferGeometry(), shade = new THREE.Color('#a08c7a');
  for (const [name, a] of Object.entries(g.attributes)) {
    const s = a.itemSize, all = new Float32Array(a.array.length + n * s);
    all.set(a.array);
    if (name === 'position') all.set(add, a.array.length);
    else if (name === 'color' || name === 'normal') for (let v = 0; v < n; v++) all.set(name === 'color' ? [shade.r, shade.g, shade.b] : [0, -1, 0], a.array.length + v * 3);
    out.setAttribute(name, new THREE.BufferAttribute(all, s));
  }
  return out;
}

/** Arco abatido de (u1, v) a (u0, v), subindo `rise` no meio. */
export function arc(u0: number, u1: number, v: number, rise: number, n = 6): P2[] {
  const w = (u1 - u0) / 2, R = (w * w + rise * rise) / (2 * rise), a = Math.asin(Math.min(1, w / R)), c = (u0 + u1) / 2;
  return Array.from({ length: n + 1 }, (_, i): P2 => [c + R * Math.sin(a - (2 * a * i) / n), v + rise - R + R * Math.cos(a - (2 * a * i) / n)]);
}
/** Vão de verga em arco abatido. */
export const vault = (u0: number, u1: number, v0: number, v1: number, rise: number, n = 6): P2[] => [[u0, v0], [u1, v0], ...arc(u0, u1, v1 - rise, rise, n)];
export const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
