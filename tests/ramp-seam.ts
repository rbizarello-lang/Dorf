// O corte do chão ao lado da estrada e do trilho que descem para a vizinha mais baixa (`mkRamp` em tileBuilder.ts), com `buildTile` em
// Node. O oráculo é a mesma peça com todas as vizinhas no nível dela, sem rampa:
//   1. EMENDA: só a borda da via muda de cota; nas outras cinco e nos cantos o chão fica onde estava, senão abre um degrau contra a
//      vizinha, que não sabe da rampa;
//   2. BARRANCO: o corte se abre com a altura. Quase a prumo, ele cabe em duas divisões da malha e lê como um buraco no chão.
import { T } from '../src/core/tiles';
import { buildTile, LEVEL_STEP } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c && fails++ < 20) console.error('FALHOU:', msg);
};
const APOTHEM = Math.sqrt(3) / 2;
const LAND = [T.Grass, T.Forest, T.Field, T.Village];

type Pt = [u: number, y: number];
/** Topo do chão na beira da peça: por borda, a cota de cada vértice pela posição ao longo dela (de -0,5 a 0,5, em ordem). */
function rim(edges: T[], seed: number, theme: (typeof THEMES)[number], nb: number[]): Pt[][] {
  const b = buildTile(edges, seed, theme, { detail: 0.4, houses: [], levels: { own: 1, nb } });
  return Array.from({ length: 6 }, (_, e) => {
    const a = (e * Math.PI) / 3 + Math.PI / 6, nx = Math.cos(a), nz = Math.sin(a), top = new Map<string, Pt>();
    for (let i = 0; i < b.groundEnd; i += 3) {
      const x = b.pos[i], y = b.pos[i + 1], z = b.pos[i + 2];
      if (Math.abs(x * nx + z * nz - APOTHEM) > 1e-3) continue;
      const u = z * nx - x * nz, k = u.toFixed(3), was = top.get(k);
      if (!was || y > was[1]) top.set(k, [u, y]);
    }
    return [...top.values()].sort((p, q) => p[0] - q[0]);
  });
}
/** Cota da linha da beira em `u` (a malha da peça com rampa tem mais vértices que a da peça sem ela). */
function heightAt(line: Pt[], u: number) {
  const k = Math.max(1, line.findIndex((p) => p[0] >= u - 1e-6)), [p, q] = [line[k - 1], line[k]];
  return p[1] + ((q[1] - p[1]) * (u - p[0])) / (q[0] - p[0]);
}

let dry = 0, cut = 0, steepest = 0, tight = 0;
for (const theme of THEMES) {
  for (let s = 0; s < 18; s++) {
    const name = `${theme.id} ${s}`, ends = [[2], [3], [4], [1], [2, 4], [2, 3]][s % 6];
    const edges = Array.from({ length: 6 }, (_, e) => (e === 0 || ends.includes(e) ? T.Rail : LAND[(s + e) % 4])) as T[];
    const flat = rim(edges, 700 + s * 7919, theme, [1, 1, 1, 1, 1, 1]), low = rim(edges, 700 + s * 7919, theme, [0, 1, 1, 1, 1, 1]);
    const drop = low.map((line, e) => line.map(([u, y]): Pt => [u, y - heightAt(flat[e], u)]));
    const deep = drop.map((line) => Math.min(...line.map((p) => p[1])));
    const via = deep.indexOf(Math.min(...deep));
    ok(deep[via] < -0.95 * LEVEL_STEP, `${name}: a via chega ao nível da vizinha (${deep[via].toFixed(3)})`);
    drop.forEach((line, e) => {
      ok(line.length > 3, `${name}: a borda ${e} tem vértices (${line.length})`);
      line.forEach(([u, d], i) => {
        if (e !== via || Math.abs(u) > 0.499) {
          dry++;
          ok(Math.abs(d) < 1e-4, `${name}: a borda seca ${e} mudou ${d.toFixed(4)} em ${u.toFixed(2)}`);
        } else if (i) {
          cut++;
          const slope = Math.abs(d - line[i - 1][1]) / (u - line[i - 1][0]);
          // A curva fechada entre bordas vizinhas sai mais de lado e cruza a beira em ângulo: o corte dela é medido à parte.
          if (ends[0] === 1) tight = Math.max(tight, slope);
          else steepest = Math.max(steepest, slope);
        }
      });
    });
  }
}
ok(dry > 1000 && cut > 500, `a amostra conferiu a beira (${dry} pontos secos, ${cut} trechos do corte)`);
ok(steepest < 1.6 && tight < 1.8, `o corte ao lado da via não fica a prumo: ${steepest.toFixed(2)} por 1, na curva fechada ${tight.toFixed(2)}`);
if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log(`rampa: ${dry} pontos de borda seca no lugar, ${cut} trechos de corte, o mais íngreme ${steepest.toFixed(2)} por 1 (curva fechada ${tight.toFixed(2)})`);
