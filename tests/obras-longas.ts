// Obras em peça já pronta (`works.ts`, leva 3): a vila reformada casa a casa, a colheita e o que a paisagem ganha depois. São só imagem:
// no fim cada instância está na forma gravada, nada da obra sobra no mapa, e no caminho cada casa aparece numa forma só, a velha ou a nova.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { Growth } from '../src/render/growth';
import { Lib } from '../src/render/lib';
import type { Pool } from '../src/render/pool';
import { buildTile, decoMatrix, type Deco } from '../src/render/tileBuilder';
import { Works, type Slot } from '../src/render/works';
import { THEMES } from '../src/themes/themes';

/** O lote do jogo sem a malha: matrizes, vagas soltas e a forma que ele desenha. */
class Lot {
  a: (Float32Array | null)[] = [];
  disposed = false;
  constructor(readonly tag: string, readonly shape?: THREE.BufferGeometry) {}
  set(i: number, m: THREE.Matrix4) { this.a[i]!.set(m.elements); }
  add(m: THREE.Matrix4) { return this.a.push(Float32Array.from(m.elements)) - 1; }
  remove(i: number) { assert.ok(this.a[i], `${this.tag}: instância solta duas vezes`); this.a[i] = null; }
  trim() {}
  flush() {}
  dispose() { this.disposed = true; }
  get live() { return this.a.filter(Boolean).length; }
}
const as = (l: Lot) => l as unknown as Pool, of = (p: Pool) => p as unknown as Lot;
const lib = new Lib();

function table(themeId: string, seed: number, plays: number) {
  const theme = THEMES.find((t) => t.id === themeId)!, lots = new Map<string, Lot>(), clock = { t: 100 };
  lib.applyTheme(theme);
  const lot = (key: string) => { let l = lots.get(key); if (!l) lots.set(key, (l = new Lot(key, lib.geo(key) ?? undefined))); return as(l); };
  const tiles: { key: number; decos: Deco[]; slots: (Slot | null)[] }[] = [];
  const works = new Works({
    get time() { return clock.t; }, matrix: (p, i) => of(p).a[i]!, put: (p, i, m) => of(p).set(i, m), pool: lot, shape: (k) => lib.geo(k) ?? undefined, standing: (k) => tiles.find((t) => t.key === k)?.slots ?? [], eye: { x: 0, z: 0 },
    ground: () => 0, wet: () => false, dust: () => {}, redrawShadow: () => {}, finished: () => {}, opened: () => {}, noise: () => {},
  });
  const game = new Game(seed, DEFAULT_RULES);
  let a = seed;
  const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < plays; n++) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    const res = game.place(m.q, m.r);
    if (!res) break;
    const b = buildTile(res.placed.edges, res.placed.def.seed, theme, { detail: 1, houses: lib.houseMeta });
    tiles.push({ key: res.placed.key, decos: b.decos, slots: b.decos.map((d) => (d.transient || d.anim || !lib.geo(d.key) ? null : { pool: lot(d.key), i: of(lot(d.key)).add(decoMatrix(d)) })) });
  }
  const copy = () => tiles.flatMap((t) => t.slots.map((s) => (s ? Float32Array.from(of(s.pool).a[s.i]!) : null)));
  const done = copy();
  const settled = (label: string) => {
    const now = copy(), off = now.filter((m, i) => m && m.some((x, k) => Math.abs(x - done[i]![k]) > 1e-6)).length;
    assert.equal(off, 0, `${themeId}, ${label}: ${off} instâncias fora da forma gravada`);
    for (const k of ['andaime', 'feixe']) assert.equal(lots.get(k)?.live ?? 0, 0, `${themeId}, ${label}: sobrou ${k} no mapa`);
  };
  const run = (s: number, each?: () => void) => { for (let f = 0; f < s * 10; f++) { clock.t += 0.1; works.tick(); each?.(); } };
  const close = new Map<Pool, Set<number>>(), fine = (e: ArrayLike<number>) => Math.round(e[12] * 100) % 2 === 0;
  for (const t of tiles) for (const sl of t.slots) if (sl && /^(wall|roof):/.test(of(sl.pool).tag) && fine(of(sl.pool).a[sl.i]!)) (close.get(sl.pool) ?? close.set(sl.pool, new Set()).get(sl.pool)!).add(sl.i);
  const renew = () => {
    const before = new Map([...lots].filter(([k]) => /^(wall|roof):/.test(k)).map(([k, l]) => [k, new Lot(`antes ${k}`, l.shape)]));
    // Metade das casas estava de perto: esperam a vez com a forma detalhada, no lote da chave com `+`.
    for (const [k, l] of [...before]) before.set(`${k}+`, new Lot(`perto ${k}`, l.shape));
    works.renew(tiles.map((t, n) => ({ ...t, at: clock.t + n * 0.3 })), new Map([...before].map(([k, l]) => [k, as(l)])), close);
    return before;
  };
  return { theme, tiles, works, clock, lots, settled, run, renew, fine };
}
const seen = (m: Float32Array | null) => !!m && m[5] !== 0;

for (const { id } of THEMES) {
  // A reforma.
  {
    const g = table(id, 5, 30), before = g.renew();
    const jobs = [...g.works.sites.values()].flatMap((s) => s.jobs.map((j) => ({ s, j, old: j.old!.wall })));
    const detail = (s: (typeof jobs)[number]['s']) => { for (const j of s.jobs) for (const [k, o] of [[j.k, j.old?.wall], [j.roof, j.old?.roof]] as const) if (o) {
      assert.equal(of(o.pool).tag.startsWith('perto '), g.fine(s.full[k]), `${id}: a casa que espera a reforma trocou de detalhe`);
      assert.equal(of(o.pool).a[o.i]![7], Math.fround((s.slots[k]!.i + 1) / 65536), `${id}: a casa de antes acende outras janelas`);
    } };
    for (const s of g.works.sites.values()) detail(s);
    assert.ok(jobs.some(({ old }) => of(old.pool).tag.startsWith('perto ')), `${id}: nenhuma casa esperou de perto`);
    let both = 0, none = 0, hands = 0;
    g.run(29, () => {
      hands = Math.max(hands, g.works.hands.length);
      for (const { s, j, old } of jobs) {
        const n = seen(of(s.slots[j.k]!.pool).a[s.slots[j.k]!.i]), o = seen(of(old.pool).a[old.i]);
        if (n && o) both++;
        if (!n && !o) none++;
      }
    });
    assert.ok(jobs.length > 8 && hands > 0, `${id}: a vila não entrou em reforma (${jobs.length} casas)`);
    assert.equal(both + none, 0, `${id}: ${both} vezes com a casa velha e a nova juntas, ${none} sem nenhuma`);
    assert.equal(g.works.sites.size, 0, `${id}: reforma passa de 29 s`);
    assert.ok([...before.values()].every((l) => l.disposed && !l.live), `${id}: os lotes das casas de antes ficaram`);
    g.settled('reforma');
    // Interrompida: o desfazer termina tudo, e a peça que sai leva a casa velha consigo.
    const again = g.renew();
    g.run(1);
    // A peça refeita pela vizinha dá outras vagas às mesmas casas: cada uma continua com o detalhe que tinha.
    const moved = g.tiles.filter((t) => g.works.sites.has(t.key)).at(-1)!, had = g.works.sites.get(moved.key)!.jobs.length;
    moved.slots = moved.slots.map((sl, k) => { if (!sl) return sl; of(sl.pool).remove(sl.i); return { pool: sl.pool, i: of(sl.pool).add(decoMatrix(moved.decos[k])) }; });
    g.works.rebind(moved.key, moved.decos, moved.slots);
    assert.equal(g.works.sites.get(moved.key)?.jobs.length, had, `${id}: a peça refeita perdeu a reforma`);
    detail(g.works.sites.get(moved.key)!);
    g.run(5);
    g.works.drop(g.tiles.find((t) => g.works.sites.has(t.key))!.key);
    g.works.finish();
    assert.ok([...again.values()].every((l) => l.disposed && !l.live), `${id}: a reforma interrompida deixou casa velha`);
  }
  // A colheita.
  {
    const g = table(id, 5, 30), fields = g.tiles.filter((t) => t.slots.filter((s) => s && Works.reaps(of(s.pool).tag)).length > 7);
    if (!fields.length) {
      assert.equal(g.theme.crops[0].style, 'icefield', `${id}: nenhuma lavoura para colher`);
      continue;
    }
    for (const t of fields.slice(0, 4)) g.works.begin(t.key, t.decos, t.slots, g.clock.t, null, 'safra');
    const cut = [...g.works.sites.values()].flatMap((s) => s.rows.map((r) => ({ m: () => of(s.slots[r.k]!.pool).a[s.slots[r.k]!.i]!, full: s.full[r.k][5], low: 1 })));
    let sheaves = 0, hands = 0, longest = 0;
    for (const s of g.works.sites.values()) longest = Math.max(longest, s.end);
    g.run(25, () => { sheaves = Math.max(sheaves, g.lots.get('feixe')?.live ?? 0); hands = Math.max(hands, g.works.hands.length); for (const c of cut) c.low = Math.min(c.low, c.m()[5] / c.full); });
    // No meio a peça é refeita pela vizinha (instâncias iguais, em vagas novas): a safra continua.
    const t = fields[0], open = g.works.sites.has(t.key);
    for (const s of t.slots) if (s) of(s.pool).a[s.i] = Float32Array.from(decoMatrix(t.decos[t.slots.indexOf(s)]).elements);
    g.works.rebind(t.key, t.decos, t.slots);
    assert.equal(g.works.sites.has(t.key), open, `${id}: a peça refeita perdeu a safra`);
    g.run(Math.max(0, longest - 25) + 1);
    assert.ok(hands > 0 && cut.every((c) => c.low < 0.9), `${id}: planta que ninguém colheu`);
    assert.equal(g.works.sites.size, 0, `${id}: safra que não termina`);
    assert.ok(longest <= 60, `${id}: safra de ${longest.toFixed(0)} s`);
    g.settled('safra');
    console.log(`${id}: ${cut.length} plantas colhidas por até ${hands} pessoas em ${longest.toFixed(0)} s, ${sheaves} feixes`);
  }
}
// A vila que sobe de nível outra vez termina a reforma em curso e deixa a colheita seguir.
{
  const g = table('egito', 5, 30), t = g.tiles.find((x) => x.slots.filter((s) => s && Works.reaps(of(s.pool).tag)).length > 7)!;
  g.works.begin(t.key, t.decos, t.slots, g.clock.t, null, 'safra');
  const end = g.works.sites.get(t.key)!.end;
  g.tiles.splice(g.tiles.indexOf(t), 1);
  g.renew();
  g.run(5);
  g.works.finish('reforma');
  assert.deepEqual([...g.works.sites.values()].map((s) => s.mode), ['safra'], 'o fim da reforma levou a colheita junto');
  assert.ok(Math.abs(g.clock.t - g.works.sites.get(t.key)!.t0 - 5) < 0.2 && end > 40, 'a reforma apressou a colheita');
  // Só o que chegou agora é construído: o resto da peça não volta a ser canteiro.
  const h = table('holanda', 5, 30), p = h.tiles.find((x) => x.decos.some((d, i) => x.slots[i] && d.key.startsWith('tree:')) && x.decos.some((d, i) => x.slots[i] && d.key.startsWith('wall:')))!;
  const k = p.decos.findIndex((d, i) => p.slots[i] && d.key.startsWith('tree:'));
  assert.ok(h.works.begin(p.key, p.decos, p.slots.map((s, i) => (i === k ? s : null)), h.clock.t, null, 'chegada'));
  assert.equal(h.works.sites.get(p.key)!.rows.length + h.works.sites.get(p.key)!.jobs.length, 1, 'a árvore nova pôs a peça inteira em obra');
  h.run(28);
  h.settled('chegada');
}
// O moinho pronto não perde as pás porque a vizinha trouxe um celeiro; as pás do que está subindo esperam.
{
  const g = table('holanda', 5, 30), rises = /^(wall:|barn|mill|farm:|landmark)/;
  const t = g.tiles.find((x) => x.decos.filter((d, i) => x.slots[i] && rises.test(d.key)).length > 1)!, tall = t.decos.flatMap((d, i) => (t.slots[i] && rises.test(d.key) ? [i] : []));
  const [born, old] = tall, at = (i: number) => { const m = of(t.slots[i]!.pool).a[t.slots[i]!.i]!; return [m[12], m[14]] as const; };
  g.works.begin(t.key, t.decos, t.slots.map((s, i) => (i === born ? s : null)), g.clock.t, null, 'chegada');
  g.run(1);
  assert.ok(g.works.holds(t.key, ...at(born)), 'as pás giram antes de o moinho novo existir');
  assert.ok(!g.works.holds(t.key, ...at(old)), 'o prédio pronto perdeu as pás por causa do vizinho em obra');
}
// A peça refeita com tudo fora do lugar encerra a obra: nem gente parada nem lote de casa velha.
{
  const g = table('holanda', 5, 30), before = g.renew();
  g.run(8);
  assert.ok(g.works.hands.length > 0, 'ninguém na reforma');
  for (const t of g.tiles) {
    for (const s of t.slots) if (s) of(s.pool).a[s.i]![12] += 0.3;
    g.works.rebind(t.key, t.decos, t.slots);
  }
  assert.equal(g.works.sites.size + g.works.hands.length, 0, 'obra encerrada deixou gente no mapa');
  assert.ok([...before.values()].every((l) => l.disposed && !l.live), 'obra encerrada deixou casa velha');
}
// A obra aberta no meio da onda do tabuleiro que cresce parte da forma final, e a onda não mexe mais no que ela tomou.
{
  const m = new THREE.Matrix4(), half = Float32Array.from(m.elements), a = new Lot('wall:0'), b = new Lot('tree:x'), white = new THREE.Color();
  half[0] = half[5] = half[10] = 0.85;
  for (const l of [a, b]) Object.assign(l, { regrow: (i: number, x: THREE.Matrix4) => l.set(i, x), matrixAt: (i: number) => l.a[i]!.slice() });
  const host = { time: 0, reducedMotion: false, lent: { get: () => undefined }, closeTouched: new Set<Pool>(), closeDirty: false, queued: 0, flushPools() {}, redrawShadow() {} };
  const growth = new Growth(host);
  growth.cresce = true;
  growth.startWave({ q: 0, r: 0, key: 0 } as Parameters<Growth['startWave']>[0], 0);
  for (const l of [a, b]) growth.growFrom(as(l), l.add(m), l.tag, half, m, white);
  host.time = 0.2;
  growth.tickGrow();
  assert.ok(a.a[0]![5] < 1, 'a onda não estava no meio');
  growth.settle([{ pool: as(a), i: 0 }]);
  assert.equal(a.a[0]![5], 1, 'a obra leu a casa no meio da onda');
  a.set(0, new THREE.Matrix4().makeScale(0, 0, 0));
  host.time = 9;
  growth.tickGrow();
  assert.equal(a.a[0]![5], 0, 'a onda mexeu na casa que já era da obra');
  assert.equal(b.a[0]![5], 1, 'a onda largou quem não era da obra');
}
console.log('obras-longas: ok');
