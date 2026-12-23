// O dia da vila e o mundo que responde (tabuleiro vivo, leva 2: `townDay.ts` e a parte dela no `Town` e no `Life`), em Node, sem GPU: a
// hora e a chuva enchem e esvaziam a rua com a gente andando, sem ninguém sumir nem saltar; a feira junta gente sem empilhar; a peça que
// pousa é olhada por quem está perto; pela estrada nova chega quem se hospeda; o portal da estrada deixa passar pelo vão.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, hexToWorld, hkey } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { buildTile, waterReach } from '../src/render/tileBuilder';
import { CAST_MAX } from '../src/render/town';
import { groundOf, WalkGrid, type WalkGround } from '../src/render/walkGrid';
import { THEMES } from '../src/themes/themes';

const only = process.env.TOWN_THEME;
Math.random = mulberry32(Number(process.env.TOWN_SEED ?? 20261223));
const lib = new Lib();
let gates = 0, hosted = 0;

for (const theme of THEMES) {
  if (only ? theme.id !== only : !['holanda', 'inverno', 'capadocia'].includes(theme.id)) continue;
  lib.applyTheme(theme);
  const game = new Game(42, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('zen'), 42) }, []), rnd = mulberry32(5);
  while (game.current && game.board.list.length < 61) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    if (!game.place(m.q, m.r)) break;
  }
  const { board } = game, life = new Life(lib, new THREE.Group()), rails = theme.vehicle === 'steam' || theme.vehicle === 'maglev';
  lib.setEra(board.era);
  life.reset(theme);
  const remake = new Map<number, () => WalkGround>();
  for (const p of board.list) {
    const b = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, continuous: true, center: p.index === 0, eraMark: p.eraMark });
    const make = () => groundOf(b, p.def, p.rot, (k, side, sy) => lib.foot(k, side, sy), rails, () => waterReach(p.def.edges, p.def.seed, undefined, p.def.special));
    remake.set(p.key, make);
    life.setGround(p.key, make());
    // O vão do portal, na linha da via, está aberto; o pilar, medido aqui nos vértices do pé dele, fechado.
    for (const d of make().things) if (d.key.startsWith('gate:')) {
      const grid = new WalkGrid(make()), pos = lib.geo(d.key)!.getAttribute('position');
      assert(grid.open(d.x, d.z), `${theme.id}: portal fechado no meio`);
      const foot: number[] = [];
      for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.02 && pos.getX(i) > 0) foot.push(pos.getX(i));
      const u = ((Math.min(...foot) + Math.max(...foot)) / 2) * d.sx;
      assert(!grid.open(d.x + u * Math.cos(d.ry), d.z - u * Math.sin(d.ry)), `${theme.id}: passa por dentro do pilar do portal`);
      gates++;
    }
  }
  const town = life.town!, mid = new THREE.Vector2();
  for (const p of board.list) mid.add(new THREE.Vector2(hexToWorld(p.q, p.r).x, hexToWorld(p.q, p.r).z).divideScalar(board.list.length));
  Object.assign(life.focus, { x: mid.x, z: mid.y, dist: 20 });
  assert(town.day, 'a leva 2 é o padrão');
  life.sync(board);
  // A estação travada do tema (inverno no Nórdico); nos outros, a primavera ou a de `TOWN_SEASON`.
  town.season = Number(process.env.TOWN_SEASON ?? theme.season ?? 0);

  const last = new Map<object, [number, number]>();
  /** Adianta o mundo e confere que ninguém salta nem some de repente à vista. */
  const run = (seconds: number, each?: () => void) => {
    for (let t = 0; t < seconds; t += 1 / 20) {
      const vis = new Map(town.cast.map((w) => [w, w.vis]));
      life.update(1 / 20, 20);
      const now = new Set(town.cast);
      for (const [w, v] of vis) assert(now.has(w) || v < 0.2, `${theme.id}: morador sumiu à vista`);
      for (const w of town.cast) {
        const l = w.vis > 0.1 ? last.get(w) : undefined;
        if (l) assert(Math.hypot(l[0] - w.x, l[1] - w.z) < 0.02, `${theme.id}: morador saltou`);
        last.set(w, [w.x, w.z]);
      }
      each?.();
    }
  };
  const out = () => town.cast.filter((w) => w.phase !== 'casa' && !w.leaving);
  const hour = (tod: string, night: number) => {
    town.setHour(tod);
    Object.assign(life, { night });
  };
  const share = (jobs: string[]) => out().filter((w) => jobs.includes(w.job)).length / Math.max(1, out().length);

  hour('dawn', 0.1);
  life.update(1 / 20, 20);
  town.settle();
  run(30);
  const morning = out().length, toil = share(['campo', 'mata', 'cais']);
  assert(morning > 80, `${theme.id}: manhã vazia (${morning})`);

  // Feira: gente parada em roda, cada um no seu lugar.
  hour('day', 0);
  let crowd = 0, tight = Infinity;
  run(165, () => {
    const f = town.fair;
    if (!f) return;
    const at = town.cast.filter((w) => w.job === 'feira' && w.phase === 'la' && w.dest?.p === f.p && Math.hypot(w.x - f.x, w.z - f.z) < 0.5);
    crowd = Math.max(crowd, at.length);
    for (const a of at) for (const b of at) if (a !== b) tight = Math.min(tight, Math.hypot(a.x - b.x, a.z - b.z));
  });
  assert(crowd >= 12, `${theme.id}: feira com ${crowd}`);

  hour('golden', 0.1);
  run(70);
  const evening = share(['campo', 'mata', 'cais']);
  assert(evening < toil * 0.75, `${theme.id}: a lida não acaba à tarde (${toil.toFixed(2)} de manhã, ${evening.toFixed(2)} à tarde)`);

  hour('dusk', 0.35);
  let lanterns = 0;
  const busy = out().length;
  run(40, () => (lanterns = Math.max(lanterns, town.slots['folk:watch'].filter((w) => w && !w.watch && w.phase !== 'casa').length)));
  assert(lanterns > 25, `${theme.id}: ${lanterns} lanternas ao entardecer, fora as dos vigias`);
  // A vila se recolhe e assim fica: sobra gente na rua, mas pouca.
  let dusk = 0, looks = 0;
  run(60);
  run(80, () => ((dusk += out().length), looks++));
  dusk = Math.round(dusk / looks);
  run(60);
  assert(out().length > 6, `${theme.id}: ninguém na rua no fim do entardecer`);
  assert(dusk > 6 && dusk < busy * 0.5, `${theme.id}: entardecer com ${dusk} de ${busy} na rua`);
  hour('night', 1);
  run(90);
  assert(out().every((w) => w.watch || w.phase === 'volta'), `${theme.id}: gente à toa de noite`);
  const late = out().filter((w) => !w.watch).length;
  assert(late <= 6 && out().some((w) => w.watch), `${theme.id}: ${late} fora de casa de noite, vigia ${out().length - late}`);
  for (const w of out()) assert.equal(w.kit, 'folk:watch', 'sem lanterna no escuro');

  // Chuva de dia: a rua se esvazia andando, e volta a encher.
  hour('day', 0);
  run(50);
  const dry = out().length;
  // Primeiro só na metade oeste: lá a gente corre para casa, na outra a vida segue.
  const west = () => out().filter((w) => w.x < mid.x).length, before = west();
  life.wet = (x) => +(x < mid.x);
  run(45);
  const under = west(), beside = out().length - under;
  assert(before > 10 && under < before * 0.35 && beside > (dry - before) * 0.5, `${theme.id}: chuva em meia vila ${before} → ${under}, no seco ${dry - before} → ${beside}`);
  life.wet = () => 1;
  // Quem foi à feira do lado seco ainda atravessa a vila de volta.
  run(95);
  const soaked = out().length;
  life.wet = () => 0;
  run(40);
  assert(dry > 30 && soaked < dry * 0.12 && out().length > dry * 0.5, `${theme.id}: chuva ${dry} → ${soaked} → ${out().length}`);

  // A galinha solta no caminho de quem anda sai da frente, não é atravessada.
  if (lib.geo('yard:hen')) {
    const flock = (life as unknown as { animals: { x: number; z: number }[] }).animals, pairs: { w: (typeof town.cast)[number]; hen: { x: number; z: number }; near: number }[] = [];
    for (const w of out().filter((o) => o.wait <= 0 && !o.talk && o.vis >= 1).slice(0, 60)) {
      life.addAnimal('yard:hen', new THREE.Matrix4().makeTranslation(w.x + Math.cos(w.heading) * 0.07, 0, w.z + Math.sin(w.heading) * 0.07), new THREE.Color(), undefined, 0.4);
      pairs.push({ w, hen: flock[flock.length - 1], near: Infinity });
    }
    run(2.5, () => pairs.forEach((o) => (o.near = Math.min(o.near, Math.hypot(o.w.x - o.hen.x, o.w.z - o.hen.z)))));
    const hit = pairs.filter((o) => o.near < 0.02).length;
    assert(pairs.length > 20 && hit <= 3, `${theme.id}: ${hit} de ${pairs.length} galinhas atravessadas`);
    flock.length = 0;
  }

  // A peça que pousa: quem está perto para e se vira; quem está longe segue; e todos retomam o caminho.
  const w0 = out().find((w) => !w.talk && w.wait <= 0 && w.vis >= 1)!, x = w0.x + 0.5, z = w0.z;
  const walking = out().filter((w) => !w.talk && w.wait <= 0 && w.vis >= 1), near = walking.filter((w) => Math.hypot(w.x - x, w.z - z) < 1.2), far = walking.filter((w) => Math.hypot(w.x - x, w.z - z) > 3);
  life.notice(board.list[0], x, z, true);
  assert(near.every((w) => w.gaze) && far.every((w) => !w.gaze), `${theme.id}: olhou quem não devia`);
  assert(near.length > 0 && far.length > 0);
  let turned = 0;
  run(2.2, () => (turned = Math.max(turned, near.filter((w) => w.gaze && Math.cos(w.heading - Math.atan2(z - w.z, x - w.x)) > 0.9).length)));
  assert(turned >= near.length * 0.6, `${theme.id}: ${turned} de ${near.length} se viraram`);
  run(5);
  assert(near.every((w) => !w.gaze), `${theme.id}: ficou olhando`);

  // Viajantes pela estrada que sai do mapa: chegam em grupo, entram numa casa e não ficam no elenco.
  for (const p of board.list) {
    if (!p.edges.some((e, i) => e === T.Rail && !board.tiles.has(hkey(p.q + DIRS[i][0], p.r + DIRS[i][1])))) continue;
    run(25);
    town.landed(p);
    let guests = 0;
    run(9, () => (guests = Math.max(guests, town.cast.filter((w) => w.guest).length)));
    if (!guests) continue;
    assert(guests >= 2 && guests <= 4 && town.cast.length <= CAST_MAX + 4, `${theme.id}: ${guests} viajantes`);
    run(150);
    assert(!town.cast.some((w) => w.guest), `${theme.id}: viajante que não se hospeda`);
    hosted++;
    break;
  }

  // O chão que muda debaixo de quem está parado leva a pessoa junto.
  const still = out().filter((w) => w.phase === 'la' && w.wait > 1), was = still.map((w) => w.y);
  life.groundRise = () => 0.05;
  for (const [k, make] of remake) life.setGround(k, make());
  life.update(1e-3, 20);
  assert(still.length > 0);
  still.forEach((w, i) => assert(w.y - was[i] > 0.03, `${theme.id}: parado no ar quando o chão muda (${was[i]} → ${w.y})`));
  console.log(`${theme.id}: manhã ${morning} fora (${(100 * toil).toFixed(0)}% na lida), feira ${crowd} (menor distância ${tight.toFixed(3)}), tarde ${(100 * evening).toFixed(0)}% na lida, ${lanterns} lanternas, ${late} tarde da noite, chuva ${dry} → ${soaked}`);
}
assert(only || gates > 0, 'nenhum portal no mapa: o teste dele não provou nada');
assert(only || hosted > 0, 'nenhum viajante: o teste não provou nada');
console.log(`${gates} portais com o vão livre, ${hosted} grupos hospedados`);
