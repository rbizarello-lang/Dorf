import assert from 'node:assert/strict';
import { courtApproach, roofLot, separateLots, villageAccess, villagePath, villageTurn, type VillageEntrance, type VillageLane } from '../src/render/villageAccess';

for (const turn of [-0.45, 0.45]) {
  const path = courtApproach([0, 0.866], 0.48, turn);
  assert.deepEqual(path[0], [0, 0.866]);
  assert.equal(Math.abs(path[1][0]), 0);
  assert.ok(path.every(p => Math.hypot(...p) >= 0.48 - 1e-10));
  assert.ok(Math.abs(path[10][0] + 0.48 * Math.sin(turn)) < 1e-10);
}

const bend = villageTurn([Math.sqrt(3) * 0.15, 0.15], [Math.sqrt(3) * 0.15, -0.15]);
for (const [x, z] of bend) assert.ok(Math.abs(Math.hypot(x - 0.6 / Math.sqrt(3), z) - 0.3 / Math.sqrt(3)) < 1e-10);
assert.deepEqual(villageTurn([1, 0], [-1, 0])[3], [0, 0]);
const lot = roofLot(0, 0, 0, 0.2, 0.1);
assert.ok(!separateLots(lot, roofLot(0.41, 0, Math.PI / 4, 0.2, 0.1)));
assert.ok(separateLots(lot, roofLot(0.43, 0, Math.PI / 4, 0.2, 0.1)));

const axis = Array.from({ length: 11 }, (_, i): [number, number] => [i / 10, 0]);
const curve = villagePath(axis, 0.09, (x, z) => x > 0.25 && x < 0.6 && z < 0.06 ? 1 : 0);
assert.equal(curve.length, 11);
assert.deepEqual(curve[0], [0, 0]);
assert.deepEqual(curve[10], [1, 0]);
assert.equal(curve[1][1], 0);
assert.equal(curve[9][1], 0);
assert.ok(curve[4][1] > 0.055 && curve[4][1] > curve[6][1]);
assert.deepEqual(villagePath(axis, 0.09, () => 0), axis);

const lane: VillageLane = { from: [0, 0], to: [0.6, 0], halfWidth: 0.042 };
// Pisos planos com dois trechos levantados numa passagem curta.
const height = (x: number) => Math.max(0, Math.min(0.07, (x - 0.16) * 0.47));
const free = () => true;
const plan = villageAccess([lane], height, free);
assert.ok(plan, 'uma rua livre com dois pisos deve ganhar acesso');
assert.deepEqual(villageAccess([lane], height, free), plan, 'mesma rua e relevo dão a mesma escada');
assert.equal(villageAccess([lane], () => 0.2, free), null, 'plano não precisa de escada');
assert.equal(villageAccess([lane], x => height(x) * 3, free), null, 'desnível alto demais');
assert.equal(villageAccess([lane], height, x => x < 0.21 || x > 0.24), null, 'obstáculo na passagem');
assert.equal(villageAccess([lane], height, (_, z) => z > -0.01), null, 'um lado da passagem está bloqueado');
assert.equal(villageAccess([lane], height, x => x < 0.32), null, 'o patamar alto fica fora do piso livre');

const reversed = villageAccess([{ ...lane, from: lane.to, to: lane.from }], height, free);
assert.ok(reversed && reversed.along[0] > 0, 'a escada sobe mesmo com a rua em ordem inversa');
for (const stair of [plan, reversed]) {
  const first = stair.treads[0];
  const last = stair.treads[stair.treads.length - 1];
  const low = height(stair.from[0]);
  const high = height(stair.from[0] + stair.along[0] * last.end);
  assert.ok(first.y > low && first.y - low < 0.044, 'entrada a um degrau do primeiro piso');
  assert.ok(Math.abs(last.y - high) < 0.01, 'último piso toca o patamar alto');
  assert.ok(stair.halfWidth <= lane.halfWidth);
  for (let i = 1; i < stair.treads.length; i++) {
    const prev = stair.treads[i - 1], next = stair.treads[i];
    assert.ok(next.y > prev.y && Math.abs(next.start - prev.end) < 1e-9, 'degraus contínuos em altura crescente');
  }
}
// Uma casa próxima de costas para a rua não transforma um desnível solto em entrada.
const entrance: VillageEntrance = { threshold: [0.38, 0], outward: [-1, 0], floor: 0.07 };
assert.ok(villageAccess([lane], height, free, [entrance]), 'a escada desemboca na soleira pelo patamar superior');
assert.ok(villageAccess([{ ...lane, from: lane.to, to: lane.from }], height, free, [entrance]), 'a soleira também funciona com a ordem da rua invertida');
assert.equal(villageAccess([lane], height, free, []), null, 'sem entrada não há um lance solto na rua');
assert.equal(villageAccess([lane], height, free, [{ ...entrance, outward: [1, 0] }]), null, 'a largura da passagem não autoriza subir em direção ao fundo da casa');
assert.equal(villageAccess([lane], height, free, [{ ...entrance, floor: 0.13 }]), null, 'patamar e soleira precisam estar em cotas compatíveis');
assert.equal(villageAccess([lane], x => x > 0.346 && x < 0.379 ? 0.025 : height(x), free, [entrance]), null, 'um vão entre patamar e casa deixa a entrada desconectada');
console.log('acessos da vila: pisos, soleiras, continuidade, obstáculos e determinismo conferidos');
