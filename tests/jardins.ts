// Casas especiais com jardim (`Theme.jardim`, `core/gardens.ts`): a regra é da peça e não da rotação, a parte de peças fica rara, o kit cabe
// no disco reservado, com o pé no chão e dentro do teto de triângulos, o lago é água de verdade e termina a lista (`pond`), as plantas são
// de lotes que o tema tem, e a peça com jardim continua uma vila com casas.
import * as THREE from 'three/webgpu';
import { gardenTile } from '../src/core/gardens';
import { rotateEdges, T } from '../src/core/tiles';
import { JARDIM_KEY, jardimRaio, JARDINS, setJardins } from '../src/render/kits/jardins';
import { RAIO } from '../src/render/kits/jardins/oficina';
import { Lib } from '../src/render/lib';
import { CHIM } from '../src/render/chimneys';
import { developBuild } from '../src/render/livingBuild';
import { buildTile } from '../src/render/tileBuilder';
import { canHostCore } from '../src/render/villageMark';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => { if (!c) { fails++; console.error('FALHOU:', msg); } };

/** Triângulos no máximo: de perto (dois ou três por ilha) e de longe. */
const TETO = 7500, TETO_LONGE = 3500;

// A regra.
const V = T.Village, G = T.Grass, F = T.Forest;
let hit = 0;
for (let s = 1; s <= 4000; s++) {
  const e = [V, V, V, G, F, F], on = gardenTile(e, s * 7919);
  if (on) hit++;
  for (let r = 1; r < 6; r++) ok(gardenTile(rotateEdges(e, r), s * 7919) === on, `semente ${s}: girar a peça não muda o jardim`);
  for (const t of [T.Water, T.Rail, T.Field]) ok(!gardenTile([V, V, V, V, V, t], s * 7919), `semente ${s}: nada de jardim com ${t} na peça`);
  ok(!gardenTile([V, G, G, F, F, G], s * 7919), `semente ${s}: uma borda de vila é pouco`);
  ok(!on || !canHostCore({ q: 1, r: 0, index: 4, edges: e, def: { seed: s * 7919 } }), `semente ${s}: o marco da vila escolhe outra peça`);
}
ok(hit > 4000 * 0.25 && hit < 4000 * 0.35, `parte das peças com jardim: ${hit / 4000}`);

const lib = new Lib(), box = new THREE.Box3();
const seeds = Array.from({ length: 400 }, (_, i) => (i + 1) * 7919).filter((s) => gardenTile([V, V, V, V, G, G], s)).slice(0, 40);
for (const theme of THEMES) {
  ok(!!theme.jardim, `${theme.id}: tem jardim`);
  if (!theme.jardim) continue;
  lib.applyTheme(theme);
  const j = JARDINS[theme.jardim], id = theme.id;
  const near = lib.geo(JARDIM_KEY)!, far = lib.farGeo(JARDIM_KEY)!;
  const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  ok(tris(near) <= TETO && tris(far) <= TETO_LONGE, `${id}: triângulos ${tris(near)} de perto, ${tris(far)} de longe`);
  box.setFromBufferAttribute(near.attributes.position as THREE.BufferAttribute);
  const h = box.max.y, p = near.attributes.position;
  let reach = 0;
  for (let i = 0; i < p.count; i++) reach = Math.max(reach, Math.hypot(p.getX(i), p.getZ(i)));
  ok(reach <= RAIO + 0.02, `${id}: o kit cabe no disco (${reach.toFixed(3)})`);
  ok(box.min.y > -0.03 && box.min.y <= 0.002, `${id}: o pé fica no chão (${box.min.y.toFixed(3)})`);
  box.setFromBufferAttribute(far.attributes.position as THREE.BufferAttribute);
  ok(Math.abs(box.max.y - h) < 0.012, `${id}: de longe a mesma altura (${h.toFixed(3)}, ${box.max.y.toFixed(3)})`);
  ok(j.agua.length > 0, `${id}: tem água`);
  for (const a of j.agua) for (const [x, z] of a.poly) ok(Math.hypot(x, z) < RAIO, `${id}: o lago cabe no jardim`);
  for (const [key, x, z] of j.plantas) {
    ok(!!lib.geo(key), `${id}: o tema tem o lote ${key}`);
    ok(Math.hypot(x, z) < RAIO + 0.02, `${id}: ${key} fica no jardim`);
  }
  for (const [key] of j.gente ?? []) ok(!!lib.geo(key), `${id}: o tema tem ${key}`);
  let homes = 0, before = 0, bare = 0;
  for (const seed of seeds) for (const edges of [[V, V, V, V, G, G], [V, V, V, F, F, G], [V, V, G, G, F, F], [V, V, V, V, V, V]]) {
    const opts = { houses: lib.houseMeta, coreMark: lib.coreMark ?? undefined };
    const b = buildTile(edges, seed, theme, opts), again = buildTile(edges, seed, theme, opts);
    ok(JSON.stringify(b.decos) === JSON.stringify(again.decos), `${id}, semente ${seed}: a peça sai sempre igual`);
    ok(b.decos.filter((d) => d.key === JARDIM_KEY).length === 1, `${id}, semente ${seed}: um jardim`);
    ok(b.pond !== undefined && b.pond < b.water.length && b.water.length % 9 === 0, `${id}, semente ${seed}: o lago é água de verdade`);
    ok(!b.decos.some((d) => d.key.startsWith('landmark')), `${id}, semente ${seed}: o jardim toma o lugar do marco`);
    for (const d of b.decos) if (d.key.startsWith('wall:')) ok(Math.hypot(d.x, d.z) > jardimRaio(j), `${id}, semente ${seed}: casa fora do jardim`);
    // Na vila que se desenvolve as casas crescem; a fumaça do jardim fica na altura da chaminé dele.
    const smoke = b.chimneys.slice(-CHIM * (j.fumaca?.length ?? 0) || b.chimneys.length);
    developBuild(again, edges, [3, 3, 3, 3, 3, 3]);
    ok(JSON.stringify(again.chimneys.slice(again.chimneys.length - smoke.length)) === JSON.stringify(smoke), `${id}, semente ${seed}: a fumaça do jardim não anda`);
    const n = b.decos.filter((d) => d.key.startsWith('wall:')).length;
    homes += n;
    if (!n) bare++;
    setJardins(false);
    const was = buildTile(edges, seed, theme, opts);
    setJardins(true);
    ok(was.pond === undefined && !was.decos.some((d) => d.key === JARDIM_KEY || d.garden), `${id}, semente ${seed}: \`?jardim=base\` volta à vila`);
    before += was.decos.filter((d) => d.key.startsWith('wall:')).length;
    // As outras construções da peça (marco de era, sítio, Centro) ficam com o meio.
    ok(!buildTile(edges, seed, theme, { ...opts, eraMark: 1 }).decos.some((d) => d.key === JARDIM_KEY), `${id}: o marco de era fica no lugar dele`);
  }
  const N = seeds.length * 4;
  console.log(`${id}: ${tris(near)} / ${tris(far)} triângulos, altura ${h.toFixed(3)}; casas por peça ${(homes / N).toFixed(2)} (antes ${(before / N).toFixed(2)}), sem casa ${((bare / N) * 100).toFixed(0)}%`);
}
console.log(fails ? `jardins: ${fails} falhas` : 'jardins: tudo certo');
if (fails) process.exit(1);
