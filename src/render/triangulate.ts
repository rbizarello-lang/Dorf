// Conta plana dos relevos em malha (`relief.ts`, `serra.ts`, `mound.ts`): o ruído de valor e a triangulação vista de cima. Sem three.js.

/** Ruído de valor determinístico em [-1, 1]. */
export function vnoise(x: number, z: number) {
  const h = (i: number, j: number) => {
    let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return (h(i, j) * (1 - su) + h(i + 1, j) * su) * (1 - sv) + (h(i, j + 1) * (1 - su) + h(i + 1, j + 1) * su) * sv;
}

/** Triangulação de Delaunay no plano (Bowyer-Watson): poucas centenas de pontos, uma vez por tema. */
export function delaunay(p: { x: number; z: number }[]): [number, number, number][] {
  const n = p.length;
  const pts = [...p, { x: -40, z: -30 }, { x: 40, z: -30 }, { x: 0, z: 50 }];
  type Tri = { i: [number, number, number]; x: number; z: number; r: number };
  const make = (a: number, b: number, c: number): Tri => {
    const A = pts[a], B = pts[b], C = pts[c];
    const d = 2 * (A.x * (B.z - C.z) + B.x * (C.z - A.z) + C.x * (A.z - B.z));
    const a2 = A.x * A.x + A.z * A.z, b2 = B.x * B.x + B.z * B.z, c2 = C.x * C.x + C.z * C.z;
    const x = (a2 * (B.z - C.z) + b2 * (C.z - A.z) + c2 * (A.z - B.z)) / d;
    const z = (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / d;
    return { i: [a, b, c], x, z, r: (A.x - x) ** 2 + (A.z - z) ** 2 };
  };
  let tris = [make(n, n + 1, n + 2)];
  for (let k = 0; k < n; k++) {
    const q = pts[k], keep: Tri[] = [], edges = new Map<string, [number, number]>();
    for (const t of tris) {
      if ((q.x - t.x) ** 2 + (q.z - t.z) ** 2 >= t.r) {
        keep.push(t);
        continue;
      }
      for (let e = 0; e < 3; e++) {
        const a = t.i[e], b = t.i[(e + 1) % 3], key = a < b ? `${a},${b}` : `${b},${a}`;
        if (edges.has(key)) edges.delete(key);
        else edges.set(key, [a, b]);
      }
    }
    for (const [a, b] of edges.values()) keep.push(make(a, b, k));
    tris = keep;
  }
  return tris.filter((t) => t.i.every((i) => i < n)).map((t) => t.i);
}
