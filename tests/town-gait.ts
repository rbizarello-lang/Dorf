// Passo natural (`easyGait`: `Town.easy` e `AnimPool.sway`), em Node, sem GPU: a gente parte e para sem tranco, não atravessa quem vem de
// frente, continua chegando aonde ia e não entra em parede para dar passagem. A mesma partida corre com e sem o passo natural.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { hexToWorld } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { buildTile, waterReach } from '../src/render/tileBuilder';
import { groundOf } from '../src/render/walkGrid';
import { THEMES } from '../src/themes/themes';

const only = process.env.TOWN_THEME, seed = Number(process.env.TOWN_SEED ?? 20261223), SECONDS = Number(process.env.TOWN_S ?? 80), DT = 1 / 20;
const lib = new Lib(), sum = [{ met: 0, near: 0, trips: 0, walk: 0, jolt: 0, wall: 0 }, { met: 0, near: 0, trips: 0, walk: 0, jolt: 0, wall: 0 }];

for (const theme of THEMES) {
  if (only ? theme.id !== only : !['holanda', 'provenca', 'oriental', 'novainglaterra'].includes(theme.id)) continue;
  lib.applyTheme(theme);
  const game = new Game(42, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('zen'), 42) }, []), rnd = mulberry32(5);
  while (game.current && game.board.list.length < 61) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    if (!game.place(m.q, m.r)) break;
  }
  const { board } = game, rails = theme.vehicle === 'steam' || theme.vehicle === 'maglev';
  lib.setEra(board.era);
  const grounds = board.list.map((p) => {
    const b = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, continuous: true, center: p.index === 0, eraMark: p.eraMark });
    return [p.key, groundOf(b, p.def, p.rot, (k, side, sy) => lib.foot(k, side, sy), rails, () => waterReach(p.def.edges, p.def.seed, undefined, p.def.special))] as const;
  });
  const mid = board.list.reduce((a, p) => ((a.x += hexToWorld(p.q, p.r).x / board.list.length), (a.z += hexToWorld(p.q, p.r).z / board.list.length), a), { x: 0, z: 0 });
  for (const easy of [false, true]) {
    // Na Nova Inglaterra, uma semente em que os rebanhos de antes se cruzavam.
    Math.random = mulberry32(theme.id === 'novainglaterra' ? 10 : seed);
    const life = new Life(lib, new THREE.Group());
    life.reset(theme);
    const town = life.town!;
    assert(town.easy, 'o passo natural é o padrão');
    town.easy = easy;
    for (const [k, g] of grounds) life.setGround(k, g);
    life.sync(board);
    Object.assign(life.focus, { ...mid, dist: 20 });
    life.update(DT, 20);
    town.settle();
    // Rebanhos: cada marcha reserva as peças por onde passa, e um não atravessa o outro (antes, sim).
    if (theme.id === 'novainglaterra') {
      let through = 0, march = 0;
      for (let t = 0; t < 400; t += DT) {
        life.update(DT, 20);
        const { herds } = town;
        for (const o of herds) march += +(o.wait <= 0);
        for (let i = 0; i < herds.length; i++) for (let j = 0; j < i; j++) if (herds[i].beasts.some((p) => herds[j].beasts.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 0.035))) through += DT;
      }
      console.log(`${theme.id.padEnd(10)} ${easy ? 'natural' : 'antes  '} ${town.herds.length} rebanhos, ${(march * DT).toFixed(0)} s de marcha, ${through.toFixed(1)} s um dentro do outro`);
      assert(easy || through > 2, 'a semente dos rebanhos não mostra mais o cruzamento de antes');
      if (easy) assert(through < 0.5 && march * DT > 300, 'rebanhos se atravessam ou deixaram de andar');
      continue;
    }
    const last = new Map<object, { x: number; z: number; v: number; phase: string }>(), one = sum[+easy];
    let jolt = 0, met = 0, near = 0, trips = 0, walk = 0, wall = 0, ms = 0;
    for (let t = 0; t < SECONDS; t += DT) {
      const a = performance.now();
      life.update(DT, 20);
      ms += performance.now() - a;
      const pts = town.cast.map((w) => ({ w, x: w.x - Math.sin(w.heading) * w.side, z: w.z + Math.cos(w.heading) * w.side, go: 0 }));
      for (const p of pts) {
        const { w } = p, l = last.get(w), v = l ? Math.hypot(w.x - l.x, w.z - l.z) / DT : 0;
        if (l && w.vis >= 1) {
          jolt += +(Math.abs(v - l.v) > 0.02);
          if (v > 0.012) walk++, (p.go = 1), (wall += +(town.openAt(p.x, p.z) === false));
          if (l.phase === 'ida' && w.phase === 'la') trips++;
        }
        last.set(w, { x: w.x, z: w.z, v, phase: w.phase });
      }
      // Encontros: dois à vista a menos de um corpo um do outro (0,02), com um deles andando; quem saiu junto não conta.
      for (let i = 0; i < pts.length; i++) for (let j = 0; j < i; j++) {
        const p = pts[i], q = pts[j];
        if (!(p.go || q.go) || p.w.vis < 1 || q.w.vis < 1 || p.w.lead === q.w || q.w.lead === p.w || (p.w.lead && p.w.lead === q.w.lead)) continue;
        const d = Math.hypot(p.x - q.x, p.z - q.z);
        if (d < 0.06) near++;
        if (d < 0.02) met++;
      }
    }
    console.log(`${theme.id.padEnd(10)} ${easy ? 'natural' : 'antes  '} ${town.cast.length} pessoas | tranco ${((1000 * jolt) / walk).toFixed(2)} por mil passos | um dentro do outro ${((1000 * met) / walk).toFixed(2)} por mil passos (${((100 * met) / Math.max(1, near)).toFixed(0)}% de quem se cruza) | ${trips} chegadas | fora do chão livre ${((100 * wall) / walk).toFixed(2)}% | ${(ms / (SECONDS / DT)).toFixed(2)} ms`);
    one.met += met, one.near += near, one.trips += trips, one.walk += walk, one.jolt += jolt, one.wall += wall;
  }
}

const [was, now] = sum.map((o) => ({ met: o.met / o.walk, jolt: o.jolt / o.walk, wall: o.wall / o.walk, trips: o.trips }));
console.log(`um dentro do outro ${(1000 * was.met).toFixed(1)} -> ${(1000 * now.met).toFixed(1)}, tranco ${(1000 * was.jolt).toFixed(1)} -> ${(1000 * now.jolt).toFixed(1)} por mil passos; ${was.trips} -> ${now.trips} chegadas`);
assert(now.met < was.met * 0.5, 'dar passagem não reduziu à metade quem se atravessa');
assert(now.jolt < was.jolt * 0.5, 'partidas e paradas continuam de tranco');
assert(now.trips > was.trips * 0.75, 'a gente deixou de chegar aonde ia');
assert(now.wall < was.wall * 1.25, 'o desvio joga gente para dentro das coisas');
