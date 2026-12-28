// Chão da peça visto de perto (leva 31 do estudo visual), com `buildTile` em Node, nos nove temas.
// (1) Pé de árvore: o chão escuro sob cada árvore termina na cor e no terreno do chão que está ali. O oráculo não usa a conta do
//     jogo: interpola a malha do topo da peça, triângulo por triângulo, no ponto da beira.
// (2) Corredeira: nada de laje reta atravessando o rio, só espuma marcada (semente a partir de 2) e pedras soltas dentro da água.
import { T } from '../src/core/tiles';
import { RAPID_MARK } from '../src/render/relief';
import { buildTile, WATER_Y, type TileBuild } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c && fails++ < 20) console.error('FALHOU:', msg);
};

/** Cor e pesos da malha do topo (antes de `groundEnd`) em (x, z), ou null fora dela. */
const meshAt = (b: TileBuild, x: number, z: number): number[] | null => {
  const p = b.pos;
  for (let i = 0; i < b.groundEnd / 3; i += 3) {
    const [ax, , az, bx, , bz, cx, , cz] = p.subarray(i * 3, i * 3 + 9);
    const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(den) < 1e-9) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den, w = 1 - u - v;
    if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
    const mix = (a: ArrayLike<number>, n: number, k: number) => u * a[i * n + k] + v * a[(i + 1) * n + k] + w * a[(i + 2) * n + k];
    return [mix(b.col, 3, 0), mix(b.col, 3, 1), mix(b.col, 3, 2), mix(b.splat, 4, 0), mix(b.splat, 4, 1), mix(b.splat, 4, 2), mix(b.splat, 4, 3)];
  }
  return null;
};

const LAYOUTS: T[][] = [
  [T.Forest, T.Forest, T.Grass, T.Grass, T.Grass, T.Grass],
  [T.Forest, T.Field, T.Field, T.Forest, T.Grass, T.Forest],
  [T.Forest, T.Forest, T.Forest, T.Forest, T.Forest, T.Forest],
];
let rims = 0;
const gaps: number[] = [], sharp: number[] = [];
for (const theme of THEMES)
  for (const edges of LAYOUTS)
    for (let seed = 1; seed <= 8; seed++) {
      const b = buildTile(edges, seed, theme, { detail: 1, houses: [] });
      for (let i = b.groundEnd / 3; i < b.pos.length / 3; i += 3) {
        // O leque de 6 lados: os três vértices na cota do decalque e o do meio com o peso cheio de mata, mais escuro que a beira.
        if (![0, 1, 2].every((k) => Math.abs(b.pos[(i + k) * 3 + 1] - 0.0025) < 1e-6) || b.splat[i * 4 + 1] !== 1) continue;
        for (const k of [1, 2]) {
          const at = i + k, seen = meshAt(b, b.pos[at * 3], b.pos[at * 3 + 2]);
          if (!seen) continue;
          rims++;
          const mine = [...b.col.subarray(at * 3, at * 3 + 3), ...b.splat.subarray(at * 4, at * 4 + 4)];
          const gap = Math.max(...mine.map((v, n) => Math.abs(v - seen[n]) * (n < 3 ? 1 : 0.2)));
          gaps.push(gap);
          sharp.push(Math.max(...[0, 1, 2].map((n) => Math.abs(b.col[i * 3 + n] - seen[n]))));
        }
      }
    }
const at = (list: number[], q: number) => [...list].sort((a, b) => a - b)[Math.floor(q * (list.length - 1))];
// A malha do topo é grossa (vértices a cada quarto da peça) e a beira segue a cor exata: sobra uma diferença pequena na divisa de dois
// terrenos. O meio do disco (`sharp`) é o degrau que a beira tinha antes, com a placa de uma cor só.
ok(at(gaps, 0.9) < 0.03 && at(gaps, 0.99) < 0.08 && at(gaps, 1) < 0.25, `beira do pé de árvore longe da cor do chão: 90% até ${at(gaps, 0.9).toFixed(3)}, 99% até ${at(gaps, 0.99).toFixed(3)}, pior ${at(gaps, 1).toFixed(3)}`);
ok(at(sharp, 0.9) > 0.1, `o meio do pé de árvore não escurece (${at(sharp, 0.9).toFixed(3)})`);
ok(rims > 2000, `poucas beiras conferidas: ${rims}`);

let foam = 0, stones = 0;
for (const theme of THEMES)
  for (let seed = 1; seed <= 6; seed++) {
    const edges = [T.Water, T.Grass, T.Grass, T.Water, T.Grass, T.Grass];
    const plain = buildTile(edges, seed, theme, { detail: 1, houses: [] });
    const b = buildTile(edges, seed, theme, { detail: 1, houses: [], rapids: [0, 0, 0, 1, 0, 0] });
    const name = `${theme.id} (${seed})`;
    ok(b.pos.length === plain.pos.length, `${name}: a corredeira pôs ${(b.pos.length - plain.pos.length) / 9} triângulos no chão (laje)`);
    const extra = b.decos.filter((d) => d.key === 'rock').length - plain.decos.filter((d) => d.key === 'rock').length;
    ok(extra >= 4 && extra <= 24, `${name}: ${extra} pedras na corredeira`);
    for (const d of b.decos.slice(plain.decos.length)) ok(d.y < 0.03 && d.y > WATER_Y - 0.08, `${name}: pedra a ${d.y.toFixed(3)}, fora da água`);
    stones += extra;
    const dat = b.foam.dat;
    ok(dat.length === 24 && !plain.foam.dat.length, `${name}: espuma com ${dat.length / 4} vértices`);
    for (let i = 3; i < dat.length; i += 4) ok(dat[i] > RAPID_MARK, `${name}: espuma sem a marca de corredeira`);
    foam++;
  }

// A marca da corredeira é só dela: a semente da comporta do arrozal soma 0,13 por borda e chega a 1,65, abaixo do corte do material (`RAPID_MARK`).
let sluices = 0;
for (const theme of THEMES.filter((t) => t.sluice))
  for (const seed of [1, 500, 990, 996])
    for (let i = 0; i < 6; i++)
      for (const drop of [-1, 1]) {
        const dat = buildTile(Array<T>(6).fill(T.Field), seed, theme, { detail: 1, houses: [], sluice: Array.from({ length: 6 }, (_, k) => (k === i ? drop : 0)) }).foam.dat;
        for (let k = 3; k < dat.length; k += 4) {
          sluices++;
          ok(dat[k] < RAPID_MARK, `${theme.id} (${seed}): espuma da comporta com a marca de corredeira (${dat[k].toFixed(3)})`);
        }
      }
ok(sluices > 100, `poucas espumas de comporta: ${sluices}`);

if (fails) {
  console.error(`pé de árvore e corredeira: ${fails} falha(s)`);
  process.exit(1);
}
console.log(`pé de árvore: ${rims} beiras (90% a até ${at(gaps, 0.9).toFixed(3)} do chão); corredeira: ${foam} peças, ${stones} pedras e nenhuma laje`);
