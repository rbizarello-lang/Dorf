// Serras por família (`Theme.relief.form`, `render/serra.ts`) e o gelo do lago do Inverno: a rocha à vista tem mais volume que a do
// maciço único (a área e a altura podem cair até 20%: a chapada é mais baixa, os pilares mais finos), a malha não tem furo e cabe no orçamento, a versão de longe tem a mesma silhueta, a mata abre clareira no pé, e o gelo
// chega à borda da peça sem planta em cima.
import * as THREE from 'three/webgpu';
import { valores } from './atributo';
import { edgeMid, INR } from '../src/core/hex';
import { generateEdges, T } from '../src/core/tiles';
import { mulberry32 } from '../src/core/rng';
import { ICE_SPLAT } from '../src/render/groundMesh';
import { moundOf } from '../src/render/mound';
import { Lib } from '../src/render/lib';
import { peakGeometry, peakTop } from '../src/render/relief';
import { paintCover, serraReach, type SerraForm } from '../src/render/serra';
import { buildTile } from '../src/render/tileBuilder';
import { THEMES, themeById } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c && fails++ < 20) console.error('FALHOU:', msg);
};

// --- A forma. O sopé é o da peça, com a escala do `tileBuilder` (o maciço 1,24 vez mais largo).
const WIDE = 1.24, mound = moundOf({ kind: 'peak', x: 0, z: 0, ry: 0, sx: WIDE, sy: 1, sz: WIDE }, () => 1);
const GRID: [number, number][] = [];
for (let x = -0.9; x <= 0.9; x += 0.03) for (let z = -0.9; z <= 0.9; z += 0.03) GRID.push([x, z]);
const heights = (geo: THREE.BufferGeometry) => {
  const p = geo.getAttribute('position').array;
  return GRID.map(([x, z]) => {
    let top = -Infinity;
    for (let k = 0; k < p.length; k += 9) {
      const ax = p[k] * WIDE, az = p[k + 2] * WIDE, bx = p[k + 3] * WIDE, bz = p[k + 5] * WIDE, cx = p[k + 6] * WIDE, cz = p[k + 8] * WIDE;
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < 1e-12) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
      if (u >= 0 && v >= 0 && u + v <= 1) top = Math.max(top, u * p[k + 1] + v * p[k + 4] + (1 - u - v) * p[k + 7]);
    }
    return top;
  });
};
/** O que passa do sopé: área vista de cima e altura do ponto mais alto. A serra é assentada pela cota do centro sem o sopé. */
const shown = (h: number[]) => {
  let area = 0, top = 0, bulk = 0;
  h.forEach((y, i) => {
    const over = y - mound(...GRID[i]);
    if (over > 0) (area += 0.0009), (top = Math.max(top, over)), (bulk += over * 0.0009);
  });
  return { area, top, bulk };
};
const kit = (form: SerraForm | undefined, far = false, snow = false) => peakGeometry({ snow, foot: '#88aa55', rock: '#888888', form, canopy: !snow, far });
const before = shown(heights(kit(undefined, false, true)));
const report: string[] = [];
for (const form of ['alpina', 'mesa', 'cuesta', 'velha', 'pilares'] as const) {
  const near = kit(form, false, form === 'alpina'), far = kit(form, true, form === 'alpina'), hn = heights(near), hf = heights(far), now = shown(hn);
  const tris = near.getAttribute('position').count / 3, farTris = far.getAttribute('position').count / 3;
  report.push(`${form} ${tris}/${farTris} tri, volume ${(now.bulk / before.bulk).toFixed(2)}×, área ${(now.area / before.area).toFixed(2)}×, altura ${(now.top / before.top).toFixed(2)}×`);
  ok(now.bulk > before.bulk && now.area > before.area * 0.8 && now.top > before.top * 0.8, `${form}: a rocha à vista encolheu (volume ${(now.bulk / before.bulk).toFixed(2)}×, área ${(now.area / before.area).toFixed(2)}×, altura ${(now.top / before.top).toFixed(2)}×)`);
  ok(tris <= 760 && farTris <= 230, `${form}: ${tris} e ${farTris} triângulos passam do teto (760 e 230)`);
  for (const [name, g] of [['perto', near], ['longe', far]] as const) {
    const p = g.getAttribute('position').array, glow = g.getAttribute('glow').array, id = (i: number) => `${p[i].toFixed(5)},${p[i + 1].toFixed(5)},${p[i + 2].toFixed(5)}`;
    const open = new Map<string, number>();
    let down = 0;
    for (let t = 0; t < p.length; t += 9) {
      if ((p[t + 5] - p[t + 2]) * (p[t + 6] - p[t]) - (p[t + 3] - p[t]) * (p[t + 8] - p[t + 2]) < 0) down++;
      for (let e = 0; e < 3; e++) {
        const i = t + e * 3, j = t + ((e + 1) % 3) * 3;
        if (!open.delete(`${id(j)}|${id(i)}`)) open.set(`${id(i)}|${id(j)}`, i);
      }
    }
    ok(down === 0, `${form} de ${name}: ${down} faces viradas para baixo`);
    // Só a barra fica aberta, e ela mora debaixo do sopé: aresta solta mais alta é furo.
    for (const i of open.values()) ok(p[i + 1] < 0.12, `${form} de ${name}: furo a ${p[i + 1].toFixed(2)} de altura`);
    ok(glow.every((v) => v >= 0 && v <= 1), `${form} de ${name}: a neve ou a mata pede um valor fora de 0 a 1`);
    ok(glow.some((v) => v > 0.6) && glow.some((v) => v < 0.4), `${form} de ${name}: tem rocha à vista e tem cobertura`);
  }
  let gap = 0, n = 0;
  hn.forEach((y, i) => {
    if (y > 0.2) (gap += Math.abs(y - Math.max(0, hf[i]))), n++;
  });
  ok(gap / n < 0.045, `${form}: a versão de longe foge ${(gap / n).toFixed(3)} da de perto`);
  ok(serraReach(form, 0, 0) === 0 && serraReach(form, 1, 0) > 0.1, `${form}: o alcance da rocha é zero no centro e cresce para fora`);
}
console.log(`serras: ${report.join('; ')}`);

// --- A clareira: nenhuma árvore do chão dentro da rocha, e a peça continua com mata.
let peaks = 0, trees = 0;
for (const theme of THEMES.filter((t) => t.relief?.form)) for (let seed = 1; seed <= 220; seed++) {
  const edges = generateEdges(mulberry32(seed * 31)), tile = buildTile(edges, seed, theme, { detail: 1, houses: [] }), r = tile.relief;
  if (r?.kind !== 'peak') continue;
  peaks++;
  const c = Math.cos(r.ry), n = Math.sin(r.ry), form = theme.relief!.form!, shape = { snow: !!theme.relief!.snow, crown: theme.relief!.crown, form };
  for (const d of tile.decos) {
    if (d.perch || !d.key.startsWith('tree:')) continue;
    trees++;
    const dx = d.x - r.x, dz = d.z - r.z, x = (dx * c - dz * n) / r.sx, z = (dx * n + dz * c) / r.sz;
    ok(serraReach(form, x, z) >= 0.05, `${theme.id} semente ${seed}: árvore colada na rocha`);
    ok(!(peakTop(shape, x, z) > 0.4), `${theme.id} semente ${seed}: árvore dentro da serra`);
  }
}
ok(peaks > 40 && trees > 100, `a amostra tem serras com mata em volta (${peaks} peças, ${trees} árvores)`);

// --- O gelo: chega à borda nos lados de lavoura, o peso guarda a distância à margem, e nada nasce em cima dele.
const inverno = themeById('inverno');
let lakes = 0, plants = 0, shore = false, deep = false;
for (let seed = 1; seed <= 160; seed++) {
  const edges = generateEdges(mulberry32(seed * 31)), tile = buildTile(edges, seed, inverno, { detail: 1, houses: [] });
  const ice: number[] = [];
  for (let i = tile.groundEnd / 3; i < (tile.mound?.[0] ?? tile.pos.length) / 3; i++) {
    const s = tile.splat[i * 4 + 2];
    // 0,6 redondo é a lavoura sem gelo.
    if (Math.abs(s - 0.6) > 2e-3 && s >= ICE_SPLAT.shore - 1e-3 && s <= ICE_SPLAT.deep + 1e-3 && tile.splat[i * 4] === 0 && tile.splat[i * 4 + 3] === 0) ice.push(i);
  }
  if (!ice.some((i) => tile.splat[i * 4 + 2] > 0.7)) continue;
  lakes++;
  for (let e = 0; e < 6; e++) {
    if (edges[e] !== T.Field) continue;
    const [mx, mz] = edgeMid(e), reach = Math.max(...ice.map((i) => (tile.pos[i * 3] * mx + tile.pos[i * 3 + 2] * mz) / INR));
    ok(reach > INR - 0.004 && reach < INR + 1e-3, `semente ${seed}, borda ${e}: o gelo para a ${(INR - reach).toFixed(3)} da emenda`);
  }
  for (const i of ice) (shore ||= tile.splat[i * 4 + 2] < ICE_SPLAT.shore + 0.02), (deep ||= tile.splat[i * 4 + 2] > ICE_SPLAT.deep - 0.02);
  // Em cima de uma face de gelo (os três cantos com o peso dele).
  const set = new Set(ice);
  for (const d of tile.decos) if (/^(bush|grass|flower)/.test(d.key)) {
    plants++;
    for (const i of ice) {
      if (i % 3 || !set.has(i + 1) || !set.has(i + 2)) continue;
      const [ax, , az, bx, , bz, cx, , cz] = tile.pos.subarray(i * 3, i * 3 + 9), det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < 1e-10) continue;
      const u = ((bz - cz) * (d.x - cx) + (cx - bx) * (d.z - cz)) / det, v = ((cz - az) * (d.x - cx) + (ax - cx) * (d.z - cz)) / det;
      ok(!(u > 0.02 && v > 0.02 && u + v < 0.98 && tile.splat[i * 4 + 2] > ICE_SPLAT.shore + 0.03), `semente ${seed}: ${d.key} em cima do gelo`);
    }
  }
}
ok(lakes > 20 && plants > 50 && shore && deep, `a amostra tem lagos com margem e meio (${lakes} peças, ${plants} plantas)`);
console.log(`clareira: ${peaks} serras, ${trees} árvores em volta; gelo: ${lakes} peças com lago até a borda, ${plants} plantas fora dele`);

// --- O `glow` da serra é a cobertura de neve ou mata; em todo outro kit é luz. As janelas das chaminés e do mosteiro da Capadócia já
// apagaram por dividirem a opção de rocha com a serra.
const lib = new Lib();
let lit = 0;
for (const theme of THEMES) {
  lib.applyTheme(theme);
  for (const key of ['peak', 'mosteiro']) {
    const g = lib.geo(key)?.getAttribute('glow');
    if (!g) continue;
    const cover = !!lib.material(key).userData.cover, serra = key === 'peak' && theme.relief?.style === 'serra' && !theme.relief.granite;
    ok(cover === serra, `${theme.id}: "${key}" ${cover ? 'usa' : 'não usa'} o glow como cobertura`);
    if (!cover && valores(g).some((v) => v > 0.5)) lit++;
  }
}
ok(lit >= 2, `as chaminés e o mosteiro da Capadócia têm janela acesa (${lit})`);
// --- A montanha do túnel do viaduto leva a neve na cor da malha (`paintCover`): nenhum triângulo mistura neve e rocha, senão a borda sai
// borrada; e o corte não muda a superfície (mesma área) nem vira face.
{
  const src = kit('alpina', false, true), snow = new THREE.Color(1, 0, 1), g = paintCover(src, new THREE.Color('#888888'), snow);
  const faces = (geo: THREE.BufferGeometry) => {
    const raw = geo.index ? geo.toNonIndexed() : geo, p = raw.getAttribute('position'), out: { area: number; dir: THREE.Vector3 }[] = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i);
      b.fromBufferAttribute(p, i + 1).sub(a);
      c.fromBufferAttribute(p, i + 2).sub(a);
      b.cross(c);
      out.push({ area: b.length() / 2, dir: b.clone().divideScalar(2) });
    }
    return out;
  };
  const was = faces(src), now = faces(g), sum = (f: { area: number }[]) => f.reduce((t, x) => t + x.area, 0);
  const col = g.getAttribute('color'), white = (i: number) => col.getX(i) === 1 && col.getY(i) === 0 && col.getZ(i) === 1;
  let mixed = 0, held = 0;
  for (let i = 0; i < col.count; i += 3) {
    const n = +white(i) + +white(i + 1) + +white(i + 2);
    if (n % 3) mixed++;
    if (n === 3) held++;
  }
  ok(mixed === 0 && held > 20 && held < now.length - 20, `montanha do túnel: ${mixed} triângulos misturam neve e rocha (${held} de neve em ${now.length})`);
  ok(Math.abs(sum(was) / sum(now) - 1) < 1e-4, `montanha do túnel: o corte mudou a área (${sum(was).toFixed(4)} e ${sum(now).toFixed(4)})`);
  // A soma das áreas com direção: uma face virada tira dela o dobro da própria área, e a soma sem direção acima não veria.
  const turn = now.reduce((t, x) => t.add(x.dir), new THREE.Vector3()).sub(was.reduce((t, x) => t.add(x.dir), new THREE.Vector3())).length();
  const least = now.reduce((t, x) => (x.area > 1e-6 ? Math.min(t, x.area) : t), Infinity);
  ok(turn < Math.min(1e-5, least), `montanha do túnel: o corte virou faces (a soma das áreas com direção andou ${turn})`);
}
if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log('OK');
