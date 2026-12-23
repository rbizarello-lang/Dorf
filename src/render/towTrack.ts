// O caminho do cavalo na margem do canal (`core/towpath.ts` diz em que peças e de que lado; `tow.ts` é quem anda por ele). O traçado sai do
// eixo do rio e da distância à água, os mesmos nas duas peças de uma emenda, então o caminho casa na borda em qualquer ordem. Sem sorteio.
import { edgeMid, INR } from '../core/hex';

type V2 = [number, number];
/** Distância do caminho à água e meia-largura da terra batida; pontos do traçado. */
export const TRACK = { off: 0.125, half: 0.026, steps: 18 } as const;

/** O caminho nesta peça (`BuildOpts.tow`), na orientação de origem: entra pela borda `a`, sai pela `b`, na margem `side` (+1 = direita). */
export interface TowTrack {
  a: number;
  b: number;
  side: 1 | -1;
}

/**
 * O caminho de uma passagem do canal (bordas do mundo) na orientação de origem da peça. Sai sempre da borda menor para a maior: o sentido do
 * canal muda quando dois se juntam, e a mesma margem tem de dar o mesmo desenho (e a mesma assinatura do chão) nos dois.
 */
export function trackOf(a: number, b: number, side: 1 | -1, rot: number): TowTrack {
  const from = (a - rot + 6) % 6, to = (b - rot + 6) % 6;
  return from < to ? { a: from, b: to, side } : { a: to, b: from, side: side > 0 ? -1 : 1 };
}

/**
 * Traçado do caminho. `axis` = eixo do rio de `a` a `b`; `e` = distância à água; `widths` = meia-largura da água em cada borda; `room` =
 * folga até a casa mais perto (negativa dentro dela).
 */
export function towTrack({ a, b, side }: TowTrack, axis: readonly V2[], e: (x: number, z: number) => number, widths: readonly number[], room: (x: number, z: number) => number): V2[] {
  // Na borda, o ponto depende só da largura da água ali, que as duas peças dividem.
  const gate = (i: number, s: number): V2 => {
    const [mx, mz] = edgeMid(i), off = s * Math.min(0.45, widths[i] + TRACK.off);
    return [mx - (mz / INR) * off, mz + (mx / INR) * off];
  };
  const lens = [0];
  for (let i = 1; i < axis.length; i++) lens.push(lens[i - 1] + Math.hypot(axis[i][0] - axis[i - 1][0], axis[i][1] - axis[i - 1][1]));
  const n = TRACK.steps, total = lens[lens.length - 1], from = gate(a, -side), to = gate(b, side), pts: V2[] = [from];
  for (let k = 1, i = 1; k < n; k++) {
    const d = (k / n) * total;
    while (i < axis.length - 1 && lens[i] < d) i++;
    const [ax, az] = axis[i - 1], [bx, bz] = axis[i], l = lens[i] - lens[i - 1] || 1, t = (d - lens[i - 1]) / l;
    const nx = (-(bz - az) / l) * side, nz = ((bx - ax) / l) * side;
    let x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    for (let g = 0; g < 60 && e(x, z) < TRACK.off; g++) (x += nx * 0.015), (z += nz * 0.015);
    pts.push([x, z]);
  }
  pts.push(to);
  const inside = (p: V2): V2 => {
    // Não sai da peça: o hexágono encolhido de um passo.
    for (let i = 0; i < 6; i++) {
      const [mx, mz] = edgeMid(i), over = (p[0] * mx + p[1] * mz) / INR - (INR - 0.035);
      if (over > 0) p = [p[0] - (mx / INR) * over, p[1] - (mz / INR) * over];
    }
    return p;
  };
  // Alisa e devolve cada ponto à distância certa da água; a casa no caminho o empurra para a beira.
  const push = (p: V2, f: (x: number, z: number) => number, want: number): V2 => {
    const v = f(p[0], p[1]);
    if (v >= want) return p;
    const h = 0.012, gx = f(p[0] + h, p[1]) - f(p[0] - h, p[1]), gz = f(p[0], p[1] + h) - f(p[0], p[1] - h), l = Math.hypot(gx, gz);
    return l > 1e-6 ? [p[0] + (gx / l) * (want - v), p[1] + (gz / l) * (want - v)] : p;
  };
  const settle = (pts: V2[]) => {
    for (let r = 0; r < 16; r++) {
      const was = pts.map((p) => [...p] as V2);
      for (let k = 1; k < n; k++) {
        let p: V2 = [(was[k - 1][0] + 2 * was[k][0] + was[k + 1][0]) / 4, (was[k - 1][1] + 2 * was[k][1] + was[k + 1][1]) / 4];
        p = push(p, e, TRACK.off);
        p = push(p, room, 0.05);
        pts[k] = inside(push(p, e, 0.08));
      }
    }
    return pts;
  };
  /** Quanto do traçado passa pela água. */
  const soaked = (pts: V2[]) => pts.reduce((sum, [x, z], i) => {
    const [px, pz] = pts[Math.max(0, i - 1)], l = Math.hypot(x - px, z - pz);
    return sum + (l * [0.2, 0.4, 0.6, 0.8, 1].filter((f) => e(px + (x - px) * f, pz + (z - pz) * f) < 0.03).length) / 5;
  }, 0);
  let best = settle(pts), top = soaked(best);
  // Na curva fechada e em volta de ilhota a normal do eixo pode cair do outro lado do rio. Aí valem a reta (a ponta estreita do lado de
  // dentro) e a volta por terra, se molharem menos.
  for (const other of top > 0 ? [() => pts.map((_, k): V2 => [from[0] + ((to[0] - from[0]) * k) / n, from[1] + ((to[1] - from[1]) * k) / n]), () => overland(from, to, e, room, n)] : []) {
    const line = top > 0 ? other() : null, wet = line ? soaked(settle(line)) : Infinity;
    if (line && wet < top) (best = line), (top = wet);
  }
  return best;
}

/** O caminho mais curto por terra entre dois pontos da margem, em `n` passos iguais; null = não há. */
function overland(from: V2, to: V2, e: (x: number, z: number) => number, room: (x: number, z: number) => number, n: number): V2[] | null {
  const M = 41, S = 0.05, at = (c: number): V2 => [((c % M) - 20) * S, (Math.floor(c / M) - 20) * S];
  const cost = Array.from({ length: M * M }, (_, c) => {
    const [x, z] = at(c);
    if (Math.max(...[0, 1, 2, 3, 4, 5].map((i) => (x * edgeMid(i)[0] + z * edgeMid(i)[1]) / INR)) > INR - 0.03) return Infinity;
    const v = e(x, z);
    return v < 0.06 ? Infinity : 1 + 6 * Math.abs(v - TRACK.off) + (room(x, z) < 0.05 ? 4 : 0);
  });
  const close = (p: V2) => cost.reduce((best, v, c) => (v < Infinity && Math.hypot(at(c)[0] - p[0], at(c)[1] - p[1]) < Math.hypot(at(best)[0] - p[0], at(best)[1] - p[1]) ? c : best), 0);
  const s = close(from), t = close(to), off = (c: number, p: V2) => Math.hypot(at(c)[0] - p[0], at(c)[1] - p[1]) > 0.15;
  // Margem estreita demais: a terra mais perto já é outra (uma ilhota), e o traçado de antes serve melhor.
  if (off(s, from) || off(t, to)) return null;
  const dist = new Float64Array(M * M).fill(Infinity), back = new Int32Array(M * M).fill(-1), queue = [s];
  dist[s] = 0;
  for (let c = queue.shift(); c !== undefined; c = queue.shift()) for (let k = 0; k < 9; k++) {
    const di = (k % 3) - 1, dk = Math.floor(k / 3) - 1, m = c + dk * M + di, d = dist[c] + (cost[m] ?? Infinity) * Math.hypot(di, dk);
    if (d < dist[m] - 1e-9) (dist[m] = d), (back[m] = c), queue.push(m);
  }
  if (dist[t] === Infinity) return null;
  const line = [to];
  for (let c = t; c >= 0; c = back[c]) line.push(at(c));
  line.push(from);
  line.reverse();
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return Array.from({ length: n + 1 }, (_, k): V2 => {
    const d = (k / n) * cum[cum.length - 1], i = Math.max(1, cum.findIndex((v) => v >= d - 1e-9)), f = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * f, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * f];
  });
}

/** Distância do ponto ao traçado. */
export function trackDist(pts: readonly V2[], x: number, z: number) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
