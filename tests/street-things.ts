// A feira e o que está parado na rua do passeio (`src/render/streetThings.ts`, `kits/feiraDaRua.ts`), em Node, sem GPU: toda forma dos nove
// temas (feira, coisas da mata, poços, pontes e árvores) cabe no teto, pisa no chão e fica no lugar da do mapa; toda banca tem mercadoria do lugar; o que está perto de quem anda aparece uma
// vez só, quadro a quadro, mesmo com a peça refeita ou as faixas juntadas no meio do passeio; e na volta a malha do mapa é a de antes.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { STREET_THINGS, feiraJob } from '../src/render/kits/feiraDaRua';
import { hasObra, obraJob } from '../src/render/kits/obrasDaRua';
import { miniTree } from '../src/render/kits/arvore';
import { Lib } from '../src/render/lib';
import { Pool } from '../src/render/pool';
import { PropLayer, type PropItem } from '../src/render/propLayer';
import { finish } from '../src/render/slices';
import { StreetThings } from '../src/render/streetThings';
import { THEMES, themeById } from '../src/themes/themes';

const lib = new Lib(), CEIL = 24_000, BUSH = 8_000, WORK = 28_000, TREE = 9_000;

// --- as formas
let works = 0, heavyWork: [string, number] = ['', 0], trees = 0, barks = 0;
let forms = 0, heavy: [string, number] = ['', 0];
const boxOf = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!; };
for (const theme of THEMES) {
  lib.applyTheme(theme);
  assert((theme.details?.wares?.length ?? 0) >= 4, `${theme.id}: banca sem mercadoria do lugar`);
  const attrs = Object.keys(lib.geo('animal')!.attributes).sort();
  for (const [key, versions] of STREET_THINGS) for (let v = 0; v < versions; v++) {
    const map = lib.geo(key);
    if (!map) continue;
    const at = `${theme.id}, ${key}, ${v}`, g = finish(feiraJob(key, { wood: theme.trunk, stone: theme.rock, wall: theme.houses[0].walls[0], roof: theme.houses[0].roofs[0], wares: theme.details?.wares }, v));
    const tris = g.attributes.position.count / 3, a = boxOf(g), b = boxOf(map), size = b.getSize(new THREE.Vector3());
    forms++;
    assert.deepEqual(Object.keys(g.attributes).sort(), attrs, `${at}: atributos diferentes dos das figuras pedem outro programa`);
    for (const [name, x] of Object.entries(g.attributes)) assert(x.array.every(Number.isFinite), `${at}: ${name} com número inválido`);
    assert(tris <= CEIL, `${at}: ${tris} triângulos`);
    if (tris > heavy[1]) heavy = [at, tris];
    assert(a.min.y < 0.004 && a.min.y > b.min.y - 0.03, `${at}: o pé em ${a.min.y.toFixed(4)}, no mapa ${b.min.y.toFixed(4)}`);
    // A banca e a tina do mapa são baixas para quem olha de pé: as da rua sobem. O resto fica do tamanho que tem.
    const up = a.max.y - b.max.y;
    assert(up < (/banca|tina/.test(key) ? 0.04 : 0.012) && up > -0.01, `${at}: ${a.max.y.toFixed(3)} de altura, no mapa ${b.max.y.toFixed(3)}`);
    for (const ax of ['x', 'z'] as const) assert(a.max[ax] < b.max[ax] + size[ax] * 0.1 + 0.012 && a.min[ax] > b.min[ax] - size[ax] * 0.1 - 0.012, `${at}: passa do tamanho do mapa em ${ax} (${a.min[ax].toFixed(3)} a ${a.max[ax].toFixed(3)}, no mapa ${b.min[ax].toFixed(3)} a ${b.max[ax].toFixed(3)})`);
    g.dispose();
  }
  // Poços, fontes e pontes: o que o tema tem no mapa tem de ter a forma de perto, no mesmo lugar.
  const colors = { wood: theme.trunk, stone: theme.rock, roof: theme.houses[0].roofs[0], bridge: theme.bridge, epoch: theme.epoch };
  for (const key of ['well', 'well:epoca', 'bridge']) {
    const map = lib.geo(key);
    assert.equal(hasObra(key, colors), !!map, `${theme.id}: ${key} ${map ? 'só tem a forma do mapa' : 'não existe no mapa'}`);
    if (!map) continue;
    const at = `${theme.id}, ${key}`, g = finish(obraJob(key, colors)), tris = g.attributes.position.count / 3, a = boxOf(g), b = boxOf(map);
    works++;
    assert.deepEqual(Object.keys(g.attributes).sort(), attrs, `${at}: atributos diferentes dos das figuras pedem outro programa`);
    for (const [name, x] of Object.entries(g.attributes)) assert(x.array.every(Number.isFinite), `${at}: ${name} com número inválido`);
    assert(tris <= WORK && tris > 3000, `${at}: ${tris} triângulos`);
    if (tris > heavyWork[1]) heavyWork = [at, tris];
    // O rolo de corda e o capim do pé saem um pouco da obra; o resto não.
    for (const ax of ['x', 'y', 'z'] as const) assert(Math.abs(a.max[ax] - b.max[ax]) < 0.022 && Math.abs(a.min[ax] - b.min[ax]) < 0.022, `${at}: muda de tamanho em ${ax} (${a.min[ax].toFixed(3)} a ${a.max[ax].toFixed(3)}, no mapa ${b.min[ax].toFixed(3)} a ${b.max[ax].toFixed(3)})`);
    g.dispose();
  }
  // As árvores: a mesma do mapa, com a casca em relevo e a folha solta.
  for (const key of new Set([...theme.forest, ...[theme.squareTree ?? [], theme.orchard ?? [], theme.hedgerows ?? []].flat()].flatMap((f) => (typeof f === 'object' && 'geo' in f ? [`tree:${f.geo}`] : [])))) {
    const map = lib.closeGeo(key) ?? lib.geo(key)!;
    // Outra árvore montada entre duas fatias (o mapa monta as dele no mesmo quadro) não pega a casca nem a estraga.
    const plain = JSON.stringify(miniTree('oak', theme.trunk, 0)!.map((p) => p.geo.getAttribute('position').count));
    for (const job = lib.treeJob(theme, key); !job.next().done;) assert.equal(JSON.stringify(miniTree('oak', theme.trunk, 0)!.map((p) => p.geo.getAttribute('position').count)), plain, `${theme.id}, ${key}: a casca vazou para a árvore do mapa`);
    const g = lib.streetGeos.get(key);
    assert(g, `${theme.id}, ${key}: sem forma de perto`);
    const tris = (g.index?.count ?? g.attributes.position.count) / 3, a = boxOf(g), b = boxOf(map), size = b.getSize(new THREE.Vector3());
    trees++;
    assert.deepEqual(Object.keys(g.attributes).sort(), Object.keys(map.attributes).sort(), `${theme.id}, ${key}: atributos diferentes pedem outro programa`);
    assert(tris <= TREE, `${theme.id}, ${key}: ${tris} triângulos`);
    const off = Math.max(...(['x', 'y', 'z'] as const).flatMap((ax) => [Math.abs(a.max[ax] - b.max[ax]) / size[ax], Math.abs(a.min[ax] - b.min[ax]) / size[ax]]));
    assert(off < 0.14, `${theme.id}, ${key}: muda ${(off * 100).toFixed(0)}% do tamanho`);
    const glow = g.getAttribute('glow').array;
    if (glow.some((x) => x < -20)) barks++;
    // A dum bifurca acima de 0,16: os braços também levam casca, não só o fuste.
    if (key === 'tree:doum') assert(glow.some((x, i) => x < -20 && g.getAttribute('position').getY(i) > 0.27), `${theme.id}: braço da palmeira-dum sem casca`);
  }
  lib.dropTrees();
  assert.equal(lib.streetGeos.size, 0, `${theme.id}: árvore de perto guardada depois da volta`);
  // A moita: a mesma do mapa, com folha miúda.
  finish(lib.bushJob(theme));
  const g = lib.closeGeo('bush')!, map = lib.geo('bush')!, a = boxOf(g), b = boxOf(map);
  assert.deepEqual(Object.keys(g.attributes).sort(), Object.keys(map.attributes).sort(), `${theme.id}: moita com outros atributos`);
  const tris = (g.index?.count ?? g.attributes.position.count) / 3;
  assert(tris <= BUSH && tris > 100, `${theme.id}: moita com ${tris} triângulos`);
  for (const ax of ['x', 'y', 'z'] as const) assert(Math.abs(a.max[ax] - b.max[ax]) < 0.02 && Math.abs(a.min[ax] - b.min[ax]) < 0.02, `${theme.id}: a moita muda de tamanho em ${ax}`);
}
assert(forms > 120, `só ${forms} formas`);
assert.equal(works, 9 + 2 + 8, `${works} poços, fontes e pontes: nove temas com poço, dois também com a fonte, oito com ponte`);
assert(barks > trees * 0.6, `só ${barks} de ${trees} árvores com casca`);

// --- o empréstimo
const holanda = themeById('holanda');
lib.applyTheme(holanda);
const root = new THREE.Group(), layers = [new PropLayer(lib.mats.prop, root), new PropLayer(lib.mats.prop, root)], pools = new Map<string, Pool>();
for (const key of ['rock', 'woodpile', 'well', 'bridge']) {
  const p = new Pool(lib.geo(key)!, lib.material(key), root, true, 16);
  p.tag = key;
  pools.set(`${key}@0,0`, p);
}
pools.set('bush@0,0', new Pool(lib.geo('bush')!, lib.material('bush'), root, true, 4));
let leafy = false;
const trees3 = { bark: false, closeDirty: false, wants: null as { key: string; d: number } | null };
const things = new StreetThings({ slices: { run: finish }, pools, lib, staticRoot: root, layers: () => layers, leafy: (on) => (leafy = on), trees: trees3 });
const kits = STREET_THINGS.map(([k]) => k).filter((k) => k.startsWith('prop:') && lib.geo(k)), color = new THREE.Color('#c04030');
const item = (key: string, x: number, z: number): PropItem => ({ key, geo: lib.geo(key)!, m: new THREE.Matrix4().makeRotationY(x * 3).setPosition(x, 0.1, z), color });
const tile = (n: number) => Array.from({ length: 5 }, (_, i) => item(i === 4 ? 'scarecrow' : kits[(n * 4 + i) % kits.length], (n % 5) * 0.5 - 1 + i * 0.09, Math.floor(n / 5) * 0.5 - 1)).filter((o) => o.geo);
for (let n = 0; n < 24; n++) layers[n & 1].set(n, tile(n));
for (let i = 0; i < 12; i++) for (const p of pools.values()) p.add(new THREE.Matrix4().makeRotationY(i).setPosition(i * 0.2 - 1, 0.1, 0.05), color);

/** Triângulos com área na malha de enfeites. */
const solid = (l: PropLayer) => {
  const g = l.mesh.geometry, idx = g.index!.array, v = g.getAttribute('position').array;
  let n = 0;
  for (let i = 0; i < g.drawRange.count; i += 3) {
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
    assert(a < v.length / 3 && b < v.length / 3 && c < v.length / 3, 'índice fora do buffer');
    if (a !== b || b !== c) n++;
  }
  return n;
};
const lotsOf = () => (root.children as THREE.InstancedMesh[]).filter((o) => o.isInstancedMesh && ![...pools.values()].some((p) => p.mesh === o));
/** Onde há alguma coisa agora: nos lotes de perto. */
const lent = () => lotsOf().flatMap((o) => { const out: string[] = []; for (let s = 0; s < o.count; s++) { const a = o.instanceMatrix.array.subarray(s * 16, s * 16 + 16); if (a[5]) out.push(`${a[12].toFixed(3)} ${a[14].toFixed(3)}`); } assert.equal(o.visible, out.length > 0, 'lote vazio desenhado'); assert(!o.count || o.instanceMatrix.array[o.count * 16 - 11], 'vaga vazia no fim do lote é desenhada à toa'); return out; });
/** Cada enfeite está na malha ou fora dela, nunca nos dois; e o que sai da malha é o que entrou nos lotes. */
const check = (at: string) => {
  const out: string[] = [];
  let kept = 0;
  for (const l of layers) {
    const all = (l.stats.tris as number), gone = [...l.street()].filter((p) => p.lent);
    const away = gone.reduce((n, p) => n + triOf(p.geo), 0);
    assert.equal(solid(l), all - away, `${at}: a malha do mapa não bate com o que foi emprestado`);
    kept += gone.length;
    out.push(...gone.map((p) => `${p.m[12].toFixed(3)} ${p.m[14].toFixed(3)}`));
  }
  for (const p of pools.values()) { const m = new Float32Array(16); for (let i = 0; i < p.count; i++) if (!p.matrixAt(i, m)[5]) out.push(hiddenAt(p, i)); }
  assert.deepEqual(lent().sort(), out.sort(), `${at}: cada coisa aparece uma vez só`);
  return kept;
};
const tri = new Map<THREE.BufferGeometry, number>();
const triOf = (g: THREE.BufferGeometry) => {
  if (!tri.has(g)) { const l = new PropLayer(lib.mats.prop, new THREE.Group()); l.set(1, [{ key: 'x', geo: g, m: new THREE.Matrix4(), color }]); tri.set(g, l.stats.tris as number); }
  return tri.get(g)!;
};
const places = new Map([...pools.values()].map((p) => [p, Array.from({ length: p.count }, (_, i) => { const m = p.matrixAt(i, new Float32Array(16)); return `${m[12].toFixed(3)} ${m[14].toFixed(3)}`; })]));
const hiddenAt = (p: Pool, i: number) => places.get(p)![i];
const settle = (x: number, z: number) => { for (let n = 0; n < 200; n++) { things.step(holanda, true, x, z); check(`quadro ${n}`); if (!things.dirty) break; } };
const bytes = () => [...layers.map((l) => [...l.mesh.geometry.index!.array.subarray(0, l.mesh.geometry.drawRange.count)]), ...[...pools.values()].map((p) => [...p.mesh.instanceMatrix.array])];

const before = bytes(), base = root.children.length;
things.step(holanda, false, 0, 0);
assert.equal(lotsOf().length, 0, 'no mapa nada é emprestado');
settle(0, 0);
assert(leafy, 'a moita de perto fica pronta');
assert(check('parado') > 12 && lent().length === 40, `${lent().length} emprestados, com o teto de 40`);
const vagas = () => new Map(lotsOf().flatMap((o) => Array.from({ length: o.count }, (_, s): [string, string] => [`${o.instanceMatrix.array[s * 16 + 12].toFixed(3)} ${o.instanceMatrix.array[s * 16 + 14].toFixed(3)} ${o.id}`, `${s}`])));
const was = vagas();
for (let x = 0; x < 0.6; x += 0.05) things.step(holanda, true, x, 0), check(`passo ${x.toFixed(2)}`);
for (const [k, s] of vagas()) if (was.has(k) && !k.startsWith('0.000 0.000')) assert.equal(s, was.get(k), 'a vaga mudou com a coisa ainda perto');

things.step(holanda, false, 0, 0);
assert.deepEqual(bytes(), before, 'na volta a malha e os lotes do mapa são os de antes');

// A peça refeita no meio do passeio (a encosta mudou): o que era dela volta à malha nova e é emprestado de novo.
settle(0, 0);
layers[0].set(12, tile(12).slice(0, 2));
layers[0].flush();
settle(0, 0);
// Peças que saem até as faixas serem juntadas, com coisas emprestadas.
const packs = layers[0].stats.compactions as number;
for (const n of [0, 2, 4, 6, 16, 18, 20]) layers[0].set(n, []), things.step(holanda, true, 0, 0), check(`peça ${n} fora`);
assert((layers[0].stats.compactions as number) > packs, 'o teste não chegou a juntar as faixas');
settle(0, 0);
// O lote do mapa troca de forma e reescreve uma pedra emprestada.
const rock = pools.get('rock@0,0')!;
rock.retarget(lib.farGeo('rock')!);
settle(0, 0);
rock.set(5, new THREE.Matrix4().makeRotationY(5).setPosition(0, 0.2, 0.05), color);
assert(rock.matrixAt(5, new Float32Array(16))[5] > 0, 'a pedra reescrita volta ao lote antes');
settle(0, 0);
rock.set(5, new THREE.Matrix4().makeRotationY(5).setPosition(0, 0.1, 0.05), color);
for (const n of [0, 2, 4, 6, 12, 16, 18, 20]) layers[0].set(n, tile(n));
settle(0, 0);

// O mapa tem peça a refazer no meio do passeio: tudo volta num quadro, e as formas prontas esperam.
const ready = things.stats().forms.length;
things.restore();
check('pausa');
assert.deepEqual([lent().length, things.stats().forms.length], [0, ready]);
things.step(holanda, true, 0, 0);
assert(check('depois da pausa') > 12, 'a volta da pausa não remonta nada');

things.step(holanda, false, 0, 0);
check('de volta');
assert.equal(lent().length, 0);
assert.equal(root.children.length, base, 'os lotes de perto saem da cena');
assert.deepEqual([things.stats().forms, leafy], [[], false], 'no mapa as formas não ocupam memória e a moita é a de sempre');
assert.equal(lib.closeGeo('bush'), null, 'a moita de perto ficou guardada no mapa');

// Outra paisagem: nada da anterior fica.
settle(0, 0);
const egito = themeById('egito');
lib.applyTheme(egito);
things.step(egito, true, 50, 50);
assert.equal(things.stats().forms.length, 0, 'a forma do tema de antes ficou guardada');
console.log(`a feira e o que está parado na rua: ${forms} formas nos nove temas, a mais pesada ${heavy[0]} com ${heavy[1]} triângulos; ${works} poços e pontes, a mais pesada ${heavyWork[0]} com ${heavyWork[1]}; ${trees} árvores, ${barks} com casca; empréstimo, peça refeita e volta certos`);
