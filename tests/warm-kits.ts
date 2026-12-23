// `warmPlan` (src/render/warmKits.ts): um kit de cada formato (material e atributos) por tema. O conferidor monta o formato por conta
// própria, com o lote de verdade (`instGeometry`), e exige que todo kit do tema tenha um igual na lista, sem repetição.
import type * as THREE from 'three/webgpu';
import { instGeometry, Lib } from '../src/render/lib';
import { warmPlan } from '../src/render/warmKits';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

const lib = new Lib();
const sizes: string[] = [];
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const shape = (key: string) => {
    const g = instGeometry(lib.geo(key)!, 1);
    const names = Object.keys(g.attributes).sort().map((n) => `${n}:${(g.attributes[n] as THREE.BufferAttribute).itemSize}:${(g.attributes[n] as THREE.BufferAttribute).normalized}`);
    return [lib.material(key).id, !!g.index, ...names].join(' ');
  };
  const plan = warmPlan(lib), planned = new Set(plan.map(shape));
  ok(planned.size === plan.length, `${theme.id}: a lista repete formato`);
  for (const key of lib.geos.keys()) if (lib.geo(key)) ok(planned.has(shape(key)), `${theme.id}: o kit ${key} compilaria na estreia`);
  // Cada formato custa um programa e uns quadros na abertura: a lista crescer muito é sinal de atributo solto num kit.
  ok(plan.length <= 14, `${theme.id}: ${plan.length} formatos de kit, esperados até 14`);
  sizes.push(`${theme.id} ${plan.length}`);
}
if (fails) process.exit(1);
console.log(`ok: formatos de kit por tema: ${sizes.join(', ')}`);
