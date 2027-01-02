// As casas de perto do passeio (`src/render/streetHouses.ts`, `Theme.streetHouses`), em Node, sem GPU: toda casa das quatro eras tem a forma
// da rua, dentro do teto de triângulos e no lugar da casa do mapa; quem anda recebe só as de perto; e de volta ao mapa os lotes ficam
// exatamente como estavam, também quando a peça é refeita ou a era vira no meio do passeio.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { valores } from './atributo';
import { mulberry32 } from '../src/core/rng';
import { SECOND_LOOK, acabamento } from '../src/render/kits/acabamento';
import { ACABAMENTOS } from '../src/render/kits/acabamentosDaRua';
import { STREET_HOUSES } from '../src/render/kits/casasDaRua';
import { fechaPorBaixo } from '../src/render/kits/fachada';
import { BODY, Lib, setInstColor, instGeometry } from '../src/render/lib';
import { KitMesh, SHADE, shadeFirst, type Shade } from '../src/render/kitMesh';
import { AnimPool } from '../src/render/life';
import { Pool } from '../src/render/pool';
import { finish } from '../src/render/slices';
import { StreetHouses } from '../src/render/streetHouses';
import { barnSize, FARM_SIZE } from '../src/render/livingBuild';
import { FOOT_HALF } from '../src/render/tileBuilder';
import { markScale } from '../src/render/villageMark';
import { EYE_CLEAR, SKIN } from '../src/render/walkGrid';
import { housesAtEra } from '../src/themes/progress';
import { THEMES, themeById } from '../src/themes/themes';

const lib = new Lib();
const WALL_TRIS = 10_000, ROOF_TRIS = 5_000;

/** Quanto as formas da rua passam da pegada do mapa, do chão aos olhos de quem passeia (0,11 do mundo): por lado, na medida do kit posto na escala `s`. */
const juts = (key: string, parts: THREE.BufferGeometry[], s: number) => {
  const box = [Infinity, -Infinity, Infinity, -Infinity], a = new THREE.Vector3(), b = new THREE.Vector3();
  const grow = (v: THREE.Vector3) => {
    box[0] = Math.min(box[0], v.x);
    box[1] = Math.max(box[1], v.x);
    box[2] = Math.min(box[2], v.z);
    box[3] = Math.max(box[3], v.z);
  };
  for (const g of parts) for (let i = 0, p = g.attributes.position as THREE.BufferAttribute; i < p.count; i++) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i % 3 === 2 ? i - 2 : i + 1);
    for (const y of [0.012, 0.03, 0.05, 0.11 / s]) if ((a.y < y) !== (b.y < y)) grow(a.clone().lerp(b, (y - a.y) / (b.y - a.y)));
    if (a.y >= 0.012 && a.y <= 0.11 / s) grow(a);
  }
  const f = lib.foot(key, 0, s);
  return f ? Math.max(f[0] - box[0], box[1] - f[1], f[2] - box[2], box[3] - f[3]) : -Infinity;
};
let jut = 0;

// --- as formas
let forms = 0;
for (const theme of THEMES) {
  assert(theme.streetHouses, `${theme.id}: sem casas da rua`);
  lib.applyTheme(theme);
  for (const era of [0, 1, 2, 3]) {
    lib.setEra(era);
    housesAtEra(theme, era).forEach((k, i) => {
      const at = `${theme.id}, era ${era}, casa ${i} (${k.body}/${k.roof})`, make = STREET_HOUSES[theme.streetHouses!];
      const job = make(k, theme.window), twin = make(k, theme.window);
      assert(job && twin, `${at}: sem a forma da rua`);
      const made = finish(job), again = finish(twin);
      forms++;
      for (const part of ['wall', 'roof'] as const) {
        const g = made[part], map = lib.geo(`${part}:${i}`)!, pos = g.attributes.position.array as Float32Array;
        const tris = pos.length / 9;
        assert(tris <= (part === 'wall' ? WALL_TRIS : ROOF_TRIS), `${at}: ${tris} triângulos em ${part}`);
        assert.deepEqual(Object.keys(g.attributes).sort(), Object.keys(map.attributes).sort(), `${at}: atributos diferentes dos do mapa pedem outro programa`);
        for (const [name, a] of Object.entries(g.attributes)) assert(a.array.every(Number.isFinite), `${at}: ${name} com número inválido`);
        assert.deepEqual(pos, again[part].attributes.position.array, `${at}: a forma não se repete`);
        // A casa da rua fica no lugar da do mapa: mesmo chão, e nem mais larga nem mais alta que um palmo.
        g.computeBoundingBox();
        const a = g.boundingBox!, b = new THREE.Box3();
        for (const lot of ['wall', 'roof']) {
          const q = lib.geo(`${lot}:${i}`)!;
          q.computeBoundingBox();
          b.union(q.boundingBox!);
        }
        for (const ax of ['x', 'z'] as const) assert(a.max[ax] < b.max[ax] + 0.035 && a.min[ax] > b.min[ax] - 0.035, `${at}: ${part} sai do lugar em ${ax} (${a.min[ax].toFixed(3)} a ${a.max[ax].toFixed(3)}; mapa ${b.min[ax].toFixed(3)} a ${b.max[ax].toFixed(3)})`);
        assert(a.max.y < b.max.y + 0.06, `${at}: ${part} mais alto que a casa do mapa (${a.max.y.toFixed(3)} contra ${b.max.y.toFixed(3)})`);
        if (part === 'wall') assert(Math.abs(a.min.y) < 1e-4, `${at}: a parede não pisa no chão`);
      }
      // Quem passeia para antes da porta e da moldura, e não dentro delas; e antes do bloco da encosta, que passa da parede.
      const out = juts(`wall:${i}`, [made.wall, made.roof], 1.42), base = lib.foot(`wall:${i}`, 0, 1.42)!;
      jut = Math.max(jut, out);
      assert(out <= SKIN.wall, `${at}: a forma da rua passa ${out.toFixed(3)} da pegada do mapa, e a folga do passeio é ${SKIN.wall}`);
      const { w, d } = BODY[k.body], block = Math.max(w * FOOT_HALF + Math.max(base[0], -base[1]), d * FOOT_HALF + Math.max(base[2], -base[3]));
      assert(block <= SKIN.wall + EYE_CLEAR / 2, `${at}: o bloco da encosta passa ${block.toFixed(3)} da pegada do mapa, e quem passeia entra nele`);
      // Na encosta a casa pisa num bloco mais alto que os olhos: onde ela passa da beira dele, não se vê o lado de dentro.
      const hw = BODY[k.body].w * FOOT_HALF, hd = BODY[k.body].d * FOOT_HALF, shut = fechaPorBaixo(made.wall, hw, hd), box = made.wall.boundingBox!;
      assert(shut.attributes.position.count / 3 <= WALL_TRIS, `${at}: ${shut.attributes.position.count / 3} triângulos com o fecho de baixo`);
      const mesh = new THREE.Mesh(shut, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), up = new THREE.Vector3(0, 1, 0);
      for (let x = box.min.x + 0.002; x < box.max.x; x += 0.007) for (let z = box.min.z + 0.0027; z < box.max.z; z += 0.007) {
        if (Math.abs(x) <= hw && Math.abs(z) <= hd) continue;
        const hit = new THREE.Raycaster(new THREE.Vector3(x, -0.01, z), up).intersectObject(mesh)[0];
        assert(!hit || hit.point.y > 0.05 || hit.face!.normal.y <= 1e-3, `${at}: aberta por baixo em ${x.toFixed(3)}, ${z.toFixed(3)} (altura ${hit?.point.y.toFixed(3)})`);
      }
      // O jogo acende a janela por par de triângulos, contando do começo do lote.
      const glow = made.wall.attributes.glow.array, pos = made.wall.attributes.position.array, panes = glow.findLastIndex((v) => v > 0) + 1;
      assert(panes >= 24 && panes % 6 === 0 && glow.slice(0, panes).every((v) => v > 0), `${at}: os vidros não estão em pares no começo do lote`);
      for (let v = 0; v < panes; v += 6) {
        const p = (j: number) => new THREE.Vector3().fromArray(pos, (v + j) * 3);
        assert(p(0).distanceTo(p(3)) < 1e-6 && p(2).distanceTo(p(4)) < 1e-6, `${at}: o vidro ${v / 6} não é um par`);
      }
    });
  }
}
assert(forms >= 9 * 4 * 4, `só ${forms} casas da rua`);
assert(jut > SKIN.wall * 0.8, `a folga do passeio (${SKIN.wall}) sobra: a forma que mais avança passa ${jut.toFixed(3)}`);

// --- igreja, moinho, Centro e as construções do campo: a forma do mapa, coberta
let marks = 0;
const FARM = ['barn', 'shed', 'farm:house', 'farm:silo', 'farm:tank', 'farm:cart'];
// Paradas, estações e segredos construídos, com a escala no mapa: até 31/12/2026 ficavam lisos ao lado das casas detalhadas.
const PLACES: Record<string, number> = { terminus: 1.25, 'terminus:epoca': 1.25, depot: 1.25, 'special:station': 1.25, 'egg:abadia': 2.6, 'egg:lavoir': 0, 'egg:acucar': 0, 'egg:pouso': 0, 'egg:pombal': 0 };
for (const theme of THEMES) for (const egg of theme.eggs ?? []) for (const x of egg.effect) if (x.kind === 'kit' && `egg:${x.kit}` in PLACES) PLACES[`egg:${x.kit}`] = x.scale ?? 1;
{
  const TRIS = 80_000, ray = new THREE.Raycaster(), skin = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  for (const theme of THEMES) {
    lib.applyTheme(theme);
    const seen = new Set<THREE.BufferGeometry>();
    for (const era of [0, 1, 2, 3]) {
      lib.setEra(era);
      for (const key of ['landmark', 'landmark:0', 'mill', 'mill:water', `center:${era}`, ...FARM, ...Object.keys(PLACES)]) {
        const map = lib.geo(key);
        if (!map || seen.has(map)) continue;
        seen.add(map);
        marks++;
        const at = `${theme.id}, era ${era}, ${key}`, center = key.startsWith('center'), scale = center ? (theme.centerScale ?? 1) : key.startsWith('landmark') ? markScale(theme) : PLACES[key] ?? (FARM.includes(key) && key !== 'shed' ? 1.7 : 1);
        const { body, cloth } = acabamento(map, ACABAMENTOS[theme.streetHouses!], scale, center ? 1.3 : key.startsWith('mill') ? 1.1 : FARM.includes(key) || key in PLACES ? 1 : 1.5);
        const tris = body.attributes.position.count / 3, before = (map.index?.count ?? map.attributes.position.count) / 3;
        assert(tris > before * 1.2 && tris <= TRIS, `${at}: ${tris} triângulos (no mapa, ${before})`);
        const sway = (g: THREE.BufferGeometry) => [Math.min(...valores(g.attributes.tint)), Math.max(...valores(g.attributes.tint))];
        assert.deepEqual(cloth ? sway(cloth) : [0, 0], sway(map), `${at}: a bandeira perdeu o tremular ou a cor`);
        if (cloth) {
          const pano: number[] = [];
          for (let i = 0; i < map.attributes.position.count; i += 3) if ([0, 1, 2].some((k) => map.attributes.tint.getX(i + k))) for (let k = 0; k < 3; k++) pano.push(map.attributes.normal.getX(i + k), map.attributes.normal.getZ(i + k));
          const n = cloth.attributes.normal, got = Array.from({ length: n.count }, (_, i) => [n.getX(i), n.getZ(i)]).flat();
          assert.deepEqual(got, pano, `${at}: a dobra da bandeira abre com o vento (a normal mudou)`);
        }
        assert(!cloth || center, `${at}: pano com a cor da instância fora do Centro`);
        assert.deepEqual(Object.keys(body.attributes).sort(), ['color', 'glow', 'normal', 'position', 'tint'], `${at}: atributos diferentes dos do mapa pedem outro programa`);
        for (const [name, a] of Object.entries(body.attributes)) assert(a.array.every(Number.isFinite), `${at}: ${name} com número inválido`);
        // A tinta só marca a parede: a cor da instância é branca e não pode sobrar tinta pela metade.
        assert(body.attributes.tint.array.every((t) => t === 0 || t === 1 || Math.abs(t - SECOND_LOOK) < 1e-6), `${at}: tinta fora das três marcas`);
        const s = key === 'barn' ? barnSize(theme.barn.style) : key.startsWith('farm:') ? FARM_SIZE : scale, out = juts(key, cloth ? [body, cloth] : [body], s) * s;
        const room = key in PLACES ? SKIN.place : SKIN.other;
        assert(out <= room, `${at}: a forma da rua passa ${out.toFixed(3)} da pegada do mapa, e a folga do passeio é ${room}`);
        // Nada sai do lugar: a caixa é a do mapa, com a folga da telha e da moldura.
        map.computeBoundingBox();
        body.computeBoundingBox();
        const a = body.boundingBox!, b = map.boundingBox!, slack = 0.012;
        for (const ax of ['x', 'y', 'z'] as const) assert(a.max[ax] < b.max[ax] + slack && a.min[ax] > b.min[ax] - slack, `${at}: sai do lugar em ${ax}`);
        // Coberta de telha e de moldura, a obra continua fechada: por onde o raio batia no mapa, bate também na rua, a um palmo dali.
        const old = new THREE.Mesh(map, skin), now = new THREE.Mesh(body, skin), rng = mulberry32(5), from = new THREE.Vector3(), to = new THREE.Vector3();
        old.geometry.computeBoundingSphere();
        body.computeBoundingSphere();
        for (let n = 0; n < 24; n++) {
          const t = rng() * Math.PI * 2, y = b.min.y + (b.max.y - b.min.y) * (0.1 + rng() * 0.7);
          from.set(Math.cos(t) * 2, y + 0.4 * rng(), Math.sin(t) * 2);
          to.set((rng() - 0.5) * 0.1, y, (rng() - 0.5) * 0.1).sub(from).normalize();
          ray.set(from, to);
          const hit = ray.intersectObject(old).find((h) => map.attributes.tint.getX(h.face!.a) === 0);
          if (!hit) continue;
          const mine = ray.intersectObject(now)[0];
          assert(mine && mine.distance < hit.distance + 0.02, `${at}: buraco (no mapa a ${hit.distance.toFixed(3)}, na rua a ${mine?.distance.toFixed(3)})`);
        }
      }
    }
  }
  assert(marks > 9 * 6, `só ${marks} igrejas, moinhos e Centros`);
}

// --- o empréstimo
{
  const theme = themeById('holanda'), root = new THREE.Group(), pools = new Map<string, Pool>(), rng = mulberry32(7);
  lib.applyTheme(theme);
  lib.setEra(1);
  const m = new THREE.Matrix4(), c = new THREE.Color(), places = new Set<string>();
  for (let n = 0; n < 300; n++) {
    const i = Math.floor(rng() * theme.houses.length), x = (rng() - 0.5) * 16, z = (rng() - 0.5) * 16;
    m.makeRotationY(rng() * 6).setPosition(x, 0.1, z);
    c.setRGB(rng(), rng(), rng());
    places.add([...new Float32Array(m.elements), ...new Float32Array([c.r, c.g, c.b])].join());
    for (const part of ['wall', 'roof']) {
      const key = `${part}:${i}`, id = `${key}@${x > 0 ? 1 : 0},0`;
      let p = pools.get(id);
      if (!p) {
        pools.set(id, (p = new Pool(lib.geo(key)!, lib.material(key), root, true)));
        p.tag = key;
      }
      p.add(m, c);
    }
  }
  const shot = () => [...pools.values()].map((p) => Float32Array.from((p.mesh.instanceMatrix.array as Float32Array).subarray(0, p.count * 16)));
  const shown = (p: Pool) => { let n = 0; for (let i = 0; i < p.count; i++) if ((p.mesh.instanceMatrix.array as Float32Array)[i * 16 + 5]) n++; return n; };
  const inMap = () => [...pools.values()].filter((p) => p.tag.startsWith('wall')).reduce((n, p) => n + shown(p), 0);
  // As casas desenhadas nos lotes de perto (os filhos da cena que não são do mapa), com lugar e cor.
  const inStreet = () => {
    const map = new Set([...pools.values()].map((p) => p.mesh as THREE.Object3D)), out: string[] = [];
    for (const o of root.children) {
      if (map.has(o) || !o.visible) continue;
      const q = o as THREE.InstancedMesh, e = q.instanceMatrix.array, ink = q.geometry.getAttribute('iColor').array;
      for (let i = 0; i < q.count; i++) if (e[i * 16 + 5]) out.push([...e.slice(i * 16, i * 16 + 7), 0, ...e.slice(i * 16 + 8, i * 16 + 16), ...ink.slice(i * 3, i * 3 + 3)].join());
    }
    return out;
  };
  /** Cada casa aparece uma vez só, com as duas partes, e a de perto está no lugar e na cor de uma casa do mapa. */
  const once = (label: string) => {
    const near = inStreet(), lent = h.stats().houses;
    assert.equal(near.length, lent * 2, `${label}: ${near.length} partes de perto para ${lent} casas emprestadas`);
    assert.equal(inMap(), 300 - lent, `${label}: casa desenhada duas vezes, ou nenhuma`);
    for (const k of near) assert(places.has(k), `${label}: casa de perto fora do lugar ou da cor`);
  };
  const slices: { run<T>(job: Generator<void, T>): T | undefined } = { run: finish };
  const before = shot(), h = new StreetHouses({ slices, pools, lib, staticRoot: root }), settle = (x: number, z: number) => { for (let i = 0; i < 12; i++) h.step(theme, true, x, z); };
  h.step(theme, false, 0, 0);
  assert.deepEqual(shot(), before, 'no mapa nada sai do lote');
  // As pás do moinho são a primeira obra, e não contam entre as formas das casas.
  h.step(theme, true, 0, 0);
  assert.equal(h.stats().forms, 0, 'as pás do moinho entram na fila das obras');
  h.step(theme, true, 0, 0);
  h.step(theme, true, 0, 0);
  assert.equal(h.stats().forms, 2, 'uma forma por quadro');
  settle(0, 0);
  const near = h.stats().houses;
  assert(near > 5 && near <= 40, `${near} casas emprestadas`);
  // A forma que vai para a cena é a fechada por baixo, não a que sai do desenho.
  const map = new Set([...pools.values()].map((p) => p.mesh as THREE.Object3D)), drawn = new Set(root.children.filter((o) => !map.has(o)).map((o) => (o as THREE.Mesh).geometry.attributes.position.count));
  const annex = housesAtEra(theme, 1).findIndex((k) => k.body === 'annex'), k = housesAtEra(theme, 1)[annex], open = finish(STREET_HOUSES[theme.streetHouses!](k, theme.window)!).wall;
  const shut = fechaPorBaixo(open, BODY.annex.w * FOOT_HALF, BODY.annex.d * FOOT_HALF).attributes.position.count;
  assert(shut > open.attributes.position.count && drawn.has(shut) && !drawn.has(open.attributes.position.count), 'o anexo foi para a rua aberto por baixo');
  once('parado');
  for (let i = 0; i <= 40; i++) h.step(theme, true, i * 0.2, i * 0.1);
  settle(8, 4);
  once('andando');
  // Uma peça refeita reescreve a casa emprestada: ela volta ao lote do mapa com a forma nova.
  const [id, p] = [...pools].find(([k, q]) => k.startsWith('wall') && shown(q) < q.count)!, roof = pools.get(id.replace('wall', 'roof'))!;
  const i = Array.from({ length: p.count }, (_, k) => k).find((k) => !(p.mesh.instanceMatrix.array as Float32Array)[k * 16 + 5])!;
  for (const q of [p, roof]) q.set(i, m.identity().setPosition(50, 0, 50), c);
  settle(8, 4);
  assert.equal(p.matrixAt(i, new Float32Array(16))[12], 50, 'a casa refeita perdeu a forma nova');
  once('peça refeita');
  // A era vira: devolve tudo, e as formas da era nova entram.
  const lent = h.stats().houses, turned = h.turnEra();
  assert.equal([...turned.who].reduce((n, [q, of]) => n + of.size * +q.tag.startsWith('wall:'), 0), lent, 'a reforma não soube que casas estavam de perto');
  for (const q of turned.who.keys()) assert(turned.forms.get(q.tag)!.attributes.position.count > lib.geo(q.tag)!.attributes.position.count, `${q.tag}: a reforma ficou com a forma do mapa`);
  assert.equal(h.stats().houses, 0);
  once('virada de era');
  lib.setEra(3);
  settle(0, 0);
  assert(h.stats().houses > 5, 'depois da era nenhuma casa voltou');
  once('era nova');
  // Em fatias, com quem anda e a era virando no meio de uma obra: a parede nunca entra sem o telhado, e a obra cortada não deixa forma pela metade.
  slices.run = (job) => { for (let n = 0; n < 4; n++) { const r = job.next(); if (r.done) return r.value; } return undefined; };
  const busy = () => !!(h as unknown as { job: unknown }).job;
  for (const era of [2, 1, 3]) {
    h.reset();
    assert(!busy(), 'a obra da era velha continua depois do reset');
    lib.setEra(era);
    // As duas primeiras eras acabam com uma casa pela metade; a última vai até o fim.
    for (let n = 0, was = -1; era === 3 ? n < 2500 : n < 40 || !busy(); n++) {
      assert(n < 2500, `era ${era}: nenhuma obra em curso`);
      h.step(theme, true, n % 2 ? 0.3 : 0, 0);
      if (h.stats().houses !== was) once(`era ${era} em fatias, quadro ${n}`);
      was = h.stats().houses;
    }
    assert.equal(busy(), era !== 3);
  }
  assert(h.stats().houses > 5, 'em fatias nenhuma casa entrou');
  slices.run = finish;
  h.step(theme, false, 0, 0);
  assert.equal(h.stats().houses, 0);
  once('de volta ao mapa');
  const after = shot();
  for (const k of [p, roof].map((q) => [...pools.values()].indexOf(q))) after[k].set(before[k].subarray(i * 16, i * 16 + 16), i * 16);
  assert.deepEqual(after, before, 'de volta ao mapa os lotes mudaram');
  // Tema sem casas da rua (o arquivo da Guanabara): nada acontece.
  h.step({ ...theme, streetHouses: undefined }, true, 0, 0);
  assert.equal(h.stats().houses, 0);
}
// --- a sombra: só os triângulos grandes, da própria forma, e só com o mapa aberto
/** O trecho da sombra tem os maiores triângulos da forma e 94% da área, fora os tampos deitados para cima (a placa já os descarta), e o índice do lote desenha cada triângulo dela uma vez. */
const casts = (g: THREE.BufferGeometry, at: string) => {
  const v = [0, 1, 2].map(() => new THREE.Vector3()), p = g.attributes.position, part = g.userData.shade as Shade | undefined, idx = instGeometry(g, 1).index!, n = (g.index ?? p).count;
  assert(part && part.start === 0 && part.count > 0 && part.count % 3 === 0 && idx.count === n, at);
  const tris = (ix: THREE.BufferAttribute | null) => Array.from({ length: n / 3 }, (_, t) => [0, 1, 2].map((c) => (ix ? ix.getX(t * 3 + c) : t * 3 + c)).join()).sort();
  assert.deepEqual(tris(idx), tris(g.index), `${at}: um triângulo se perdeu ou virou`);
  let front = 0, back = 0, tops = 0, least = Infinity, most = 0;
  for (let i = 0; i < n; i += 3) {
    v.forEach((q, k) => q.fromBufferAttribute(p, idx.getX(i + k)));
    const up = v[1].sub(v[0]).cross(v[2].sub(v[0])), one = up.length() / 2;
    // Quem confere que as formas em pé não levam tampo é `sombra-contorno.ts`.
    if (i >= part.count && up.y / 2 > 0.99 * one) tops += one;
    else if (i < part.count) (front += one), (least = Math.min(least, one));
    else (back += one), (most = Math.max(most, one));
  }
  assert(front + tops >= 0.9399 * (front + back + tops) && most <= least * 1.0001, `${at}: ${part.count} de ${n} vértices`);
  return part.count / n;
};
{
  // Cada vértice no lugar: a luz da janela sai do número dele, e reordenar a forma partia o vidro em dois.
  const all = (g: THREE.BufferGeometry) => [g.attributes.position.array.slice(), g.attributes.color.array.slice()];
  for (const theme of THEMES) {
    lib.applyTheme(theme);
    const k = housesAtEra(theme, 3)[0], at = `${theme.id}: sombra da casa`, { wall, roof } = finish(STREET_HOUSES[theme.streetHouses!](k, theme.window)!);
    for (const g of [wall, roof]) {
      const before = all(g);
      finish(shadeFirst(g));
      assert.deepEqual(all(g), before, `${at}: a forma mudou`);
      casts(g, at);
    }
    const mesh = new KitMesh(instGeometry(wall, 1), new THREE.MeshBasicMaterial(), 1), drawn = () => mesh.geometry.drawRange.count, part = wall.userData.shade.count;
    mesh.onBeforeShadow();
    assert.equal(drawn(), part, `${at}: desenhou a forma inteira`);
    mesh.onAfterShadow();
    assert.equal(drawn(), Infinity, `${at}: a casa ficou cortada depois da sombra`);
    SHADE.thin = false;
    mesh.onBeforeShadow();
    assert.equal(drawn(), Infinity, `${at}: no passeio a sombra sai inteira`);
    mesh.onAfterShadow();
    SHADE.thin = true;
  }
}
// --- a mesma sombra nas casas e nas construções do lote do mapa, em toda era e nos dois níveis
{
  const seen = new Map<THREE.BufferGeometry, number>();
  let indexed = 0;
  for (const theme of THEMES) {
    lib.applyTheme(theme);
    for (const era of [0, 1, 2, 3]) {
      lib.setEra(era);
      for (const key of lib.geos.keys()) if (/^(wall|roof|landmark|gate|barn|silo|jardim|verde)(:|$)/.test(key)) for (const g of [lib.geo(key)!, lib.lodGeo(key, 2)!]) {
        if (seen.has(g)) continue;
        seen.set(g, casts(g, `${theme.id}, era ${era}: sombra de ${key}`));
        if (g.index) indexed++;
      }
    }
  }
  const mean = [...seen.values()].reduce((a, b) => a + b, 0) / seen.size;
  assert(indexed > 0 && mean < 0.75, `a sombra desenha ${mean} da forma`);
}
// --- igreja e Centro emprestados
{
  const theme = themeById('holanda'), root = new THREE.Group(), pools = new Map<string, Pool>();
  lib.applyTheme(theme);
  lib.setEra(3);
  const p = new Pool(lib.geo('landmark:0')!, lib.material('landmark:0'), root, true), m = new THREE.Matrix4();
  p.tag = 'landmark:0';
  pools.set('landmark:0@0,0', p);
  for (const x of [1, 2, 30]) p.add(m.identity().setPosition(x, 0, 0), new THREE.Color('#ffffff'));
  const center = new KitMesh(instGeometry(lib.geo('center:3')!, 1), lib.material('center'), 1);
  center.setMatrixAt(0, m.identity());
  setInstColor(center, 0, new THREE.Color('#204080'));
  root.add(center);
  // As pás giram no lote da vida: a rua troca a forma dele, com as mesmas instâncias, e a do mapa volta.
  const map = lib.geo('sails')!, sails = new AnimPool(map, lib.material('sails'), root), turning = m.makeRotationZ(0.7).setPosition(1, 0.3, 0).clone();
  sails.mesh.setMatrixAt(2, turning);
  sails.mesh.count = 3;
  const shapeSails = (g: THREE.BufferGeometry | null) => { made = g ?? made; sails.reshape(g ?? map); }, size = () => sails.mesh.geometry.attributes.position.count / 3;
  let made = map;
  const host = { slices: { run: finish }, pools, lib, staticRoot: root, center: center as THREE.InstancedMesh | null, shapeSails }, h = new StreetHouses(host), before = root.children.length;
  const settle = (x: number) => { for (let i = 0; i < 4000 && !(h.stats().center && h.stats().marks === 2); i++) h.step(theme, true, x, 0); };
  settle(0);
  assert.deepEqual([h.stats().marks, h.stats().center, center.visible], [2, true, false], 'as duas igrejas de perto e o Centro vão para a rua; a de longe fica');
  assert(size() > 1000 && size() < 6000 && sails.mesh.count === 3, `as pás de perto têm ${size()} triângulos`);
  assert.deepEqual([...sails.mesh.instanceMatrix.array.slice(32, 48)], [...new Float32Array(turning.elements)], 'a pá trocou de lugar ao trocar de forma');
  made.computeBoundingBox(), map.computeBoundingBox();
  for (const end of ['min', 'max'] as const) assert(made.boundingBox![end].distanceTo(map.boundingBox![end]) < 0.004, 'a pá de perto não tem o tamanho da do mapa');
  const arr = p.mesh.instanceMatrix.array;
  assert.deepEqual([arr[5], arr[21], arr[37]], [0, 0, 1]);
  // A encosta refeita muda a cota do Centro: a malha da rua acompanha.
  center.setMatrixAt(0, m.identity().setPosition(0, 0.25, 0));
  h.step(theme, true, 0, 0);
  const mine = root.children.filter((o) => o !== center && o !== p.mesh && (o as THREE.InstancedMesh).count === 1) as THREE.InstancedMesh[];
  assert(mine.length === 2 && mine.every((o) => o.instanceMatrix.array[13] === 0.25), 'o Centro da rua ficou na cota de antes');
  // O mundo troca o Centro (era nova): a malha velha sai, e nada volta a esconder a do mapa.
  host.center = null;
  h.step(theme, true, 0, 0);
  assert(!h.stats().center && center.visible, 'o Centro da rua ficou depois de o do mapa mudar');
  host.center = center;
  h.step(theme, true, 0.5, 0);
  settle(0.5);
  h.step(theme, false, 0, 0);
  assert.deepEqual([h.stats().marks, h.stats().center, center.visible, arr[5], arr[21]], [0, false, true, 1, 1], 'de volta ao mapa, tudo no lugar');
  // Quem desce de novo no mesmo ponto acha tudo pronto, sem ter de andar.
  h.step(theme, true, 0.5, 0);
  h.step(theme, true, 0.5, 0);
  assert.deepEqual([h.stats().marks, h.stats().center], [2, true], 'na segunda descida o Centro não veio');
  // O Centro que volta depois da virada de era entra com quem anda parado.
  host.center = null;
  for (let i = 0; i < 3; i++) h.step(theme, true, 0.5, 0);
  host.center = center;
  for (let i = 0; i < 3; i++) h.step(theme, true, 0.5, 0);
  assert(h.stats().center, 'o Centro novo só entrou depois de andar');
  // Na era seguinte a igreja é a mesma, já montada, e o Centro da era passada sai da memória.
  const kept = (h as unknown as { forms: Map<string, THREE.BufferGeometry | null> }).forms, church = kept.get('landmark:0');
  assert(church && kept.has('3:center'));
  assert.equal(new Set(Object.values(church.attributes).map((a) => a.array)).size, 1, 'a forma da rua guarda os atributos em dobro');
  h.reset();
  host.center = null;
  lib.setEra(2);
  for (let i = 0; i < 5; i++) h.step(theme, true, 0.5, 0);
  assert(kept.get('landmark:0') === church && !kept.has('3:center'), 'as formas se acumulam por era');
  h.step(theme, false, 0, 0);
  assert(size() * 3 === map.attributes.position.count, 'as pás do mapa não voltaram');
  h.reset();
  assert.equal(root.children.length, before, 'sobrou malha da rua na cena');
}
// --- quem anda durante uma obra continua recebendo as casas
{
  const theme = themeById('holanda'), root = new THREE.Group(), pools = new Map<string, Pool>(), m = new THREE.Matrix4();
  lib.applyTheme(theme);
  lib.setEra(3);
  const put = (key: string, xs: number[]) => {
    const p = new Pool(lib.geo(key)!, lib.material(key), root, true);
    p.tag = key;
    pools.set(`${key}@0,0`, p);
    for (const x of xs) p.add(m.identity().setPosition(x, 0, 0), new THREE.Color('#ffffff'));
  };
  put('wall:0', [0, 6]), put('roof:0', [0, 6]), put('landmark:0', [2]);
  // Uma fatia por quadro.
  const run = <T>(job: Generator<void, T>) => { const r = job.next(); return r.done ? r.value : undefined; };
  const h = new StreetHouses({ slices: { run }, pools, lib, staticRoot: root }), busy = () => !!(h as unknown as { job: unknown }).job;
  let frames = 0;
  while (frames < 5000 && !(busy() && h.stats().houses)) h.step(theme, true, 0, 0), frames++;
  assert(frames > 20, `a casa saiu em ${frames} quadros: a obra dela não está fatiada`);
  assert(busy() && h.stats().houses === 1, 'a igreja não entrou em obra');
  h.step(theme, true, 4, 0);
  assert(busy() && h.stats().houses === 1 && pools.get('wall:0@0,0')!.mesh.instanceMatrix.array[21] === 0, 'as casas ficaram paradas durante a obra');
  h.reset();
}
// --- todo material de casa, telhado, marco, moinho e Centro sabe dissolver a troca
{
  const mats = Object.entries(lib.mats), melts = (mat: THREE.Material) => mat.userData.melts === true;
  for (const theme of THEMES) {
    lib.applyTheme(theme);
    for (const era of [0, 1, 2, 3]) {
      lib.setEra(era);
      const keys = [...housesAtEra(theme, era).flatMap((_, i) => [`wall:${i}`, `roof:${i}`]), 'landmark', 'landmark:0', 'mill', 'mill:water', 'center', `center:${era}`];
      for (const key of keys) if (key === 'center' || lib.geo(key)) assert(melts(lib.material(key)), `${theme.id}, era ${era}: ${key} usa o material ${mats.find(([, x]) => x === lib.material(key))?.[0]}, que não dissolve a troca`);
    }
  }
}
// --- no tabuleiro: só as do quadro, perto da câmera, e a troca aos poucos
{
  const theme = themeById('holanda'), root = new THREE.Group(), pools = new Map<string, Pool>(), m = new THREE.Matrix4(), white = new THREE.Color('#ffffff');
  lib.applyTheme(theme);
  lib.setEra(1);
  const fill = () => {
    pools.clear();
    for (const part of ['wall', 'roof']) {
      const p = new Pool(lib.geo(`${part}:0`)!, lib.material(`${part}:0`), root, true);
      p.tag = `${part}:0`;
      pools.set(`${part}:0@0,0`, p);
      for (let x = -12; x <= 12; x++) for (let z = -12; z <= 12; z++) p.add(m.identity().setPosition(x, 0, z), white);
    }
  };
  fill();
  const center = new KitMesh(instGeometry(lib.geo('center:1')!, 1), lib.material('center'), 1);
  center.setMatrixAt(0, m.identity());
  const h = new StreetHouses({ slices: { run: finish }, pools, lib, staticRoot: root, center }), camera = new THREE.PerspectiveCamera(30, 1.5, 0.1, 100);
  const look = (x: number, z: number, far: number) => (camera.position.set(x, far * 0.75, z + far * 0.65), camera.lookAt(x, 0, z), camera.updateMatrixWorld(), camera.updateProjectionMatrix());
  const go = (frames: number, on = true) => { for (let i = 0; i < frames; i++) h.view(theme, on, camera, 0, 1 / 60); };
  const wall = () => pools.get('wall:0@0,0')!, lent = () => [...h.loans(wall()) ?? []];
  /** O quanto a casa `i` do mapa já se foi: a marca que o material lê na primeira coluna da matriz. */
  const gone = (i: number) => (wall().mesh.instanceMatrix.array as Float32Array)[i * 16 + 3], hidden = (i: number) => (wall().mesh.instanceMatrix.array as Float32Array)[i * 16 + 5] === 0;
  const before = Float32Array.from(wall().mesh.instanceMatrix.array as Float32Array);
  look(0, 0, 8);
  go(8);
  // No meio da troca a casa está nos dois lotes, e as duas marcas se completam: nem buraco nem casa em dobro.
  assert(lent().length > 5 && lent().every(([i, l]) => !hidden(i) && l.k > 0 && l.k < 1), 'a casa trocou de uma vez');
  for (const [i, l] of lent()) {
    const near = (l.to.mesh.instanceMatrix.array as Float32Array)[l.ci * 16 + 3];
    assert(Math.abs(gone(i) - l.k) < 1e-6 && Math.abs(near + l.k) < 1e-6, `as duas formas não se completam (${gone(i)} e ${near})`);
  }
  assert(h.busy, 'com casas no meio da troca o quadro não assentou');
  // O Centro, que é uma malha só, troca do mesmo jeito.
  const mid = center.instanceMatrix.array;
  assert(h.stats().center && center.visible && mid[3] > 0 && mid[3] < 1, 'o Centro trocou de uma vez');
  go(60);
  assert(!h.busy && lent().every(([i, l]) => hidden(i) && l.k === 1 && (l.to.mesh.instanceMatrix.array as Float32Array)[l.ci * 16 + 3] === 0), 'a troca não terminou');
  const v = new THREE.Vector3();
  for (const [, l] of lent()) assert(v.set(l.m[12], 0.2, l.m[14]).project(camera).length() < 3 && Math.abs(v.x) < 1.35 && Math.abs(v.y) < 1.35, 'casa fora do quadro foi emprestada');
  assert(lent().length <= 40, `${lent().length} casas no tabuleiro`);
  // A peça refeita reescreve as casas dela: a que continua ali volta inteira, sem piscar.
  const [i, loan] = lent()[0], same = m.fromArray(loan.m).clone();
  for (const p of pools.values()) p.set(i, same, white);
  go(1);
  assert.equal(h.loans(wall())!.get(i)?.k, 1, 'a casa da peça refeita recomeçou a troca');
  // O desfazer refaz o mapa inteiro: as que estavam na tela entram prontas.
  h.reset(true);
  h.reset();
  for (const p of pools.values()) p.dispose();
  fill();
  go(8);
  assert(lent().length > 5 && lent().every(([, l]) => l.k === 1), 'depois do desfazer as casas trocaram de novo diante de quem joga');
  // A câmera vai embora: as de lá voltam aos poucos, e as novas entram.
  look(9, 9, 8);
  go(8);
  assert(lent().some(([, l]) => !l.up && l.k < 1 && l.k > 0) && lent().some(([, l]) => l.up && l.k < 1), 'ao andar, a troca não foi aos poucos');
  go(60);
  assert(lent().every(([, l]) => l.up && l.k === 1), 'sobrou casa a caminho');
  // As que ficaram ocupam o começo do lote: vaga vazia custa os vértices todos.
  for (const to of new Set(lent().map(([, l]) => l.to))) assert.equal(to.mesh.count, to.live, 'o lote de perto desenha vagas vazias');
  for (const [i, l] of lent()) assert.deepEqual([...(l.to.mesh.instanceMatrix.array as Float32Array).subarray(l.ci * 16, l.ci * 16 + 16)], [...l.m.map((x, k) => (k === 7 ? (i + 1) / 65536 : x))], 'a casa mudou de lugar ou de sorteio ao trocar de vaga');
  // Longe demais: tudo volta ao lote do mapa, como estava, e a do mapa já está à vista enquanto a de perto some.
  go(6, false);
  assert(lent().length > 0 && lent().every(([, l]) => l.k < 1), 'ao afastar, a volta não foi aos poucos');
  for (const [i, l] of lent()) assert(!hidden(i) && Math.abs(gone(i) - l.k) < 1e-6, `na volta, buraco no lugar da casa ${i}`);
  assert(center.visible && mid[3] > 0 && mid[3] < 1, 'o Centro voltou de uma vez');
  go(60, false);
  assert(!h.stats().center && center.visible && mid[3] === 0, 'o Centro do mapa não voltou inteiro');
  assert.equal(h.stats().houses, 0);
  assert.deepEqual(Float32Array.from(wall().mesh.instanceMatrix.array as Float32Array), before, 'de volta ao mapa os lotes mudaram');
  // Sem a troca aos poucos (toque, `?casas=base`), quem sobe do passeio acha o mapa inteiro no primeiro quadro.
  h.step(theme, true, 0, 0);
  h.step(theme, true, 0, 0);
  assert(h.stats().houses > 5 && !h.fading, 'no passeio sem troca aos poucos as casas não entraram de uma vez');
  h.view(theme, false, camera, 0, 0);
  assert(!h.stats().houses && !h.stats().center && center.visible && !h.fading, 'na volta as duas formas ficaram juntas');
  assert.deepEqual(Float32Array.from(wall().mesh.instanceMatrix.array as Float32Array), before);
}
console.log(`ok: ${forms} casas da rua, ${marks} igrejas, moinhos e Centros`);
