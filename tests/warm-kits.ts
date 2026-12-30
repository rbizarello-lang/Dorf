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
  const shape = (key: string, geo: THREE.BufferGeometry = lib.geo(key)!) => {
    const g = instGeometry(geo, 1);
    const names = Object.keys(g.attributes).sort().map((n) => {
      const a = g.attributes[n] as THREE.BufferAttribute | THREE.InterleavedBufferAttribute, woven = 'data' in a;
      return [n, a.itemSize, a.normalized, woven ? a.data.stride : 0, woven ? a.offset : 0].join(':');
    });
    ok(!!g.index, `${theme.id}: o lote de ${key} sem índice seria outra montagem do mesmo material`);
    return [lib.material(key).id, ...names].join(' ');
  };
  const plan = warmPlan(lib), planned = new Set(plan.map((key) => shape(key)));
  ok(planned.size === plan.length, `${theme.id}: a lista repete formato`);
  // As outras eras e as versões de longe e de perto trocam a geometria do lote com a partida aberta: o formato tem de ser um dos preparados.
  for (let era = 0; era < 4; era++) {
    lib.setEra(era);
    for (const key of lib.geos.keys()) {
      for (const [name, geo] of [['jogo', lib.geo(key)], ['longe', lib.farGeo(key)], ['perto', lib.closeGeo(key)]] as const) {
        if (geo) ok(planned.has(shape(key, geo)), `${theme.id}, era ${era}: o kit ${key} (${name}) compilaria na estreia`);
      }
    }
    // O Centro do tabuleiro usa o material `center` com a forma de cada era.
    ok(planned.has(shape('center', lib.geo(`center:${era}`)!)), `${theme.id}, era ${era}: o Centro compilaria na estreia`);
  }
  lib.setEra(0);
  // Cada formato custa um programa e uns quadros na abertura: a lista crescer muito é sinal de atributo solto num kit.
  ok(plan.length <= 14, `${theme.id}: ${plan.length} formatos de kit, esperados até 14`);
  sizes.push(`${theme.id} ${plan.length}`);
}
if (fails) process.exit(1);
console.log(`ok: formatos de kit por tema: ${sizes.join(', ')}`);
