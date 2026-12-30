// Casas especiais com jardim (`Theme.jardim`, `core/gardens.ts`): a regra é da peça e não da rotação, a parte de peças fica rara, o kit cabe
// no disco reservado, com o pé no chão e dentro do teto de triângulos, o lago é água de verdade e termina a lista (`pond`), as plantas são
// de lotes que o tema tem, e a peça com jardim continua uma vila com casas.
import * as THREE from 'three/webgpu';
import { valores } from './atributo';
import { gardenTile } from '../src/core/gardens';
import { softHill } from '../src/core/hills';
import { SYN_KINDS } from '../src/core/synergy';
import { rotateEdges, T, type TileDef } from '../src/core/tiles';
import { jardimEscala, jardimGeometry, JARDIM_KEY, jardimRaio, jardimVerde, JARDINS, setJardins, VERDE_KEY } from '../src/render/kits/jardins';
import { RAIO } from '../src/render/kits/jardins/oficina';
import { BODY, Lib, PRIMS } from '../src/render/lib';
import { CHIM } from '../src/render/chimneys';
import { developBuild } from '../src/render/livingBuild';
import { Warp, warpBuild } from '../src/render/fluid';
import { buildTile } from '../src/render/tileBuilder';
import { canHostCore } from '../src/render/villageMark';
import { groundOf, WalkGrid } from '../src/render/walkGrid';
import { THEMES } from '../src/themes/themes';

let fails = 0, andou = 0;
const fluido = new Warp(7);
const ok = (c: boolean, msg: string) => { if (!c) { fails++; console.error('FALHOU:', msg); } };

/** Triângulos no máximo: de perto (dois ou três por ilha) e de longe. */
const TETO = 5200, TETO_LONGE = 2700;
/** As plantas do jardim, nos três níveis das copas: de perto (só os lotes emprestados), na vista de jogo e de longe. */
const TETO_VERDE = [18000, 6500, 3200];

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
ok(hit > 4000 * 0.08 && hit < 4000 * 0.12, `parte das peças com jardim: ${hit / 4000}`);

const lib = new Lib(), box = new THREE.Box3();
const seeds = Array.from({ length: 1200 }, (_, i) => (i + 1) * 7919).filter((s) => gardenTile([V, V, V, V, G, G], s)).slice(0, 40);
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
  // O lote das plantas: três níveis cada vez mais leves, dentro do disco, com o pé no chão e a marca que segura o balanço.
  const verdes = [lib.closeGeo(VERDE_KEY)!, lib.geo(VERDE_KEY)!, lib.farGeo(VERDE_KEY)!];
  let altura = 0;
  for (const [lod, g] of verdes.entries()) {
    ok(tris(g) <= TETO_VERDE[lod] && tris(g) > 300 && (!lod || tris(g) < tris(verdes[lod - 1]) * 0.75), `${id}: ${tris(g)} triângulos de planta no nível ${lod}`);
    const v = g.attributes.position;
    let longe = 0;
    for (let i = 0; i < v.count; i++) longe = Math.max(longe, Math.hypot(v.getX(i), v.getZ(i)));
    box.setFromBufferAttribute(v as THREE.BufferAttribute);
    ok(longe <= RAIO + 0.02, `${id}: as plantas cabem no disco (nível ${lod}, ${longe.toFixed(3)})`);
    ok(box.min.y > -0.03 && box.min.y < 0.012, `${id}: as plantas nascem no chão (as do lago, no leito) (nível ${lod}, ${box.min.y.toFixed(3)})`);
    if (lod) ok(Math.abs(box.max.y - altura) < 0.02, `${id}: a mesma altura nos três níveis (${altura.toFixed(3)}, ${box.max.y.toFixed(3)})`); else altura = box.max.y;
    for (const k of Object.keys(g.attributes)) ok(valores(g.attributes[k]).every(Number.isFinite), `${id}: ${k} sem buraco no nível ${lod}`);
    ok(Object.keys(g.attributes).sort().join() === Object.keys(verdes[0].attributes).sort().join(), `${id}: os três níveis com os mesmos atributos`);
  }
  ok(!lib.lit(VERDE_KEY), `${id}: nada de luz no chão pelas plantas`);
  // Na memória, um buffer só e sem vértice repetido (`weldKit`, em lib.ts), com a mesma forma: desfeito o índice, cada canto é igual ao do desenho.
  const cru = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
  for (const [nome, junto, solto] of [
    ['casa', near, jardimGeometry(PRIMS, theme.jardim)], ['casa de longe', far, jardimGeometry(PRIMS, theme.jardim, true)],
    ...verdes.map((g, lod) => [`plantas ${lod}`, g, jardimVerde(PRIMS, theme.jardim!, lod as 0 | 1 | 2)] as const),
  ] as const) {
    const a = cru(junto), b = cru(solto), bufs = new Set(Object.values(junto.attributes).map((x) => (x as THREE.InterleavedBufferAttribute).data));
    ok(bufs.size === 1 && !bufs.has(undefined as never), `${id}: ${nome} num buffer só`);
    const { data: buf } = junto.attributes.position as THREE.InterleavedBufferAttribute, linhas = new Set<string>();
    for (let i = 0; i < buf.count; i++) linhas.add(buf.array.subarray(i * buf.stride, (i + 1) * buf.stride).join());
    ok(!!junto.index && linhas.size === buf.count && buf.count < junto.index.count, `${id}: ${nome} sem vértice repetido (${linhas.size} de ${buf.count})`);
    for (const k of Object.keys(solto.attributes)) {
      const x = a.getAttribute(k), y = b.getAttribute(k);
      let igual = !!x && x.count === y.count;
      for (let i = 0; igual && i < y.count; i++) for (let c = 0; c < y.itemSize; c++) if (x.getComponent(i, c) !== y.getComponent(i, c)) igual = false;
      ok(igual, `${id}: ${nome}, ${k} igual ao do desenho`);
    }
  }
  // A casa: a mesma porta das outras (nunca mais baixa que uma pessoa, 0,07) e escala entre a comum e a dominante, sem planta nem pedra dentro.
  const { tipo, s, frente, x: lado = 0 } = j.casa, corpo = BODY[theme.houses[tipo].body], esc = jardimEscala(j);
  ok(s.every((v) => v >= 1.4 && v <= 2.1), `${id}: a escala da casa é a das outras (${s})`);
  const meio = frente - (corpo.d * s[2]) / 2 / esc, hw = (corpo.w * s[0]) / 2 / esc, hd = (corpo.d * s[2]) / 2 / esc;
  ok(Math.hypot(Math.abs(lado) + hw, meio - hd) * esc < 0.56, `${id}: a casa cabe na peça`);
  for (const g of [near, far, ...verdes]) {
    const v = g.attributes.position;
    let in0 = 0;
    for (let i = 0; i < v.count; i++) if (v.getY(i) > 0.012 && Math.abs(v.getX(i) - lado) < hw - 0.01 && Math.abs(v.getZ(i) - meio) < hd - 0.01) in0++;
    ok(!in0, `${id}: nada do jardim atravessa a casa (${in0} vértices)`);
  }
  for (const [key, x, z] of j.plantas) ok(Math.abs(x - lado) > hw + 0.02 || z > frente + 0.02, `${id}: ${key} fora da casa`);
  ok(j.agua.length > 0, `${id}: tem água`);
  for (const a of j.agua) for (const [x, z] of a.poly) ok(Math.hypot(x, z) < RAIO, `${id}: o lago cabe no jardim`);
  for (const [key, x, z] of j.plantas) {
    ok(!!lib.geo(key), `${id}: o tema tem o lote ${key}`);
    ok(Math.hypot(x, z) < RAIO + 0.02, `${id}: ${key} fica no jardim`);
  }
  for (const [key] of j.gente ?? []) ok(!!lib.geo(key), `${id}: o tema tem ${key}`);
  let homes = 0, before = 0, bare = 0, top = 0;
  for (const seed of seeds) for (const edges of [[V, V, V, V, G, G], [V, V, V, F, F, G], [V, V, G, G, F, F], [V, V, V, V, V, V]]) {
    const opts = { houses: lib.houseMeta, coreMark: lib.coreMark ?? undefined };
    const b = buildTile(edges, seed, theme, opts), again = buildTile(edges, seed, theme, opts);
    ok(JSON.stringify(b.decos) === JSON.stringify(again.decos), `${id}, semente ${seed}: a peça sai sempre igual`);
    ok(b.decos.filter((d) => d.key === JARDIM_KEY).length === 1, `${id}, semente ${seed}: um jardim`);
    const casa = b.decos.find((d) => d.key === JARDIM_KEY)!, plantas = b.decos.filter((d) => d.key === VERDE_KEY);
    ok(plantas.length === 1 && (['x', 'y', 'z', 'ry', 's'] as const).every((k) => JSON.stringify(plantas[0][k]) === JSON.stringify(casa[k])), `${id}, semente ${seed}: as plantas no lugar da casa`);
    ok(b.pond !== undefined && b.pond < b.water.length && b.water.length % 9 === 0, `${id}, semente ${seed}: o lago é água de verdade`);
    ok(!b.decos.some((d) => d.key.startsWith('landmark')), `${id}, semente ${seed}: o jardim toma o lugar do marco`);
    // A casa do jardim é uma casa da vila, parede e telhado juntos, de frente para a água; as outras ficam fora do disco e não a tocam.
    const dentro = b.decos.filter((d) => d.key.startsWith('wall:') && Math.hypot(d.x, d.z) < jardimRaio(j)), solar = dentro[0];
    ok(dentro.length === 1 && solar.key === `wall:${j.casa.tipo}`, `${id}, semente ${seed}: uma casa do tema no jardim (${dentro.map((d) => d.key)})`);
    ok(b.decos.some((d) => d.key === `roof:${j.casa.tipo}` && d.x === solar.x && d.z === solar.z && d.sy === solar.sy), `${id}, semente ${seed}: a casa do jardim tem telhado`);
    ok(Math.sin(solar.ry) * -solar.x + Math.cos(solar.ry) * -solar.z > 0.2, `${id}, semente ${seed}: a casa olha para a água`);
    for (const d of b.decos) if (d.key.startsWith('wall:') && d !== solar) ok(Math.hypot(d.x - solar.x, d.z - solar.z) > 0.25, `${id}, semente ${seed}: a casa vizinha fica longe da do jardim`);
    // No encaixe fluido (Relevo e Terra contínua) o jardim anda inteiro com o meio da peça: a casa, o telhado e a chaminé vão junto.
    for (const [px, pz] of [[1.5, 2.6], [-3, 5.2], [4.5, -0.9]]) {
      const w = warpBuild(b, new THREE.Matrix4().makeTranslation(px, 0, pz).elements, fluido), at = (k: string) => b.decos.findIndex((d) => d.key === k && (k === JARDIM_KEY || d.yard));
      const passo = (i: number) => [w.decos[i].x - b.decos[i].x, w.decos[i].z - b.decos[i].z], [mx, mz] = passo(at(JARDIM_KEY));
      if (Math.hypot(mx, mz) > 0.02) andou++;
      for (const k of [`wall:${j.casa.tipo}`, `roof:${j.casa.tipo}`]) {
        const [x, z] = passo(at(k));
        ok(Math.hypot(x - mx, z - mz) < 1e-6, `${id}, semente ${seed}: ${k} do jardim anda com ele no encaixe fluido`);
      }
      ok((b.yardSmoke?.length ?? 0) === (lib.houseMeta[j.casa.tipo].chimney ? 1 : 0) + (j.fumaca?.length ?? 0), `${id}: as fumaças do jardim estão marcadas`);
      for (const i of b.yardSmoke ?? []) ok(Math.hypot(w.chimneys[i] - b.chimneys[i] - mx, w.chimneys[i + 2] - b.chimneys[i + 2] - mz) < 1e-6, `${id}, semente ${seed}: a chaminé anda com a casa`);
    }
    // Na vila que se desenvolve as casas crescem; a fumaça do jardim fica na altura da chaminé dele.
    const smoke = b.chimneys.slice(-CHIM * (j.fumaca?.length ?? 0) || b.chimneys.length);
    developBuild(again, edges, [3, 3, 3, 3, 3, 3]);
    ok(JSON.stringify(again.chimneys.slice(again.chimneys.length - smoke.length)) === JSON.stringify(smoke), `${id}, semente ${seed}: a fumaça do jardim não anda`);
    // Obra de paisagem por cima (viaduto, muralha): a peça volta a ser uma vila comum, sem lago órfão.
    const spanned = buildTile(edges, seed, theme, { ...opts, spanned: true });
    ok(spanned.pond === undefined && !spanned.decos.some((d) => d.garden), `${id}, semente ${seed}: sem jardim debaixo da obra`);
    // Vizinha que muda a encosta: o kit, os peixes e o lago sobem juntos.
    const soft = softHill(null, { edges, seed } as TileDef), up = buildTile(edges, seed, theme, { ...opts, continuous: true, hill: { ...soft, center: (soft.center ?? 0) + 0.06, corners: soft.corners?.map((v) => v + 0.06), rims: soft.rims.map((v) => v + 0.06), shoulders: soft.shoulders.map((v) => v + 0.06) } });
    const kitY = up.decos.find((d) => d.key === JARDIM_KEY)?.y ?? NaN, pondY = up.pond === undefined ? NaN : up.water[up.pond + 1];
    ok(Math.abs(pondY - kitY - j.agua[0].y * (jardimRaio(j) / RAIO)) < 1e-4, `${id}, semente ${seed}: o lago sobe com a casa (${kitY}, ${pondY})`);
    top = Math.max(top, kitY);
    for (const d of up.decos) if (d.anim === 'swim') ok(Math.abs(d.y - pondY) < 0.004, `${id}, semente ${seed}: a carpa sobe com o lago`);
    // As plantas podadas não crescem com a mata em volta.
    const lush = buildTile(edges, seed, theme, opts), was0 = JSON.stringify(lush.decos.filter((d) => d.garden));
    developBuild(lush, edges, [3, 3, 3, 3, 3, 3]);
    ok(JSON.stringify(lush.decos.filter((d) => d.garden)) === was0, `${id}, semente ${seed}: as plantas do jardim não crescem com a mata`);
    ok(!lush.decos.some((d) => !d.garden && d.key.startsWith('tree:') && Math.hypot(d.x, d.z) < jardimRaio(j) - 0.011), `${id}, semente ${seed}: a copa a mais da mata fica fora do jardim`);
    // Planta solta da peça não nasce dentro do jardim, e a rua passa rente a ele: fechado no disco, aberto fora dele.
    ok(!b.decos.some((d) => !d.garden && /^(tree:|bush|flower|rock|ground:)/.test(d.key) && Math.hypot(d.x, d.z) < jardimRaio(j) - 0.011), `${id}, semente ${seed}: planta solta dentro do jardim`);
    const only = { ...b, relief: undefined, decos: b.decos.filter((d) => d.key === JARDIM_KEY) };
    const grid = new WalkGrid(groundOf(only, { edges, seed }, 0, (k, side, sy) => lib.foot(k, side, sy), false, () => null));
    for (let a = 0; a < 6.28; a += 0.2) {
      const at = (r: number) => grid.open(Math.cos(a) * r, Math.sin(a) * r);
      ok(!at(jardimRaio(j) * 0.6), `${id}: ninguém anda por dentro do jardim`);
      ok(at(jardimRaio(j) + 0.12), `${id}: a volta do jardim é caminho livre`);
    }
    const n = b.decos.filter((d) => d.key.startsWith('wall:')).length;
    homes += n;
    if (!n) bare++;
    setJardins(false);
    const was = buildTile(edges, seed, theme, opts);
    setJardins(true);
    ok(was.pond === undefined && !was.decos.some((d) => d.key === JARDIM_KEY || d.key === VERDE_KEY || d.garden), `${id}, semente ${seed}: \`?jardim=base\` volta à vila`);
    before += was.decos.filter((d) => d.key.startsWith('wall:')).length;
    // As outras construções da peça (marco de era, sítio, Centro) ficam com o meio.
    ok(!buildTile(edges, seed, theme, { ...opts, eraMark: 1 }).decos.some((d) => d.key === JARDIM_KEY), `${id}: o marco de era fica no lugar dele`);
  }
  // A construção da interação (moinho, engenho, apiário, toras, cercado) e quem trabalha nela ficam fora das plantas do jardim.
  for (const seed of seeds.slice(0, 8)) for (const kind of SYN_KINDS) for (let sector = 0; sector < 6; sector++) {
    const b = buildTile([V, V, V, V, G, G], seed, theme, { houses: lib.houseMeta, coreMark: lib.coreMark ?? undefined, synergies: [{ sector, kind }] });
    for (const d of b.decos) if (!d.garden && /^(mill|wheel|logs|apiary|fence|folk:(sack|axe|hoe))/.test(d.key)) {
      const v = lib.geo(d.key)!.attributes.position, c = Math.cos(d.ry), n = Math.sin(d.ry);
      let perto = 9, fora = 0;
      for (let i = 0; i < v.count; i++) if (v.getY(i) * d.sy < 0.12) perto = Math.min(perto, Math.hypot(d.x + v.getX(i) * d.sx * c + v.getZ(i) * d.sz * n, d.z - v.getX(i) * d.sx * n + v.getZ(i) * d.sz * c));
      // Nem passa da borda da peça, onde a vizinha tem as casas dela (o apótema é 0,866).
      for (let i = 0; i < v.count; i++) for (let k = 0; k < 6; k++) fora = Math.max(fora, (d.x + v.getX(i) * d.sx * c + v.getZ(i) * d.sz * n) * Math.cos((k * Math.PI) / 3 + Math.PI / 6) + (d.z - v.getX(i) * d.sx * n + v.getZ(i) * d.sz * c) * Math.sin((k * Math.PI) / 3 + Math.PI / 6));
      ok(fora < 0.87, `${id}, semente ${seed}: ${d.key} de ${kind} passa da borda (${(fora - 0.866).toFixed(3)})`);
      ok(perto > jardimRaio(j) - 0.012, `${id}, semente ${seed}: ${d.key} de ${kind} pisa no jardim (${(jardimRaio(j) - perto).toFixed(3)})`);
    }
  }
  ok(top > 0.03, `${id}: a encosta do teste levanta o jardim (${top.toFixed(3)})`);
  const N = seeds.length * 4;
  console.log(`${id}: ${tris(near)} / ${tris(far)} triângulos, plantas ${verdes.map(tris).join(' / ')}, altura ${h.toFixed(3)}; casas por peça ${(homes / N).toFixed(2)} (antes ${(before / N).toFixed(2)}), sem casa ${((bare / N) * 100).toFixed(0)}%`);
}
ok(andou > 100, `o encaixe fluido deslocou os jardins medidos (${andou})`);
console.log(fails ? `jardins: ${fails} falhas` : 'jardins: tudo certo');
if (fails) process.exit(1);
