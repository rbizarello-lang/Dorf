// A via no chão montado, em partidas inteiras no Clássico com as Encostas:
//   1. DIQUE (Holanda): nada da grama passa por cima do tijolo. A coroa era uma caixa larga por trecho da curva, com a folga do `drape` em cada
//      triângulo: a grama cobria a estrada inteira nas peças de morro e a borda de fora da curva abria em pente;
//   2. DIVISA: a seção do dique termina na linha da borda da peça, para casar com a da vizinha;
//   3. BEIRA DE AREIA (Egito): onde ramos e largo se cobrem, o miolo da pista fica por cima, e a borda aberta continua legível;
//   TIJOLO (`Theme.roadLook` klinker): a coordenada do desenho acompanha a malha;
//   LINHAS IRREGULARES (`roadLook.wander`): na divisa o rastro volta à medida fixa, e dentro da peça a fita não se dobra;
//   MARCA (as conferências 4 e 5, leito e sulcos, estão no laço): todo o piso leva a marca da estrada; sem ela a costura de cor o dissolvia na grama a cada divisa entre peças.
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
  const bed = new THREE.Color(theme.roadLook?.bed ?? theme.roadBed);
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
      const laid = (v: number) => S[v * 4 + 1] === 1 && S[v * 4 + 2] >= 0.9 - 1e-6 && S[v * 4] + S[v * 4 + 3] < 1.45;
      const paved = (v: number) => (theme.roadLook?.kind === 'klinker' ? laid(v) : Math.abs(S[v * 4 + 3] - 0.001) < 1e-6 && S[v * 4] + S[v * 4 + 1] + S[v * 4 + 2] === 0);
      // O leito pela cor: sulcos, pedras e meio-fio levam a mesma marca.
      const brick = (v: number) => paved(v) && Math.abs(tb.col[v * 3] - bed.r) + Math.abs(tb.col[v * 3 + 1] - bed.g) + Math.abs(tb.col[v * 3 + 2] - bed.b) < 1e-4;
      // A grama do aterro: o talude, sem peso, e o chato, com o do prado.
      const plain = (v: number) => S[v * 4 + 1] + S[v * 4 + 2] + S[v * 4 + 3] === 0;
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
      // TIJOLO: a coordenada do desenho cabe na marca (sem corte nos 16 bits) e, com dois ramos, o tijolo tem o mesmo tamanho na malha e no desenho.
      for (const k of tris) for (let c = 0; c < 3; c++) for (const w of [0, 3]) check(S[(k / 3 + c) * 4 + w] >= 0 && S[(k / 3 + c) * 4 + w] <= 0.7, `${where}: ponto do desenho fora da marca`);
      const at2 = (v: number, w: number) => (S[v * 4 + w] / 0.7 - 0.5) * 2;
      for (const k of tris) {
        const a = k / 3, b = a + 1, real = Math.hypot(P[k + 3] - P[k], P[k + 5] - P[k + 2]), drawn = Math.hypot(at2(b, 0) - at2(a, 0), at2(b, 3) - at2(a, 3));
        // Na curva a beira de dentro encurta e a de fora estica.
        check(drawn > real * 0.6 - 0.005 && drawn < real * 1.6 + 0.005, `${where}: tijolo esticado (${real.toFixed(3)} na malha, ${drawn.toFixed(3)} no desenho)`);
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
// A fiada de borda do tijolo (`near`, no peso da plantação) chega à beira também onde o desenho sai da posição na peça: no cruzamento e no fim de linha.
const klinker = THEMES.find((t) => t.roadLook?.kind === 'klinker')!;
for (const [what, edges] of [['reta', [5, 0, 0, 5, 0, 0]], ['cruzamento', [5, 0, 5, 1, 5, 0]], ['fim de linha', [5, 0, 0, 0, 0, 0]]] as const) for (let seed = 1; seed <= 6; seed++) {
  const { pos: P, splat: S, groundEnd } = buildTile([...edges] as T[], seed, klinker, { detail: 0.2, houses: [] });
  let rim = 0, axis = 0, area = 0;
  for (let k = groundEnd; k < P.length; k += 9) {
    const w = [0, 1, 2].map((c) => (k / 3 + c) * 4);
    if (!w.every((v) => S[v + 1] === 1 && S[v + 2] >= 0.9 - 1e-6 && S[v] + S[v + 3] < 1.45)) continue;
    const a = Math.abs((P[k + 3] - P[k]) * (P[k + 8] - P[k + 2]) - (P[k + 6] - P[k]) * (P[k + 5] - P[k + 2])), near = w.map((v) => (S[v + 2] - 0.9) * 10);
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10 - i; j++) {
      const u = (i + 0.33) / 10, v = (j + 0.33) / 10, at = near[0] * (1 - u - v) + near[1] * u + near[2] * v;
      area += a;
      if (at > 0.83) rim += a;
      if (at < 0.3) axis += a;
    }
  }
  check(rim / area > 0.05 && rim / area < 0.35 && axis > 0, `klinker, ${what} ${seed}: a fiada de borda cobre ${(rim / area).toFixed(3)} do tijolo`);
}
// Linhas irregulares (`wander`): dentro da peça o rastro sai da régua, mas na divisa ele volta à medida fixa, com a mesma posição e a mesma cor
// da via sem `wander`. É o que faz a estrada emendar com a vizinha, que sorteia o próprio balanço.
// A via sem `wander` passa pelo mesmo código, então as posições também ficam escritas aqui: beira, sulco e crista de cada lado, em distância ao eixo.
const SEAM = { via: [0.02, 0.036, 0.054, 0.07, 0.105], cruzamento: [0.02, 0.045, 0.05, 0.07, 0.105] };
let seams = 0, flat = 0;
for (const theme of THEMES.filter((t) => t.roadLook?.wander)) for (const edges of [[5, 0, 0, 5, 0, 0], [5, 0, 5, 1, 5, 0], [5, 0, 5, 0, 0, 0], [5, 0, 0, 0, 0, 0]]) for (let seed = 1; seed <= 12; seed++) {
  const [free, ruled] = [theme, { ...theme, roadLook: { ...theme.roadLook!, wander: undefined } }].map((t) => {
    const { pos: P, col: C, groundEnd } = buildTile([...edges] as T[], seed, t, { detail: 0.2, houses: [] });
    const roads = edges.filter((e) => e === T.Rail).length, seam = new Set<string>();
    edges.forEach((e, i) => {
      if (e !== T.Rail) return;
      const [mx, mz] = edgeMid(i), nx = mx / INR, nz = mz / INR;
      for (let k = groundEnd; k < P.length; k += 3) {
        const side = P[k + 2] * nx - P[k] * nz;
        if (Math.abs(P[k] * nx + P[k + 2] * nz - INR) < 1e-4 && Math.abs(side) < 0.12) seam.add([i, side.toFixed(3), C[k].toFixed(2), C[k + 1].toFixed(2), C[k + 2].toFixed(2)].join(' '));
      }
    });
    // Fio que cruza o vizinho dobra a fita: o mesmo ponto fica debaixo de dois triângulos dela (o desvio, que corre por cima, não conta).
    let folds = 0;
    const cover = new Map<number, number>(), CELL = 0.012;
    if (roads === 2) for (let k = groundEnd; k < P.length; k += 9) {
      const [ax, az, bx, bz, cx, cz] = [P[k], P[k + 2], P[k + 3], P[k + 5], P[k + 6], P[k + 8]], area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.max(P[k + 1], P[k + 4], P[k + 7]) > 0.0104 || Math.abs(area) < 1e-7) continue;
      for (let i = Math.ceil((Math.min(ax, bx, cx) + 1) / CELL); i * CELL - 1 <= Math.max(ax, bx, cx); i++) for (let j = Math.ceil((Math.min(az, bz, cz) + 1) / CELL); j * CELL - 1 <= Math.max(az, bz, cz); j++) {
        const x = i * CELL - 1, z = j * CELL - 1, u = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area, v = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area;
        if (u < 0.02 || v < 0.02 || u + v > 0.98) continue;
        const cell = i * 1000 + j, n = (cover.get(cell) ?? 0) + 1;
        cover.set(cell, n);
        if (n === 2) folds++;
      }
    }
    return { seam, folds, cells: cover.size, all: Array.from(P.slice(groundEnd)).join() };
  });
  const odd = [...free.seam].filter((v) => !ruled.seam.has(v)).concat([...ruled.seam].filter((v) => !free.seam.has(v)));
  seams += free.seam.size;
  const want = SEAM[edges.filter((e) => e === T.Rail).length > 2 ? 'cruzamento' : 'via'].flatMap((d) => [-d, d]).sort((a, b) => a - b).join(' ');
  edges.forEach((e, i) => {
    if (e !== T.Rail) return;
    const at = [...new Set([...free.seam].filter((v) => v.startsWith(`${i} `)).map((v) => Number(v.split(' ')[1])))].sort((a, b) => a - b).join(' ');
    check(at === want, `linhas irregulares, ${theme.id} [${edges}] semente ${seed}: na divisa ${i} os fios saem em ${at}`);
  });
  check(free.seam.size > 0 && !odd.length, `linhas irregulares, ${theme.id} [${edges}] semente ${seed}: ${odd.length} pontos da divisa fora da medida fixa (${odd[0]})`);
  // Onde a via regular já divide o lugar com outro piso (terreiro, trilha), a conta não diz nada.
  if (!ruled.folds && free.cells) {
    flat++;
    check(!free.folds, `linhas irregulares, ${theme.id} [${edges}] semente ${seed}: ${free.folds} pontos da via com a fita dobrada`);
  }
  check(free.all !== ruled.all, `linhas irregulares, ${theme.id} [${edges}] semente ${seed}: a via saiu igual à regular`);
}
// Caminho de areia: ramos e largo do cruzamento se cobrem. Com a beira solta de um na altura da do outro e cores diferentes, a mistura saía
// em lascas de contorno duro; vista de cima, a cor do piso tem de andar aos poucos. E a borda aberta (`lone`) esmaece sem sumir.
const sandy = THEMES.find((t) => t.road === 'sand')!, bedC = new THREE.Color(sandy.roadLook?.bed ?? sandy.roadBed), GRID = 90, JUMP = 0.1;
let pairs = 0, slivers = 0, pale = 0;
for (const edges of [[T.Rail, T.Grass, T.Rail, T.Forest, T.Rail, T.Grass], [T.Rail, T.Grass, T.Grass, T.Rail, T.Grass, T.Rail]]) for (let seed = 1; seed <= 12; seed++) {
  const { pos: P, col: C, groundEnd } = buildTile(edges, seed, sandy, { detail: 0.2, houses: [] });
  const at = (i: number) => (i / (GRID - 1) - 0.5) * 0.9, seenY = new Float32Array(GRID * GRID).fill(-1), seenC = new Float32Array(GRID * GRID * 3);
  for (let k = groundEnd; k < P.length; k += 9) {
    // Só o piso: as pegadas e os montinhos ficam acima.
    if (Math.max(P[k + 1], P[k + 4], P[k + 7]) >= 0.0055) continue;
    const bx = P[k + 3] - P[k], bz = P[k + 5] - P[k + 2], cx = P[k + 6] - P[k], cz = P[k + 8] - P[k + 2], d = bx * cz - cx * bz;
    if (Math.abs(d) < 1e-9) continue;
    const cell = (v: number) => (v / 0.9 + 0.5) * (GRID - 1), lo = (o: number) => Math.max(0, Math.ceil(cell(Math.min(P[k + o], P[k + 3 + o], P[k + 6 + o])))), hi = (o: number) => Math.min(GRID - 1, Math.floor(cell(Math.max(P[k + o], P[k + 3 + o], P[k + 6 + o]))));
    for (let i = lo(0); i <= hi(0); i++) for (let j = lo(2); j <= hi(2); j++) {
      const u = ((at(i) - P[k]) * cz - cx * (at(j) - P[k + 2])) / d, v = (bx * (at(j) - P[k + 2]) - (at(i) - P[k]) * bz) / d, c = i * GRID + j;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const y = P[k + 1] + u * (P[k + 4] - P[k + 1]) + v * (P[k + 7] - P[k + 1]);
      if (y <= seenY[c]) continue;
      seenY[c] = y;
      for (let h = 0; h < 3; h++) seenC[c * 3 + h] = C[k + h] + u * (C[k + 3 + h] - C[k + h]) + v * (C[k + 6 + h] - C[k + h]);
    }
  }
  for (let i = 1; i < GRID; i++) for (let j = 1; j < GRID; j++) for (const n of [i * GRID + j - 1, (i - 1) * GRID + j]) {
    const c = i * GRID + j;
    if (seenY[c] < 0 || seenY[n] < 0) continue;
    pairs++;
    if (Math.hypot(...[0, 1, 2].map((h) => seenC[c * 3 + h] - seenC[n * 3 + h])) > JUMP) slivers++;
  }
  // Borda aberta: na divisa o miolo muda de cor, mas a via não encolhe até sumir.
  const lone = edges.map((_, i) => i === 0), open = buildTile(edges, seed, sandy, { detail: 0.2, houses: [], lone });
  const [mx, mz] = edgeMid(0), tint = (b: typeof open) => {
    let best = Infinity, r = 0;
    for (let v = b.groundEnd / 3; v < b.pos.length / 3; v++) {
      const d = Math.hypot(b.pos[v * 3] - mx, b.pos[v * 3 + 2] - mz);
      if (b.pos[v * 3 + 1] < 0.0055 && d < best) (best = d), (r = v);
    }
    return [0, 1, 2].map((k) => b.col[r * 3 + k]);
  };
  const full = tint({ pos: P, col: C, groundEnd } as typeof open), worn = tint(open);
  check(Math.abs(full[0] - bedC.r) < 1e-3, `areia ${seed}: a borda assentada tem a cor do leito`);
  const gap = Math.hypot(...worn.map((c, k) => c - full[k]));
  pale = Math.max(pale, gap);
  check(gap > 1e-4, `areia ${seed}: a borda aberta não esmaece`);
  const wide = (b: Pick<typeof open, 'pos' | 'groundEnd'>) => {
    let w = 0;
    for (let v = b.groundEnd / 3; v < b.pos.length / 3; v++) {
      const x = b.pos[v * 3], z = b.pos[v * 3 + 2];
      if (b.pos[v * 3 + 1] < 0.0055 && Math.abs((x * mx + z * mz) / INR - INR) < 1e-3) w = Math.max(w, Math.abs(x * mz - z * mx) / INR);
    }
    return w;
  };
  check(wide(open) > 0.65 * wide({ pos: P, groundEnd }), `areia ${seed}: na borda aberta a via encolheu para ${wide(open).toFixed(3)}`);
}
check(pairs > 20000 && slivers <= pairs * 0.0008, `cruzamento de areia: ${slivers} saltos de cor em ${pairs} pares de pontos vizinhos`);
console.log(`areia: ${slivers} saltos de cor em ${pairs} pares de pontos vizinhos do cruzamento; borda aberta a até ${pale.toFixed(3)} da cor do leito`);
let seen = 0;
for (const [key, [all, hidden]] of Object.entries(marks)) {
  seen += all;
  check(all > 100 && hidden <= all * 0.01, `${key} ramos: ${hidden} de ${all} sulcos, pedras ou seixos por baixo do leito`);
}
if (failed) {
  console.error(`${failed} falhas`);
  process.exit(1);
}
console.log(`vias: ${tiles} peças, ${seen} sulcos, pedras e seixos à vista, leito de ${low.toFixed(4)} a ${high.toFixed(4)} do chão, ${points} pontos sem grama por cima e ${ends} pontas de dique na linha da divisa; ${seams} pontos de divisa das linhas irregulares na medida fixa; ${flat} vias sem dobra`);
