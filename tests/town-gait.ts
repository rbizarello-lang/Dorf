// Passo natural (`easyGait`: `Town.easy` e `AnimPool.sway`), em Node, sem GPU: a gente parte e para sem tranco (também quando para para ver
// uma peça pousar), não atravessa quem vem de frente, continua chegando aonde ia, não entra em parede para dar passagem, balança o corpo ao
// andar e olha em volta enquanto espera. A mesma partida corre com e sem o passo natural.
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
const looks = [{ gazes: 0, snaps: 0 }, { gazes: 0, snaps: 0 }];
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
  const start = (easy: boolean, luck: number) => {
    Math.random = mulberry32(luck);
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
    return { life, town };
  };
  // Rebanhos: cada marcha reserva as peças por onde passa, e um não atravessa o outro (antes, sim). O cruzamento de antes depende do sorteio e
  // do mapa: procura entre oito sementes a primeira em que ele aparece, e é nela que o passo natural tem de passar.
  if (theme.id === 'novainglaterra') {
    const cross = (easy: boolean, luck: number) => {
      const { life, town } = start(easy, luck);
      let through = 0, march = 0;
      for (let t = 0; t < 400; t += DT) {
        life.update(DT, 20);
        const { herds } = town;
        for (const o of herds) march += +(o.wait <= 0);
        for (let i = 0; i < herds.length; i++) for (let j = 0; j < i; j++) if (herds[i].beasts.some((p) => herds[j].beasts.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 0.035))) through += DT;
      }
      console.log(`${theme.id.padEnd(10)} ${easy ? 'natural' : 'antes  '} semente ${luck}: ${town.herds.length} rebanhos, ${(march * DT).toFixed(0)} s de marcha, ${through.toFixed(1)} s um dentro do outro`);
      return { through, march: march * DT };
    };
    const luck = [1, 2, 3, 4, 5, 6, 7, 8].find((n) => cross(false, n).through > 2);
    assert(luck, 'nenhuma das oito sementes mostra o cruzamento de antes');
    const now = cross(true, luck);
    assert(now.through < 0.5 && now.march > 300, 'rebanhos se atravessam ou deixaram de andar');
    continue;
  }
  for (const easy of [false, true]) {
    const { life, town } = start(easy, seed);
    const last = new Map<object, { x: number; z: number; v: number; phase: string }>(), one = sum[+easy];
    // O corpo de quem anda, lido na matriz que vai para a placa: inclinado = o eixo de cima deixou de apontar para cima.
    const { pools } = life as unknown as { pools: Map<string, { count: number; mesh: THREE.InstancedMesh }> };
    let leaning = 0, bodies = 0, idle = 0, turned = 0;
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
        if (w.vis >= 1 && w.phase === 'la' && w.wait > 0 && !w.talk && w.kit !== 'folk:hoe' && w.kit !== 'folk:axe') idle++, (turned += +(Math.abs(w.look) > 0.1));
        assert(w.phase !== 'casa' || w.look === 0, 'quem está em casa sairia pela porta já virado');
      }
      const walkers = pools.get('folk:walk');
      if (walkers) for (let i = 0, e = walkers.mesh.instanceMatrix.array; i < walkers.count; i++) if (e[i * 16 + 5] > 0) bodies++, (leaning += +(Math.hypot(e[i * 16 + 4], e[i * 16 + 6]) > 0.01 * e[i * 16 + 5]));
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
    // O balanço vai pela chave da página (`easyGait`), não por `Town.easy`: aqui ele está ligado nas duas partidas.
    assert(leaning > bodies * 0.5, `o corpo balança em ${leaning} de ${bodies}`);
    assert(idle > 500 && (easy ? turned > idle * 0.3 : turned === 0), `quem espera olha em volta em ${turned} de ${idle}`);
    // Uma peça pousa perto de quem vai pela rua: ele para e olha, e volta a andar.
    let gazes = 0, snaps = 0;
    for (let k = 0; k < 25; k++) {
      const w = town.cast.find((o) => (o.phase === 'ida' || o.phase === 'volta') && o.vis >= 1 && !o.talk && !o.gaze && o.wait <= 0);
      if (w) town.notice(w.x, w.z, false);
      const was = new Map(town.cast.map((o) => [o, { x: o.x, z: o.z, v: -1, look: Math.abs(o.look), gaze: false }]));
      for (let t = 0; t < 5; t += DT) {
        life.update(DT, 20);
        for (const o of town.cast) {
          const l = was.get(o), v = l ? Math.hypot(o.x - l.x, o.z - l.z) / DT : 0;
          // Só na entrada e na saída do olhar, de quem está a caminho.
          if (o.gaze && l && l.v >= 0 && o.vis >= 1 && (o.phase === 'ida' || o.phase === 'volta') && !o.talk) gazes++, (snaps += +(Math.abs(v - l.v) > 0.02));
          // Quem olha a peça desfaz o olhar em volta: somados, ele miraria ao lado dela.
          assert(!(o.gaze && l?.gaze) || Math.abs(o.look) <= l.look, 'o olhar em volta se soma ao de quem olha a peça');
          was.set(o, { x: o.x, z: o.z, v, look: Math.abs(o.look), gaze: !!o.gaze });
        }
      }
    }
    // Quem é quem não muda com a câmera: a camisa clareia no zoom, e a calça e a hora dos gestos ficam. O elenco vem depois dos outros no lote.
    const who = (near: number) => {
      life.update(0, near);
      const seen = new Map<object, string>();
      for (const [kit, slots] of Object.entries(town.slots)) {
        const p = pools.get(kit), pose = p?.mesh.geometry.getAttribute('iPose').array;
        slots.forEach((w, k) => w && pose && seen.set(w, `${kit} ${Math.floor((pose[(p!.count - slots.length + k) * 4 + 2] - 2048) / 32)}`));
      }
      return seen;
    };
    const far = who(12);
    let toilers = 0;
    for (let near = 11.5; near >= 5; near -= 0.5) for (const [w, id] of who(near)) if (far.has(w)) toilers += +/sack|hoe|axe/.test(id), assert.equal(id, far.get(w), `com a câmera a ${near}, alguém trocou de calça`);
    assert(toilers > 50, `só ${toilers} medidas de quem leva saco, enxada ou machado`);
    looks[+easy].gazes += gazes, looks[+easy].snaps += snaps;
    one.met += met, one.near += near, one.trips += trips, one.walk += walk, one.jolt += jolt, one.wall += wall;
  }
}

const [was, now] = sum.map((o) => ({ met: o.met / o.walk, jolt: o.jolt / o.walk, wall: o.wall / o.walk, trips: o.trips }));
console.log(`um dentro do outro ${(1000 * was.met).toFixed(1)} -> ${(1000 * now.met).toFixed(1)}, tranco ${(1000 * was.jolt).toFixed(1)} -> ${(1000 * now.jolt).toFixed(1)} por mil passos; ${was.trips} -> ${now.trips} chegadas`);
console.log(`trancos de quem para para olhar: ${looks[0].snaps} de ${looks[0].gazes} -> ${looks[1].snaps} de ${looks[1].gazes}`);
assert(looks[0].snaps > 30 && looks[1].snaps / looks[1].gazes < (looks[0].snaps / looks[0].gazes) * 0.1, 'quem para para olhar continua parando de tranco');
assert(now.met < was.met * 0.5, 'dar passagem não reduziu à metade quem se atravessa');
assert(now.jolt < was.jolt * 0.5, 'partidas e paradas continuam de tranco');
assert(now.trips > was.trips * 0.75, 'a gente deixou de chegar aonde ia');
assert(now.wall < was.wall * 1.25, 'o desvio joga gente para dentro das coisas');
