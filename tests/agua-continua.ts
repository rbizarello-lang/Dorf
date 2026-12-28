// Rio contínuo entre peças (leva 29 do estudo visual, `RIO` em tileBuilder.ts), com o `buildTile` de verdade:
//   1. CORRENTEZA: em todo ponto da divisa de água as duas peças levam a água no mesmo sentido e com a mesma força. Antes valia só o braço
//      mais perto, o sentido saltava na emenda e a renda da espuma saía cortada em linha reta;
//   2. CANTO: onde três peças de rio se encontram, com água nas três divisas, não sobra terra acima d'água nas três (era uma ilhota
//      triangular de margem no meio do rio), e as três têm lâmina d'água ali;
//   3. SIRGA: o caminho do cavalo da barca não passa pela margem que ficou debaixo d'água.
//   4. MODOS: o canto fecha em todo modo, com ou sem a Paisagem viva, assim que chega a terceira peça; no Relevo, só com as Encostas e
//      entre peças da mesma altura: onde há corredeira, a margem do canto segura as pedras dela.
// Cada parte confere também o desenho antigo (`?rio=base`), para o teste não passar por medir a coisa errada.
import type { Board, Placed } from '../src/core/board';
import { DIRS, hexToWorld, hkey, INR, opposite } from '../src/core/hex';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { towpaths } from '../src/core/towpath';
import { TileContext, type TileContextHost } from '../src/render/tileContext';
import { buildTile, RIO, WATER_Y, type TileBuild } from '../src/render/tileBuilder';
import { themeById } from '../src/themes/themes';

const N = Number(process.argv[2] ?? 60);
let failed = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok && failed++ < 30) console.error('FALHOU (água contínua):', msg);
};
const theme = themeById('holanda');
const LAND = [T.Grass, T.Forest, T.Field, T.Village];
/** Peça com água nas bordas `wet` e terra sorteada nas outras. */
const edgesOf = (wet: readonly number[], rnd: () => number) => Array.from({ length: 6 }, (_, i) => (wet.includes(i) ? T.Water : LAND[Math.floor(rnd() * LAND.length)]));
const build = (edges: T[], seed: number, widths: number[], flow: number[]): TileBuild => buildTile(edges, seed, theme, { detail: 0.2, houses: [], widths, flow });

/** Correnteza na borda `i`: em cada ponto dela (medido ao longo da borda, no sentido do mundo), o vetor da água. */
function alongEdge(tb: TileBuild, i: number) {
  const a = Math.PI / 6 + (Math.PI / 3) * i, mx = Math.cos(a), mz = Math.sin(a), out: { s: number; f: [number, number] }[] = [];
  for (let k = 0, v = 0; k < tb.water.length; k += 3, v += 2) {
    const x = tb.water[k], z = tb.water[k + 2];
    if (Math.abs(x * mx + z * mz - INR) < 2e-4) out.push({ s: z * mx - x * mz, f: [tb.wflow[v], tb.wflow[v + 1]] });
  }
  return out.sort((p, q) => p.s - q.s);
}
const at = (pts: { s: number; f: [number, number] }[], s: number) => pts.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a));

/** Maior salto da correnteza numa divisa: peça `A` com a vizinha da borda `i`, as duas sem giro. */
function jump(seed: number): number {
  const rnd = mulberry32(seed * 31 + 7), i = Math.floor(rnd() * 6), j = opposite(i), w = 0.22 + rnd() * 0.2;
  const more = (e: number) => [...new Set([e, (e + 1 + Math.floor(rnd() * 5)) % 6, ...(rnd() < 0.4 ? [(e + 1 + Math.floor(rnd() * 5)) % 6] : [])])];
  const side = (e: number, out: number) => {
    const wet = more(e), edges = edgesOf(wet, rnd), widths = Array(12).fill(0), flow = Array(6).fill(0);
    for (const k of wet) (widths[k] = k === e ? w : 0.25 + rnd() * 0.1), (flow[k] = k === e ? out : -out);
    return build(edges, 1000 + Math.floor(rnd() * 1e6), widths, flow);
  };
  const a = alongEdge(side(i, 1), i), b = alongEdge(side(j, -1), j);
  let worst = 0;
  check(a.length > 2 && b.length > 2, `semente ${seed}: a divisa ficou sem água (${a.length} e ${b.length} pontos)`);
  // Na vizinha o ponto da borda corre ao contrário.
  for (const p of a) {
    if (Math.abs(p.s) > w - 0.03) continue;
    const q = at(b, -p.s);
    if (Math.abs(q.s + p.s) < 1e-3) worst = Math.max(worst, Math.hypot(p.f[0] - q.f[0], p.f[1] - q.f[1]));
  }
  return worst;
}

/** Terra acima d'água e lâmina em volta do canto comum de três peças de rio (a pior das três). */
function corner(seed: number) {
  const rnd = mulberry32(seed * 77 + 3), i = Math.floor(rnd() * 6);
  let land = -Infinity, sheet = Infinity;
  for (const turn of [0, 2, 4]) {
    // O canto entre as bordas `c` e `c + 1` de cada uma: `i`, `i + 2` e `i + 4`.
    const c = (i + turn) % 6, wet = [c, (c + 1) % 6, ...(rnd() < 0.4 ? [(c + 3) % 6] : [])], widths = Array(12).fill(0), flow = Array(6).fill(0);
    for (const k of wet) (widths[k] = 0.38), (flow[k] = k === c ? 1 : -1);
    widths[6 + c] = 1;
    const tb = build(edgesOf(wet, rnd), 5000 + Math.floor(rnd() * 1e6), RIO.continuo ? widths : widths.slice(0, 6), flow);
    const a = (Math.PI / 3) * (c + 1), cx = Math.cos(a), cz = Math.sin(a);
    for (let k = 0; k < tb.groundEnd; k += 3) if (Math.hypot(tb.pos[k] - cx, tb.pos[k + 2] - cz) < 0.16) land = Math.max(land, tb.pos[k + 1] - WATER_Y);
    let near = Infinity;
    for (let k = 0; k < tb.water.length; k += 3) near = Math.min(near, Math.hypot(tb.water[k] - cx, tb.water[k + 2] - cz));
    sheet = sheet === Infinity ? near : Math.max(sheet, near);
  }
  return { land, sheet };
}

let worst = 0, worstBase = 0, land = -Infinity, landBase = -Infinity;
for (let s = 1; s <= N; s++) {
  RIO.continuo = true;
  const j = jump(s), c = corner(s);
  worst = Math.max(worst, j);
  land = Math.max(land, c.land);
  check(j < 0.02, `semente ${s}: a correnteza salta ${j.toFixed(3)} na divisa`);
  // A parede da divisa sobe até a linha d'água, então zero vale.
  check(c.land < 1e-4, `semente ${s}: terra ${c.land.toFixed(3)} acima d'água no canto de três rios`);
  check(c.sheet < 0.01, `semente ${s}: a lâmina d'água para a ${c.sheet.toFixed(3)} do canto`);
  RIO.continuo = false;
  worstBase = Math.max(worstBase, jump(s));
  landBase = Math.max(landBase, corner(s).land);
}
RIO.continuo = true;
check(worstBase > 0.2 && landBase > 0.005, `o desenho antigo devia saltar e ter terra no canto (${worstBase.toFixed(3)}, ${landBase.toFixed(3)}): o teste mede a coisa errada`);

// 3. Três peças em volta de um canto: duas com duas bordas de água (o canal) e uma com três. A margem de dentro da curva é o canto.
{
  const cell = (q: number, r: number, index: number, edges: T[]) => ({ key: hkey(q, r), q, r, index, edges }), G = T.Grass, W = T.Water, V = T.Village;
  const A = cell(0, 0, 0, [W, W, V, G, G, G]), B = cell(DIRS[0][0], DIRS[0][1], 1, [G, G, W, W, G, G]), C = cell(DIRS[1][0], DIRS[1][1], 2, [W, G, G, G, W, W]);
  const wells = (p: { q: number; r: number }, c: number) => {
    const o = hexToWorld(p.q, p.r), a = (Math.PI / 3) * (c + 1), k = [Math.cos(Math.PI / 3), Math.sin(Math.PI / 3)];
    return Math.hypot(o.x + Math.cos(a) - k[0], o.z + Math.sin(a) - k[1]) < 1e-6;
  };
  const plain = towpaths([A, B, C], () => true, () => true), wet = towpaths([A, B, C], () => true, () => true, wells);
  const inner = (list: typeof plain) => list.some((c) => c.reaches.some(({ p, a, b }) => (c.side > 0 ? (b + 1) % 6 === a && wells(p, b) : (a + 1) % 6 === b && wells(p, a))));
  check(plain.length === 1 && wet.length === 1, `o canal de duas peças devia ter caminho (${plain.length} sem canto, ${wet.length} com canto)`);
  check(!inner(wet), 'o caminho do cavalo passa pelo canto alagado');
  // As duas margens debaixo d'água: sem caminho.
  check(towpaths([A, B, C], () => true, () => true, () => true).every((c) => !c.reaches.some(({ a, b }) => (a + 1) % 6 === b) || !c.reaches.some(({ a, b }) => (b + 1) % 6 === a)), 'canal com canto alagado dos dois lados ficou com caminho');
}
// 4. As mesmas três peças num tabuleiro de mentira, com as alturas de cada uma: larguras da peça antiga antes e depois da terceira.
{
  const G = T.Grass, W = T.Water;
  const put = (q: number, r: number, index: number, edges: T[], h: number) =>
    ({ key: hkey(q, r), q, r, rot: 0, index, edges, def: { edges, seed: 40 + index }, heights: Array(6).fill(h) }) as unknown as Placed;
  const three = (heights: number[]) => [put(0, 0, 0, [W, W, G, G, G, G], heights[0]), put(DIRS[0][0], DIRS[0][1], 1, [G, G, W, W, G, G], heights[1]), put(DIRS[1][0], DIRS[1][1], 2, [G, G, G, G, W, W], heights[2])];
  const boardOf = (list: Placed[]) => ({ list, get: (q: number, r: number) => list.find((p) => p.q === q && p.r === r) }) as unknown as Board;
  const wells = (vivaOn: boolean, pieceRelief: boolean, hillsOn: boolean, heights = [1, 1, 1]) => {
    const all = three(heights);
    const widths = new Map<number, number[]>(), host = { theme, board: boardOf(all.slice(0, 2)), widths, vivaOn, pieceRelief, hillsOn, reliefMax: pieceRelief ? 2 : 0 };
    const ctx = new TileContext(host as unknown as TileContextHost), first = ctx.widthsNow(all[0]);
    widths.set(all[0].key, first);
    const before = first[6];
    host.board = boardOf(all);
    const now = ctx.widthsNow(all[0]);
    check(now[6] === before || ctx.channelChanged(all[0], now), 'o canto mudou e a peça não entrou na fila de refazer');
    if (!vivaOn) check(now.slice(0, 6).every((w, i) => w === first[i]), 'sem a Paisagem viva, a boca da peça assentada mudou de largura');
    check(!now.slice(7).some(Boolean), 'alagou um canto que não tem três rios');
    return [before, now[6]].join();
  };
  for (const viva of [false, true]) {
    const name = viva ? 'com' : 'sem';
    check(wells(viva, false, true) === '0,1', `Clássico ${name} Paisagem viva: o canto de três rios não alagou`);
    check(wells(viva, true, true) === '0,1', `Relevo ${name} Paisagem viva: o canto de três rios não alagou`);
    for (const heights of [[0, 1, 1], [1, 0, 1], [1, 1, 0]]) check(wells(viva, true, true, heights) === '0,0', `Relevo ${name} Paisagem viva, alturas ${heights}: o canto alagou no meio da corredeira`);
    check(wells(viva, true, false) === '0,0', `Relevo sem Encostas, ${name} Paisagem viva: a água cai de uma peça para a outra e o canto não alaga`);
  }
}
if (failed) {
  console.error(`${failed} falhas`);
  process.exit(1);
}
console.log(`OK: ${N} divisas e ${N} cantos; salto da correnteza até ${worst.toFixed(4)} (antes ${worstBase.toFixed(2)}), chão do canto até ${land.toFixed(3)} (antes +${landBase.toFixed(3)}) da linha d'água.`);
