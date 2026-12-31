// O cachorro (`src/render/paws.ts`, `kits/cao.ts` e `kennel.ts`), em Node, sem GPU: em toda raça e nos quatro níveis, a pata que apoia não
// patina nem afunda, no andar há sempre duas no chão, sentado a garupa desce e as patas ficam, farejando o focinho chega ao chão sem entrar
// nele, a pele não rasga em nenhuma pose e nada salta. E o dia dele: só pisa em chão livre, vira devagar e volta a sentar à porta.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { valores } from './atributo';
import { NUMBERS } from '../src/render/gait';
import { live, pup, tend } from '../src/render/kennel';
import { BREEDS } from '../src/render/kits/cao';
import { beastFigure } from '../src/render/kits/bichos';
import { Lib } from '../src/render/lib';
import { AnimPool } from '../src/render/life';
import { packBody, packHead, packWalk } from '../src/render/materials';
import { BONES, DOG, dog, type Mood, PACE } from '../src/render/paws';
import { finish } from '../src/render/slices';
import { StreetFigures } from '../src/render/streetFigures';
import { turn } from '../src/render/turning';
import { themeById } from '../src/themes/themes';

const CALM: Mood<number> = { phase: 0, go: 0, who: 0, time: 0, sit: 0, dip: 0, yaw: 0, wag: 0 }, STEPS = 48;
const worst: Record<string, [number, string]> = {};
const note = (k: string, v: number, at: string, most: number) => { if (v > (worst[k]?.[0] ?? -Infinity)) worst[k] = [v, at]; assert(v <= most, `${at}: ${k} ${v.toFixed(2)}, o teto é ${most}`); };

for (const breed of BREEDS) for (const level of [0, 1, 2, 3] as const) {
  const at = `${breed}, nível ${level}`, made = beastFigure(`dog:${breed}`, level).build(1) as THREE.BufferGeometry | Generator<void, THREE.BufferGeometry>;
  const g = made instanceof THREE.BufferGeometry ? made : finish(made), p = valores(g.attributes.position), j = valores(g.attributes.joint), n = p.length / 3;
  assert.equal(Math.round(g.userData.pace * 1000), PACE, `${at}: sem o passo do cão`);
  /** Onde o vértice `i` está, em milésimos do kit. */
  const where = (i: number, m: Partial<Mood<number>>): [number, number, number] => {
    const d = dog(NUMBERS, { x: p[i * 3], y: p[i * 3 + 1], z: p[i * 3 + 2] }, { y: j[i * 4 + 1], z: j[i * 4 + 2], w: j[i * 4 + 3] }, { ...CALM, ...m });
    const q = [p[i * 3] + d.x, p[i * 3 + 1] + d.y, p[i * 3 + 2] + d.z].map((v) => v * 1000) as [number, number, number];
    assert(q.every(Number.isFinite) && Number.isFinite(d.turn), `${at}: conta inválida`);
    return q;
  };
  const all = Array.from({ length: n }, (_, i) => i), few = all.filter((i) => i % Math.ceil(n / 150) === 0);
  for (const i of all) assert(Object.values(DOG).includes(Math.abs(j[i * 4 + 3]) as never), `${at}: junta ${j[i * 4 + 3]}`);
  // As quatro patas: os vértices que tocam o chão com ele parado.
  const paws = [DOG.hind, DOG.fore].flatMap((part) => [1, -1].map((s) => {
    const own = all.filter((i) => j[i * 4 + 3] === part * s), low = Math.min(...own.map((i) => p[i * 3 + 1])), sole = own.filter((i) => p[i * 3 + 1] < low + 0.0006);
    assert(sole.length && low < 0.0012, `${at}: falta a pata ${part * s} (${low})`);
    return { sole: sole.filter((_, k) => k % Math.ceil(sole.length / 30) === 0), low: low * 1000, seen: 0 };
  }));
  // Parado e calmo, a forma é a do kit (menos a respiração e a ponta da cauda).
  for (const i of few) { const q = where(i, {}); note('parado', Math.hypot(q[0] - p[i * 3] * 1000, q[1] - p[i * 3 + 1] * 1000, q[2] - p[i * 3 + 2] * 1000), at, 0.05); }

  // --- o passo: curto, de passeio e no trote
  for (const go of [0.35, 0.65, 1]) {
    const cycle = PACE * go, gait = `${at}, passo ${go}`;
    for (let f = 0; f < STEPS; f++) {
      const a = { phase: f / STEPS, go }, b = { phase: (f + 1) / STEPS, go };
      let down = 0;
      for (const paw of paws) {
        let slip = Infinity;
        for (const i of paw.sole) {
          const now = where(i, a), then = where(i, b);
          note('afunda', -Math.min(0, now[1]), gait, 0.9);
          if (Math.max(now[1], then[1]) < paw.low + 0.5) slip = Math.min(slip, Math.abs(then[0] - now[0] + cycle / STEPS));
        }
        if (slip < 0.12) down++, paw.seen++;
      }
      assert(down >= (go < 0.7 ? 2 : 1), `${gait}, ${f}/${STEPS}: ${down} patas firmes no chão`);
    }
    for (const paw of paws) assert(paw.seen > STEPS * 0.3 && paw.seen < STEPS * 0.8, `${gait}: uma pata ficou ${paw.seen} de ${STEPS} quadros no chão`), (paw.seen = 0);
    for (const i of few) for (let f = 0; f < STEPS; f++) { const a = where(i, { phase: f / STEPS, go }), b = where(i, { phase: ((f + 1) / STEPS) % 1, go }); note('salto', Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), gait, 2.5); }
  }

  // --- sentado, farejando e olhando para o lado
  const rest = few.map((i) => where(i, {})), top = (m: Partial<Mood<number>>) => Math.max(...all.filter((i) => j[i * 4 + 3] === DOG.body && j[i * 4 + 2] > 1.9).map((i) => where(i, m)[1]));
  const rump = all.reduce((a, i) => (Math.hypot(p[i * 3] * 1000 - BONES.tail[0], p[i * 3 + 1] * 1000 - BONES.tail[1]) < Math.hypot(p[a * 3] * 1000 - BONES.tail[0], p[a * 3 + 1] * 1000 - BONES.tail[1]) ? i : a), 0);
  assert(where(rump, { sit: 1 })[1] < where(rump, {})[1] * 0.45, `${at}: sentado, a garupa não desce`);
  assert(top({ sit: 1 }) > top({}) * 0.98, `${at}: sentado, a cabeça abaixa`);
  for (const paw of paws) for (const i of paw.sole) assert(Math.abs(where(i, { sit: 1 })[1] - paw.low) < 1.6, `${at}: sentado, a pata sai do chão (${where(i, { sit: 1 })[1]})`);
  const nose = all.filter((i) => p[i * 3] > 0.0282).map((i) => where(i, { dip: 1 })[1]);
  assert(Math.min(...nose) > 0 && Math.min(...nose) < 6, `${at}: farejando, o focinho fica a ${Math.min(...nose).toFixed(2)}`);
  few.forEach((i, k) => {
    if (Math.abs(j[i * 4 + 3]) >= DOG.fore && j[i * 4 + 2] > 1) return;
    for (const [name, m] of [['sentar', { sit: 1 }], ['farejar', { dip: 1 }]] as const) for (let s = 0, was = rest[k]; s < 60; s++) {
      const q = where(i, Object.fromEntries(Object.keys(m).map((c) => [c, (s + 1) / 60])));
      note(name, Math.hypot(q[0] - was[0], q[1] - was[1], q[2] - was[2]), at, 1);
      was = q;
    }
  });

  // --- a pele da rua: nenhum triângulo pequeno vira lasca
  if (level === 3) for (const [name, m, most] of [['sentado', { sit: 1 }, 8], ['farejando', { dip: 1 }, 2], ['olhando', { yaw: 1.15 }, 2.4], ['andando', { phase: 0.35, go: 0.65 }, 4], ['no trote', { phase: 0.5, go: 1 }, 8]] as const) {
    for (let t = 0; t < n; t += 3) {
      const q = [0, 1, 2].map((k) => where(t + k, m));
      for (let k = 0; k < 3; k++) {
        const a = (t + k) * 3, b = (t + ((k + 1) % 3)) * 3, was = Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]) * 1000, c = q[k], d = q[(k + 1) % 3];
        if (was < 1.5) note(`pele ${name}`, Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]) - was, at, most);
      }
    }
  }
}

// --- a pose que vai à placa: cada parte volta do número em que foi junta (a conta do material)
for (const sit of [0, 0.3, 1]) for (const wag of [0, 0.5, 1]) {
  const v = Math.fround(packBody(sit, wag));
  assert(Math.abs((v % 1) / 0.996 - sit) < 0.001 && Math.abs(Math.floor(v) / 32 - wag) < 0.02, `sentado ${sit} e rabo ${wag} viraram ${v}`);
}
for (const yaw of [-1.2, 0, 0.4, 1.2]) for (const dip of [-0.4, 0, 1]) {
  const v = Math.fround(packHead(yaw, dip)), whole = Math.floor(v + 0.5);
  assert(Math.abs(whole / 64 - dip) < 0.01 && Math.abs((v - whole) * 4 - yaw) < 0.001, `cabeça ${yaw} e focinho ${dip} viraram ${v}`);
}
assert(packBody(0, 0) === 0 && packHead(0, 0) === 0, 'o lote que não usa os `w` da matriz não pode mudar de pose');

// --- no passeio, o lote de perto leva o jeito do corpo como está, sem a ampliação
{
  const lib = new Lib(), root = new THREE.Group(), m = new THREE.Matrix4();
  lib.applyTheme(themeById('provenca'));
  const pool = new AnimPool(lib.geo('yard:dog')!, lib.material('yard:dog'), root, 32, true, { stride: 1, swing: 1 });
  assert(pool.afoot, 'o cão não anda a pé');
  m.setPosition(0.1, 0, 0);
  m.elements[3] = packBody(1, 0.5);
  m.elements[7] = packHead(0.6, 0);
  pool.set(0, m);
  pool.commit(1);
  const street = new StreetFigures({ figures: function* () { yield ['yard:dog', pool]; }, lib, root, slices: { run: finish } });
  for (let k = 0; k < 200; k++) { street.step(1, 0, 0); if (!street.dirty) break; }
  street.step(1, 0, 0);
  const near = (root.children as THREE.InstancedMesh[]).find((o) => o !== (pool.mesh as unknown) && o.visible)!.instanceMatrix.array;
  // O sobe e desce do quadril é de gente: o corpo do cão já se move inteiro no shader.
  const pose = pool.mesh.geometry.getAttribute('iPose').array as Float32Array, lot = near as Float32Array;
  let up = 0;
  for (let f = 0; f < 40; f++) { pose[2] = packWalk(f * 0.05, 0.65, 1); street.step(1, 0, 0); up = Math.max(up, Math.abs(lot[13] - m.elements[13])); }
  assert(up < 1e-6, `andando no passeio, o cão sobe e desce ${(up * 1000).toFixed(2)} milésimos`);
  assert(near[0] > 1.1 && near[3] === Math.fround(m.elements[3]) && near[7] === Math.fround(m.elements[7]), `de perto a pose muda: ${near[3]} e ${near[7]}`);
}

// --- o dia dele
let sat = 0, out = 0, met = 0;
for (let seed = 1; seed <= 12; seed++) {
  // A casa fica atrás dele; à frente, um poço.
  const wall = (x: number, z: number) => x > -0.01 && Math.hypot(x - 0.16, z - 0.05) > 0.05, d = pup(0, 0, 0, 0, seed * 7919), modes = new Set<string>();
  const past: number[] = [];
  let back = false;
  for (let t = 0; t < 300; t += 1 / 60) {
    const guest = t > 150 && t < 156 ? { x: d.x + Math.cos(d.heading + 0.7) * 0.12, z: d.z + Math.sin(d.heading + 0.7) * 0.12 } : null, was = [d.x, d.z], sitting = d.sit;
    live(d, 1 / 60, { open: wall, near: () => guest });
    modes.add(d.mood);
    const went = Math.hypot(d.x - was[0], d.z - was[1]), far = Math.hypot(d.x, d.z);
    assert(went * 60 < 0.0195, `cão ${seed}: anda a ${(went * 60).toFixed(3)}`);
    assert(!(sitting > 0.05 && went > 1e-4), `cão ${seed}: anda sentado`);
    assert(far < 0.05 || wall(d.x, d.z), `cão ${seed}: pisa onde não pode (${d.x.toFixed(3)}, ${d.z.toFixed(3)})`);
    assert(far < 0.32, `cão ${seed}: vai longe demais`);
    past.push(d.heading);
    if (past.length > 60) assert(Math.abs(turn(past.shift()!, d.heading)) < 1.7, `cão ${seed}: gira feito pião`);
    if (guest && t > 155 && d.yaw > 0.3 && d.wag > 0.6) met |= 1 << seed;
    if (d.mood === 'senta') (sat += 1 / 60), (back ||= modes.has('volta') && far < 0.02 && Math.abs(turn(d.heading, 0)) < 0.2);
    out = Math.max(out, far);
  }
  assert(back, `cão ${seed}: não voltou a sentar à porta (${[...modes].join(', ')})`);
}
assert(sat / (12 * 300) > 0.2 && out > 0.15, `sentado ${((sat / 36) | 0)}% do tempo, até ${out.toFixed(2)} da porta`);
assert(met, 'ninguém olhou para quem chegou');
// Com um poço bem na frente da porta ele contorna, na ida e na volta, e não fica preso do outro lado.
let around = 0, home2 = 0;
for (let seed = 1; seed <= 15; seed++) for (const r of [0.04, 0.05]) {
  const open = (x: number, z: number) => x > -0.01 && Math.hypot(x - 0.11, z) > r, d = pup(0, 0, 0, 0, seed * 7919);
  let away = 0;
  for (let t = 0; t < 400; t += 1 / 30) {
    live(d, 1 / 30, { open, near: () => null });
    const far = Math.hypot(d.x, d.z);
    assert(far < 0.055 || open(d.x, d.z), `cão ${seed}: atravessa o poço de ${r} (${d.mood}, ${d.x.toFixed(3)}, ${d.z.toFixed(3)})`);
    around = Math.max(around, far);
    away = far > 0.03 ? away + 1 / 30 : 0;
    assert(away < 200, `cão ${seed}: preso longe da porta (${d.mood})`);
    if (d.mood === 'senta' && far < 0.02) home2++;
  }
}
assert(around > 0.15 && home2 > 500, 'com o poço na frente ele não passeia');
// Quem joga para na frente dele na volta, por mais tempo que o prazo da reta: ele espera e ainda chega à porta, sem cortar o poço.
let held = 0;
for (let seed = 1; seed <= 40; seed++) {
  const open = (x: number, z: number) => x > -0.01 && Math.hypot(x - 0.11, z) > 0.045, d = pup(0, 0, 0, 0, seed * 104729 + 13);
  let block = 0, met = false;
  for (let t = 0; t < 300; t += 1 / 30) {
    const far = Math.hypot(d.x, d.z);
    if (!met && d.mood === 'volta' && far > 0.12) (met = true), (block = 30), held++;
    block -= 1 / 30;
    live(d, 1 / 30, { open, near: () => (block > 0 ? { x: d.x + Math.cos(d.heading) * 0.05, z: d.z + Math.sin(d.heading) * 0.05 } : null) });
    if (d.mood === 'senta' && Math.hypot(d.x, d.z) > 0.03) assert.fail(`cão ${seed}: senta longe da porta`);
    if (Math.hypot(d.x, d.z) > 0.055 && !open(d.x, d.z)) assert.fail(`cão ${seed}: atravessa o poço depois de esperar`);
  }
}
assert(held > 20, `só ${held} cães foram parados na volta`);
// O do rebanho está de pé quando a marcha recomeça, e não desliza sentado se o tiram do lugar antes.
{
  const m = { sit: 0, dip: 0, yaw: 0, wag: 0, still: 0 };
  let most = 0;
  for (let wait = 12; wait > 0; wait -= 1 / 60) tend(m, 1 / 60, 0, wait, 0), (most = Math.max(most, m.sit));
  assert(most > 0.99 && m.sit < 0.01, `rebanho: sentou até ${most.toFixed(2)} e partiu com ${m.sit.toFixed(2)}`);
  Object.assign(m, { sit: 1, still: 9 });
  for (let t = 0; t < 0.3; t += 1 / 60) tend(m, 1 / 60, 0.02, 9, 0);
  assert(m.sit < 0.05, `rebanho: anda sentado (${m.sit.toFixed(2)})`);
}
// Sem chão livre em volta ele não sai do lugar.
const shut = pup(0, 0, 0, 0, 5);
for (let t = 0; t < 120; t += 1 / 60) live(shut, 1 / 60, { open: () => false, near: () => null });
assert(Math.hypot(shut.x, shut.z) < 0.02, 'o cão cercado saiu andando');

console.log(`cachorro: ${BREEDS.length} raças em 4 níveis; ${Object.entries(worst).map(([k, [v, at]]) => `${k} ${v.toFixed(2)} (${at})`).join('; ')}; sentado ${((sat / 36) | 0)}% do tempo`);
