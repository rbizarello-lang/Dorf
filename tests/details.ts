// Detalhes vivos (`Theme.details`, onda V do plano visual e a rodada 2): enfeites de quintal, de praça, de beira de caminho, de
// lavoura, de prado, de mata e de margem, e a gente e os bichos parados (lavrador, espantalho, rebanho com pastor, lavadeira,
// vendedor, galinhas, cão, pescador, lenhador). O cenário cresce com o mapa: cada peça tem uma camada de 0 a 3 (`core/settled.ts`)
// e cada camada só ACRESCENTA ao que a anterior tinha. O resto da peça sai igual (o chão e toda a decoração de antes, na mesma
// ordem); o que entra fica dentro da peça, fora das casas e sem se empilhar; o tema sem `details` não ganha nada; cada kit monta.
import { DIRS, INR, edgeMid, hexDistance, hkey } from '../src/core/hex';
import { TIER_AT, TIER_MAX, TIER_RADIUS, settledTier, tierReach } from '../src/core/settled';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { BODY } from '../src/render/lib';
import { dogGeometry, henGeometry, propGeometry, scarecrowGeometry } from '../src/render/kits/vila';
import { Lib } from '../src/render/lib';
import { buildTile, FOOT_HALF, type Deco, type TileBuild } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';
import type { PropKit, Theme } from '../src/themes/types';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    if (fails < 40) console.error('FALHOU:', msg);
  }
};
const same = (a: ArrayLike<number>, b: ArrayLike<number>) => a.length === b.length && Array.prototype.every.call(a, (v: number, i: number) => v === b[i]);
const one = (d: Deco) => `${d.key}:${d.x.toFixed(6)},${d.y.toFixed(6)},${d.z.toFixed(6)},${d.ry.toFixed(5)},${d.sx.toFixed(5)},${d.anim ?? ''}`;
const sig = (list: Deco[]) => list.map(one).join('|');

// --- A camada: quantas das 18 casas a até 2 passos estão ocupadas (9, 13 e 16 abrem as camadas 1, 2 e 3).
{
  const disc = (n: number) => {
    const set = new Set<number>();
    for (let q = -n; q <= n; q++) for (let r = -n; r <= n; r++) if (hexDistance(q, r, 0, 0) <= n) set.add(hkey(q, r));
    return set;
  };
  const tierIn = (set: Set<number>, q: number, r: number) => settledTier((a, b) => set.has(hkey(a, b)), q, r);
  // Oráculo escrito aqui: conta as ocupadas pela distância, sem a conta de laços do núcleo.
  const count = (set: Set<number>, q: number, r: number) => {
    let n = 0;
    for (let a = q - 4; a <= q + 4; a++) for (let b = r - 4; b <= r + 4; b++) if ((a !== q || b !== r) && hexDistance(a, b, q, r) <= TIER_RADIUS && set.has(hkey(a, b))) n++;
    return n;
  };
  const oracle = (set: Set<number>, q: number, r: number) => TIER_AT.filter((t) => count(set, q, r) >= t).length;
  ok(TIER_AT.length === TIER_MAX && TIER_AT.every((t, i) => t > (TIER_AT[i - 1] ?? 0) && t <= 18), 'os limiares sobem e cabem nas 18 vizinhas');
  ok(tierIn(disc(0), 0, 0) === 0, 'peça sozinha: camada 0');
  ok(tierIn(disc(1), 0, 0) === 0 && tierIn(disc(1), 1, 0) === 0, 'sete peças: tudo ainda é fronteira');
  ok(tierIn(disc(2), 0, 0) === TIER_MAX && tierIn(disc(2), 1, 0) === 2 && tierIn(disc(2), 2, 0) === 0, 'disco de raio 2: o meio assentado, o anel de dentro na 2, a borda na 0');
  ok(tierIn(disc(9), 0, 0) === TIER_MAX && tierIn(disc(9), 9, 0) === 0 && tierIn(disc(9), 8, 0) === 2, 'no mapa grande o miolo fica na 3 e a costa na 0');
  for (const n of [1, 2, 3, 5]) {
    const set = disc(n);
    for (let q = -n - 2; q <= n + 2; q++) for (let r = -n - 2; r <= n + 2; r++) ok(tierIn(set, q, r) === oracle(set, q, r), `camada igual à do oráculo em (${q},${r}) no disco ${n}`);
  }
  // A casa em si não conta: o fantasma (casa ainda vazia) lê a mesma camada que a peça depois de assentada.
  const hole = disc(3);
  hole.delete(hkey(0, 0));
  ok(tierIn(hole, 0, 0) === tierIn(disc(3), 0, 0), 'a própria casa não conta');
  ok(tierReach(0, 0).length === 19 && tierReach(5, -2).every(([q, r]) => hexDistance(q, r, 5, -2) <= TIER_RADIUS), 'o alcance são as 19 casas a até 2 passos');
  // Força bruta: num mapa que cresce ao acaso, cada jogada só muda a camada de quem está ao alcance dela, a camada nunca cai,
  // e o resultado não depende da ordem das jogadas.
  const rng = mulberry32(77);
  const set = new Set<number>([hkey(0, 0)]), order: [number, number][] = [[0, 0]];
  for (let n = 0; n < 160; n++) {
    const [bq, br] = order[Math.floor(rng() * order.length)], [dq, dr] = DIRS[Math.floor(rng() * 6)];
    const q = bq + dq, r = br + dr;
    if (set.has(hkey(q, r))) continue;
    const before = order.map(([a, b]) => tierIn(set, a, b));
    set.add(hkey(q, r));
    const reach = new Set(tierReach(q, r).map(([a, b]) => hkey(a, b)));
    order.forEach(([a, b], i) => {
      const now = tierIn(set, a, b);
      ok(now >= before[i], `a camada nunca cai (${a},${b})`);
      ok(now === before[i] || reach.has(hkey(a, b)), `só muda quem está ao alcance da jogada (${a},${b})`);
    });
    order.push([q, r]);
  }
  const shuffled = new Set<number>();
  for (const [q, r] of [...order].reverse()) shuffled.add(hkey(q, r));
  ok(order.every(([q, r]) => tierIn(set, q, r) === tierIn(shuffled, q, r)), 'a camada não depende da ordem das jogadas');
  ok(order.some(([q, r]) => tierIn(set, q, r) >= 2), 'o mapa de teste chega à camada 2');
}

const base = { detail: 0.4, houses: [] };
const G = T.Grass, F = T.Forest, C = T.Field, V = T.Village, W = T.Water, R = T.Rail;
const layouts: T[][] = [
  [V, V, V, G, G, F],
  [V, V, V, V, G, G],
  [V, V, V, V, V, V],
  [C, C, C, G, G, G],
  [C, C, V, V, G, F],
  [G, G, G, G, G, F],
  [G, G, G, C, C, G],
  [V, W, V, G, W, G],
  [V, W, V, V, W, C],
  [V, R, G, C, R, G],
  [F, F, F, G, W, W],
  [F, R, F, G, R, C],
];
const SEEDS = 160;

// O que os detalhes podem pôr numa peça: os kits próprios e, dos que já existiam, o bicho do rebanho, o lavrador, o lenhador,
// as flores da soleira e a fogueira do pastor com as suas pedras.
const OWN = /^(prop:|scarecrow$|folk:staff$|folk:wash$|folk:plain$|folk:rod$|yard:)/;
const SHARED = new Set(['animal', 'folk:hoe', 'folk:axe', 'flower', 'fire', 'rock', 'bush']);
const isTree = (k: string) => k.startsWith('tree:');
const ANIM: Record<string, string | undefined> = { animal: 'wander', 'yard:hen': 'wander', 'folk:hoe': 'tend', 'folk:axe': 'chop', 'folk:staff': 'watch', 'folk:plain': 'watch', 'yard:dog': 'watch', 'folk:wash': 'scrub', 'folk:rod': 'cast' };
// O que anda junto ou é miúdo de propósito e fica de fora da conferência de empilhamento.
const LOOSE = new Set(['animal', 'yard:hen', 'flower', 'rock']);
// Só a partir da camada 1 (ou mais): se aparecer na camada 0, o cenário não está crescendo.
const LATE: Record<string, number> = { 'yard:hen': 1, 'folk:plain': 1, flower: 1, bush: 1, 'yard:dog': 2, 'folk:rod': 2, 'folk:axe': 2, fire: 2, 'prop:bandeirolas': 2, 'prop:divisa': 2 };
const inHex = (x: number, z: number) => [0, 1, 2, 3, 4, 5].every((e) => {
  const [mx, mz] = edgeMid(e);
  return (x * mx + z * mz) / INR < INR;
});

// O lenhador trabalha ao pé da árvore, não dentro do tronco nem da saia dela. A pegada é medida na malha; a peça usa uma tabela de raios.
// Na mata fechada de coníferas às vezes não sobra lugar, e ele fica onde caiu.
for (const theme of THEMES.filter((t) => t.details?.woodcutter)) {
  const lib = new Lib();
  lib.applyTheme(theme);
  let cutters = 0, inside = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const { decos } = buildTile([F, F, F, G, G, F], seed * 7919, theme, { ...base, tier: 3 });
    for (const d of decos) {
      if (d.key !== 'folk:axe') continue;
      cutters++;
      inside += +decos.some((o) => {
        const f = o.key.startsWith('tree:') && lib.foot(o.key.replace(/~$/, ''), 0, o.sy);
        return !!f && Math.hypot(o.x - d.x, o.z - d.z) < (Math.max(f[1] - f[0], f[3] - f[2]) / 2) * o.sx;
      });
    }
  }
  ok(cutters > 30 && inside <= cutters * 0.12, `${theme.id}: lenhador dentro da árvore em ${inside} de ${cutters}`);
}

const totals: string[] = [];
for (const theme of THEMES) {
  const det = theme.details;
  // Kit da divisa (`fenceKit`: cerca de madeira ou muro de pedra). Se o mesmo kit também é enfeite solto do tema, as regras só
  // da divisa (camada, vila ou lavoura, quantas por peça) não valem para ele.
  const fk = `prop:${det?.fenceKit ?? 'divisa'}`;
  const fenceOnly = !(det?.scatter ?? []).some((p) => `prop:${p.kit}` === fk);
  const late = (k: string) => (k === fk ? (fenceOnly ? 2 : 0) : (LATE[k] ?? 0));
  const bare: Theme = { ...theme, details: undefined };
  // Como no jogo, a banca e o vendedor reachados contornam a pegada dos kits (só os temas com adro reacham).
  let opts = base as Parameters<typeof buildTile>[3];
  if (theme.churchyard) {
    const lib = new Lib();
    lib.applyTheme(theme);
    opts = { ...base, kitBox: lib.kitBox };
  }
  const count: Record<string, number> = {};
  const add = (k: string) => (count[k] = (count[k] ?? 0) + 1);
  const perTier = [0, 0, 0, 0];
  for (const edges of layouts) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const tiers = [0, 1, 2, 3].map((tier) => buildTile(edges, seed, theme, { ...opts, tier }));
      if (!det) {
        // Tema sem `details`: nenhum kit dos detalhes aparece, em camada nenhuma.
        ok(!tiers.some((b) => b.decos.some((d) => OWN.test(d.key))), `${theme.id}: sem detalhes, nada entra (${seed})`);
        ok(sig(tiers[0].decos) === sig(tiers[3].decos), `${theme.id}: sem detalhes, a camada não muda nada (${seed})`);
        continue;
      }
      const plain: TileBuild = buildTile(edges, seed, bare, opts);
      const n = plain.decos.length;
      const where = `${edges.join('')}/${seed}`;
      // Sem `tier` (pilha, galeria) vale a camada 0.
      if (seed % 16 === 0) ok(sig(buildTile(edges, seed, theme, opts).decos) === sig(tiers[0].decos), `${theme.id}: sem camada vale a 0 (${where})`);
      const walls = plain.decos.filter((d) => d.key.startsWith('wall:')).map((o) => {
        const body = BODY[theme.houses[Number(o.key.slice(5))].body];
        return { x: o.x, z: o.z, cs: Math.cos(o.ry), sn: Math.sin(o.ry), hw: body.w * o.sx * FOOT_HALF, hd: body.d * o.sz * FOOT_HALF };
      });
      const kits = new Set<string>([...(det.scatter ?? []).map((p) => `prop:${p.kit}`), ...(det.stalls?.length ? ['prop:banca'] : []), ...(det.bunting?.length ? ['prop:bandeirolas'] : []), ...(det.fence?.length ? [fk] : [])]);
      tiers.forEach((withD, tier) => {
        // O resto da peça não muda: o chão, a água e toda a decoração de antes, na mesma ordem; os detalhes vêm depois.
        ok(same(plain.pos, withD.pos) && same(plain.col, withD.col) && same(plain.water, withD.water), `${theme.id}: o chão e a água não mudam (${where}, camada ${tier})`);
        ok(sig(plain.decos) === sig(withD.decos.slice(0, n)), `${theme.id}: a decoração de antes não muda (${where}, camada ${tier})`);
        const extra = withD.decos.slice(n);
        perTier[tier] += extra.length;
        // Cada camada só acrescenta: tudo o que a de baixo tinha continua igual, no mesmo lugar, e o novo vem depois.
        if (tier > 0) {
          const below = tiers[tier - 1].decos.slice(n);
          ok(extra.length >= below.length && sig(extra.slice(0, below.length)) === sig(below), `${theme.id}: a camada ${tier} só acrescenta à ${tier - 1} (${where})`);
        }
        for (const d of extra) {
          ok(OWN.test(d.key) || SHARED.has(d.key) || (isTree(d.key) && theme.forest.some((k) => `tree:${k.geo}` === d.key)), `${theme.id}: só kits dos detalhes entram (${d.key}, ${seed})`);
          ok(!d.key.startsWith('prop:') || kits.has(d.key), `${theme.id}: o enfeite é um dos que o tema pede (${d.key})`);
          ok(Number.isFinite(d.x + d.y + d.z + d.ry) && inHex(d.x, d.z), `${theme.id}: ${d.key} dentro da peça (${seed})`);
          // Fora da planta de toda casa (a mesma planta da fundação, que já conta o que a Paisagem viva alarga).
          ok(walls.every((h) => Math.abs((d.x - h.x) * h.cs - (d.z - h.z) * h.sn) > h.hw || Math.abs((d.x - h.x) * h.sn + (d.z - h.z) * h.cs) > h.hd), `${theme.id}: ${d.key} fora das casas (${where})`);
          ok(d.anim === ANIM[d.key], `${theme.id}: ${d.key} com o movimento certo (${d.anim})`);
          ok((isTree(d.key) ? 2 : late(d.key)) <= tier, `${theme.id}: ${d.key} só a partir da camada ${late(d.key)} (apareceu na ${tier})`);
          if (tier === 3) add(d.key === 'prop:banca' && Math.hypot(d.x, d.z) < 0.14 ? 'banca na praça' : isTree(d.key) ? 'árvore de quintal' : d.key);
        }
        if (tier < 3) return;
        const num = (k: string) => extra.filter((d) => d.key === k).length;
        // Os enfeites e a gente parada não se empilham (o rebanho e as galinhas andam juntos de propósito).
        const fixed = extra.filter((d) => !LOOSE.has(d.key));
        for (let i = 0; i < fixed.length; i++) for (let j = 0; j < i; j++) ok(Math.hypot(fixed[i].x - fixed[j].x, fixed[i].z - fixed[j].z) > 0.045, `${theme.id}: ${fixed[i].key} e ${fixed[j].key} sem se empilhar (${where})`);
        // Cada coisa só na peça que a pede.
        ok(edges.includes(C) || (!num('scarecrow') && !num('folk:hoe')), `${theme.id}: lavrador e espantalho só com lavoura (${seed})`);
        ok((edges.includes(W) && edges.includes(V)) || !num('folk:wash'), `${theme.id}: lavadeira só com vila e água (${seed})`);
        ok(edges.includes(W) || !num('folk:rod'), `${theme.id}: pescador só com água (${seed})`);
        ok(edges.includes(F) || !num('folk:axe'), `${theme.id}: lenhador só com mata (${seed})`);
        ok(edges.includes(V) || (!num('yard:hen') && !num('yard:dog') && !num('folk:plain') && !num('prop:bandeirolas') && !num('bush') && !extra.some((d) => isTree(d.key))), `${theme.id}: galinhas, cão, vendedor, bandeirolas e verde de quintal só com vila (${seed})`);
        ok(edges.includes(V) || edges.includes(C) || !(fenceOnly && num(fk)), `${theme.id}: cerca de divisa só com vila ou lavoura (${seed})`);
        ok((!fenceOnly || num(fk) <= 4) && num('prop:bandeirolas') <= 2, `${theme.id}: até duas divisas e dois fios de bandeirolas (${where})`);
        // A fogueira é do pastor ou, no miolo da vila grande, da pracinha (`details.bonfire`, camada 3).
        const square = tier === 3 && !!det.bonfire && plain.decos.some((d) => (d.key === 'well' || d.key === 'well:epoca') && d.x === 0 && d.z === 0);
        ok(num('fire') <= (num('folk:staff') > 0 ? 1 : 0) + (square ? 1 : 0), `${theme.id}: fogueira só com pastor ou na pracinha (${seed})`);
        ok(num('folk:hoe') <= 2 && num('yard:hen') <= 4 && ['scarecrow', 'folk:wash', 'folk:staff', 'folk:rod', 'folk:axe', 'folk:plain', 'yard:dog'].every((k) => num(k) <= 1), `${theme.id}: no máximo um de cada por peça (${where})`);
        if (det.herd) ok(num('animal') <= det.herd.size[1], `${theme.id}: o rebanho cabe no tamanho pedido (${seed})`);
        // Determinismo.
        if (seed % 20 === 0) ok(sig(buildTile(edges, seed, theme, { ...opts, tier: 3 }).decos) === sig(withD.decos), `${theme.id}: determinística (${seed})`);
      });
    }
  }
  if (!det) continue;
  // Na amostra (camada 3), tudo o que o tema pede aparece, e o miolo tem bem mais coisa que a fronteira.
  for (const p of det.scatter ?? []) ok((count[`prop:${p.kit}`] ?? 0) > 3, `${theme.id}: o enfeite ${p.kit} aparece (${count[`prop:${p.kit}`] ?? 0})`);
  if (det.stalls?.length) ok((count['banca na praça'] ?? 0) > 5 && (count['folk:plain'] ?? 0) > 5, `${theme.id}: há bancas na pracinha (${count['banca na praça'] ?? 0}) e vendedores (${count['folk:plain'] ?? 0})`);
  if (det.bunting?.length) ok((count['prop:bandeirolas'] ?? 0) > 5, `${theme.id}: há bandeirolas (${count['prop:bandeirolas'] ?? 0})`);
  if (det.fence?.length) ok((count[fk] ?? 0) > 40, `${theme.id}: há cercas de divisa (${count[fk] ?? 0})`);
  if (det.garden) ok((count.bush ?? 0) > 20 && (count['árvore de quintal'] ?? 0) > 20, `${theme.id}: há verde de quintal (${count.bush ?? 0} arbustos, ${count['árvore de quintal'] ?? 0} árvores)`);
  if (det.farmer) ok((count['folk:hoe'] ?? 0) > 20, `${theme.id}: há lavradores (${count['folk:hoe'] ?? 0})`);
  if (det.scarecrow) ok((count.scarecrow ?? 0) > 20, `${theme.id}: há espantalhos (${count.scarecrow ?? 0})`);
  if (det.herd) ok((count.animal ?? 0) > 60, `${theme.id}: há rebanhos (${count.animal ?? 0} bichos)`);
  if (det.herd?.shepherd) ok((count['folk:staff'] ?? 0) > 10, `${theme.id}: há pastores (${count['folk:staff'] ?? 0})`);
  if (det.herd?.shepherd && det.campfire) ok((count.fire ?? 0) > 3, `${theme.id}: há fogueiras de pastor (${count.fire ?? 0})`);
  if (det.washer) ok((count['folk:wash'] ?? 0) > 20, `${theme.id}: há lavadeiras (${count['folk:wash'] ?? 0})`);
  if (det.hens) ok((count['yard:hen'] ?? 0) > 30, `${theme.id}: há galinhas (${count['yard:hen'] ?? 0})`);
  if (det.dog) ok((count['yard:dog'] ?? 0) > 8, `${theme.id}: há cães (${count['yard:dog'] ?? 0})`);
  if (det.fisher) ok((count['folk:rod'] ?? 0) > 20, `${theme.id}: há pescadores (${count['folk:rod'] ?? 0})`);
  if (det.woodcutter) ok((count['folk:axe'] ?? 0) > 10, `${theme.id}: há lenhadores (${count['folk:axe'] ?? 0})`);
  ok(perTier[1] > perTier[0] * 1.3 && perTier[2] > perTier[1] * 1.15 && perTier[3] > perTier[2] * 1.1 && perTier[3] > perTier[0] * 2, `${theme.id}: o cenário cresce com a camada (${perTier.join(' < ')})`);
  const kinds = Object.keys(count).filter((k) => k !== 'banca na praça').length;
  totals.push(`${theme.id} ${kinds} tipos, ${perTier.map((v) => (v / (layouts.length * SEEDS)).toFixed(1)).join(' → ')} por peça`);
}
ok(totals.length === THEMES.length, `todos os temas com detalhes (${totals.length} de ${THEMES.length})`);

// Cada kit de enfeite monta com os atributos do contrato (cor, tinta, brilho) e poucos triângulos.
const KITS: Record<PropKit, true> = { varal: true, banca: true, barris: true, lenha: true, canteiro: true, anforas: true, toro: true, secador: true, rede: true, feno: true, bebedouro: true, vasos: true, cestos: true, sacos: true, feixes: true, tina: true, marco: true, cerca: true, bandeirolas: true, divisa: true, muro: true, tapetes: true, damascos: true, lavanda: true, sidra: true, oratorio: true, fonte: true, calvario: true, borne: true };
for (const g of [...(Object.keys(KITS) as PropKit[]).map((k) => [k, propGeometry(k, '#6a4a32')] as const), ['espantalho', scarecrowGeometry('#6a4a32')] as const, ['galinha', henGeometry()] as const, ['cão', dogGeometry()] as const]) {
  const [name, geo] = g;
  const tris = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  ok(!!geo.attributes.color && !!geo.attributes.tint && !!geo.attributes.glow, `${name}: atributos do kit`);
  ok(tris > 10 && tris <= 260, `${name}: ${tris} triângulos (até 260)`);
  geo.computeBoundingBox();
  const b = geo.boundingBox!;
  // O lance de muro é comprido por natureza (vai de canto a canto da divisa) e as pedras tortas da fiada de baixo afundam
  // um pouco no chão: ganha mais largura e mais folga embaixo.
  const wall = name === 'muro', wide = wall ? 0.24 : 0.2, sink = wall ? -0.006 : -0.002;
  // Oratório, fonte e calvário são monumentos de rua: o dobro de uma pessoa (0,1 no molde, 0,2 ampliado) ou mais.
  const tall = ['oratorio', 'fonte', 'calvario'].includes(name) ? 0.25 : 0.15;
  ok(b.min.y > sink && b.max.y < tall && b.max.x - b.min.x < wide && b.max.z - b.min.z < 0.12, `${name}: pé no chão e tamanho de quintal (${(b.max.x - b.min.x).toFixed(3)} × ${b.max.y.toFixed(3)} × ${(b.max.z - b.min.z).toFixed(3)})`);
}

if (fails) {
  console.error(`${fails} falha(s) nos detalhes vivos.`);
  process.exit(1);
}
console.log(`Detalhes vivos OK (${totals.join('; ')}).`);
