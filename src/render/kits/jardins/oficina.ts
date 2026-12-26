import * as THREE from 'three/webgpu';
import { lathe, loft, sculpt, tube, type SPart, type V3 } from '../escultura';
import type { Prims } from '../inverno';

// Ferramentas dos jardins das casas especiais (`Theme.jardim`). Cada jardim é um kit só (casa, muros, pedras, canteiros e plantas
// podadas) num disco de raio `RAIO`, com a rua em +z. A água de verdade, os peixes e as plantas soltas não são do kit: saem da ficha
// (`Jardim`) e o `tileBuilder` as põe com a água dos rios e os lotes de planta do tema.

export type Col = THREE.ColorRepresentation;
export type V2 = [number, number];

/** Raio do desenho do jardim, no espaço do kit (`jardimEscala` o leva à escala da peça). */
export const RAIO = 0.42;

/** Planta de um lote do tema: chave, lugar, escala, cor e, se não nasce no chão, a altura. */
export type Planta = [key: string, x: number, z: number, scale: number, color: string, y?: number];

export interface Jardim {
  /** Escala na peça (padrão 1,1): menor nos temas de casa larga, senão não sobra casa em volta. */
  escala?: number;
  /** Chão do jardim: contorno, cor e se é relva (o capim do tema cresce na textura) ou terra batida. */
  chao: { poly: V2[]; color: string; relva?: boolean }[];
  /** Espelhos d'água: contorno em estrela (visto do meio), altura da lâmina, cor do fundo e coluna d'água que o material enxerga. */
  agua: { poly: V2[]; y: number; fundo: string; fundura: number }[];
  plantas: Planta[];
  /** Peixes em círculo: centro, raio e a cor de cada um. */
  peixes?: { x: number; z: number; r: number; cores: string[] };
  /** Fogo aceso (braseiro): lugar, altura e escala. */
  fogo?: [x: number, y: number, z: number, scale: number][];
  /** Saídas de fumaça ou de vapor. */
  fumaca?: V3[];
  /** Gente parada no jardim: o kit (`folk:<...>`), lugar e giro. */
  gente?: [kit: string, x: number, z: number, ry: number][];
  /** O kit esculpido; `far` é a versão leve do zoom aberto, com a mesma silhueta. */
  kit: (o: Oficina) => void;
}

/** Contorno fechado por poucos pontos, arredondado (Catmull-Rom), com `n` lados. */
export const margem = (pts: V2[], n: number): V2[] =>
  new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal').getPoints(n).slice(0, n).map((p) => [p.x, p.z]);
export const elipse = (x: number, z: number, rx: number, rz: number, n: number, phase = 0): V2[] =>
  Array.from({ length: n }, (_, k) => { const a = phase + (k / n) * Math.PI * 2; return [x + Math.cos(a) * rx, z + Math.sin(a) * rz]; });
export const ret = (x: number, z: number, w: number, d: number): V2[] => [[x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2], [x - w / 2, z - d / 2]];

/** Sorteio fixo por posição na lista: o kit sai sempre igual. */
const jit = (k: number) => { const s = Math.sin(k * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
const tone = (c: Col, k: number) => new THREE.Color(c).multiplyScalar(k);

export type Oficina = ReturnType<typeof oficina>;

function oficina(P: Prims, far: boolean) {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => void parts.push({ geo, color, ...extra });
  /** Monta em torno da origem e põe no lugar: gira `ry` em y (o +z local vira a frente) e leva a (x, y, z). */
  const em = (x: number, z: number, ry: number, fn: () => void, y = 0) => {
    const from = parts.length;
    fn();
    for (const p of parts.slice(from)) {
      p.geo.rotateY(ry).translate(x, y, z);
      if (p.grad) p.grad = [p.grad[0], p.grad[1], p.grad[2] + y, p.grad[3] + y];
    }
  };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: Col, extra: Partial<SPart> = {}) => add(P.box(w, h, d, x, y, z), color, extra);
  /** Laje de contorno livre, de `y0` a `y1`. */
  const laje = (poly: V2[], y0: number, y1: number, color: Col) => add(loft([poly.map(([x, z]) => [x, y0, z] as V3), poly.map(([x, z]) => [x, y1, z] as V3)], [false, true]), color);
  /** Perfil `[lado, altura]` corrido por um caminho no chão (guia de lago, sebe, muro, mureta, telhado de corredor). */
  const correr = (path: V2[], perfil: V2[], color: Col, extra: Partial<SPart> = {}, fechado = false, y: (k: number) => number = () => 0) => {
    const n = path.length;
    const rings = path.map(([x, z], k) => {
      const a = fechado || k ? path[(k + n - 1) % n] : path[k], b = fechado || k < n - 1 ? path[(k + 1) % n] : path[k];
      const u = [x - a[0], z - a[1]], v = [b[0] - x, b[1] - z];
      const lu = Math.hypot(u[0], u[1]) || 1, lv = Math.hypot(v[0], v[1]) || 1;
      let tx = u[0] / lu + v[0] / lv, tz = u[1] / lu + v[1] / lv;
      const l = Math.hypot(tx, tz) || 1;
      tx /= l, tz /= l;
      // Meia-esquadria: a largura fica a mesma nos dois lados da quina.
      const w = Math.hypot(v[0], v[1]) ? (v[0] / lv) * tx + (v[1] / lv) * tz : 1, m = 1 / Math.max(0.5, w);
      return perfil.map(([s, h]) => [x - tz * s * m, y(k) + h, z + tx * s * m] as V3);
    });
    if (fechado) rings.push(rings[0]);
    add(loft(rings, fechado ? [false, false] : [true, true]), color, extra);
  };
  /** Perfil de seção retangular de largura `w`, de `y0` a `y1`, com chanfro em cima. */
  const seco = (w: number, y0: number, y1: number, ch = 0): V2[] => ch && !far
    ? [[-w / 2, y0], [w / 2, y0], [w / 2, y1 - ch], [w / 2 - ch, y1], [-w / 2 + ch, y1], [-w / 2, y1 - ch]]
    : [[-w / 2, y0], [w / 2, y0], [w / 2, y1], [-w / 2, y1]];
  /** Sebe podada (buxo): o topo fica mais claro que o pé. */
  const sebe = (path: V2[], w: number, h: number, color: Col, fechado = false) => correr(path, seco(w, 0, h, w * 0.24), color, { grad: [0.62, 1.14, 0, h], ...(far ? {} : { soft: 50 }) }, fechado);
  const muro = (path: V2[], w: number, h: number, color: Col, capa?: Col, fechado = false) => {
    correr(path, seco(w, 0, h), color, { grad: [0.82, 1.05, 0, h] }, fechado);
    if (capa) correr(path, seco(w * 1.5, h, h + w * 0.42, w * 0.2), capa, {}, fechado);
  };
  /** Pedra bruta. Com `h` bem maior que `r` é a rocha em pé dos letrados. */
  const pedra = (x: number, z: number, r: number, h: number, color: Col, s = 1, y = 0) => {
    const big = r > 0.02 && !far;
    const g = P.jitter(P.ico(1, big ? 1 : 0), 0.34, Math.round(s * 13) + 7).scale(r * (0.85 + jit(s) * 0.4), h * 0.62, r * (0.75 + jit(s + 5) * 0.4)).rotateY(s * 2.1).translate(x, y + h * 0.36, z);
    add(g, tone(color, 0.88 + jit(s + 9) * 0.24), { grad: [0.66, 1.12, y, y + h] });
  };
  /** Pedras soltas em fila ao longo de um contorno fechado; `pula(x, z)` abre a vista. */
  const beira = (poly: V2[], r: number, color: Col, pula?: (x: number, z: number) => boolean) => poly.forEach(([x, z], k) => {
    if (!pula?.(x, z) && (!far || k % 2 === 0)) pedra(x + (jit(k) - 0.5) * r * 0.5, z + (jit(k + 40) - 0.5) * r * 0.5, r * (0.75 + jit(k + 80) * 0.7), r * (0.9 + jit(k + 20) * 0.8), color, k + 1);
  });
  /** Moita podada em cúpula, com flores salpicadas quando há `flor`. */
  const moita = (x: number, z: number, r: number, color: Col, flor?: Col, h = r * 0.95, y = 0, s = 1) => {
    add(P.jitter(P.ico(1, far || r < 0.02 ? 0 : 1), 0.12, Math.round(s * 7) + 3).scale(r, h, r).translate(x, y + h * 0.42, z), color, { grad: [0.56, 1.16, y, y + h * 1.4], ...(far ? {} : { soft: 60 }) });
    if (flor) for (let k = 0; k < (far ? 3 : 8); k++) {
      const a = k * 2.39996 + s, u = 0.22 + 0.72 * Math.sqrt((k + 0.5) / (far ? 3 : 8)), c = Math.sqrt(1 - u * u * 0.92);
      add(P.oct(r * (far ? 0.28 : 0.19)).translate(x + Math.cos(a) * r * u, y + h * (0.42 + c * 0.98), z + Math.sin(a) * r * u), flor);
    }
  };
  /** Flores de haste num canteiro: a haste e a cabeça. */
  const flores = (pts: V2[], h: number, r: number, cores: Col[], folha: Col = '#4f7a3c', y = 0) => pts.forEach(([x, z], k) => {
    if (far && k % 2) return;
    const H = h * (0.82 + jit(k + 3) * 0.36), px = x + (jit(k) - 0.5) * r, pz = z + (jit(k + 60) - 0.5) * r;
    add(P.cone(r * 0.62, H, 3, px, y, pz), folha, { grad: [0.6, 1, y, y + H] });
    add(P.oct(r * (far ? 0.9 : 0.66)).scale(1, 0.85, 1).translate(px, y + H, pz), cores[k % cores.length]);
  });
  /** Pontos em grade dentro de um retângulo. */
  const grade = (x: number, z: number, w: number, d: number, nx: number, nz: number): V2[] =>
    Array.from({ length: nx * nz }, (_, k) => [x + ((k % nx) + 0.5 - nx / 2) * (w / nx), z + (Math.floor(k / nx) + 0.5 - nz / 2) * (d / nz)]);
  /** Lajotas soltas de um caminho. */
  const passos = (pts: V2[], r: number, color: Col, h = 0.004) => pts.forEach(([x, z], k) =>
    laje(elipse(x, z, r * (0.85 + jit(k) * 0.3), r * (0.75 + jit(k + 7) * 0.3), far ? 5 : 7, k), 0, h, tone(color, 0.92 + jit(k + 4) * 0.16)));

  // --- Casa
  const parede = (w: number, h: number, d: number, x: number, y: number, z: number, color: Col) => box(w, h, d, x, y, z, color, { grad: [0.84, 1.05, y, y + h] });
  /** Chapa retangular virada para +z, com a base em `y`, no plano `z`. */
  const placa = (w: number, h: number, x: number, y: number, z: number, color: Col, extra: Partial<SPart> = {}) => add(new THREE.PlaneGeometry(w, h).translate(x, y + h / 2, z), color, extra);
  /** Vão em arco cheio virado para +z. */
  const arco = (w: number, h: number, x: number, y: number, z: number, color: Col, extra: Partial<SPart> = {}, seg = far ? 4 : 8) => {
    const v: number[] = [], r = w / 2, pts: V2[] = [[-r, 0], [r, 0]];
    for (let k = 0; k <= seg; k++) pts.push([Math.cos((k / seg) * Math.PI) * r, h - r + Math.sin((k / seg) * Math.PI) * r]);
    for (let k = 1; k + 1 < pts.length; k++) for (const [a, b] of [pts[0], pts[k], pts[k + 1]]) v.push(x + a, y + b, z);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
    add(g, color, extra);
  };
  /** Janela na face +z: moldura, vidro que acende à noite, cruzeta, peitoril e, com `folhas`, as venezianas abertas. */
  const janela = (x: number, y: number, z: number, w: number, h: number, moldura: Col, vidro: Col, folhas?: Col, emArco = false) => {
    const vao = emArco ? arco : placa, b = 0.0035;
    vao(w + b * 2, h + b * 2, x, y - b, z + 0.0008, moldura);
    vao(w, h, x, y, z + 0.0016, vidro, { glow: 1 });
    if (far) return;
    box(0.0018, h, 0.0016, x, y, z + 0.0018, moldura);
    if (!emArco) box(w, 0.0018, 0.0016, x, y + h * 0.55, z + 0.0018, moldura);
    box(w + b * 3, 0.0028, 0.005, x, y - b - 0.0014, z + 0.002, moldura);
    if (folhas) for (const s of [1, -1]) box(w * 0.5, h + 0.002, 0.0024, x + s * (w * 0.77 + b), y - 0.001, z + 0.0014, folhas);
  };
  const porta = (x: number, y: number, z: number, w: number, h: number, moldura: Col, folha: Col, emArco = false) => {
    const vao = emArco ? arco : placa;
    vao(w + 0.007, h + 0.0035, x, y, z + 0.0008, moldura);
    vao(w, h, x, y, z + 0.0016, folha);
    if (!far) box(0.0012, h * 0.9, 0.001, x, y, z + 0.002, tone(folha, 0.6));
  };
  /** Telhado de duas águas com espessura: cumeeira em x. `fiadas` são as canaletas da telha. */
  const duasAguas = (len: number, d: number, y: number, rise: number, color: Col, o: { x?: number; z?: number; t?: number; fiadas?: number; cume?: Col; ponta?: Col } = {}) => {
    const { x = 0, z = 0, t = 0.007, fiadas = 0 } = o, hd = d / 2, sec = (X: number): V3[] => [[X, y, z + hd], [X, y + rise, z], [X, y, z - hd], [X, y - t, z - hd], [X, y + rise - t * 1.4, z], [X, y - t, z + hd]];
    add(loft([sec(x - len / 2), sec(x + len / 2)]), color, { grad: [0.82, 1.1, y, y + rise] });
    if (o.ponta) for (const s of [1, -1]) {
      const g = new THREE.BufferGeometry(), e = x + s * (len / 2 - 0.012), k = 0.86;
      const v = s > 0 ? [e, y, z + hd * k, e, y, z - hd * k, e, y + rise * k, z] : [e, y, z - hd * k, e, y, z + hd * k, e, y + rise * k, z];
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
      add(g, o.ponta);
    }
    if (far) return;
    for (let k = 0; k < fiadas; k++) {
      const X = x + ((k + 0.5) / fiadas - 0.5) * len;
      for (const s of [1, -1]) add(P.strut([X, y + 0.0005, z + s * hd], [X, y + rise + 0.0005, z], 0.0026), tone(color, 0.8));
    }
    if (o.cume) add(tube([[x - len / 2 - 0.001, y + rise + 0.001, z], [x + len / 2 + 0.001, y + rise + 0.001, z]], 0.0042, 0.0042, 5), o.cume);
  };
  /** Telhado de quatro águas: do beiral (`w` × `d`) à cumeeira de comprimento `cume`; `bojo` < 0 afunda a água (telha oriental). */
  const quatroAguas = (w: number, d: number, y: number, rise: number, cume: number, color: Col, o: { x?: number; z?: number; bojo?: number; canto?: number; topo?: number } = {}) => {
    const { x = 0, z = 0, bojo = 0, canto = 0, topo = 0.003 } = o;
    const anel = (yy: number, hw: number, hd: number, up: number): V3[] => [[x + hw, yy + up, z - hd], [x + hw, yy, z], [x + hw, yy + up, z + hd], [x, yy, z + hd], [x - hw, yy + up, z + hd], [x - hw, yy, z], [x - hw, yy + up, z - hd], [x, yy, z - hd]];
    const hw = w / 2, hd = d / 2, tw = Math.max(topo, cume / 2);
    const mid = (k: number, up: number) => anel(y + rise * (k + bojo * 4 * k * (1 - k)), hw + (tw - hw) * k, hd + (topo - hd) * k, up);
    const rings = [anel(y - 0.006, hw - 0.004, hd - 0.004, canto), mid(0, canto)];
    if (!far && (bojo || canto)) rings.push(mid(0.25, canto * 0.4), mid(0.6, canto * 0.06));
    rings.push(mid(1, 0));
    add(loft(rings, [true, true]), color, { grad: [0.8, 1.12, y - 0.004, y + rise], ...(bojo && !far ? { soft: 34 } : {}) });
  };
  /** Coluna ou esteio redondo, com base e capitel lisos. */
  const coluna = (x: number, z: number, y: number, h: number, r: number, color: Col, capitel?: Col) => {
    add(P.cyl(r * 0.86, r, h, far ? 4 : 7, x, y, z), color, far ? {} : { soft: 60 });
    if (far) return;
    add(P.cyl(r * 1.35, r * 1.5, r * 0.9, 7, x, y, z), capitel ?? color);
    add(P.cyl(r * 1.6, r * 1.1, r * 1.1, 7, x, y + h - r * 1.1, z), capitel ?? color);
  };
  /** Ripa entre dois pontos. */
  const ripa = (a: V3, b: V3, t: number, color: Col, extra: Partial<SPart> = {}) => add(P.strut(a, b, t), color, extra);
  /** Degraus que descem para +z, do piso `y` ao chão. */
  const degraus = (x: number, z: number, y: number, w: number, n: number, color: Col) => {
    for (let k = 0; k < n; k++) box(w, y * (1 - k / n), 0.011, x, 0, z + 0.0055 + k * 0.011, tone(color, 0.9 + k * 0.05));
  };

  // --- Água e enfeites
  /** Fio ou repuxo d'água parado no ar: do alto `a` cai em arco até `b`. */
  const fio = (a: V3, b: V3, r = 0.0022, alto = 0.012) => add(tube([a, [a[0] + (b[0] - a[0]) * 0.35, a[1] + alto, a[2] + (b[2] - a[2]) * 0.35], [a[0] + (b[0] - a[0]) * 0.75, (a[1] + b[1]) / 2 + alto * 0.6, a[2] + (b[2] - a[2]) * 0.75], b], r, r * 1.3, far ? 3 : 4), '#dff1f6');
  /** Vaso de planta, com a copa redonda de folha e, se houver, os frutos ou as flores. */
  const vaso = (x: number, z: number, r: number, barro: Col, folha: Col, fruto?: Col, haste = 0, y = 0) => {
    add(lathe([[r * 0.62, y], [r, y + r * 1.25], [r * 1.12, y + r * 1.3], [r * 1.12, y + r * 1.55], [0, y + r * 1.5]], far ? 5 : 8, x, z), barro);
    if (haste) add(P.cyl(r * 0.16, r * 0.2, haste, 4, x, y + r * 1.4, z), '#6b5138');
    moita(x, z, r * (haste ? 1.35 : 1.15), folha, fruto, r * 1.2, y + r * 1.3 + haste, Math.abs(x * 31 + z * 17) * 10);
  };
  /** Cerca de estacas ou varas ao longo de um caminho. */
  const cerca = (path: V2[], h: number, passo: number, color: Col, o: { t?: number; travessas?: number[]; ponta?: boolean } = {}) => {
    const { t = 0.0032, travessas = [0.3, 0.75] } = o;
    for (let k = 0; k + 1 < path.length; k++) {
      const [ax, az] = path[k], [bx, bz] = path[k + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / (passo * (far ? 2.5 : 1))));
      for (const f of travessas) ripa([ax, h * f, az], [bx, h * f, bz], t * 0.8, color);
      for (let i = 0; i <= n; i++) {
        const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
        add(o.ponta && !far ? loft([[[x + t, 0, z], [x, 0, z + t], [x - t, 0, z], [x, 0, z - t]], [[x + t, h * 0.86, z], [x, h * 0.86, z + t], [x - t, h * 0.86, z], [x, h * 0.86, z - t]], [[x, h, z], [x, h, z], [x, h, z], [x, h, z]]], [false, false]) : P.box(t * 1.3, h, t * 1.3, x, 0, z), color);
      }
    }
  };
  return { P, far, parts, add, em, box, laje, correr, seco, sebe, muro, pedra, beira, moita, flores, grade, passos, parede, placa, arco, janela, porta, duasAguas, quatroAguas, coluna, ripa, degraus, fio, vaso, cerca, tone, jit };
}

/** Monta o kit de um jardim. */
export function montar(P: Prims, j: Jardim, far = false): THREE.BufferGeometry {
  const o = oficina(P, far);
  j.kit(o);
  return sculpt(P, o.parts);
}
