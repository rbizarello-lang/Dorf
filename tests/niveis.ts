// Os dez níveis da vila (`src/core/levels.ts`) e a praça do Centro que cresce com eles (`src/render/plaza.ts`), em Node: a curva, as casas
// de cada nível e, nos nove temas, o que cada nível põe na praça sem mudar o resto da peça inicial nem cobrir o Centro.
import assert from 'node:assert/strict';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { mulberry32 } from '../src/core/rng';
import { eraOfLevel, houseStage, isTopLevel, levelOfEra, opensEra, PLAZA_AT } from '../src/core/levels';
import { Lib } from '../src/render/lib';
import { ROOMS } from '../src/render/plaza';
import { buildTile, type Deco } from '../src/render/tileBuilder';
import { housesAtEra, kindEras } from '../src/themes/progress';
import { THEMES } from '../src/themes/themes';

// --- A curva: dez níveis, e as quatro eras continuam nas pontuações delas.
const R = DEFAULT_RULES, L = R.levelScores;
assert.equal(L.length, 10);
assert(L[0] === 0 && L.every((v, i) => !i || v > L[i - 1]), 'os níveis sobem');
assert(L.every((v, i) => i < 2 || v - L[i - 1] >= L[i - 1] - L[i - 2] || i === 9), 'cada passo é igual ou maior que o anterior, menos o último');
assert(R.eraScores.every((s) => L.includes(s)), 'toda era abre junto de um nível');
assert.equal(R.levelTiles, 0, 'o nível não dá peça: o placar e as partidas salvas são os de antes');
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
  assert.equal(turned, Math.ceil(changes / 2), `${t.id}: metade dos tipos que mudam da era ${low} para a seguinte`);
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
    // A peça inicial é a mesma em toda partida, e as vizinhas mudam o que há em volta: aqui, a semente e a camada dos detalhes.
    const seed = n ? Math.floor(rng() * 1e9) : start.seed, tier = n % 4;
    for (let level = 0; level < L.length; level++) {
      const stage = houseStage(R, level), era = Math.floor(stage), room = lib.centerRoom(era), who = `${theme.id}, nível ${level + 1}, semente ${seed}`;
      lib.setEra(stage);
      const opts = { detail: 1, tier, houses: lib.houseMeta, center: true };
      const base = buildTile(start.edges, seed, theme, opts).decos;
      const full = buildTile(start.edges, seed, theme, { ...opts, plaza: { level, works: stage > era, room } }).decos, add = full.slice(base.length);
      assert(base.every((d, i) => json(d) === json(full[i])), `${who}: a praça mudou o resto da peça`);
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
console.log(`Níveis da vila: ${L.length} níveis, ${THEMES.length} temas, ${items} coisas postas na praça do Centro, nada fora do lugar.`);
