import { baseCrowns, setCrowns } from '../src/render/crowns';
// Vegetação dos temas (estudo em docs/propostas/vegetacao/): a mata de cada tema precisa ser reconhecível pela SILHUETA, não só
// pela cor. Confere, sem GPU: (1) cada árvore de cada tema monta, tem folhagem que a cor da instância tinge, fica de pé na origem e
// cabe no orçamento de triângulos, de perto e na versão leve de longe; (2) nenhum par de temas tem a maior parte da mata feita das
// mesmas formas; (3) cada tema tem uma forma de árvore que nenhum outro usa, com peso para aparecer; (4) cada árvore de miniatura
// (kits/arvore.ts) monta nos três níveis de detalhe, cabe no teto de cada um e põe as massas no mesmo lugar nos três; (5) a árvore
// anciã de cada paisagem (kits/ancias.ts, segredo da mata) monta, fica de pé, tem copa tingida e sai maior que a mata em volta.
import * as THREE from 'three/webgpu';
import { miniTree, type Lod } from '../src/render/kits/arvore';
import { bushParts, FLORA_GEOS, floraParts } from '../src/render/kits/flora';
import { ANCIA_KITS, ANCIA_LEAF } from '../src/render/kits/ancias';
import type { TreeGeo } from '../src/themes/types';
import { Lib } from '../src/render/lib';
import { LEAF_MARK, leafTint } from '../src/render/materials';
import { THEMES } from '../src/themes/themes';

/** Triângulos de uma árvore de perto e de longe: a mata tem dezenas por peça (a mediana dos kits do jogo é ~100). */
const MAX_NEAR = 260;
const MAX_FAR = 110;
/** Árvore de miniatura, por nível de detalhe (0 = de perto, só com a câmera a menos de `TREE_CLOSE`; 1 = vista de jogo; 2 = de longe). */
const MAX_MINI: Record<Lod, number> = { 0: 900, 1: MAX_NEAR, 2: MAX_FAR };
/** As formas de árvore de antes do estudo (as de `FloraGeo` vêm de `FLORA_GEOS`): a lista de quem pode ter miniatura. */
const CLASSIC: TreeGeo[] = ['conifer', 'round', 'atlantic', 'blossom', 'palm', 'crystal', 'cypress', 'puff', 'spire', 'olive', 'oak', 'birch', 'cactus', 'bamboo', 'araucaria', 'willow', 'umbrella', 'waxpalm', 'poplar', 'niwaki'];
/** Altura máxima de uma árvore, na medida do kit (a conífera tem 0,47; o sugi, a mais alta, 0,62). */
const MAX_HEIGHT = 0.7;
/** Parte da mata (0 a 1) que dois temas podem ter nas mesmas formas. Era 0,67 entre o Inverno e Chamonix. */
const MAX_SHARED = 0.4;
/** Peso mínimo, na mata do tema, das formas que só ele usa. */
const MIN_OWN = 0.15;
/** Temas ainda sem árvore própria, com o motivo (some da lista quando o tema ganhar a sua). */
const OWN_PENDING: Record<string, string> = {};

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};
const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;

// Duas caixas podem se sobrepor apesar do vão entre um galho e a copa.
// Para estas folhosas, cada massa principal precisa tocar madeira ou outra
// massa apoiada. Testa as arestas contra as faces dos dois lados.
function checkSupport(name: string, parts: ReturnType<typeof floraParts>) {
  const meshes = parts.map(({ geo, tint }) => {
    const vertex = (i: number) => new THREE.Vector3().fromBufferAttribute(geo.attributes.position, geo.index?.getX(i) ?? i);
    const faces = Array.from({ length: tris(geo) }, (_, i) => new THREE.Triangle(vertex(i*3), vertex(i*3+1), vertex(i*3+2)));
    return { leaf: (tint ?? 0) > 0.5, box: new THREE.Box3().setFromBufferAttribute(geo.attributes.position as THREE.BufferAttribute), faces };
  });
  const ray = new THREE.Ray(), hit = new THREE.Vector3();
  function crosses(a: THREE.Triangle[], b: THREE.Triangle[]) {
    return a.some(({a, b: v, c}) => [[a,v], [v,c], [c,a]].some(([p,q]) => {
      ray.origin.copy(p);
      ray.direction.subVectors(q,p).normalize();
      return b.some(t => ray.intersectTriangle(t.a,t.b,t.c,false,hit) && p.distanceToSquared(hit) <= p.distanceToSquared(q) + 1e-12);
    }));
  }
  const supported = new Set(meshes.filter(m => !m.leaf));
  for (const base of supported) {
    for (const m of meshes) {
      if (supported.has(m) || !m.box.intersectsBox(base.box)) continue;
      if (crosses(m.faces,base.faces) || crosses(base.faces,m.faces)) supported.add(m);
    }
  }
  for (const [i,m] of meshes.entries()) {
    ok(supported.has(m), `${name}: massa ${i} da copa sem contato com o restante da árvore`);
  }
}

for (const geo of ['elm', 'plane'] as const) for (const far of [false, true]) {
  checkSupport(`${geo} clássico, longe=${far}`, floraParts(geo, '#5a4232', far));
}

const lib = new Lib();
let kits = 0, worst = 0, worstKey = '';
const mix = new Map<string, Map<string, number>>();
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const total = theme.forest.reduce((s, f) => s + f.weight, 0);
  const shapes = new Map<string, number>();
  for (const f of theme.forest) shapes.set(f.geo, (shapes.get(f.geo) ?? 0) + f.weight / total);
  mix.set(theme.id, shapes);
  ok(Math.abs(total - 1) < 0.011, `${theme.id}: os pesos da mata somam ${total.toFixed(3)}, não 1`);
  for (const geo of shapes.keys()) {
    const key = `tree:${geo}`, near = lib.geo(key), far = lib.farGeo(key);
    ok(!!near && !!far, `${theme.id}: ${key} sem geometria de perto ou de longe`);
    if (!near || !far) continue;
    kits++;
    const n = tris(near), f = tris(far);
    const close = lib.closeGeo(key);
    if (close) ok(tris(close) <= MAX_MINI[0] && tris(close) >= n, `${theme.id}: ${key} tem ${tris(close)} triângulos na versão de perto (teto ${MAX_MINI[0]}, e nunca menos que os ${n} da vista de jogo)`);
    if (n > worst) (worst = n), (worstKey = `${theme.id} ${key}`);
    ok(n <= MAX_NEAR, `${theme.id}: ${key} tem ${n} triângulos de perto (teto ${MAX_NEAR})`);
    ok(f <= MAX_FAR && f <= n, `${theme.id}: ${key} tem ${f} triângulos de longe (teto ${MAX_FAR}, e nunca mais que os ${n} de perto)`);
    for (const [name, g] of [['perto', near], ['longe', far]] as const) {
      g.computeBoundingBox();
      const b = g.boundingBox!;
      ok(b.min.y > -0.012 && b.min.y < 0.2, `${theme.id}: ${key} (${name}) não tem o pé no chão (y de ${b.min.y.toFixed(3)})`);
      ok(b.max.y <= MAX_HEIGHT, `${theme.id}: ${key} (${name}) tem ${b.max.y.toFixed(2)} de altura (teto ${MAX_HEIGHT})`);
      ok(Math.max(Math.abs(b.min.x), b.max.x, Math.abs(b.min.z), b.max.z) < 0.26, `${theme.id}: ${key} (${name}) sai do lugar da árvore no plano`);
      const tint = g.attributes.tint;
      let tinted = 0;
      for (let i = 0; i < tint.count; i++) if (tint.getX(i) > 0.5) tinted++;
      ok(tinted > 0, `${theme.id}: ${key} (${name}) não tem folhagem tingida pela cor da instância`);
      ok(!!g.attributes.vol, `${theme.id}: ${key} (${name}) sem o atributo de volume da copa (vento)`);
    }
  }
  for (const f of theme.forest) for (const c of f.colors) ok(/^#[0-9a-f]{6}$/i.test(c), `${theme.id}: cor de copa inválida "${c}"`);
  // Tema que vive na primavera já escolhe as cores dela: a tinta padrão da estação por cima puxava a copa verde para o rosa-pálido
  // (no Oriente o bambu e a azaleia saíam cinza e o salgueiro, creme).
  if (theme.season === 0) ok(!!theme.seasonLook?.[0] && !theme.seasonLook[0].std, `${theme.id}: travado na primavera sem \`seasonLook[0]\`: a tinta padrão desbota a mata`);
  // As árvores de fora da mata (fileira, praça e pomar) também precisam do lote: sem a geometria registrada, a árvore some em silêncio.
  for (const f of [...(theme.hedgerows ?? []), ...(theme.squareTree ? [theme.squareTree] : []), ...(theme.orchard ? [theme.orchard] : [])]) {
    ok(!!lib.geo(`tree:${f.geo}`) && !!lib.farGeo(`tree:${f.geo}`), `${theme.id}: tree:${f.geo}, fora da mata, sem geometria de perto ou de longe`);
    for (const c of f.colors) ok(/^#[0-9a-f]{6}$/i.test(c), `${theme.id}: cor de copa inválida "${c}" em tree:${f.geo}`);
  }
  // As árvores que sobem a encosta (`relief.slopeTrees`) são da mata do tema, e as de antes (`floraBefore.slopeTrees`) da mata de
  // antes: uma espécie fora da lista da mata é ignorada em silêncio, e a encosta ficaria com a mata inteira ou com uma espécie só.
  const forestNow = new Set(theme.forest.map((f) => f.geo)), forestWas = new Set((theme.floraBefore?.forest ?? theme.forest).map((f) => f.geo));
  for (const g of theme.relief?.slopeTrees ?? []) ok(forestNow.has(g), `${theme.id}: a árvore de encosta "${g}" não está na mata do tema`);
  for (const g of theme.floraBefore?.slopeTrees ?? theme.relief?.slopeTrees ?? []) ok(forestWas.has(g), `${theme.id}: a árvore de encosta de antes "${g}" não está na mata de antes`);
  if (theme.floraBefore?.slopeTrees) ok(!!theme.relief, `${theme.id}: floraBefore.slopeTrees num tema sem relevo`);
}

// (1b) As formas de `kits/flora.ts` que ainda não estão na mata de nenhum tema (as dos temas que vão entrar) montam e cabem no
// mesmo orçamento: quem as ligar a um tema não descobre o peso depois.
let loose = 0;
for (const geo of FLORA_GEOS) {
  if ([...mix.values()].some((m) => m.has(geo))) continue;
  loose++;
  for (const far of [false, true]) {
    const parts = floraParts(geo, '#5a4232', far);
    const n = parts.reduce((s, p) => s + tris(p.geo), 0), cap = far ? MAX_FAR : MAX_NEAR;
    ok(n <= cap, `tree:${geo} (${far ? 'longe' : 'perto'}, fora de tema) tem ${n} triângulos (teto ${cap})`);
    ok(parts.some((p) => (p.tint ?? 0) > 0.5), `tree:${geo} (fora de tema) não tem folhagem tingida pela cor da instância`);
    const box = new THREE.Box3();
    for (const p of parts) box.union(p.geo.computeBoundingBox() ?? p.geo.boundingBox!);
    ok(box.min.y > -0.012 && box.min.y < 0.2 && box.max.y <= MAX_HEIGHT, `tree:${geo} (${far ? 'longe' : 'perto'}, fora de tema) vai de ${box.min.y.toFixed(3)} a ${box.max.y.toFixed(2)} de altura`);
    ok(Math.max(Math.abs(box.min.x), box.max.x, Math.abs(box.min.z), box.max.z) < 0.26, `tree:${geo} (${far ? 'longe' : 'perto'}, fora de tema) sai do lugar da árvore no plano`);
  }
}

// (2) Formas em comum entre cada par de temas: a soma, forma a forma, do menor dos dois pesos.
const ids = [...mix.keys()];
let top = 0, topPair = '';
for (let i = 0; i < ids.length; i++) {
  for (let j = i + 1; j < ids.length; j++) {
    let shared = 0;
    for (const [geo, w] of mix.get(ids[i])!) shared += Math.min(w, mix.get(ids[j])!.get(geo) ?? 0);
    if (shared > top) (top = shared), (topPair = `${ids[i]} e ${ids[j]}`);
    ok(shared <= MAX_SHARED + 1e-9, `${ids[i]} e ${ids[j]} têm ${Math.round(shared * 100)}% da mata nas mesmas formas de árvore (teto ${MAX_SHARED * 100}%)`);
  }
}

// (3) A árvore que só o tema tem.
for (const id of ids) {
  let own = 0;
  const names: string[] = [];
  for (const [geo, w] of mix.get(id)!) {
    if (ids.some((o) => o !== id && mix.get(o)!.has(geo))) continue;
    own += w;
    names.push(geo);
  }
  if (OWN_PENDING[id]) {
    ok(own < MIN_OWN, `${id} já tem árvore própria (${names.join(', ')}): tire-o de OWN_PENDING`);
    continue;
  }
  ok(own >= MIN_OWN - 1e-9, `${id}: só ${Math.round(own * 100)}% da mata é de formas que nenhum outro tema usa (mínimo ${MIN_OWN * 100}%)${names.length ? `: ${names.join(', ')}` : ''}`);
}

// (4) Árvores de miniatura: toda espécie que tem uma a tem nos três níveis, dentro do teto, com a folhagem tingida, o pé no chão e
// as massas no mesmo lugar (a copa, medida pela caixa das partes tingidas, não pode pular na troca de nível).
let minis = 0, miniWorst = 0, miniWorstKey = '';
const miniBox = (parts: NonNullable<ReturnType<typeof miniTree>>, leaf: boolean) => {
  const box = new THREE.Box3();
  for (const p of parts) if (!leaf || (p.tint ?? 0) > 0.5) box.union(p.geo.computeBoundingBox() ?? p.geo.boundingBox!);
  return box;
};
for (const geo of new Set<TreeGeo>([...CLASSIC, ...FLORA_GEOS])) {
  const lods = ([0, 1, 2] as const).map((l) => miniTree(geo, '#5a4232', l));
  if (lods.every((l) => !l)) continue;
  ok(lods.every((l) => !!l), `tree:${geo}: a miniatura falta em algum nível de detalhe (tem de existir nos três)`);
  if (!lods.every((l) => !!l)) continue;
  minis++;
  const count = lods.map((l) => l!.reduce((s, p) => s + tris(p.geo), 0));
  if (count[0] > miniWorst) (miniWorst = count[0]), (miniWorstKey = geo);
  ok(count[0] >= count[1] && count[1] >= count[2], `tree:${geo}: os níveis têm ${count.join(' / ')} triângulos (tem de cair do 0 para o 2)`);
  const leaf0 = miniBox(lods[0]!, true), c0 = leaf0.getCenter(new THREE.Vector3()), s0 = leaf0.getSize(new THREE.Vector3());
  ([0, 1, 2] as const).forEach((l) => {
    const parts = lods[l]!;
    if (geo === 'elm' || geo === 'plane' || (l === 2 && ['oak','round','puff'].includes(geo))) {
      checkSupport(`${geo}, nível ${l}`, parts);
    }
    ok(count[l] <= MAX_MINI[l], `tree:${geo} (nível ${l}) tem ${count[l]} triângulos (teto ${MAX_MINI[l]})`);
    ok(parts.some((p) => (p.tint ?? 0) > 0.5), `tree:${geo} (nível ${l}) não tem folhagem tingida pela cor da instância`);
    const box = miniBox(parts, false);
    ok(box.min.y > -0.012 && box.min.y < 0.2 && box.max.y <= MAX_HEIGHT, `tree:${geo} (nível ${l}) vai de ${box.min.y.toFixed(3)} a ${box.max.y.toFixed(2)} de altura (teto ${MAX_HEIGHT})`);
    ok(Math.max(Math.abs(box.min.x), box.max.x, Math.abs(box.min.z), box.max.z) < 0.26, `tree:${geo} (nível ${l}) sai do lugar da árvore no plano`);
    for (const p of parts) {
      const a = p.geo.attributes.position.array as Float32Array;
      ok(a.every((v) => Number.isFinite(v)), `tree:${geo} (nível ${l}) tem vértice sem número`);
    }
    if (l === 0) return;
    const leaf = miniBox(parts, true), c = leaf.getCenter(new THREE.Vector3()), sz = leaf.getSize(new THREE.Vector3());
    ok(c.distanceTo(c0) < 0.045, `tree:${geo}: a copa do nível ${l} está a ${c.distanceTo(c0).toFixed(3)} da do nível 0 (as massas têm de ficar no lugar)`);
    for (const ax of ['x', 'y', 'z'] as const) ok(sz[ax] > s0[ax] * 0.68 && sz[ax] < s0[ax] * 1.3, `tree:${geo}: a copa do nível ${l} mede ${sz[ax].toFixed(3)} em ${ax}, e a do nível 0 mede ${s0[ax].toFixed(3)}`);
  });
}

// Árvores anciãs: kit esculpido de segredo, um por paisagem, posto na mata pelo efeito `kit` do ovo (com `scale` e `size`). Não têm
// versão leve nem níveis de detalhe (aparecem uma vez por partida), então o que se confere é o kit inteiro, na escala do ovo.
/** Triângulos de uma árvore anciã: os kits de segredo esculpidos vão de 1,3 a 6 mil. */
const MAX_ANCIA = 6000;
/** Altura mínima de uma anciã já na escala do ovo: tem de passar da mata em volta (as árvores comuns chegam a ~0,5). */
const ANCIA_TALL = 0.5;
/** Raio máximo no plano, na escala do ovo: a peça tem ~1 do centro à borda, e o kit encolhe se não couber (`size`). */
const ANCIA_WIDE = 0.7;
const anciaUse = new Map<string, string[]>();
for (const theme of THEMES) {
  lib.applyTheme(theme);
  for (const e of theme.eggs ?? []) for (const x of e.effect) {
    if (x.kind !== 'kit' || !(ANCIA_KITS as readonly string[]).includes(x.kit)) continue;
    anciaUse.set(theme.id, [...(anciaUse.get(theme.id) ?? []), x.kit]);
    const key = `egg:${x.kit}`, g = lib.geo(key);
    ok(!!g, `${theme.id}: ${key} sem geometria`);
    if (!g) continue;
    ok(x.where === 'floresta' && !!x.size, `${theme.id}: ${key} sem o lugar na mata (where) ou sem o raio de chão (size)`);
    ok(tris(g) <= MAX_ANCIA, `${theme.id}: ${key} tem ${tris(g)} triângulos (teto ${MAX_ANCIA})`);
    const a = g.attributes.position.array as Float32Array;
    ok(a.every((v) => Number.isFinite(v)), `${theme.id}: ${key} tem vértice sem número`);
    g.computeBoundingBox();
    const b = g.boundingBox!, sc = x.scale ?? 1, wide = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * sc;
    ok(b.min.y > -0.04 && b.min.y < 0.005, `${theme.id}: ${key} não tem o pé no chão (y de ${b.min.y.toFixed(3)})`);
    ok(b.max.y * sc >= ANCIA_TALL, `${theme.id}: ${key} tem ${(b.max.y * sc).toFixed(2)} de altura na escala do ovo (mínimo ${ANCIA_TALL}: tem de passar da mata)`);
    ok(wide <= ANCIA_WIDE, `${theme.id}: ${key} abre ${wide.toFixed(2)} no plano na escala do ovo (teto ${ANCIA_WIDE})`);
    // O freixo do Inverno é nu e vem sem cor no ovo; quem dá a cor precisa de copa que a receba, senão a cor some em silêncio.
    if (!x.color) continue;
    const tint = g.attributes.tint;
    let tinted = 0;
    for (let i = 0; i < tint.count; i++) if (tint.getX(i) > 0.5) tinted++;
    ok(tinted > 0, `${theme.id}: ${key} não tem folhagem tingida pela cor do ovo (${x.color})`);
    // A copa vai no material da mata (`ANCIA_LEAF`), que lê a altura e o raio de `vol`: sem ele a árvore sairia sem sombra nem vento.
    const kit = x.kit as (typeof ANCIA_KITS)[number];
    ok(!!ANCIA_LEAF[kit] && !!g.attributes.vol, `${theme.id}: ${key} com copa fora do material da mata (ANCIA_LEAF e vol)`);
  }
}
for (const [id, list] of anciaUse) ok(list.length === 1, `${id}: ${list.length} árvores anciãs (uma por paisagem)`);
for (const k of ANCIA_KITS) ok([...anciaUse.values()].some((l) => l.includes(k)), `egg:${k} não é usada por tema nenhum`);
// ----- a folha da copa tem a luz da massa em que nasce -----
// Folha com a normal da própria face acende sozinha e a copa vira papel picado de perto (auditoria de 22/12/2026): os três vértices têm
// a mesma normal, que aponta para fora do tufo. E só a massa de copa leva a marca (`tint` 0,99) com que o material pinta a folhagem.
{
  const lib = new Lib();
  let leaves = 0;
  for (const geo of ['round', 'oak', 'puff'] as const) for (const p of miniTree(geo, '#5a4232', 0)!) {
    const n = p.geo.getAttribute('nrm'), pos = p.geo.getAttribute('position');
    if (!n) continue;
    const mid = new THREE.Box3().setFromBufferAttribute(pos as THREE.BufferAttribute).getCenter(new THREE.Vector3()), v = new THREE.Vector3(), m = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 3) {
      const same = [1, 2].every((k) => n.getX(i) === n.getX(i + k) && n.getY(i) === n.getY(i + k) && n.getZ(i) === n.getZ(i + k));
      if (!same) continue;
      leaves++;
      ok(m.fromBufferAttribute(n as THREE.BufferAttribute, i).dot(v.fromBufferAttribute(pos as THREE.BufferAttribute, i).sub(mid)) > 0, `${geo}: folha com a normal para dentro da copa`);
    }
  }
  ok(leaves > 100, `folhas com a luz da massa: ${leaves}`);
  const marked = (theme: string, geo: string) => {
    lib.applyTheme(THEMES.find((t) => t.id === theme)!);
    return (lib.closeGeo(`tree:${geo}`)!.getAttribute('tint').array as Float32Array).some((t) => t > 0.95 && t < 0.995);
  };
  // A mesma conta do material, com a folga que a interpolação pede: décimo inteiro nunca liga a pincelada, a massa de copa sempre liga.
  const paints = (t: number) => Math.abs(t * 10 - Math.floor(t * 10) - LEAF_MARK.at) <= LEAF_MARK.half;
  for (let k = 0; k <= 10; k++) for (const e of [-1e-4, -1e-6, 0, 1e-6, 1e-4]) {
    ok(!paints(k / 10 + e), `tint ${k / 10 + e}: a pincelada de copa liga fora da massa`);
    if (k) ok(paints(leafTint(k / 10) + e), `tint ${leafTint(k / 10) + e}: a massa de copa ficou sem a pincelada`);
  }
  // Na moita girada a normal da massa gira junto: em média ela acompanha a normal das próprias faces, em toda massa.
  let bushes = 0, least = 1;
  for (const geo of ['round', 'cushion', 'tufts', 'bloom', 'thorn', 'sumac', 'rosette'] as const) for (const p of bushParts(geo, false)) {
    const n = p.geo.getAttribute('nrm') as THREE.BufferAttribute | undefined, pos = p.geo.getAttribute('position') as THREE.BufferAttribute;
    if (!n) continue;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3();
    let sum = 0, area = 0;
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i);
      b.fromBufferAttribute(pos, i + 1).sub(a);
      c.fromBufferAttribute(pos, i + 2).sub(a);
      b.cross(c);
      sum += b.dot(m.fromBufferAttribute(n, i));
      area += b.length();
    }
    bushes++;
    least = Math.min(least, sum / area);
  }
  ok(bushes > 8 && least > 0.6, `moita: a normal da massa não acompanha o giro (${bushes} massas, a pior com ${least.toFixed(2)})`);
  ok(marked('holanda', 'oak') && !marked('egito', 'palm') && !marked('inverno', 'conifer'), 'a pincelada de folhagem é só da massa de copa, não da fronde nem da agulha');
}

console.log(`flora: ${anciaUse.size} árvores anciãs, uma por paisagem`);

console.log(`flora: ${minis} árvores de miniatura; a mais pesada de perto tem ${miniWorst} triângulos (${miniWorstKey})`);
console.log(`flora: ${ids.length} temas, ${kits} árvores e ${loose} formas à espera de tema; a mais pesada tem ${worst} triângulos (${worstKey}); o par mais parecido é ${topPair}, com ${Math.round(top * 100)}% das formas em comum`);
if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}

// A volta ao desenho anterior só aceita a chave explícita.
setCrowns('base');
if (!baseCrowns) throw Error('Perfil anterior de copas indisponível');
setCrowns('desconhecido');
if (baseCrowns) throw Error('Perfil inválido trocou as copas');
