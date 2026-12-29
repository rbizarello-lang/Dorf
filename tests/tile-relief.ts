// Relevo de dentro da peça por tema (`Theme.relief.peaks` e `Theme.relief.knoll`, rodada 3 da D61), com `buildTile` em Node:
// o corte entre serra e morro só troca o tipo (o morro que já era morro não muda; como o morro cabe onde a serra não cabia, o corte
// menor nunca deixa o relevo mais raro); sem os campos a peça sai igual à de antes; o morro
// alto cresce só na altura; o arvoredo é só do morro (a serra não ganha), toda árvore a mais fica dentro do morro, é das de
// `slopeTrees` e fica fora da água, das casas e do marco. O morro e o sopé da serra são relevo do próprio chão (`mound.ts`): a malha
// deles morre na emenda, na água, na via e nas casas, sem parede, e toda planta pisa na malha desenhada (a das prateleiras, na rocha), com e sem as Encostas.
// A rocha da serra cabe na peça e a beira dela chega ao chão, também na costa, onde ele cai.
// A cota esperada sai dos triângulos da peça (`surfaceAt`), não da função que os gerou.
import { DEFAULT_RULES, type Rules } from '../src/core/board';
import { Game } from '../src/core/game';
import { hexToWorld } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { Warp, warpBuild } from '../src/render/fluid';
import { BODY } from '../src/render/lib';
import { setMagra } from '../src/render/magra';
import { HILL, peakGeometry } from '../src/render/relief';
import { TileContext } from '../src/render/tileContext';
import { buildTile, FOOT_HALF, TILE_T, type TileBuild } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';
import type { Theme } from '../src/themes/types';

/** Só uma parte (`npm test` roda todas ao mesmo tempo): `temas0` a `temas2` (um terço dos temas cada), `classico` ou `degraus` (Relevo e Terra); sem argumento, tudo. */
const part = process.argv[2];
const runs = (name: string) => !part || part === name || (name === 'temas' && /^temas[0-2]$/.test(part));
const mine = <V,>(_: V, i: number) => !part || i % 3 === Number(part.slice(-1));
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
const reliefOf = (b: TileBuild) => b.relief;
/** Cota da face mais alta que contém o ponto, nos triângulos de `p` entre `i0` e `i1`. */
const topOf = (p: ArrayLike<number>, i0: number, i1: number, x: number, z: number) => {
  let top = -Infinity;
  for (let i = i0; i < i1; i += 9) {
    const x0 = p[i], z0 = p[i + 2], x1 = p[i + 3], z1 = p[i + 5], x2 = p[i + 6], z2 = p[i + 8];
    if (x < Math.min(x0, x1, x2) || x > Math.max(x0, x1, x2) || z < Math.min(z0, z1, z2) || z > Math.max(z0, z1, z2)) continue;
    const det = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
    if (Math.abs(det) < 1e-9) continue;
    const u = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / det, v = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / det;
    if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
    top = Math.max(top, u * p[i + 1] + v * p[i + 4] + (1 - u - v) * p[i + 7]);
  }
  return top;
};
/** Cota da malha desenhada no ponto: o chão (fora com `mound = true`) e o relevo dele. */
const surfaceAt = (b: TileBuild, x: number, z: number, mound = false) =>
  Math.max(mound ? -Infinity : topOf(b.pos, 0, b.groundEnd, x, z), b.mound ? topOf(b.pos, b.mound[0], b.mound[1], x, z) : -Infinity);
/** Distância do ponto à borda da peça (negativa fora dela). */
const edgeOf = (x: number, z: number) => Math.min(...[0, 1, 2, 3, 4, 5].map((k) => { const a = Math.PI / 6 + (Math.PI / 3) * k; return Math.sqrt(3) / 2 - x * Math.cos(a) - z * Math.sin(a); }));
const kits = new Map<string, ArrayLike<number>>();
/** Os triângulos da serra (o molde que o `Lib` desenha) no lugar, giro e escala que a peça deu a ela. */
const placed = (theme: Theme, d: TileBuild['decos'][number], far: boolean) => {
  const r = theme.relief!, id = `${theme.id} ${far}`;
  let kit = kits.get(id);
  if (!kit) kits.set(id, (kit = peakGeometry({ snow: !!r.snow, crown: r.crown, form: r.form, foot: '#000', far }).attributes.position.array));
  const out = new Float64Array(kit.length), c = Math.cos(d.ry), n = Math.sin(d.ry);
  for (let i = 0; i < kit.length; i += 3) {
    const x = kit[i] * d.sx, z = kit[i + 2] * d.sz;
    (out[i] = d.x + x * c + z * n), (out[i + 1] = d.y + kit[i + 1] * d.sy), (out[i + 2] = d.z - x * n + z * c);
  }
  return out;
};
/** Pontos da beira aberta da malha (as arestas de uma face só). */
const openRim = (p: ArrayLike<number>) => {
  const id = (i: number) => `${p[i].toFixed(6)},${p[i + 1].toFixed(6)},${p[i + 2].toFixed(6)}`, open = new Map<string, number>();
  for (let t = 0; t < p.length; t += 9) for (let e = 0; e < 3; e++) {
    const i = t + e * 3, j = t + ((e + 1) % 3) * 3;
    if (!open.delete(`${id(j)}|${id(i)}`)) open.set(`${id(i)}|${id(j)}`, i);
  }
  return [...open.values()].map((i) => [p[i], p[i + 1], p[i + 2]]);
};
/** Altura do ponto mais alto da malha do relevo. */
const crestOf = (b: TileBuild) => {
  let top = 0;
  for (let i = (b.mound?.[0] ?? 0) + 1; i < (b.mound?.[1] ?? 0); i += 3) top = Math.max(top, b.pos[i]);
  return top;
};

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

let tiles = 0, groves = 0, strays = 0, grovesTrees = 0, tallest = 0, added = 0, wettest = -1;
for (const theme of runs('temas') ? serras.filter(mine) : []) {
  // 1. Os campos no valor padrão não mudam nada: a peça sai igual à do tema sem eles.
  const bare = withRelief(theme, { peaks: undefined, knoll: undefined, peaksOutOfTown: undefined });
  const town = withRelief(bare, { peaksOutOfTown: true });
  let traded = 0;
  const dflt = withRelief(theme, { peaksOutOfTown: false, peaks: 0.55, knoll: { tall: 1, trees: 0 } });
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
      ok(!rh || rh.kind === 'hill', `${theme.id}: corte 0 = só morro (${seed})`);
      ok(!rp || rp.kind === 'peak', `${theme.id}: corte 1 = só serra (${seed})`);
      // O corte menor só tira serras: quem era morro no corte padrão sai igual, no mesmo lugar, giro e tamanho.
      if (ra?.kind === 'hill') ok(!!rf && rf.kind === 'hill' && rf.x === ra.x && rf.z === ra.z && rf.ry === ra.ry && rf.sy === ra.sy, `${theme.id}: o morro do corte padrão não muda no corte menor (${seed})`);
      // E a serra que fica no corte menor é a mesma do corte padrão.
      if (rf?.kind === 'peak') ok(!!ra && ra.kind === 'peak' && rf.x === ra.x && rf.z === ra.z && rf.ry === ra.ry && rf.sy === ra.sy, `${theme.id}: a serra do corte menor é a do corte padrão (${seed})`);
      // `peaksOutOfTown`: a peça com vila perde a serra (e não ganha morro no lugar); todo o resto sai igual.
      if (seed <= 80) {
        const tb = buildTile(edges, seed, town, base);
        if (edges.includes(V) && ra?.kind === 'peak') (traded++, ok(!reliefOf(tb), `${theme.id}: vila sem serra nem morro no lugar (${seed})`));
        else ok(same(a.pos, tb.pos) && sig(a) === sig(tb), `${theme.id}: peaksOutOfTown só tira a serra da vila (${seed})`);
      }
      anyA += ra ? 1 : 0;
      anyH += rh ? 1 : 0;
      anyP += rp ? 1 : 0;
      if (rf) (hadFew++, (peaksFew += rf.kind === 'peak' ? 1 : 0));
      if (!rh) continue;
      had++;
      tiles++;

      // Morro alto: só a altura muda, e na proporção pedida.
      const bh = buildTile(edges, seed, high, base), hh = reliefOf(bh)!;
      ok(hh.kind === 'hill' && hh.x === rh.x && hh.z === rh.z && hh.sx === rh.sx && hh.sz === rh.sz && Math.abs(hh.sy / rh.sy - 1.5) < 1e-9, `${theme.id}: o morro alto cresce só na altura (${seed})`);
      tallest = Math.max(tallest, crestOf(bh));

      // Arvoredo: o morro não muda; as árvores a mais ficam em cima dele, são das que sobem a encosta e pisam na superfície dele.
      const plain = buildTile(edges, seed, calmHill, base), bw = buildTile(edges, seed, wooded, base), hw = reliefOf(bw)!;
      ok(hw.x === rh.x && hw.z === rh.z && hw.sy === rh.sy, `${theme.id}: o arvoredo não mexe no morro (${seed})`);
      const cr = Math.cos(hw.ry), sr = Math.sin(hw.ry);
      const onHill = (b: TileBuild) => b.decos.filter((d) => {
        if (!d.key.startsWith('tree:')) return false;
        const dx = d.x - hw.x, dz = d.z - hw.z;
        if (Math.hypot((dx * cr - dz * sr) / (HILL.r * hw.sx), (dx * sr + dz * cr) / (HILL.r * hw.sz)) > 0.8) return false;
        return true;
      }).length;
      const before = onHill(plain), after = onHill(bw) - before;
      // Toda árvore que o arvoredo acrescenta (erguida ou no pé) fica dentro do disco do morro, fora da água funda, das casas e do marco.
      const treeSig = (d: TileBuild['decos'][number]) => `${d.key}:${d.x},${d.z}`;
      const old = new Set(plain.decos.filter((d) => d.key.startsWith('tree:')).map(treeSig));
      const walls = bw.decos.filter((d) => d.key.startsWith('wall:')).map((o) => {
        const body = BODY[theme.houses[Number(o.key.slice(5))].body];
        return { x: o.x, z: o.z, cs: Math.cos(o.ry), sn: Math.sin(o.ry), hw: body.w * o.sx * FOOT_HALF, hd: body.d * o.sz * FOOT_HALF };
      });
      const marks = bw.decos.filter((d) => d.key.startsWith('landmark') || d.key === 'well' || d.key === 'well:epoca' || d.key === 'mill');
      for (const d of bw.decos) {
        if (!d.key.startsWith('tree:') || old.has(treeSig(d))) continue;
        added++;
        ok(slope.has(d.key), `${theme.id}: só as árvores de slopeTrees entram no arvoredo (${d.key}, ${seed})`);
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
        // Sem borda de mata, o morro só tem moitas; a árvore solta do prado cai no disco dele de vez em quando.
        ok(before <= 1, `${theme.id}: sem borda de mata e sem arvoredo, o morro tem ${before} árvores (${seed})`);
        strays += before;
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
  ok(traded >= 5, `${theme.id}: a serra saiu da vila em ${traded} peças`);
  grew.push(`${theme.id} ${anyA}→${hadFew}`);
}
if (runs('temas')) {
  // O arvoredo aparece de fato: em média bem mais de 3 das 5 a 8 árvores pedidas acham lugar no morro sem mata.
  ok(groves > 100 && grovesTrees / groves > 3, `o morro sem mata ganha arvoredo (${(grovesTrees / Math.max(1, groves)).toFixed(1)} árvores em média)`);
  ok(strays / groves < 0.02, `sem borda de mata e sem arvoredo, o morro só tem moitas (${strays} árvores em ${groves} morros)`);
  // O morro alto continua baixo o bastante para não tapar a casa de trás (a serra vai a ~0,9).
  ok(tallest < 0.75, `o morro mais alto da amostra com tall 1,5 fica abaixo de 0,75 (${tallest.toFixed(2)})`);
}

// Os temas como estão: o morro mais alto de cada um, na peça da pilha (sem platô).
for (const theme of runs('temas') ? THEMES.filter((t) => t.relief?.knoll?.tall).filter(mine) : []) {
  let top = 0;
  for (const edges of layouts) for (let seed = 1; seed <= SEEDS; seed++) {
    const b = buildTile(edges, seed, theme, base);
    if (b.relief?.kind === 'hill') top = Math.max(top, crestOf(b));
  }
  ok(top > 0 && top < 0.75, `${theme.id}: o morro mais alto do tema fica abaixo de 0,75 (${top.toFixed(2)})`);
}

// Em partidas de verdade, em todo tema com relevo no chão, montadas como o jogo monta (`TileContext`: Encostas, costa, platôs do tema e
// os degraus do Relevo e da Terra) e lisas: a malha do relevo é zero na emenda (nada passa para a vizinha), não tem parede, não entra na
// água nem na fundação das casas, e toda planta parada pisa nela.
const STEEP = 2, BURY = 0.01, SHELF = 0.025;
let mounds = 0, riders = 0, perched = 0, peaks = 0, skirted = 0, smallest = 1, faces = 0, inward = 0, worst = 0, worstAt = '', steepest = 0, steepAt = '';
const context = (theme: Theme, g: Game, seed: number, piece: boolean) => new TileContext({
  theme, board: g.board, quality: 'high', lib: {}, unwarp: undefined, reliefSeed: seed, levelsEnabled: true, reliefMax: piece ? 2 : theme.relief?.levels ?? 0,
  pieceRelief: piece, hillsOn: true, shoreBanks: true, reliefSoft: true, vivaOn: false, tierForce: null, bays: new Map(), baked: new Map(), surfaces: new Map(),
  flows: new Map(), widths: new Map(), nbWant: new Map(), spanSig: () => '',
} as unknown as ConstructorParameters<typeof TileContext>[0]);
/** A beira da rocha chega ao chão desenhado ou tem saia que desce dela até ele, virada para fora. */
const rimOnGround = (tile: TileBuild, rock: ArrayLike<number>, floor: number, where: string) => {
  const [from, to] = tile.crag!.span, skirt = tile.pos.subarray(from, to);
  for (const [x, y, z] of openRim(rock)) {
    const ground = surfaceAt(tile, x, z);
    if (y < ground) continue;
    skirted++;
    let low = Infinity, high = -Infinity;
    for (let i = 0; i < skirt.length; i += 3) if (Math.abs(skirt[i] - x) < 1e-4 && Math.abs(skirt[i + 2] - z) < 1e-4) (low = Math.min(low, skirt[i + 1])), (high = Math.max(high, skirt[i + 1]));
    ok(Math.abs(high - y) < 1e-4, `${where}: a saia não encosta na beira da serra`);
    ok(low < ground, `${where}: a beira da serra paira ${(y - ground).toFixed(3)} acima do chão, sem saia`);
    ok(low > floor, `${where}: a saia da serra passa por baixo da peça`);
  }
  for (let i = 0; i < skirt.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = skirt.subarray(i, i + 9);
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), l = Math.hypot(nx, nz);
    if (l < 1e-5) continue;
    faces++;
    if (topOf(rock, 0, rock.length, (ax + bx + cx) / 3 + (nx / l) * 0.004, (az + bz + cz) / 3 + (nz / l) * 0.004) > -Infinity) inward++;
  }
};
const warp = new Warp(0x2a);
const isSerra = (t: Theme) => t.relief!.style === 'serra' && !t.relief!.granite;
for (const mode of (['classico', 'relevo', 'terra'] as const).filter((m) => runs(m === 'classico' ? m : 'degraus'))) for (const theme of THEMES.filter((t) => t.relief && t.relief.amp > 0 && (mode === 'classico' || isSerra(t)))) {
  for (let seed = 1; seed <= (mode === 'classico' ? 5 : 3); seed++) {
    const rules: Rules = { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById(mode), seed) };
    const g = new Game(seed, rules, []);
    const rnd = mulberry32(seed * 7 + 1);
    for (let guard = 0; g.current && guard < 40; guard++) {
      const m = g.bestMove(rnd);
      if (!m) break;
      g.rot = m.rot;
      if (!g.place(m.q, m.r)) break;
      while (g.discardIfStuck());
    }
    setMagra(mode !== 'classico');
    const ctx = context(theme, g, seed, !!rules.relief);
    for (const p of g.board.list) for (const soft of mode === 'classico' ? [true, false] : [true]) {
      const tile = buildTile(p.def.edges, p.def.seed, theme, { detail: 0.65, houses: [], center: p.index === 0, continuous: mode !== 'classico', ...(soft ? { ...ctx.hillFor(p.def, p), levels: ctx.levelsFor(p.q, p.r, p.rot, p.def) } : {}) });
      if (!tile.mound) continue;
      mounds++;
      const where = `${mode} ${theme.id} semente ${seed} ${p.q},${p.r}${soft ? '' : ' lisa'} ${tile.relief!.kind}`;
      for (let i = tile.mound[0]; i < tile.mound[1]; i += 9) {
        const v = [0, 3, 6].map((k) => [tile.pos[i + k], tile.pos[i + k + 1], tile.pos[i + k + 2]]);
        // Altura sobre o chão de baixo: some na emenda e na água.
        for (const [x, y, z] of v) {
          const lift = y - surfaceAt({ ...tile, mound: undefined }, x, z);
          const edge = edgeOf(x, z);
          if (Number.isFinite(lift) && edge < 0.03) ok(lift < 2e-3, `${where}: o relevo chega à emenda com ${lift.toFixed(3)} de altura`);
          if (lift > 0.03) ok(depthAt(tile, x, z) <= 0.01, `${where}: o relevo sobe dentro da água`);
        }
        if (soft) continue;
        const [a, b, c] = v, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
        const ny = uz * wx - ux * wz, s = Math.hypot(uy * wz - uz * wy, ux * wy - uy * wx) / Math.abs(ny);
        if (s > steepest) (steepest = s), (steepAt = where);
      }
      // A serra desenhada, com os dois moldes do kit (de perto e de longe) postos na peça: cabe inteira nela, sem furar o fundo, que se vê
      // por baixo enquanto a peça cai. A beira do molde cheio chega ao chão, ou a saia da peça desce dela até ele (na costa e nos degraus).
      const peak = tile.decos.find((d) => d.key === 'peak'), rock = peak && isSerra(theme) ? placed(theme, peak, false) : null;
      if (rock) {
        peaks++;
        let floor = Infinity;
        for (let i = 1; i < tile.groundEnd; i += 3) floor = Math.min(floor, tile.pos[i]);
        floor = Math.min(floor, -TILE_T);
        for (const kit of [rock, placed(theme, peak!, true)]) for (let i = 0; i < kit.length; i += 3) {
          ok(edgeOf(kit[i], kit[i + 2]) > 0, `${where}: a serra passa ${(-edgeOf(kit[i], kit[i + 2])).toFixed(3)} da borda da peça`);
          ok(kit[i + 1] > floor, `${where}: a serra passa ${(floor - kit[i + 1]).toFixed(3)} por baixo da peça`);
        }
        for (const d of tile.decos) if (d.key.startsWith('wall:')) ok(topOf(rock, 0, rock.length, d.x, d.z) < d.y + 0.02, `${where}: a rocha cobre o meio de uma casa`);
        rimOnGround(tile, rock, floor, where);
        // No Relevo e na Terra o desenho é o fluido: a rocha anda inteira e o chão, ponto a ponto. A saia tem de seguir a rocha e achar o chão.
        if (mode !== 'classico') {
          const w = hexToWorld(p.q, p.r), t = (-p.rot * Math.PI) / 3, c = Math.cos(t), n = Math.sin(t);
          const drawn = warpBuild(tile, [c, 0, -n, 0, 0, 1, 0, 0, n, 0, c, 0, w.x, 0, w.z, 1], warp);
          const moved = drawn.decos.find((d) => d.key === 'peak')!, body = placed(theme, moved, false);
          rimOnGround(drawn, body, floor, `${where} (fluido)`);
          smallest = Math.min(smallest, moved.sx / peak!.sx);
          for (const kit of [body, placed(theme, moved, true)]) for (let i = 0; i < kit.length; i += 3) ok(surfaceAt(drawn, kit[i], kit[i + 2]) > -Infinity, `${where} (fluido): a serra passa da borda da peça`);
          for (const d of drawn.decos) if (d.perch) {
            const gap = Math.abs(d.y - topOf(body, 0, body.length, d.x, d.z));
            ok(gap < SHELF || d.y > topOf(body, 0, body.length, d.x, d.z), `${where} (fluido): ${d.key} a ${gap.toFixed(3)} da rocha em que está`);
          }
        }
      }
      for (const d of tile.decos) {
        if (d.anim || !(d.key.startsWith('tree:') || d.key === 'bush')) continue;
        if (d.perch) {
          perched++;
          // Onde o sopé cobre a rocha, ela pisa no sopé.
          const gap = rock ? Math.abs(d.y - Math.max(topOf(rock, 0, rock.length, d.x, d.z), surfaceAt(tile, d.x, d.z))) : Infinity;
          ok(gap < SHELF, `${where}: ${d.key} a ${gap.toFixed(3)} da rocha em que está`);
          continue;
        }
        const top = surfaceAt(tile, d.x, d.z), gap = Math.abs(d.y - top);
        if (!Number.isFinite(top) || surfaceAt(tile, d.x, d.z, true) < top - 1e-6) continue; // fora do relevo: o chão de sempre
        riders++;
        if (gap > worst) (worst = gap), (worstAt = `${where} ${d.key}`);
        ok(gap < BURY, `${where}: ${d.key} a ${gap.toFixed(3)} da malha do chão`);
      }
    }
  }
}
if (mounds) {
  ok(inward < faces * 0.02, `a saia da serra olha para fora (${inward} de ${faces} faces para dentro)`);
  ok(mounds > 200 && riders > 500 && perched > 100 && peaks > 50 && skirted > 10, `as partidas têm relevo no chão para conferir (${mounds} peças, ${riders} plantas, ${perched} nas serras)`);
  ok(steepest < STEEP, `o relevo do chão não tem parede: a face mais íngreme sobe ${steepest.toFixed(2)} por 1 (${steepAt})`);
  console.log(`relevo no chão: ${mounds} peças em partidas, ${riders} plantas pisam na malha (a pior a ${worst.toFixed(3)}, ${worstAt}), ${perched} nas prateleiras das ${peaks} serras, ${skirted} pontos de beira com saia (${inward} de ${faces} faces para dentro); no fluido a serra encolhe até ${smallest.toFixed(2)}; face mais íngreme ${steepest.toFixed(2)} (${steepAt})`);
}
if (runs('temas')) {
  ok(added > 2000, `a amostra tem árvores de arvoredo para conferir (${added})`);
  console.log(`peças com relevo, corte padrão → corte 0,2: ${grew.join(', ')}`);
  console.log(`arvoredo: ${added} árvores conferidas, a mais molhada a ${wettest.toFixed(3)} de fundo`);
  console.log(`relevo da peça: ${serras.length} temas de serra, ${tiles} peças com relevo; morro sem mata com arvoredo: ${(grovesTrees / Math.max(1, groves)).toFixed(1)} árvores em média; morro alto até ${tallest.toFixed(2)}`);
}
ok(mounds + tiles > 0, 'a parte pedida existe e conferiu alguma peça');
if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log('OK');
