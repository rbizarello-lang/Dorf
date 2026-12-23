// Água e terra na emenda entre platôs (relevo suave, D59), em partidas inteiras de todos os temas no Clássico, com o `buildTile` de
// verdade e a água das vizinhas como o `World` a passa (`BuildOpts.nbWater`). Confere, olhando a geometria montada:
//   1. LÂMINA: nenhuma água de rio ou lago encosta numa borda seca da peça. A encosta da peça de platô desce abaixo da linha d'água
//      a caminho da vizinha mais baixa; antes a água cobria esse chão e saía uma lâmina reta, presa à borda do hexágono, sobre um
//      paredão azul (a captura do Inverno de 05/12/2026);
//   2. EMENDA: em toda divisa seca entre duas peças, o topo do chão dos dois lados fica na mesma altura do mundo, também entre platôs
//      e com o rio de uma delas perto da divisa. Antes a margem do rio da vizinha alta prendia a peça baixa à cota da própria água
//      e abria um degrau na emenda (a encosta da alta descia, a baixa não subia). Rio e trilho ficam de fora: neles o degrau é de
//      propósito (cachoeira, rampa);
//   3. DEGRAU: dentro de uma peça de terra (sem rio nem via) o chão nunca vira paredão. Toda borda seca de uma peça
//      de rio lia "água a 0,3", mesmo com o rio do outro lado, e a margem da vizinha só valia até meia peça da borda: na colina alta
//      (Nova Inglaterra, Capadócia) a terra descia sem motivo e saltava de volta num degrau reto e escuro; na borda ainda aberta
//      sobrava uma lasca em pé. A mesma conta vale junto da borda seca e aberta da peça com rio ou via, que lia como uma bacia.
import { DEFAULT_RULES, type Placed, type Rules } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, hexToWorld, INR, opposite } from '../src/core/hex';
import { softHill } from '../src/core/hills';
import { modeById, modeRules } from '../src/core/modes';
import { levelAt, swellAt } from '../src/core/relief';
import { mulberry32 } from '../src/core/rng';
import { isStrict, T } from '../src/core/tiles';
import { buildTile, LEVEL_STEP, WATER_Y, waterReach, type NbWater, type TileBuild } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

const N = Number(process.argv[2] ?? 4);
const SWELL_DEFAULT = 0.45; // o mesmo de tileContext.ts
const MOUTH = 0.15;
let failed = 0, sheets = 0, seamPts = 0, riverPts = 0, nearWater = 0, tiles = 0, dryTiles = 0, openTiles = 0, steepest = 0;
/** Inclinação máxima (altura por largura) do chão dentro de uma peça de terra. */
const STEEP_MAX = 1.35;
const check = (ok: boolean, msg: string) => {
  if (!ok && failed++ < 30) console.error('FALHOU (água na emenda):', msg);
};

for (const theme of THEMES) {
  for (let seed = 1; seed <= N; seed++) {
    const rules: Rules = { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('classico'), seed) };
    const g = new Game(seed, rules, []);
    const rnd = mulberry32(seed * 7 + 1);
    for (let guard = 0; g.current && guard < 50; guard++) {
      const m = g.bestMove(rnd);
      if (!m) break;
      g.rot = m.rot;
      if (!g.place(m.q, m.r)) break;
    }
    const maxL = theme.relief?.levels ?? 0;
    const lv = (q: number, r: number) => (maxL ? levelAt(seed, q, r, maxL) : 0);
    const amp = theme.relief?.swell ?? (maxL ? 0 : SWELL_DEFAULT);
    const swellOf = amp ? (q: number, r: number) => amp * swellAt(seed, q, r) : undefined;
    // A água das vizinhas, como `TileContext.nbWaterFor` (largura de origem nas duas peças: as duas leem a mesma conta).
    const nbWater = (p: Placed): NbWater[] => {
      const out: NbWater[] = [];
      const { x: cx, z: cz } = hexToWorld(p.q, p.r);
      for (let w = 0; w < 6; w++) {
        const nb = g.board.get(p.q + DIRS[w][0], p.r + DIRS[w][1]);
        const reach = nb && waterReach(nb.def.edges, nb.def.seed, undefined, nb.def.special);
        if (!nb || !reach) continue;
        const { x: nx, z: nz } = hexToWorld(nb.q, nb.r);
        const b = -(nb.rot * Math.PI) / 3, dx = nx - cx, dz = nz - cz;
        out.push({ reach, edge: (w - p.rot + 6) % 6, turn: p.rot - nb.rot, ox: dx * Math.cos(b) - dz * Math.sin(b), oz: dx * Math.sin(b) + dz * Math.cos(b), rise: (lv(nb.q, nb.r) - lv(p.q, p.r)) * LEVEL_STEP });
      }
      return out;
    };
    const built = new Map<string, TileBuild>();
    for (const p of g.board.list) {
      const hill = softHill(g.board, p.def, p, maxL ? lv : undefined, LEVEL_STEP, swellOf);
      built.set(p.key, buildTile(p.def.edges, p.def.seed, theme, { detail: 0.2, hill, hand: softHill(g.board, p.def), nbWater: nbWater(p), houses: [] }));
    }
    // 1. Lâmina: a água de rio e lago (a que fica em WATER_Y; a dos patamares alagados fica em outra altura) longe das bordas secas.
    for (const p of g.board.list) {
      if (!p.def.edges.includes(T.Water)) continue;
      tiles++;
      const w = built.get(p.key)!.water;
      for (let k = 0; k < w.length; k += 9) {
        if (Math.abs(w[k + 1] - WATER_Y) > 1e-6) continue;
        const cx = (w[k] + w[k + 3] + w[k + 6]) / 3, cz = (w[k + 2] + w[k + 5] + w[k + 8]) / 3;
        for (let i = 0; i < 6; i++) {
          if (p.def.edges[i] === T.Water) continue;
          const a = Math.PI / 6 + (Math.PI / 3) * i, mx = Math.cos(a), mz = Math.sin(a);
          if (INR - (cx * mx + cz * mz) < 0.04 && Math.abs(cz * mx - cx * mz) < 0.35) {
            sheets++;
            check(false, `${theme.id} semente ${seed} peça ${p.q},${p.r} (nível ${lv(p.q, p.r)}): água a ${(INR - (cx * mx + cz * mz)).toFixed(3)} da borda seca ${i}`);
            break;
          }
        }
      }
    }
    // 3. Degrau: a inclinação de cada triângulo do topo do chão nas peças de terra (a parede de fora fica além da borda do hexágono).
    for (const p of g.board.list) {
      // Na vila os arrimos são degraus de propósito.
      if (p.def.edges.includes(T.Village)) continue;
      // Com rio ou via o barranco é de propósito: ali só contam os setores de borda seca e ainda aberta, longe de canto preso (a beira que
      // ficava em pé em volta da peça de estrada). `open[i]`: a borda de origem `i` e as duas ao lado dela estão abertas.
      const strictTile = p.def.edges.some(isStrict);
      const free = p.def.edges.map((_, i) => !g.board.get(p.q + DIRS[(i + p.rot) % 6][0], p.r + DIRS[(i + p.rot) % 6][1]));
      const open = p.def.edges.map((t, i) => !isStrict(t) && free[i] && free[(i + 1) % 6] && free[(i + 5) % 6]);
      if (strictTile && !open.includes(true)) continue;
      const tb = built.get(p.key)!, P = tb.pos;
      // O morro e o pé da serra são íngremes de propósito.
      if (tb.mound || tb.crag || tb.relief) continue;
      if (strictTile) openTiles++;
      else dryTiles++;
      let worst = 0, at = '';
      for (let k = 0; k < tb.groundEnd; k += 9) {
        const inside = [0, 3, 6].every((o) => [0, 1, 2, 3, 4, 5].every((i) => {
          const b = Math.PI / 6 + (Math.PI / 3) * i;
          return P[k + o] * Math.cos(b) + P[k + o + 2] * Math.sin(b) <= INR + 1e-3;
        }));
        const ux = P[k + 3] - P[k], uy = P[k + 4] - P[k + 1], uz = P[k + 5] - P[k + 2], vx = P[k + 6] - P[k], vy = P[k + 7] - P[k + 1], vz = P[k + 8] - P[k + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (!inside || Math.abs(ny) < 1e-3) continue;
        if (strictTile) {
          const cx = (P[k] + P[k + 3] + P[k + 6]) / 3, cz = (P[k + 2] + P[k + 5] + P[k + 8]) / 3, i = Math.floor((Math.atan2(cz, cx) / (Math.PI / 3)) + 6) % 6;
          // Só a faixa junto da borda: mais para dentro manda o declive da margem.
          const b = Math.PI / 6 + (Math.PI / 3) * i;
          if (!open[i] || INR - (cx * Math.cos(b) + cz * Math.sin(b)) > 0.15) continue;
        }
        const steep = Math.hypot(nx, nz) / Math.abs(ny);
        if (steep > worst) (worst = steep), (at = `${P[k].toFixed(2)},${P[k + 2].toFixed(2)}`);
      }
      steepest = Math.max(steepest, worst);
      check(worst < STEEP_MAX, `${theme.id} semente ${seed} peça ${p.q},${p.r} ${p.def.edges.join('')}: paredão no meio do chão, inclinação ${worst.toFixed(2)} em ${at}`);
    }
    // 2. Emenda: o topo do chão em cada ponto da borda, no mundo, dos dois lados.
    // O barranco que segura o rio rente à divisa vale dos dois lados (`nbScarp` em tileBuilder.ts): também ali a emenda fecha.
    const tops = (p: Placed) => {
      const tb = built.get(p.key)!, m = new Map<string, number>(), near = new Set<string>();
      const { x: cx, z: cz } = hexToWorld(p.q, p.r), a = (p.rot * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a);
      for (let k = 0; k < tb.groundEnd; k += 3) {
        const x = tb.pos[k], z = tb.pos[k + 2];
        // O ponto da borda; no canto valem as duas, e o canto com rio ou trilho fica de fora (a parede da água sobe até a linha d'água).
        let on = false, strict = false;
        for (let i = 0; i < 6; i++) {
          const b = Math.PI / 6 + (Math.PI / 3) * i;
          if (Math.abs(x * Math.cos(b) + z * Math.sin(b) - INR) >= 2e-4) continue;
          on = true;
          strict ||= isStrict(p.def.edges[i]);
        }
        if (!on || strict) continue;
        const key = `${Math.round((x * c - z * s + cx) * 400)},${Math.round((x * s + z * c + cz) * 400)}`;
        const y = tb.pos[k + 1] + lv(p.q, p.r) * LEVEL_STEP;
        if (!(m.get(key)! >= y)) m.set(key, y);
        // Ao lado da boca do rio (o canto de uma borda de água), a cachoeira e o lábio de pedra mandam na cota.
        let mouth = false;
        for (let i = 0; i < 6; i++) {
          if (p.def.edges[i] !== T.Water) continue;
          for (const c of [i, i + 1]) {
            const a = (Math.PI / 3) * c;
            mouth ||= Math.hypot(x - Math.cos(a), z - Math.sin(a)) < MOUTH;
          }
        }
        if (mouth) near.add(key);
      }
      return { m, near };
    };
    const topOf = new Map(g.board.list.map((p) => [p.key, tops(p)]));
    for (const p of g.board.list) {
      for (let w = 0; w < 3; w++) {
        const nb = g.board.get(p.q + DIRS[w][0], p.r + DIRS[w][1]);
        if (!nb || isStrict(p.edges[w]) || isStrict(nb.edges[opposite(w)])) continue;
        const wet = p.def.edges.includes(T.Water) || nb.def.edges.includes(T.Water);
        const { m: A, near: nA } = topOf.get(p.key)!, { m: B, near: nB } = topOf.get(nb.key)!;
        let worst = 0, at = '';
        for (const [k, ya] of A) {
          const yb = B.get(k);
          if (yb === undefined) continue;
          if (nA.has(k) || nB.has(k)) {
            riverPts++;
            continue;
          }
          seamPts++;
          if (Math.abs(ya - yb) > worst) (worst = Math.abs(ya - yb)), (at = `${k} ${ya.toFixed(3)}/${yb.toFixed(3)} n=${[...A.keys()].filter((q) => B.has(q)).length}`);
        }
        if (wet) nearWater++;
        check(worst < 2e-3, `${theme.id} semente ${seed}: emenda ${p.q},${p.r} (nível ${lv(p.q, p.r)}) × ${nb.q},${nb.r} (nível ${lv(nb.q, nb.r)}) abre ${worst.toFixed(3)}${wet ? " (com água)" : ""} ${at}`);
      }
    }
  }
}

console.log(`Água na emenda: ${tiles} peças com água, ${sheets} lâminas em borda seca, ${seamPts} pontos de emenda seca e ${riverPts} junto da boca de um rio, de fora (${nearWater} emendas com água de um dos lados); ${dryTiles} peças de terra e ${openTiles} de rio ou via com borda aberta, inclinação máxima ${steepest.toFixed(2)}.`);
if (failed) {
  console.error(`${failed} falha(s).`);
  process.exit(1);
}
