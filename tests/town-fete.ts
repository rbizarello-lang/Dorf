// Rebanho em festa (tabuleiro vivo, leva 3: `fete.ts`, `Theme.fete` e a parte dele em `town.ts` e no `Life`), em Node, sem GPU: há um só por
// vez, com todo mundo desenhado no lote certo; em marcha a guia vai na frente, a carga e quem fecha a fila atrás do rebanho, e ninguém pisa em ninguém nem
// salta de lugar, de perto e de longe, também depois de pastar; e sem o campo no tema nada disso existe.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { hexToWorld, worldToHex } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { type FetePart, FETES } from '../src/render/fete';
import { Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { synBase } from '../src/render/pieceSig';
import { buildTile, waterReach } from '../src/render/tileBuilder';
import { groundOf } from '../src/render/walkGrid';
import { THEMES } from '../src/themes/themes';

const theme = THEMES.find((t) => (process.argv[2] ? t.id === process.argv[2] : t.fete))!, { order: FETE, parts: FETE_PARTS } = FETES[theme.fete!.kind], lib = new Lib(), TILES = Number(process.env.TOWN_TILES ?? 100), MINUTES = 4;
lib.applyTheme(theme);

/** Meio comprimento e meia largura do corpo na altura das pernas, medidos nos vértices do kit (coroa, sino e carga ficam acima). */
const feet = new Map(FETE_PARTS.map((k) => {
  const g = lib.geo(`fete:${k}`)!;
  assert(g, `falta o kit fete:${k}`);
  const p = g.getAttribute('position'), box = [Infinity, -Infinity, 0];
  let top = 0;
  for (let i = 0; i < p.count; i++) {
    top = Math.max(top, p.getY(i));
    if (p.getY(i) < 0.02) (box[0] = Math.min(box[0], p.getX(i))), (box[1] = Math.max(box[1], p.getX(i))), (box[2] = Math.max(box[2], Math.abs(p.getZ(i))));
  }
  return [k, { x0: box[0], x1: box[1], z: box[2], top }] as const;
}));
assert(feet.get('guia')!.top > feet.get('bicho')!.top * 1.15, 'quem guia não se destaca do rebanho');

const posted: [number, number][] = [];
function setup(seed: number, tiles = TILES) {
  Math.random = mulberry32(seed * 7919 + 15);
  const game = new Game(seed, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('zen'), seed) }, []), rnd = mulberry32(seed + 5);
  while (game.current && game.board.list.length < tiles) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    if (!game.place(m.q, m.r)) break;
  }
  const { board } = game, life = new Life(lib, new THREE.Group());
  lib.setEra(board.era);
  life.reset(theme);
  posted.length = 0;
  for (const p of board.list) {
    const widths = p.def.edges.map((t) => (t === T.Water ? 0.19 : 0));
    const b = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, continuous: true, center: p.index === 0, eraMark: p.eraMark, widths, synergies: synBase(p.synergies, p.rot) });
    // Quem trabalha parado (a lavadeira ajoelhada na margem), no lugar dele no mundo.
    const o = hexToWorld(p.q, p.r), c = Math.cos((p.rot * Math.PI) / 3), s = Math.sin((p.rot * Math.PI) / 3);
    for (const d of b.decos) if (d.key.startsWith('folk:') && d.anim !== 'carry') posted.push([o.x + d.x * c - d.z * s, o.z + d.x * s + d.z * c]);
    life.setGround(p.key, groundOf(b, p.def, p.rot, (k, side, sy) => lib.foot(k, side, sy), false, () => waterReach(p.def.edges, p.def.seed, widths, p.def.special)));
  }
  life.sync(board);
  let x = 0, z = 0;
  for (const p of board.list) (x += hexToWorld(p.q, p.r).x / board.list.length), (z += hexToWorld(p.q, p.r).z / board.list.length);
  Object.assign(life.focus, { x, z, dist: 20 });
  life.town!.season = 1;
  life.town!.setHour('day');
  return life;
}

type Seen = { kit: FetePart; x: number; z: number; k: number; ux: number; uz: number };
/** As figuras da festa como saem nos lotes: ponto, tamanho e rumo da matriz de cada uma. */
const drawn = (life: Life): Seen[] => FETE_PARTS.flatMap((kit) => {
  const m = (life as unknown as { pools: Map<string, { mesh: THREE.InstancedMesh }> }).pools.get(`fete:${kit}`)?.mesh, a = m?.instanceMatrix.array;
  return Array.from({ length: m?.count ?? 0 }, (_, i) => {
    const e = i * 16, k = Math.hypot(a![e], a![e + 2]);
    return { kit, x: a![e + 12], z: a![e + 14], k, ux: a![e] / (k || 1), uz: a![e + 2] / (k || 1) };
  });
});
/** O corpo de um entra no do outro? Pontos da base de `a` dentro da base de `b`. */
const inside = (a: Seen, b: Seen) => {
  const f = feet.get(a.kit)!, g = feet.get(b.kit)!;
  for (const u of [f.x0, (f.x0 + f.x1) / 2, f.x1]) for (const w of [-f.z, 0, f.z]) {
    const dx = a.x + (a.ux * u - a.uz * w) * a.k - b.x, dz = a.z + (a.uz * u + a.ux * w) * a.k - b.z, X = (dx * b.ux + dz * b.uz) / b.k, Z = (dz * b.ux - dx * b.uz) / b.k;
    if (X > g.x0 && X < g.x1 && Math.abs(Z) < g.z) return true;
  }
  return false;
};

for (const near of [6, 22]) {
  let seenAt = 0, order = 0, marching = 0, through = 0, pairs = 0, hop = 0, plain = 0, walked = 0, rested = 0, bumped = 0, bodies = 0, rear = 0, adrift = 0, halts = 0;
  const spread: number[] = [];
  for (const seed of [4, 7, 11, 19, 23]) {
    const life = setup(seed), town = life.town!;
    let last: Seen[] = [], who: unknown = null;
    for (let t = 0, n = 0; t < MINUTES * 60; t += 0.05, n++) {
      life.update(0.05, near);
      const gala = town.herds.filter((o) => o.fete);
      assert(gala.length <= 1, `${gala.length} rebanhos em festa ao mesmo tempo`);
      plain += +(town.herds.length > gala.length);
      const o = gala[0], now = drawn(life);
      // Os bichos saem no lote antes de a rua andar: quem nasceu neste quadro só aparece no próximo.
      if (!o || who !== o) {
        (last = []), (who = o);
        continue;
      }
      seenAt++;
      for (const k of FETE_PARTS) assert.equal(now.filter((d) => d.kit === k).length, k === 'pastor' ? 1 : FETE.filter((e) => e.role === k).length, `fete:${k} fora da conta`);
      if (last.length) now.forEach((d, i) => (hop = Math.max(hop, Math.hypot(d.x - last[i].x, d.z - last[i].z))));
      last = now;
      rested += +(o.wait > 0);
      halts += +!!o.halted;
      if (o.wait > 0 || o.vis < 1 || n % 4) continue;
      walked++;
      for (let i = 0; i < now.length; i++) for (let j = 0; j < i; j++) pairs++, (through += +(inside(now[i], now[j]) || inside(now[j], now[i])));
      for (const a of now) {
        const g = feet.get(a.kit)!;
        bodies++;
        bumped += +posted.some(([x, z]) => {
          const dx = x - a.x, dz = z - a.z;
          return Math.abs(dz * a.ux - dx * a.uz) / a.k < g.z && (dx * a.ux + dz * a.uz) / a.k > g.x0 && (dx * a.ux + dz * a.uz) / a.k < g.x1;
        });
      }
      // A fila formada: todos no rastro do pastor.
      if (o.beasts.some((b) => b.s === null)) continue;
      const at = (role: string) => o.beasts.filter((b) => b.role === role).map((b) => b.s!);
      marching++;
      spread.push((Math.max(...at('bicho')) - Math.min(...at('bicho'))) / town.stretch);
      // Quem fecha a fila vai atrás da carga, não dentro dela; e o rastro chega até o último (na ponta dele todos cairiam no mesmo ponto).
      const load = now.find((d) => d.kit === 'carga')!, end = now.find((d) => d.kit === 'fecho')!;
      rear += +(inside(load, end) || inside(end, load));
      adrift += +(o.trail.length > 100 && o.beasts.some((b) => b.s! < o.trail[o.trail.length - 1].s));
      order += +(Math.min(...at('guia')) > Math.max(...at('bicho')) && at('carga')[0] < Math.min(...at('bicho')) && at('fecho')[0] < at('carga')[0]);
    }
  }
  console.log(`${near === 6 ? 'perto' : 'longe'}: em cena ${(seenAt * 0.05 / 60).toFixed(1)} de ${5 * MINUTES} min, fila completa em ${((100 * marching) / walked).toFixed(0)}% da marcha e na ordem em ${((100 * order) / marching).toFixed(1)}%, um dentro do outro ${((100 * through) / pairs).toFixed(2)}%, maior passo ${hop.toFixed(4)}, pasto ${((100 * rested) / seenAt).toFixed(0)}%`);
  console.log(`  por cima de quem trabalha parado: ${bumped} de ${bodies} corpos`);
  assert(bumped / bodies < 0.002, `o rebanho passa por cima de quem trabalha parado: ${bumped} de ${bodies}`);
  assert(seenAt * 0.05 > MINUTES * 60 * 5 * 0.6, 'o rebanho em festa quase não aparece');
  assert(plain > 0, 'só há rebanho em festa');
  assert(marching > 200 && rested > 0, 'a fila não marcha e pasta');
  // Cinco partidas dão só umas dez marchas, e a parte com a fila inteira varia muito com a semente: na Provença, de longe, de 45% a 85% em
  // cinco grupos de cinco sementes (média 65%), já antes de as peças de vila perderem a serra. Com semente
  // fixa o teste não oscila, mas mudança em peça ou em kit troca a amostra: antes de culpar a mudança, meça outras sementes nas duas versões.
  // Em 30/12, com o andar novo, a semente trocou de 11 para 15: dos nove sorteios ímpares de 11 a 27, dois ficam abaixo do piso antes e dois depois.
  assert(marching / walked > 0.4, `fila completa só em ${((100 * marching) / walked).toFixed(0)}% da marcha`);
  console.log(`  quem fecha a fila dentro da carga em ${((100 * rear) / marching).toFixed(1)}%, fora do rastro em ${adrift} medidas, descanso em fila ${(halts * 0.05 / 60).toFixed(1)} min`);
  assert(rear / marching < 0.03, `quem fecha a fila anda dentro da carga em ${((100 * rear) / marching).toFixed(1)}% da marcha`);
  // O bando anda junto: do primeiro ao último, pouco mais que o desenho da fila (`Fete.long` é o que segura os bichos miúdos).
  const backs = FETE.filter((e) => e.role === 'bicho').map((e) => e.back), long = spread.sort((a, b) => a - b)[spread.length >> 1] / (Math.max(...backs) - Math.min(...backs));
  console.log(`  comprimento do bando: ${long.toFixed(2)} vezes o do desenho`);
  assert(long < 1.7, `o bando se espalha na fila: ${long.toFixed(2)} vezes o comprimento do desenho`);
  assert.equal(adrift, 0, 'o rastro acaba antes do último da fila');
  assert(FETES[theme.fete!.kind].stays ? halts * 0.05 > 20 : !halts, 'descanso em fila: só o rebanho grande, e mais de uma vez');
  assert(order / marching > 0.99, `fila fora da ordem em ${(100 - (100 * order) / marching).toFixed(1)}% da marcha`);
  assert(hop < 0.0065, `salto de ${hop.toFixed(4)} em 0,05 s`);
  // De longe os bichos são desenhados bem maiores e, ao sair do pasto, ainda se encostam às vezes.
  assert(through / pairs < (near === 6 ? 0.015 : 0.05), `um dentro do outro em ${((100 * through) / pairs).toFixed(2)}%`);
}

// Tema sem o campo: nem os kits, nem a festa.
for (const other of THEMES.filter((t) => !t.fete)) {
  lib.applyTheme(other);
  const life = new Life(lib, new THREE.Group());
  life.reset(other);
  assert(!life.town!.fete && !lib.geo('fete:guia'), `${other.id}: festa sem pedir`);
}
// Mapa pequeno, em que a festa pode não achar caminho: o lugar guardado para ela volta a ser dos outros, e o prado não fica vazio.
for (const [seed, tiles] of [[6, 45], [13, 45], [12, 24], [15, 24], [6, 61], [27, 17], [46, 33]]) {
  const life = setup(seed, tiles), town = life.town!;
  let first = -1;
  for (let t = 0; t < 90 && first < 0; t += 0.05) {
    life.update(0.05, 8);
    if (town.herds.length) first = t;
  }
  console.log(`${tiles} peças, semente ${seed}: ${first < 0 ? 'nenhum rebanho' : `rebanho aos ${first.toFixed(0)} s`}`);
  assert(first >= 0, `${tiles} peças, semente ${seed}: a festa que não achou caminho deixou o mapa sem rebanho`);
}
// Desfeita uma peça debaixo do rebanho: ele sai de cena, em vez de deixar alguém no ar. Com a fila em cima dela, com um bicho da festa pastando
// nela, com um bicho de rebanho comum e só com o cão.
for (const who of ['fila', 'pasto', 'comum', 'cão'] as const) {
  let done = false;
  // Em 400 s o bando nem sempre para para pastar em cima de outra peça (na Nova Inglaterra, 4 a 5 de 6 sementes, com ou sem as peças de época).
  for (const seed of [11, 7, 3, 13]) {
    if (done) break;
    const life = setup(seed), town = life.town!, board = (town as unknown as { board: Game['board'] }).board;
    const under = (b: { x: number; z: number }) => {
      const [q, r] = worldToHex(b.x, b.z);
      return board.list.find((e) => e.q === q && e.r === r);
    };
    for (let t = 0; t < 400 && !done; t += 0.05) {
      life.update(0.05, 6);
      for (const o of town.herds) {
        if (o.vis < 1 || o.leaving || !!o.fete !== (who === 'fila' || who === 'pasto')) continue;
        if (who === 'fila' && o.beasts.some((b) => b.s === null)) continue;
        if (who === 'pasto' && (o.wait <= 1 || o.halted)) continue;
        const herd = o.beasts.map(under), p = who === 'fila' ? herd[herd.length - 1] : who === 'cão' ? under(o.dog) : herd.find((e) => e && e.key !== o.tile.key);
        if (!p || p.key === o.tile.key || (who === 'cão' && herd.includes(p))) continue;
        board.tiles.delete(p.key);
        board.list.splice(board.list.indexOf(p), 1);
        life.setGround(p.key, null);
        life.sync(board);
        for (let k = 0; k < 40; k++) life.update(0.05, 6);
        assert(!town.herds.includes(o), `a peça sumiu e o rebanho ficou no ar (${who})`);
        done = true;
        break;
      }
    }
  }
  assert(done, `peça desfeita: o caso não aconteceu (${who})`);
}
console.log('town-fete: ok');
