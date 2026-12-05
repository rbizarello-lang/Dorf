// A praça do Centro da vila assenta no relevo (05/12/2026). Com as Encostas, a peça inicial aplaina o miolo para o Centro; até
// aqui o patamar ficava na cota 0 e, com a encosta subindo em toda a volta, a praça ficava no fundo de um buraco recortado no
// morro (a Nova Inglaterra chegava a meia unidade abaixo da beira). Agora ela fica na cota média do terreno em volta, como o
// canteiro da maravilha (`coreH` em `buildTile`), e o `World` põe o Centro e os monumentos nessa cota (`riseAt`).
// Em partidas de verdade (todos os temas, várias sementes) confere na superfície desenhada (`HillSurface.at`):
//   1. o miolo da praça é plano;
//   2. a praça fica na média do anel em volta dela (não abaixo de todo o terreno), dentro de PRACA_TOL.
import assert from 'node:assert/strict';
import { DEFAULT_RULES, type Rules } from '../src/core/board';
import { Game } from '../src/core/game';
import { softHill } from '../src/core/hills';
import { mulberry32 } from '../src/core/rng';
import { swellAt } from '../src/core/relief';
import { buildTile } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

const N = Number(process.argv[2] ?? 4);
const PRACA_TOL = 0.03;
let tiles = 0, deepest = 0, bad = 0;
const rows: string[] = [];

for (let seed = 1; seed <= N; seed++) {
  for (const theme of THEMES) {
    const rules: Rules = { ...DEFAULT_RULES, ...theme.rules };
    const g = new Game(seed, rules, []);
    const rnd = mulberry32(seed * 11 + 3);
    for (let guard = 0; g.current && guard < 36; guard++) {
      const m = g.bestMove(rnd);
      if (!m) break;
      g.rot = m.rot;
      if (!g.place(m.q, m.r)) break;
    }
    const p = g.board.get(0, 0)!;
    const swellOf = (q: number, r: number) => (theme.relief?.swell ?? 0.45) * swellAt(seed, q, r);
    const hill = softHill(g.board, p.def, p, undefined, 0.3, swellOf);
    const tile = buildTile(p.def.edges, p.def.seed, theme, { detail: 0.65, hill, hand: softHill(g.board, p.def), houses: [], center: true });
    const s = tile.hill;
    if (!s) continue;
    tiles++;
    const k = theme.centerScale ?? 1;
    const inner = Math.max(0.43, Math.min(0.64, 0.3 * k + 0.03)), outer = inner + 0.22;
    const mid = s.at(0, 0);
    // 1. O miolo é plano.
    for (let a = 0; a < 12; a++) {
      const r = inner * 0.85, y = s.at(Math.cos(a) * r, Math.sin(a) * r);
      if (Math.abs(y - mid) > 0.004) {
        bad++;
        if (rows.length < 12) rows.push(`${theme.id} s${seed}: miolo torto (${y.toFixed(3)} × ${mid.toFixed(3)})`);
        break;
      }
    }
    // 2. A praça na média do terreno em volta.
    let ring = 0;
    for (let a = 0; a < 24; a++) ring += s.at(Math.cos(((a + 0.5) / 24) * Math.PI * 2) * outer, Math.sin(((a + 0.5) / 24) * Math.PI * 2) * outer) / 24;
    deepest = Math.max(deepest, ring - mid);
    if (Math.abs(ring - mid) > PRACA_TOL) {
      bad++;
      if (rows.length < 12) rows.push(`${theme.id} s${seed}: praça a ${mid.toFixed(3)}, terreno em volta a ${ring.toFixed(3)}`);
    }
  }
}

console.log(`centro-praca: ${tiles} peças iniciais, maior desnível praça × anel ${deepest.toFixed(3)}`);
if (rows.length) console.log(rows.join('\n'));
assert.equal(bad, 0, `${bad} praças fora do relevo`);
assert.ok(tiles >= THEMES.length * N - 2, 'quase toda peça inicial tem encosta');
