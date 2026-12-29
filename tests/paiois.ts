// Paióis, colmeias e estação de época (`Theme.store`, `Theme.hives`, `Theme.waterwheels`, `Theme.lilies`): os kits têm pé no chão, cabem
// na área do kit que substituem e num teto de triângulos; e trocar o campo não mexe em mais nada da peça (os sorteios seguem iguais).
import { edgeMid, INR } from '../src/core/hex';
import { handHill, type HillProfile } from '../src/core/hills';
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { buildTile, railPaths } from '../src/render/tileBuilder';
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
    // O pé dos paióis e das cúpulas afunda, para a frente alcançar o talude da via (abaixo, a medida na encosta).
    ok(key === 'apiary' ? Math.abs(now.y0) < 1.5e-3 : now.y0 < -0.03 && now.y0 > -0.05, `${theme.id}/${key}: pé no chão (${now.y0})`);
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
    const list = (t: Theme) => buildTile(edges, seed * 7919, t, { houses: lib.houseMeta }).decos.map((d) => `${d.key}@${[...(d.key === 'silo' ? [] : [d.x, d.y, d.z, d.ry, d.sx, d.sy, d.sz]), d.color.getHex()].map((v) => v.toFixed(4)).join()}`);
    const a = list(theme), b = list(plain);
    const gone = (k: string) => (k.startsWith('lily@') && theme.lilies === false) || (k.startsWith('wheel@') && theme.waterwheels === false);
    // O paiol fica 0,04 além do lugar do silo, com a porta (+z) virada para a via, de onde ele recuou.
    const [mine, old] = [theme, plain].map((t) => buildTile(edges, seed * 7919, t, { houses: lib.houseMeta }).decos.filter((d) => d.key === 'silo'));
    ok(mine.length === old.length, `${theme.id}, semente ${seed}: tantos paióis quantos silos`);
    if (theme.store) mine.forEach((d, i) => {
      const dx = d.x - old[i].x, dz = d.z - old[i].z;
      ok(Math.abs(Math.hypot(dx, dz) - 0.04) < 1e-6 && Math.sin(d.ry) * dx + Math.cos(d.ry) * dz < -0.0399, `${theme.id}, semente ${seed}: recuo e porta do paiol`);
    });
    ok(a.join() === b.filter((k) => !gone(k)).join(), `${theme.id}, semente ${seed}: o resto da peça não muda`);
    lilies += b.filter((k) => k.startsWith('lily@')).length;
    wheels += b.filter((k) => k.startsWith('wheel@')).length;
    silos += b.filter((k) => k.startsWith('silo@')).length;
    if (theme.waterwheels === false) ok(!a.some((k) => k.startsWith('wheel@')), `${theme.id}, semente ${seed}: sem roda d'água`);
    if (theme.lilies === false) ok(!a.some((k) => k.startsWith('lily@')), `${theme.id}, semente ${seed}: sem vitória-régia`);
  }
}
ok(lilies > 0 && wheels > 0 && silos > 0, `as peças passam pelos três (${lilies} vitórias-régias, ${wheels} rodas, ${silos} paióis)`);

// O paiol não invade a via: cada vértice, já na escala e no giro da peça, fica fora do leito (0,1 do eixo) com folga para o carro
// passar, e dentro do hexágono.
const STEEP: HillProfile = { stage: 2, landform: 'Encosta', shoulders: [0.49, 0.46, 0.3, 0.17, 0.22, 0.24], rims: [0.31, 0, 0, 0, 0, 0] };
const near: string[] = [], mids = Array.from({ length: 6 }, (_, i) => edgeMid(i));
for (const theme of THEMES) {
  if (!theme.store) continue;
  lib.applyTheme(theme);
  const pos = lib.geo('silo')!.getAttribute('position');
  let least = Infinity, out = 0, n = 0, gap = -Infinity;
  const low = measure('silo').y0;
  for (let seed = 1; seed <= 60; seed++) {
    const mix = [T.Rail, T.Field, T.Grass, T.Field, T.Village, T.Rail];
    const edges = Array.from({ length: 6 }, (_, i) => mix[(seed * (i + 5) + (seed >> i)) % 6]), { paths } = railPaths(edges, seed * 7919);
    const tile = buildTile(edges, seed * 7919, theme, { houses: lib.houseMeta, hill: seed % 2 ? handHill({ edges, seed: seed * 7919 }) : STEEP });
    for (const d of tile.decos) {
      if (d.key !== 'silo') continue;
      n++;
      const c = Math.cos(d.ry), s = Math.sin(d.ry);
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i) * d.sx, pz = pos.getZ(i) * d.sz, x = d.x + px * c + pz * s, z = d.z - px * s + pz * c;
        // Na encosta, nada do pé fica no ar.
        if (pos.getY(i) < low + 0.002) gap = Math.max(gap, d.y + pos.getY(i) * d.sy - tile.hill!.at(x, z));
        for (const [mx, mz] of mids) out = Math.max(out, (x * mx + z * mz) / INR);
        for (const { pts } of paths) for (let k = 1; k < pts.length; k++) {
          const [ax, az] = pts[k - 1], ux = pts[k][0] - ax, uz = pts[k][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)));
          least = Math.min(least, Math.hypot(x - ax - ux * t, z - az - uz * t));
        }
      }
    }
  }
  ok(n > 20 && least > 0.118 && out < INR, `${theme.id}: ${n} paióis, o mais perto a ${least.toFixed(3)} do eixo da via e até ${out.toFixed(3)} do centro da peça`);
  ok(gap < 0, `${theme.id}: pé do paiol ${gap.toFixed(3)} acima do chão na encosta`);
  near.push(`${theme.id} ${n} a ${least.toFixed(3)}, pé ${gap.toFixed(3)}`);
}

// Peça especial Estação: torre do relógio só onde há trem.
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const k = buildTile([T.Rail, T.Village, T.Grass, T.Rail, T.Grass, T.Grass], 7, theme, { special: 'station', houses: lib.houseMeta }).decos.map((d) => d.key.replace(':epoca', ''));
  const want = theme.vehicle === 'steam' ? 'special:station' : 'terminus';
  ok(k.includes(want) && !k.includes(want === 'terminus' ? 'special:station' : 'terminus'), `${theme.id}: a Estação usa ${want}`);
}
if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log('paiois ok:', weights.join(', '), '| da via:', near.join(', '));
