// Relevo de dentro da peça por tema (`Theme.relief.peaks` e `Theme.relief.knoll`, rodada 3 da D61), com `buildTile` em Node:
// o corte entre serra e morro só troca o tipo (o morro que já era morro não muda, e quase a mesma quantidade de peças tem relevo); sem os campos a peça sai igual à de antes; o morro
// alto cresce só na altura; o arvoredo do morro fica em cima do morro, com as árvores de `slopeTrees`, e não mexe no chão.
import { T } from '../src/core/tiles';
import { HILL, hillProfile } from '../src/render/relief';
import { buildTile, type TileBuild } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';
import type { Theme } from '../src/themes/types';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};
const same = (a: ArrayLike<number>, b: ArrayLike<number>) => a.length === b.length && Array.prototype.every.call(a, (v: number, i: number) => v === b[i]);
const sig = (b: TileBuild) => b.decos.map((d) => `${d.key}:${d.x.toFixed(6)},${d.y.toFixed(6)},${d.z.toFixed(6)},${d.ry.toFixed(5)},${d.sx.toFixed(5)},${d.sy.toFixed(5)}`).join('|');
const withRelief = (theme: Theme, extra: Partial<NonNullable<Theme['relief']>>): Theme => ({ ...theme, relief: { ...theme.relief!, ...extra } });
const reliefOf = (b: TileBuild) => b.decos.find((d) => d.key === 'peak' || d.key === 'hill');

const base = { detail: 0.4, houses: [] };
const G = T.Grass, F = T.Forest, W = T.Water, V = T.Village;
const layouts: T[][] = [[G, G, G, G, G, G], [G, G, G, F, F, G], [F, F, F, F, G, G], [G, V, G, G, F, G], [G, W, G, G, W, G]];
const SEEDS = 260;

const serras = THEMES.filter((t) => t.relief?.style === 'serra' && t.relief.amp > 0);
ok(serras.length >= 5, `há temas de serra para conferir (${serras.length})`);
const tuned = THEMES.filter((t) => t.relief?.peaks !== undefined || t.relief?.knoll);
ok(tuned.length >= 1, 'algum tema usa o corte de serras ou o morro próprio');
for (const t of tuned) {
  const r = t.relief!;
  ok(r.style === 'serra', `${t.id}: o corte de serras e o morro próprio só valem no estilo 'serra'`);
  ok(r.peaks === undefined || (r.peaks >= 0 && r.peaks <= 1), `${t.id}: peaks entre 0 e 1`);
  ok((r.knoll?.tall ?? 1) >= 0.5 && (r.knoll?.tall ?? 1) <= 2, `${t.id}: knoll.tall entre 0,5 e 2`);
  ok((r.knoll?.trees ?? 0) >= 0 && (r.knoll?.trees ?? 0) <= 8, `${t.id}: knoll.trees entre 0 e 8`);
}

let tiles = 0, groves = 0, grovesTrees = 0, tallest = 0;
for (const theme of serras) {
  // 1. Os campos no valor padrão não mudam nada: a peça sai igual à do tema sem eles.
  const bare = withRelief(theme, { peaks: undefined, knoll: undefined });
  const dflt = withRelief(theme, { peaks: 0.55, knoll: { tall: 1, trees: 0 } });
  // 2. O corte entre serra e morro: o mesmo relevo, no mesmo lugar e giro, em qualquer corte.
  const allHill = withRelief(bare, { peaks: 0 }), allPeak = withRelief(bare, { peaks: 1 }), few = withRelief(bare, { peaks: 0.2 });
  // 3. O morro alto e o arvoredo.
  const high = withRelief(allHill, { knoll: { tall: 1.5 } });
  const wooded = withRelief(allHill, { knoll: { trees: 5 } });
  const slope = new Set((theme.relief!.slopeTrees?.length ? theme.forest.filter((k) => theme.relief!.slopeTrees!.includes(k.geo)) : theme.forest).map((k) => `tree:${k.geo}`));
  let had = 0, peaksFew = 0, hadFew = 0, anyA = 0, anyH = 0, anyP = 0;
  for (const edges of layouts) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const a = buildTile(edges, seed, bare, base), b = buildTile(edges, seed, dflt, base);
      if (seed <= 60) ok(same(a.pos, b.pos) && sig(a) === sig(b), `${theme.id}: os campos no padrão não mudam a peça (${seed})`);
      const ra = reliefOf(a), rh = reliefOf(buildTile(edges, seed, allHill, base)), rp = reliefOf(buildTile(edges, seed, allPeak, base)), rf = reliefOf(buildTile(edges, seed, few, base));
      // A serra e o morro têm pegadas diferentes: em poucas peças um cabe e o outro não. Fora isso, o corte só troca o tipo.
      ok(!rh || rh.key === 'hill', `${theme.id}: corte 0 = só morro (${seed})`);
      ok(!rp || rp.key === 'peak', `${theme.id}: corte 1 = só serra (${seed})`);
      // O corte menor só tira serras: quem era morro no corte padrão sai igual, no mesmo lugar, giro e tamanho.
      if (ra?.key === 'hill') ok(!!rf && rf.key === 'hill' && rf.x === ra.x && rf.z === ra.z && rf.ry === ra.ry && rf.sy === ra.sy, `${theme.id}: o morro do corte padrão não muda no corte menor (${seed})`);
      // E a serra que fica no corte menor é a mesma do corte padrão.
      if (rf?.key === 'peak') ok(!!ra && ra.key === 'peak' && rf.x === ra.x && rf.z === ra.z && rf.ry === ra.ry && rf.sy === ra.sy, `${theme.id}: a serra do corte menor é a do corte padrão (${seed})`);
      anyA += ra ? 1 : 0;
      anyH += rh ? 1 : 0;
      anyP += rp ? 1 : 0;
      if (rf) (hadFew++, (peaksFew += rf.key === 'peak' ? 1 : 0));
      if (!rh) continue;
      had++;
      tiles++;

      // Morro alto: só a altura muda, e na proporção pedida.
      const bh = buildTile(edges, seed, high, base), hh = reliefOf(bh)!;
      ok(hh.key === 'hill' && hh.x === rh.x && hh.z === rh.z && hh.sx === rh.sx && hh.sz === rh.sz && Math.abs(hh.sy / rh.sy - 1.5) < 1e-9, `${theme.id}: o morro alto cresce só na altura (${seed})`);
      tallest = Math.max(tallest, HILL.h * hh.sy);

      // Arvoredo: o morro não muda; as árvores a mais ficam em cima dele, são das que sobem a encosta e pisam na superfície dele.
      const plain = buildTile(edges, seed, allHill, base), bw = buildTile(edges, seed, wooded, base), hw = reliefOf(bw)!;
      ok(hw.x === rh.x && hw.z === rh.z && hw.sy === rh.sy, `${theme.id}: o arvoredo não mexe no morro (${seed})`);
      const cr = Math.cos(hw.ry), sr = Math.sin(hw.ry);
      const onHill = (b: TileBuild) => b.decos.filter((d) => d.key.startsWith('tree:') && d.y > 0.002).filter((d) => {
        const dx = d.x - hw.x, dz = d.z - hw.z, dist = Math.hypot((dx * cr - dz * sr) / (HILL.r * hw.sx), (dx * sr + dz * cr) / (HILL.r * hw.sz));
        ok(dist < 1, `${theme.id}: árvore erguida fora do morro (${seed})`);
        ok(Math.abs(d.y - (HILL.h * hillProfile(dist) * hw.sy - 0.004)) < 1e-6, `${theme.id}: a árvore pisa na superfície do morro (${seed})`);
        ok(slope.has(d.key), `${theme.id}: só as árvores de slopeTrees sobem o morro (${d.key}, ${seed})`);
        return true;
      }).length;
      const before = onHill(plain), after = onHill(bw);
      ok(after >= before, `${theme.id}: o arvoredo não tira árvore do morro (${seed})`);
      if (!edges.includes(F)) {
        ok(before === 0, `${theme.id}: sem borda de mata e sem arvoredo, o morro só tem moitas (${seed})`);
        groves++;
        grovesTrees += after;
      }
    }
  }
  ok(had > 40, `${theme.id}: a amostra tem peças com relevo (${had})`);
  // Com corte de 0,2 as serras ficam perto de um quinto das peças com relevo.
  ok(Math.abs(peaksFew / hadFew - 0.2) < 0.09, `${theme.id}: corte 0,2 dá ~20% de serras (${((peaksFew / hadFew) * 100).toFixed(0)}%)`);
  // O corte quase não muda quantas peças têm relevo (só as poucas em que a outra pegada não cabe).
  ok(Math.abs(anyH - anyP) / anyA < 0.12 && Math.abs(hadFew - anyA) / anyA < 0.06, `${theme.id}: o corte quase não muda quem tem relevo (${anyA} no padrão, ${anyH} só morros, ${anyP} só serras, ${hadFew} no corte 0,2)`);
}
// O arvoredo aparece de fato: em média bem mais de 3 das 5 a 8 árvores pedidas acham lugar no morro sem mata.
ok(groves > 100 && grovesTrees / groves > 3, `o morro sem mata ganha arvoredo (${(grovesTrees / Math.max(1, groves)).toFixed(1)} árvores em média)`);
// O morro alto continua baixo o bastante para não tapar a casa de trás (a serra vai a ~0,9).
ok(tallest < 0.75, `o morro mais alto da amostra com tall 1,5 fica abaixo de 0,75 (${tallest.toFixed(2)})`);

// Os temas como estão: o morro mais alto de cada um, na peça da pilha (sem platô).
for (const theme of THEMES.filter((t) => t.relief?.knoll?.tall)) {
  let top = 0;
  for (const edges of layouts) for (let seed = 1; seed <= SEEDS; seed++) for (const d of buildTile(edges, seed, theme, base).decos) if (d.key === 'hill') top = Math.max(top, HILL.h * d.sy);
  ok(top > 0 && top < 0.75, `${theme.id}: o morro mais alto do tema fica abaixo de 0,75 (${top.toFixed(2)})`);
}

console.log(`relevo da peça: ${serras.length} temas de serra, ${tiles} peças com relevo; morro sem mata com arvoredo: ${(grovesTrees / Math.max(1, groves)).toFixed(1)} árvores em média; morro alto até ${tallest.toFixed(2)}`);
if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log('OK');
