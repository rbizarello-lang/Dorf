// Onde ficam as construções da lavoura (o celeiro da Paisagem viva e o sítio de `Theme.farmstead`): a planta baixa inteira, tirada da geometria,
// contra as paredes dos vizinhos e a malha de água. Quem escolhe o lugar (`livingBuild.ts`, `tileBuilder.ts`) usa círculos e uma largura de casa
// só; aqui valem os retângulos de cada kit, giro a giro. E a maioria tem de estar no tamanho do desenho, não no de reserva.
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { barnSize, developBuild, GROW } from '../src/render/livingBuild';
import { buildTile, type Deco } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

type P = [number, number];
const lib = new Lib(), LAND = [T.Field, T.Field, T.Field, T.Village, T.Village, T.Grass, T.Forest, T.Water, T.Road];
/** Os quatro cantos da planta rente ao chão, no lugar. */
const corners = (d: Deco, feet: Map<string, number[]>): P[] => {
  let f = feet.get(d.key);
  if (!f) {
    const p = lib.geo(d.key)!.attributes.position;
    f = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.03) f = [Math.min(f[0], p.getX(i)), Math.max(f[1], p.getX(i)), Math.min(f[2], p.getZ(i)), Math.max(f[3], p.getZ(i))];
    feet.set(d.key, f);
  }
  const c = Math.cos(d.ry), s = Math.sin(d.ry);
  return ([[f[0], f[2]], [f[1], f[2]], [f[1], f[3]], [f[0], f[3]]] as P[]).map(([u, v]) => [d.x + u * d.sx * c + v * d.sz * s, d.z - u * d.sx * s + v * d.sz * c]);
};
/** Quanto um retângulo entra no outro (eixos separadores); negativo = a folga entre eles. */
const overlap = (a: P[], b: P[]) => {
  let least = Infinity;
  for (const q of [a, b]) for (let i = 0; i < 2; i++) {
    const nx = q[i + 1][1] - q[i][1], nz = q[i][0] - q[i + 1][0], l = Math.hypot(nx, nz);
    const [u, v] = [a, b].map((r) => r.map(([x, z]) => (x * nx + z * nz) / l));
    least = Math.min(least, Math.min(Math.max(...u), Math.max(...v)) - Math.max(Math.min(...u), Math.min(...v)));
  }
  return least;
};
/** Parte da planta sobre a malha de água, em 49 pontos. */
const wet = (w: Float32Array, q: P[]) => {
  let n = 0;
  for (let k = 0; k < 49; k++) {
    const u = (k % 7) / 6, v = Math.floor(k / 7) / 6;
    const x = q[0][0] + (q[1][0] - q[0][0]) * u + (q[3][0] - q[0][0]) * v, z = q[0][1] + (q[1][1] - q[0][1]) * u + (q[3][1] - q[0][1]) * v;
    for (let i = 0; i < w.length; i += 9) {
      const turn = [0, 3, 6].map((a) => {
        const b = (a + 3) % 9;
        return (w[i + b] - w[i + a]) * (z - w[i + a + 2]) - (w[i + b + 2] - w[i + a + 2]) * (x - w[i + a]);
      });
      if (turn.every((t) => t >= 0) || turn.every((t) => t <= 0)) {
        n++;
        break;
      }
    }
  }
  return n / 49;
};

/** O celeiro que a Paisagem viva pôs: lugar e tamanho. */
const spotOf = (tile: ReturnType<typeof buildTile>, before: Set<Deco>) => tile.decos.filter((d) => d.key === 'barn' && !before.has(d)).map((d) => [d.x, d.z, d.sx].join(' ')).join();

const sum = { viva: { all: 0, wall: 0, wet: 0, full: 0 }, sitio: { all: 0, wall: 0, wet: 0, full: 0 } };
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const feet = new Map<string, number[]>();
  for (let seed = 1; seed <= 300; seed++) {
    const r = mulberry32(seed * 77 + 1), edges = Array.from({ length: 6 }, () => LAND[Math.floor(r() * LAND.length)]);
    if (!edges.includes(T.Field)) continue;
    const tile = buildTile(edges, seed * 7919, theme, { detail: 1, houses: lib.houseMeta }), before = new Set(tile.decos);
    developBuild(tile, edges, [3, 3, 3, 3, 3, 3], theme.barn.style);
    // O mesmo celeiro com a vizinha pequena ou crescida: quem joga não o vê trocar de lado.
    if (edges.includes(T.Village)) {
      const young = buildTile(edges, seed * 7919, theme, { detail: 1, houses: lib.houseMeta }), old = new Set(young.decos);
      developBuild(young, edges, [3, 3, 3, 0, 3, 3], theme.barn.style);
      assert.equal(spotOf(young, old), spotOf(tile, before), `${theme.id} (${edges}, ${seed}): o celeiro mudou quando a vila cresceu`);
    }
    const walls = tile.decos.filter((d) => /^(wall:|shed|landmark|mill$)/.test(d.key)).map((d) => corners(d, feet));
    for (const d of tile.decos) {
      if (!/^(barn|farm:)/.test(d.key)) continue;
      const lively = d.key === 'barn' && !before.has(d), one = lively ? sum.viva : sum.sitio, q = corners(d, feet);
      one.all++;
      one.wall += +walls.some((w) => overlap(q, w) > 0.03);
      one.wet += +(wet(tile.water, q) > 0.1);
      one.full += +(d.sx > (lively ? (barnSize(theme.barn.style) + GROW.barn) / 2 + GROW.barnUp + 0.01 : 2.05));
    }
  }
}
for (const [name, n] of Object.entries(sum)) {
  console.log(`${name}: ${n.all} construções, ${n.wall} dentro de uma parede, ${n.wet} na água, ${n.full} no tamanho do desenho`);
  assert(n.all > 50, `${name}: amostra pequena`);
  // Antes de 28/12/2026 eram 4,4% dentro de uma parede e 0,9% na água; com o celeiro maior e só o meio conferido, 10% e 2,8%.
  assert(n.wall <= n.all * 0.04, `${name}: ${n.wall} de ${n.all} dentro de uma parede`);
  assert(n.wet <= n.all * 0.003, `${name}: ${n.wet} de ${n.all} na água`);
  assert(n.full >= n.all * (name === 'viva' ? 0.8 : 0.95), `${name}: só ${n.full} de ${n.all} no tamanho do desenho`);
}
