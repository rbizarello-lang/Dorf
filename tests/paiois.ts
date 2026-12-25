// Paióis, colmeias e estação de época (`Theme.store`, `Theme.hives`, `Theme.waterwheels`, `Theme.lilies`): os kits têm pé no chão, cabem
// na área do kit que substituem e num teto de triângulos; e trocar o campo não mexe em mais nada da peça (os sorteios seguem iguais).
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { buildTile } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';
import type { Theme } from '../src/themes/types';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c && ++fails <= 20) console.error('FALHOU:', msg);
};
const lib = new Lib();
const weights: string[] = [];
/** Triângulos, o ponto mais baixo e o raio de um kit. */
function measure(key: string) {
  const g = lib.geo(key)!, pos = g.getAttribute('position');
  let y0 = Infinity, r = 0;
  for (let i = 0; i < pos.count; i++) {
    y0 = Math.min(y0, pos.getY(i));
    r = Math.max(r, Math.hypot(pos.getX(i), pos.getZ(i)));
  }
  return { tris: (g.index ? g.index.count : pos.count) / 3, y0, r };
}
/** O tema sem os campos: os kits de sempre, medida de quanto cabe no lugar que a peça reserva. */
const plainOf = (theme: Theme): Theme => ({ ...theme, store: undefined, hives: undefined, waterwheels: undefined, lilies: undefined });
for (const theme of THEMES) {
  const keys = [...(theme.store ? ['silo'] : []), ...(theme.hives ? ['apiary'] : []), ...(theme.store === 'barro' ? ['granary'] : [])];
  if (!keys.length) continue;
  lib.applyTheme(plainOf(theme));
  const before = new Map(keys.map((k) => [k, measure(k)]));
  lib.applyTheme(theme);
  for (const key of keys) {
    const now = measure(key), was = before.get(key)!;
    ok(now.tris <= Math.max(1000, was.tris * 1.2), `${theme.id}/${key}: ${now.tris} triângulos (o de sempre tem ${was.tris})`);
    ok(Math.abs(now.y0) < 1.5e-3, `${theme.id}/${key}: pé no chão (${now.y0})`);
    ok(now.r <= was.r + 0.02, `${theme.id}/${key}: cabe no lugar do kit de sempre (${now.r.toFixed(3)} e ${was.r.toFixed(3)})`);
    weights.push(`${theme.id}/${key} ${now.tris} (${was.tris})`);
  }
}

// Peças sorteadas: com e sem os campos, as mesmas decorações nos mesmos lugares, menos as que o campo tira.
let lilies = 0, wheels = 0, silos = 0;
for (const theme of THEMES) {
  const plain = plainOf(theme);
  lib.applyTheme(theme);
  for (let seed = 1; seed <= 60; seed++) {
    const mix = [T.Water, T.Village, T.Field, T.Rail, T.Grass, T.Forest];
    const edges = Array.from({ length: 6 }, (_, i) => mix[(seed * (i + 3) + (seed >> (i + 1))) % 6]);
    const list = (t: Theme) => buildTile(edges, seed * 7919, t, { houses: lib.houseMeta }).decos.map((d) => `${d.key}@${[d.x, d.y, d.z, d.ry, ...(d.key === 'silo' ? [] : [d.sx, d.sy, d.sz]), d.color.getHex()].map((v) => v.toFixed(4)).join()}`);
    const a = list(theme), b = list(plain);
    const gone = (k: string) => (k.startsWith('lily@') && theme.lilies === false) || (k.startsWith('wheel@') && theme.waterwheels === false);
    ok(a.join() === b.filter((k) => !gone(k)).join(), `${theme.id}, semente ${seed}: o resto da peça não muda`);
    lilies += b.filter((k) => k.startsWith('lily@')).length;
    wheels += b.filter((k) => k.startsWith('wheel@')).length;
    silos += b.filter((k) => k.startsWith('silo@')).length;
    if (theme.waterwheels === false) ok(!a.some((k) => k.startsWith('wheel@')), `${theme.id}, semente ${seed}: sem roda d'água`);
    if (theme.lilies === false) ok(!a.some((k) => k.startsWith('lily@')), `${theme.id}, semente ${seed}: sem vitória-régia`);
  }
}
ok(lilies > 0 && wheels > 0 && silos > 0, `as peças passam pelos três (${lilies} vitórias-régias, ${wheels} rodas, ${silos} paióis)`);

// Peça especial Estação: torre do relógio só onde há trem.
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const k = buildTile([T.Rail, T.Village, T.Grass, T.Rail, T.Grass, T.Grass], 7, theme, { special: 'station', houses: lib.houseMeta }).decos.map((d) => d.key);
  const want = theme.vehicle === 'steam' ? 'special:station' : 'terminus';
  ok(k.includes(want) && !k.includes(want === 'terminus' ? 'special:station' : 'terminus'), `${theme.id}: a Estação usa ${want}`);
}
if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log('paiois ok:', weights.join(', '));
