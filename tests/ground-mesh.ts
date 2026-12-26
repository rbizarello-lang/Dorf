// Chão compacto (O1, `src/render/groundMesh.ts`): soldar os vértices e passar cor e pesos a 16 bits não pode mudar o chão.
// O oráculo é próprio: desfaz o índice e compara com os triângulos soltos do `buildTile`, vértice a vértice, e confere com um conjunto
// de chaves de texto (outra conta, sem a tabela de dispersão) que a soldagem não deixou repetido nem juntou vértices diferentes.
import { Frustum, Matrix4, Object3D, OrthographicCamera, Vector3 } from 'three/webgpu';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { GROUND_COLOR_RANGE, groundClip, groundGeometry, packGround, PADDY_A, PADDY_STAGE, ROW_SPAN, TULIP_OFF, TULIP_TOP, weldGround } from '../src/render/groundMesh';
import { buildTile } from '../src/render/tileBuilder';
import { CROP_LAYOUT } from '../src/render/lib';
import { Chunk, DRAW_ORDER, type WaterRange } from '../src/render/chunk';
import { makeGroundMaterial, makeWaterMaterial } from '../src/render/materials';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    if (fails <= 20) console.error('FALHOU:', msg);
  }
};

const rng = mulberry32(2026);
const TERRAINS = [T.Grass, T.Forest, T.Field, T.Village, T.Grass, T.Forest];
let tiles = 0, loose = 0, unique = 0, worst = 0;
const Q = 65535;

for (const theme of THEMES) {
  for (let i = 0; i < 24; i++) {
    const edges = Array.from({ length: 6 }, () => TERRAINS[Math.floor(rng() * 6)]);
    if (i % 4 === 0) edges[1] = edges[4] = T.Water;
    if (i % 6 === 1) edges[0] = edges[3] = T.Rail;
    if (i % 5 === 2) edges[2] = T.Village;
    const own = i % 3;
    const b = buildTile(edges, 500 + i * 7919, theme, { detail: 0.4, houses: [], levels: i % 2 ? { own, nb: [own, Math.max(0, own - 1), own, own, Math.min(2, own + 1), own] } : undefined });
    const n = b.pos.length / 3;
    const name = `${theme.id} peça ${i}`;
    const w = weldGround(b);
    ok(w.n === n, `${name}: um índice por vértice solto`);
    ok(w.unique > 0 && w.unique <= n, `${name}: únicos entre 1 e ${n}`);

    // Chave de texto de cada vértice solto: o que é igual tem de cair no mesmo único, e o que é diferente, em únicos diferentes.
    // O -0 conta como diferente do 0 (a soldagem compara os bits), então a chave o escreve à parte.
    const f = (x: number) => (Object.is(x, -0) ? '-0' : String(x));
    const key = (v: number) => [b.pos[v * 3], b.pos[v * 3 + 1], b.pos[v * 3 + 2], b.col[v * 3], b.col[v * 3 + 1], b.col[v * 3 + 2], b.splat[v * 4], b.splat[v * 4 + 1], b.splat[v * 4 + 2], b.splat[v * 4 + 3]].map(f).join(',');
    const byKey = new Map<string, number>();
    const seenUnique = new Set<number>();
    let wrong = 0;
    for (let v = 0; v < n; v++) {
      const k = key(v), u = w.remap[v];
      const prev = byKey.get(k);
      if (prev === undefined) {
        if (seenUnique.has(u)) wrong++;
        byKey.set(k, u);
        seenUnique.add(u);
      } else if (prev !== u) wrong++;
    }
    ok(wrong === 0, `${name}: ${wrong} vértices soldados errado`);
    ok(w.unique === byKey.size, `${name}: ${w.unique} únicos para ${byKey.size} distintos`);

    // Ida e volta pela geometria: posição exata, cor e pesos a meio passo de 16 bits.
    const g = groundGeometry(b);
    const pos = g.getAttribute('position'), col = g.getAttribute('color'), spl = g.getAttribute('splat'), idx = g.getIndex()!;
    ok(idx.count === n && pos.count === w.unique, `${name}: tamanhos da geometria`);
    ok(col.itemSize === 4 && spl.itemSize === 4 && col.normalized && spl.normalized, `${name}: cor e pesos em 4 × 16 bits normalizados`);
    // O alfa é a floração das faixas de tulipa: cheio sem faixa, `TULIP_OFF` na lavoura fora da faixa, estágio ÷ 3 × `TULIP_TOP` na faixa;
    // o arrozal alagado (`PADDY_STAGE`, `Theme.paddyFields`) leva `PADDY_A`. Com `Theme.fieldRows`, a distância através das fileiras.
    const st = b.tulipStage;
    const alpha = st === undefined ? 1 : st === PADDY_STAGE ? PADDY_A : st < 0 ? TULIP_OFF : (Math.max(0, Math.min(3, st)) / 3) * TULIP_TOP;
    const across = b.rowAcross;
    ok(!across === !(theme.fieldRows && edges.includes(T.Field)), `${name}: fileiras do chão só na peça de lavoura do tema que as pede`);
    let bad = 0;
    for (let v = 0; v < n; v++) {
      const u = idx.getX(v);
      if (pos.getX(u) !== b.pos[v * 3] || pos.getY(u) !== b.pos[v * 3 + 1] || pos.getZ(u) !== b.pos[v * 3 + 2]) bad++;
      for (let c = 0; c < 3; c++) if (Math.abs(col.getComponent(u, c) * GROUND_COLOR_RANGE - b.col[v * 3 + c]) > (0.5 * GROUND_COLOR_RANGE) / Q + 1e-9) bad++;
      for (let c = 0; c < 4; c++) if (Math.abs(spl.getComponent(u, c) - b.splat[v * 4 + c]) > 0.5 / Q + 1e-9) bad++;
      const want = across ? 0.5 + (b.pos[v * 3] * across[0] + b.pos[v * 3 + 2] * across[1]) / ROW_SPAN : alpha;
      if (Math.abs(col.getComponent(u, 3) - want) > 0.5 / Q + 1e-9) bad++;
    }
    ok(bad === 0, `${name}: ${bad} valores diferentes depois de desfazer o índice`);
    g.dispose();

    // `packGround` num vetor maior, fora do começo: escreve só a faixa dele.
    const c16 = new Uint16Array((w.unique + 4) * 4).fill(7), s16 = new Uint16Array((w.unique + 4) * 4).fill(7);
    packGround(b, w, c16, s16, 2);
    ok(c16[0] === 7 && c16[7] === 7 && c16[(w.unique + 2) * 4] === 7 && s16[7] === 7 && s16[(w.unique + 2) * 4] === 7, `${name}: packGround escreveu fora da faixa`);

    tiles++;
    loose += n;
    unique += w.unique;
    worst = Math.max(worst, w.unique / n);
  }
}
ok(groundClip.n === 0, `${groundClip.n} valores de cor acima de ${GROUND_COLOR_RANGE} ou de peso fora de 0 a 1 (a compactação os cortaria)`);
ok(unique / loose < 0.6, `a soldagem deixou ${((unique / loose) * 100).toFixed(0)}% dos vértices: o chão deixou de repetir vértices?`);

// As fileiras pintadas no chão (`Theme.fieldRows`) correm no rumo das plantas. O oráculo não usa o ângulo do `buildTile`: procura, entre
// 180 rumos, aquele em que as plantas próximas ficam a um número inteiro de fileiras umas das outras.
{
  let seen = 0;
  for (const theme of THEMES.filter((t) => t.fieldRows)) {
    ok(!theme.tulipFields && !theme.paddyFields && !theme.iceFields, `${theme.id}: fieldRows divide o alfa com as faixas, o arrozal e o gelo`);
    for (let i = 0; i < 3; i++) {
      const b = buildTile([T.Field, T.Field, T.Field, T.Field, T.Field, T.Field], 77 + i * 4001, theme, { detail: 1, houses: [] });
      const plants = b.decos.filter((d) => d.key.startsWith('crop:'));
      const gap = CROP_LAYOUT[plants[0].key.replace(/^crop:|~$/g, '') as keyof typeof CROP_LAYOUT].rowGap * 1.3;
      const near: [number, number][] = [];
      for (let a = 0; a < plants.length; a++) for (let c = 0; c < a; c++) {
        const dx = plants[a].x - plants[c].x, dz = plants[a].z - plants[c].z;
        if (Math.hypot(dx, dz) < gap * 3.5) near.push([dx, dz]);
      }
      let best = -Infinity, at = 0;
      for (let k = 0; k < 180; k++) {
        const t = (k * Math.PI) / 180, ux = Math.cos(t), uz = Math.sin(t);
        const s = near.reduce((v, [dx, dz]) => v + Math.cos((2 * Math.PI * (dx * ux + dz * uz)) / gap), 0);
        if (s > best) [best, at] = [s, t];
      }
      const [ax, az] = b.rowAcross!;
      ok(Math.abs(Math.cos(at) * ax + Math.sin(at) * az) > Math.cos((4 * Math.PI) / 180), `${theme.id} semente ${i}: o sulco do chão não segue as fileiras das plantas (${near.length} pares)`);
      seen++;
    }
  }
  ok(seen >= 15, `só ${seen} peças com fileiras no chão`);
}

// Peça sem chão e vértices que só diferem num atributo.
{
  const empty = weldGround({ pos: new Float32Array(0), col: new Float32Array(0), splat: new Float32Array(0) });
  ok(empty.n === 0 && empty.unique === 0, 'peça sem chão');
  const pos = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  const col = new Float32Array([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.25, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]);
  const splat = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
  const w = weldGround({ pos, col, splat });
  // 0 = 1 = 5 (iguais); 2 muda a cor; 3 muda o peso; 4 muda a posição.
  ok(w.unique === 4 && w.remap[0] === w.remap[1] && w.remap[0] === w.remap[5] && new Set([w.remap[0], w.remap[2], w.remap[3], w.remap[4]]).size === 4, 'vértices que diferem num atributo só ficam separados');
}

console.log(`chão compacto: ${tiles} peças de ${THEMES.length} temas, ${loose} vértices soltos viram ${unique} únicos (${((unique / loose) * 100).toFixed(1)}%, pior peça ${(worst * 100).toFixed(0)}%)`);
// O recorte usa as posições desenhadas e inclui as faixas reescritas ou reaproveitadas.
{
  const lib = { ground: makeGroundMaterial(), water: makeWaterMaterial() };
  const parent = new Object3D();
  const base = new Chunk(lib, parent, false);
  const tight = new Chunk(lib, parent, true, true);
  const template = buildTile(Array<T>(6).fill(T.Grass), 42, THEMES[0], { detail: 0.4, houses: [] });
  const tri = new Float32Array([-0.01, 0, 0, 0.01, 0, 0, 0, 0, 0.01]);
  const piece = {
    ...template, pos: tri, col: new Float32Array(9), splat: new Float32Array(12),
    water: tri, wflow: new Float32Array(6), wbed: new Float32Array(12),
  };
  const m = new Matrix4().makeTranslation(3, 0, 2);
  const slot = tight.append(piece, m);
  const range = { start: slot.start, count: slot.count, capacity: slot.capacity };
  base.append(piece, m);
  const view = (x: number, y: number, z: number) => {
    const cam = new OrthographicCamera(-0.01, 0.01, 0.01, -0.01, 0.01, 0.03);
    cam.position.set(x, y, z + 0.02);
    cam.lookAt(new Vector3(x, y, z));
    cam.updateMatrixWorld();
    return new Frustum().setFromProjectionMatrix(cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse));
  };

  for (const mesh of [tight.ground, tight.water]) {
    ok(mesh.intersectsFrustum(view(3, 0.0924, 2)), 'recorte: a folga inclui a crista da onda');
    ok(!mesh.intersectsFrustum(view(8, 0, 2)), 'recorte: a malha fica fora de uma vista vazia');
    ok(mesh.geometry.boundingSphere!.center.equals(new Vector3(3, 0, 2)), 'recorte: o centro de ordenação usa o centro da peça');
  }
  ok(base.ground.intersectsFrustum(view(8, 0, 2)), 'recorte: a esfera antiga continua no controle');

  const updated = new Matrix4().makeRotationY(Math.PI / 3).setPosition(3, 5, 2);
  tight.replaceGround(slot, piece, updated);
  tight.replaceWater(range, piece, updated);
  ok(tight.ground.intersectsFrustum(view(3, 5, 2)) && tight.water.intersectsFrustum(view(3, 5, 2)), 'recorte: inclui o novo relevo após reescrita');
  tight.remove(slot, range, 3, 2);
  tight.append(piece, updated.setPosition(3, 6, 2));
  ok(tight.ground.intersectsFrustum(view(3, 6, 2)) && tight.water.intersectsFrustum(view(3, 6, 2)), 'recorte: inclui as faixas reaproveitadas');
  tight.dispose(parent);
  for (const indexed of [false, true]) {
    const split = new Chunk(lib, parent, true, indexed, true);
    const first = split.append(piece, m);
    const channel = { start: first.start, count: first.count, capacity: first.capacity };
    split.append(piece, new Matrix4().makeTranslation(9, 0, 2));
    for (const mesh of [split.ground, split.water]) {
      ok(!mesh.intersectsFrustum(view(6, 0, 2)), 'recorte por faixa: ignora o espaço entre duas peças');
      ok(mesh.intersectsFrustum(view(3, 0.0924, 2)) && mesh.intersectsFrustum(view(9, -0.0924, 2)), 'recorte por faixa: crista e vale');
    }
    split.replaceGround(first, piece, updated);
    split.replaceWater(channel, piece, updated);
    split.setFlow(channel, piece, m);
    for (const mesh of [split.ground, split.water]) {
      ok(!mesh.intersectsFrustum(view(3, 0, 2)) && mesh.intersectsFrustum(view(3, 6, 2)), 'recorte por faixa: encosta e correnteza');
      mesh.matrixWorld.makeTranslation(5, 0, 0);
      ok(mesh.intersectsFrustum(view(8, 6, 2)), 'recorte por faixa: transformação do bloco');
      mesh.matrixWorld.identity();
    }
    split.remove(first, channel, 3, 2);
    split.append(piece, m);
    for (const mesh of [split.ground, split.water]) {
      ok(!mesh.intersectsFrustum(view(3, 6, 2)) && mesh.intersectsFrustum(view(3, 0, 2)), 'recorte por faixa: devolução e reuso');
    }
    split.dispose(parent);
  }
  base.dispose(parent);
  lib.ground.dispose();
  lib.water.dispose();
}
// Desfaz o índice como a GPU e compara todos os atributos, na ordem de desenho.
{
  const lib = { ground: makeGroundMaterial(), water: makeWaterMaterial() };
  const parent = new Object3D();
  const base = new Chunk(lib, parent, false, false);
  const packed = new Chunk(lib, parent, false, true);
  // O chão vem por último entre os opacos do tabuleiro: o que casas, copas e água já cobriram não paga o material mais caro da cena.
  // A malha comum do three tem ordem 0; o entorno (`world.ts`) usa `DRAW_ORDER.around`.
  ok(packed.water.renderOrder > 0 && packed.ground.renderOrder > packed.water.renderOrder && packed.ground.renderOrder < DRAW_ORDER.around, 'ordem de desenho: casas e copas, água, chão, entorno');
  const attrs = ['position', 'normal', 'wflow', 'wbed'] as const;
  const sameArray = (a: Float32Array, b: Float32Array) => a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
  const compare = (from: WaterRange, to: WaterRange, name: string) => {
    const oldGeo = base.water.geometry, newGeo = packed.water.geometry;
    const ix = newGeo.getIndex()!;
    ok(from.count === to.count, `${name}: mesma contagem de cantos`);
    for (const attr of attrs) {
      const a = oldGeo.getAttribute(attr), b = newGeo.getAttribute(attr);
      let mismatches = 0;
      for (let i = 0; i < from.count; i++) {
        for (let j = 0; j < a.itemSize; j++) {
          if (!Object.is(a.getComponent(from.start + i, j), b.getComponent(ix.getX(to.start + i), j))) mismatches++;
        }
      }
      ok(mismatches === 0, `${name}: ${mismatches} componentes diferentes de ${attr}`);
    }
    ok(base.waterDigest(from.start, from.count) === packed.waterDigest(to.start, to.count), `${name}: digest igual`);
    const a = base.freightWater(from.start, from.count, true), b = packed.freightWater(to.start, to.count, true);
    ok(a.start === b.start && a.count === b.count && sameArray(a.pos, b.pos) && sameArray(a.bed, b.bed), `${name}: triângulos e leito da rota idênticos`);
  };
  const cases = [];
  for (let i = 0; i < 27; i++) {
    const edges = [T.Water, T.Grass, T.Field, i % 2 ? T.Water : T.Grass, T.Forest, T.Village];
    const b = buildTile(edges, 500 + i * 7919, THEMES[i % THEMES.length], { detail: 0.4, houses: [], levels: { own: 1, nb: [0, 1, 1, 2, 1, 1] } });
    const m = new Matrix4().makeRotationY(i * Math.PI / 3).setPosition(i % 8, 0.125 * (i % 3), Math.floor(i / 8));
    cases.push({ from: base.append(b, m), to: packed.append(b, m), b, m });
  }
  for (const { from, to } of cases) {
    compare(from, to, `rio assentado ${from.start}`);
    ok(base.groundDigest(from.gStart, from.gCount) === packed.groundDigest(to.gStart, to.gCount), 'água indexada preserva o chão');
  }
  const oldGeo = base.water.geometry, newGeo = packed.water.geometry;
  const bytes = (geo: typeof oldGeo) => attrs.reduce((total, name) => total + geo.getAttribute(name).array.byteLength, geo.getIndex()?.array.byteLength ?? 0);
  ok(base.triangles() === packed.triangles(), 'a indexação preserva o número de triângulos');
  ok(bytes(newGeo) < bytes(oldGeo) * 0.8, 'a reserva de vértices e índices da água diminui');
  console.log(`água indexada: 27 peças, ${bytes(oldGeo)} → ${bytes(newGeo)} bytes reservados nos buffers da água`);

  const { from, to, b, m } = cases[0];
  const own = to.start;
  const flow = b.wflow.map((_, i) => i * 0.03125);
  const snapshot = packed.freightWater(to.start, to.count, true);
  ok(base.setFlow(from, { ...b, wflow: flow }, m) && packed.setFlow(to, { ...b, wflow: flow }, m), 'correnteza reescrita');
  ok(to.start === own, 'mudar a corrente não muda a ordem de desenho mesmo ao desdobrar vértices');
  compare(from, to, 'correnteza diferente para cada canto');
  compare(cases[1].from, cases[1].to, 'peça vizinha após desdobrar vértices');
  const short = { water: b.water.slice(0, 9), wflow: b.wflow.slice(0, 6), wbed: b.wbed.slice(0, 12) };
  base.replaceWater(from, short, m);
  packed.replaceWater(to, short, m);
  compare(from, to, 'faixa encurtada');
  const ix = packed.water.geometry.getIndex()!;
  const anchor = ix.getX(to.start + to.count);
  ok(Array.from({ length: to.capacity - to.count }, (_, i) => ix.getX(to.start + to.count + i)).every((v) => v === anchor), 'sobra da faixa só contém triângulos degenerados');
  base.remove(from, from, m.elements[12], m.elements[14]);
  packed.remove(to, to, m.elements[12], m.elements[14]);
  const reusedFrom = base.append(b, m), reusedTo = packed.append(b, m);
  ok(reusedTo.start === own, 'faixa de índices da água reaproveitada');
  compare(reusedFrom, reusedTo, 'faixa reaproveitada');
  const restored = packed.freightWater(reusedTo.start, reusedTo.count, true);
  ok(sameArray(snapshot.pos, restored.pos) && sameArray(snapshot.bed, restored.bed), 'reuso preserva cópia entregue às barcas');
  base.dispose(parent);
  packed.dispose(parent);
  lib.ground.dispose();
  lib.water.dispose();
}
if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log('ok');
