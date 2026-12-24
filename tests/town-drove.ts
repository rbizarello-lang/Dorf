// Tropa de mulas (tabuleiro vivo, leva 3: `Theme.drove` e a parte dela no `Life`), em Node, sem GPU: a fila sai inteira, uma por rede de
// estrada e no máximo três no mapa; ninguém salta de lugar nem sai do mapa, o espaço entre as mulas se mantém, a fila fica na estrada
// (peça com trilha, sem passar da borda fechada) e longe das coisas; carro nenhum passa por cima de quem vai na frente; e sem o campo
// no tema nada disso existe.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, hexToWorld, hkey, worldToHex } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { synBase } from '../src/render/pieceSig';
import { buildTile, waterReach } from '../src/render/tileBuilder';
import { groundOf, type WalkGround } from '../src/render/walkGrid';
import { THEMES } from '../src/themes/themes';

Math.random = mulberry32(Number(process.env.TOWN_SEED ?? 20261226));
const theme = THEMES.find((t) => t.drove)!, lib = new Lib(), TILES = Number(process.env.TOWN_TILES ?? 120), [lo, hi] = theme.drove!.mules;
lib.applyTheme(theme);

const seeds = (process.env.TOWN_SEEDS ?? '3,60,42').split(',').map(Number), bad = new Map<string, number>();
let samples = 0, trips = 0, full = 0, near = Infinity, crossed = 0, meets = 0, rubs = 0, tight = Infinity, facing = 0, brushed = 0;
for (const seed of seeds) {
  const game = new Game(seed, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('zen'), seed) }, []), rnd = mulberry32(seed + 5);
  const life = new Life(lib, new THREE.Group()), grounds = new Map<number, WalkGround>();
  lib.setEra(0);
  life.reset(theme);
  while (game.current && game.board.list.length < TILES) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    if (!game.place(m.q, m.r)) break;
  }
  const { board } = game;
  lib.setEra(board.era);
  for (const p of board.list) {
    const widths = p.def.edges.map((t) => (t === T.Water ? 0.19 : 0));
    const b = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, continuous: true, center: p.index === 0, eraMark: p.eraMark, widths, synergies: synBase(p.synergies, p.rot) });
    const g = groundOf(b, p.def, p.rot, (k, side) => lib.foot(k, side), false, () => waterReach(p.def.edges, p.def.seed, widths, p.def.special));
    grounds.set(p.key, g);
    life.setGround(p.key, g);
  }
  life.sync(board);
  Object.assign(life.focus, { x: 0, z: 0, dist: 12 });
  life.town!.season = 1;
  life.town!.setHour('day');
  const local = (wx: number, wz: number) => {
    const [q, r] = worldToHex(wx, wz), p = board.tiles.get(hkey(q, r));
    if (!p) return null;
    const o = hexToWorld(q, r), a = (p.rot * Math.PI) / 3, dx = wx - o.x, dz = wz - o.z;
    return { p, dx, dz, x: dx * Math.cos(a) + dz * Math.sin(a), z: dz * Math.cos(a) - dx * Math.sin(a) };
  };
  const list = () => [0, 1, 2, 3].map((i) => life.drovePos(i)).filter((o) => !!o);
  const last: { x: number; z: number }[][] = [], home: number[] = [];
  life.update(0.05, 6);
  const count = list().length;
  assert(count >= 1 && count <= 3, `semente ${seed}: ${count} tropas`);
  for (const o of list()) assert(o.at.length >= Math.min(lo, 5) + 2 && o.at.length <= hi + 2, `semente ${seed}: a fila nasceu com ${o.at.length}`), o.at.length >= lo + 2 && full++;
  for (let t = 0; t < 400; t += 0.05) {
    life.update(0.05, 6);
    const all = list();
    assert.equal(all.length, count, 'uma tropa sumiu ou apareceu sozinha');
    for (const [i, o] of all.entries()) {
      if (home[i] !== o.key) trips++, (home[i] = o.key);
      for (const [k, f] of o.at.entries()) {
        const l = last[i]?.[k], at = local(f.x, f.z);
        if (l) assert(Math.hypot(l.x - f.x, l.z - f.z) < 0.02, `semente ${seed}: ${k} da tropa ${i} saltou ${Math.hypot(l.x - f.x, l.z - f.z).toFixed(3)}`);
        assert(at, `semente ${seed}: ${k} da tropa ${i} saiu do mapa`);
        assert(at.p.edges.includes(T.Rail), `semente ${seed}: ${k} da tropa ${i} saiu da estrada`);
        // Rente ao traço: na borda aberta ninguém passa da peça, e o meio do corpo fica na mão dele.
        for (let e = 0; e < 6; e++) if (at.p.edges[e] !== T.Rail) {
          const c = hexToWorld(DIRS[e][0], DIRS[e][1]), n = Math.hypot(c.x, c.z);
          assert((at.dx * c.x + at.dz * c.z) / n < 0.8, `semente ${seed}: ${k} da tropa ${i} na beira que não é estrada`);
        }
        if (k) {
          const b = o.at[k - 1], d = Math.hypot(b.x - f.x, b.z - f.z);
          assert(d < 0.2, `semente ${seed}: buraco de ${d.toFixed(2)} na fila`);
        }
        samples++;
        const g = grounds.get(at.p.key)!;
        for (const d of g.things) {
          if (/^(gate|bridge|halt|station)/.test(d.key)) continue;
          const s = lib.foot(d.key);
          if (!s) continue;
          const dx = at.x - d.x, dz = at.z - d.z, c = Math.cos(d.ry), n = Math.sin(d.ry), lx = (dx * c - dz * n) / d.sx, lz = (dx * n + dz * c) / d.sz;
          if (lx > s[0] && lx < s[1] && lz > s[2] && lz < s[3]) bad.set(d.key, (bad.get(d.key) ?? 0) + 1);
        }
      }
      last[i] = o.at.map(({ x, z }) => ({ x, z }));
      // Na meia-volta a fila passa por ela mesma: quem vem e quem vai se cruzam sem que as cargas se toquem.
      for (const [k, f] of o.at.entries()) for (let j = k + 3; j < o.at.length; j++) {
        const g = o.at[j], d = Math.hypot(g.x - f.x, g.z - f.z);
        if (Math.cos(g.heading - f.heading) < -0.8 && d < 0.12) meets++, (tight = Math.min(tight, d)), (rubs += +(d < 0.075));
      }
      // Carro que vem de frente passa ao lado: a junta de bois (0,034 do lado de lá) e a carga da mula (0,031) não se tocam. Na curva e na
      // meia-volta os rumos não se opõem direito, e o que vale é a distância entre os meios.
      for (const c of life.cartList()) for (const f of o.at) {
        const dx = f.x - c.x, dz = f.z - c.z, along = Math.abs(dx * Math.cos(c.heading) + dz * Math.sin(c.heading)), side = Math.abs(dz * Math.cos(c.heading) - dx * Math.sin(c.heading));
        if (Math.cos(c.heading - f.heading) < -0.8 && along < 0.1 && side < 0.2) facing++, (brushed += +(Math.hypot(dx, dz) < 0.066));
      }
      // Carro que vem atrás, no mesmo sentido, não entra na fila.
      for (const c of life.cartList()) for (const f of o.at) if (Math.cos(c.heading - f.heading) > 0.8) {
        const d = Math.hypot(c.x - f.x, c.z - f.z);
        near = Math.min(near, d);
        if (d < 0.06) crossed++;
      }
    }
  }
}
const hits = [...bad.values()].reduce((a, b) => a + b, 0);
console.log(`tropa: ${full} filas inteiras, ${trips} peças percorridas; carro a ${near.toFixed(3)} da fila, ${crossed} quadros por cima; ${((100 * hits) / samples).toFixed(2)}% das ${samples} figuras sobre algo: ${[...bad].sort((a, b) => b[1] - a[1]).slice(0, 6).map((e) => e.join(' ')).join(', ')}`);
console.log(`carro de frente: ${facing} encontros, ${brushed} encostando`);
console.log(`meia-volta: ${meets} encontros, ${rubs} com as cargas se tocando, o mais perto a ${tight.toFixed(3)}`);
assert(facing > 500 && brushed < facing * 0.02, 'o carro que vem de frente encosta na tropa');
assert(meets > 500 && rubs === 0, 'as cargas se tocam quando a fila passa por ela mesma');
assert(full > 0 && trips > 12, 'a tropa quase não anda');
assert(hits / samples < 0.01, 'tropa dentro das coisas');
assert.equal(crossed, 0, 'carro por cima da tropa');
for (const other of THEMES.filter((t) => !t.drove)) {
  lib.applyTheme(other);
  assert(!lib.geo('drove:madrinha'), `${other.id}: tropa sem pedir`);
}
