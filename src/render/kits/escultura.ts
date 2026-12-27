import * as THREE from 'three/webgpu';
import { finish } from '../slices';
import type { KPart, Prims } from './inverno';

// Ferramentas de escultura dos kits de segredo: formas curvas no lugar de caixas. Tudo sai como triângulos soltos só
// de posição, que é o que o `kit()` do lib.ts espera. `sculpt` monta o kit e dá normais suaves às partes marcadas
// (`soft` = ângulo de vinco em graus): a quina mais fechada que o vinco continua viva, o resto arredonda. O kit
// esculpido usa o material `reliefSoft` (normais do vértice), escolhido em `Lib.material` pela lista `SCULPTED`.

export type V3 = [number, number, number];

/** Parte de um kit esculpido: `soft` liga as normais suaves, com o ângulo de vinco em graus. */
export type SPart = KPart & { soft?: number };

const geoOf = (v: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  return g;
};

/** Vira todos os triângulos quando o volume com sinal (em torno do centro) sai negativo: as faces ficam para fora. */
function outward(v: number[]) {
  const n = v.length / 3;
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < n; i++) { cx += v[i * 3]; cy += v[i * 3 + 1]; cz += v[i * 3 + 2]; }
  cx /= n; cy /= n; cz /= n;
  let vol = 0;
  for (let i = 0; i < v.length; i += 9) {
    const ax = v[i] - cx, ay = v[i + 1] - cy, az = v[i + 2] - cz;
    const bx = v[i + 3] - cx, by = v[i + 4] - cy, bz = v[i + 5] - cz;
    const dx = v[i + 6] - cx, dy = v[i + 7] - cy, dz = v[i + 8] - cz;
    vol += ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx);
  }
  if (vol < 0) for (let i = 0; i < v.length; i += 9) for (let k = 0; k < 3; k++) { const t = v[i + 3 + k]; v[i + 3 + k] = v[i + 6 + k]; v[i + 6 + k] = t; }
  return v;
}

/**
 * Pele esticada entre anéis de mesmo número de pontos (corpos, troncos, vasos). `caps` fecha o primeiro e o último
 * anel com um leque. Triângulos sem área (anel recolhido a um ponto) não entram.
 */
export function loft(rings: V3[][], caps: [boolean, boolean] = [true, true]): THREE.BufferGeometry {
  const v: number[] = [];
  const tri = (a: V3, b: V3, c: V3) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    if (nx * nx + ny * ny + nz * nz > 1e-20) v.push(...a, ...b, ...c);
  };
  for (let i = 0; i + 1 < rings.length; i++) {
    const A = rings[i], B = rings[i + 1], n = A.length;
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n;
      tri(A[k], A[k2], B[k2]);
      tri(A[k], B[k2], B[k]);
    }
  }
  const cap = (R: V3[], flip: boolean) => {
    const c: V3 = [0, 0, 0];
    for (const p of R) { c[0] += p[0] / R.length; c[1] += p[1] / R.length; c[2] += p[2] / R.length; }
    for (let k = 0; k < R.length; k++) {
      const k2 = (k + 1) % R.length;
      if (flip) tri(c, R[k2], R[k]); else tri(c, R[k], R[k2]);
    }
  };
  if (caps[0]) cap(rings[0], true);
  if (caps[1]) cap(rings[rings.length - 1], false);
  return geoOf(outward(v));
}

/**
 * Anel superelíptico: centro + u·c(θ) + v·s(θ). `p` = 2 é a elipse; maior que isso, o anel fica mais quadrado
 * (4 = almofada, 8 = quase retângulo de cantos redondos).
 */
export function ring(c: V3, u: V3, v: V3, n: number, p = 2, phase = 0): V3[] {
  const out: V3[] = [];
  for (let k = 0; k < n; k++) {
    const t = phase + (k / n) * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t);
    const a = Math.sign(cs) * Math.abs(cs) ** (2 / p), b = Math.sign(sn) * Math.abs(sn) ** (2 / p);
    out.push([c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, c[2] + u[2] * a + v[2] * b]);
  }
  return out;
}

/** Seção de um corpo que corre em x: de `y0` a `y1`, meia largura `hw` em z, centrada em `z`. */
export const secX = (x: number, y0: number, y1: number, hw: number, n = 10, p = 2.4, z = 0): V3[] =>
  ring([x, (y0 + y1) / 2, z], [0, 0, hw], [0, (y1 - y0) / 2, 0], n, p);

/** Anel horizontal na altura `y`: meias medidas `rx` e `rz`, centro em (`x`, `z`). */
export const secY = (y: number, rx: number, rz: number, n = 10, p = 2, x = 0, z = 0): V3[] =>
  ring([x, y, z], [rx, 0, 0], [0, 0, rz], n, p);

/** Achata o anel num piso: nenhum ponto fica abaixo de `y` (a barriga de quem está deitado). */
export const floorAt = (r: V3[], y: number): V3[] => r.map(([x, py, z]) => [x, Math.max(py, y), z]);

/** Curva suave (Catmull-Rom) por poucos pontos de controle, em `n` trechos. */
export function curve(pts: V3[], n: number): V3[] {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  return c.getPoints(n).map((p) => [p.x, p.y, p.z]);
}

/**
 * Corpo ao longo de um caminho com a seção que muda: `sec(t)` dá as meias medidas [lado, alto] em cada ponto, com `t`
 * de 0 (começo) a 1 (fim). O "alto" segue a normal levada ao longo do caminho, que começa para cima (peixes, troncos
 * achatados, a cumeeira de um torii). `p` é o expoente do anel (2 = elipse).
 */
export function sweep(path: V3[], sec: (t: number) => [number, number], seg = 8, p = 2, caps: [boolean, boolean] = [true, true]): THREE.BufferGeometry {
  const P = path.map((q) => new THREE.Vector3(...q));
  const tan = (i: number) => P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize();
  const t0 = tan(0);
  const nrm = Math.abs(t0.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const rings: V3[][] = [];
  for (let i = 0; i < P.length; i++) {
    const t = tan(i);
    // Transporte paralelo: a normal anterior deitada no plano do anel novo, para o corpo não torcer.
    nrm.sub(t.clone().multiplyScalar(nrm.dot(t))).normalize();
    const b = t.clone().cross(nrm);
    const [w, h] = sec(i / Math.max(1, P.length - 1));
    rings.push(ring([P[i].x, P[i].y, P[i].z], [nrm.x * h, nrm.y * h, nrm.z * h], [b.x * w, b.y * w, b.z * w], seg, p));
  }
  return loft(rings, caps);
}

/** Tubo ao longo de um caminho, de raio `r0` no começo a `r1` no fim (galhos, raízes, caudas). */
export function tube(path: V3[], r0: number, r1 = r0, seg = 6, caps: [boolean, boolean] = [true, true]): THREE.BufferGeometry {
  return sweep(path, (t) => { const r = r0 + (r1 - r0) * t; return [r, r]; }, seg, 2, caps);
}

/**
 * Fatia de um sólido de revolução: o perfil [raio, altura] gira só de `a0` a `a1` (radianos, em torno do eixo vertical,
 * 0 = +x). `caps` fecha as duas faces do corte. Com o perfil começando e acabando no eixo (raio 0) sai um sólido
 * fechado: a roda de queijo com a fatia tirada, a própria fatia, a folha de nenúfar com o seu rasgo.
 */
export function wedge(profile: [number, number][], seg: number, a0: number, a1: number, caps: [boolean, boolean] = [true, true]): THREE.BufferGeometry {
  const rings: V3[][] = [];
  for (let k = 0; k <= seg; k++) {
    const a = a0 + ((a1 - a0) * k) / seg, c = Math.cos(a), sn = Math.sin(a);
    rings.push(profile.map(([r, y]) => [r * c, y, r * sn] as V3));
  }
  return loft(rings, caps);
}

/** Sólido de revolução em torno de um eixo vertical: perfil de pares [raio, altura], de baixo para cima. */
export function lathe(profile: [number, number][], seg: number, x = 0, z = 0): THREE.BufferGeometry {
  return loft(profile.map(([r, y]) => secY(y, r, r, seg, 2, x, z)), [profile[0][0] > 1e-6, profile[profile.length - 1][0] > 1e-6]);
}

/** Bloco de pedra de quinas chanfradas: `b` é o chanfro. A base fica em `y`. */
export function block(w: number, h: number, d: number, b: number, x = 0, y = 0, z = 0): THREE.BufferGeometry {
  const rect = (yy: number, inset: number): V3[] => {
    const hw = w / 2 - inset, hd = d / 2 - inset, c = Math.min(b, hw, hd);
    return [[hw - c, yy, -hd], [hw, yy, -hd + c], [hw, yy, hd - c], [hw - c, yy, hd], [-hw + c, yy, hd], [-hw, yy, hd - c], [-hw, yy, -hd + c], [-hw + c, yy, -hd]].map(([px, py, pz]) => [px + x, py, pz + z] as V3);
  };
  const e = Math.min(b, h / 2);
  return loft([rect(y, e), rect(y + e, 0), rect(y + h - e, 0), rect(y + h, e)]);
}

/** Triângulos (ou cantos) por fatia de `softenJob`. */
const PIECE = 500;
/** Normais suaves num trecho de vértices de uma geometria de triângulos soltos, com vinco em `deg` graus. */
function soften(g: THREE.BufferGeometry, from: number, count: number, deg: number) {
  finish(softenJob(g, from, count, deg));
}
/** Vértices por fatia das contas corridas (normais, escala): múltiplo de 3, para não partir um triângulo. */
export const RUN = 6000;
/** As normais de uma malha sem índice, trecho por trecho: as contas do three sobre uma janela do mesmo vetor. */
export function* normalsJob(pos: Float32Array): Generator<void, Float32Array> {
  const nor = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += RUN * 3) {
    yield;
    const part = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos.subarray(i, i + RUN * 3), 3));
    part.computeVertexNormals();
    nor.set(part.attributes.normal.array, i);
  }
  return nor;
}

/** O mesmo, em fatias (`slices.ts`). */
export function* softenJob(g: THREE.BufferGeometry, from: number, count: number, deg: number): Generator<void> {
  const pos = g.attributes.position.array, nor = g.attributes.normal.array;
  const faces = count / 3, fn = new Float32Array(faces * 3), w = new Float32Array(count);
  // Os cantos no mesmo ponto, numa tabela de dispersão com a fila de cada ponto em `next`, na ordem dos triângulos (a soma depende dela).
  let bits = 4;
  while (1 << bits < count * 1.5) bits++;
  const mask = (1 << bits) - 1, table = new Int32Array(mask + 1).fill(-1), at = new Int32Array(count * 3);
  const next = new Int32Array(count).fill(-1), last = new Int32Array(count), firsts: number[] = [];
  const angle = (d: number) => Math.acos(d < -1 ? -1 : d > 1 ? 1 : d);
  for (let f = 0; f < faces; f++) {
    if (f % PIECE === PIECE - 1) yield;
    const o = (from + f * 3) * 3;
    // As três arestas; a volta de cada uma é a mesma com o sinal trocado.
    let ux = pos[o + 3] - pos[o], uy = pos[o + 4] - pos[o + 1], uz = pos[o + 5] - pos[o + 2];
    let vx = pos[o + 6] - pos[o + 3], vy = pos[o + 7] - pos[o + 4], vz = pos[o + 8] - pos[o + 5];
    let tx = pos[o + 6] - pos[o], ty = pos[o + 7] - pos[o + 1], tz = pos[o + 8] - pos[o + 2];
    const nx = uy * tz - uz * ty, ny = uz * tx - ux * tz, nz = ux * ty - uy * tx, n = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    fn[f * 3] = nx * n; fn[f * 3 + 1] = ny * n; fn[f * 3 + 2] = nz * n;
    // Peso de cada canto: o ângulo do triângulo nele (lascas compridas não puxam a normal).
    const u = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1), v = 1 / (Math.sqrt(vx * vx + vy * vy + vz * vz) || 1), t = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1);
    ux *= u; uy *= u; uz *= u; vx *= v; vy *= v; vz *= v; tx *= t; ty *= t; tz *= t;
    w[f * 3] = angle(ux * tx + uy * ty + uz * tz);
    w[f * 3 + 1] = angle(-(vx * ux + vy * uy + vz * uz));
    w[f * 3 + 2] = angle(tx * vx + ty * vy + tz * vz);
    for (let i = f * 3; i < f * 3 + 3; i++) {
      const p = (from + i) * 3, x = (at[i * 3] = Math.round(pos[p] * 2e4)), y = (at[i * 3 + 1] = Math.round(pos[p + 1] * 2e4)), z = (at[i * 3 + 2] = Math.round(pos[p + 2] * 2e4));
      let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0;
      h = (h ^ (h >>> 15)) & mask;
      for (let j; ; h = (h + 1) & mask) {
        if ((j = table[h]) < 0) {
          table[h] = last[i] = i;
          firsts.push(i);
          break;
        }
        if (at[j * 3] !== x || at[j * 3 + 1] !== y || at[j * 3 + 2] !== z) continue;
        next[last[j]] = i;
        last[j] = i;
        break;
      }
    }
  }
  const cosT = Math.cos((deg * Math.PI) / 180);
  let done = 0;
  for (const first of firsts) {
    if (++done % PIECE === 0) yield;
    for (let i = first; i >= 0; i = next[i]) {
      const f = (i - (i % 3)), fx = fn[f], fy = fn[f + 1], fz = fn[f + 2];
      let x = 0, y = 0, z = 0;
      for (let j = first; j >= 0; j = next[j]) {
        const h = j - (j % 3), hx = fn[h], hy = fn[h + 1], hz = fn[h + 2];
        if (fx * hx + fy * hy + fz * hz < cosT) continue;
        x += hx * w[j]; y += hy * w[j]; z += hz * w[j];
      }
      const l = Math.hypot(x, y, z) || 1, o = (from + i) * 3;
      nor[o] = x / l; nor[o + 1] = y / l; nor[o + 2] = z / l;
    }
  }
}

/** Monta o kit e arredonda as partes com `soft`. As outras ficam de faces planas, como os kits de sempre. */
export function sculpt(P: Prims, parts: SPart[]): THREE.BufferGeometry {
  const ps = parts.map((p) => ({ ...p, geo: p.geo.index ? p.geo.toNonIndexed() : p.geo }));
  const g = P.kit(ps);
  let off = 0;
  if (ps.reduce((n, p) => n + p.geo.attributes.position.count, 0) !== g.attributes.position.count) return g;
  for (const p of ps) {
    const n = p.geo.attributes.position.count;
    if (p.soft) soften(g, off, n, p.soft);
    off += n;
  }
  return g;
}
