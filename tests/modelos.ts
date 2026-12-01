// Piloto de modelos prontos (`?modelos`): confere o binário de cada modelo contra uma leitura escrita aqui (sem chamar o
// `modeloGeometry`), o formato de kit que ele entrega, os tetos de peso e que o jogo sem a chave não ganha nada.
import * as THREE from 'three/webgpu';
import { instGeometry, Lib } from '../src/render/lib';
import { MODELO_IDS, MODELOS, MODELOS_LONGE, PRIMARIAS, modeloGeometry } from '../src/render/kits/modelos';
import { applyModelos } from '../src/themes/modelos';
import { THEMES } from '../src/themes/themes';

/** Teto de triângulos de um modelo e do conjunto (o kit mais pesado desenhado em código tem 768; o celeiro passa disso de propósito). */
const MAX_TRIS = 1700;
const MAX_TOTAL = 9500;
/** Teto do que o conjunto pesa no código, em KB de base64 (com as versões de longe). Subiu de 150 para 165 com os dez enfeites dos detalhes vivos (25 KB). */
const MAX_KB = 165;
/** Acima disto o modelo precisa de versão leve de longe, a não ser os barcos (poucos por mapa, e a `Life` não troca de geometria). */
const MAX_FULL_ALONE = 500;
const FEW = new Set(['veleiro']);

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};
const near = (a: number, b: number, e = 1e-5) => Math.abs(a - b) <= e;

/** Leitura independente do formato (cabeçalho de scripts/modelos.mjs): posições dos cantos dos triângulos, na ordem. */
function read(b64: string) {
  const b = Buffer.from(b64, 'base64');
  const nv = b.readUInt16LE(0), nt = b.readUInt16LE(2);
  const min = [b.readFloatLE(4), b.readFloatLE(8), b.readFloatLE(12)], span = [b.readFloatLE(16), b.readFloatLE(20), b.readFloatLE(24)];
  const wide = nv > 256, at = 28 + nv * 10;
  const pos: number[] = [], roles: number[] = [];
  for (let i = 0; i < nt * 3; i++) {
    const v = wide ? b.readUInt16LE(at + i * 2) : b[at + i];
    for (let k = 0; k < 3; k++) pos.push(min[k] + (b.readUInt16LE(28 + v * 6 + k * 2) / 65535) * span[k]);
    roles.push(b[28 + nv * 6 + v * 4 + 3]);
  }
  return { nv, nt, min, span, pos, roles, bytes: b.length, expect: 28 + nv * 10 + nt * 3 * (wide ? 2 : 1), maxIndex: Math.max(...Array.from({ length: nt * 3 }, (_, i) => (wide ? b.readUInt16LE(at + i * 2) : b[at + i]))) };
}

let total = 0, kb = 0, heaviest = '';
let heaviestTris = 0;
for (const id of MODELO_IDS) {
  const raw = read(MODELOS[id]);
  kb += MODELOS[id].length / 1024;
  total += raw.nt;
  if (raw.nt > heaviestTris) (heaviestTris = raw.nt), (heaviest = id);
  ok(raw.bytes === raw.expect, `${id}: o binário tem ${raw.bytes} bytes, o cabeçalho pede ${raw.expect}`);
  ok(raw.maxIndex < raw.nv, `${id}: índice ${raw.maxIndex} fora dos ${raw.nv} vértices`);
  ok(raw.nt > 0 && raw.nt <= MAX_TRIS, `${id}: ${raw.nt} triângulos (teto ${MAX_TRIS})`);
  // Pé no chão e centro no plano: é o que o `buildTile` supõe de qualquer kit.
  ok(near(raw.min[1], 0), `${id}: o pé está em y = ${raw.min[1]}, não no chão`);
  ok(near(raw.min[0], -raw.span[0] / 2, 1e-4) && near(raw.min[2], -raw.span[2] / 2, 1e-4), `${id}: fora do centro no plano`);
  ok(Math.max(...raw.span) < 0.6, `${id}: grande demais para uma peça de raio 1 (${raw.span.map((v) => v.toFixed(2)).join(' × ')})`);

  const g = modeloGeometry(id), p = g.getAttribute('position'), c = g.getAttribute('color'), t = g.getAttribute('tint'), gl = g.getAttribute('glow');
  ok(!g.index && p.count === raw.nt * 3, `${id}: esperava ${raw.nt * 3} vértices soltos, vieram ${p.count}`);
  ok(Object.keys(g.attributes).sort().join() === 'color,glow,normal,position,tint', `${id}: atributos ${Object.keys(g.attributes).join()}`);
  let same = true, flat = true, colors = true, deg = 0;
  for (let i = 0; i < p.count; i++) {
    for (let k = 0; k < 3; k++) if (!near(p.getComponent(i, k), raw.pos[i * 3 + k], 1e-6)) same = false;
    // Sem primária, as partes de cor primária ficam com `tint` = 1 (a instância pinta) e as outras com 0; só o papel 2 acende à noite.
    if (t.getX(i) !== (raw.roles[i] === 1 ? 1 : 0) || gl.getX(i) !== (raw.roles[i] === 2 ? 1 : 0) || raw.roles[i] > 2) flat = false;
    for (let k = 0; k < 3; k++) if (!(c.getComponent(i, k) >= 0 && c.getComponent(i, k) <= 1.3)) colors = false;
  }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i), b.fromBufferAttribute(p, i + 1), d.fromBufferAttribute(p, i + 2);
    if (b.sub(a).cross(d.sub(a)).length() === 0) deg++;
  }
  ok(same, `${id}: posições diferem da leitura independente`);
  ok(flat, `${id}: tint ou glow fora do combinado`);
  ok(colors, `${id}: cor fora da faixa`);
  ok(deg === 0, `${id}: ${deg} triângulos sem área`);
  // Com primária, nada fica por conta da instância.
  const fixed = modeloGeometry(id, '#336699').getAttribute('tint');
  ok(Array.prototype.every.call(fixed.array, (v: number) => v === 0), `${id}: com primária ainda sobra tint`);
  ok(raw.roles.includes(1) === Object.hasOwn(PRIMARIAS, id), `${id}: PRIMARIAS não bate com o papel dos vértices`);
  // Um buffer de geometria só, como qualquer kit (limite de 8 do WebGPU, tests/vbuf.ts).
  const inst = instGeometry(g, 4);
  ok(new Set(Object.values(inst.attributes).map((x) => (x as THREE.InterleavedBufferAttribute).data ?? x)).size === 2, `${id}: o kit não ficou num buffer só`);
}
// Versão leve de longe: mesmo lugar e tamanho (o pé no chão, a caixa a menos de uma célula da cheia) e bem menos triângulos.
let light = 0;
for (const id of MODELO_IDS) {
  const data = MODELOS_LONGE[id];
  ok(!!data === !!modeloGeometry(id, undefined, true), `${id}: versão de longe e o que modeloGeometry devolve não batem`);
  if (!data) {
    ok(FEW.has(id) || read(MODELOS[id]).nt <= MAX_FULL_ALONE, `${id}: ${read(MODELOS[id]).nt} triângulos e nenhuma versão de longe (acima de ${MAX_FULL_ALONE} precisa de uma)`);
    continue;
  }
  light++;
  kb += data.length / 1024;
  const full = read(MODELOS[id]), far = read(data), g = modeloGeometry(id, undefined, true)!;
  ok(far.bytes === far.expect && far.maxIndex < far.nv, `${id} de longe: binário fora do formato`);
  ok(far.nt * 2 <= full.nt, `${id} de longe: ${far.nt} triângulos, a cheia tem ${full.nt} (esperava no máximo a metade)`);
  ok(near(far.min[1], 0) && far.span.every((v, k) => Math.abs(v - full.span[k]) <= Math.max(...full.span) / 5), `${id} de longe: caixa ${far.span.map((v) => v.toFixed(3)).join(' × ')}, a cheia ${full.span.map((v) => v.toFixed(3)).join(' × ')}`);
  ok(g.getAttribute('position').count === far.nt * 3 && Object.keys(g.attributes).sort().join() === 'color,glow,normal,position,tint', `${id} de longe: kit fora do formato`);
}
// O lampião é o modelo que acende: sem o papel 2 a chama ficaria apagada à noite.
ok(read(MODELOS.lampiao).roles.includes(2), 'lampiao: nenhum vértice que acende à noite');
ok(total <= MAX_TOTAL, `os modelos somam ${total} triângulos (teto ${MAX_TOTAL})`);
ok(kb <= MAX_KB, `os modelos pesam ${kb.toFixed(1)} KB no código (teto ${MAX_KB})`);

// Sem a chave, nenhum tema fala de modelo e nenhum kit de modelo nasce.
const lib = new Lib();
for (const theme of THEMES) {
  ok(!theme.models && !JSON.stringify([theme.groundKits ?? [], theme.fauna ?? []]).includes('modelo:'), `${theme.id}: o tema já vem com modelos`);
  lib.applyTheme(theme);
  const before = new Set(lib.geos.keys());
  ok(![...before].some((k) => k.includes('modelo:')), `${theme.id}: kit de modelo sem a chave`);
  // Com a chave (numa cópia, para não mexer no tema dos outros testes): os lugares trocam de desenho e os kits a mais aparecem.
  const on = { ...theme };
  applyModelos(on);
  lib.applyTheme(on);
  for (const slot of Object.keys(on.models!)) ok(before.has(slot) && lib.geos.has(slot), `${theme.id}: lugar ${slot} sem kit`);
  for (const g of on.groundKits!) ok(lib.geos.has(`ground:${g.kit}`), `${theme.id}: falta ground:${g.kit}`);
  for (const f of on.fauna!) ok(lib.geos.has(`fauna:${f.kind}`), `${theme.id}: falta fauna:${f.kind}`);
  ok(!lib.geos.has('boat:rig'), `${theme.id}: o velame à parte sobrou com o barco de modelo`);
  // Os lugares e enfeites pesados trocam pela versão leve no zoom aberto (`World.setFarTrees` olha o `farGeo` da chave).
  for (const k of ['barn', 'well', 'silo', 'ground:modelo:arvore', 'ground:modelo:salgueiro', 'ground:modelo:galinheiro']) ok(!!lib.farGeo(k), `${theme.id}: ${k} sem versão de longe`);
  ok((theme.groundKits ?? []).every((g, i) => on.groundKits![i] === g) && (theme.fauna ?? []).every((f, i) => on.fauna![i] === f), `${theme.id}: os sorteios do tema mudaram de ordem`);
}

console.log(`modelos: ${MODELO_IDS.length} modelos, ${total} triângulos (o mais pesado: ${heaviest}, ${heaviestTris}), ${light} com versão de longe, ${kb.toFixed(1)} KB no código, ${THEMES.length} temas com e sem a chave`);
if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
