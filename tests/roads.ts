// A via no chão montado, em partidas inteiras no Clássico com as Encostas:
//   1. DIQUE (Holanda): nada da grama passa por cima do tijolo. A coroa era uma caixa larga por trecho da curva, com a folga do `drape` em cada
//      triângulo: a grama cobria a estrada inteira nas peças de morro e a borda de fora da curva abria em pente;
//   2. DIVISA: a seção do dique termina na linha da borda da peça, para casar com a da vizinha;
//   3. MARCA (as conferências 4 e 5, leito e sulcos, estão no laço): todo o piso leva a marca da estrada; sem ela a costura de cor o dissolvia na grama a cada divisa entre peças.
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES, type Rules } from '../src/core/board';
import { Game } from '../src/core/game';
import { edgeMid, INR } from '../src/core/hex';
import { softHill } from '../src/core/hills';
import { modeById, modeRules } from '../src/core/modes';
import { levelAt, swellAt } from '../src/core/relief';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { buildTile, LEVEL_STEP } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

const N = Number(process.argv[2] ?? 3);
let failed = 0, tiles = 0, points = 0, ends = 0, low = Infinity, high = -Infinity;
const marks: Record<string, [number, number]> = {};
const check = (ok: boolean, msg: string) => {
  if (!ok && failed++ < 20) console.error('FALHOU (via):', msg);
};

/** Altura do triângulo `o` da malha no ponto (x, z), ou -∞ fora dele. */
const heightOn = (P: ArrayLike<number>, o: number, x: number, z: number) => {
  const ax = P[o], az = P[o + 2], bx = P[o + 3] - ax, bz = P[o + 5] - az, cx = P[o + 6] - ax, cz = P[o + 8] - az, d = bx * cz - cx * bz;
  if (Math.abs(d) < 1e-9) return -Infinity;
  const u = ((x - ax) * cz - cx * (z - az)) / d, v = (bx * (z - az) - (x - ax) * bz) / d;
  return u < 0 || v < 0 || u + v > 1 ? -Infinity : P[o + 1] + u * (P[o + 4] - P[o + 1]) + v * (P[o + 7] - P[o + 1]);
};

for (const theme of THEMES) {
  const bed = new THREE.Color(theme.roadBed);
  for (let seed = 1; seed <= N; seed++) {
    const rules: Rules = { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('classico'), seed) };
    const g = new Game(seed, rules, []);
    const rnd = mulberry32(seed * 7 + 1);
    for (let guard = 0; g.current && guard < 50; guard++) {
      const m = g.bestMove(rnd);
      if (!m) break;
      g.rot = m.rot;
      if (!g.place(m.q, m.r)) break;
    }
    const maxL = theme.relief?.levels ?? 0;
    const lv = (q: number, r: number) => (maxL ? levelAt(seed, q, r, maxL) : 0);
    const amp = theme.relief?.swell ?? (maxL ? 0 : 0.45); // o mesmo de tileContext.ts
    // Cruzamento é raro no sorteio: na primeira semente ele entra também à força, nas dez primeiras casas, para cobrir morros diferentes.
    const crossing = [T.Rail, T.Grass, T.Rail, T.Forest, T.Rail, T.Grass];
    const cases = g.board.list.filter((p) => p.def.edges.includes(T.Rail)).map((p) => ({ p, def: p.def }));
    if (seed === 1) for (const p of g.board.list.slice(0, 10)) cases.push({ p, def: { ...p.def, edges: crossing } });
    for (const { p, def } of cases) {
      tiles++;
      const hill = softHill(g.board, def, p, maxL ? lv : undefined, LEVEL_STEP, amp ? (q, r) => amp * swellAt(seed, q, r) : undefined);
      const tb = buildTile(def.edges, def.seed, theme, { detail: 0.2, hill, houses: [] });
      const where = `${theme.id} semente ${seed} peça ${p.q},${p.r} ${def.edges.join('')}`;
      const { pos: P, splat: S, groundEnd } = tb;
      const paved = (v: number) => Math.abs(S[v * 4 + 3] - 0.001) < 1e-6 && S[v * 4] + S[v * 4 + 1] + S[v * 4 + 2] === 0;
      // O leito pela cor: sulcos, pedras e meio-fio levam a mesma marca.
      const brick = (v: number) => paved(v) && Math.abs(tb.col[v * 3] - bed.r) + Math.abs(tb.col[v * 3 + 1] - bed.g) + Math.abs(tb.col[v * 3 + 2] - bed.b) < 1e-4;
      const plain = (v: number) => S[v * 4] + S[v * 4 + 1] + S[v * 4 + 2] + S[v * 4 + 3] === 0;
      const tris: number[] = [], grass: number[] = [];
      for (let k = groundEnd; k < P.length; k += 9) (brick(k / 3) ? tris : grass).push(k);
      check(tris.length > 8, `${where}: a via não tem a marca do piso`);
      if (theme.road !== 'dike') {
        // 4. LEITO: rente ao chão do morro e nunca por baixo dele, no centro de cada triângulo.
        for (const k of tris) {
          const x = (P[k] + P[k + 3] + P[k + 6]) / 3, y = (P[k + 1] + P[k + 4] + P[k + 7]) / 3, z = (P[k + 2] + P[k + 5] + P[k + 8]) / 3;
          let land = -Infinity;
          for (let o = 0; o < groundEnd; o += 9) land = Math.max(land, heightOn(P, o, x, z));
          const rise = y - land;
          points++;
          low = Math.min(low, rise); high = Math.max(high, rise);
          check(rise > 0 && rise < 0.03, `${where}: leito a ${rise.toFixed(4)} do chão em ${x.toFixed(2)},${z.toFixed(2)}`);
        }
        // 5. SULCOS, PEDRAS E SEIXOS: o que se desenha sobre o leito fica por cima dele.
        for (let k = groundEnd; k < P.length; k += 9) {
          // No fim da linha o largo cobre a ponta dos sulcos, de propósito.
          if (!paved(k / 3) || brick(k / 3) || def.edges.filter((t) => t === T.Rail).length < 2) continue;
          const x = (P[k] + P[k + 3] + P[k + 6]) / 3, y = (P[k + 1] + P[k + 4] + P[k + 7]) / 3, z = (P[k + 2] + P[k + 5] + P[k + 8]) / 3;
          if (heightOn(P, k, x, z) === -Infinity) continue; // face em pé
          const key = `${theme.id} ${def.edges.filter((t) => t === T.Rail).length}`;
          const m = (marks[key] ??= [0, 0]);
          m[0]++;
          if (tris.some((o) => heightOn(P, o, x, z) >= y)) m[1]++;
        }
        continue;
      }
      // 1. Do centro de cada triângulo do piso para cima: nenhum triângulo de grama no caminho.
      for (const k of tris) {
        const x = (P[k] + P[k + 3] + P[k + 6]) / 3, y = (P[k + 1] + P[k + 4] + P[k + 7]) / 3, z = (P[k + 2] + P[k + 5] + P[k + 8]) / 3;
        points++;
        for (const o of grass) {
          if (!plain(o / 3)) continue;
          const over = heightOn(P, o, x, z) - y;
          // Placa, poste e outros enfeites altos ficam de fora: só conta o que está rente ao piso.
          check(over < 1e-4 || over > 0.1, `${where}: grama ${over.toFixed(4)} acima do tijolo em ${x.toFixed(2)},${z.toFixed(2)}`);
        }
      }
      // 2. Em cada borda de via, o piso chega à linha da divisa, nas duas quinas.
      def.edges.forEach((t, i) => {
        if (t !== T.Rail) return;
        ends++;
        const [mx, mz] = edgeMid(i), nx = mx / INR, nz = mz / INR;
        const at = new Set<string>();
        for (const k of tris) for (let c = 0; c < 9; c += 3) {
          const x = P[k + c], z = P[k + c + 2];
          if (Math.abs(x * nx + z * nz - INR) < 1e-4 && Math.abs(z * nx - x * nz) < 0.12) at.add((z * nx - x * nz).toFixed(3));
        }
        check(at.size >= 2, `${where}: a seção do dique não termina na divisa ${i} (${at.size} pontos)`);
      });
    }
  }
}
let seen = 0;
for (const [key, [all, hidden]] of Object.entries(marks)) {
  seen += all;
  check(all > 100 && hidden <= all * 0.01, `${key} ramos: ${hidden} de ${all} sulcos, pedras ou seixos por baixo do leito`);
}
if (failed) {
  console.error(`${failed} falhas`);
  process.exit(1);
}
console.log(`vias: ${tiles} peças, ${seen} sulcos, pedras e seixos à vista, leito de ${low.toFixed(4)} a ${high.toFixed(4)} do chão, ${points} pontos sem grama por cima e ${ends} pontas de dique na linha da divisa`);
