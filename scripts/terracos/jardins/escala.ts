// Mede as instâncias finais de buildTile e as caixas das malhas de Lib nas quatro eras.
import { T } from '../../../src/core/tiles';
import { gardenStudy } from '../../../src/render/boardClarity';
import { Lib } from '../../../src/render/lib';
import { buildTile, type Deco } from '../../../src/render/tileBuilder';
import { THEMES } from '../../../src/themes/themes';

const MIN_SY = 1.41;
// Unidade local do tabuleiro, em que o raio de cada hexágono é 1.
const MIN_WALL = 0.095;
const MIN_HOUSE = 0.11;
const EPS = 1e-6;

if (!gardenStudy) throw new Error('O runner deve ativar ?jardins=vivos antes de carregar o teste.');

const V = T.Village, G = T.Grass, W = T.Water, F = T.Field, R = T.Rail;
const cases = [
  { name: 'vila inteira', edges: [V, V, V, V, V, V] },
  { name: 'vila mista', edges: [V, V, F, G, V, G] },
  { name: 'vila com ferrovia', edges: [V, R, V, V, R, G] },
  { name: 'vila ribeirinha', edges: [W, V, V, W, V, G] },
  { name: 'vila à beira do lago', edges: [W, V, W, V, W, G] },
];

type Group = 'vila' | 'moinho' | 'doca';
type Sample = { ref: string; sy: number; width: number; depth: number; wall: number; house: number };
const counts = () => ({ vila: 0, moinho: 0, doca: 0 });
const totals = counts();
const extremes: Record<Group, Sample[]> = { vila: [], moinho: [], doca: [] };
const problems: string[] = [];
let problemCount = 0, tiles = 0, eraChecks = 0;
function fail(detail: string) {
  problemCount++;
  if (problems.length < 20) problems.push(detail);
}

const lib = new Lib();
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const bounds = [0, 1, 2, 3].map((era) => {
    lib.setEra(era);
    return theme.houses.map((_, i) => {
      const wall = lib.geo(`wall:${i}`), roof = lib.geo(`roof:${i}`);
      if (!wall || !roof) throw new Error(`${theme.id}, era ${era}: kit ${i} incompleto`);
      wall.computeBoundingBox();
      roof.computeBoundingBox();
      return { wall: wall.boundingBox!, roof: roof.boundingBox! };
    });
  });

  const coverage = counts();
  for (const test of cases) for (let i = 0; i < 32; i++) {
    const seed = 1 + i * 7919;
    const detail = i % 2 ? 0.4 : 1;
    const { decos } = buildTile(test.edges, seed, theme, { detail, houses: lib.houseMeta });
    tiles++;
    const walls = decos.filter((d) => d.key.startsWith('wall:'));
    const roofs = decos.filter((d) => d.key.startsWith('roof:'));
    const waterside = decos.find((d) => d.key === 'wheel' || d.key === 'pier');
    // Os anexos das construções internas precedem as moradias comuns na saída de buildTile.
    const bankHouse = waterside && walls.find((d) => d.key === 'wall:0' && Math.hypot(d.x - waterside.x, d.z - waterside.z) < 0.21);
    const tileRef = `${theme.id} / ${test.name} / semente ${seed} / detalhe ${detail}`;
    if (waterside && !bankHouse) fail(`${tileRef}: ${waterside.key} sem casa na margem`);
    const samePose = (a: Deco, b: Deco) => a.x === b.x && a.y === b.y && a.z === b.z && a.ry === b.ry;
    const paired = new Set<Deco>();

    for (const wall of walls) {
      const id = Number(wall.key.slice(5));
      const group: Group = wall === bankHouse ? waterside!.key === 'wheel' ? 'moinho' : 'doca' : 'vila';
      const ref = `${tileRef} / ${group} / ${wall.key}`;
      totals[group]++;
      coverage[group]++;
      const roof = roofs.find((d) => d.key === `roof:${id}` && samePose(wall, d) && !paired.has(d));
      if (!roof) {
        fail(`${ref}: parede sem telhado pareado`);
        continue;
      }
      paired.add(roof);
      if ([wall.sx, wall.sy, wall.sz].some((s) => !Number.isFinite(s) || s <= 0)) fail(`${ref}: escala não positiva ou inválida`);
      if (wall.sy + EPS < MIN_SY) fail(`${ref}: sy ${wall.sy.toFixed(3)} < ${MIN_SY}`);
      if (roof.sx !== wall.sx || roof.sy !== wall.sy || roof.sz !== wall.sz) fail(`${ref}: parede e telhado em escalas diferentes`);

      for (const [era, kits] of bounds.entries()) {
        const box = kits[id];
        const width = (box.wall.max.x - box.wall.min.x) * wall.sx;
        const depth = (box.wall.max.z - box.wall.min.z) * wall.sz;
        const height = (box.wall.max.y - box.wall.min.y) * wall.sy;
        const house = Math.max(box.wall.max.y * wall.sy, box.roof.max.y * roof.sy) - Math.min(box.wall.min.y * wall.sy, box.roof.min.y * roof.sy);
        const eraRef = `${ref} / era ${era}`;
        if ([width, depth, height].some((dim) => !Number.isFinite(dim) || dim + EPS < MIN_WALL) || !Number.isFinite(house) || house + EPS < MIN_HOUSE) {
          fail(`${eraRef}: parede ${width.toFixed(3)} × ${depth.toFixed(3)} × ${height.toFixed(3)}, altura total ${house.toFixed(3)}`);
        }
        const sample = { ref: eraRef, sy: wall.sy, width, depth, wall: height, house };
        extremes[group].push(sample);
        eraChecks++;
      }
    }
    if (paired.size !== roofs.length) fail(`${tileRef}: ${roofs.length - paired.size} telhado(s) sem parede pareada`);
  }

  for (const [group, n] of Object.entries(coverage)) {
    if (!n) fail(`${theme.id}: amostra sem ${group}`);
  }
  console.log(`${theme.id}: ${coverage.vila} vila, ${coverage.moinho} moinho, ${coverage.doca} doca`);
}

console.log(`${THEMES.length} temas, ${tiles} peças, ${totals.vila + totals.moinho + totals.doca} casas, ${eraChecks} medições por era`);
for (const [group, samples] of Object.entries(extremes)) {
  for (const [name, metric] of [['menor sy', 'sy'], ['menor altura de parede', 'wall'], ['menor altura total', 'house']] as const) {
    const s = samples.reduce<Sample | undefined>((best, a) => !best || a[metric] < best[metric] ? a : best, undefined);
    if (s) console.log(`${group}, ${name}: ${s.ref}, sy ${s.sy.toFixed(3)}, parede ${s.width.toFixed(3)} × ${s.depth.toFixed(3)} × ${s.wall.toFixed(3)}, altura total ${s.house.toFixed(3)}`);
  }
}
if (problemCount) {
  for (const problem of problems) console.error(problem);
  throw new Error(`${problemCount} violações nos ensaios de escala e pareamento.`);
}
