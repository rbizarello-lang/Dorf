// Relevo de dentro da peça por tema (`Theme.relief.peaks` e `Theme.relief.knoll`, rodada 3 da D61), com `buildTile` em Node:
// o corte entre serra e morro só troca o tipo (o morro que já era morro não muda; como o morro cabe onde a serra não cabia, o corte
// menor nunca deixa o relevo mais raro); sem os campos a peça sai igual à de antes; o morro
// alto cresce só na altura; o arvoredo é só do morro (a serra não ganha), toda árvore a mais fica dentro do morro, pisa na superfície
// dele, é das de `slopeTrees` e fica fora da água, das casas e do marco; com as Encostas a árvore do morro sobe com o morro.
import { DEFAULT_RULES, type Rules } from '../src/core/board';
import { Game } from '../src/core/game';
import { softHill } from '../src/core/hills';
import { modeById, modeRules } from '../src/core/modes';
import { swellAt } from '../src/core/relief';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { BODY } from '../src/render/lib';
import { HILL, hillProfile } from '../src/render/relief';
import { buildTile, FOOT_HALF, type TileBuild } from '../src/render/tileBuilder';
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
const G = T.Grass, F = T.Forest, W = T.Water, V = T.Village, C = T.Field, R = T.Rail;
const layouts: T[][] = [[G, G, G, G, G, G], [G, G, G, F, F, G], [F, F, F, F, G, G], [G, V, G, G, F, G], [G, W, G, G, W, G], [V, V, G, G, C, C], [G, C, C, G, V, G], [W, G, G, V, W, F], [G, R, G, F, R, G], [V, G, W, G, G, W]];
/** Profundidade da água no ponto (interpolada de `wbed` no triângulo da malha da água que o contém), ou -1 fora dela. */
const depthAt = (b: TileBuild, x: number, z: number) => {
  let deep = -1;
  for (let t = 0; t + 9 <= b.water.length; t += 9) {
    const x0 = b.water[t], z0 = b.water[t + 2], x1 = b.water[t + 3], z1 = b.water[t + 5], x2 = b.water[t + 6], z2 = b.water[t + 8];
    const det = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
    if (Math.abs(det) < 1e-12) continue;
    const u = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / det, v = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / det, w = 1 - u - v;
    if (u < 0 || v < 0 || w < 0) continue;
    const i = (t / 3) * 4;
    deep = Math.max(deep, u * b.wbed[i + 3] + v * b.wbed[i + 7] + w * b.wbed[i + 11]);
  }
  return deep;
};
const SEEDS = 260;

const grew: string[] = [];
const serras = THEMES.filter((t) => t.relief?.style === 'serra' && t.relief.amp > 0);
ok(serras.length >= 5, `há temas de serra para conferir (${serras.length})`);
const tuned = THEMES.filter((t) => t.relief?.peaks !== undefined || t.relief?.knoll);
ok(tuned.length >= 1, 'algum tema usa o corte de serras ou o morro próprio');
for (const t of tuned) {
  const r = t.relief!;
  ok(r.peaks === undefined || r.style === 'serra', `${t.id}: o corte de serras só vale no estilo 'serra'`);
  ok(r.peaks === undefined || (r.peaks >= 0 && r.peaks <= 1), `${t.id}: peaks entre 0 e 1`);
  ok((r.knoll?.tall ?? 1) >= 0.5 && (r.knoll?.tall ?? 1) <= 2, `${t.id}: knoll.tall entre 0,5 e 2`);
  ok((r.knoll?.trees ?? 0) >= 0 && (r.knoll?.trees ?? 0) <= 8, `${t.id}: knoll.trees entre 0 e 8`);
}

let tiles = 0, groves = 0, grovesTrees = 0, tallest = 0, added = 0, wettest = -1;
for (const theme of serras) {
  // 1. Os campos no valor padrão não mudam nada: a peça sai igual à do tema sem eles.
  const bare = withRelief(theme, { peaks: undefined, knoll: undefined });
  const dflt = withRelief(theme, { peaks: 0.55, knoll: { tall: 1, trees: 0 } });
  // 2. O corte entre serra e morro: o mesmo relevo, no mesmo lugar e giro, em qualquer corte.
  const allHill = withRelief(bare, { peaks: 0 }), allPeak = withRelief(bare, { peaks: 1 }), few = withRelief(bare, { peaks: 0.2 });
  // 3. O morro alto e o arvoredo.
  const high = withRelief(allHill, { knoll: { tall: 1.5 } });
  // O arvoredo é conferido sem a arrumação da vegetação (fileiras, pomar e árvore da praça, `Theme.hedgerows`/`orchard`/
  // `squareTree`): ela desvia das árvores que já estão na peça, e uma árvore do arvoredo no caminho faz a fileira ou o pomar pular
  // uma vaga e sair noutro lugar. Isso é da arrumação, não do arvoredo, e acusava árvores "a mais" fora do morro.
  const calmHill: Theme = { ...allHill, hedgerows: undefined, orchard: undefined, squareTree: undefined };
  const wooded = withRelief(calmHill, { knoll: { trees: 5 } });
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
      const plain = buildTile(edges, seed, calmHill, base), bw = buildTile(edges, seed, wooded, base), hw = reliefOf(bw)!;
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
      // Toda árvore que o arvoredo acrescenta (erguida ou no pé) fica dentro do disco do morro, fora da água funda, das casas e do marco.
      const treeSig = (d: TileBuild['decos'][number]) => `${d.key}:${d.x},${d.z}`;
      const old = new Set(plain.decos.filter((d) => d.key.startsWith('tree:')).map(treeSig));
      const walls = bw.decos.filter((d) => d.key.startsWith('wall:')).map((o) => {
        const body = BODY[theme.houses[Number(o.key.slice(5))].body];
        return { x: o.x, z: o.z, cs: Math.cos(o.ry), sn: Math.sin(o.ry), hw: body.w * o.sx * FOOT_HALF, hd: body.d * o.sz * FOOT_HALF };
      });
      const marks = bw.decos.filter((d) => d.key.startsWith('landmark') || d.key === 'well' || d.key === 'mill');
      for (const d of bw.decos) {
        if (!d.key.startsWith('tree:') || old.has(treeSig(d))) continue;
        added++;
        const dx = d.x - hw.x, dz = d.z - hw.z;
        ok(Math.hypot((dx * cr - dz * sr) / (HILL.r * hw.sx), (dx * sr + dz * cr) / (HILL.r * hw.sz)) < 1, `${theme.id}: árvore do arvoredo fora do morro (${seed})`);
        ok(Math.hypot(d.x, d.z) < 0.8, `${theme.id}: árvore do arvoredo fora da peça (${seed})`);
        const deep = depthAt(bw, d.x, d.z);
        wettest = Math.max(wettest, deep);
        ok(deep <= 0.01, `${theme.id}: árvore do arvoredo dentro da água (${seed}, fundo ${deep.toFixed(3)})`);
        ok(walls.every((w) => Math.abs((d.x - w.x) * w.cs - (d.z - w.z) * w.sn) > w.hw || Math.abs((d.x - w.x) * w.sn + (d.z - w.z) * w.cs) > w.hd), `${theme.id}: árvore do arvoredo dentro de uma casa (${seed})`);
        ok(marks.every((m) => Math.hypot(d.x - m.x, d.z - m.z) > 0.06), `${theme.id}: árvore do arvoredo em cima de uma construção (${seed})`);
      }
      // O arvoredo é só do morro: na serra o campo não muda nada.
      if (seed <= 40 && rp) ok(sig(buildTile(edges, seed, withRelief(allPeak, { knoll: { trees: 5 } }), base)) === sig(buildTile(edges, seed, allPeak, base)), `${theme.id}: a serra não ganha arvoredo (${seed})`);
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
    // O morro cabe onde a serra não cabia (pegada menor): o corte menor nunca deixa o relevo mais raro, e só morros é o teto.
  ok(anyH >= hadFew && hadFew >= anyA && anyA >= anyP, `${theme.id}: quanto menos serra, mais peças com relevo (${anyP} só serras, ${anyA} no padrão, ${hadFew} no corte 0,2, ${anyH} só morros)`);
  grew.push(`${theme.id} ${anyA}→${hadFew}`);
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

// Com as Encostas (partidas de verdade, relevo suave): o morro decorativo assenta pela cota do chão no centro dele, e a árvore e a
// moita que nascem em cima dele sobem com ele. O pé de cada uma fica na superfície do morro ou no chão do próprio ponto, o que for
// mais alto: nem enterrada na encosta, nem solta no ar.
let mounds = 0, riders = 0, worstGap = 0;
for (const theme of THEMES.filter((t) => t.relief?.knoll?.trees)) {
  for (let seed = 1; seed <= 10; seed++) {
    const rules: Rules = { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('classico'), seed) };
    const g = new Game(seed, rules, []);
    const rnd = mulberry32(seed * 7 + 1);
    for (let guard = 0; g.current && guard < 40; guard++) {
      const m = g.bestMove(rnd);
      if (!m) break;
      g.rot = m.rot;
      if (!g.place(m.q, m.r)) break;
    }
    const swellOf = (q: number, r: number) => 0.45 * swellAt(seed, q, r);
    for (const p of g.board.list) {
      const tile = buildTile(p.def.edges, p.def.seed, theme, { detail: 0.65, hill: softHill(g.board, p.def, p, undefined, 0.3, swellOf), hand: softHill(g.board, p.def), houses: [] });
      const surface = tile.hill!, mound = tile.decos.find((d) => d.key === 'hill');
      if (!mound) continue;
      mounds++;
      ok(Math.abs(mound.y - surface.at(mound.x, mound.z)) < 1e-9, `${theme.id}: o morro assenta na cota do chão do centro dele (${seed})`);
      const cr = Math.cos(mound.ry), sr = Math.sin(mound.ry);
      for (const d of tile.decos) {
        if (!d.support) continue;
        ok(d.key.startsWith('tree:') || d.key === 'bush', `${theme.id}: só árvore e moita sobem com o morro (${d.key})`);
        ok(d.support[0] === mound.x && d.support[1] === mound.z, `${theme.id}: quem sobe com o morro segue o centro dele (${seed})`);
        const dx = d.x - mound.x, dz = d.z - mound.z, dist = Math.hypot((dx * cr - dz * sr) / (HILL.r * mound.sx), (dx * sr + dz * cr) / (HILL.r * mound.sz));
        const top = mound.y + HILL.h * hillProfile(dist) * mound.sy - 0.004, floor = surface.at(d.x, d.z);
        ok(dist < 1, `${theme.id}: quem sobe com o morro está dentro dele (${seed})`);
        ok(Math.abs(d.y - Math.max(top, floor)) < 1e-6, `${theme.id}: o pé fica na superfície do morro ou no chão, o mais alto (${seed}: ${d.y.toFixed(4)}, morro ${top.toFixed(4)}, chão ${floor.toFixed(4)})`);
        worstGap = Math.max(worstGap, Math.abs(top - floor));
        riders++;
      }
    }
  }
}
ok(mounds > 40 && riders > 150, `as partidas têm morros com arvoredo para conferir (${mounds} morros, ${riders} árvores e moitas)`);
console.log(`Encostas: ${mounds} morros em partidas, ${riders} árvores e moitas em cima deles (a cota do morro e a do chão diferem até ${worstGap.toFixed(3)})`);

ok(added > 2000, `a amostra tem árvores de arvoredo para conferir (${added})`);
console.log(`peças com relevo, corte padrão → corte 0,2: ${grew.join(', ')}`);
console.log(`arvoredo: ${added} árvores conferidas, a mais molhada a ${wettest.toFixed(3)} de fundo`);
console.log(`relevo da peça: ${serras.length} temas de serra, ${tiles} peças com relevo; morro sem mata com arvoredo: ${(grovesTrees / Math.max(1, groves)).toFixed(1)} árvores em média; morro alto até ${tallest.toFixed(2)}`);
if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log('OK');
