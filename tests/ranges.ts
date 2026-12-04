// Cordilheira do entorno (src/core/ranges.ts): as duas leis conferidas por força bruta contra TODAS as casas do tabuleiro e da
// fronteira (o código só olha a peça mais próxima), determinismo, independência da ordem das jogadas e a serra que só recua.
// Só aparência: nada disto entra no replay. A geometria das casas é reescrita aqui (grade flat-top de raio 1), sem chamar hex.ts.
import { RANGE_REACH, rangeSites, type RangeSpec } from '../src/core/ranges';
import { mulberry32 } from '../src/core/rng';

let failed = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed++;
    if (failed <= 12) console.error('FALHOU:', msg);
  }
};

const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const center = (q: number, r: number) => ({ x: 1.5 * q, z: Math.sqrt(3) * (r + q / 2) });
/** Os 6 cantos e o centro da casa: os pontos que nenhum maciço pode cobrir nem esconder. */
const points = (q: number, r: number) => {
  const c = center(q, r);
  const out = [c];
  for (let k = 0; k < 6; k++) out.push({ x: c.x + Math.cos((k * Math.PI) / 3), z: c.z + Math.sin((k * Math.PI) / 3) });
  return out;
};
const key = (q: number, r: number) => q + ',' + r;

/** Tabuleiro sorteado: cresce de casa em casa a partir da origem (compacto ou em braços, pelo `spread`). */
function grow(seed: number, n: number, spread: number) {
  const rng = mulberry32(seed);
  const tiles: { q: number; r: number }[] = [{ q: 0, r: 0 }];
  const has = new Set([key(0, 0)]);
  while (tiles.length < n) {
    const from = tiles[Math.floor(rng() ** spread * tiles.length)];
    const [dq, dr] = DIRS[Math.floor(rng() * 6)];
    const q = from.q + dq, r = from.r + dr;
    if (has.has(key(q, r))) continue;
    has.add(key(q, r));
    tiles.push({ q, r });
  }
  return tiles;
}

/** Tudo o que precisa ficar à vista: as peças e as casas vazias encostadas nelas (a fronteira). */
function guarded(tiles: { q: number; r: number }[]) {
  const seen = new Set<string>();
  const out: { x: number; z: number }[] = [];
  const put = (q: number, r: number) => {
    if (seen.has(key(q, r))) return;
    seen.add(key(q, r));
    out.push(...points(q, r));
  };
  for (const t of tiles) {
    put(t.q, t.r);
    for (const [dq, dr] of DIRS) put(t.q + dq, t.r + dr);
  }
  return out;
}

// A inclinação mais baixa da curva do zoom (0,56 rad, `cameraRig.ts`): um raio que desce da câmera nunca é mais deitado que isto.
const SIGHT = Math.tan(0.56);
const SPECS: RangeSpec[] = [
  { height: 6.4, density: 0.72, spread: 1.1 },
  { height: 5.8, density: 0.5, spread: 0.55 },
  { height: 3.2, density: 0.55, spread: 1.5 },
];
const sig = (list: ReturnType<typeof rangeSites>) =>
  list
    .map((m) => [m.site.i, m.site.j, m.site.x, m.site.z, m.site.r, m.site.h, m.d, m.scale].map((v) => v.toFixed(6)).join(' '))
    .sort()
    .join('\n');

let boards = 0, massifs = 0, tallest = 0, closest = Infinity, tightFoot = Infinity, tightSight = Infinity;
for (const spec of SPECS) {
  for (const seed of [1, 7, 42, 2026, 20261203, 0x9e3779b9]) {
    for (const [n, spread] of [[1, 1], [6, 1], [30, 1], [60, 0.4], [120, 2.2]] as const) {
      const tiles = grow(seed ^ (n * 7919), n, spread);
      const list = rangeSites(seed, tiles, spec);
      boards++;
      massifs += list.length;
      check(list.length > 0, `semente ${seed}, ${n} peças: nenhum maciço`);
      // Determinismo e ordem: o mesmo conjunto de peças, em qualquer ordem, dá a mesma serra.
      check(sig(rangeSites(seed, tiles, spec)) === sig(list), `semente ${seed}: duas chamadas diferem`);
      check(sig(rangeSites(seed, [...tiles].reverse(), spec)) === sig(list), `semente ${seed}: a ordem das peças muda a serra`);
      const pts = guarded(tiles);
      for (const m of list) {
        check(m.scale > 0 && m.scale <= 1 && m.d <= RANGE_REACH + 1e-9, `maciço ${m.site.i},${m.site.j}: escala ${m.scale} ou distância ${m.d} fora da faixa`);
        check(m.site.h <= spec.height * 1.13 && m.site.h >= spec.height * 0.49, `maciço ${m.site.i},${m.site.j}: altura ${m.site.h} fora do que o tema pede`);
        const r = m.site.r * m.scale, h = m.site.h * m.scale;
        tallest = Math.max(tallest, h / spec.height);
        closest = Math.min(closest, m.d);
        for (const p of pts) {
          const d = Math.hypot(p.x - m.site.x, p.z - m.site.z);
          // Lei do pé: a base não entra em casa nenhuma, ocupada ou vazia.
          tightFoot = Math.min(tightFoot, d - r);
          check(d >= r, `maciço ${m.site.i},${m.site.j} (semente ${seed}, ${n} peças): pé a ${(d - r).toFixed(3)} de uma casa`);
          // Lei da vista: o raio que sai do ponto na inclinação mais baixa do jogo passa por cima do cume (e, sendo o maciço um
          // cone que não cobre o ponto, por cima de toda a encosta).
          tightSight = Math.min(tightSight, d * SIGHT - h);
          check(d * SIGHT >= h, `maciço ${m.site.i},${m.site.j} (semente ${seed}, ${n} peças): cume ${h.toFixed(2)} tapa uma casa a ${d.toFixed(2)}`);
        }
      }
      // A serra só recua: uma peça a mais nunca faz um maciço crescer.
      const before = new Map(list.map((m) => [m.site.i + ',' + m.site.j, m.scale]));
      const next = grow(seed ^ (n * 7919), n + 1, spread);
      for (const m of rangeSites(seed, next, spec)) {
        const was = before.get(m.site.i + ',' + m.site.j);
        if (was !== undefined) check(m.scale <= was + 1e-12, `maciço ${m.site.i},${m.site.j}: cresceu de ${was} para ${m.scale} com uma peça a mais`);
      }
    }
  }
}
// A semente muda a serra, e o tabuleiro de uma peça já nasce cercado de gigantes (a montanha é o cenário desde a primeira jogada).
check(sig(rangeSites(1, [{ q: 0, r: 0 }], SPECS[0])) !== sig(rangeSites(2, [{ q: 0, r: 0 }], SPECS[0])), 'sementes diferentes deram a mesma serra');
check(tallest > 0.95, `nenhum maciço chega perto da altura cheia (maior: ${tallest.toFixed(2)})`);
check(closest < 5, `nenhum maciço perto do tabuleiro (o mais próximo a ${closest.toFixed(2)})`);
check(rangeSites(7, [], SPECS[0]).length === 0, 'tabuleiro vazio com serra');

console.log(`serras: ${boards} tabuleiros, ${massifs} maciços, folga mínima do pé ${tightFoot.toFixed(3)} e da vista ${tightSight.toFixed(3)}, o mais próximo a ${closest.toFixed(2)}`);
if (failed) {
  console.error(`${failed} falha(s)`);
  process.exit(1);
}
