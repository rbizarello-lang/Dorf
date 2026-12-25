// Cordada de Chamonix (`Theme.ascent`): a peça com serra ganha o marco de pedras no ombro virado para a vila e a trilha da subida;
// o resto da peça sai igual, a peça sem serra não muda, e a trilha pisa no chão ou na face da serra (nunca abaixo, nunca solta).
import { edgeMid } from '../src/core/hex';
import { T } from '../src/core/tiles';
import { villageBy } from '../src/render/ascentLayer';
import { peakTop } from '../src/render/relief';
import { BODY } from '../src/render/lib';
import { buildTile, FOOT_HALF, type TileBuild } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};
const same = (a: ArrayLike<number>, b: ArrayLike<number>) => a.length === b.length && Array.prototype.every.call(a, (v: number, i: number) => v === b[i]);
const decoSig = (b: TileBuild, skip = '') => b.decos.filter((d) => d.key !== skip).map((d) => `${d.key}:${d.x.toFixed(6)},${d.y.toFixed(6)},${d.z.toFixed(6)},${d.ry.toFixed(5)},${d.sx.toFixed(5)}`).join('|');

const theme = THEMES.find((t) => t.id === 'chamonix')!;
ok(!!theme.ascent && theme.relief?.style === 'serra', 'Chamonix tem a cordada e serras');
const shape = { snow: !!theme.relief?.snow, crown: theme.relief?.crown, form: theme.relief?.form };
const base = { detail: 0.4, houses: [] };
const edges6 = (v: number) => [0, 1, 2, 3, 4, 5].map((i) => (i === v ? T.Village : T.Grass));
const G = T.Grass, F = T.Forest, V = T.Village;
const layouts: T[][] = [[G, G, G, F, F, G], [F, F, G, G, G, G], [G, G, G, G, G, G], [F, F, F, F, G, G], [G, V, G, G, F, G], [V, V, G, G, F, G]];

let peaks = 0, routes = 0, flatTiles = 0, full = 0;
for (const edges of layouts) {
  for (let seed = 1; seed < 400; seed++) {
    const plain = buildTile(edges, seed, theme, base);
    const asc = edges.map((e) => e === G || e === F || e === V);
    const withA = buildTile(edges, seed, theme, { ...base, ascent: asc });
    const peak = plain.decos.find((d) => d.key === 'peak');
    if (!peak) {
      flatTiles++;
      // Sem serra, a vila ao lado não muda nada.
      if (flatTiles < 60) ok(same(plain.pos, withA.pos) && decoSig(plain) === decoSig(withA) && !withA.ascents, `sem serra, nada muda (${seed})`);
      continue;
    }
    peaks++;
    // O resto da peça sai igual: o chão e toda a decoração, menos o marco.
    ok(same(plain.pos, withA.pos), `o chão não muda com a cordada (${seed})`);
    ok(decoSig(plain) === decoSig(withA, 'cairn'), `a decoração não muda além do marco (${seed})`);
    const cairns = withA.decos.filter((d) => d.key === 'cairn');
    const nAsc = withA.ascents?.length ?? 0;
    ok(nAsc <= asc.filter(Boolean).length, `no máximo uma trilha por borda de vila (${seed})`);
    ok(nAsc ? cairns.length >= 1 && cairns.length <= 2 : cairns.length === 0, `um marco por ombro com trilha (${seed}: ${cairns.length})`);
    full += nAsc === asc.filter(Boolean).length ? 1 : 0;
    // Paredes das casas da peça, como o tileBuilder as mede (planta com a folga da Paisagem viva), sem folga extra.
    const walls = withA.decos.filter((d) => d.key.startsWith('wall:')).map((o) => {
      const body = BODY[theme.houses[Number(o.key.slice(5))].body];
      return { x: o.x, z: o.z, cs: Math.cos(o.ry), sn: Math.sin(o.ry), hw: body.w * o.sx * FOOT_HALF, hd: body.d * o.sz * FOOT_HALF };
    });
    // O marco está em cima da face da serra (no ombro, bem acima do pé).
    const cr = Math.cos(peak.ry), sr = Math.sin(peak.ry);
    const rockAt = (x: number, z: number) => {
      const dx = x - peak.x, dz = z - peak.z;
      return peak.y + peakTop(shape, (dx * cr - dz * sr) / peak.sx, (dx * sr + dz * cr) / peak.sz) * peak.sy;
    };
    for (const c of cairns) {
      ok(Math.abs(c.y + 0.006 - rockAt(c.x, c.z)) < 1e-6, `o marco assenta na face da serra (${seed})`);
      ok(c.y - peak.y > 0.12, `o marco fica no alto do ombro (${seed}: ${(c.y - peak.y).toFixed(3)})`);
    }
    for (const a of withA.ascents ?? []) {
      routes++;
      const p = a.path, n = p.length / 4;
      const [mx, mz] = edgeMid(a.edge);
      const ml = Math.hypot(mx, mz), along = (p[0] * -mz + p[2] * mx) / ml, across = (p[0] * mx + p[2] * mz) / ml;
      ok(Math.abs(across - ml * 0.97) < 1e-6 && Math.abs(along) <= 0.25, `a trilha começa na borda da vila (${seed}: ${along.toFixed(2)})`);
      let hit = 0;
      for (let k = 0; k < n; k++) if (walls.some((h) => Math.abs((p[k * 4] - h.x) * h.cs - (p[k * 4 + 2] - h.z) * h.sn) <= h.hw && Math.abs((p[k * 4] - h.x) * h.sn + (p[k * 4 + 2] - h.z) * h.cs) <= h.hd)) hit++;
      ok(hit === 0, `a trilha não atravessa casa (${seed}: ${hit} pontos)`);
      // Termina ao lado de um marco, não em cima dele.
      const ex = p[(n - 1) * 4], ez = p[(n - 1) * 4 + 2];
      const dc = Math.min(...cairns.map((c) => Math.hypot(c.x - ex, c.z - ez)));
      ok(dc > 0.05 && dc < 0.075, `a trilha para ao lado do marco (${seed}: ${dc.toFixed(3)})`);
      let worst = 0, step = 0;
      for (let k = 0; k < n; k++) {
        const x = p[k * 4], y = p[k * 4 + 1], z = p[k * 4 + 2];
        // Sobre a rocha, o pé fica exatamente na face mais alta.
        if (p[k * 4 + 3]) worst = Math.max(worst, Math.abs(y - rockAt(x, z)));
        if (k) step = Math.max(step, Math.hypot(x - p[k * 4 - 4], z - p[k * 4 - 2]));
      }
      ok(worst < 1e-6, `os pés pisam na face da serra (${seed}: ${worst})`);
      ok(step < 0.02, `a trilha é fina o bastante para seguir as facetas (${seed}: ${step.toFixed(3)})`);
      ok(p[(n - 1) * 4 + 1] - p[1] > 0.1, `a trilha sobe (${seed})`);
    }
    // Determinismo.
    const again = buildTile(edges, seed, theme, { ...base, ascent: asc });
    ok(decoSig(again) === decoSig(withA) && JSON.stringify(again.ascents) === JSON.stringify(withA.ascents), `determinística (${seed})`);
  }
}
ok(peaks > 50 && routes > 100, `amostra com serras (${peaks} serras, ${routes} trilhas)`);
// As casas da própria peça raramente fecham todas as saídas (85% das serras da amostra ficam com todas): a cordada continua frequente.
ok(full > peaks * 0.8, `quase toda serra tem todas as trilhas (${full} de ${peaks})`);

// A vila ao pé da borda: na encostada e nas duas ao lado dela, nunca nas de trás (só a encostada deixava o segredo em 12 de 60 partidas).
for (let e = 0; e < 6; e++) for (let v = 0; v < 6; v++) {
  const far = Math.min((v - e + 6) % 6, (e - v + 6) % 6);
  ok(villageBy({ edges: edges6(v) }, e) === far <= 1, `vila na borda ${v} vista da borda ${e}`);
}
ok(!villageBy(undefined, 0), 'casa vazia não tem vila');

// Outros temas: a mesma opção não faz nada (o mecanismo é dado do tema).
for (const th of THEMES) {
  if (th.ascent) continue;
  const edges = layouts[0];
  for (const seed of [3, 17, 91]) {
    const a = buildTile(edges, seed, th, base), b = buildTile(edges, seed, th, { ...base, ascent: edges.map(() => true) });
    ok(same(a.pos, b.pos) && decoSig(a) === decoSig(b) && !b.ascents, `${th.id}: sem cordada (${seed})`);
  }
}

if (fails) {
  console.error(`${fails} falha(s) na cordada.`);
  process.exit(1);
}
console.log(`Cordada OK (${peaks} serras, ${routes} trilhas, ${full} serras com todas as saídas livres).`);
