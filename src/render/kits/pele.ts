import * as THREE from 'three/webgpu';

// Pele contínua: o corpo do bicho a um palmo do olho (passeio na rua). Tronco, pescoço e patas são gomos de seção elíptica que se fundem uns
// nos outros, e a superfície da soma sai numa malha só, sem emenda no ombro nem na garupa: assim a pata gira e a pele acompanha.

/** Um gomo: do ponto `a` ao `b`, com meia largura (em z) e meia altura em cada ponta. */
interface Gomo { a: number[]; b: number[] }
/** A pele pronta: triângulos soltos e o gomo mais perto de cada vértice. */
export interface Malha { geo: THREE.BufferGeometry; group: Uint8Array }

export class Pele {
  /** Cada corpo é uma fila de gomos: entre eles vale o mais perto, e só o corpo inteiro se funde nos outros (fundidos um a um, faziam anéis). */
  private bodies: { gomos: Gomo[]; group: number; melt: number }[] = [];

  /** Corpo ao longo de um caminho `[x, y, z, meia largura, meia altura]`; `melt` = quanto ele se funde no que já está lá. */
  path(pts: number[][], group: number, melt: number) {
    if (pts.length === 1) pts = [pts[0], pts[0].map((v, i) => (i === 0 ? v + 0.01 : v))];
    this.bodies.push({ gomos: pts.slice(1).map((b, i) => ({ a: pts[i], b })), group, melt });
    return this;
  }

  /**
   * A superfície, em triângulos soltos: `cell` = tamanho da malha, `rough` = quanto a pele sai em cada ponto (a lã). Devolve também o grupo do
   * gomo mais perto de cada vértice. Em fatias (`slices.ts`).
   */
  *mesh(cell: number, rough?: (x: number, y: number, z: number, group: number) => number): Generator<void, Malha> {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const { gomos } of this.bodies) for (const g of gomos) for (const p of [g.a, g.b]) for (let k = 0; k < 3; k++) {
      const r = Math.max(p[3], p[4]) + cell * 2.5;
      lo[k] = Math.min(lo[k], p[k] - r);
      hi[k] = Math.max(hi[k], p[k] + r);
    }
    const n = lo.map((v, k) => Math.ceil((hi[k] - v) / cell) + 1), [nx, ny, nz] = n, N = nx * ny * nz;
    const field = new Float32Array(N).fill(1e3), near = new Float32Array(N).fill(1e3), who = new Uint8Array(N), own = new Float32Array(N).fill(1e3);
    for (const { gomos, group, melt } of this.bodies) {
     yield;
     const seen: number[] = [];
     for (const { a, b } of gomos) {
      const r = Math.max(a[3], a[4], b[3], b[4]) + melt + cell * 1.8;
      const from = [0, 1, 2].map((k) => Math.max(0, Math.floor((Math.min(a[k], b[k]) - r - lo[k]) / cell)));
      const to = [0, 1, 2].map((k) => Math.min(n[k] - 1, Math.ceil((Math.max(a[k], b[k]) + r - lo[k]) / cell)));
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1e-3, ux = dx / L, uy = dy / L, uz = dz / L;
      for (let k = from[2]; k <= to[2]; k++) for (let j = from[1]; j <= to[1]; j++) for (let i = from[0]; i <= to[0]; i++) {
        const px = lo[0] + i * cell - a[0], py = lo[1] + j * cell - a[1], pz = lo[2] + k * cell - a[2];
        const along = px * ux + py * uy + pz * uz, t = Math.min(1, Math.max(0, along / L)), over = along - t * L;
        const w = a[3] + (b[3] - a[3]) * t, h = a[4] + (b[4] - a[4]) * t;
        const ox = px - along * ux, oy = py - along * uy, oz = pz - along * uz, up = ox * ox + oy * oy, m = Math.min(w, h);
        const q = Math.sqrt((oz * oz) / (w * w) + up / (h * h) + (over * over) / (m * m));
        // Perto da superfície a conta vale como distância; a raiz corrige o achatado.
        const d = (q - 1) * (q > 1e-4 ? Math.sqrt(oz * oz + up + over * over) / q : m), at = i + nx * (j + ny * k);
        if (own[at] > 900) seen.push(at);
        if (d < own[at]) own[at] = d;
      }
     }
     for (const at of seen) {
        const d = own[at], was = field[at];
        own[at] = 1e3;
        if (d < near[at]) near[at] = d, (who[at] = group);
        const mix = was > 900 ? 0 : Math.max(0, melt - Math.abs(d - was)) / melt;
        field[at] = Math.min(d, was) - mix * mix * melt * 0.25;
     }
    }
    if (rough) for (let k = 0, at = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, at++) if (Math.abs(field[at]) < cell * 3) field[at] -= rough(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell, who[at]);

    // Um vértice por célula que a superfície corta, na média dos cortes das arestas dela; um quadrado por aresta cortada.
    const slot = new Int32Array(N).fill(-1), V: number[] = [], G: number[] = [];
    const step = [1, nx, nx * ny];
    for (let k = 0; k + 1 < nz; k++, yield) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
      const o = i + nx * (j + ny * k);
      let cuts = 0, x = 0, y = 0, z = 0, inside = 0;
      for (let c = 0; c < 8; c++) if (field[o + (c & 1) + ((c >> 1) & 1) * nx + (c >> 2) * step[2]] < 0) inside++;
      if (!inside || inside === 8) continue;
      for (let c = 0; c < 8; c++) for (let e = 0; e < 3; e++) {
        if (c & (1 << e)) continue;
        const p = o + (c & 1) + ((c >> 1) & 1) * nx + (c >> 2) * step[2], f0 = field[p], f1 = field[p + step[e]];
        if (f0 < 0 === f1 < 0) continue;
        const t = f0 / (f0 - f1);
        x += (c & 1) + (e === 0 ? t : 0);
        y += ((c >> 1) & 1) + (e === 1 ? t : 0);
        z += (c >> 2) + (e === 2 ? t : 0);
        cuts++;
      }
      slot[o] = V.length / 3;
      V.push(lo[0] + (i + x / cuts) * cell, lo[1] + (j + y / cuts) * cell, lo[2] + (k + z / cuts) * cell);
      G.push(who[o]);
    }
    const tri: number[] = [];
    for (let k = 1; k + 1 < nz; k++, yield) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) {
      const o = i + nx * (j + ny * k), f0 = field[o];
      for (let e = 0; e < 3; e++) {
        const f1 = field[o + step[e]];
        if (f0 < 0 === f1 < 0) continue;
        const u = step[(e + 1) % 3], v = step[(e + 2) % 3], a = slot[o - u - v], b = slot[o - v], c = slot[o], d = slot[o - u];
        if (f0 < 0) tri.push(a, b, c, a, c, d);
        else tri.push(a, c, b, a, d, c);
      }
    }
    const pos = new Float32Array(tri.length * 3), group = new Uint8Array(tri.length);
    for (let i = 0; i < tri.length; i++) {
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = V[tri[i] * 3 + k];
      group[i] = G[tri[i]];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geo, group };
  }
}

/** Curva de 0 (em `a`) a 1 (em `b`), macia nas duas pontas. */
export const ramp = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
