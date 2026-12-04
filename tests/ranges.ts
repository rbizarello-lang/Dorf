// Cordilheira do entorno (src/core/ranges.ts): as duas leis conferidas por força bruta, com os vértices de verdade do molde de cada
// maciço (cheio e leve, no giro e no tamanho em que são desenhados), contra TODAS as casas do tabuleiro e da fronteira (o código só
// olha a peça mais próxima e a coroa do molde), determinismo, independência da ordem das jogadas e a serra que só recua.
// Só aparência: nada disto entra no replay. A geometria das casas é reescrita aqui (grade flat-top de raio 1), sem chamar hex.ts.
import { MASSIF_CELLS, MASSIF_CELLS_LIGHT, MASSIF_FORMS, MASSIF_KINDS, massifMould, type MassifForm } from '../src/core/massif';
import { RANGE_REACH, rangeSites, rangeTop, type RangeSpec } from '../src/core/ranges';
import { mulberry32 } from '../src/core/rng';

let failed = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed++;
    if (failed <= 12) console.error('FALHOU:', msg);
  }
};

const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const center = (q: number, r: number) => ({ x: 1.5 * q, z: Math.sqrt(3) * (r + q / 2) });
/** Os 6 cantos e o centro da casa: os pontos que nenhum maciço pode cobrir nem esconder. */
const points = (q: number, r: number) => {
  const c = center(q, r);
  const out = [c];
  for (let k = 0; k < 6; k++) out.push({ x: c.x + Math.cos((k * Math.PI) / 3), z: c.z + Math.sin((k * Math.PI) / 3) });
  return out;
};
const key = (q: number, r: number) => q + ',' + r;

/** Tabuleiro sorteado: cresce de casa em casa a partir da origem (compacto ou em braços, pelo `spread`). */
function grow(seed: number, n: number, spread: number) {
  const rng = mulberry32(seed);
  const tiles: { q: number; r: number }[] = [{ q: 0, r: 0 }];
  const has = new Set([key(0, 0)]);
  while (tiles.length < n) {
    const from = tiles[Math.floor(rng() ** spread * tiles.length)];
    const [dq, dr] = DIRS[Math.floor(rng() * 6)];
    const q = from.q + dq, r = from.r + dr;
    if (has.has(key(q, r))) continue;
    has.add(key(q, r));
    tiles.push({ q, r });
  }
  return tiles;
}

/** Tudo o que precisa ficar à vista: as peças e as casas vazias encostadas nelas (a fronteira), pelo centro. */
function guarded(tiles: { q: number; r: number }[]) {
  const seen = new Set<string>();
  const out: { x: number; z: number }[] = [];
  const put = (q: number, r: number) => {
    if (seen.has(key(q, r))) return;
    seen.add(key(q, r));
    out.push(center(q, r));
  };
  for (const t of tiles) {
    put(t.q, t.r);
    for (const [dq, dr] of DIRS) put(t.q + dq, t.r + dr);
  }
  return out;
}
/** Os 7 pontos da casa (os 6 cantos e o centro) em volta de (0, 0): o que nenhum maciço pode esconder. */
const CELL = points(0, 0);

/**
 * Os pontos do molde que contam: `up` são os vértices acima do chão (x, y, z seguidos) e `foot` os pontos (x, z) em que a malha
 * toca o chão ou sai dele (o vértice acima do chão e o ponto em que a aresta cruza a cota 0). Lidos dos triângulos, sem repetição.
 */
function mouldPoints(form: MassifForm, kind: number) {
  const up: number[] = [], foot: number[] = [];
  const seen = new Set<string>();
  let far = 0, top = 0;
  for (const cells of [MASSIF_CELLS, MASSIF_CELLS_LIGHT]) {
    const { pos } = massifMould(form, kind, cells);
    check(pos.length > 0 && pos.length % 9 === 0, `molde ${form} ${kind}/${cells}: ${pos.length} números não são triângulos`);
    for (let t = 0; t < pos.length; t += 9) {
      for (let a = 0; a < 3; a++) {
        const i = t + a * 3, j = t + ((a + 1) % 3) * 3;
        const x = pos[i], y = pos[i + 1], z = pos[i + 2];
        const y2 = pos[j + 1];
        if (y > 0 !== y2 > 0) {
          const u = y / (y - y2);
          foot.push(x + (pos[j] - x) * u, z + (pos[j + 2] - z) * u);
        }
        if (y <= 0) continue;
        const k = `${cells} ${x} ${y} ${z}`;
        if (seen.has(k)) continue;
        seen.add(k);
        up.push(x, y, z);
        foot.push(x, z);
        far = Math.max(far, Math.hypot(x, z));
        top = Math.max(top, y);
      }
    }
  }
  for (let k = 0; k < foot.length; k += 2) far = Math.max(far, Math.hypot(foot[k], foot[k + 1]));
  // As duas medidas que a poda do laço abaixo supõe (o molde cabe em 1,25 raio, contando a face que desce do último nó de dentro
  // até o primeiro de fora, e não passa da altura 1).
  check(far <= 1.25 && top <= 1.0001 && top > 0.85, `molde ${form} ${kind}: alcance ${far.toFixed(3)} ou altura ${top.toFixed(3)} fora do esperado`);
  return { up, foot };
}
const MOULDS = new Map(MASSIF_FORMS.map((f) => [f, Array.from({ length: MASSIF_KINDS }, (_, k) => mouldPoints(f, k))]));
// O que o material lê do molde (rodada 4): uma normal unitária e para cima por vértice, e a curvatura no canal verde, entre 0 e 1.
for (const f of MASSIF_FORMS) {
  for (let k = 0; k < MASSIF_KINDS; k++) {
    for (const cells of [MASSIF_CELLS, MASSIF_CELLS_LIGHT]) {
      const { pos, col, nrm } = massifMould(f, k, cells);
      check(nrm.length === pos.length && col.length === pos.length, `molde ${f} ${k}/${cells}: normais ou cores fora do tamanho`);
      let bad = 0;
      for (let i = 0; i < nrm.length; i += 3) {
        if (Math.abs(Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) - 1) > 1e-5 || nrm[i + 1] <= 0 || col[i + 1] < 0 || col[i + 1] > 1) bad++;
      }
      check(bad === 0, `molde ${f} ${k}/${cells}: ${bad} vértices com normal torta ou curvatura fora de 0 a 1`);
    }
  }
}
for (const f of MASSIF_FORMS) check(JSON.stringify(Array.from(massifMould(f, 1, MASSIF_CELLS).pos)) === JSON.stringify(Array.from(massifMould(f, 1, MASSIF_CELLS).pos)), `o molde ${f} muda de uma chamada para outra`);

// A inclinação mais baixa da curva do zoom (0,56 rad, `cameraRig.ts`): um raio que desce da câmera nunca é mais deitado que isto.
const SIGHT = Math.tan(0.56);
// Os temas de hoje e os casos de borda: cada forma, com e sem gigantes, estreita e larga.
// O teto de quem está em cima da encosta (`rangeTop`, que a câmera usa): nenhum ponto da SUPERFÍCIE do molde, a `rho` do eixo ou
// mais longe, passa dele. Confere o miolo das faces (não só os vértices), no molde cheio e no leve; no cume vale a altura cheia.
// E é um teto justo: a cada 0,02 raio fica a menos de 0,12 da altura acima do ponto mais alto amostrado dali para fora.
{
  let worst = 0, loose = 0;
  for (const form of MASSIF_FORMS) {
    for (let kind = 0; kind < MASSIF_KINDS; kind++) {
      const site = { h: 1, form, kind };
      const env = new Float64Array(80);
      for (const cells of [MASSIF_CELLS, MASSIF_CELLS_LIGHT]) {
        const { pos } = massifMould(form, kind, cells);
        for (let t = 0; t < pos.length; t += 9) {
          for (let a = 0; a <= 10; a++) {
            for (let b = 0; a + b <= 10; b++) {
              const u = a / 10, v = b / 10, w = 1 - u - v;
              const x = pos[t] * u + pos[t + 3] * v + pos[t + 6] * w, y = pos[t + 1] * u + pos[t + 4] * v + pos[t + 7] * w, z = pos[t + 2] * u + pos[t + 5] * v + pos[t + 8] * w;
              if (y <= 0) continue;
              const rho = Math.hypot(x, z), k = Math.min(79, Math.floor(rho / 0.02));
              worst = Math.max(worst, y - rangeTop(site, rho));
              env[k] = Math.max(env[k], y);
            }
          }
        }
      }
      for (let k = 78; k >= 0; k--) env[k] = Math.max(env[k], env[k + 1]);
      for (let k = 0; k < 80; k++) loose = Math.max(loose, rangeTop(site, k * 0.02) - env[k]);
      check(Math.abs(rangeTop(site, 0) - env[0]) < 1e-9, `${form} ${kind}: o teto no eixo (${rangeTop(site, 0).toFixed(3)}) não é o cume (${env[0].toFixed(3)})`);
      check(rangeTop(site, 9) === 0, `${form} ${kind}: há teto fora do pé`);
    }
  }
  check(worst <= 1e-9, `um ponto da superfície do molde passa ${worst.toFixed(3)} acima do teto de \`rangeTop\``);
  check(loose < 0.12, `o teto de \`rangeTop\` ficou frouxo (${loose.toFixed(3)} da altura acima da superfície)`);
}

const SPECS: RangeSpec[] = [
  { height: 6.4, density: 0.72, spread: 1.1, form: 'serra' },
  { height: 5.8, density: 0.5, spread: 0.55, form: 'serra' },
  { height: 3.2, density: 0.55, spread: 1.5, form: 'mesa' },
  { height: 2.4, density: 0.6, spread: 1.8, form: 'mesa' },
  { height: 3.4, density: 0.7, spread: 1.6, form: 'domo' },
  { height: 3.4, density: 0.6, spread: 1.3, form: 'domo', giant: { form: 'vulcao', scale: 1.9, share: 0.08 } },
  { height: 3.6, density: 0.65, spread: 1.45, form: 'domo', giant: { form: 'serra', scale: 1.4, share: 0.2 } },
  { height: 5, density: 0.5, spread: 1.2, form: 'vulcao' },
  // Os extremos: todo maciço gigante e bem maior, pegada muito larga; e pegada muito estreita.
  { height: 4, density: 0.6, spread: 3, form: 'mesa', giant: { form: 'domo', scale: 3, share: 1 } },
  { height: 5, density: 0.6, spread: 0.3, form: 'vulcao', giant: { form: 'serra', scale: 1, share: 0 } },
];
const sig = (list: ReturnType<typeof rangeSites>) =>
  list
    .map((m) => [m.site.form, m.site.kind, ...[m.site.i, m.site.j, m.site.x, m.site.z, m.site.r, m.site.h, m.d, m.scale].map((v) => v.toFixed(6))].join(' '))
    .sort()
    .join('\n');

const formsSeen = new Map<string, number>();
let boards = 0, massifs = 0, tallest = 0, closest = Infinity, tightFoot = Infinity, steepest = 0, steepestOf = '';
for (const spec of SPECS) {
  for (const seed of [1, 7, 42, 2026, 20261203, 0x9e3779b9]) {
    for (const [n, spread] of [[1, 1], [6, 1], [30, 1], [60, 0.4], [120, 2.2]] as const) {
      const tiles = grow(seed ^ (n * 7919), n, spread);
      const list = rangeSites(seed, tiles, spec);
      boards++;
      massifs += list.length;
      check(list.length > 0, `semente ${seed}, ${n} peças: nenhum maciço`);
      // Determinismo e ordem: o mesmo conjunto de peças, em qualquer ordem, dá a mesma serra.
      check(sig(rangeSites(seed, tiles, spec)) === sig(list), `semente ${seed}: duas chamadas diferem`);
      check(sig(rangeSites(seed, [...tiles].reverse(), spec)) === sig(list), `semente ${seed}: a ordem das peças muda a serra`);
      const cells = guarded(tiles);
      for (const m of list) {
        const name = `maciço ${m.site.i},${m.site.j} (semente ${seed}, ${n} peças, ${m.site.form} ${m.site.kind})`;
        check(m.scale > 0 && m.scale <= 1 && m.d <= RANGE_REACH + 1e-9, `${name}: escala ${m.scale} ou distância ${m.d} fora da faixa`);
        const isGiant = !!spec.giant && m.site.kind === MASSIF_KINDS - 1;
        const grow = isGiant ? spec.giant!.scale : 1;
        check(m.site.h <= spec.height * 1.13 * grow && m.site.h >= spec.height * 0.49 * grow, `${name}: altura ${m.site.h} fora do que o tema pede`);
        // A forma é a do tema; a dos gigantes, só no último molde, que os outros não usam.
        check(m.site.form === (isGiant ? spec.giant!.form : spec.form), `${name}: forma ${m.site.form} que o tema não pediu`);
        formsSeen.set(m.site.form, (formsSeen.get(m.site.form) ?? 0) + 1);
        check(Number.isInteger(m.site.kind) && m.site.kind >= 0 && m.site.kind < MASSIF_KINDS, `${name}: molde que não existe`);
        const r = m.site.r * m.scale, h = m.site.h * m.scale;
        if (!isGiant) tallest = Math.max(tallest, h / spec.height);
        closest = Math.min(closest, m.d);
        // O molde como o render o desenha: escala (r, h, r), giro `ry` em volta do eixo vertical (x' = x cos + z sin,
        // z' = -x sin + z cos, a rotação do three.js) e o centro do maciço.
        const cos = Math.cos(m.site.ry), sin = Math.sin(m.site.ry);
        const { up, foot } = MOULDS.get(m.site.form)![m.site.kind];
        // Só as casas a que o maciço poderia chegar (pé de até 1,25 raio; cume visto a 32° até h / tan): as outras passam com folga.
        const near = cells.filter((c) => Math.hypot(c.x - m.site.x, c.z - m.site.z) < r * 1.25 + h / SIGHT + 1.01);
        // Lei do pé: nenhum ponto do maciço à flor do chão ou acima dele entra numa casa, ocupada ou vazia (a casa cabe no círculo de raio 1).
        for (let k = 0; k < foot.length; k += 2) {
          const x = m.site.x + (foot[k] * cos + foot[k + 1] * sin) * r, z = m.site.z + (-foot[k] * sin + foot[k + 1] * cos) * r;
          for (const c of near) {
            const gap = Math.hypot(c.x - x, c.z - z) - 1;
            if (gap < tightFoot) tightFoot = gap;
            check(gap >= 0, `${name}: pé dentro de uma casa (${gap.toFixed(3)})`);
          }
        }
        // Lei da vista: de cada canto e do centro de cada casa, todo vértice do maciço fica abaixo do raio que sai dali na
        // inclinação mais baixa do jogo. Vale para o cume e para os ombros, que ficam acima da reta do cume ao pé.
        for (let k = 0; k < up.length; k += 3) {
          const x = m.site.x + (up[k] * cos + up[k + 2] * sin) * r, z = m.site.z + (-up[k] * sin + up[k + 2] * cos) * r;
          const y = up[k + 1] * h;
          for (const c of near) {
            for (const p of CELL) {
              const dx = c.x + p.x - x, dz = c.z + p.z - z;
              const tan2 = (y * y) / (dx * dx + dz * dz);
              if (tan2 > steepest) {
                steepest = tan2;
                steepestOf = name;
              }
            }
          }
        }
      }
      // A serra só recua: uma peça a mais nunca faz um maciço crescer.
      const before = new Map(list.map((m) => [m.site.i + ',' + m.site.j, m.scale]));
      const next = grow(seed ^ (n * 7919), n + 1, spread);
      for (const m of rangeSites(seed, next, spec)) {
        const was = before.get(m.site.i + ',' + m.site.j);
        if (was !== undefined) check(m.scale <= was + 1e-12, `maciço ${m.site.i},${m.site.j}: cresceu de ${was} para ${m.scale} com uma peça a mais`);
      }
    }
  }
}
// A semente muda a serra, e o tabuleiro de uma peça já nasce cercado de gigantes (a montanha é o cenário desde a primeira jogada).
check(sig(rangeSites(1, [{ q: 0, r: 0 }], SPECS[0])) !== sig(rangeSites(2, [{ q: 0, r: 0 }], SPECS[0])), 'sementes diferentes deram a mesma serra');
check(tallest > 0.95, `nenhum maciço chega perto da altura cheia (maior: ${tallest.toFixed(2)})`);
check(closest < 5, `nenhum maciço perto do tabuleiro (o mais próximo a ${closest.toFixed(2)})`);
check(rangeSites(7, [], SPECS[0]).length === 0, 'tabuleiro vazio com serra');
for (const f of MASSIF_FORMS) check((formsSeen.get(f) ?? 0) > 50, `a forma ${f} quase não apareceu (${formsSeen.get(f) ?? 0})`);

// Um teste só para a vista (o laço acima guarda o pior caso): a tangente do ponto de maciço mais alto visto de uma casa.
check(Math.sqrt(steepest) <= SIGHT, `${steepestOf}: um ponto do maciço sobe a ${Math.sqrt(steepest).toFixed(3)} visto de uma casa (o jogo olha a ${SIGHT.toFixed(3)})`);

console.log(`serras: ${boards} tabuleiros, ${massifs} maciços (${[...formsSeen].map(([f, n]) => `${f} ${n}`).join(', ')}), folga mínima do pé ${tightFoot.toFixed(3)}, ponto mais alto visto de uma casa a ${Math.sqrt(steepest).toFixed(3)} (limite ${SIGHT.toFixed(3)}), o mais próximo a ${closest.toFixed(2)}`);
if (failed) {
  console.error(`${failed} falha(s)`);
  process.exit(1);
}
