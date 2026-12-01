// Detalhes vivos (`Theme.details`, onda V do plano visual): enfeites de vila, bancas na pracinha, lavrador e espantalho na lavoura,
// rebanho com pastor e lavadeira na margem. O resto da peça sai igual (o chão e toda a decoração de antes, na mesma ordem); o que
// entra fica dentro da peça, fora das casas e sem se empilhar; o tema sem `details` não ganha nada; e cada kit de enfeite monta.
import { INR, edgeMid } from '../src/core/hex';
import { T } from '../src/core/tiles';
import { BODY } from '../src/render/lib';
import { propGeometry, scarecrowGeometry } from '../src/render/kits/vila';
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
const sig = (list: Deco[]) => list.map((d) => `${d.key}:${d.x.toFixed(6)},${d.y.toFixed(6)},${d.z.toFixed(6)},${d.ry.toFixed(5)},${d.sx.toFixed(5)},${d.anim ?? ''}`).join('|');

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
];
const SEEDS = 160;

// O que os detalhes podem pôr numa peça: os kits próprios e, dos que já existiam, o bicho do rebanho e o lavrador de enxada.
const OWN = /^(prop:|scarecrow$|folk:staff$|folk:wash$)/;
const inHex = (x: number, z: number) => [0, 1, 2, 3, 4, 5].every((e) => {
  const [mx, mz] = edgeMid(e);
  return (x * mx + z * mz) / INR < INR;
});

const totals: string[] = [];
for (const theme of THEMES) {
  const det = theme.details;
  const bare: Theme = { ...theme, details: undefined };
  const count: Record<string, number> = {};
  const add = (k: string) => (count[k] = (count[k] ?? 0) + 1);
  for (const edges of layouts) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const withD = buildTile(edges, seed, theme, base);
      if (!det) {
        // Tema sem `details`: nenhum kit dos detalhes aparece.
        ok(!withD.decos.some((d) => OWN.test(d.key)), `${theme.id}: sem detalhes, nada entra (${seed})`);
        continue;
      }
      const plain: TileBuild = buildTile(edges, seed, bare, base);
      const n = plain.decos.length;
      // O resto da peça não muda: o chão, a água e toda a decoração de antes, na mesma ordem; os detalhes vêm depois.
      ok(same(plain.pos, withD.pos) && same(plain.col, withD.col) && same(plain.water, withD.water), `${theme.id}: o chão e a água não mudam (${edges.join('')}/${seed})`);
      ok(sig(plain.decos) === sig(withD.decos.slice(0, n)), `${theme.id}: a decoração de antes não muda (${edges.join('')}/${seed})`);
      const extra = withD.decos.slice(n);
      const walls = withD.decos.filter((d) => d.key.startsWith('wall:')).map((o) => {
        const body = BODY[theme.houses[Number(o.key.slice(5))].body];
        return { x: o.x, z: o.z, cs: Math.cos(o.ry), sn: Math.sin(o.ry), hw: body.w * o.sx * FOOT_HALF, hd: body.d * o.sz * FOOT_HALF };
      });
      const kits = new Set<string>([...(det.props ?? []).map((p) => `prop:${p.kit}`), ...(det.stalls?.length ? ['prop:banca'] : [])]);
      for (const d of extra) {
        const mine = OWN.test(d.key);
        ok(mine || d.key === 'animal' || d.key === 'folk:hoe', `${theme.id}: só kits dos detalhes entram (${d.key}, ${seed})`);
        ok(!d.key.startsWith('prop:') || kits.has(d.key), `${theme.id}: o enfeite é um dos que o tema pede (${d.key})`);
        ok(Number.isFinite(d.x + d.y + d.z + d.ry) && inHex(d.x, d.z), `${theme.id}: ${d.key} dentro da peça (${seed})`);
        // Fora da planta de toda casa (a mesma planta da fundação, que já conta o que a Paisagem viva alarga).
        ok(walls.every((h) => Math.abs((d.x - h.x) * h.cs - (d.z - h.z) * h.sn) > h.hw || Math.abs((d.x - h.x) * h.sn + (d.z - h.z) * h.cs) > h.hd), `${theme.id}: ${d.key} fora das casas (${edges.join('')}/${seed})`);
        ok((d.key === 'animal') === (d.anim === 'wander') && (d.key === 'folk:hoe') === (d.anim === 'tend') && (d.key === 'folk:staff') === (d.anim === 'watch') && (d.key === 'folk:wash') === (d.anim === 'scrub'), `${theme.id}: ${d.key} com o movimento certo`);
        add(d.key.startsWith('prop:') && Math.hypot(d.x, d.z) < 0.14 && d.key === 'prop:banca' ? 'banca na praça' : d.key);
      }
      // Os enfeites e a gente parada não se empilham (o rebanho anda junto de propósito).
      const fixed = extra.filter((d) => d.key !== 'animal');
      for (let i = 0; i < fixed.length; i++) for (let j = 0; j < i; j++) ok(Math.hypot(fixed[i].x - fixed[j].x, fixed[i].z - fixed[j].z) > 0.045, `${theme.id}: ${fixed[i].key} e ${fixed[j].key} sem se empilhar (${edges.join('')}/${seed})`);
      // Só a peça com vila ganha enfeite; só a com lavoura, lavrador e espantalho; só a com água, lavadeira.
      ok(edges.includes(V) || !extra.some((d) => d.key.startsWith('prop:')), `${theme.id}: enfeite só com vila (${seed})`);
      ok(edges.includes(C) || !extra.some((d) => d.key === 'scarecrow' || d.key === 'folk:hoe'), `${theme.id}: lavrador e espantalho só com lavoura (${seed})`);
      ok((edges.includes(W) && edges.includes(V)) || !extra.some((d) => d.key === 'folk:wash'), `${theme.id}: lavadeira só com vila e água (${seed})`);
      ok(extra.filter((d) => d.key === 'folk:hoe').length <= 1 && extra.filter((d) => d.key === 'scarecrow').length <= 1 && extra.filter((d) => d.key === 'folk:wash').length <= 1 && extra.filter((d) => d.key === 'folk:staff').length <= 1, `${theme.id}: no máximo um de cada por peça (${seed})`);
      if (det.herd) ok(extra.filter((d) => d.key === 'animal').length <= det.herd.size[1], `${theme.id}: o rebanho cabe no tamanho pedido (${seed})`);
      // Determinismo.
      if (seed % 20 === 0) ok(sig(buildTile(edges, seed, theme, base).decos) === sig(withD.decos), `${theme.id}: determinística (${seed})`);
    }
  }
  if (!det) continue;
  // Na amostra, tudo o que o tema pede aparece.
  for (const p of det.props ?? []) ok((count[`prop:${p.kit}`] ?? 0) > 5, `${theme.id}: o enfeite ${p.kit} aparece (${count[`prop:${p.kit}`] ?? 0})`);
  if (det.stalls?.length) ok((count['banca na praça'] ?? 0) > 5, `${theme.id}: há bancas na pracinha (${count['banca na praça'] ?? 0})`);
  if (det.farmer) ok((count['folk:hoe'] ?? 0) > 20, `${theme.id}: há lavradores (${count['folk:hoe'] ?? 0})`);
  if (det.scarecrow) ok((count.scarecrow ?? 0) > 20, `${theme.id}: há espantalhos (${count.scarecrow ?? 0})`);
  if (det.herd) ok((count.animal ?? 0) > 60, `${theme.id}: há rebanhos (${count.animal ?? 0} bichos)`);
  if (det.herd?.shepherd) ok((count['folk:staff'] ?? 0) > 10, `${theme.id}: há pastores (${count['folk:staff'] ?? 0})`);
  if (det.washer) ok((count['folk:wash'] ?? 0) > 20, `${theme.id}: há lavadeiras (${count['folk:wash'] ?? 0})`);
  totals.push(`${theme.id} ${Object.entries(count).filter(([k]) => k.startsWith('prop:') || k === 'banca na praça').reduce((s, [, v]) => s + v, 0)} enfeites, ${count['folk:hoe'] ?? 0} lavradores, ${count.scarecrow ?? 0} espantalhos, ${count['folk:staff'] ?? 0} pastores, ${count['folk:wash'] ?? 0} lavadeiras`);
}
ok(totals.length >= 6, `seis temas com detalhes (${totals.length})`);

// Cada kit de enfeite monta com os atributos do contrato (cor, tinta, brilho) e poucos triângulos.
const KITS: Record<PropKit, true> = { varal: true, banca: true, barris: true, lenha: true, canteiro: true, anforas: true, toro: true, secador: true, rede: true, feno: true, bebedouro: true };
for (const g of [...(Object.keys(KITS) as PropKit[]).map((k) => [k, propGeometry(k, '#6a4a32')] as const), ['espantalho', scarecrowGeometry('#6a4a32')] as const]) {
  const [name, geo] = g;
  const tris = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  ok(!!geo.attributes.color && !!geo.attributes.tint && !!geo.attributes.glow, `${name}: atributos do kit`);
  ok(tris > 10 && tris <= 260, `${name}: ${tris} triângulos (até 260)`);
  geo.computeBoundingBox();
  const b = geo.boundingBox!;
  ok(b.min.y > -0.002 && b.max.y < 0.12 && b.max.x - b.min.x < 0.2 && b.max.z - b.min.z < 0.12, `${name}: pé no chão e tamanho de quintal (${(b.max.x - b.min.x).toFixed(3)} × ${b.max.y.toFixed(3)} × ${(b.max.z - b.min.z).toFixed(3)})`);
}

if (fails) {
  console.error(`${fails} falha(s) nos detalhes vivos.`);
  process.exit(1);
}
console.log(`Detalhes vivos OK (${totals.join('; ')}).`);
