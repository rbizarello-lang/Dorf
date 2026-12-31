// Construção do fim de linha (`Theme.terminus`): todo tema que a escolhe monta a geometria dentro do teto de triângulos, com pé
// no chão, janela que acende e área útil respeitada; a peça de fim de linha usa a chave `terminus` (e a `station` nos temas sem o
// campo); e o tema sem o campo sai como saía.
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { buildTile } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';
import type { Theme } from '../src/themes/types';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};
// A parada da Provença leva dois ciprestes da mata (`plantada`, 564 triângulos cada um), no lugar dos cones de seis lados.
const MAX_TRIS = 560, TREES: Record<string, number> = { provenca: 2 * 564 };
const lib = new Lib();
const weights: string[] = [];
let withField = 0;
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const g = lib.geo('terminus');
  if (!theme.terminus) {
    ok(!g, `${theme.id}: sem o campo, sem o kit`);
    continue;
  }
  withField++;
  ok(!!g, `${theme.id}: monta o kit ${theme.terminus}`);
  if (!g) continue;
  const pos = g.getAttribute('position'), glow = g.getAttribute('glow');
  const tris = (g.index ? g.index.count : pos.count) / 3;
  let y0 = Infinity, lit = 0, xr = 0, zmin = Infinity, zmax = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    y0 = Math.min(y0, pos.getY(i));
    xr = Math.max(xr, Math.abs(pos.getX(i)));
    zmin = Math.min(zmin, pos.getZ(i));
    zmax = Math.max(zmax, pos.getZ(i));
    if (glow.getX(i) > 0.9) lit++;
  }
  weights.push(`${theme.terminus} ${tris}`);
  ok(tris >= 150 && tris <= MAX_TRIS + (TREES[theme.id] ?? 0), `${theme.id}: ${tris} triângulos (teto ${MAX_TRIS})`);
  ok(Math.abs(y0) < 1.5e-3, `${theme.id}: pé no chão (${y0})`);
  ok(lit >= 6, `${theme.id}: tem janela que acende (${lit})`);
  ok(xr <= 0.14 && zmin >= -0.13 && zmax <= 0.1, `${theme.id}: cabe na área (x ${xr.toFixed(3)}, z ${zmin.toFixed(3)}..${zmax.toFixed(3)})`);
}
ok(withField === THEMES.length, `os ${THEMES.length} temas do catálogo têm terminus (${withField})`);

// A peça de fim de linha usa o kit certo.
const edges = [T.Rail, T.Meadow, T.Meadow, T.Meadow, T.Meadow, T.Meadow];
for (const theme of THEMES) {
  const keys = (th: Theme) => buildTile(edges, 7, th, {}).decos.map((d) => d.key.replace(':epoca', ''));
  const want = theme.terminus ? 'terminus' : 'station';
  const other = theme.terminus ? 'station' : 'terminus';
  const k = keys(theme);
  ok(k.includes(want) && !k.includes(other), `${theme.id}: fim de linha usa ${want}`);
  if (theme.terminus) {
    const k2 = keys({ ...theme, terminus: undefined });
    ok(k2.includes('station') && !k2.includes('terminus'), `${theme.id}: sem o campo volta à station`);
  }
}
console.log('terminus:', weights.join(', '));
if (fails) process.exit(1);
console.log('terminus ok');
