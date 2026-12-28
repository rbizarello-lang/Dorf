// A fila de lanternas dos segredos (`procissao`: a Ronda Noturna, a noite de São João, o Obon), em Node, sem GPU: chamada com a câmera em
// qualquer lugar do mapa, inclusive no meio da água, ela anda por terra (com a água medida por este teste, não pela grade), dentro do
// tabuleiro; acaba no fim da trilha; e a peça refeita com o caminho aberto não a tira de cena, com ele fechado, sim.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { hexToWorld, hkey, worldToHex } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { synBase } from '../src/render/pieceSig';
import { RONDA, type Trail } from '../src/render/ronda';
import { buildTile, waterReach } from '../src/render/tileBuilder';
import { groundOf } from '../src/render/walkGrid';
import { THEMES } from '../src/themes/themes';

Math.random = mulberry32(20261228);
const themes = THEMES.filter((t) => t.eggs?.some((e) => e.effect.some((f) => f.kind === 'evento' && f.event === 'procissao')));
assert.ok(themes.length >= 5, 'os temas com a fila de lanternas');

const lib = new Lib();
let walks = 0, tries = 0, wetSpots = 0, points = 0;
for (const theme of themes) {
  lib.applyTheme(theme);
  for (const seed of [31, 7]) {
    const game = new Game(seed, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('zen'), seed) }, []), rnd = mulberry32(seed + 5);
    while (game.current && game.board.list.length < 45) {
      const m = game.bestMove(rnd);
      if (!m) break;
      game.rot = m.rot;
      if (!game.place(m.q, m.r)) break;
    }
    const { board } = game, life = new Life(lib, new THREE.Group()), reach = new Map<number, (x: number, z: number) => number>();
    lib.setEra(board.era);
    life.reset(theme);
    for (const p of board.list) {
      const widths = p.def.edges.map((t) => (t === T.Water ? 0.19 : 0));
      const b = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, continuous: true, center: p.index === 0, eraMark: p.eraMark, widths, synergies: synBase(p.synergies, p.rot) });
      const water = () => waterReach(p.def.edges, p.def.seed, widths, p.def.special);
      if (p.edges.includes(T.Water)) reach.set(p.key, water()!);
      life.setGround(p.key, groundOf(b, p.def, p.rot, (k, side, sy) => lib.foot(k, side, sy), false, water));
    }
    life.sync(board);
    /** Distância do ponto do mundo à água da peça dele; null = fora do tabuleiro. */
    const shore = (wx: number, wz: number) => {
      const [q, r] = worldToHex(wx, wz), p = board.tiles.get(hkey(q, r));
      if (!p) return null;
      const o = hexToWorld(q, r), a = (p.rot * Math.PI) / 3, dx = wx - o.x, dz = wz - o.z;
      return { p, d: reach.get(p.key)?.(dx * Math.cos(a) + dz * Math.sin(a), dz * Math.cos(a) - dx * Math.sin(a)) ?? Infinity };
    };
    // Por dentro do `Life`: o pedido, os passos da busca e a trilha que a fila recebe.
    const inner = life as any;
    for (const p of board.list) {
      const o = hexToWorld(p.q, p.r);
      if (shore(o.x, o.z)!.d < 0) wetSpots++;
      tries++;
      life.resetRoutes();
      life.lanterns(o.x, o.z, new THREE.Color('#ff8a2a'));
      for (let i = 0; i < RONDA.tiles + 3; i++) inner.updatePassages(0);
      const trail = inner.passages[0]?.trail as Trail | undefined;
      if (!trail) continue;
      // A fila inteira passa e sai de cena.
      if (!walks) {
        const drawn = () => life.pools.get('egg:folk')!.count;
        for (let i = 0; i < 130; i++) inner.updatePassages(0.1);
        assert.equal(drawn(), 5, 'cinco de lanterna em fila');
        for (let i = 0; i < 1000; i++) inner.updatePassages(0.1);
        assert.ok(!inner.passages.length && drawn() === 0, 'a fila acaba');
      }
      // Refeita uma peça da trilha (encosta, casa nova): com o caminho aberto a fila segue; fechado, ela se apaga.
      if (walks === 1) {
        const [mx, , mz] = trail.pts[trail.pts.length >> 1], key = shore(mx, mz)!.p.key, step = () => { for (let i = 0; i < 40; i++) inner.updatePassages(0.1); };
        life.setGround(key, inner.town.grounds.get(key));
        step();
        assert.equal(inner.passages.length, 1, 'peça refeita com o caminho aberto: a fila segue');
        const ground = inner.town.grounds.get(key);
        life.setGround(key, null);
        step();
        assert.equal(inner.passages.length, 0, 'caminho fechado: a fila se apaga');
        life.setGround(key, ground);
      }
      walks++;
      const long = trail.cum[trail.cum.length - 1];
      assert.ok(long >= RONDA.least * 0.9 && long <= RONDA.long + 0.1, `${theme.id} ${seed}: trilha de ${long.toFixed(2)}`);
      trail.pts.forEach(([x, , z], i) => {
        points++;
        const s = shore(x, z);
        assert.ok(s, `${theme.id} ${seed}: fora do tabuleiro em ${x.toFixed(2)}, ${z.toFixed(2)}`);
        assert.ok(s.d > 0, `${theme.id} ${seed}: sobre a água (${s.d.toFixed(3)}) na peça ${s.p.q},${s.p.r}`);
        if (i) assert.ok(Math.hypot(x - trail.pts[i - 1][0], z - trail.pts[i - 1][2]) < 0.16, `${theme.id} ${seed}: salto na trilha`);
      });
    }
  }
}
assert.ok(wetSpots > 10, `poucos pedidos no meio da água (${wetSpots})`);
assert.ok(walks > tries * 0.85, `só ${walks} de ${tries} pedidos acharam por onde andar`);
console.log(`ronda: ${walks} de ${tries} pedidos com trilha (${wetSpots} no meio da água), ${points} pontos em terra, em ${themes.length} temas`);
