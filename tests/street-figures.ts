// Gente e bichos de perto no passeio (`src/render/streetFigures.ts`, nível 3 de `kits/figura.ts`), em Node, sem GPU: toda figura dos nove temas
// tem a forma da rua, com os atributos da do mapa, dentro do teto, com os pés no mesmo chão e as juntas certas; quem anda recebe as mais
// próximas sem que o lote do mapa mude; a vaga de cada uma não muda enquanto ela está perto; e na volta nada fica para trás.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { valores } from './atributo';
import { BARE, GOWN, HUMAN, PART } from '../src/render/gait';
import { Figure } from '../src/render/kits/figura';
import { setInstColor, Lib } from '../src/render/lib';
import { AnimPool } from '../src/render/life';
import { DOG } from '../src/render/paws';
import { finish } from '../src/render/slices';
import { STREET_CUT } from '../src/render/streetDetail';
import { StreetFigures } from '../src/render/streetFigures';
import { THEMES, themeById } from '../src/themes/themes';

const lib = new Lib();
/** Teto de triângulos de uma figura e de um conjunto (barco com a tripulação, carroça com o cavalo). */
const ONE = 16_000, GROUP = 72_000;
/** Do pasto (`life.ts`). */
const GRAZE = 1.19;
/** O que uma junta de gente pode ser (`gait.ts`); no braço, a unidade é quanto ele está ocupado. */
const CODES = new Set<number>([PART.leg, PART.leg + BARE, PART.leg + GOWN, PART.leg + BARE + GOWN, PART.body, PART.skirt, PART.skirt + GOWN, PART.head, PART.wheel, PART.tool]);
/** Perna: de bicho (a roda e o vaivém também) ou de gente. */
const isLeg = (w: number) => w !== 0 && (Math.abs(w) < HUMAN || (Math.abs(w) >= PART.leg && Math.abs(w) < PART.arm));

// --- as formas
let forms = 0, heavy: [string, number] = ['', 0];
for (const theme of THEMES) {
  lib.applyTheme(theme);
  for (const [key, map] of lib.geos) {
    const make = map.userData.street as ((v: number) => Generator<void, THREE.BufferGeometry>) | undefined;
    if (!make) continue;
    const folk = key.startsWith('folk:'), lod = (map.userData.lods as { start: number; count: number }[])[2], from = valores(map.attributes.position);
    const b = new THREE.Box3();
    let legs = false;
    for (let i = lod.start; i < lod.start + lod.count; i++) legs ||= isLeg(map.attributes.joint.getW(i)), b.expandByPoint(new THREE.Vector3(from[i * 3], from[i * 3 + 1], from[i * 3 + 2]));
    for (const v of folk ? [0, 1, 2, 3] : [0]) {
      const at = `${theme.id}, ${key}, rosto ${v}`, g = finish(make(v)), p = g.attributes.position, j = g.attributes.joint, tris = p.count / 3;
      forms++;
      assert.deepEqual(Object.keys(g.attributes).sort(), Object.keys(map.attributes).sort(), `${at}: atributos diferentes dos do mapa pedem outro programa`);
      for (const [name, a] of Object.entries(g.attributes)) assert(a.array.every(Number.isFinite), `${at}: ${name} com número inválido`);
      assert(tris <= (folk || /^(animal|fauna|yard|wade)/.test(key) ? ONE : GROUP), `${at}: ${tris} triângulos`);
      if (tris > heavy[1]) heavy = [at, tris];
      g.computeBoundingBox();
      const a = g.boundingBox!, size = b.getSize(new THREE.Vector3());
      // A figura da rua pisa onde a do mapa pisa e não sai do tamanho dela: a troca não salta.
      assert(Math.abs(a.min.y - b.min.y) < 0.006, `${at}: os pés em ${a.min.y.toFixed(4)}, no mapa ${b.min.y.toFixed(4)}`);
      assert(a.max.y < b.max.y * 1.45 + 0.004 && a.max.y > b.max.y * 0.8, `${at}: altura ${a.max.y.toFixed(3)}, no mapa ${b.max.y.toFixed(3)}`);
      for (const ax of ['x', 'z'] as const) assert(a.max[ax] < b.max[ax] + size[ax] * 0.3 + 0.012 && a.min[ax] > b.min[ax] - size[ax] * 0.3 - 0.012, `${at}: passa do tamanho do mapa em ${ax} (${a.min[ax].toFixed(3)} a ${a.max[ax].toFixed(3)}; mapa ${b.min[ax].toFixed(3)} a ${b.max[ax].toFixed(3)})`);
      let left = 0, right = 0, knee = 0, odd = 0, neck = false, dip = Infinity;
      for (let i = 0; i < p.count; i++) {
        const w = j.getW(i);
        // O cachorro tem esqueleto próprio, conferido em `cachorro.ts`.
        if (Math.abs(w) >= DOG.body) continue;
        if (isLeg(w) && w > 0) left++;
        if (isLeg(w) && w < 0) right++;
        if (Math.abs(w) >= HUMAN) {
          const code = Math.abs(w);
          if (code >= PART.leg && code < PART.arm && j.getZ(i) > 0 && j.getZ(i) <= 2) knee++;
          if (!CODES.has(code) && (code < PART.arm || code >= PART.arm + 1)) odd = w;
          continue;
        }
        if (Math.abs(w) > 1.001 && Math.abs(w) !== 2 && (Math.abs(w) < 3 || Math.abs(w) > 4.001)) odd = w;
        neck ||= !!j.getZ(i);
        if (!j.getZ(i)) continue;
        const t = GRAZE * j.getZ(i);
        dip = Math.min(dip, j.getY(i) + (p.getY(i) - j.getY(i)) * Math.cos(t) - (p.getX(i) - j.getX(i)) * Math.sin(t));
      }
      // Entre 1 e 3 (fora o 2 das rodas miúdas) a perna giraria com a roda, como hélice (`Figure.onWheels`).
      assert(!odd, `${at}: peso de perna ${odd}`);
      if (folk && legs) assert(left && right && (knee || !/^folk:(walk|sack|moca|axe|hoe|basket|watch)$/.test(key)), `${at}: anda sem perna ou sem joelho (${left}, ${right}, ${knee})`);
      if (/^(animal|fauna)/.test(key)) assert(dip === Infinity || dip > -0.008, `${at}: no pasto o focinho afunda ${dip.toFixed(4)}`);
      g.dispose();
    }
  }
}
assert(forms > 300, `só ${forms} formas`);
Figure.variant = 0;

// --- o empréstimo
lib.applyTheme(themeById('holanda'));
const root = new THREE.Group(), pools = new Map<string, AnimPool>();
for (const key of ['folk:walk', 'animal', 'yard:hen', 'sails']) pools.set(key, new AnimPool(lib.geo(key)!, lib.material(key), root));
const street = new StreetFigures({ figures: function* () { for (const e of pools) if (e[1].figure) yield e; }, lib, root, slices: { run: finish } });
const m = new THREE.Matrix4(), color = new THREE.Color();
const put = (key: string, i: number, x: number, z: number) => {
  const pool = pools.get(key)!;
  pool.ensure(i);
  pool.count = pool.mesh.count = Math.max(pool.count, i + 1);
  pool.mesh.setMatrixAt(i, m.makeRotationY(i).setPosition(x, 0.1, z));
  setInstColor(pool.mesh, i, color.setHSL(i / 40, 0.5, 0.5));
};
for (let i = 0; i < 30; i++) put('folk:walk', i, 0.1 + i * 0.05, 0);
for (let i = 0; i < 6; i++) put('animal', i, -0.2 - i * 0.3, 0.1);
put('yard:hen', 0, 5, 5);

/** O que está emprestado: posição e cor de cada vaga cheia dos lotes de perto. */
const lent = () => {
  const own = new Set([...pools.values()].map((p) => p.mesh)), out: { mesh: THREE.InstancedMesh; s: number; x: number; z: number; k: number }[] = [];
  for (const o of root.children as THREE.InstancedMesh[]) {
    if (own.has(o as never) || !o.visible) continue;
    for (let s = 0; s < o.count; s++) {
      const a = o.instanceMatrix.array.subarray(s * 16, s * 16 + 16);
      if (a[5]) out.push({ mesh: o, s, x: a[12], z: a[14], k: a[5] });
    }
  }
  return out;
};
const settle = (x: number, z: number, t = 1) => { for (let n = 0; n < 200; n++) { street.step(t, x, z); if (!street.dirty) break; } street.step(t, x, z); };
const bytes = () => [...pools.values()].map((p) => [...p.mesh.instanceMatrix.array, ...p.mesh.geometry.getAttribute('iColor').array]);
/** Quem o vértice do mapa recolhe, com a mesma conta do material. */
const hidden = () => {
  const c = STREET_CUT.value, out: string[] = [];
  for (const [key, p] of pools) if (p.mesh.geometry.userData.near) for (let i = 0; i < p.count; i++) {
    const x = p.mesh.instanceMatrix.array[i * 16 + 12], z = p.mesh.instanceMatrix.array[i * 16 + 14];
    if (Math.hypot(x - c.x, z - c.y) <= c.z) out.push(`${key} ${x.toFixed(4)} ${z.toFixed(4)}`);
  }
  return out;
};

const before = bytes();
settle(0, 0, 0.3);
assert(street.stats().forms > 0, 'na descida as formas do destino já se montam');
assert.equal(lent().length, 0, 'na descida ninguém é trocado ainda');
assert.equal(hidden().length, 0);
settle(0, 0);
let near = lent();
assert(near.length >= 18 && near.length <= 20, `${near.length} emprestadas`);
assert.deepEqual(hidden().map((h) => h.split(' ').slice(1).join(' ')).sort(), near.map((o) => `${o.x.toFixed(4)} ${o.z.toFixed(4)}`).sort(), 'cada figura aparece uma vez só: no lote de perto ou no do mapa');
assert(near.every((o) => Math.hypot(o.x, o.z) <= STREET_CUT.value.z), 'são as mais próximas');
assert(near.some((o) => o.k > 1.15) && near.every((o) => o.k >= 1 && o.k <= 1.2001), 'de perto a figura ganha o tamanho de gente, sem passar dele');
assert.deepEqual(bytes(), before, 'o lote do mapa não muda');

// Um passo adiante: quem continua perto fica na mesma vaga do mesmo lote.
settle(0.12, 0);
const after = lent();
let kept = 0;
for (const o of near) {
  const same = after.find((q) => q.x === o.x && q.z === o.z);
  if (!same) continue;
  assert(same.mesh === o.mesh && same.s === o.s, 'a vaga mudou com a figura ainda perto');
  kept++;
}
assert(kept > 12, `só ${kept} continuaram perto`);
assert.equal(new Set(after.map((o) => `${o.x} ${o.z}`)).size, after.length, 'ninguém em dobro');

// Ampliada, a pessoa anda `k` vezes mais num ciclo do que no mapa: a hora do passo da rua corre `k` vezes mais devagar, senão o pé patina.
{
  const pool = pools.get('folk:walk')!, pose = pool.mesh.geometry.getAttribute('iPose').array as Float32Array, o = lent().find((q) => Math.hypot(q.x - 0.12, q.z) < 0.4 && q.k > 1.19 && Math.abs(q.z) < 1e-6)!;
  assert(o, 'ninguém a pé, inteiro e por perto');
  const i = Math.round((o.x - 0.1) / 0.05), base = 2048 + 95.1, street2 = o.mesh.geometry.getAttribute('iPose').array as Float32Array, was = pose[i * 4 + 2];
  pose[i * 4 + 2] = base;
  street.step(1, 0.12, 0);
  const from = street2[o.s * 4 + 2];
  for (let n = 1; n <= 12; n++) (pose[i * 4 + 2] = base + n * 0.05), street.step(1, 0.12, 0);
  const went = (street2[o.s * 4 + 2] - from + 1) % 1;
  assert(Math.abs(went * o.k - 0.6) < 0.01, `na rua o passo andou ${went.toFixed(3)} de ciclo, ampliado ${o.k.toFixed(2)}, contra 0,6 no mapa`);
  assert.equal(Math.floor(street2[o.s * 4 + 2]), Math.floor(base), 'a força do passo ou quem é a pessoa mudou na rua');
  pose[i * 4 + 2] = was;
  settle(0.12, 0);
}

// Longe de todos, e de volta ao mapa.
settle(50, 50);
assert.equal(lent().length, 0);
settle(0, 0);
street.step(0, 0, 0);
assert.equal(lent().length, 0);
assert.equal(root.children.length, pools.size, 'os lotes de perto saem da cena');
assert.equal(street.stats().forms, 0, 'no mapa as formas não ocupam memória');
assert.equal(hidden().length, 0, 'no mapa ninguém some');
assert.deepEqual(bytes(), before);

// Alguém de forma nova entra no alcance: quem já estava emprestado não volta a ser miniatura nem por um quadro, e ninguém fica em dobro.
settle(0, 0);
near = lent();
put('yard:hen', 0, 1.7, 0.5);
const kept2 = near.filter((o) => Math.hypot(o.x, o.z) < 0.9).length;
let made = 0;
for (let n = 0; n < 40; n++) {
  const gap = 1.7 - n * 0.03;
  put('yard:hen', 0, gap, 0.5);
  const had = street.stats().forms;
  street.step(1, 0, 0);
  made += street.stats().forms - had;
  const now = lent();
  assert(now.filter((o) => Math.hypot(o.x, o.z) < 0.9).length >= kept2, `quadro ${n}: quem estava perto voltou a ser miniatura`);
  assert.equal(now.length, hidden().length, `quadro ${n}: ${now.length} no lote de perto e ${hidden().length} recolhidas no mapa`);
}
assert.equal(made, 1, 'a forma nova se monta uma vez');
// E de repente, já ao lado de quem anda, sem tempo de montar antes: só o alcance encolhe até ela.
settle(50, 50);
street.step(0, 0, 0);
for (let n = 0; n < 200 && lent().length < 4; n++) {
  street.step(1, 0, 0);
  assert.equal(lent().length, hidden().length, 'com formas faltando, cada figura aparece uma vez só');
}
assert(lent().length >= 4 && street.dirty, 'as mais próximas entram antes de todas as formas ficarem prontas');
put('yard:hen', 0, 5, 5);

// Outra paisagem: as formas da anterior não ficam.
settle(0, 0);
const had = street.stats().forms;
lib.applyTheme(themeById('egito'));
street.reset();
for (const [key, p] of pools) if (lib.geo(key)) p.reshape(lib.geo(key)!);
street.step(1, 50, 50);
assert(had > 0 && street.stats().forms === 0, 'a forma do tema de antes ficou guardada');
console.log(`gente e bichos de perto: ${forms} formas nos nove temas, a mais pesada ${heavy[0]} com ${heavy[1]} triângulos; empréstimo, vagas e volta certos`);
