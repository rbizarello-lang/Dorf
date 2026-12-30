// O andar da gente (`src/render/gait.ts`), em Node, sem GPU: em todo tema e em todo ofício que anda, nos dois níveis do mapa que têm pés (o de longe não tem) e no da rua, o pé
// que apoia fica parado no chão enquanto o corpo passa, nenhum pé afunda nem os dois saem do chão, as pernas se alternam, o joelho não
// vira ao contrário e nada salta entre um quadro e o seguinte. O teste mede os vértices da sola no mundo, sem ler as curvas do passo.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { GOWN_STEP, heave, human, HUMAN, NUMBERS, PART, STRIDE } from '../src/render/gait';
import { Figure } from '../src/render/kits/figura';
import { Lib } from '../src/render/lib';
import { AnimPool, Life } from '../src/render/life';
import { strideOf } from '../src/render/materials';
import { finish } from '../src/render/slices';
import { THEMES } from '../src/themes/themes';

const lib = new Lib(), STEPS = 48, MIL = 1000;
/** Quem anda: o resto fica parado no lugar ou vai montado. */
const WALKERS = /^(folk:(walk|sack|basket|moca|watch|hoe|axe|barrow|staff|estandarte|sacerdote|carregador|oferenda)|fete:(pastor|fecho)|drove:.*|egg:folk)$/;
const worst = { slip: [0, ''], mapSlip: [0, ''], sink: [0, ''], float: [0, ''], knee: [-9, ''], jump: [0, ''] } as Record<string, [number, string]>;
const note = (k: string, v: number, at: string) => { if (v > worst[k][0]) worst[k] = [v, at]; };
let kits = 0, upright = 0, knees = 0;
const only = process.env.ANDAR_TEMA;

function walk(at: string, g: THREE.BufferGeometry, from: number, count: number, street: boolean) {
  const p = g.attributes.position, j = g.attributes.joint, cycle = STRIDE * (g.userData.gown ? GOWN_STEP : 1);
  const all: number[] = [];
  for (let i = from; i < from + count; i++) if (Math.abs(j.getW(i)) >= HUMAN) all.push(i);
  const leg = (i: number) => Math.abs(j.getW(i)) >= PART.leg && Math.abs(j.getW(i)) < PART.arm;
  // Uma pessoa por pivô (o palanquim tem quatro): cada uma com os dois pés.
  const people = new Map<string, number[][]>();
  for (const i of all) if (leg(i)) {
    const id = j.getX(i).toFixed(5), two = people.get(id) ?? people.set(id, [[], []]).get(id)!;
    two[j.getW(i) > 0 ? 0 : 1].push(i);
  }
  assert(people.size, `${at}: ninguém anda`);
  const where = (i: number, f: number) => {
    const d = human(NUMBERS, { x: p.getX(i), y: p.getY(i), z: p.getZ(i) }, { x: j.getX(i), y: j.getY(i), z: j.getZ(i), w: j.getW(i) }, { phase: f, go: 1, low: heave(NUMBERS, f, 1), who: 3, time: 2 });
    assert(Number.isFinite(d.x + d.y + d.z), `${at}: conta inválida`);
    return [p.getX(i) + d.x + f * cycle, p.getY(i) + d.y - heave(NUMBERS, f, 1), p.getZ(i) + d.z] as const;
  };
  // Nada salta: nem de um quadro ao outro, nem na emenda do ciclo.
  for (const i of all.filter((_, k) => k % Math.ceil(all.length / 300) === 0)) for (let n = 0; n <= STEPS; n++) {
    const a = where(i, n / STEPS), b = where(i, (n + 1) / STEPS);
    note('jump', Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * MIL, at);
  }
  for (const two of people.values()) {
    assert(two[0].length && two[1].length, `${at}: falta uma perna`);
    // As pernas se alternam, e o joelho fica à frente da linha do quadril ao tornozelo (parado, quase nela).
    const mean = (v: number[], f: number) => { const q = v.filter((_, k) => k % Math.ceil(v.length / 40) === 0).map((i) => where(i, f)); return [0, 1].map((c) => q.reduce((s, r) => s + r[c], 0) / q.length); };
    const cross: number[] = [], sorted = two.map((v) => ({ v, foot: v.filter((i) => j.getZ(i) > 1.9), knee: v.filter((i) => j.getZ(i) > 0.3 && j.getZ(i) < 0.7), shin: v.filter((i) => j.getZ(i) >= 1 && j.getZ(i) < 1.6) }));
    for (let n = 0; n < STEPS; n += 2) {
      const f = n / STEPS, feet = sorted.map(({ foot }) => mean(foot, f)[0] - f * cycle - j.getX(two[0][0]));
      cross.push(feet[0] - feet[1]);
      for (const { v, knee, shin } of sorted) {
        const hip = [j.getX(v[0]) + f * cycle, j.getY(v[0]) - heave(NUMBERS, f, 1)];
        if (!knee.length || !shin.length) continue;
        const low = Math.min(...shin.map((i) => p.getY(i))), a = mean(shin.filter((i) => p.getY(i) < low + 0.002), f), b = mean(knee, f), t = (b[1] - hip[1]) / (a[1] - hip[1]);
        note('knee', (hip[0] + (a[0] - hip[0]) * t - b[0]) * MIL, at), knees++;
      }
    }
    assert(Math.max(...cross) > cycle * 0.25 && Math.min(...cross) < -cycle * 0.25, `${at}: as pernas não se alternam (${cross.map((c) => (c * MIL).toFixed(0)).join(' ')})`);
    // A sola: o que encosta no chão com a figura parada.
    const soles = two.map((v) => { const low = Math.min(...v.map((i) => p.getY(i))); const sole = v.filter((i) => p.getY(i) < low + 0.0012); return sole.filter((_, k) => k % Math.ceil(sole.length / 80) === 0); });
    const rest = soles.map((v) => Math.min(...v.map((i) => p.getY(i))));
    for (let n = 0; n < STEPS; n++) {
      let slip = Infinity;
      const lows = soles.map((sole, side) => {
        const now = sole.map((i) => where(i, n / STEPS)), then = sole.map((i) => where(i, (n + 1) / STEPS)), low = Math.min(...now.map((q) => q[1]));
        note('sink', -low * MIL, at);
        // Algum ponto da sola, de um pé ou do outro, está no chão nos dois quadros e não sai do lugar: é nele que o corpo se apoia.
        now.forEach((q, k) => { if (Math.max(q[1], then[k][1]) < rest[side] + 0.0007) slip = Math.min(slip, Math.abs(then[k][0] - q[0])); });
        return low;
      });
      if (street && /folk:(walk|moca)/.test(at)) upright = Math.max(upright, slip < Infinity ? (slip * STEPS) / cycle : 9);
      note(street ? 'slip' : 'mapSlip', slip < Infinity ? (slip * STEPS) / cycle : 9, at);
      note('float', Math.min(...lows) * MIL, at);
    }
  }
  kits++;
}

for (const theme of THEMES) {
  lib.applyTheme(theme);
  for (const [key, g] of lib.geos) {
    if (!WALKERS.test(key) || (only && theme.id !== only)) continue;
    if (!g.userData.afoot) { assert(!key.startsWith('folk:'), `${theme.id}, ${key}: anda sem pernas`); continue; }
    (g.userData.lods as { start: number; count: number }[]).forEach((l, d) => d && walk(`${theme.id}, ${key}, nível ${d}`, g, l.start, l.count, false));
    if (/^folk:(walk|moca|barrow)$/.test(key)) { const near = finish(g.userData.street(1)) as THREE.BufferGeometry; walk(`${theme.id}, ${key}, na rua`, near, 0, near.attributes.position.count, true); }
  }
}
Figure.variant = 0;

// Na ladeira a matriz inclina com o chão (`Life.seat`) e o passo é o mesmo do plano; quem trabalha curvado é que dá passos curtos.
{
  const theme = THEMES.find((t) => t.id === (only ?? 'provenca'))!;
  lib.applyTheme(theme);
  const life = new Life(lib, new THREE.Group());
  life.reset(theme);
  const force = (key: string, slope: number) => {
    const pool = (life as unknown as { pool(k: string): AnimPool | undefined }).pool(key);
    if (!pool) return null;
    const m = new THREE.Matrix4(), DT = 1 / 60;
    for (let n = 0; n < 240; n++) {
      life.update(DT, 6);
      m.makeTranslation(n * DT * 0.05, 0, 0);
      m.elements[1] = slope;
      pool.count = Math.max(pool.count, 1);
      pool.set(0, m);
    }
    return strideOf(pool.mesh.geometry.getAttribute('iPose').array[2]);
  };
  for (const key of ['folk:walk', 'fete:pastor', 'fete:fecho', 'drove:lead']) {
    const flat = force(key, 0), hill = force(key, 0.2);
    if (flat !== null) assert(flat > 0.9 && hill === flat, `${key}: na ladeira a força do passo vai de ${flat} para ${hill}`);
  }
  assert(force('folk:hoe', 0.2)! < 0.5 && force('folk:hoe', 0)! > 0.9, 'quem capina curvado dá passo inteiro');
}
// Os tetos: patinar em parte do que o corpo anda, o resto em milésimos (a pessoa da rua tem 70 deles de altura). No mapa a sola tem poucos
// vértices e a carga inclina o corpo, por isso a folga maior; o pé que vem pelo ar anda até quatro vezes o corpo num quadro.
const MAX: Record<string, number> = { slip: 0.25, mapSlip: 0.4, sink: 0.5, float: 1.1, knee: 1.5, jump: 5 };
for (const [k, [v, at]] of Object.entries(worst)) assert(v <= MAX[k], `${k}: ${v.toFixed(3)}, teto ${MAX[k]} (${at})`);
assert(upright < 0.02, `quem anda ereto na rua patina ${upright.toFixed(3)}`);
assert(knees > 100, 'nenhum joelho medido');
assert(only || kits > 150, `só ${kits} figuras medidas`);
console.log(`andar: ${kits} figuras nos nove temas; ${Object.entries(worst).map(([k, [v]]) => `${k} ${v.toFixed(2)}`).join(', ')}`);
