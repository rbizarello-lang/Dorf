// Relevo suave (D59, `softHill` em src/core/hills.ts), em partidas inteiras de todos os temas, no Clássico (com os platôs da semente
// de cada tema virando colina), no Relevo e na Terra. Confere, por um oráculo escrito aqui:
//   1. EMENDA: em toda divisa entre duas peças (de qualquer terreno), a cota no mundo dos DOIS lados no mesmo ponto é a mesma,
//      inclusive nos nós da malha (`HillSurface`); a exceção de propósito é rio ou trilho entre platôs de nível diferente (o degrau
//      da cachoeira);
//   2. CANTOS: o canto do mundo onde 2 ou 3 peças se tocam tem a mesma altura em todas elas, igual à média das alturas de borda
//      (recalculadas aqui) das peças que se tocam ali; o meio de cada borda é a média dos dois lados (rio e trilho: 0);
//   3. PLANÍCIE: uma peça só de prado e cultivo, cercada de prado e cultivo no mesmo nível, é plana;
//   4. o protocolo do mundo (refazer só a peça nova e as 6 vizinhas a cada jogada) chega ao estado final em várias ordens.
import { DEFAULT_RULES, type Board, type Placed, type Rules } from '../src/core/board';
import { Game } from '../src/core/game';
import { corner, DIRS, edgeMid, hexToWorld, opposite } from '../src/core/hex';
import { hillHeight, hillSignature, softHill, SOFT_LEVEL, SOFT_LOGIC, SOFT_MASS, type HillProfile } from '../src/core/hills';
import { modeById, modeRules, type ModeId } from '../src/core/modes';
import { levelAt, swellAt } from '../src/core/relief';
import { mulberry32 } from '../src/core/rng';
import { isStrict, T } from '../src/core/tiles';
import { HillSurface } from '../src/render/hillSurface';
import { THEMES } from '../src/themes/themes';

const N = Number(process.argv[2] ?? 10);
let failed = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok && failed++ < 30) console.error('FALHOU (relevo suave):', msg);
};
let swollen = 0;
let games = 0, seamPts = 0, cornerPts = 0, mids = 0, plains = 0, orders = 0, nodes = 0, maxH = 0;

/** Ponto local (orientação de origem) de uma peça a partir de um ponto do mundo. */
function toLocal(p: Placed, x: number, z: number): [number, number] {
  const c = hexToWorld(p.q, p.r), a = (-p.rot * Math.PI) / 3, dx = x - c.x, dz = z - c.z;
  return [dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)];
}
function toWorld(p: Placed, x: number, z: number): [number, number] {
  const c = hexToWorld(p.q, p.r), a = (p.rot * Math.PI) / 3;
  return [x * Math.cos(a) - z * Math.sin(a) + c.x, x * Math.sin(a) + z * Math.cos(a) + c.z];
}

for (let seed = 1; seed <= N && failed < 30; seed++) {
  for (const mode of ['classico', 'relevo', 'terra'] as ModeId[]) {
    const theme = THEMES[seed % THEMES.length];
    const rules: Rules = { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById(mode), seed) };
    const g = new Game(seed, rules, []);
    const rnd = mulberry32(seed * 11 + 3);
    for (let i = 0; i < 70 && g.current; i++) {
      const m = g.bestMove(rnd);
      if (!m) break;
      g.rot = m.rot;
      if (!g.place(m.q, m.r)) break;
    }
    const b = g.board;
    games++;
    // Os platôs da semente só valem fora do Relevo e da Terra (lá a altura é da peça).
    const maxLevel = rules.relief ? 0 : theme.relief?.levels ?? 0;
    const levelOf = maxLevel ? (q: number, r: number) => levelAt(seed * 977, q, r, maxLevel) : undefined;
    // Ondulado (D60): nos temas sem platô, colinas largas da semente; o rio e a via da peça o abaixam (metade por borda de 6).
    const swellAmp = theme.relief?.swell ?? (theme.relief?.levels ? 0 : 0.45);
    const swellOf = swellAmp ? (q: number, r: number) => swellAmp * swellAt(seed * 977, q, r) : undefined;
    const swellH = (p: Placed) => (swellOf ? swellOf(p.q, p.r) * (1 - (0.5 * p.edges.filter(isStrict).length) / 6) : 0);
    const prof = (bd: Board, p: Placed) => softHill(bd, p.def, p, levelOf, SOFT_LEVEL, swellOf);
    const profiles = new Map<number, HillProfile>();
    for (const p of b.list) profiles.set(p.key, prof(b, p));
    for (const p of b.list) if (swellH(p) > 0.05) swollen++;
    // Cota no MUNDO: a local mais o levantamento do platô da própria peça (a peça continua levantada; o perfil sai em cota local).
    const lift = (p: Placed) => (levelOf ? SOFT_LEVEL * levelOf(p.q, p.r) : 0);
    const H = (p: Placed, x: number, z: number) => hillHeight(profiles.get(p.key)!, ...toLocal(p, x, z)) + lift(p);
    // Oráculo da altura de uma borda de mundo `w` da peça (refeito aqui): nível da casa, média da peça, terreno da borda, nível lógico.
    const edgeH = (p: Placed, w: number) => {
      const mean = p.edges.reduce((s, t) => s + SOFT_MASS[t], 0) / 6;
      return SOFT_LEVEL * (levelOf ? levelOf(p.q, p.r) : 0) + swellH(p) + mean / 2 + SOFT_MASS[p.edges[w]] / 2 + (rules.relief ? SOFT_LOGIC * (p.heights?.[w] ?? 0) : 0);
    };
    for (const p of b.list) {
      for (let w = 0; w < 6; w++) {
        const k = (w - p.rot + 6) % 6;
        const [ax, az] = corner(k), [bx, bz] = corner((k + 1) % 6);
        const nb = b.get(p.q + DIRS[w][0], p.r + DIRS[w][1]);
        // Rio e trilho ficam presos ao platô: entre níveis diferentes a borda deles é o degrau (a cachoeira), de propósito.
        const step = !!nb && isStrict(p.edges[w]) && lift(p) !== lift(nb);
        // 1. emenda, ao longo da borda inteira
        if (nb && !step) {
          for (let s = 0; s <= 16; s++) {
            const f = s / 16;
            const [wx, wz] = toWorld(p, ax + (bx - ax) * f, az + (bz - az) * f);
            const mine = H(p, wx, wz), theirs = H(nb, wx, wz);
            check(Math.abs(mine - theirs) < 1e-9, `emenda seed ${seed} ${mode} ${p.q},${p.r} lado ${w} f=${f}: ${mine} x ${theirs}`);
            maxH = Math.max(maxH, mine);
            seamPts++;
          }
        }
        // 2a. meio da borda
        const [mx, mz] = toWorld(p, ...edgeMid(k));
        const wantMid = isStrict(p.edges[w]) ? lift(p) : nb ? (edgeH(p, w) + edgeH(nb, opposite(w))) / 2 : edgeH(p, w);
        check(Math.abs(H(p, mx, mz) - wantMid) < 1e-9, `meio seed ${seed} ${mode} ${p.q},${p.r} lado ${w}: ${H(p, mx, mz)} x ${wantMid}`);
        mids++;
        // 2b. canto de mundo `k` (entre as bordas de mundo w - 1 e w): as peças que se tocam ali, e as duas bordas de cada uma que chegam nele
        const wa = (w + 5) % 6;
        const A = b.get(p.q + DIRS[wa][0], p.r + DIRS[wa][1]);
        const touching: [Placed, number, number][] = [[p, wa, w]];
        if (A) touching.push([A, opposite(wa), (wa + 2) % 6]);
        if (nb) touching.push([nb, opposite(w), (wa + 5) % 6]);
        const want = touching.reduce((s, [t, e1, e2]) => s + (edgeH(t, e1) + edgeH(t, e2)) / 2, 0) / touching.length;
        const [cx, cz] = toWorld(p, ax, az);
        for (const [t] of touching) {
          const got = H(t, cx, cz);
          check(Math.abs(got - want) < 1e-9, `canto seed ${seed} ${mode} ${p.q},${p.r} canto ${w} na peça ${t.q},${t.r}: ${got} x ${want}`);
          cornerPts++;
        }
        // nós da malha na divisa (6 divisões)
        if (nb && !step) {
          const sa = new HillSurface(profiles.get(p.key)!, 6, (x, z) => hillHeight(profiles.get(p.key)!, x, z));
          const sb = new HillSurface(profiles.get(nb.key)!, 6, (x, z) => hillHeight(profiles.get(nb.key)!, x, z));
          for (let n = 0; n <= 6; n++) {
            const [wx, wz] = toWorld(p, ax + ((bx - ax) * n) / 6, az + ((bz - az) * n) / 6);
            check(Math.abs(sa.at(...toLocal(p, wx, wz)) + lift(p) - sb.at(...toLocal(nb, wx, wz)) - lift(nb)) < 1e-6, `malha seed ${seed} ${mode} ${p.q},${p.r}|${nb.q},${nb.r} nó ${n}`);
            nodes++;
          }
        }
      }
      // 3. planície: só prado e cultivo, as 6 vizinhas postas e também só prado e cultivo, e todas no mesmo nível
      const plain = (t: Placed | undefined) => !!t && t.edges.every((e) => e === T.Grass || e === T.Field) && (!levelOf || levelOf(t.q, t.r) === levelOf(p.q, p.r)) && swellH(t) === swellH(p) && (!rules.relief || t.heights!.every((v) => v === 0));
      if (plain(p) && DIRS.every(([dq, dr]) => plain(b.get(p.q + dq, p.r + dr)))) {
        const h0 = H(p, ...toWorld(p, 0, 0));
        let flat = true;
        for (let i = 0; i < 40; i++) {
          const a = i * 2.4, rr = 0.95 * Math.sqrt(i / 40);
          if (Math.abs(H(p, ...toWorld(p, rr * Math.cos(a), rr * Math.sin(a))) - h0) > 1e-9) flat = false;
        }
        check(flat, `planície seed ${seed} ${mode} ${p.q},${p.r} não é plana`);
        plains++;
      }
    }
    // 4. protocolo de vizinhas em várias ordens
    const finalSig = b.list.map((p) => `${p.key}:${hillSignature(profiles.get(p.key))}`).sort().join('|');
    for (let o = 0; o < 3; o++) {
      const rng = mulberry32(seed * 313 + o);
      const pending = [...b.list];
      const have = new Map<number, Placed>();
      const fake = { rules: b.rules, get: (q: number, r: number) => have.get(q * 100003 + r), heightsOf: b.heightsOf.bind(b) } as unknown as Board;
      const sigs = new Map<number, string>();
      const first = pending.shift()!;
      have.set(first.q * 100003 + first.r, first);
      sigs.set(first.key, hillSignature(prof(fake, first)));
      while (pending.length) {
        const cand = pending.filter((p) => DIRS.some(([dq, dr]) => have.has((p.q + dq) * 100003 + p.r + dr)));
        if (!cand.length) break;
        const pick = cand[Math.floor(rng() * cand.length)];
        pending.splice(pending.indexOf(pick), 1);
        have.set(pick.q * 100003 + pick.r, pick);
        for (const t of [pick, ...DIRS.map(([dq, dr]) => have.get((pick.q + dq) * 100003 + pick.r + dr)).filter((x): x is Placed => !!x)]) sigs.set(t.key, hillSignature(prof(fake, t)));
      }
      if (have.size < b.list.length) continue;
      const got = [...have.values()].map((p) => `${p.key}:${sigs.get(p.key)}`).sort().join('|');
      check(got === finalSig, `ordem ${o} seed ${seed} ${mode}: o protocolo de vizinhas não chegou ao estado final`);
      orders++;
    }
  }
}
// 3b. planície montada à mão: uma peça de prado e cultivo cercada de prado e cultivo (o caso raro numa partida da IA gulosa).
{
  const mk = (q: number, r: number, edges: T[]) => ({ q, r, rot: 0, edges, def: { edges, seed: q * 31 + r } }) as unknown as Placed;
  const tiles = new Map<number, Placed>();
  const put = (t: Placed) => tiles.set(t.q * 1000 + t.r, t);
  put(mk(0, 0, [T.Grass, T.Field, T.Grass, T.Grass, T.Field, T.Field]));
  DIRS.forEach(([dq, dr], i) => put(mk(dq, dr, [T.Grass, T.Grass, i % 2 ? T.Field : T.Grass, T.Grass, T.Field, T.Grass])));
  const fake = { rules: DEFAULT_RULES, get: (q: number, r: number) => tiles.get(q * 1000 + r) } as unknown as Board;
  const c = tiles.get(0)!, hp = softHill(fake, c.def, c);
  let flat = true;
  for (let i = 0; i < 60; i++) {
    const a = i * 2.4, rr = 0.99 * Math.sqrt(i / 60);
    if (Math.abs(hillHeight(hp, rr * Math.cos(a), rr * Math.sin(a)) - SOFT_MASS[T.Grass]) > 1e-9) flat = false;
  }
  check(flat, 'a planície montada à mão não é plana');
  plains++;
}
check(maxH < 1.2, `relevo alto demais (${maxH})`);
// Só os temas sem platô têm ondulado (a Holanda, a Nova Inglaterra e a Capadócia): com menos de 9 sementes algum deles fica de fora.
check(swollen > 100, `ondulado quase sem peças (${swollen})`);
if (failed) {
  console.error(`relevo suave: ${failed} falhas`);
  process.exit(1);
}
console.log(`relevo suave ok: ${games} partidas, ${seamPts} amostras de emenda, ${cornerPts} cantos, ${mids} meios de borda, ${nodes} nós da malha, ${plains} planícies, ${swollen} peças no ondulado, ${orders} ordens; altura máx ${maxH.toFixed(3)}`);
