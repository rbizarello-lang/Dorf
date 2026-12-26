// A altura do chão guardada sob quem anda (`Life.footing`), em Node, sem GPU. O oráculo é a encosta de mentira escrita aqui, medida de novo a
// cada quadro: o bicho fica colado nela andando ou parado, a altura guardada não passa de uma peça para a outra versão do chão, e o cache serve
// para alguma coisa (sem ele, cada bicho mede o chão quatro vezes por quadro).
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { mulberry32 } from '../src/core/rng';
import { Surfaces } from '../src/render/hillSurface';
import { Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { THEMES } from '../src/themes/themes';

const DT = 1 / 60, HERD = 24, KINDS = ['animal', 'fauna:rhea'] as const;
Math.random = mulberry32(3);
const lib = new Lib(), theme = THEMES.find((t) => t.id === 'brasil')!;
lib.applyTheme(theme);
lib.setEra(0);
const life = new Life(lib, new THREE.Group()), at = new THREE.Matrix4();
life.reset(theme);
// Encosta curva, com a subida de um morro do jogo (até ~0,35 por unidade).
let base = 0, asked = 0;
const hill = (x: number, z: number) => base + 0.18 * Math.sin(x * 1.1) * Math.cos(z * 0.9) + 0.06 * Math.sin(z * 2.3);
life.groundRise = (x, z) => (asked++, hill(x, z));
for (let i = 0; i < HERD; i++) life.addAnimal(KINDS[i % 2], at.makeTranslation((i % 6) * 0.9 - 2, 0.03, Math.floor(i / 6) * 0.9 - 1.5), new THREE.Color(1, 1, 1), undefined, 1);
Object.assign(life.focus, { x: 0, z: 0, dist: 8 });

type Beast = { x: number; y: number; z: number; heading: number; foot?: { rise: number } };
const inside = life as unknown as { animals: Beast[]; footing(a: Beast): number; pools: Map<string, { mesh: THREE.InstancedMesh }> };
assert.equal(inside.animals.length, HERD, 'o rebanho entrou');

// No pasto: a altura fica a menos de 1% do corpo da vaca da medida exata, sem degrau de um quadro para o outro.
const last = new Map<Beast, { x: number; z: number; off: number }>();
let worst = 0, jump = 0, moved = 0, frames = 0;
asked = 0;
for (let t = 0; t < 20; t += DT, frames++) {
  life.update(DT, 8);
  const before = asked;
  for (const a of inside.animals) {
    const off = inside.footing(a) - hill(a.x, a.z), p = last.get(a);
    worst = Math.max(worst, Math.abs(off));
    if (p) {
      jump = Math.max(jump, Math.abs(off - p.off));
      if (Math.hypot(a.x - p.x, a.z - p.z) > 1e-6) moved++;
    }
    last.set(a, { x: a.x, z: a.z, off });
  }
  asked = before;
}
assert(moved > 1000, `o rebanho andou (${moved} passos)`);
assert(worst < 6e-4, `altura a até ${worst.toFixed(5)} do chão`);
assert(jump < 6e-4, `a altura não salta ao medir de novo (${jump.toFixed(5)})`);
const each = asked / frames / HERD;
assert(each < 1, `mede o chão ${each.toFixed(2)} vez por bicho e por quadro; sem guardar eram 4`);

// Uma peça mudou: no quadro seguinte todos estão na altura nova, e antes do aviso ninguém mede.
const y = () => {
  return KINDS.flatMap((k) => {
    const m = inside.pools.get(k)!.mesh.instanceMatrix.array;
    return Array.from({ length: HERD / 2 }, (_, i) => m[i * 16 + 13]);
  });
};
life.update(0, 8);
const low = y();
base = 0.5;
const surfaces = new Surfaces(() => life.invalidateGround());
surfaces.set(1, undefined);
life.update(0, 8);
const high = y();
for (let i = 0; i < HERD; i++) assert(Math.abs(high[i] - low[i] - 0.5) < 1e-3, `o bicho ${i} subiu ${(high[i] - low[i]).toFixed(4)} com o chão, e não 0,5`);
asked = 0;
life.update(0, 8);
assert.equal(asked, 0, 'parado e sem peça nova, o chão não é medido');
// Tirar uma peça e esvaziar o mapa também avisam.
for (const change of [() => surfaces.delete(1), () => surfaces.clear()]) {
  change();
  asked = 0;
  life.update(0, 8);
  assert(asked >= HERD, 'peça que sai manda medir de novo');
}
console.log(`altura guardada: ok (até ${worst.toFixed(5)} do chão, degrau de até ${jump.toFixed(5)}, ${each.toFixed(2)} medidas por bicho e quadro)`);
