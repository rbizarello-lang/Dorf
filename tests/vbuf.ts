// Limite de buffers de vértice do WebGPU (maxVertexBuffers = 8). Cada kit instanciado usa buffers da geometria + `iColor` + a matriz da
// instância (2 buffers com mais de 1000 instâncias: a matriz e a anterior, do TRAA). Os atributos do kit vão intercalados num buffer só
// (`instGeometry`), então nenhum kit de nenhum tema pode passar de 5 buffers de geometria e fica com 1 de folga. Nada de GPU: conta na geometria.
import * as THREE from 'three/webgpu';
import { instGeometry, Lib } from '../src/render/lib';
import { THEMES } from '../src/themes/themes';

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
const comp = (a: Attr, i: number, c: number) => (c === 0 ? a.getX(i) : c === 1 ? a.getY(i) : c === 2 ? a.getZ(i) : a.getW(i));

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
    // O intercalado não pode mudar o conteúdo lido pelos materiais.
    for (const [name, a] of Object.entries(base.attributes)) {
      const b = g.getAttribute(name) as Attr | undefined;
      ok(!!b && b.count === a.count && b.itemSize === a.itemSize, `${theme.id}/${k}: atributo ${name} mudou de formato`);
      if (!b || b.count !== a.count) continue;
      const n = Math.min(a.count, 40);
      let same = true;
      for (let i = 0; i < n && same; i++) for (let c = 0; c < a.itemSize; c++) if (comp(a as Attr, i, c) !== comp(b, i, c)) same = false;
      ok(same, `${theme.id}/${k}: atributo ${name} difere do original`);
    }
  }
}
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
