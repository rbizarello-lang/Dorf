// O que divide o mesmo chão numa peça, nos nove temas com `buildTile` em Node:
//   1. nenhuma planta dentro da planta baixa do celeiro da Paisagem viva (o stolp da Holanda é maior que os outros);
//   2. quem trabalha no moinho de vento (vila + plantação) fica fora do pé de pedra no vai e vem inteiro;
//   3. todo cacho de fruta (`berry`) tem a moita dele no mesmo ponto: os cachos sozinhos ficariam no ar.
import type { HillProfile } from '../src/core/hills';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { fruitBush } from '../src/render/kits/flora';
import { Lib } from '../src/render/lib';
import { developBuild } from '../src/render/livingBuild';
import { buildTile } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const check = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};
const HILL: HillProfile = { stage: 2, landform: 'Encosta', shoulders: [0.49, 0.46, 0.3, 0.17, 0.22, 0.24], rims: [0.31, 0, 0, 0, 0, 0] };
const LAND = [T.Grass, T.Forest, T.Field, T.Village, T.Water, T.Rail];
const lib = new Lib();
const pick = mulberry32(29);
let barns = 0, berries = 0, mills = 0;
for (const theme of THEMES) {
  lib.applyTheme(theme);
  // A planta baixa é a da parede, pelos vértices rentes ao chão: sob o beiral a planta pode ficar.
  const pos = lib.geo('barn').attributes.position, min = { x: 0, z: 0 }, max = { x: 0, z: 0 };
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0.012) continue;
    const x = pos.getX(i), z = pos.getZ(i);
    (min.x = Math.min(min.x, x)), (max.x = Math.max(max.x, x)), (min.z = Math.min(min.z, z)), (max.z = Math.max(max.z, z));
  }
  if (process.env.VERBOSE) console.log(theme.id, theme.barn.style, [min.x, max.x, min.z, max.z].map((v) => (v * 1.9).toFixed(3)).join(' '));
  let buried = 0, loose = 0, was = 0;
  for (let seed = 1; seed <= 160; seed++) {
    // Metade das peças é de lavoura e prado (celeiro), a outra mistura tudo (rio, estrada e mata, onde as limpezas tiram moitas).
    const edges = Array.from({ length: 6 }, () => (seed % 2 ? (pick() < 0.6 ? T.Field : T.Grass) : LAND[Math.floor(pick() * LAND.length)]));
    const tile = buildTile(edges, seed, theme, { detail: 1, tier: 3, houses: lib.houseMeta, hill: seed % 3 ? undefined : HILL });
    const farm = new Set(tile.decos.filter((d) => d.key === 'barn'));
    developBuild(tile, edges, [3, 3, 3, 3, 3, 3], theme.barn.style);
    for (const b of tile.decos) {
      if (b.key !== 'barn' || farm.has(b)) continue;
      barns++;
      const c = Math.cos(b.ry), s = Math.sin(b.ry);
      const inside = tile.decos.some((d) => {
        if (!/^(crop:|row:|grass|flower|bush|berry)/.test(d.key)) return false;
        const dx = d.x - b.x, dz = d.z - b.z, u = (dx * c - dz * s) / b.sx, v = (dx * s + dz * c) / b.sz;
        return u > min.x && u < max.x && v > min.z && v < max.z;
      });
      if (inside) buried++;
    }
    const host = fruitBush(theme);
    for (const d of tile.decos) {
      if (d.key !== 'berry') continue;
      berries++, was++;
      if (!tile.decos.some((o) => o.key === host && o.x === d.x && o.z === d.z)) loose++;
    }
  }
  if (theme.mill === 'windmill') {
    const p = lib.geo('mill').attributes.position;
    let foot = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.012) foot = Math.max(foot, Math.hypot(p.getX(i), p.getZ(i)));
    for (let sector = 0; sector < 6; sector++) {
      const edges = Array.from({ length: 6 }, (_, i) => (i === sector ? T.Field : T.Village));
      const { decos } = buildTile(edges, 7 + sector, theme, { detail: 1, houses: lib.houseMeta, synergies: [{ sector, kind: 'mill' }] });
      const mill = decos.find((d) => d.key === 'mill')!;
      // O vai e vem de `Life.updateFolk`: 0,12 para a frente (+x local).
      const f = decos.find((d) => d.key === 'folk:sack')!;
      const gap = Math.min(...[0, 0.03, 0.06, 0.09, 0.12].map((t) => Math.hypot(f.x + Math.cos(f.ry) * t - mill.x, f.z - Math.sin(f.ry) * t - mill.z))) - foot * mill.sx;
      check(gap > 0.012 && gap < 0.05, `${theme.id}, setor ${sector}: o moleiro a ${gap.toFixed(3)} do pé do moinho`);
    }
    mills++;
  }
  check(!buried, `${theme.id}: ${buried} celeiros com planta dentro da parede`);
  check(!loose, `${theme.id}: ${loose} de ${was} cachos de fruta sem moita`);
}
check(barns > 200, `só ${barns} celeiros: o teste não mede nada`);
check(mills > 0, 'nenhum tema com moinho de vento');
check(berries > 40, `só ${berries} cachos de fruta: o teste não mede nada`);
console.log(`celeiro e fruta: ${barns} celeiros, ${berries} cachos, ${fails} falhas`);
if (fails) process.exit(1);
