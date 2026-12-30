// Limite de buffers de vértice do WebGPU (maxVertexBuffers = 8). Cada kit instanciado usa buffers da geometria + `iColor` + a matriz da
// instância (2 buffers com mais de 1000 instâncias: a matriz e a anterior, do TRAA). Os atributos do kit vão intercalados num buffer só
// (`instGeometry`), então nenhum kit de nenhum tema pode passar de 5 buffers de geometria e fica com 1 de folga. Nada de GPU: conta na geometria.
import * as THREE from 'three/webgpu';
import { STREET_HOUSES } from '../src/render/kits/casasDaRua';
import { instGeometry, Lib, packKit } from '../src/render/lib';
import { finish } from '../src/render/slices';
import { housesAtEra } from '../src/themes/progress';
import { THEMES } from '../src/themes/themes';
import { valores } from './atributo';

const LIMIT = 8;
const INSTANCE = 3; // iColor + matriz + matriz anterior
// O WebGPU também limita os atributos de vértice por pipeline (maxVertexAttributes = 16, o mesmo mínimo do WebGL2). Todo lote leva a
// matriz da instância por atributo (`instancesAsAttributes` em gpu.ts): 4 pela matriz, 4 pela matriz anterior (TRAA) e 1 pelo iColor.
const ATTR_LIMIT = 16;
const INSTANCE_ATTRS = 9;
let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

type Attr = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
const buffers = (g: THREE.BufferGeometry) => new Set(Object.values(g.attributes).map((a) => (a as THREE.InterleavedBufferAttribute).data ?? a)).size;

let kits = 0, worst = 0, worstKey = '', worstAttrs = 0, worstAttrsKey = '';
const lib = new Lib();
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const keys = new Set<string>(lib.geos.keys());
  for (const k of [...keys]) if (lib.farGeo(k)) keys.add(`far:${k}`);
  for (const k of keys) {
    const base = k.startsWith('far:') ? lib.farGeo(k.slice(4)) : lib.geo(k);
    if (!base) continue;
    const g = instGeometry(base, 4);
    const geo = buffers(g) - 1; // sem o iColor
    kits++;
    const total = geo + INSTANCE;
    if (total > worst) {
      worst = total;
      worstKey = `${theme.id}/${k}`;
    }
    ok(total <= LIMIT - 1, `${theme.id}/${k}: ${geo} buffers de geometria + ${INSTANCE} da instância = ${total} (deixe 1 de folga: ${LIMIT - 1})`);
    // Atributos: os do kit (cada um ocupa um lugar, nenhum é matriz), fora o iColor que o `instGeometry` acrescenta, mais os da instância
    // (nas figuras e no rebanho, também a pose de cada uma).
    const pose = ['iPose', 'iGraze'].filter((k) => g.getAttribute(k)).length, attrs = Object.keys(base.attributes).length + pose + INSTANCE_ATTRS;
    if (attrs > worstAttrs) {
      worstAttrs = attrs;
      worstAttrsKey = `${theme.id}/${k}`;
    }
    ok(attrs <= ATTR_LIMIT, `${theme.id}/${k}: ${Object.keys(base.attributes).join(',')} + ${INSTANCE_ATTRS} da instância = ${attrs} atributos de vértice (limite ${ATTR_LIMIT})`);
    for (const [name, a] of Object.entries(base.attributes)) {
      const b = g.getAttribute(name) as Attr | undefined;
      ok(!!b && b.count === a.count && b.itemSize === a.itemSize, `${theme.id}/${k}: atributo ${name} mudou de formato`);
    }
  }
}
// Intercalar não pode mudar um número sequer do que os materiais leem. As formas do `Lib` já saem intercaladas do `applyTheme`, então a
// conferência parte de formas ainda soltas, com os valores copiados antes: uma feita à mão (1 a 4 números por vértice e um atributo
// normalizado, que fica de fora) e uma casa da rua por tema, com mais vértices do que uma fatia da cópia.
let woven = 0, biggest = 0;
const sameNumbers = (at: string, g: THREE.BufferGeometry) => {
  const before = Object.entries(g.attributes).map(([name, a]) => ({ name, size: a.itemSize, count: a.count, own: valores(a as Attr) }));
  biggest = Math.max(biggest, before[0].count);
  ok(buffers(g) === before.length, `${at}: a forma de partida já veio intercalada`);
  finish(packKit(g));
  ok(buffers(g) < before.length, `${at}: a forma não foi intercalada`);
  for (const [who, out] of [['forma', g], ['lote', instGeometry(g, 4)]] as const) for (const { name, size, count, own } of before) {
    const b = out.getAttribute(name) as Attr | undefined;
    ok(!!b && b.count === count && b.itemSize === size, `${at}: atributo ${name} (${who}) mudou de formato`);
    if (!b || b.count !== count || b.itemSize !== size) continue;
    const got = valores(b), i = got.findIndex((v, n) => v !== own[n]);
    ok(i < 0, `${at}: atributo ${name} (${who}) difere do original no vértice ${Math.floor(i / size)}`);
    woven++;
  }
};
const hand = new THREE.BufferGeometry(), N = 24;
for (const [name, size] of [['position', 3], ['glow', 1], ['tint', 2], ['vol', 4]] as const)
  hand.setAttribute(name, new THREE.BufferAttribute(Float32Array.from({ length: N * size }, (_, i) => size * 1000 + i), size));
hand.setAttribute('bytes', new THREE.BufferAttribute(Uint8Array.from({ length: N * 4 }, (_, i) => i), 4, true));
sameNumbers('forma à mão', hand);
for (const theme of THEMES) {
  const { wall, roof } = finish(STREET_HOUSES[theme.streetHouses!](housesAtEra(theme, 3)[0], theme.window)!);
  sameNumbers(`${theme.id}/parede da rua`, wall);
  sameNumbers(`${theme.id}/telhado da rua`, roof);
}
ok(biggest > 9000, `a amostra precisa de uma forma maior que uma fatia da cópia (a maior tem ${biggest} vértices)`);
console.log(`Intercalados: ${woven} atributos iguais aos soltos, número por número; a maior forma tem ${biggest} vértices.`);

// A luz de cada vidro usa um par de triângulos do kit. Uma edição da casa não pode separar esse par e criar
// duas intensidades na mesma janela. Confere as quatro eras, inclusive as geometrias que trocam durante a partida.
let windows = 0;
for (const theme of THEMES) {
  lib.applyTheme(theme);
  for (let era = 0; era < 4; era++) {
    lib.setEra(era);
    // A casa leve de longe (A8) também: as janelas dela acendem do mesmo jeito.
    for (const [key, g] of [...lib.geos].flatMap(([k, g]) => (k.startsWith('wall:') ? [[k, g], [`${k} de longe`, lib.lodGeo(k, 2)!]] as const : []))) {
      const pos = g.getAttribute('position'), glow = g.getAttribute('glow');
      ok(!g.index, `${theme.id}/${key}, era ${era}: vidros precisam dos vértices próprios de cada plano`);
      for (let i = 0; i + 5 < pos.count; i += 3) {
        let glass = true;
        for (let j = i; j < i + 6; j++) {
          if (glow.getX(j) < 0.9 || pos.getY(j) < 0.025 || pos.getY(j) > 0.22) glass = false;
        }
        if (!glass) continue;
        ok(i % 6 === 0, `${theme.id}/${key}, era ${era}: o vidro em ${i} cruza dois grupos de iluminação`);
        windows++;
        i += 3;
      }
    }
  }
}
ok(windows > 0, 'a amostra precisa incluir vidros de casas');
console.log(`Janelas: ${windows} planos nas quatro eras, pares de triângulos preservados.`);

if (fails) {
  console.error(`${fails} falha(s) em ${kits} kits`);
  process.exit(1);
}
console.log(`vbuf ok: ${kits} kits em ${THEMES.length} temas, no máximo ${worst} buffers de vértice (${worstKey}), limite ${LIMIT}; no máximo ${worstAttrs} atributos (${worstAttrsKey}), limite ${ATTR_LIMIT}`);
