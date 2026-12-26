// Ofícios em cadeia e a barca puxada a cavalo (tabuleiro vivo, leva 3: `core/towpath.ts`, `towTrack.ts`, `tow.ts`, `trade.ts` e a parte
// deles no `Town` e no `Life`), em Node, sem GPU: a regra dos canais contra um oráculo próprio; o caminho casa nas emendas, fica em terra
// e livre de árvores, e o resto da peça não muda; a barca anda na água e o cavalo na margem, sem salto; a carga sai do trabalho, vira
// monte na oficina, segue de carrinho e chega à feira; e em todos os temas o elenco com destino não divide a rua com os andarilhos antigos.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES, type Board, type Placed } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, hexToWorld, hkey, worldToHex } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { towpaths, type TowChain } from '../src/core/towpath';
import { Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { buildTile, riverAxis, waterReach } from '../src/render/tileBuilder';
import { synBase } from '../src/render/pieceSig';
import { developBuild } from '../src/render/livingBuild';
import { trackOf } from '../src/render/towTrack';
import { STOCK } from '../src/render/trade';
import { groundOf, WalkGrid, type WalkGround } from '../src/render/walkGrid';
import { THEMES } from '../src/themes/themes';

Math.random = mulberry32(Number(process.env.TOWN_SEED ?? 20261224));
const accepts = (p: Placed) => !p.def.special;
const water = (p: Placed) => p.edges.flatMap((t, i) => (t === T.Water ? [i] : []));

function play(seed: number, n: number, rules: object, each?: (board: Board) => void) {
  const game = new Game(seed, { ...DEFAULT_RULES, ...rules, ...modeRules(modeById('zen'), seed) }, []), rnd = mulberry32(seed + 5);
  while (game.current && game.board.list.length < n) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    if (!game.place(m.q, m.r)) break;
    each?.(game.board);
  }
  return game.board;
}

// --- A regra dos canais, contra o oráculo: junta as peças por inundação, sem percorrer a fila -----------------------------------------
const holanda = THEMES.find((t) => t.towboat)!;
let canals = 0, kept = 0;
/** Margem do caminho dita sem sentido de fila: os setores do lado dele na peça. */
const bankOf = (c: TowChain<Placed>, p: Placed) => {
  const { a, b } = c.reaches.find((o) => o.p === p)!, out: number[] = [];
  for (let i = (c.side > 0 ? b : a) + 1; i % 6 !== (c.side > 0 ? a : b); i++) out.push(i % 6);
  return out.sort().join('');
};
for (const seed of [1, 2, 3, 4, 5, 6]) {
  let before: { p: Placed[]; bank: string }[] = [];
  play(seed, 90, holanda.rules ?? {}, (board) => {
    const chains = towpaths(board.list, accepts, () => true);
    const cells = new Map(board.list.filter((p) => accepts(p) && water(p).length === 2).map((p) => [p.key, p] as const));
    const group = new Map([...cells.keys()].map((k) => [k, k]));
    for (let moved = true; moved; ) {
      moved = false;
      for (const p of cells.values()) for (const e of water(p)) {
        const n = cells.get(hkey(p.q + DIRS[e][0], p.r + DIRS[e][1]));
        if (n && n.edges[(e + 3) % 6] === T.Water && group.get(n.key)! < group.get(p.key)!) group.set(p.key, group.get(n.key)!), (moved = true);
      }
    }
    const want = new Map<number, number[]>();
    for (const [k, g] of group) want.set(g, [...(want.get(g) ?? []), k]);
    const names = (l: number[][]) => l.map((o) => o.sort((a, b) => a - b).join()).sort();
    assert.deepEqual(names(chains.map((c) => c.reaches.map((r) => r.p.key))), names([...want.values()].filter((o) => o.length >= 2 && o.some((k) => cells.get(k)!.edges.includes(T.Village)))), `semente ${seed}: canais errados com ${board.list.length} peças`);
    for (const { reaches } of chains) reaches.forEach(({ p, a, b }, i) => {
      assert(a !== b && p.edges[a] === T.Water && p.edges[b] === T.Water);
      const n = reaches[i + 1];
      if (n) assert(hkey(p.q + DIRS[b][0], p.r + DIRS[b][1]) === n.p.key && n.a === (b + 3) % 6, 'fila fora de ordem');
    });
    // A ordem da lista não conta, e o canal que só cresceu fica na mesma margem.
    const shuffled = towpaths([...board.list].reverse(), accepts, () => true);
    for (const c of chains) assert.equal(bankOf(shuffled.find((o) => o.reaches.some((r) => r.p === c.reaches[0].p))!, c.reaches[0].p), bankOf(c, c.reaches[0].p), 'a margem depende da ordem da lista');
    for (const o of before) {
      const c = chains.find((k) => k.reaches.some((r) => r.p === o.p[0]))!, oldest = Math.min(...c.reaches.map((r) => r.p.index));
      if (!o.p.some((p) => p.index === oldest) || c.reaches.filter((r) => r.p.index < Math.max(...o.p.map((p) => p.index))).length !== o.p.length - 1) continue;
      assert.equal(bankOf(c, o.p[0]), o.bank, `semente ${seed}: o canal cresceu e trocou de margem`);
      kept++;
    }
    before = chains.map((c) => ({ p: c.reaches.map((r) => r.p), bank: bankOf(c, c.reaches[0].p) }));
    canals += chains.length;
  });
}
assert(canals > 100 && kept > 100, `canais de menos para provar a regra (${canals}, ${kept})`);

// --- O caminho na margem, a barca e a carga, em partidas da Holanda -------------------------------------------------------------------
const lib = new Lib();
const knocks = new Map<string, number>();
let horse = 0, meet = 0, crossed = 0, close = 9;
let tracks = 0, seams = 0, sailed = 0, turns = 0, landed = 0, given = 0, carted = 0, sold = 0, unlike = 0, followed = 0;
const goods = new Set<string>();
for (const seed of (process.env.TOWN_SEEDS ?? '42,7,3,42,7,3').split(',').map(Number)) {
  lib.applyTheme(holanda);
  const board = play(seed, 100, holanda.rules ?? {}), life = new Life(lib, new THREE.Group());
  lib.setEra(board.era);
  life.reset(holanda);
  const chains = towpaths(board.list, accepts, () => true), where = new Map(chains.flatMap((c) => c.reaches.map((r) => [r.p.key, { ...r, side: c.side }] as const)));
  const grounds = new Map<number, WalkGround>(), reach = new Map<number, (x: number, z: number) => number>(), lines = new Map<number, { in: number[]; out: number[] }>();
  const spin = (p: Placed, [x, z]: readonly number[]) => {
    const a = (p.rot * Math.PI) / 3, o = hexToWorld(p.q, p.r);
    return [o.x + x * Math.cos(a) - z * Math.sin(a), o.z + x * Math.sin(a) + z * Math.cos(a)];
  };
  for (const p of board.list) {
    // No jogo a peça nova herda a largura do rio da vizinha; aqui todas têm a mesma.
    const widths = p.def.edges.map((t) => (t === T.Water ? 0.19 : 0));
    const opts = { detail: 1, houses: lib.houseMeta, continuous: true, center: p.index === 0, eraMark: p.eraMark, widths, synergies: synBase(p.synergies, p.rot) } as const, w = where.get(p.key);
    const tow = w && trackOf(w.a, w.b, w.side, p.rot);
    if (w) assert.deepEqual(trackOf(w.b, w.a, w.side > 0 ? -1 : 1, p.rot), tow, 'o sentido do canal muda o desenho da peça');
    const b = buildTile(p.def.edges, p.def.seed, holanda, { ...opts, tow });
    if (p.edges.includes(T.Water)) reach.set(p.key, waterReach(p.def.edges, p.def.seed, widths, p.def.special)!);
    if (w) {
      const track = b.towpath!, plain = buildTile(p.def.edges, p.def.seed, holanda, opts), e = reach.get(p.key)!;
      assert(track && track.a === tow!.a, 'peça de canal sem caminho');
      tracks++;
      for (const [x, z] of track.pts) assert(e(x, z) > 0.05, `caminho na água (${e(x, z).toFixed(3)}) na peça ${p.q},${p.r}`);
      const near = (x: number, z: number) => {
        let d = 9;
        for (let i = 1; i < track.pts.length; i++) for (let k = 0; k <= 8; k++) d = Math.min(d, Math.hypot(track.pts[i - 1][0] + ((track.pts[i][0] - track.pts[i - 1][0]) * k) / 8 - x, track.pts[i - 1][1] + ((track.pts[i][1] - track.pts[i - 1][1]) * k) / 8 - z));
        return d;
      };
      for (const d of b.decos) if (d.key.startsWith('tree:')) assert(near(d.x, d.z) > 0.05, `árvore no caminho: ${d.key} a ${near(d.x, d.z).toFixed(3)}`);
      // Longe da margem a peça é a mesma: nenhuma decoração nova, e o que mudou ou saiu estava ao lado do caminho.
      const name = (d: { key: string; x: number; z: number }) => `${d.key}|${d.x.toFixed(4)}|${d.z.toFixed(4)}`, now = new Set(b.decos.map(name));
      assert(b.decos.length <= plain.decos.length);
      for (const d of plain.decos) if (!now.has(name(d))) unlike++, assert(near(d.x, d.z) < 0.2, `o caminho mexeu em ${d.key}, a ${near(d.x, d.z).toFixed(2)} dele`);
      const ends = [spin(p, track.pts[0]), spin(p, track.pts[track.pts.length - 1])], on = track.a === (w.a - p.rot + 6) % 6;
      lines.set(p.key, { in: ends[on ? 0 : 1], out: ends[on ? 1 : 0] });
      // As plantas que os estágios da Paisagem viva acrescentam também ficam fora dele.
      const lush = buildTile(p.def.edges, p.def.seed, holanda, { ...opts, tow, tier: 3 });
      developBuild(lush, p.def.edges, [3, 3, 3, 3, 3, 3], holanda.barn.style);
      for (const d of lush.decos) if (d.key.startsWith('tree:')) assert(near(d.x, d.z) > 0.05, `árvore de estágio no caminho: a ${near(d.x, d.z).toFixed(3)}`);
      // E o cavalo passa pelo caminho inteiro: canal com caminho e sem barca é obra à toa. Casa, sítio e píer ficam: ali ele desvia.
      const wall = new WalkGrid(groundOf(lush, p.def, p.rot, (k, side, sy) => lib.foot(k, side, sy), false, () => reach.get(p.key)!)).hits(track.pts, 0.006);
      assert(!wall || !/^(tree:|bush|prop:)/.test(wall), `${wall} tapa o caminho na peça ${p.q},${p.r}`);
    } else assert(!b.towpath);
    const g = groundOf(b, p.def, p.rot, (k, side, sy) => lib.foot(k, side, sy), false, () => waterReach(p.def.edges, p.def.seed, widths, p.def.special));
    grounds.set(p.key, g);
    life.setGround(p.key, { ...g, things: g.things.map((d) => ({ ...d })), spots: g.spots.map((d) => ({ ...d })) });
  }
  for (const { reaches } of chains) for (let i = 1; i < reaches.length; i++) {
    const a = lines.get(reaches[i - 1].p.key)!.out, b = lines.get(reaches[i].p.key)!.in, d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    assert(d < 1e-3, `o caminho quebra na emenda (${d.toFixed(3)})`);
    seams++;
  }

  life.towChains = () => chains;
  life.riverMiddle = (p, a, b) => {
    const c = Math.cos((p.rot * Math.PI) / 3), s = Math.sin((p.rot * Math.PI) / 3);
    return riverAxis(p.def, p.def.edges.map((t) => (t === T.Water ? 0.19 : 0)), a < 0 ? -1 : (a - p.rot + 6) % 6, b < 0 ? -1 : (b - p.rot + 6) % 6).map(([x, z]) => [x * c - z * s, x * s + z * c]);
  };
  const town = life.town!, tow = life.tow!, mid = new THREE.Vector2();
  for (const p of board.list) mid.add(new THREE.Vector2(hexToWorld(p.q, p.r).x, hexToWorld(p.q, p.r).z).divideScalar(board.list.length));
  Object.assign(life.focus, { x: mid.x, z: mid.y, dist: 20 });
  town.season = 1;
  town.setHour('day');
  life.sync(board);
  life.update(1 / 20, 20);
  town.settle();
  const wet = (x: number, z: number) => {
    const [q, r] = worldToHex(x, z), p = board.tiles.get(hkey(q, r)), e = p && reach.get(p.key);
    if (!p || !e) return 1;
    const o = hexToWorld(q, r), a = (p.rot * Math.PI) / 3;
    return e((x - o.x) * Math.cos(a) + (z - o.z) * Math.sin(a), (z - o.z) * Math.cos(a) - (x - o.x) * Math.sin(a));
  };
  /** A coisa em que o ponto entra, pela pegada dela na altura das pernas. */
  const under = (x: number, z: number) => {
    const [q, r] = worldToHex(x, z), p = board.tiles.get(hkey(q, r)), g = p && grounds.get(p.key);
    if (!p || !g) return undefined;
    const o = hexToWorld(q, r), a = (p.rot * Math.PI) / 3, lx = (x - o.x) * Math.cos(a) + (z - o.z) * Math.sin(a), lz = (z - o.z) * Math.cos(a) - (x - o.x) * Math.sin(a);
    return g.things.find((d) => {
      const f = d.key.startsWith('gate:') ? null : lib.foot(d.key), c = Math.cos(d.ry), s = Math.sin(d.ry), dx = lx - d.x, dz = lz - d.z;
      return !!f && dx * c - dz * s > f[0] * d.sx && dx * c - dz * s < f[1] * d.sx && dx * s + dz * c > f[2] * d.sz && dx * s + dz * c < f[3] * d.sz;
    })?.key;
  };
  tow.onLand = ((was) => (p, x, z) => (landed++, was(p, x, z)))(tow.onLand);
  const last = new Map<object, number[]>(), dirs = new Map<object, number>(), carts = new Set<object>(), carrying = new Map<object, string>();
  for (let t = 0; t < 240; t += 1 / 20) {
    const piles = new Map(town.stocks.map((o) => [o, o.n]));
    life.update(1 / 20, 20);
    for (const o of tow.list) {
      const l = last.get(o);
      if (l) {
        assert(Math.hypot(l[0] - o.x, l[1] - o.z) < 0.012, 'a barca saltou');
        assert(Math.hypot(l[2] - o.hx, l[3] - o.hz) < 0.03, `o cavalo saltou ${Math.hypot(l[2] - o.hx, l[3] - o.hz).toFixed(3)}`);
        sailed += Math.hypot(l[0] - o.x, l[1] - o.z);
        if (dirs.get(o) !== o.dir) turns++;
      }
      horse++;
      const into = under(o.hx, o.hz);
      if (into) knocks.set(into, (knocks.get(into) ?? 0) + 1);
      // O barco que cruza a barca passa pelo lado da água: do outro está a corda.
      // A que espera a água livre para aparecer ainda não está em cena.
      if (o.vis > 0) for (const m of life.movers) if (m.boat && Math.hypot(m.x - o.x, m.z - o.z) < 0.12) {
        meet++;
        const l = Math.hypot(o.hx - o.x, o.hz - o.z), over = ((m.x - o.x) * (o.hx - o.x) + (m.z - o.z) * (o.hz - o.z)) / l;
        if (over > 0) crossed++;
        close = Math.min(close, Math.hypot(m.x - o.x, m.z - o.z));
      }
      last.set(o, [o.x, o.z, o.hx, o.hz]);
      dirs.set(o, o.dir);
      // A linha d'água fica um pouco para fora do zero do campo: em volta de uma ilhota a barca passa rente a ele.
      assert(wet(o.x, o.z) < 0.02, `semente ${seed}: a barca encalhou (${wet(o.x, o.z).toFixed(3)})`);
      assert(wet(o.hx, o.hz) > 0.03, `o cavalo na água (${wet(o.hx, o.hz).toFixed(3)})`);
      assert(Math.hypot(o.x - o.hx, o.z - o.hz) < 1.15, 'a corda esticou demais');
    }
    for (const w of town.cast) {
      if (w.job === 'carreto') carts.add(w);
      const had = carrying.get(w);
      if (w.cargo && !had) carrying.set(w, w.cargo.good), goods.add(w.cargo.good), (given += +(w.job === 'entrega'));
      if (!w.cargo && had) carrying.delete(w);
    }
    for (const o of town.stocks) {
      assert(o.n >= 0 && o.n <= STOCK.max && o.shown >= -1e-6 && o.shown <= STOCK.max + 1e-6, `monte de ${o.n}`);
      if (o.kind === 'feira' && piles.has(o) && o.n < piles.get(o)!) sold++;
    }
  }
  carted += carts.size;
  // A peça da oficina foi refeita com o chão mais alto: o monte sobe junto.
  const heap = town.stocks[0], rise = life.groundRise;
  if (heap) {
    const y = heap.y;
    life.groundRise = (x, z) => rise(x, z) + 0.15;
    life.setGround(heap.p.key, grounds.get(heap.p.key)!);
    for (let k = 0; k < 40; k++) life.update(1 / 20, 20);
    assert(!town.stocks.includes(heap) || Math.abs(heap.y - y - 0.15) < 1e-6, 'o monte não acompanha o chão refeito');
    life.groundRise = rise;
  }
  // Seguir com a câmera: o toque acha a figura mais perto, a posição devolvida anda com ela, e quem saiu do elenco solta a câmera.
  const near = (x: number, z: number) => life.nearest((a, _y, c) => Math.hypot(a - x, c - z), 0.01);
  const boat = tow.list[0], porter = town.cast.find((w) => w.cargo && w.vis > 0.9 && w.phase !== 'casa');
  if (boat) assert.equal(near(boat.x, boat.z)?.name, 'a barca puxada a cavalo');
  if (porter) {
    const who = near(porter.x, porter.z)!;
    life.update(1 / 20, 20);
    assert(Math.hypot(who.at()!.x - porter.x, who.at()!.z - porter.z) < 1e-9, 'a câmera não acompanha a figura');
    town.cast.splice(town.cast.indexOf(porter), 1);
    assert.equal(who.at(), null, 'a câmera ficou presa a quem saiu de cena');
    followed++;
  }
  // Ao anoitecer ninguém começa entrega nova, e quem levava carga termina em casa.
  town.setHour('night');
  Object.assign(life, { night: 1 });
  for (let t = 0; t < 90; t += 1 / 20) life.update(1 / 20, 20);
  assert(town.cast.filter((w) => w.cargo).length === 0, 'ainda há carga na rua no fundo da noite');
}
console.log(`cavalo dentro de ${[...knocks].map(([k, n]) => `${k} ${n}`).join(', ') || 'nada'}; ${meet} encontros com outros barcos, ${crossed} do lado da corda, o mais perto a ${close.toFixed(3)}`);
assert([...knocks.values()].reduce((x, y) => x + y, 0) < horse * 0.002, 'o cavalo atravessa coisas');
// Cada partida corre duas vezes, com sorteios diferentes: os encontros vêm em grupos, e num sorteio só a parte do lado da corda vai de 0 a mais
// de 10%. Os limites valem para as sementes padrão: com `TOWN_SEEDS` de um canal só a conta é de poucos encontros.
assert(meet > 100 && crossed < meet * 0.1 && close > 0.05, 'barco por cima da barca puxada');
console.log(`${canals} canais conferidos, ${kept} vezes o canal cresceu na mesma margem; ${tracks} peças com caminho, ${seams} emendas, ${unlike} enfeites fora do caminho | barca ${sailed.toFixed(0)} de percurso, ${turns} voltas, ${landed} desembarques | ${given} entregas (${[...goods].join(', ')}), ${carted} carrinhos, ${sold} vendas`);
assert(tracks > 6 && seams > 3 && sailed > 10 && turns > 0 && landed > 0, 'a barca quase não andou');
assert(followed > 0);
assert(given > 20 && goods.size === 3 && carted > 0 && sold > 0, 'a cadeia dos ofícios não fecha');

// Peças sorteadas de canal entre prado e lavoura (nas partidas elas são raras): o morro do prado não cobre a terra batida, e o celeiro que a
// Paisagem viva ergue não nasce em cima dela.
{
  lib.applyTheme(holanda);
  const rnd = mulberry32(77), soaked = new Set<string>();
  let mounds = 0, barns = 0, top = -1;
  for (let n = 0; n < 500; n++) {
    const b = 1 + Math.floor(rnd() * 5), edges = Array.from({ length: 6 }, (_, i) => (i === 0 || i === b ? T.Water : rnd() < 0.5 ? T.Field : T.Grass)), seed = Math.floor(rnd() * 2 ** 31);
    // As quatro larguras que o rio tem no jogo.
    const widths = edges.map((t) => (t === T.Water ? [0.13, 0.19, 0.25, 0.36][Math.floor(rnd() * 4)] : 0)), side = rnd() < 0.5 ? 1 : -1;
    const tile = buildTile(edges, seed, holanda, { detail: 1, houses: lib.houseMeta, continuous: true, widths, tier: 3, tow: { a: 0, b, side } }), { pts } = tile.towpath!;
    // Em terra também entre os pontos: na curva fechada, o lado de dentro é uma ponta estreita entre dois braços do rio.
    const e = waterReach(edges, seed, widths)!;
    for (let k = 1; k < pts.length; k++) for (let j = 0; j < 10; j++) {
      const x = pts[k - 1][0] + ((pts[k][0] - pts[k - 1][0]) * j) / 10, z = pts[k - 1][1] + ((pts[k][1] - pts[k - 1][1]) * j) / 10;
      if (e(x, z) < 0.03) soaked.add(`${n}: borda ${b} lado ${side} larguras ${widths[0]} e ${widths[b]}`);
    }
    const [m0, m1] = tile.mound ?? [0, 0], { pos } = tile;
    mounds += +!!tile.mound;
    for (const [x, z] of pts) for (let i = m0; i < m1; i += 9) {
      const s = [0, 3, 6].map((k) => {
        const p = i + k, q = i + ((k + 3) % 9);
        return (pos[q] - pos[p]) * (z - pos[p + 2]) - (pos[q + 2] - pos[p + 2]) * (x - pos[p]);
      });
      if (!s.every((v) => v > 1e-9) && !s.every((v) => v < -1e-9)) continue;
      // A barra do morro entra rente, por baixo do chão; o que não pode é aparecer por cima da terra batida.
      const y = (s[1] * pos[i + 1] + s[2] * pos[i + 4] + s[0] * pos[i + 7]) / (s[0] + s[1] + s[2]);
      top = Math.max(top, y);
    }
    developBuild(tile, edges, [3, 3, 3, 3, 3, 3], holanda.barn.style);
    for (const d of tile.decos) if (d.key.startsWith('barn')) {
      barns++;
      for (const [x, z] of pts) assert(Math.hypot(d.x - x, d.z - z) > 0.17, `peça ${n}: celeiro no caminho`);
    }
  }
  console.log(`peças sorteadas: ${mounds} com morro, até ${top.toFixed(4)} sobre o caminho; ${barns} celeiros`);
  assert.equal([...soaked].join(', '), '', 'o caminho atravessa a água');
  assert(top < 0.005, 'o morro cobre a terra batida');
  assert(mounds > 8 && barns > 20, 'peças de menos para provar');
}

// Em todos os temas: com o elenco ligado, nenhum andarilho antigo da estrada (eles andam na velocidade do veículo).
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const board = play(42, 150, theme.rules ?? {}), life = new Life(lib, new THREE.Group());
  life.reset(theme);
  life.sync(board);
  assert(life.town && life.movers.some((m) => !m.folk), `${theme.id}: sem elenco ou sem veículos`);
  assert.equal(life.movers.filter((m) => m.folk).length, 0, `${theme.id}: andarilhos antigos na estrada`);
}
