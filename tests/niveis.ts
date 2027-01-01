// Os dez níveis da vila (`src/core/levels.ts`) e a praça do Centro que cresce com eles (`src/render/plaza.ts`), em Node: a curva, as casas
// de cada nível e, nos nove temas, o que cada nível põe na praça sem mudar o resto da peça inicial nem cobrir o Centro.
import assert from 'node:assert/strict';
import { valores } from './atributo';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { mulberry32 } from '../src/core/rng';
import { eraOfLevel, houseStage, isTopLevel, levelOfEra, opensEra, PLAZA_AT } from '../src/core/levels';
import { Lib } from '../src/render/lib';
import { ROOMS } from '../src/render/plaza';
import { buildTile, type Deco } from '../src/render/tileBuilder';
import { housesAtEra, kindEras } from '../src/themes/progress';
import { THEMES } from '../src/themes/themes';
import { levelText } from '../src/ui/milestones';
import type { BufferGeometry } from 'three/webgpu';

// --- A curva: dez níveis, e as quatro eras continuam nas pontuações delas.
const R = DEFAULT_RULES, L = R.levelScores;
assert.equal(L.length, 10);
assert(L[0] === 0 && L.every((v, i) => !i || v > L[i - 1]), 'os níveis sobem');
assert(L.every((v, i) => i < 2 || v - L[i - 1] >= L[i - 1] - L[i - 2] || i === 9), 'cada passo é igual ou maior que o anterior, menos o último');
assert(R.eraScores.every((s) => L.includes(s)), 'toda era abre junto de um nível');
assert.equal(R.levelTiles, 1, 'cada nível fora das eras dá uma peça (escolha do Roger, 28/12/2026)');
assert.deepEqual(L.map((_, i) => eraOfLevel(R, i)), [0, 0, 1, 1, 2, 2, 3, 3, 3, 3]);
assert.deepEqual([0, 1, 2, 3].map((e) => levelOfEra(R, e)), [0, 2, 4, 6]);
assert.deepEqual(L.flatMap((_, i) => (opensEra(R, i) ? [i] : [])), [2, 4, 6]);
assert.deepEqual(L.map((_, i) => houseStage(R, i)), [0, 0.5, 1, 1.5, 2, 2.5, 3, 3, 3, 3]);
assert(isTopLevel(R, 9) && !isTopLevel(R, 8));

// --- As casas: no meio passo, uma parte dos tipos que mudam já tem a forma da era seguinte, e nenhum outro muda.
for (const t of THEMES) for (const low of [0, 1, 2]) {
  const js = (e: number) => housesAtEra(t, e).map((k) => JSON.stringify(k));
  const a = js(low), b = js(low + 1), mid = js(low + 0.5), changes = a.filter((k, i) => k !== b[i]).length, turned = mid.filter((k, i) => k !== a[i]).length;
  assert(mid.every((k, i) => k === a[i] || k === b[i]), `${t.id}: casa que não é de nenhuma das duas eras`);
  assert(turned <= changes / 2, `${t.id}: mais da metade dos tipos mudou antes da era ${low + 1}`);
  assert.deepEqual(kindEras(t, low), t.houses.map(() => low));
}

// --- A praça, nos nove temas.
const lib = new Lib(), count = (l: Deco[], key: string) => l.filter((d) => d.key === key).length;
const json = (d: Deco) => JSON.stringify([d.key, d.x, d.y, d.z, d.ry, d.sx, d.sy, d.sz, d.color.getHex(), d.anim]);
let items = 0;
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const start = new Game(4, { ...R, ...theme.rules }).board.list[0].def, rng = mulberry32(theme.id.length * 31);
  for (let n = 0; n < 6; n++) {
    // A peça inicial tem as mesmas bordas em toda partida e outra semente em cada uma: aqui variam a semente e a camada dos detalhes.
    const seed = n ? Math.floor(rng() * 1e9) : start.seed, tier = n % 4;
    for (let level = 0; level < L.length; level++) {
      const stage = houseStage(R, level), era = Math.floor(stage), room = lib.centerRoom(era), who = `${theme.id}, nível ${level + 1}, semente ${seed}`;
      lib.setEra(stage);
      const opts = { detail: 1, tier, houses: lib.houseMeta, center: true };
      const base = buildTile(start.edges, seed, theme, opts).decos;
      const full = buildTile(start.edges, seed, theme, { ...opts, plaza: { level, works: stage > era, room } }).decos;
      // A praça entra no fim da lista e só tira de baixo dela o capim, o junco e a lavoura.
      const had = new Set(base.map(json)), stay = new Set(full.map(json)), add = full.filter((d) => !had.has(json(d))), gone = base.filter((d) => !stay.has(json(d)));
      assert.deepEqual(full.slice(0, full.length - add.length).map(json), base.filter((d) => stay.has(json(d))).map(json), `${who}: a praça mudou o resto da peça`);
      for (const d of gone) assert(/^(grass|reed|crop:|row:)/.test(d.key) && add.some((o) => Math.hypot(o.x - d.x, o.z - d.z) < 0.142), `${who}: a praça tirou ${d.key}`);
      assert(level > 0 || !add.length, `${who}: a vila começa sem nada na praça`);
      for (const d of add) {
        items++;
        assert(d.key.startsWith('prop:') || lib.geo(d.key), `${who}: ${d.key} sem geometria`);
        const r = Math.hypot(d.x, d.z), k = (Math.round((Math.atan2(d.x, d.z) / (Math.PI * 2)) * ROOMS) + ROOMS) % ROOMS;
        // Quem vende fica ao lado da banca, e a flor em volta do pé da árvore: os dois podem encostar um dedo no Centro, nunca entrar nele.
        assert(r > room[k] - 0.03 && r < 0.72, `${who}: ${d.key} a ${r.toFixed(2)} do meio, com o Centro até ${room[k].toFixed(2)}`);
      }
      if (n) continue;
      // Na peça de verdade, cada nível entrega o que o cartão dele diz.
      const stalls = count(add, 'prop:banca');
      assert(stage === era || (count(add, 'scaffold') === 1 && count(add, 'woodpile') === 1), `${who}: sem a obra do próximo Centro`);
      assert(stage > era || !count(add, 'scaffold'), `${who}: obra sem Centro por vir`);
      assert(stalls >= (level >= PLAZA_AT.market ? 5 : level >= PLAZA_AT.fair ? 3 : 0) && (level >= PLAZA_AT.fair || !stalls), `${who}: ${stalls} bancas`);
      if (level >= PLAZA_AT.fair) assert(add.some((d) => d.key === 'folk:plain' && d.anim === 'watch'), `${who}: feira sem ninguém`);
      if (level >= PLAZA_AT.trees) assert.equal(count(add, `tree:${theme.squareTree!.geo}`), 2, `${who}: árvores da praça`);
      if (level >= PLAZA_AT.lamps) assert(count(add, 'prop:luz') >= 4, `${who}: luz da praça`);
      if (level >= PLAZA_AT.flags) assert(count(add, 'pennant') >= 4, `${who}: bandeiras`);
    }
  }
}

// --- O cartão só promete casa nova quando a geometria de alguma casa muda de fato, e a mudança única de uma era fica para a virada dela.
const posOf = (g: BufferGeometry) => Array.from(valores(g.getAttribute('position')), (v) => v.toFixed(4)).join();
const newHouses: string[] = [];
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const looks = L.map((_, level) => {
    lib.setEra(houseStage(R, level));
    return theme.houses.map((_, i) => posOf(lib.geo(`wall:${i}`)!) + posOf(lib.geo(`roof:${i}`)!));
  });
  const turned = L.map((_, n) => (n ? looks[n].filter((g, i) => g !== looks[n - 1][i]).length : 0));
  for (let n = 1; n < L.length; n++)
    assert.equal(/casas renovadas/.test(levelText({ rules: R, theme, placed: 30 }, n)), turned[n] > 0, `${theme.id}, nível ${n + 1}: o cartão e as casas discordam (${turned[n]} tipos mudaram)`);
  for (const n of [2, 4, 6]) assert(turned[n] >= turned[n - 1], `${theme.id}: mais casas mudam no nível ${n} do que na era, no nível ${n + 1}`);
  newHouses.push(`${theme.id} ${turned.slice(1, 7).join('/')}`);

  // A peça inicial tem outra semente a cada partida: em 40 delas, a obra e as bandeiras prometidas acham lugar.
  for (const level of [3, 5, PLAZA_AT.flags]) {
    const stage = houseStage(R, level), era = Math.floor(stage), room = lib.centerRoom(era);
    lib.setEra(stage);
    for (let seed = 1; seed <= 40; seed++) {
      const start = new Game(seed, { ...R, ...theme.rules }).board.list[0].def, who = `${theme.id}, nível ${level + 1}, partida ${seed}`;
      const decos = buildTile(start.edges, start.seed, theme, { detail: 1, tier: 3, houses: lib.houseMeta, center: true, plaza: { level, works: stage > era, room } }).decos;
      if (stage > era) assert(count(decos, 'scaffold') === 1, `${who}: sem o andaime`);
      if (level >= PLAZA_AT.flags) assert(count(decos, 'pennant') >= 4, `${who}: ${count(decos, 'pennant')} bandeiras`);
      // As luzes da praça ficam longe umas das outras: juntas, estouravam o chão claro da Provença à noite.
      const lamps = decos.filter((d) => d.key === 'prop:luz' && d.sy > 1);
      if (level >= PLAZA_AT.lamps) assert(lamps.length >= 3, `${who}: ${lamps.length} luzes`);
      for (const [i, d] of lamps.entries()) for (const o of lamps.slice(0, i)) assert(Math.hypot(d.x - o.x, d.z - o.z) >= 0.299, `${who}: luzes juntas`);
      assert(count(decos, 'prop:banca') >= (level >= PLAZA_AT.market ? 5 : 3), `${who}: ${count(decos, 'prop:banca')} bancas`);
    }
  }
}
console.log(`Tipos de casa que mudam ao chegar aos níveis 2 a 7: ${newHouses.join(', ')}.`);
console.log(`Níveis da vila: ${L.length} níveis, ${THEMES.length} temas, ${items} coisas postas na praça do Centro, nada fora do lugar.`);
