// Aves do céu (estudo das aves, dezembro de 2026): todo tema tem o bando de arribação em V (`Theme.migration`) e as aves do
// lugar que dão voltas sobre o tabuleiro (`Theme.skyBirds`), e nenhum par de temas tem as duas iguais. Cada ave monta, abre
// as asas em z (o `Life` bate as asas escalando z), fica simétrica, achatada, de cor assada (a instância não tinge), no tamanho
// do seu papel e no orçamento de triângulos. A chave de antes (`birdsAdded`) só tira o que o estudo pôs.
import type * as THREE from 'three/webgpu';
import { Lib } from '../src/render/lib';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    if (fails < 40) console.error('FALHOU:', msg);
  }
};

/** Medidas da ave: triângulos, meia envergadura (z), comprimento (x), altura (y), assimetria em z e o maior tint. */
function measure(g: THREE.BufferGeometry) {
  const pos = g.getAttribute('position'), tint = g.getAttribute('tint');
  const tris = (g.index ? g.index.count : pos.count) / 3;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity, tmax = 0;
  for (let i = 0; i < pos.count; i++) {
    x0 = Math.min(x0, pos.getX(i)); x1 = Math.max(x1, pos.getX(i));
    y0 = Math.min(y0, pos.getY(i)); y1 = Math.max(y1, pos.getY(i));
    z0 = Math.min(z0, pos.getZ(i)); z1 = Math.max(z1, pos.getZ(i));
    tmax = Math.max(tmax, tint.getX(i));
  }
  return { tris, half: z1, asym: Math.abs(z1 + z0), len: x1 - x0, tall: y1 - y0, tmax };
}

const lib = new Lib();
const pairs = new Map<string, string>();
for (const theme of THEMES) {
  const id = theme.id;
  ok(!!theme.migration, `${id}: sem bando de arribação`);
  ok(!!theme.skyBirds, `${id}: sem aves do lugar`);
  if (!theme.migration || !theme.skyBirds) continue;
  const key = `${theme.migration.kit}+${theme.skyBirds.kit}`;
  ok(!pairs.has(key), `${id}: as mesmas aves de ${pairs.get(key)} (${key})`);
  pairs.set(key, id);
  for (const k of theme.birdsAdded ?? []) ok(theme[k] !== undefined, `${id}: birdsAdded lista ${k}, que o tema não tem`);
  lib.applyTheme(theme);
  for (const [pool, lo, hi, maxTris] of [['bird', 0.025, 0.1, 320], ['migrant', 0.07, 0.18, 420]] as const) {
    const g = lib.geo(pool);
    ok(!!g, `${id}: sem o kit ${pool}`);
    if (!g) continue;
    const m = measure(g);
    const tag = `${id} ${pool} (${pool === 'bird' ? theme.skyBirds.kit : theme.migration.kit})`;
    ok(m.tris <= maxTris, `${tag}: ${m.tris} triângulos (teto ${maxTris})`);
    ok(m.half >= lo && m.half <= hi, `${tag}: meia envergadura ${m.half.toFixed(3)} fora de ${lo} a ${hi}`);
    ok(m.asym < m.half * 0.02, `${tag}: asas assimétricas (${m.asym.toFixed(4)})`);
    ok(m.half * 2 >= m.len * 0.7, `${tag}: envergadura ${(m.half * 2).toFixed(3)} curta para o comprimento ${m.len.toFixed(3)}`);
    ok(m.tall <= m.half * 0.6, `${tag}: alta demais (${m.tall.toFixed(3)}) para bater as asas em z`);
    ok(m.tmax === 0, `${tag}: a instância tingiria a ave (tint ${m.tmax})`);
  }
}

if (fails) {
  console.error(`aves: ${fails} falha(s)`);
  process.exit(1);
}
console.log(`aves: ${THEMES.length} temas, ${pairs.size} pares de aves, todos os kits no lugar`);
