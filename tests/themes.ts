// O catálogo atual e a migração dos 14 antigos (etapa T0): ids, `?theme=` e tema salvo antigos, recordes dos
// temas fundidos (fica o maior, uma vez só) e o progresso dos temas removidos, que fica guardado sem uso.
import { THEMES, restoreColors, restorePalette, restoreSnow, restoreTones, themeById } from '../src/themes/themes';
import { migrateBests } from '../src/themes/legacy';
import { MODES } from '../src/core/modes';
import { outIn } from '../src/core/eggs';
import { cleanProgress, Progress } from '../src/ui/progress';
import { newSessionId } from '../src/ui/save';
import { Game } from '../src/core/game';
import { DEFAULT_RULES } from '../src/core/board';
import { housesAtEra } from '../src/themes/progress';
import { Color } from 'three/webgpu';
import { LOW_SUN, PAINTER_ELEV, luzSky, mixSeasonLight, skyFor, type SeasonLight } from '../src/render/skyPalette';
import type { HouseKind, Theme } from '../src/themes/types';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

class Mem {
  m = new Map<string, string>();
  get(k: string) {
    return this.m.get(k) ?? null;
  }
  set(k: string, v: string | null) {
    if (v === null) this.m.delete(k);
    else this.m.set(k, v);
  }
}
const modeIds = MODES.map((m) => m.id);
const rec = (score: number, seed: number) => JSON.stringify({ score, seed });

// --- o catálogo
ok(THEMES.map((t) => t.id).join() === 'holanda,egito,oriental,brasil,inverno,chamonix,provenca,novainglaterra,capadocia', 'os temas, a Holanda primeiro (padrão)');
ok(new Set(THEMES.map((t) => t.id)).size === THEMES.length, 'ids únicos');
ok(themeById(null).id === 'holanda' && themeById(undefined).id === 'holanda' && themeById('').id === 'holanda', 'sem id vale o padrão');
// --- Bicho só da tarde quase não é visto: ela é a passagem entre dia e noite (23/12/2026). E a lista de fases vale como a fase só.
for (const t of THEMES) for (const f of t.fauna ?? []) ok(outIn(f.time, 'dia') || outIn(f.time, 'noite'), `${t.id}: ${f.kind} só sai na tarde`);
ok(outIn(undefined, 'tarde') && outIn('dia', 'dia') && !outIn('dia', 'noite') && outIn(['tarde', 'noite'], 'noite') && !outIn(['tarde', 'noite'], 'dia'), 'outIn');

for (const t of THEMES) {
  ok(themeById(t.id) === t, `${t.id}: o id atual devolve o próprio tema`);
  ok(t.houses.length >= 3 && t.houses.length <= 6, `${t.id}: 3 a 6 tipos de casa`);
  ok(t.houses.every((h) => h.walls.length > 0 && h.roofs.length > 0 && h.weight > 0), `${t.id}: casas com cores e peso`);
  ok(Math.abs(t.forest.reduce((s, f) => s + f.weight, 0) - 1) < 0.05, `${t.id}: pesos das árvores somam ~1`);
  ok(!!t.levels && t.levels.length === 10 && new Set(t.levels).size === 10 && t.levels.every((n) => n.length <= 22) && !!t.wonder && !!t.music && !!t.folk, `${t.id}: dez nomes de nível, maravilha, música e aldeões`);
  // Pacote de arte (`Theme.art`, A1 da direção de arte): multiplicadores e forças em faixas que não apagam nem estouram o entorno.
  const art = t.art;
  if (art) {
    const inRange = (v: number | undefined, lo: number, hi: number) => v === undefined || (Number.isFinite(v) && v >= lo && v <= hi);
    ok(inRange(art.sea, 0.3, 1.2) && inRange(art.land, 0.5, 1.2) && inRange(art.horizon, 0, 1) && inRange(art.lutK, 0, 1) && inRange(art.cloudGlint, 0, 1.5), `${t.id}: números do pacote de arte nas faixas`);
    ok(!art.landTint || art.landTint.every((c) => inRange(c, 0.7, 1.2)), `${t.id}: tom do entorno seco perto do neutro`);
    ok(!art.shadow || art.shadow.every((c) => inRange(c, 0, 0.5)), `${t.id}: sombra fria sem estourar`);
    ok(!art.lagoon || /^#[0-9a-f]{6}$/i.test(art.lagoon), `${t.id}: fundo da lagoa em hex`);
    // Receita dos temas secos (proposta 6): entorno mais escuro e sem tabela de cor. Os de mar escurecem o mar, não a terra.
    if (t.surround === 'areia' || t.surround === 'chapada') ok((art.land ?? 1) < 0.9 && art.lutK === 0, `${t.id}: tema seco com a receita seca`);
  }
}

// --- `?paleta=base` devolve as cores de antes (em cópias, para não mexer no catálogo dos outros casos)
{
  const copies = THEMES.map((t) => ({ ...t }));
  restorePalette(copies);
  const of = (id: string) => copies.find((t) => t.id === id)!;
  ok(of('egito').floodplain?.color === '#4f4326' && of('egito').surroundColors === undefined, 'paleta=base: várzea escura e entorno de antes no Egito');
  ok(of('brasil').ground[0] === '#c4b05a' && of('brasil').grass[0] === '#b9ad52', 'paleta=base: prado de antes no Brasil');
  ok(of('inverno').houses[0].roofs[0] === '#4a3c32', 'paleta=base: telhados escuros de antes no Inverno');
  ok(of('novainglaterra').landmarkColors?.[1] === '#6a5f55', 'paleta=base: marcos de antes na Nova Inglaterra');
  ok(of('provenca').surroundColors === undefined, 'paleta=base: entorno de antes na Provença');
  ok(of('holanda').ground === THEMES[0].ground, 'paleta=base: tema sem `paletteBefore` não muda');
  ok(THEMES.find((t) => t.id === 'brasil')!.ground[0] !== '#c4b05a', 'o catálogo segue com as cores novas');
}

// --- `?bichos=base` devolve as cores de antes dos bichos, marcos e soltos; a cor sai por índice, então as listas têm o mesmo tamanho
{
  const same = (now: readonly string[] | undefined, before: readonly string[], what: string) => {
    ok(!!now && now.length === before.length, `${what}: a lista de antes tem o mesmo número de cores`);
    ok(now?.join() !== before.join(), `${what}: a cor de antes é outra`);
  };
  const copies = THEMES.map((t) => ({ ...t }));
  restoreColors(copies);
  let touched = 0;
  for (const [i, t] of THEMES.entries()) {
    const b = t.coresBefore, back = copies[i];
    if (!b) { ok(back.animals === t.animals && back.fauna === t.fauna, `${t.id}: sem \`coresBefore\` nada muda`); continue; }
    touched++;
    if (b.animals) {
      same(t.animals?.colors, b.animals, `${t.id}: rebanho`);
      ok(back.animals?.colors?.join() === b.animals.join() && back.animals?.kind === t.animals?.kind, `${t.id}: rebanho volta`);
    }
    for (const [kind, colors] of Object.entries(b.fauna ?? {})) {
      const now = t.fauna?.filter((f) => f.kind === kind) ?? [];
      ok(now.length > 0, `${t.id}: ${kind} existe na fauna`);
      for (const f of now) same(f.colors, colors, `${t.id}: ${kind}`);
      ok(back.fauna!.filter((f) => f.kind === kind).every((f) => f.colors?.join() === colors.join()), `${t.id}: ${kind} volta`);
    }
    for (const [kit, colors] of Object.entries(b.ground ?? {})) {
      const now = t.groundKits?.find((g) => g.kit === kit);
      same(now?.colors, colors, `${t.id}: ${kit}`);
      ok(back.groundKits?.find((g) => g.kit === kit)?.colors?.join() === colors.join(), `${t.id}: ${kit} volta`);
    }
    if (b.racks) {
      same(t.paddyFields?.life?.racks, b.racks, `${t.id}: varal do arroz`);
      ok(back.paddyFields?.life?.racks?.join() === b.racks.join(), `${t.id}: varal do arroz volta`);
    }
    if (b.markTints === null) ok(!!t.markTints && back.markTints === undefined, `${t.id}: marcos voltam`);
  }
  ok(touched > 0, 'algum tema tem `coresBefore`');
}

// --- `?neve=base` devolve a neve, a luz e os telhados de antes do Inverno
{
  const copies = THEMES.map((t) => ({ ...t }));
  restoreSnow(copies);
  const now = THEMES.find((t) => t.id === 'inverno')!, back = copies.find((t) => t.id === 'inverno')!;
  ok(back.diorama?.key === 1.15 && back.roofSnow === undefined && back.villageGround?.base === '#c3d0de', 'neve=base: luz, véu do telhado e chão da vila de antes');
  ok(back.houses[0].roofs[0] === '#877b6e' && now.houses[0].roofs[0] !== '#877b6e', 'neve=base: telhados grisalhos de antes, e o catálogo segue com os novos');
  // A cor sai por índice: lista de outro tamanho mudaria a casa sorteada.
  ok(now.houses.every((h, i) => h.roofs.length === back.houses[i].roofs.length && h.walls.join() === back.houses[i].walls.join() && h.weight === back.houses[i].weight), 'neve=base: só a cor do telhado muda');
  ok(copies.every((t, i) => t.id === 'inverno' || t.houses === THEMES[i].houses), 'neve=base: os outros temas não mudam');
}

// --- ?tom=base (Oriente, Provença, Brasil, Egito e Nova Inglaterra)
{
  const copies = THEMES.map((t) => ({ ...t }));
  restoreTones(copies);
  const now = THEMES.find((t) => t.id === 'oriental')!, back = copies.find((t) => t.id === 'oriental')!;
  ok(now.relief?.range?.shore === true && !back.relief?.range?.shore && back.relief?.range?.veil === now.relief?.range?.veil, 'tom=base: o pé das montanhas volta ao véu');
  // A cor sai por índice: lista de outro tamanho mudaria a casa sorteada.
  ok(now.houses.every((h, i) => h.roofs.length === back.houses[i].roofs.length && h.walls.join() === back.houses[i].walls.join() && h.weight === back.houses[i].weight), 'tom=base: só a cor do telhado muda');
  for (const id of ['provenca', 'brasil', 'egito', 'novainglaterra']) {
    const n = THEMES.find((t) => t.id === id)!, b = copies.find((t) => t.id === id)!;
    // A cor do entorno vem de `surroundColors` (areia, chapada) ou, no pergaminho, só do `surroundLook`.
    const cor = (t: Theme) => JSON.stringify([t.surroundColors, t.surroundLook?.tint, t.surroundLook?.wash]);
    ok(cor(n) !== cor(b) && b.surroundLook?.night === undefined && n.voidFill === b.voidFill && !!n.surroundGrid && !b.surroundGrid && (id === 'novainglaterra' || n.ground === b.ground) && (id === 'novainglaterra' || n.houses === b.houses), `tom=base: em ${id} só o entorno volta`);
  }
  // Nova Inglaterra (leva 13): voltam também os telhados grisalhos e as folhas em mancha; a lista de cores tem o mesmo tamanho, então nenhuma casa muda de sorteio.
  const ni = THEMES.find((t) => t.id === 'novainglaterra')!, niB = copies.find((t) => t.id === 'novainglaterra')!;
  ok(ni.houses.every((h, i) => h.roofs.join() !== niB.houses[i].roofs.join() && JSON.stringify({ ...h, roofs: h.roofs.length }) === JSON.stringify({ ...niB.houses[i], roofs: niB.houses[i].roofs.length })), 'tom=base: na Nova Inglaterra só a cor do telhado muda nas casas');
  ok(ni.villageGround?.leaves === true && !niB.villageGround?.leaves && !!niB.villageGround?.litter, 'tom=base: folhas soltas no catálogo, em mancha na volta');
  ok(ni.ground.every((c, i) => (i === 1) === (c !== niB.ground[i])), 'tom=base: na Nova Inglaterra só o chão da mata muda');
  ok(!!ni.leafClumps && niB.leafClumps === undefined && ni.forest.every((f, i) => f.geo === niB.forest[i].geo && f.weight === niB.forest[i].weight), 'tom=base: na Nova Inglaterra a copa volta lisa, com a mesma mata');
  const br = THEMES.find((t) => t.id === 'brasil')!, brB = copies.find((t) => t.id === 'brasil')!;
  ok(!!br.relief?.range?.copses && !brB.relief?.range?.copses && brB.relief?.range?.soft === undefined, 'tom=base: os morros do Brasil voltam facetados e sem arvoredo');
  ok(copies.every((t, i) => THEMES[i].tomBefore || t.houses === THEMES[i].houses), 'tom=base: tema sem `tomBefore` não muda');
}

// --- pétala fosca: só o material das flores que repousam (`cropRest`) tira a seda da pétala; sem `fieldRest`, a tulipa volta a acender contra o sol
{
  const tulips = THEMES.filter((t) => t.tulipFields && t.crops.some((c) => c.style === 'tulip'));
  ok(tulips.length > 0 && tulips.every((t) => Object.values(t.seasonLook ?? {}).some((l) => l?.fieldRest)), 'tema de tulipas em faixas tem `fieldRest`, que escolhe o material das pétalas');
}

// --- neve por estação: tema que não trava a paisagem e neva no inverno precisa de sol claro nela (sob o sol dourado a neve lê como areia)
for (const t of THEMES) {
  if (t.season !== undefined || t.seasonLook?.[3]?.snow === 0) continue;
  // O sol do tema já puxado pela luz da estação: o vermelho não pode passar muito do azul.
  const rgb = (h: string) => [16, 8, 0].map((s) => ((parseInt(h.slice(1), 16) >> s) & 255) / 255);
  const L = t.seasonLook?.[3]?.light, sun = rgb(t.sun), pull = rgb(L?.sun ?? t.sun), c = sun.map((v, i) => v + (pull[i] - v) * (L?.sunK ?? 0));
  // `sunK` alto: a luz de pintor ainda puxa o sol para o âmbar antes da estação, e um puxão fraco deixa a neve amarela.
  ok(c[0] - c[2] < 0.12 && (L?.sunK ?? 0) >= 0.6, `${t.id}: neva por estação sem \`light\` de sol claro no inverno (vermelho menos azul ${(c[0] - c[2]).toFixed(2)})`);
}
// --- a luz da estação passa sem salto pelo meio da troca e chega inteira nas pontas
{
  const S = THEMES.find((t) => t.id === 'holanda')!.seasonLook!;
  const at = (a: 0 | 1 | 2 | 3, k: number) => {
    const o: SeasonLight = { on: false, sun: new Color(), sunK: 0, key: 1, lut: 1 };
    mixSeasonLight(o, S[a]?.light, S[((a + 1) % 4) as 0 | 1 | 2 | 3]?.light, k);
    // O que o sol do tema vira, que é o que se vê.
    const c = new Color('#ffcf8a').lerp(o.sun, o.sunK);
    return [c.r, c.g, c.b, o.key, o.lut];
  };
  for (const a of [0, 1, 2, 3] as const) {
    let worst = 0;
    for (let i = 0; i < 100; i++) worst = Math.max(worst, ...at(a, i / 100).map((v, n) => Math.abs(v - at(a, (i + 1) / 100)[n])));
    ok(worst < 0.02, `luz da estação: salto de ${worst.toFixed(3)} num centésimo da troca ${a} → ${(a + 1) % 4}`);
    ok(at(a, 1).every((v, n) => Math.abs(v - at(((a + 1) % 4) as 0 | 1 | 2 | 3, 0)[n]) < 1e-6), `luz da estação: o fim da troca ${a} não é o começo da seguinte`);
  }
  ok(at(1, 0).slice(3).every((v) => v === 1), 'luz da estação: o verão da Holanda não tem luz própria');
}

// --- ?tom=base (Capadócia)
{
  const copies = THEMES.map((t) => ({ ...t }));
  restoreTones(copies);
  const back = copies.find((t) => t.id === 'capadocia')!, now = THEMES.find((t) => t.id === 'capadocia')!;
  ok(!!now.villageGround?.base && !back.villageGround, 'tom=base: a terra de barro da vila da Capadócia sai na volta');
  const alp = THEMES.find((t) => t.id === 'chamonix')!, alpB = copies.find((t) => t.id === 'chamonix')!;
  ok(!!alp.villageGround?.base && !alpB.villageGround && alpB.houses[0].roofs[2] === '#9a9ea0', 'tom=base: telhados e chão da vila de antes nos Alpes');
  // As fileiras no chão da lavoura e a terra nova do linho, da abóbora e do algodão saem na volta; o resto da cultura fica.
  for (const [id, style, soil] of [['egito', 'flax', '#8f7444'], ['novainglaterra', 'pumpkin', '#5e4a34'], ['brasil', 'cotton', '#a86a44'], ['chamonix', '', ''], ['capadocia', '', '']] as const) {
    const t = THEMES.find((x) => x.id === id)!, b = copies.find((x) => x.id === id)!;
    ok(!!t.fieldRows && !b.fieldRows, `tom=base: ${id} volta ao campo sem fileiras`);
    if (style) ok(b.crops.length === t.crops.length && b.crops.every((c, k) => c.weight === t.crops[k].weight && (c.style === style ? c.soil === soil && t.crops[k].soil !== soil : c.soil === t.crops[k].soil)), `tom=base: ${id} só muda a terra de ${style}`);
  }
  // Estações da Holanda: a luz fria da neve e as copas da primavera e do outono saem na volta; o repouso do campo de bulbos fica.
  const ho = THEMES.find((t) => t.id === 'holanda')!, hoB = copies.find((t) => t.id === 'holanda')!;
  ok(!hoB.seasonLook?.[0] && !hoB.seasonLook?.[2] && !hoB.seasonLook?.[3]?.light && !hoB.seasonLook?.[3]?.fieldDrift && hoB.seasonLook?.[3]?.fieldRest === ho.seasonLook?.[3]?.fieldRest, 'tom=base: as estações da Holanda voltam');
  ok('villageGround' in alp.archBefore! && !alp.archBefore!.villageGround, 'arquitetura=base: o chão novo da vila sai junto nos Alpes');
  ok(alp.houses.every((h, i) => h.weight === alpB.houses[i].weight && h.roofs.length === alpB.houses[i].roofs.length), 'tom=base: só a cor dos telhados muda nos Alpes');
  ok(back.voidFill === '#e2c8aa' && back.side === '#c8a088' && back.ground[3] === '#d6cfc0', 'tom=base: entorno, falésia e chão da vila de antes na Capadócia');
  // A cor sai por índice: lista de outro tamanho mudaria a casa sorteada.
  ok(now.houses.every((h, i) => h.weight === back.houses[i].weight && h.walls.length === back.houses[i].walls.length && h.roofs.length === back.houses[i].roofs.length), 'tom=base: só a cor das casas muda');
}

// --- ?theme= e tema salvo antigos
const alvo: Record<string, string> = { sakura: 'oriental', song: 'oriental', edo: 'oriental', cerrado: 'brasil', colonial: 'brasil', viking: 'inverno', guanabara: 'brasil', vale: 'holanda', marte: 'holanda', toscana: 'holanda', oeste: 'holanda', andes: 'holanda' };
for (const [velho, novo] of Object.entries(alvo)) ok(themeById(velho).id === novo, `?theme=${velho} cai em ${novo}`);
ok(themeById('constructor').id === 'holanda' && themeById('__proto__').id === 'holanda' && themeById('toString').id === 'holanda', 'ids de protótipo não escapam da validação');
ok(themeById('inexistente').id === 'holanda', 'id desconhecido vale o padrão');

// --- recordes: o maior fica no tema novo, a chave antiga some, e repetir não muda nada
{
  const s = new Mem();
  s.set('best.classico.sakura', rec(900, 11));
  s.set('best.classico.song', rec(1500, 22));
  s.set('best.classico.edo', rec(1200, 33));
  s.set('best.classico.colonial', rec(700, 44));
  s.set('best.classico.cerrado', rec(700, 55)); // empate com o colonial: fica o primeiro migrado (o cerrado)
  s.set('best.zen.viking', rec(300, 66));
  s.set('best.zen.inverno', rec(800, 77)); // o tema novo já tinha um recorde maior
  s.set('best.classico.vale', rec(5000, 88)); // removido sem herdeiro: fica guardado, sem uso
  s.set('best.classico.holanda', rec(10, 99));
  const moved = migrateBests(s, modeIds);
  ok(moved === 6, `migrou 6 chaves de temas fundidos (foram ${moved})`);
  ok(s.get('best.classico.oriental') === rec(1500, 22), 'oriental fica com o maior dos três (Song, 1500)');
  ok(s.get('best.classico.brasil') === rec(700, 55), 'brasil: o empate fica com o primeiro migrado (cerrado)');
  ok(s.get('best.zen.inverno') === rec(800, 77), 'inverno: o recorde maior que já estava lá não é pisado');
  ok(['sakura', 'song', 'edo', 'colonial', 'cerrado'].every((t) => s.get(`best.classico.${t}`) === null) && s.get('best.zen.viking') === null, 'as chaves antigas dos fundidos somem');
  ok(s.get('best.classico.vale') === rec(5000, 88) && s.get('best.classico.holanda') === rec(10, 99), 'tema removido fica guardado e não vai para a Holanda');
  const antes = JSON.stringify([...s.m]);
  ok(migrateBests(s, modeIds) === 0 && JSON.stringify([...s.m]) === antes, 'rodar de novo não muda nada');
}
{
  // recorde ilegível ou de formato errado nunca vira recorde, mas a chave antiga também sai
  const s = new Mem();
  s.set('best.classico.song', 'não é json');
  s.set('best.classico.edo', JSON.stringify({ score: 'muito', seed: 1 }));
  s.set('best.classico.sakura', JSON.stringify({ score: 1.5, seed: 1 }));
  s.set('best.classico.oriental', rec(40, 3));
  migrateBests(s, modeIds);
  ok(s.get('best.classico.oriental') === rec(40, 3), 'valor corrompido não vira recorde');
  ok(s.get('best.classico.song') === null && s.get('best.classico.edo') === null && s.get('best.classico.sakura') === null, 'e a chave corrompida é apagada');
  const t = new Mem();
  t.set('best.classico.edo', rec(350, 9));
  migrateBests(t, modeIds);
  ok(t.get('best.classico.oriental') === rec(350, 9), 'sem recorde no tema novo, o antigo é copiado');
}
{
  // Guanabara (03/12/2026): o recorde vai para o Brasil, fica o maior
  const s = new Mem();
  s.set('best.classico.guanabara', rec(2100, 5));
  s.set('best.classico.brasil', rec(1800, 6));
  s.set('best.terra.guanabara', rec(900, 7));
  s.set('best.terra.brasil', rec(1200, 8));
  ok(migrateBests(s, modeIds) === 2, 'migrou as duas chaves');
  ok(s.get('best.classico.brasil') === rec(2100, 5) && s.get('best.terra.brasil') === rec(1200, 8), 'Guanabara no Brasil, fica o maior');
  ok(s.get('best.classico.guanabara') === null && s.get('best.terra.guanabara') === null, 'as chaves da Guanabara somem');
}

// --- progresso: o registro dos temas removidos fica guardado, sem uso, e o validador não o joga fora nem quebra
{
  const ids = THEMES.map((t) => t.id);
  const bruto = JSON.parse(
    '{"totals":{"games":9,"tiles":300,"quests":4,"synergies":12,"sites":2,"perfects":3,"wonders":1},' +
      '"themes":{"holanda":{"games":4,"era":2,"wonder":false},"sakura":{"games":3,"era":3,"wonder":true},"marte":{"games":2,"era":9,"wonder":"sim"},' +
      '"Falso!":{"games":1},"__proto__":{"games":1},"toString":{"games":1}},"unlocked":["station"]}',
  );
  const limpo = JSON.parse(cleanProgress(JSON.stringify(bruto), ids)!);
  ok(limpo.totals.games === 9 && limpo.themes.holanda.games === 4, 'os totais e os temas atuais passam');
  ok(limpo.themes.sakura?.games === 3 && limpo.themes.sakura.wonder === true, 'o registro de um tema removido fica guardado');
  ok(limpo.themes.marte?.era === 3 && limpo.themes.marte.wonder === false, 'e é validado campo a campo como os outros');
  ok(!('Falso!' in limpo.themes) && !Object.hasOwn(limpo.themes, '__proto__') && !Object.hasOwn(limpo.themes, 'toString'), 'ids fora do formato de tema não entram');
  const s = new Mem();
  s.set('progress', JSON.stringify(limpo));
  const p = new Progress(s, ids);
  ok(p.data.themes.sakura?.games === 3 && p.data.totals.games === 9, 'o Progress lê o registro dos removidos sem quebrar');
  s.set('progress', '{"themes": "quebrado", "totals": 7}');
  ok(new Progress(s, ids).data.totals.games === 0, 'progresso quebrado começa do zero');
}

// --- progresso com o jogo aberto em duas abas: cada aba soma ao que a outra já gravou, nenhuma grava por cima
{
  const ids = THEMES.map((t) => t.id);
  const s = new Mem();
  const a = new Progress(s, ids);
  const b = new Progress(s, ids);
  const board = new Game(3, DEFAULT_RULES).board;
  a.commit(board, 'holanda', false);
  b.commit(board, 'egito', true);
  const lido = new Progress(s, ids).data;
  ok(lido.totals.games === 2 && lido.totals.wonders === 1, 'duas abas: as duas partidas ficam nos totais');
  ok(lido.themes.holanda?.games === 1 && lido.themes.egito?.games === 1 && lido.themes.egito.wonder, 'duas abas: o registro de cada tema fica');
  a.commit(board, 'holanda', false);
  ok(a.data.totals.games === 3 && a.data.themes.egito?.games === 1, 'duas abas: a primeira aba enxerga o que a segunda gravou');
  // Gravação recusada (armazenamento cheio ou privado): o guardado velho não toma o lugar do progresso da sessão.
  const cheio = new Mem();
  const p = new Progress(cheio, ids);
  p.commit(board, 'holanda', false);
  cheio.set = () => {};
  p.commit(board, 'holanda', false);
  p.commit(board, 'holanda', false);
  ok(p.data.totals.games === 3, 'gravação recusada: os totais da sessão seguem na memória');
  // Guardado ilegível escrito por fora: fica a cópia da memória.
  const sujo = new Mem();
  const q = new Progress(sujo, ids);
  q.commit(board, 'holanda', false);
  sujo.set('progress', '{quebrado');
  q.commit(board, 'holanda', false);
  ok(q.data.totals.games === 2, 'guardado ilegível: fica a cópia da memória');
}

// A contagem de uma sessão retomada é substituída mesmo quando diminui e não duplica o avanço de uma liberação.
{
  const ids = THEMES.map((t) => t.id);
  const store = new Mem();
  store.set('progress', '{"totals":{"games":3,"tiles":50,"quests":3},"themes":{"holanda":{"games":3,"era":2}},"unlocked":["lighthouse"]}');
  const board = new Game(7, DEFAULT_RULES).board;
  const sessionId = newSessionId();
  board.questsCompleted = 4;
  new Progress(store, ids).commit(board, 'holanda', false, sessionId);
  const resumed = new Progress(store, ids);
  ok(resumed.pending(board, sessionId).find((p) => p.kind === 'station')?.have === 7, 'uma sessão retomada conta uma vez na meta da Estação');
  ok(!resumed.unlockLive(board, sessionId).includes('station'), 'reabrir uma sessão abaixo da meta não libera a Estação');
  board.questsCompleted = 1;
  resumed.commit(board, 'holanda', false, sessionId);
  const merged = new Progress(store, ids).data;
  ok(merged.totals.games === 4 && merged.totals.tiles === 50 && merged.totals.quests === 4 && merged.themes.holanda.games === 4,
    'o fim da sessão substitui as missões contabilizadas e preserva o total prévio');
  ok(merged.themes.holanda.era === 2 && merged.unlocked.includes('lighthouse'), 'o progresso anterior mantém a era alcançada e as liberações');
}

// Acabamento pela época (`trimAt`) e a empena íngreme na primeira era: as expectativas vêm escritas à mão, não do código.
{
  const base = themeById('inverno');
  const kinds: HouseKind[] = [
    { weight: 1, body: 'cottage', roof: 'gable', roofAt: { 1: 'turf' }, trimAt: { 1: 'laft' }, walls: ['#9a3b2e'], roofs: ['#4a3c32'], trim: '#f4f7fb', trimStyle: 'tabuado' },
    { weight: 1, body: 'tall', roof: 'steep', walls: ['#9a3b2e'], roofs: ['#4a3c32'], trimStyle: 'tabuado' },
  ];
  const withEarly: Theme = { ...base, houses: kinds, eraHouses: undefined, early: { roof: 'turf', trimStyle: 'laft' } };
  const noEarly: Theme = { ...base, houses: kinds, eraHouses: undefined, early: undefined };
  const at = (t: Theme, era: number, i: number) => housesAtEra(t, era)[i];
  ok(at(withEarly, 1, 0).trimStyle === 'laft' && at(withEarly, 1, 0).roof === 'turf', 'no Vilarejo a casa com trimAt[1] é de troncos sob turfa');
  ok(at(withEarly, 1, 1).trimStyle === 'tabuado' && at(withEarly, 1, 1).roof === 'steep', 'sem trimAt a casa segue o acabamento e o telhado dela no Vilarejo');
  ok(at(withEarly, 2, 0).trimStyle === 'tabuado' && at(withEarly, 2, 0).roof === 'gable', 'no Entreposto a casa volta à tábua e à empena');
  ok(at(withEarly, 3, 0).trimStyle === 'tabuado', 'no Burgo a casa segue de tábua');
  ok(at(withEarly, 0, 1).roof === 'turf' && at(withEarly, 0, 1).body === 'cottage', 'com a primeira era do tema, a casa alta íngreme vira cabana de turfa');
  ok(at(noEarly, 0, 1).roof === 'steep', 'sem a primeira era do tema, a empena íngreme continua íngreme');
  const cottage = (era: number) => housesAtEra(base, era).find((k) => k.body === 'cottage' && k.roofAt);
  ok(cottage(1)?.trimStyle === 'laft' && cottage(2)?.trimStyle === 'tabuado', 'a cabana do Inverno é de troncos no Vilarejo e de tábua no Entreposto');
}

// --- `U.sunDir` acima do horizonte em toda hora, já com os 14° que a luz de pintor tira (ia a -6° na aurora), e luz direta forte
{
  const HOURS = ['dawn', 'aurora', 'day', 'golden', 'dusk', 'night'] as const;
  const at = (t: Theme, h: (typeof HOURS)[number]) => luzSky(skyFor(t, h), h, 'estudo', t);
  const elev = (t: Theme, h: (typeof HOURS)[number]) => { const d = at(t, h).sunDir; return (Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180) / Math.PI + PAINTER_ELEV; };
  for (const t of THEMES) {
    ok(HOURS.every((h) => elev(t, h) >= 9), `${t.id}: sol acima de 9° em toda hora (${HOURS.map((h) => `${h} ${elev(t, h).toFixed(0)}`).join(', ')})`);
    ok(['dawn', 'aurora', 'dusk'].every((h) => elev(t, h as 'dawn') < elev(t, 'day') - 10), `${t.id}: de manhã cedo e no pôr do sol ele fica baixo`);
    ok(['dawn', 'aurora', 'dusk'].every((h) => { const s = at(t, h as 'dawn'), d = at(t, 'day'); return s.sunI * s.key! > 0.8 * d.sunI * d.key! && s.haze < 0.015; }), `${t.id}: de manhã cedo e no pôr do sol a luz direta segue forte e a bruma, rala`);
    // O sol nasce de um lado e se põe do outro: olhando da câmera inicial, a manhã e a tarde são espelhadas.
    const a = at(t, 'dawn').sunDir.clone().setY(0).normalize(), b = at(t, 'dusk').sunDir.clone().setY(0).normalize();
    ok(a.dot(b) < 0, `${t.id}: o sol da manhã vem do lado oposto ao do pôr do sol`);
  }
  LOW_SUN.on = false;
  ok(THEMES.every((t) => elev(t, 'aurora') < 0 && at(t, 'dusk').key === undefined), 'poente=base: a luz de antes');
  LOW_SUN.on = true;
}

if (fails) {
  console.error(`temas: ${fails} falhas`);
  process.exit(1);
}
console.log(`temas: ${THEMES.length} temas, migração de tema, recordes e progresso ok`);
