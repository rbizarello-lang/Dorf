// A parada da estrada (`station`, `render/tileBuilder.ts`) e o portal da vila (`gate`) dividem a mesma beira. Monta peças de estrada com
// vila ao lado e confere, com a conta de sobreposição refeita aqui:
//   1. a parada não entra no pilar do portal (1 em 100 passa: beira curta demais, sem lugar melhor);
//   2. ela não sai da peça;
//   3. a peça continua a ter parada: afastá-la do portal não a tira.
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { buildTile } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

type Box = { x: number; z: number; c: number; s: number; hx: number; hz: number };
const box = (x: number, z: number, ry: number, hx: number, hz: number): Box => ({ x, z, c: Math.cos(ry), s: Math.sin(ry), hx, hz });
/** Quanto um retângulo entra no outro (eixos separadores); 0 quando não se tocam. */
function depth(a: Box, b: Box) {
  let m = Infinity;
  for (const o of [a, b]) for (const [ux, uz] of [[o.c, -o.s], [o.s, o.c]]) {
    const reach = (q: Box) => q.hx * Math.abs(q.c * ux - q.s * uz) + q.hz * Math.abs(q.s * ux + q.c * uz);
    m = Math.min(m, reach(a) + reach(b) - Math.abs((a.x - b.x) * ux + (a.z - b.z) * uz));
  }
  return Math.max(0, m);
}

const INR = Math.sqrt(3) / 2, TILES = 150;
let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) { fails++; console.error('FALHOU:', msg); }
};
for (const theme of THEMES) {
  const lib = new Lib();
  lib.applyTheme(theme);
  lib.setEra(2);
  const rng = mulberry32(77);
  let stops = 0, withGate = 0, inPost = 0, out = 0;
  for (let q = 0; q < TILES; q++) {
    // Via que atravessa a peça, com vila encostada numa das bordas dela.
    const edges = Array.from({ length: 6 }, () => Math.floor(rng() * 4) as T), a = Math.floor(rng() * 6), b = (a + 2 + Math.floor(rng() * 3)) % 6;
    edges[a] = edges[b] = T.Rail;
    edges[(a + 1) % 6] = T.Village;
    const { decos } = buildTile(edges, q * 7919 + 13, theme, { detail: 1, houses: lib.houseMeta });
    const stop = decos.find((d) => d.key.startsWith('station')), gate = decos.find((d) => d.key.startsWith('gate:'));
    if (!stop) continue;
    stops++;
    const body = box(stop.x, stop.z, stop.ry, 0.12 * stop.sx, 0.038 * stop.sz);
    if (Math.hypot(stop.x, stop.z) > INR - 0.12) out++;
    if (!gate) continue;
    withGate++;
    if ([-1, 1].some((s) => depth(body, box(gate.x + Math.cos(gate.ry) * s * 0.17, gate.z - Math.sin(gate.ry) * s * 0.17, gate.ry, 0.03, 0.045)) > 0.03)) inPost++;
  }
  ok(stops > TILES * 0.9, `${theme.id}: só ${stops} de ${TILES} peças têm parada`);
  ok(inPost <= withGate * 0.01, `${theme.id}: a parada entra no pilar do portal em ${inPost} de ${withGate} peças`);
  ok(out === 0, `${theme.id}: ${out} paradas perto demais da borda da peça`);
}
if (fails) process.exit(1);
console.log(`Parada e portal: ${THEMES.length} temas, ${TILES} peças cada; a parada fica livre do pilar`);
