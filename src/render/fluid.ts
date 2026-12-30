// Encaixe fluido (`?fluido`): o hexágono continua sendo a lógica, mas o desenho dele se dissolve. O chão, a água, a queda e a
// decoração de cada peça são deslocados no plano por UMA função só das coordenadas do mundo (soma de ondas). Duas peças vizinhas
// leem a mesma função na divisa, então a emenda continua fechada, e a costa deixa de ser seis retas. Sem three.js: só contas.
import { edgeMid, INR } from '../core/hex';
import { mulberry32 } from '../core/rng';
import { skirtLow } from './mound';
import { CHIM } from './chimneys';
import type { Deco, TileBuild } from './tileBuilder';

/** Amplitude do deslocamento (unidades do mundo). O gradiente máximo fica abaixo de 1 (a malha não dobra sobre si). */
export const FLUID_AMP = 0.3;

/** Ondas: [peso, kx, kz] do deslocamento em x e em z (comprimentos de onda de ~1,4 a ~3,8). */
const WX: ReadonlyArray<readonly [number, number, number]> = [[0.55, 0.92, 1.37], [0.3, 2.1, -1.6], [0.15, 2.2, 3.9]];
const WZ: ReadonlyArray<readonly [number, number, number]> = [[0.55, 1.31, -0.95], [0.3, 1.7, 2.2], [0.15, 4.1, -2.0]];

const INV_D: [number, number] = [0, 0];

export class Warp {
  private readonly px: number[];
  private readonly pz: number[];
  constructor(seed: number, readonly amp = FLUID_AMP) {
    const rng = mulberry32((seed ^ 0x51d1f) >>> 0);
    this.px = WX.map(() => rng() * Math.PI * 2);
    this.pz = WZ.map(() => rng() * Math.PI * 2);
  }

  /** Deslocamento (dx, dz) do ponto (x, z) do mundo, gravado em `out`. */
  at(x: number, z: number, out: [number, number] = [0, 0]): [number, number] {
    let dx = 0, dz = 0;
    for (let i = 0; i < WX.length; i++) {
      dx += WX[i][0] * Math.sin(WX[i][1] * x + WX[i][2] * z + this.px[i]);
      dz += WZ[i][0] * Math.sin(WZ[i][1] * x + WZ[i][2] * z + this.pz[i]);
    }
    out[0] = dx * this.amp;
    out[1] = dz * this.amp;
    return out;
  }

  /** Inverso aproximado: o ponto do mundo "sem deslocamento" que cai em (x, z) (ponto fixo; o gradiente é < 1). */
  inverse(x: number, z: number, steps = 4, out?: [number, number]): [number, number] {
    let qx = x, qz = z;
    for (let i = 0; i < steps; i++) {
      this.at(qx, qz, INV_D);
      qx = x - INV_D[0];
      qz = z - INV_D[1];
    }
    if (out) {
      out[0] = qx;
      out[1] = qz;
      return out;
    }
    return [qx, qz];
  }
}

/** Lugar da serra na peça deslocada: quanto o centro anda (local) e a escala em volta do pé dele. */
interface CragPlace { dx: number; dz: number; k: number; x: number; y: number; z: number }

/**
 * A rocha é um kit só e não se dobra com o chão. Ela anda com o centro dela e, onde passaria da borda deslocada (pairando sobre a costa ou
 * sobre a vizinha mais baixa), recua para dentro da peça e, se ainda não couber, encolhe um pouco.
 */
function placeCrag(crag: NonNullable<TileBuild['crag']>, e: ArrayLike<number>, w: Warp, dx: number, dz: number): CragPlace {
  const [x, y, z] = crag.anchor, at: CragPlace = { dx, dz, k: 1, x, y, z };
  for (let step = 0; step < 48; step++) {
    let worst = EDGE_GAP - 1e-3, nx = 0, nz = 0;
    for (let i = 0; i < crag.outline.length; i += 2) {
      const lx = x + at.dx + (crag.outline[i] - x) * at.k, lz = z + at.dz + (crag.outline[i + 1] - z) * at.k;
      // De que ponto da peça sem deslocamento sai este, e a que distância da borda ele fica.
      const [ux, uz] = w.inverse(e[0] * lx + e[8] * lz + e[12], e[2] * lx + e[10] * lz + e[14]);
      const vx = ux - e[12], vz = uz - e[14], px = e[0] * vx + e[2] * vz, pz = e[8] * vx + e[10] * vz;
      for (const [mx, mz] of MIDS) {
        const gap = INR - (px * mx + pz * mz) / INR;
        if (gap < worst) (worst = gap), (nx = mx / INR), (nz = mz / INR);
      }
    }
    if (!nx && !nz) break;
    at.dx -= nx * (EDGE_GAP - worst);
    at.dz -= nz * (EDGE_GAP - worst);
    // Uns passos só recuando; se dois lados a empurram um contra o outro, ela encolhe.
    if (step > 5) at.k *= 0.985;
  }
  return at;
}
/** Folga entre a rocha e a borda da peça deslocada. */
const EDGE_GAP = 0.012;
const MIDS = [0, 1, 2, 3, 4, 5].map(edgeMid);

/** Refaz a saia da serra na peça já deslocada: a beira de cima acompanha a rocha e o pé desce até o chão que ficou debaixo. */
function skirtCrag(b: TileBuild, pos: Float32Array, [from, to]: readonly [number, number], at: CragPlace) {
  const tx = (v: number) => at.x + at.dx + (v - at.x) * at.k, ty = (v: number) => at.y + (v - at.y) * at.k, tz = (v: number) => at.z + at.dz + (v - at.z) * at.k;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let k = from; k < to; k += 3) {
    const x = tx(b.pos[k]), z = tz(b.pos[k + 2]);
    x0 = Math.min(x0, x), x1 = Math.max(x1, x), z0 = Math.min(z0, z), z1 = Math.max(z1, z);
  }
  let bottom = Infinity;
  for (let k = 1; k < b.groundEnd; k += 3) bottom = Math.min(bottom, pos[k]);
  // Só as faces do chão e do sopé debaixo da rocha.
  const faces: number[] = [];
  for (const [i0, i1] of [[0, b.groundEnd], b.mound ?? [0, 0]]) for (let k = i0; k < i1; k += 9) {
    if (Math.max(pos[k], pos[k + 3], pos[k + 6]) < x0 || Math.min(pos[k], pos[k + 3], pos[k + 6]) > x1) continue;
    if (Math.max(pos[k + 2], pos[k + 5], pos[k + 8]) < z0 || Math.min(pos[k + 2], pos[k + 5], pos[k + 8]) > z1) continue;
    faces.push(k);
  }
  const ground = (x: number, z: number) => {
    let top = -Infinity;
    for (const k of faces) {
      const cx = pos[k + 6], cz = pos[k + 8], ax = pos[k] - cx, az = pos[k + 2] - cz, bx = pos[k + 3] - cx, bz = pos[k + 5] - cz, det = ax * bz - bx * az;
      if (Math.abs(det) < 1e-9) continue;
      const u = ((x - cx) * bz - bx * (z - cz)) / det, v = (ax * (z - cz) - (x - cx) * az) / det;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) top = Math.max(top, u * pos[k + 1] + v * pos[k + 4] + (1 - u - v) * pos[k + 7]);
    }
    return top;
  };
  const floor = bottom + 0.03;
  const foot = (x: number, y: number, z: number) => {
    const g = ground(x, z);
    return { bare: y > g - 0.02, low: g > -Infinity ? skirtLow(y, g, floor) : Math.min(y, floor) };
  };
  // Por aresta, na ordem em que o `buildTile` as grava: A, pé de B, B; A, pé de A, pé de B.
  for (let k = from; k < to; k += 18) {
    const ax = tx(b.pos[k]), ay = ty(b.pos[k + 1]), az = tz(b.pos[k + 2]), bx = tx(b.pos[k + 6]), by = ty(b.pos[k + 7]), bz = tz(b.pos[k + 8]);
    const a = foot(ax, ay, az), c = foot(bx, by, bz), bare = a.bare || c.bare, la = bare ? a.low : ay, lb = bare ? c.low : by;
    pos.set([ax, ay, az, bx, lb, bz, bx, by, bz, ax, ay, az, ax, la, az, bx, lb, bz], k);
  }
}

const done = new WeakSet<object>();
/** A peça já passou por `warpBuild` (a peça viva já vem deslocada; o `bake` não desloca duas vezes). */
export const isWarped = (b: TileBuild) => done.has(b);

/**
 * A peça pronta com o deslocamento aplicado, para a peça pousada pela matriz `e` (elementos da matriz de giro em y e posição).
 * Devolve uma cópia rasa: só os vetores de posição e a decoração mudam; cores, correnteza e o resto são os mesmos objetos.
 */
export function warpBuild(b: TileBuild, e: ArrayLike<number>, w: Warp): TileBuild {
  const d: [number, number] = [0, 0];
  /** Desloca um ponto local (x, z): o deslocamento do mundo volta para o local pela transposta do giro. */
  const shift = (x: number, z: number): [number, number] => {
    w.at(e[0] * x + e[8] * z + e[12], e[2] * x + e[10] * z + e[14], d);
    return [e[0] * d[0] + e[2] * d[1], e[8] * d[0] + e[10] * d[1]];
  };
  const pts = (src: Float32Array, out = new Float32Array(src.length), start = 0, end = src.length): Float32Array => {
    for (let i = start; i < end; i += 3) {
      const [sx, sz] = shift(src[i], src[i + 2]);
      out[i] = src[i] + sx;
      out[i + 1] = src[i + 1];
      out[i + 2] = src[i + 2] + sz;
    }
    return out;
  };
  const pos = new Float32Array(b.pos.length);
  if (b.terraceStart !== undefined && b.terracePatches?.length) {
    pts(b.pos, pos, 0, b.terraceStart);
    pts(b.pos, pos, b.groundEnd);
    for (let i = 0; i < b.terracePatches.length; i++) {
      const { offset, source: [[x, , z], [bx, , bz], [cx, , cz]] } = b.terracePatches[i];
      const a = shift(Math.fround(x), Math.fround(z)), u = shift(Math.fround(bx), Math.fround(bz)), v = shift(Math.fround(cx), Math.fround(cz));
      const ux = bx - x, uz = bz - z, vx = cx - x, vz = cz - z;
      const det = ux * vz - uz * vx;
      const from = b.terraceStart + offset, end = b.terracePatches[i + 1] ? b.terraceStart + b.terracePatches[i + 1].offset : b.groundEnd;
      // Os cortes herdam o deslocamento do triângulo original. Uma aresta recortada continua encostada na vizinha sem corte.
      for (let j = from; j < end; j += 3) {
        const dx = b.pos[j] - x, dz = b.pos[j + 2] - z;
        const s = (dx * vz - dz * vx) / det, t = (ux * dz - uz * dx) / det;
        pos[j] = b.pos[j] + a[0] + (u[0] - a[0]) * s + (v[0] - a[0]) * t;
        pos[j + 1] = b.pos[j + 1];
        pos[j + 2] = b.pos[j + 2] + a[1] + (u[1] - a[1]) * s + (v[1] - a[1]) * t;
      }
    }
  } else pts(b.pos, pos);
  const crag = b.crag && placeCrag(b.crag, e, w, ...shift(b.crag.anchor[0], b.crag.anchor[2]));
  if (crag) skirtCrag(b, pos, b.crag!.span, crag);
  /** O que está na serra (ela mesma, as plantas das prateleiras, o marco e a trilha da cordada) acompanha a rocha. */
  const onCrag = (x: number, y: number, z: number, c: CragPlace) => ({ x: c.x + c.dx + (x - c.x) * c.k, y: c.y + (y - c.y) * c.k, z: c.z + c.dz + (z - c.z) * c.k });
  const decos: Deco[] = b.decos.map((o) => {
    if (crag && o.key === 'peak') return { ...o, ...onCrag(o.x, o.y, o.z, crag), sx: o.sx * crag.k, sy: o.sy * crag.k, sz: o.sz * crag.k };
    if (crag && o.anchor && !o.garden) return { ...o, ...onCrag(o.x, o.y, o.z, crag) };
    const [sx, sz] = o.yard ? shift(0, 0) : shift(o.anchor?.[0] ?? o.x, o.anchor?.[1] ?? o.z);
    return { ...o, x: o.x + sx, z: o.z + sz };
  });
  const ascents = b.ascents?.map((a) => {
    const path = a.path.slice(), [sx, sz] = shift(...a.anchor);
    for (let i = 0; i < path.length; i += 4) if (path[i + 3]) {
      const p = crag ? onCrag(path[i], path[i + 1], path[i + 2], crag) : { x: path[i] + sx, y: path[i + 1], z: path[i + 2] + sz };
      path[i] = p.x, path[i + 1] = p.y, path[i + 2] = p.z;
    }
    return { ...a, path };
  });
  const chimneys = b.chimneys.slice();
  for (let i = 0; i < chimneys.length; i += CHIM) {
    const [sx, sz] = b.yardSmoke?.includes(i) ? shift(0, 0) : shift(chimneys[i], chimneys[i + 2]);
    chimneys[i] += sx;
    chimneys[i + 2] += sz;
  }
  const falls = b.falls.slice();
  for (let i = 0; i < falls.length; i += 6) {
    const [sx, sz] = shift(falls[i], falls[i + 1]);
    falls[i] += sx;
    falls[i + 1] += sz;
  }
  // O lago do jardim anda inteiro com o meio da peça, como a casa e as pedras em volta dele.
  const water = b.pond === undefined ? pts(b.water) : pts(b.water, undefined, 0, b.pond);
  if (b.pond !== undefined) {
    const [sx, sz] = shift(0, 0);
    for (let i = b.pond; i < water.length; i += 3) water[i] = b.water[i] + sx, water[i + 1] = b.water[i + 1], water[i + 2] = b.water[i + 2] + sz;
  }
  const via = b.via && { ...b.via, axis: b.via.axis.map((a) => a.map((_, i) => { const k = i & ~1; return a[i] + shift(a[k], a[k + 1])[i & 1]; })) };
  const out: TileBuild = { ...b, via, pos, water, decos, ascents, chimneys, falls, fall: { ...b.fall, pos: pts(b.fall.pos) }, foam: { ...b.foam, pos: pts(b.foam.pos) } };
  done.add(out);
  return out;
}

/**
 * O caminho de um barco ou de um trem (pontos locais da peça centrada em (cx, cz)) com o mesmo deslocamento do desenho da água e do trilho.
 * O trecho reto entre dois pontos é repartido em passos de `step` (senão cortaria a curva que o deslocamento faz); a emenda entre peças
 * continua fechada porque o deslocamento é uma função só do mundo. Os pontos voltam locais, como entraram.
 */
export function warpPath(pts: readonly (readonly [number, number])[], cx: number, cz: number, w: Warp, step = 0.1): [number, number][] {
  const d: [number, number] = [0, 0];
  const out: [number, number][] = [];
  const put = (x: number, z: number) => {
    w.at(cx + x, cz + z, d);
    out.push([x + d[0], z + d[1]]);
  };
  pts.forEach(([x, z], k) => {
    if (k) {
      const [px, pz] = pts[k - 1];
      const n = Math.max(1, Math.ceil(Math.hypot(x - px, z - pz) / step));
      for (let i = 1; i < n; i++) put(px + ((x - px) * i) / n, pz + ((z - pz) * i) / n);
    }
    put(x, z);
  });
  return out;
}
