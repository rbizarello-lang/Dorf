// As casas de perto do passeio (`src/render/streetHouses.ts`, `Theme.streetHouses`), em Node, sem GPU: toda casa das quatro eras tem a forma
// da rua, dentro do teto de triângulos e no lugar da casa do mapa; quem anda recebe só as de perto; e de volta ao mapa os lotes ficam
// exatamente como estavam, também quando a peça é refeita ou a era vira no meio do passeio.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { mulberry32 } from '../src/core/rng';
import { STREET_HOUSES } from '../src/render/kits/casasDaRua';
import { fechaPorBaixo } from '../src/render/kits/fachada';
import { BODY, Lib } from '../src/render/lib';
import { Pool } from '../src/render/pool';
import { StreetHouses } from '../src/render/streetHouses';
import { FOOT_HALF } from '../src/render/tileBuilder';
import { housesAtEra } from '../src/themes/progress';
import { THEMES, themeById } from '../src/themes/themes';

const lib = new Lib();
const WALL_TRIS = 10_000, ROOF_TRIS = 5_000;

// --- as formas
let forms = 0;
for (const theme of THEMES) {
  assert(theme.streetHouses, `${theme.id}: sem casas da rua`);
  lib.applyTheme(theme);
  for (const era of [0, 1, 2, 3]) {
    lib.setEra(era);
    housesAtEra(theme, era).forEach((k, i) => {
      const at = `${theme.id}, era ${era}, casa ${i} (${k.body}/${k.roof})`, make = STREET_HOUSES[theme.streetHouses!];
      const made = make(k, theme.window), again = make(k, theme.window);
      assert(made && again, `${at}: sem a forma da rua`);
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
      for (let i = 0; i < q.count; i++) if (e[i * 16 + 5]) out.push([...e.slice(i * 16, i * 16 + 16), ...ink.slice(i * 3, i * 3 + 3)].join());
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
  const before = shot(), h = new StreetHouses({ pools, lib, staticRoot: root }), settle = (x: number, z: number) => { for (let i = 0; i < 12; i++) h.step(theme, true, x, z); };
  h.step(theme, false, 0, 0);
  assert.deepEqual(shot(), before, 'no mapa nada sai do lote');
  h.step(theme, true, 0, 0);
  h.step(theme, true, 0, 0);
  assert.equal(h.stats().forms, 2, 'uma forma por quadro');
  settle(0, 0);
  const near = h.stats().houses;
  assert(near > 5 && near <= 40, `${near} casas emprestadas`);
  // A forma que vai para a cena é a fechada por baixo, não a que sai do desenho.
  const map = new Set([...pools.values()].map((p) => p.mesh as THREE.Object3D)), drawn = new Set(root.children.filter((o) => !map.has(o)).map((o) => (o as THREE.Mesh).geometry.attributes.position.count));
  const annex = housesAtEra(theme, 1).findIndex((k) => k.body === 'annex'), k = housesAtEra(theme, 1)[annex], open = STREET_HOUSES[theme.streetHouses!](k, theme.window)!.wall;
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
  h.reset();
  assert.equal(h.stats().houses, 0);
  once('virada de era');
  lib.setEra(3);
  settle(0, 0);
  assert(h.stats().houses > 5, 'depois da era nenhuma casa voltou');
  once('era nova');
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
console.log(`ok: ${forms} casas da rua`);
