// Continuidade da lavanda (Provença): o campo que atravessa várias peças tem de ler como um campo só. Em partidas de verdade
// (semente 5 e mais três), montando cada peça com as opções do `World.build`, confere em cada emenda entre duas peças de lavanda:
// mesma cultura, fileiras num rumo e numa fase só no mundo, planta perto de todo ponto da divisa e dos dois lados dela, e o
// mesmo chão pintado. Perto de um canto em que a lavoura acaba (outro terreno ou outra cultura do lado) o chão desbota e a
// planta rareia de propósito: esse trecho da emenda fica de fora.
import assert from 'node:assert/strict';
import { DEFAULT_RULES, type Placed } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, hexToWorld, opposite } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { synBase } from '../src/render/pieceSig';
import { buildTile, tileCrop, type BuildOpts, type TileBuild } from '../src/render/tileBuilder';
import { TileContext } from '../src/render/tileContext';
import { bandMargins, TULIP_AXIS_X, TULIP_AXIS_Z, TULIP_PITCH, TULIP_ROW_PITCH, TULIP_ROWS } from '../src/render/tulipFields';
import { provenca as theme } from '../src/themes/provenca';

const SEEDS = [5, 13, 27, 44];
/**
 * Limites por qualidade, com folga pequena sobre o medido em 01/01/2027. `gap`: do ponto da divisa à planta mais próxima, de
 * qualquer dos lados (o corredor entre canteiros conta). `reach`: da reta da divisa à planta mais próxima de cada lado.
 */
const QUALITY = [
  { name: 'Alta', quality: 'high', detail: 1, gap: 0.14, reach: 0.065 }, // medido: 0,128 e 0,056
  { name: 'Baixa', quality: 'low', detail: 0.4, gap: 0.165, reach: 0.085 }, // medido: 0,150 e 0,072
] as const;
/** Diferença de cor (canal linear) e de peso da pintura de lavoura entre os dois lados, no mesmo ponto. Medido: 0,0014 e 0. */
const COLOR_TOL = 0.004, PAINT_TOL = 0.01;
/** Desvio transversal da planta à fileira do mundo: o sorteio dá até 0,007. */
const ROW_TOL = 0.008;

type Point = readonly [number, number];
const lib = new Lib();
lib.applyTheme(theme);
const noStreet = { ...theme, hillsideStreet: undefined };
const rows = Array.from({ length: TULIP_ROWS }, (_, i) => 0.5 + (i - (TULIP_ROWS - 1) / 2) * TULIP_ROW_PITCH);
const isCrop = (key: string) => key.startsWith('crop:');
const isLavender = (key: string) => key.startsWith('crop:lavender');
/** Quanto o material pinta as fileiras neste peso de terreno (`cultivated`, em materials.ts). */
const paintOf = (s: readonly number[]) => {
  const u = Math.max(0, Math.min(1, (s[2] - s[3] * 0.21 - 0.36) / 0.42));
  return u * u * (3 - 2 * u);
};
/** Ponto local da peça no mundo. */
function toWorld(p: Placed, x: number, z: number): Point {
  const c = hexToWorld(p.q, p.r), a = (p.rot * Math.PI) / 3;
  return [c.x + x * Math.cos(a) - z * Math.sin(a), c.z + x * Math.sin(a) + z * Math.cos(a)];
}
/** Cor e pesos do chão no ponto do mundo: o triângulo mais alto da malha do chão da peça que o cobre. */
function ground(p: Placed, b: TileBuild, x: number, z: number) {
  const c = hexToWorld(p.q, p.r), a = (p.rot * Math.PI) / 3;
  const u = (x - c.x) * Math.cos(a) + (z - c.z) * Math.sin(a), v = -(x - c.x) * Math.sin(a) + (z - c.z) * Math.cos(a);
  const P = b.pos;
  let top = -Infinity, best: { col: number[]; s: number[] } | undefined;
  for (let i = 0; i < b.groundEnd; i += 9) {
    const den = (P[i + 5] - P[i + 8]) * (P[i] - P[i + 6]) + (P[i + 6] - P[i + 3]) * (P[i + 2] - P[i + 8]);
    if (Math.abs(den) < 1e-10) continue;
    const k0 = ((P[i + 5] - P[i + 8]) * (u - P[i + 6]) + (P[i + 6] - P[i + 3]) * (v - P[i + 8])) / den;
    const k1 = ((P[i + 8] - P[i + 2]) * (u - P[i + 6]) + (P[i] - P[i + 6]) * (v - P[i + 8])) / den;
    const k = [k0, k1, 1 - k0 - k1];
    if (k.some((w) => w < -1e-6)) continue;
    const y = k[0] * P[i + 1] + k[1] * P[i + 4] + k[2] * P[i + 7];
    if (y <= top) continue;
    top = y;
    const mix = (data: Float32Array, size: number) => Array.from({ length: size }, (_, j) => k.reduce((sum, w, n) => sum + w * data[(i / 3 + n) * size + j], 0));
    best = { col: mix(b.col, 3), s: mix(b.splat, 4) };
  }
  return best;
}

const fails: string[] = [];
const check = (ok: boolean, message: string) => { if (!ok) fails.push(message); };
const report: string[] = [];
let besideVillage = 0;

for (const seed of SEEDS) {
  // A partida de `?auto=70`.
  const game = new Game(seed, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('classico'), seed) }, []), rand = mulberry32(seed ^ 0x5eed);
  for (let i = 0; i < 70 && game.current; i++) {
    const move = game.bestMove(rand);
    if (!move) break;
    game.rot = move.rot;
    if (!game.place(move.q, move.r)) break;
    while (game.discardIfStuck());
  }
  const board = game.board;

  // Oráculo da cultura (a regra de `core/cropKin.ts`, refeita aqui): a peça toma a do campo anterior que toca mais bordas dela;
  // no empate, o da vizinha mais antiga; sem nenhum, a da própria semente.
  const source = new Map<Placed, number>();
  for (const p of board.list) {
    if (!p.edges.includes(T.Field)) continue;
    const votes = new Map<number, { n: number; first: number }>();
    for (let w = 0; w < 6; w++) {
      const n = board.get(p.q + DIRS[w][0], p.r + DIRS[w][1]);
      if (p.edges[w] !== T.Field || !n || n.index >= p.index || n.edges[opposite(w)] !== T.Field) continue;
      const v = votes.get(source.get(n)!) ?? { n: 0, first: Infinity };
      votes.set(source.get(n)!, { n: v.n + 1, first: Math.min(v.first, n.index) });
    }
    source.set(p, [...votes].sort(([, a], [, b]) => b.n - a.n || a.first - b.first)[0]?.[0] ?? p.def.seed);
  }
  const lavender = (p: Placed | undefined) => !!p && source.has(p) && tileCrop(theme, source.get(p)!).style === 'lavender';
  const whole = (p: Placed) => p.edges.every((e) => e === T.Village);

  for (const q of QUALITY) {
    const context = new TileContext({ theme, board, quality: q.quality, lib, reliefSeed: seed, levelsEnabled: true, reliefMax: theme.relief?.levels ?? 0, pieceRelief: false, hillsOn: true,
      shoreBanks: true, reliefSoft: true, vivaOn: false, tierForce: null, bays: new Map(), baked: new Map(), surfaces: new Map(), flows: new Map(), widths: new Map(), nbWant: new Map(), shownLevel: 4, shownStage: 1,
      spanSig: () => '' } as unknown as ConstructorParameters<typeof TileContext>[0]);
    const optsOf = (p: Placed): BuildOpts => ({
      detail: q.detail, tier: context.tierOf(p.q, p.r), synergies: synBase(p.synergies, p.rot), houses: lib.houseMeta, villageCore: context.coreAt(p.def, p), coreMark: lib.coreMark,
      special: p.def.special, center: p.index === 0, eraMark: p.eraMark, site: p.site, wonder: p.wonder, fieldPose: p.def.edges.includes(T.Field) ? { ...hexToWorld(p.q, p.r), turn: p.rot } : undefined,
      bandMargins: bandMargins(theme, p.def, p, board, (n) => context.cropSeedAt(n.def, n)), cropSeed: context.cropSeedAt(p.def, p), ...context.hillFor(p.def, p),
    }) as BuildOpts;
    const builds = new Map<Placed, TileBuild>();
    const build = (p: Placed) => builds.get(p) ?? builds.set(p, buildTile(p.def.edges, p.def.seed, theme, optsOf(p))).get(p)!;
    const plants = (p: Placed) => build(p).decos.filter((d) => isLavender(d.key)).map((d) => toWorld(p, d.x, d.z));
    const built = (p: Placed) => build(p).decos.filter((d) => !/^(crop:|grass|flower)/.test(d.key)).map((d) => toWorld(p, d.x, d.z));

    let pieces = 0, seams = 0, points = 0, worstGap = 0, worstReach = 0, worstColor = 0, worstPaint = 0;
    for (const p of board.list) {
      const at = `semente ${seed}, ${q.name}, peça (${p.q}, ${p.r})`;
      if (!p.edges.includes(T.Field)) continue;
      const crops = build(p).decos.filter((d) => isCrop(d.key));
      if (!lavender(p)) {
        check(!crops.some((d) => isLavender(d.key)), `${at}: lavanda numa peça de outra cultura`);
        continue;
      }
      pieces++;
      const other = crops.find((d) => !isLavender(d.key));
      check(!other && crops.length > 0, `${at}: a peça é do campo de lavanda e plantou ${other?.key ?? 'nada'}`);

      // Fileiras: rumo e fase do mundo, as mesmas em toda peça.
      let off = 0;
      for (const [x, z] of plants(p)) {
        const phase = (x * TULIP_AXIS_X + z * TULIP_AXIS_Z) / TULIP_PITCH, f = phase - Math.floor(phase);
        off = Math.max(off, Math.min(...rows.map((row) => Math.abs(f - row))) * TULIP_PITCH);
      }
      check(off <= ROW_TOL, `${at}: planta a ${off.toFixed(4)} da fileira do mundo (até ${ROW_TOL})`);

      // A rua de meia encosta não mexe na lavoura, nem na que encosta na aldeia.
      const a = build(p), b = buildTile(p.def.edges, p.def.seed, noStreet, optsOf(p));
      assert.deepEqual([a.decos, a.pos, a.col, a.splat], [b.decos, b.pos, b.col, b.splat], `${at}: a lavoura mudou com a rua de meia encosta`);

      for (let w = 0; w < 6; w++) {
        const n = board.get(p.q + DIRS[w][0], p.r + DIRS[w][1]);
        if (!n) continue;
        const c = hexToWorld(p.q, p.r), d = hexToWorld(n.q, n.r);
        if (whole(n)) {
          besideVillage++;
          // Nada da aldeia (a casa que recua para a rua passar, o muro de arrimo) avança sobre a lavanda.
          for (const deco of build(n).decos.filter((o) => /^(wall:|roof:|mureta)/.test(o.key))) {
            const [x, z] = toWorld(n, deco.x, deco.z);
            check(Math.hypot(x - d.x, z - d.z) <= Math.hypot(x - c.x, z - c.z), `${at}, borda ${w}: ${deco.key} da aldeia vizinha dentro da lavanda`);
          }
        }
        if (p.edges[w] !== T.Field || n.index < p.index || n.edges[opposite(w)] !== T.Field || !lavender(n)) continue;
        seams++;
        const edge = `${at}, borda ${w} com (${n.q}, ${n.r})`;
        const nx = (d.x - c.x) / Math.sqrt(3), nz = (d.z - c.z) / Math.sqrt(3), mx = (c.x + d.x) / 2, mz = (c.z + d.z) / 2;

        /** A lavoura segue inteira no canto da ponta `end` (-1 ou 1): nas duas peças, a outra borda dele é campo, sem vizinha de outra cultura. */
        const open = (tile: Placed, dir: number, end: number) => [1, 5].every((turn) => {
          const e = (dir + turn) % 6, o = hexToWorld(DIRS[e][0], DIRS[e][1]);
          if ((o.z * nx - o.x * nz) * end <= 0) return true;
          const beyond = board.get(tile.q + DIRS[e][0], tile.r + DIRS[e][1]);
          return tile.edges[e] === T.Field && (!beyond || beyond.edges[opposite(e)] !== T.Field || lavender(beyond));
        });
        const ends = [-1, 1].map((end) => open(p, w, end) && open(n, opposite(w), end));

        for (const [tile, sign] of [[p, -1], [n, 1]] as const) {
          const near = plants(tile).filter(([x, z]) => Math.abs((z - mz) * nx - (x - mx) * nz) < 0.4);
          const reach = Math.min(Infinity, ...near.map(([x, z]) => ((x - mx) * nx + (z - mz) * nz) * sign));
          worstReach = Math.max(worstReach, reach);
          check(reach <= q.reach, `${edge}: o lado (${tile.q}, ${tile.r}) para a ${reach.toFixed(3)} da divisa (até ${q.reach})`);
        }

        const all = [...plants(p), ...plants(n)], solid = [...built(p), ...built(n)];
        for (let k = -20; k <= 20; k++) {
          const t = k * 0.02;
          // Junto do meio os dois cantos pesam; para as pontas, só o dela.
          if (Math.abs(t) < 0.19 ? !(ends[0] && ends[1]) : !ends[t < 0 ? 0 : 1]) continue;
          const x = mx - nz * t, z = mz + nx * t;
          const ga = ground(p, build(p), x - nx * 0.002, z - nz * 0.002), gb = ground(n, build(n), x + nx * 0.002, z + nz * 0.002);
          const here = `${edge}, a ${t.toFixed(2)} do meio`;
          if (!ga || !gb) {
            check(false, `${here}: sem chão`);
            continue;
          }
          const color = Math.max(...ga.col.map((v, j) => Math.abs(v - gb.col[j])));
          const paint = Math.max(1 - paintOf(ga.s), 1 - paintOf(gb.s));
          worstColor = Math.max(worstColor, color);
          worstPaint = Math.max(worstPaint, paint);
          check(color <= COLOR_TOL, `${here}: cor do chão difere ${color.toFixed(4)} entre os lados (até ${COLOR_TOL})`);
          check(paint <= PAINT_TOL, `${here}: falta ${paint.toFixed(3)} da pintura de lavoura num dos lados (até ${PAINT_TOL})`);
          // Casa, muro, árvore e o que mais se constrói ali abrem o campo de propósito.
          if (solid.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 0.12)) continue;
          points++;
          const gap = Math.min(...all.map(([px, pz]) => Math.hypot(px - x, pz - z)));
          worstGap = Math.max(worstGap, gap);
          check(gap <= q.gap, `${here}: planta mais próxima a ${gap.toFixed(3)} (até ${q.gap})`);
        }
      }
    }
    // Para o teste não passar vazio (medido na semente 5: 19 peças e 22 emendas; a menor das quatro tem 12 e 12).
    const [minPieces, minSeams] = seed === 5 ? [16, 19] : [10, 10];
    check(pieces >= minPieces && seams >= minSeams, `semente ${seed}, ${q.name}: só ${pieces} peças e ${seams} emendas de lavanda (mínimo ${minPieces} e ${minSeams})`);
    check(points >= seams * 10, `semente ${seed}, ${q.name}: só ${points} pontos medidos em ${seams} emendas`);
    report.push(`semente ${seed}, ${q.name}: ${pieces} peças, ${seams} emendas, ${points} pontos; vão ${worstGap.toFixed(3)}, alcance ${worstReach.toFixed(3)}, cor ${worstColor.toFixed(4)}, pintura ${worstPaint.toFixed(3)}`);
  }
}
check(besideVillage >= 2, `só ${besideVillage} encontros de lavanda com aldeia inteira`);

for (const line of report) console.log(line);
if (fails.length) {
  for (const f of fails.slice(0, 20)) console.error('FALHOU:', f);
  console.error(`lavender-seams: ${fails.length} falha(s)`);
  process.exit(1);
}
console.log(`lavender-seams: a lavanda segue contínua (${besideVillage} encontros com aldeia inteira)`);
