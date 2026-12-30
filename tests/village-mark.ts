// Vila com centro (A6 da direção de arte, `render/villageMark.ts`). Confere, montando peças de verdade de todos os temas:
//   1. o marco do miolo passa de 1,6 vez a casa MAIS ALTA medida nas peças montadas, em cada era e com a Paisagem viva no estágio 3
//      (a medida é das decorações montadas × a geometria da era, não da conta de `measureCoreMark`);
//   2. a peça de vila cheia que leva o marco o mostra, e a pegada dele não passa do chão da peça;
//   3. o ritmo de alturas nunca sobe uma casa acima da de `?miolo=base`;
//   4. em partidas de verdade, a prévia do fantasma (`previewVillageCore` com `canHostCore` e o que a jogada ergue) dá o mesmo que a
//      regra do tabuleiro depois da jogada, para a peça pousada.
import assert from 'node:assert/strict';
import type * as THREE from 'three/webgpu';
import { DEFAULT_RULES, type Rules } from '../src/core/board';
import { Game } from '../src/core/game';
import { modeById, modeRules, type ModeId } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { previewVillageCore, villageCores } from '../src/core/villageCore';
import { Lib } from '../src/render/lib';
import { developBuild } from '../src/render/livingBuild';
import { buildTile, type Deco } from '../src/render/tileBuilder';
import { canHostCore, MARK_MIN, MARK_SPAN, setCoreBase, type CoreHost } from '../src/render/villageMark';
import { setJardins } from '../src/render/kits/jardins';
import { THEMES } from '../src/themes/themes';

// A lei aqui é a da vila comum: as peças com casa de jardim têm outra planta, conferida em `tests/jardins.ts`.
setJardins(false);

const N = Number(process.argv[2] ?? 40);
const lib = new Lib();
const top = (g: THREE.BufferGeometry | undefined) => (g ? (g.computeBoundingBox(), g.boundingBox!.max.y) : 0);
const foot = (g: THREE.BufferGeometry) => (g.computeBoundingBox(), Math.max(g.boundingBox!.max.x, -g.boundingBox!.min.x, g.boundingBox!.max.z, -g.boundingBox!.min.z));
/** Peças de vila: de 1 a 6 bordas de vila, o resto prado ou mata (sem rio nem trilho, para o marco caber). */
function edgesFor(seed: number): T[] {
  const r = mulberry32(seed * 977 + 13);
  const n = 1 + Math.floor(r() * 6);
  return Array.from({ length: 6 }, (_, i) => (i < n ? T.Village : r() < 0.5 ? T.Grass : T.Forest));
}

// Mesmo conjunto de vilas com e sem os lotes de esquina. O chalé extra deve
// caber com o beiral da maior era e a expansão máxima da Paisagem viva.
for (const theme of THEMES.filter(t => t.cornerHomes)) {
  lib.applyTheme(theme);
  lib.setEra(3);
  const opts = { detail: 1, houses: lib.houseMeta, villageCore: 5, coreMark: lib.coreMark };
  let gain = 0;
  for (let s = 1; s <= 80; s++) {
    const random = mulberry32(s * 977 + 13), n = 2 + Math.floor(random() * 5);
    const edges = Array.from({ length: 6 }, (_, i) => i < n ? T.Village : random() < 0.5 ? T.Forest : T.Grass);
    const before = buildTile(edges, s * 7919, { ...theme, cornerHomes: undefined }, opts);
    const after = buildTile(edges, s * 7919, theme, opts);
    const mark = after.decos.find(d => d.core)!;
    assert.deepEqual(mark, before.decos.find(d => d.core));
    const wall = (d: Deco) => d.key.startsWith('wall:');
    const original = before.decos.filter(wall), homes = after.decos.filter(wall);
    assert.deepEqual(homes.slice(0, original.length), original);
    const added = homes.slice(original.length);
    assert.ok(added.length <= theme.cornerHomes!);
    gain += added.length;
    for (const h of added) {
      assert.ok(h.sx >= 1.4 && h.sy >= 1.4 && h.sz >= 1.4);
      const [w, d] = lib.houseMeta[Number(h.key.slice(5))].eaves!;
      const c = Math.cos(h.ry), t = Math.sin(h.ry);
      const x = Math.max(0, Math.abs(h.x * c - h.z * t) - w * h.sx * 1.15);
      const z = Math.max(0, Math.abs(h.x * t + h.z * c) - d * h.sz * 1.15);
      assert.ok(Math.hypot(x, z) >= mark.sx * MARK_SPAN[lib.coreMark!.kind]! + 0.011);
      const f = Math.sin(mark.ry), g = Math.cos(mark.ry);
      if (h.x * f + h.z * g > 0) assert.ok(Math.abs(h.x * g - h.z * f) >= 0.18);
    }
  }
  assert.ok(gain > 0, theme.id + ' não recuperou casas nas esquinas');
}

let fails = 0;
const fail = (msg: string) => {
  fails++;
  if (fails <= 20) console.log('  ✗ ' + msg);
};

for (const theme of THEMES) {
  lib.applyTheme(theme);
  const cm = lib.coreMark;
  if (theme.landmark === 'none') {
    if (cm) fail(`${theme.id}: tema sem marco com marco do miolo`);
    continue;
  }
  if (!cm) {
    fail(`${theme.id}: sem marco do miolo`);
    continue;
  }
  const row: string[] = [];
  // Um pasto na rua ocupa o disco inteiro da cerca, inclusive na fileira de casas de canal.
  for (let sector = 0; sector < 6; sector++) {
    const pen = buildTile(Array(6).fill(T.Village), 17 + sector, theme, {
      detail: 1, houses: lib.houseMeta, synergies: [{ sector, kind: 'pasture' }],
    });
    const fence = pen.decos.find(d => d.key === 'fence')!;
    for (const d of pen.decos) if (d.key.startsWith('wall:')) {
      const e = lib.houseMeta[Number(d.key.slice(5))].eaves!;
      const dx = fence.x - d.x, dz = fence.z - d.z, c = Math.cos(d.ry), s = Math.sin(d.ry);
      const u = Math.max(0, Math.abs(dx * c - dz * s) - e[0] * d.sx * 1.15);
      const v = Math.max(0, Math.abs(dx * s + dz * c) - e[1] * d.sz * 1.15);
      assert.ok(Math.hypot(u, v) >= 0.18, theme.id + ' — casa dentro do cercado');
    }
  }
  for (let era = 0; era < 4; era++) {
    lib.setEra(era);
    for (const stage of [0, 3]) {
      let house = 0, mark = 0, cores = 0;
      for (let s = 1; s <= N; s++) {
        const edges = edgesFor(s);
        const villages = edges.filter((e) => e === T.Village).length;
        const b = buildTile(edges, s * 7919, theme, { detail: 1, houses: lib.houseMeta, villageCore: 5, coreMark: cm });
        const hubAt = (t: typeof b) => {
          const c = t.decos.find((d: Deco) => d.core), h = t.decos.find((d: Deco) => d.coreHub);
          return c && h ? (h.y - c.y) / c.sy : null;
        };
        const hub0 = stage ? hubAt(b) : null;
        if (stage) developBuild(b, edges, [0, 0, 0, stage, 0, 0]);
        // As pás do marco do miolo acompanham o corpo que cresceu: o cubo fica na mesma fração da altura dele.
        if (hub0 !== null && Math.abs(hubAt(b)! - hub0) > 1e-6) fail(`${theme.id} semente ${s}: as pás do marco do miolo não subiram com ele`);
        const core = b.decos.filter((d: Deco) => d.core);
        if (core.length > 1) fail(`${theme.id}: ${core.length} marcos do miolo numa peça`);
        if (core.length) {
          cores++;
          const d = core[0];
          // Confere a geometria de verdade depois da virada de era e do crescimento,
          // sem consultar a reserva calculada pelo montador.
          const radius = (MARK_SPAN[cm.kind] ?? cm.foot) * d.sx;
          for (const h of b.decos) if (/^(wall|roof):/.test(h.key)) {
            const mesh = lib.geo(h.key)!;
            if (!mesh.boundingBox) mesh.computeBoundingBox();
            const { min, max } = mesh.boundingBox!;
            const c = Math.cos(h.ry), sn = Math.sin(h.ry);
            const u = (h.z * sn - h.x * c) / h.sx, v = (-h.x * sn - h.z * c) / h.sz;
            const gap = Math.hypot(Math.max(0, min.x - u, u - max.x) * h.sx, Math.max(0, min.z - v, v - max.z) * h.sz);
            assert.ok(gap >= radius + 0.011, theme.id + ' ' + s + ' — beiral ou parede invade o marco');
          }
          assert.ok(edges.some((e, i) => e === T.Village && Math.cos(d.ry - (1 - i) * Math.PI / 3) > 0.999999),
            theme.id + ' ' + s + ' — a fachada precisa dar para uma rua da vila');
          const dx = Math.sin(d.ry), dz = Math.cos(d.ry);
          for (const h of b.decos) if (h.key.startsWith('wall:') && h.x * dx + h.z * dz > 0) {
            assert.ok(Math.abs(h.x * dz - h.z * dx) >= 0.18, theme.id + ' ' + s + ' — lote no acesso à fachada');
          }
          mark = Math.max(mark, top(lib.geo(d.key)) * d.sy);
          // A pegada só cresce até deixar chão para as casas (`MARK_FOOT`); o marco que já era grande assim (a matriz do Brasil) fica como era.
          const r = foot(lib.geo(d.key)!) * Math.max(d.sx, d.sz);
          if (cm.scale > 1 && r > 0.43) fail(`${theme.id}: a pegada do marco do miolo tem raio ${r.toFixed(2)}`);
        }
        if (villages === 6 && !core.length) fail(`${theme.id} semente ${s}: a peça só de vila não mostrou o marco do miolo`);
        for (const d of b.decos) if (/^(wall|roof):/.test(d.key)) house = Math.max(house, top(lib.geo(d.key)) * d.sy);
      }
      if (!cores) fail(`${theme.id} era ${era}: nenhuma peça com o marco do miolo`);
      const ratio = mark / house;
      if (ratio < MARK_MIN) fail(`${theme.id} era ${era} estágio ${stage}: marco do miolo ${ratio.toFixed(2)} × a casa mais alta (piso ${MARK_MIN})`);
      if (!stage) row.push(`e${era} ${ratio.toFixed(2)}`);
    }
  }
  console.log(`  ${theme.id.padEnd(15)} ${cm.key.padEnd(10)} ${cm.kind.padEnd(13)} escala ${cm.scale.toFixed(2)} × altura ${cm.lift.toFixed(2)}  marco ÷ casa: ${row.join('  ')}`);

  // 3. O ritmo só baixa: nenhuma casa mais alta que a da vila de antes (mesma peça, sem marco do miolo).
  lib.setEra(3);
  for (let s = 1; s <= N; s++) {
    const edges = edgesFor(s);
    const tall = (base: boolean) => {
      setCoreBase(base);
      const b = buildTile(edges, s * 7919, theme, { detail: 1, houses: lib.houseMeta });
      setCoreBase(false);
      return Math.max(0, ...b.decos.filter((d) => /^wall:/.test(d.key)).map((d) => d.sy));
    };
    const now = tall(false), before = tall(true);
    if (now > before + 1e-9) fail(`${theme.id} semente ${s}: o ritmo subiu a casa (${now.toFixed(3)} > ${before.toFixed(3)})`);
  }
}

// 4. Fantasma = peça pousada, com o predicado do render e o que a jogada ergue (marco da era, sítio, maravilha).
setJardins(true); // daqui em diante a partida é a do jogo, e o miolo não pode cair numa peça de jardim
const MODES: ModeId[] = ['classico', 'zen', 'relevo'];
let moves = 0, withCore = 0;
for (let seed = 1; seed <= 8; seed++) {
  for (const mode of MODES) {
    const rules: Rules = { ...DEFAULT_RULES, ...modeRules(modeById(mode), seed) };
    const g = new Game(seed, rules, []);
    const rnd = mulberry32(seed * 31 + 7);
    for (let guard = 0; g.current && guard < 60; guard++) {
      const m = g.bestMove(rnd);
      if (!m) break;
      g.rot = m.rot;
      if (!g.place(m.q, m.r)) break;
      const list = g.board.list as readonly CoreHost[];
      const p = g.board.list[g.board.list.length - 1];
      const ghost: CoreHost = { q: p.q, r: p.r, edges: p.edges, def: p.def, eraMark: p.eraMark, site: p.site, wonder: p.wonder };
      const want = villageCores<CoreHost>(list, canHostCore).get(p.key) ?? 0;
      const got = previewVillageCore<CoreHost>(list.slice(0, -1), ghost, canHostCore);
      moves++;
      if (want) withCore++;
      if (want !== got) fail(`${mode} semente ${seed} jogada ${p.index}: fantasma ${got}, pousada ${want}`);
    }
  }
}
// 5. A peça que a regra escolheu comporta o marco: montada como no mundo, ela o mostra (o predicado puro não vê o chão livre do centro).
let shown = 0;
lib.setEra(3);
for (let seed = 1; seed <= 8; seed++) {
  for (const mode of MODES) {
    const theme = THEMES[(seed * 3 + MODES.indexOf(mode)) % THEMES.length];
    if (theme.landmark === 'none') continue;
    lib.applyTheme(theme);
    const rules: Rules = { ...DEFAULT_RULES, ...modeRules(modeById(mode), seed) };
    const g = new Game(seed, rules, []);
    const rnd = mulberry32(seed * 57 + 3);
    for (let guard = 0; g.current && guard < 70; guard++) {
      const m = g.bestMove(rnd);
      if (!m) break;
      g.rot = m.rot;
      if (!g.place(m.q, m.r)) break;
    }
    for (const [key, size] of villageCores<CoreHost>(g.board.list as readonly CoreHost[], canHostCore)) {
      const p = g.board.tiles.get(key)!;
      const b = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, villageCore: size, coreMark: lib.coreMark, special: p.def.special });
      if (b.decos.some((d: Deco) => d.core)) shown++;
      else fail(`${theme.id} ${mode} semente ${seed}: a peça ${key} da regra não comportou o marco do miolo`);
    }
  }
}
// Praça do Centro: ela e a rua levam o peso 0,99 (sem ele o desenho dos quintais passa por cima), sem falha da borda de vila até o meio.
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const { pos, splat } = buildTile([T.Grass, T.Grass, T.Forest, T.Forest, T.Field, T.Village], 1346631033, theme, { detail: 1, houses: lib.houseMeta, continuous: true, center: true });
  const spans: [number, number][] = [];
  for (let v = 0; v < pos.length / 3; v += 3) {
    if ([0, 1, 2].some((k) => Math.abs(splat[(v + k) * 4 + 3] - 0.99) > 1e-6)) continue;
    const r = [0, 1, 2].map((k) => Math.hypot(pos[(v + k) * 3], pos[(v + k) * 3 + 2]));
    spans.push([Math.min(...r), Math.max(...r)]);
  }
  for (let r = 0.02; r < 0.85; r += 0.02) assert.ok(spans.some(([a, b]) => a <= r && b >= r), `${theme.id}: a rua não chega à praça do Centro (falha a ${r.toFixed(2)} do meio)`);
}
assert.ok(withCore > 0, 'nenhuma jogada pôs o marco do miolo');
console.log(`Peças do miolo montadas com o marco: ${shown}`);
console.log(`Marco do miolo: ${THEMES.length} temas × 4 eras × ${N} peças; fantasma = pousada em ${moves} jogadas (${withCore} levaram o marco)`);
if (fails) {
  console.log(`${fails} falha(s)`);
  process.exit(1);
}
