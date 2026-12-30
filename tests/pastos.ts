// O que a interação de borda põe na peça fica no seco: cercado, bichos, quem cuida deles e as construções. E a água acaba na margem.
// O oráculo é a malha que vai para a tela: um ponto está na água quando há lâmina d'água por cima do chão dele. As distâncias do montador
// (`clear`, `dryRing`) não entram. As partidas são de verdade, com a vizinhança (relevo, bocas de rio) que cada peça tem no jogo.
import { DEFAULT_RULES, type Placed } from '../src/core/board';
import { Game } from '../src/core/game';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { flowBase, synBase } from '../src/render/pieceSig';
import { TileContext } from '../src/render/tileContext';
import { buildTile, waterReach, type TileBuild } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

const lib = new Lib();
let fails = 0;
const fail = (msg: string) => {
  fails++;
  if (fails <= 20) console.log('  ✗ ' + msg);
};

/** Altura do triângulo mais alto da malha que cobre o ponto (-9 se nenhum). */
const topAt = (P: ArrayLike<number>, end: number, x: number, z: number) => {
  let y = -9;
  for (let i = 0; i < end; i += 9) {
    const ax = P[i], az = P[i + 2], bx = P[i + 3], bz = P[i + 5], cx = P[i + 6], cz = P[i + 8];
    const D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(D) < 1e-9) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D, w = 1 - u - v;
    if (u > -1e-4 && v > -1e-4 && w > -1e-4) y = Math.max(y, u * P[i + 1] + v * P[i + 4] + w * P[i + 7]);
  }
  return y;
};
const wetIn = (b: TileBuild) => (x: number, z: number) => {
  const w = topAt(b.water, b.water.length, x, z);
  return w > -8 && topAt(b.pos, b.groundEnd, x, z) < w;
};

const play = (seed: number, mode: 'classico' | 'relevo' | 'terra', n: number) => {
  const game = new Game(seed, { ...DEFAULT_RULES, ...modeRules(modeById(mode), seed) }, []), rnd = mulberry32(seed + 5);
  while (game.current && game.board.list.length < n) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    if (!game.place(m.q, m.r)) break;
  }
  return game;
};

/** Meia largura do pé de cada construção de borda, em escala 1: o que não pode ficar sobre a água. */
const FOOT: Record<string, number> = { logs: 0.06, apiary: 0.06, mill: 0.06 };
/** Raio do anel de estacas do cercado, em escala 1, medido no kit. */
let ring = 0;
let pens = 0, works = 0, shores = 0;

for (const [mode, seed] of [['classico', 31], ['classico', 18], ['relevo', 6], ['terra', 3], ['terra', 5], ['classico', 4], ['classico', 5], ['classico', 10]] as const) {
  const game = play(seed, mode, 60), relief = !!game.rules.relief;
  // As três últimas partidas entram pelos platôs à beira d'água: um tema basta.
  for (const theme of mode === 'classico' && seed <= 10 ? THEMES.filter((t) => t.id === 'provenca') : THEMES) {
    lib.applyTheme(theme);
    const kit = lib.geo('fence')!.attributes.position;
    ring = 0;
    for (let i = 0; i < kit.count; i++) ring = Math.max(ring, Math.hypot(kit.getX(i), kit.getZ(i)));
    const ctx = new TileContext({
      theme, board: game.board, quality: 'high', lib, unwarp: undefined, reliefSeed: seed, levelsEnabled: true, reliefMax: relief ? 2 : theme.relief?.levels ?? 0,
      pieceRelief: relief, hillsOn: true, shoreBanks: true, reliefSoft: true, vivaOn: true, tierForce: null, bays: new Map(), baked: new Map(), surfaces: new Map(),
      flows: new Map(), widths: new Map(), nbWant: new Map(), shownLevel: 4, shownStage: 1, spanSig: () => '',
    } as unknown as ConstructorParameters<typeof TileContext>[0]);
    const build = (p: Placed) => {
      const widths = flowBase(ctx.widthsAt(p.q, p.r, p.def, p.rot), p.rot);
      const b = buildTile(p.def.edges, p.def.seed, theme, {
        detail: 1, tier: ctx.tierOf(p.q, p.r), synergies: synBase(p.synergies, p.rot), houses: lib.houseMeta, villageCore: ctx.coreAt(p.def, p), coreMark: lib.coreMark,
        special: p.def.special, ...ctx.hillFor(p.def, p), center: p.index === 0, eraMark: p.eraMark, site: p.site, wonder: p.wonder, widths, spring: p.spring,
        levels: ctx.levelsFor(p.q, p.r, p.rot, p.def),
      });
      return { b, reach: waterReach(p.def.edges, p.def.seed, widths, p.def.special) };
    };
    for (const p of game.board.list) {
      const water = p.edges.includes(T.Water), high = water && mode === 'classico' && ctx.levelOf(p.q, p.r) > 0 && theme.id === 'provenca';
      const farm = !!theme.farmstead && p.edges.includes(T.Field);
      if (!p.synergies.length && !high && !farm) continue;
      const { b, reach } = build(p), wet = water ? wetIn(b) : () => false, at = `${theme.id} ${mode} semente ${seed} em ${p.q},${p.r}`;
      for (const d of b.decos) {
        if (FOOT[d.key]) {
          works++;
          for (let k = 0; k < 8; k++) if (wet(d.x + Math.cos(k * Math.PI / 4) * FOOT[d.key] * d.sx, d.z + Math.sin(k * Math.PI / 4) * FOOT[d.key] * d.sx)) {
            fail(`${at}: ${d.key} sobre a água`);
            break;
          }
          // Quem trabalha nela está por perto, e nenhuma casa cai em cima da construção: o meio dela fica fora de todo beiral.
          const hand = b.decos.find((o) => /^folk:(axe|hoe|sack)$/.test(o.key) && Math.hypot(o.x - d.x, o.z - d.z) < 0.32);
          if (!hand) fail(`${at}: ${d.key} sem ninguém trabalhando`);
          else if (wet(hand.x, hand.z)) fail(`${at}: ${hand.key} de ${d.key} na água`);
          for (const h of b.decos) if (h.key.startsWith('wall:')) {
            const e = lib.houseMeta[Number(h.key.slice(5))].eaves!, dx = d.x - h.x, dz = d.z - h.z, c = Math.cos(h.ry), n = Math.sin(h.ry);
            if (Math.abs(dx * c - dz * n) < e[0] * h.sx && Math.abs(dx * n + dz * c) < e[1] * h.sz) fail(`${at}: ${d.key} dentro de uma casa`);
          }
        }
        if (d.key === 'fire' && wet(d.x, d.z)) fail(`${at}: fogueira na água`);
        if (d.key !== 'fence') continue;
        pens++;
        let posts = 0;
        for (let k = 0; k < 24; k++) if (wet(d.x + Math.cos(k * Math.PI / 12) * ring * d.sx, d.z + Math.sin(k * Math.PI / 12) * ring * d.sz)) posts++;
        if (posts) fail(`${at}: ${posts} de 24 pontos da cerca sobre a água`);
        const near = b.decos.filter((o) => Math.hypot(o.x - d.x, o.z - d.z) < ring * d.sx + 0.1);
        const herd = near.filter((o) => o.key === 'animal'), folk = near.filter((o) => o.key.startsWith('folk:'));
        if (herd.length < 3) fail(`${at}: cercado com ${herd.length} bichos`);
        for (const o of [...herd, ...folk]) if (wet(o.x, o.z)) fail(`${at}: ${o.key} do cercado na água`);
        for (const f of folk) if (herd.some((a) => Math.hypot(a.x - f.x, a.z - f.z) < 0.07)) fail(`${at}: ${f.key} em cima de um bicho`);
      }
      if (!high) continue;
      // Na peça de platô, a água à vista não passa da margem: perto de todo ponto molhado há leito (a menos de 0,02 da linha d'água).
      shores++;
      const bed: [number, number][] = [], seen: [number, number][] = [];
      for (let x = -0.98; x < 1; x += 0.04) for (let z = -0.98; z < 1; z += 0.04) {
        const e = reach!(x, z);
        if (e < 0.02) bed.push([x, z]);
        else if (e < 0.4 && wet(x, z)) seen.push([x, z]);
      }
      const far = seen.find(([x, z]) => !bed.some(([a, c]) => Math.hypot(a - x, c - z) < 0.085));
      if (far) fail(`${at}: água solta no barranco em ${far.map((v) => v.toFixed(2)).join(', ')}`);
    }
  }
}
if (pens < 60 || works < 150 || shores < 10) fail(`amostra pequena demais: ${pens} cercados, ${works} construções, ${shores} margens de platô`);
console.log(`pastos: ${pens} cercados, ${works} construções de borda e ${shores} margens de platô conferidos`);
if (fails) {
  console.log(`${fails} falha(s)`);
  process.exit(1);
}
