// Sítios de todo tema (mirante, relicário, baú) e o tufo da Capadócia (chaminés e mosteiro): cabem na área que a peça reserva, têm o pé
// no chão, usam o material de normais suaves com a luz de volta das paredes, e a versão de longe guarda a silhueta da de perto.
import type * as THREE from 'three/webgpu';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { buildTile, WATER_Y } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => { if (!c) { fails++; console.error('FALHOU:', msg); } };
const lib = new Lib();
const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;

/** [triângulos no máximo, raio no chão, altura mínima, altura máxima]. A peça reserva 0,17 no centro (`tileBuilder.ts`). */
const SITES: Record<string, [number, number, number, number]> = {
  'site:lookout': [1700, 0.13, 0.36, 0.42], 'site:relic': [2100, 0.1, 0.14, 0.18], 'site:treasure': [1300, 0.125, 0.04, 0.1], 'site:ruin': [1000, 0.15, 0.08, 0.4],
};
for (const theme of THEMES) {
  lib.applyTheme(theme);
  for (const [key, [top, reach, lo, hi]] of Object.entries(SITES)) {
    const g = lib.geo(key);
    ok(!!g, `${theme.id}: monta ${key}`);
    if (!g) continue;
    const p = g.getAttribute('position');
    let r = 0, y0 = Infinity, y1 = -Infinity, bad = 0;
    for (let i = 0; i < p.count; i++) {
      r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i))); y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i));
      if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) bad++;
    }
    ok(!bad, `${theme.id}: ${key} sem vértice inválido`);
    ok(tris(g) <= top, `${theme.id}: ${key} com ${tris(g)} triângulos (teto ${top})`);
    ok(r <= reach, `${theme.id}: ${key} cabe na área (${r.toFixed(3)} de ${reach})`);
    ok(y0 > -0.013 && y0 < 0.006, `${theme.id}: pé de ${key} em ${y0.toFixed(4)}`);
    ok(y1 >= lo && y1 <= hi, `${theme.id}: ${key} com ${y1.toFixed(3)} de altura`);
    ok(lib.material(key) === lib.material('hill'), `${theme.id}: ${key} no material dos esculpidos`);
  }
}

// Na mata, o sítio fica numa clareira: nenhuma árvore a menos de 0,3 dele; e a peça sem sítio tem árvore ali.
let shaded = 0;
for (const theme of THEMES) for (let seed = 1; seed <= 12; seed++) {
  const wood = [T.Forest, T.Forest, T.Forest, T.Forest, T.Forest, T.Forest], build = (site?: 'relic') => buildTile(wood, seed * 7919, theme, { site }).decos;
  const decos = build('relic'), at = decos.find((d) => d.key === 'site:relic')!;
  const near = (list: typeof decos) => list.filter((d) => d.key.startsWith('tree:') && Math.hypot(d.x - at.x, d.z - at.z) < 0.29).length;
  ok(!near(decos), `${theme.id}, semente ${seed}: ${near(decos)} árvores em cima do sítio`);
  if (near(build())) shaded++;
  ok(decos.some((d) => d.key.startsWith('tree:')), `${theme.id}, semente ${seed}: a mata continua em volta`);
}
ok(shaded > 60, `a amostra tem árvore onde a clareira abre (${shaded} de 108)`);

// Peças misturadas: as árvores plantadas depois da mata (fileiras, pomar, quintal) também ficam fora da clareira.
for (const theme of THEMES) {
  lib.applyTheme(theme);
  for (let k = 0; k < 40; k++) {
    const rnd = mulberry32(k * 7919 + 5), kinds = [T.Grass, T.Forest, T.Field, T.Village, T.Water, T.Rail], some = [0, 1, 2].map(() => kinds[Math.floor(rnd() * 6)]);
    const edges = Array.from({ length: 6 }, () => some[Math.floor(rnd() * 3)]), { decos } = buildTile(edges, k * 104729 + 1, theme, { site: 'treasure', houses: lib.houseMeta });
    const at = decos.find((d) => d.key === 'site:treasure')!, close = decos.filter((d) => d.key.startsWith('tree:') && Math.hypot(d.x - at.x, d.z - at.z) < 0.29);
    ok(!close.length, `${theme.id}, bordas ${edges.join('')}, peça ${k}: ${close.map((d) => d.key).join(', ')} dentro da clareira`);
  }
}

// Peça com muita água: o sítio vai para a terra que sobra (com cinco bordas de água, às vezes não sobra nenhuma do tamanho dele). Antes ia ao último setor da lista, e o baú ficava em cima da lagoa.
const G = T.Grass, V = T.Village, W = T.Water, R = T.Rail;
lib.applyTheme(THEMES[0]);
for (const edges of [[W, G, G, G, G, G], [W, G, G, W, G, G], [W, V, W, V, W, V], [W, W, W, G, G, V], [W, W, W, W, G, V], [W, R, G, W, R, G]]) for (let seed = 1; seed <= 4; seed++) {
  const { decos, pos } = buildTile(edges, seed * 7919, THEMES[0], { site: 'treasure', houses: lib.houseMeta }), at = decos.find((d) => d.key === 'site:treasure')!;
  let low = 0;
  for (let i = 0; i < pos.length; i += 3) if (Math.hypot(pos[i] - at.x, pos[i + 2] - at.z) < 0.1) low = Math.min(low, pos[i + 1]);
  ok(low > WATER_Y, `bordas ${edges.join('')}, semente ${seed}: o sítio em terra firme (chão a ${low.toFixed(3)})`);
}

// O tufo: no material antigo a parede na sombra saía cinza ao lado das casas escavadas.
const tuff = THEMES.find((t) => t.relief?.style === 'chamine')!;
lib.applyTheme(tuff);
for (const key of ['peak', 'mosteiro', 'ground:chamine']) ok(lib.material(key) === lib.material('hill'), `${key}: a mesma luz das casas escavadas`);

/** Maior distância ao eixo por faixa de altura e por oitavo de volta: a silhueta vista de qualquer lado. */
const outline = (g: THREE.BufferGeometry) => {
  const p = g.getAttribute('position'), out = new Map<string, number>();
  for (let i = 0; i < p.count; i += 3) for (let u = 0; u <= 6; u++) for (let v = 0; v <= 6 - u; v++) {
    const a = u / 6, b = v / 6, c = 1 - a - b, at = (get: (j: number) => number) => get(i) * a + get(i + 1) * b + get(i + 2) * c;
    const x = at((j) => p.getX(j)), y = at((j) => p.getY(j)), z = at((j) => p.getZ(j));
    if (y < 0.12) continue;
    const k = `${Math.floor(y / 0.12)}:${Math.floor((Math.atan2(z, x) / Math.PI + 1) * 3.999)}`;
    out.set(k, Math.max(out.get(k) ?? 0, Math.hypot(x, z)));
  }
  return out;
};
for (const [key, near, far] of [['peak', 1700, 650], ['mosteiro', 2900, 620]] as const) {
  const g = lib.geo(key)!, f = lib.farGeo(key)!;
  ok(tris(g) <= near && tris(f) <= far, `${key}: ${tris(g)} triângulos de perto e ${tris(f)} de longe`);
  const a = outline(g), b = outline(f);
  let sum = 0;
  for (const [k, r] of a) sum += Math.abs(r - (b.get(k) ?? 0));
  ok(sum / a.size < 0.03, `${key}: de longe a silhueta foge ${(sum / a.size).toFixed(3)} em média`);
  // As camadas são faixas deitadas: nas paredes, o triângulo de cima e o de baixo do mesmo quadro têm o mesmo tom.
  const c = g.getAttribute('color'), t = g.getAttribute('tint'), p = g.getAttribute('position'), tone = new Map<string, Set<string>>();
  for (let i = 0; i < p.count; i += 3) if (t.getX(i) > 0.9) {
    const ys = [0, 1, 2].map((j) => p.getY(i + j)), lo = Math.min(...ys), hi = Math.max(...ys);
    if (hi - lo < 0.01) continue;
    const id = `${lo.toFixed(4)}:${hi.toFixed(4)}`;
    (tone.get(id) ?? tone.set(id, new Set()).get(id)!).add((c.getX(i) / c.getZ(i)).toFixed(2));
  }
  ok([...tone.values()].every((s) => s.size === 1), `${key}: camada de tufo cortada na diagonal`);
}
console.log(`sítios: ${Object.keys(SITES).map((k) => `${k} ${tris(lib.geo(k)!)}`).join(', ')}; tufo: ${['peak', 'mosteiro'].map((k) => `${k} ${tris(lib.geo(k)!)}/${tris(lib.farGeo(k)!)}`).join(', ')}`);
if (fails) { console.error(`${fails} falha(s)`); process.exit(1); }
