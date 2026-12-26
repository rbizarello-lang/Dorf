// Arrozal em patamares (`Theme.paddyFields.steps`): em partidas de verdade, montadas como o jogo monta (`TileContext`), confere que a curva de
// nível atravessa a emenda (a mesma cota desenhada e a mesma força dos degraus dos dois lados e nos três do canto), que só o arroz ganha
// degraus, que nada se planta no barranco, que o arroz está sobre o campo pintado, que a malha não abre nos raios da peça e que, sem `steps`, não há degrau.
import assert from 'node:assert/strict';
import { DEFAULT_RULES, type Placed, type Rules } from '../src/core/board';
import { Game } from '../src/core/game';
import { corner, DIRS } from '../src/core/hex';
import { stepSeams, stepStrength } from '../src/core/hills';
import { modeById, modeRules, type ModeId } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { setMagra } from '../src/render/magra';
import { buildTile, riceField, type TileBuild } from '../src/render/tileBuilder';
import { TileContext } from '../src/render/tileContext';
import { THEMES } from '../src/themes/themes';
import type { Theme } from '../src/themes/types';

const oriental = THEMES.find((t) => t.paddyFields?.steps)!;
assert(oriental, 'nenhum tema tem arrozal em patamares');
assert.equal(THEMES.filter((t) => t.paddyFields?.steps).length, 1);

// A regra da divisa, refeita aqui: simétrica no par e igual nas três peças do canto.
const near = (a: number, b: number, msg: string, tol = 1e-9) => assert(Math.abs(a - b) <= tol, `${msg}: ${a} e ${b}`);
const rnd0 = mulberry32(5);
for (let k = 0; k < 200; k++) {
  const [a, b, c] = [rnd0(), rnd0(), rnd0()].map((v) => v * 0.6), yes = [true, true, true, true, true, true], all = [6, 6, 6, 6, 6, 6];
  const of = (mid: number, x: number, y: number) => stepSeams(mid, all, [y, undefined, undefined, undefined, undefined, x], yes);
  near(of(a, b, c).edges[0], of(c, a, b).edges[5], 'a força da borda muda de um lado para o outro');
  near(of(a, b, c).corners[0], of(b, c, a).corners[0], 'a força do canto muda entre as peças');
  near(of(a, b, c).corners[0], of(c, a, b).corners[0], 'a força do canto muda entre as peças');
}
assert(stepStrength(0) === 0 && stepStrength(1) === 1);
assert.deepEqual(stepSeams(0.5, [6, 6, 6, 6, 6, 6], [0, undefined, 0, 0, 0, 0], [false, true, true, true, true, true]).corners.slice(0, 3), [0, 0, 0], 'canto sem as três peças de arroz fica liso');
const none = [undefined, undefined, undefined, undefined, undefined, undefined], no = none.map(() => false);
assert.deepEqual(stepSeams(0, [2, 2, 0, 3, 3, 3], none, no).wide, [false, false, false, true, true, true], 'duas bordas sozinhas não bastam');
assert.deepEqual(stepSeams(0, [2, 0, 0, 1, 0, 2], [undefined, undefined, undefined, undefined, undefined, 0], no).wide, [true, false, false, false, false, true], 'duas bordas que seguem na vizinha bastam');

const context = (theme: Theme, g: Game, seed: number, piece: boolean) => new TileContext({
  theme, board: g.board, quality: 'high', lib: {}, unwarp: undefined, reliefSeed: seed, levelsEnabled: true, reliefMax: piece ? 2 : theme.relief?.levels ?? 0,
  pieceRelief: piece, hillsOn: true, shoreBanks: true, reliefSoft: true, vivaOn: false, tierForce: null, bays: new Map(), baked: new Map(), surfaces: new Map(),
  flows: new Map(), widths: new Map(), nbWant: new Map(), spanSig: () => '',
} as unknown as ConstructorParameters<typeof TileContext>[0]);

const smooth: Theme = { ...oriental, paddyFields: { ...oriental.paddyFields!, steps: undefined } };

/** Inclinação de parede de barranco e a folga da emenda. */
const WALL = 1.5, SEAM = 0.004;
/** Os pesos do chão desenhado de cima, no ponto (x, z) da peça: `k` 2 é a lavoura (0,6 ou mais no miolo do campo) e 0 o prado. */
const splatAt = (t: TileBuild, x: number, z: number, k: number) => {
  let y = -Infinity, w = 0;
  for (let i = 0; i < t.pos.length; i += 9) {
    const ax = t.pos[i], az = t.pos[i + 2], bx = t.pos[i + 3] - ax, bz = t.pos[i + 5] - az, cx = t.pos[i + 6] - ax, cz = t.pos[i + 8] - az, d = bx * cz - bz * cx;
    if (Math.abs(d) < 1e-10) continue;
    const u = ((x - ax) * cz - (z - az) * cx) / d, v = (bx * (z - az) - bz * (x - ax)) / d;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const h = t.pos[i + 1] * (1 - u - v) + t.pos[i + 4] * u + t.pos[i + 7] * v, s = (i / 3) * 4 + k;
    if (h > y) (y = h), (w = t.splat[s] * (1 - u - v) + t.splat[s + 4] * u + t.splat[s + 8] * v);
  }
  return w;
};
const cropAt = (t: TileBuild, x: number, z: number) => splatAt(t, x, z, 2);
/** 1 no campo alagado: ali só a lavoura pesa, sem os outros terrenos. */
const pondAt = (t: TileBuild, x: number, z: number) => Number(cropAt(t, x, z) > 0.45 && splatAt(t, x, z, 0) + splatAt(t, x, z, 1) + splatAt(t, x, z, 3) < 0.25);
let bare = 0, sown = 0, rays = 0, shores = 0, hard = 0;
let seams = 0, points = 0, corners = 0, plants = 0, steep = 0, worst = 0, loose = 0;
const rows: string[] = [];
for (const mode of ['classico', 'zen', 'relevo', 'terra'] as ModeId[]) {
  let rice = 0, stepped = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const rules: Rules = { ...DEFAULT_RULES, ...oriental.rules, ...modeRules(modeById(mode), seed) };
    const g = new Game(seed, rules, []), rnd = mulberry32(seed * 7 + 1);
    for (let n = 0; g.current && n < 60; n++) {
      const m = g.bestMove(rnd);
      if (!m) break;
      g.rot = m.rot;
      if (!g.place(m.q, m.r)) break;
      while (g.discardIfStuck());
    }
    setMagra(mode === 'relevo' || mode === 'terra');
    const ctx = context(oriental, g, seed, !!rules.relief), flat = context(smooth, g, seed, !!rules.relief);
    /** A cultura que o jogo planta na peça: a do campo a que ela se uniu. */
    const cropOf = (p: Placed) => ctx.cropSeedAt(p.def, p, g.board);
    const built = new Map<Placed, { tile: TileBuild; plain: TileBuild; steps: ReturnType<TileContext['hillFor']>['steps']; y: number }>();
    for (const p of g.board.list) {
      if (!riceField(oriental, { edges: p.def.edges, seed: cropOf(p) })) continue;
      const opts = ctx.hillFor(p.def, p);
      const base = { detail: 0.65, houses: [], center: p.index === 0, continuous: rules.relief !== undefined && mode !== 'classico', cropSeed: cropOf(p), ...opts, levels: ctx.levelsFor(p.q, p.r, p.rot, p.def) };
      const tile = buildTile(p.def.edges, p.def.seed, oriental, base);
      const plain = buildTile(p.def.edges, p.def.seed, oriental, { ...base, steps: undefined });
      built.set(p, { tile, plain, steps: opts.steps, y: ctx.heightOf(p.q, p.r) });
      rice++;
      const where = `${mode} semente ${seed} ${p.q},${p.r}`;
      if (tile.stepped?.includes(true)) {
        stepped++;
        // A assinatura guarda os degraus: sem isso a vizinha não seria refeita quando a emenda muda.
        assert.notEqual(ctx.hillSig(p.def, p, g.board), flat.hillSig(p.def, p, g.board), `${where}: os degraus não estão na assinatura`);
        // No raio entre dois setores a cota é uma só e o campo não acaba numa reta: o arroz está sempre sobre o campo pintado.
        for (let k = 0; k < 6; k++) {
          const [cx, cz] = corner(k), field = p.def.edges[k] === T.Field && p.def.edges[(k + 5) % 6] === T.Field;
          /** A diferença de `f` entre os dois lados do raio, a `e` dele. */
          const across = (f: (x: number, z: number) => number, r: number, e: number) => Math.abs(f(cx * r - cz * e, cz * r + cx * e) - f(cx * r + cz * e, cz * r - cx * e));
          let cut = 0;
          for (let r = 0.1; r < 0.97; r += 0.03) {
            const open = (t: TileBuild) => across((x, z) => t.hill!.at(x, z), r, 1e-5), jump = (t: TileBuild) => across((x, z) => cropAt(t, x, z), r, 0.002);
            assert(open(tile) < open(plain) + 0.002, `${where}: a malha abre no raio ${k}`);
            if (field && jump(tile) > jump(plain) + 0.2) cut++;
          }
          rays = Math.max(rays, cut);
          // A célula da margem passa para o setor do outro terreno: a pintura passa com ela.
          if (tile.stepped[k] !== tile.stepped[(k + 5) % 6]) {
            shores++;
            let edge = 0;
            for (let r = 0.1; r < 0.97; r += 0.03) if (across((x, z) => pondAt(tile, x, z), r, 0.012) && !across((x, z) => pondAt(plain, x, z), r, 0.012)) edge++;
            if (edge >= 6) hard++;
          }
        }
        for (const d of tile.decos) if (d.key.startsWith('crop:rice')) {
          sown++;
          if (cropAt(tile, d.x, d.z) < 0.3) bare++;
        }
      }
      // Só em campo largo: a borda com degraus fica num trecho de três ou mais bordas de lavoura seguidas, ou de duas que seguem noutras duas da vizinha.
      const ring = (edges: readonly T[]) => edges.map((t) => (t === T.Field ? 'c' : '.')).join('').repeat(3), around = ring(p.edges);
      tile.stepped?.forEach((on, i) => {
        if (!on) return;
        const w = (i + p.rot) % 6 + 6, wide = [w - 1, w, w + 1].some((k) => {
          const nb = around[k] === 'c' && g.board.get(p.q + DIRS[k % 6][0], p.r + DIRS[k % 6][1]);
          return nb && riceField(oriental, { edges: nb.def.edges, seed: cropOf(nb) }) && /^cc|cc$/.test(ring(nb.edges).slice((k + 3) % 6 + 5, (k + 3) % 6 + 8));
        });
        assert(/ccc/.test(around.slice(w - 2, w + 3)) || (wide && /cc/.test(around.slice(w - 1, w + 2))), `${where}: degrau solto num retalho de lavoura`);
      });
      assert(!plain.stepped?.includes(true), `${where}: patamar sem o pedido da peça`);
      // A planta pisa no chão plano do patamar ou na encosta lisa, nunca na parede do barranco.
      for (const d of tile.decos) {
        const side = Math.floor((Math.atan2(d.z, d.x) * 3) / Math.PI + 6) % 6;
        if (!d.key.startsWith('crop:rice') || !tile.stepped?.[side]) continue;
        const e = 0.002, h = tile.hill!, slope = Math.hypot(h.at(d.x + e, d.z) - h.at(d.x - e, d.z), h.at(d.x, d.z + e) - h.at(d.x, d.z - e)) / (2 * e);
        plants++;
        if (slope > WALL) steep++;
      }
    }
    for (const [p, a] of built) for (let i = 0; i < 6; i++) {
      const w = (i + p.rot) % 6, nb = g.board.get(p.q + DIRS[w][0], p.r + DIRS[w][1]), b = nb && built.get(nb);
      if (!b || p.def.edges[i] !== T.Field || nb.edges[(w + 3) % 6] !== T.Field) continue;
      const j = (w + 3 - nb.rot + 12) % 6, where = `${mode} semente ${seed} ${p.q},${p.r} borda ${i}`;
      near(a.steps!.edges[i], b.steps!.edges[j], `${where}: força da borda`);
      near(a.steps!.corners[i], b.steps!.corners[(j + 1) % 6], `${where}: força do canto`);
      if (a.steps!.corners[i]) corners++;
      if (a.steps!.edges[i] > 0.5) seams++;
      const [ax, az] = corner(i), [bx, bz] = corner((i + 1) % 6), [cx, cz] = corner(j), [dx, dz] = corner((j + 1) % 6);
      for (let k = 1; k < 40; k++) {
        const t = k / 40, inside = 0.99999, here = [(ax + (bx - ax) * t) * inside, (az + (bz - az) * t) * inside] as const, there = [(dx + (cx - dx) * t) * inside, (dz + (cz - dz) * t) * inside] as const;
        const gap = (u: TileBuild, v: TileBuild) => Math.abs(a.y + u.hill!.at(...here) - b.y - v.hill!.at(...there));
        points++;
        const open = gap(a.tile, b.tile), before = gap(a.plain, b.plain);
        // Em poucas quinas do Relevo a encosta lisa já não casa ao milímetro, e a parede do degrau aumenta essa folga.
        if (before > 0.001) loose++;
        else worst = Math.max(worst, open);
        assert(open < (before > 0.001 ? before + 0.02 : SEAM), `${where} t ${t}: a emenda abre ${open.toFixed(4)} (lisa: ${before.toFixed(4)})`);
      }
    }
  }
  rows.push(`${mode}: ${stepped} de ${rice} peças de arroz com degraus`);
}
console.log(rows.join('\n'));
assert(hard < shores * 0.1, `a pintura do campo para no raio em ${hard} de ${shores} divisas com outro terreno`);
assert(bare / sown < 0.01, `${bare} de ${sown} pés de arroz fora do campo pintado`);
assert(rays < 7, `a pintura do campo acaba numa reta: ${rays} de 29 pontos de um raio da peça`);
console.log(`${bare} de ${sown} pés de arroz fora do campo pintado; no máximo ${rays} de 29 pontos de um raio com salto na pintura`);
assert(seams > 40 && corners > 20 && plants > 5000, `poucos patamares para o teste valer (${seams} divisas, ${corners} cantos, ${plants} pés)`);
assert(loose < points * 0.005, `${loose} pontos em que a encosta lisa não casa`);
assert(steep / plants < 0.01, `${steep} de ${plants} pés de arroz no barranco`);
console.log(`${seams} divisas em degraus, ${corners} cantos, ${points} pontos de emenda (abertura máxima ${worst.toFixed(4)}, ${loose} em quinas do Relevo que já não casavam); ${plants} pés de arroz nos patamares, ${steep} no barranco`);
