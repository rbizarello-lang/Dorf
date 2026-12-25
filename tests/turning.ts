// Como os bichos viram (`turning.ts`), em Node, sem GPU: nenhum dá meia-volta num estalo nem gira feito pião. O teste lê as matrizes dos
// lotes, como a placa as desenha, e mede quanto cada figura girou em 1,5 s: pasto, fauna, rebanho, cão, filas da estrada e quem puxa e
// segue nos carros. Confere também que eles continuam no pedaço de chão deles, que ainda andam e pastam, e que fogem do susto.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { hexToWorld } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { synBase } from '../src/render/pieceSig';
import { buildTile, waterReach } from '../src/render/tileBuilder';
import { steer } from '../src/render/turning';
import { groundOf } from '../src/render/walkGrid';
import { THEMES } from '../src/themes/themes';

const only = process.env.TOWN_THEME, SECONDS = Number(process.env.TOWN_S ?? 90), DT = 1 / 30, HALF = (120 * Math.PI) / 180, WINDOW = 1.5;
/** O giro mais rápido de cada um, em rad/s: gado e filas devagar; cão, galinha e bicho assustado são mais ágeis. */
const most = (key: string) => (key === 'yard:hen' ? 6 : key === 'yard:dog' ? 2.5 : 1.7);
type Grazer = { key: string; x: number; z: number; hx: number; hz: number; heading: number; speed: number; pause: number; reach: number };

// O teto do giro, sem depender do sorteio da cena: no passo mais largo do pasto (0,06), a meia-volta não cabe na janela.
for (const speed of [0, 0.025, 0.04, 0.06]) {
  const a = { heading: 0, spin: 0 };
  let last = 0, wide = 0;
  const past: number[] = [0];
  for (let t = 0; t < 8; t += DT) {
    steer(a, Math.PI - 0.01, speed, DT);
    past.push((last = a.heading));
    if (past.length > WINDOW / DT + 1) past.shift();
    wide = Math.max(wide, last - past[0]);
  }
  assert(wide < HALF && last > 3, `a ${speed}, virou ${((wide * 180) / Math.PI).toFixed(0)}° em ${WINDOW} s e chegou a ${last.toFixed(2)}`);
}

for (const theme of THEMES) {
  if (only ? theme.id !== only : !['holanda', 'brasil'].includes(theme.id)) continue;
  Math.random = mulberry32(77);
  const lib = new Lib(), seed = 7, game = new Game(seed, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('zen'), seed) }, []), rnd = mulberry32(12);
  lib.applyTheme(theme);
  while (game.current && game.board.list.length < 80) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    if (!game.place(m.q, m.r)) break;
  }
  const rails = theme.vehicle === 'steam' || theme.vehicle === 'maglev', { board } = game, life = new Life(lib, new THREE.Group()), D = new THREE.Matrix4(), mid = { x: 0, z: 0 };
  lib.setEra(board.era);
  life.reset(theme);
  for (const p of board.list) {
    const widths = p.def.edges.map((t) => (t === T.Water ? 0.19 : 0)), o = hexToWorld(p.q, p.r), M = new THREE.Matrix4().makeRotationY((-p.rot * Math.PI) / 3).setPosition(o.x, 0, o.z);
    const b = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, continuous: true, center: p.index === 0, eraMark: p.eraMark, widths, synergies: synBase(p.synergies, p.rot) });
    life.setGround(p.key, groundOf(b, p.def, p.rot, (k, side, sy) => lib.foot(k, side, sy), false, () => waterReach(p.def.edges, p.def.seed, widths, p.def.special)));
    for (const d of b.decos) if (d.anim === 'wander') {
      D.compose(new THREE.Vector3(d.x, d.y, d.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), d.ry), new THREE.Vector3(d.sx, d.sy, d.sz)).premultiply(M);
      life.addAnimal(d.key, D, d.color ?? new THREE.Color(1, 1, 1), d.when, d.key.startsWith('yard:') ? 0.4 : 1, d.herdArc);
    }
    mid.x += o.x / board.list.length;
    mid.z += o.z / board.list.length;
  }
  // O three sorteia um id por geometria: sem recomeçar aqui, qualquer kit novo mudava a cena medida.
  Math.random = mulberry32(77);
  life.sync(board);
  Object.assign(life.focus, { ...mid, dist: 20 });
  life.town!.season = 1;
  life.town!.setHour('day');
  for (let t = 0; t < 10; t += DT) life.update(DT, 8);

  const inside = life as unknown as { pools: Map<string, { mesh: THREE.InstancedMesh }>; animals: Grazer[] };
  type Seen = { x: number; z: number; h: number; past: [number, number][]; way: number[] };
  const seen = new Map<string, Seen[]>(), sum = new Map<string, { n: number; fast: number; half: number }>();
  const stray = { pen: 0, free: 0 }, walked = new Map<Grazer, number>();
  let grazing = 0, frames = 0, turns = 0, wavering = 0;
  for (let t = 0; t < SECONDS; t += DT, frames++) {
    const was = inside.animals.map((a) => [a.x, a.z]);
    life.update(DT, 8);
    inside.animals.forEach((a, i) => {
      const far = Math.hypot(a.x - a.hx, a.z - a.hz);
      if (a.key === 'animal') stray.pen = Math.max(stray.pen, far);
      else if (a.key.startsWith('fauna:')) stray.free = Math.max(stray.free, far);
      walked.set(a, (walked.get(a) ?? 0) + Math.hypot(a.x - was[i][0], a.z - was[i][1]));
      grazing += +(a.pause > 0);
    });
    for (const [key, p] of inside.pools) {
      // O trem não conta: a locomotiva segue o trilho e inverte o sentido na estação.
      if (!/^(animal|fauna:|yard:|drove:|vehicle:)/.test(key) || (rails && key.startsWith('vehicle:'))) continue;
      const a = p.mesh.instanceMatrix.array, list = seen.get(key) ?? [], o = sum.get(key) ?? { n: 0, fast: 0, half: 0 };
      seen.set(key, list);
      sum.set(key, o);
      list.length = Math.min(list.length, p.mesh.count);
      o.n = Math.max(o.n, p.mesh.count);
      for (let i = 0; i < p.mesh.count; i++) {
        const e = i * 16, x = a[e + 12], z = a[e + 14], h = Math.atan2(a[e + 2], a[e]), s = list[i];
        // A vaga do lote mudou de dono: não é giro.
        if (!s || Math.hypot(x - s.x, z - s.z) > 0.02) {
          list[i] = { x, z, h, past: [[t, h]], way: [] };
          continue;
        }
        const d = Math.atan2(Math.sin(h - s.h), Math.cos(h - s.h)), all = s.past[s.past.length - 1][1] + d;
        s.past.push([t, all]);
        while (s.past[0][0] < t - WINDOW) s.past.shift();
        o.fast = Math.max(o.fast, Math.abs(d) / DT);
        if (s.past.some(([, q]) => Math.abs(q - all) > HALF)) (o.half++, (s.past = [[t, all]]));
        Object.assign(s, { x, z, h });
        // A meia-volta de quem puxa é um arco só: ele não começa para um lado e desiste.
        if (key !== 'vehicle:head' && key !== 'drove:lead') continue;
        s.way.push(d);
        if (s.way.length > 5 / DT) s.way.shift();
        const net = Math.abs(s.way.reduce((p, v) => p + v, 0));
        if (net < 2.8) continue;
        turns++;
        if (s.way.reduce((p, v) => p + Math.abs(v), 0) > net + 0.7) wavering++;
        s.way = [];
      }
    }
  }
  const deg = (r: number) => ((r * 180) / Math.PI).toFixed(0);
  console.log(`${theme.id}: ${[...sum].filter(([, o]) => o.n).map(([k, o]) => `${k} ${o.n}, até ${deg(o.fast)}°/s, ${o.half} bruscos`).join(' | ')}`);
  for (const [key, o] of sum) {
    if (!o.n) continue;
    assert(o.fast < most(key), `${theme.id}: ${key} girou a ${deg(o.fast)}°/s`);
    if (!key.startsWith('yard:')) assert.equal(o.half, 0, `${theme.id}: ${key} deu ${o.half} meias-voltas num estalo`);
  }
  assert(sum.get('animal')!.n > 10 && (rails || sum.get('vehicle:car')!.n > 1), `${theme.id}: a cena tem pasto e estrada`);
  console.log(`  ${turns} meias-voltas na estrada, ${wavering} com ida e volta`);
  assert(rails || (turns > 3 && !wavering), `${theme.id}: ${wavering} de ${turns} meias-voltas mudaram de lado no meio`);
  assert(theme.drove ? sum.get('drove:packA')!.n > 1 : true, `${theme.id}: a fila anda`);
  assert(stray.pen < 0.0095 && stray.free < 0.13, `${theme.id}: saíram do pedaço deles: ${stray.pen.toFixed(4)} e ${stray.free.toFixed(3)}`);
  const pen = inside.animals.filter((a) => a.key === 'animal'), moved = pen.filter((a) => walked.get(a)! > 0.004).length / pen.length, rest = grazing / frames / inside.animals.length;
  console.log(`  no pasto, ${(moved * 100).toFixed(0)}% trocaram de lugar; parados ${(rest * 100).toFixed(0)}% do tempo; longe do lugar deles: ${stray.pen.toFixed(4)} e ${stray.free.toFixed(3)}`);
  assert(moved > 0.85 && rest > 0.35 && rest < 0.85, `${theme.id}: o pasto continua vivo`);

  // Uma peça pousa ao lado: quem anda solto termina o susto mais longe dela, e ninguém gira num estalo.
  const free = inside.animals.filter((a) => a.key.startsWith('fauna:')), from = free.map((a) => ({ a, x: a.x + 0.25 * Math.cos(a.heading), z: a.z + 0.25 * Math.sin(a.heading) }));
  let fled = 0, quick = 0;
  for (const { a, x, z } of from) {
    const d = Math.hypot(a.x - x, a.z - z);
    Object.assign(a, { fright: { x, z, t: 1.6 } });
    for (let t = 0, h = a.heading; t < 1.6; t += DT, h = a.heading) {
      life.update(DT, 8);
      quick = Math.max(quick, Math.abs(a.heading - h) / DT);
    }
    fled += +(Math.hypot(a.x - x, a.z - z) > d - 0.004);
  }
  if (free.length) console.log(`  susto de frente: ${fled} de ${free.length} se afastaram, girando a até ${deg(quick)}°/s`);
  assert(fled >= free.length * 0.9 && quick < 3.2, `${theme.id}: o susto`);
}
console.log('turning: ok');
