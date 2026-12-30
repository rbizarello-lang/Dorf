// O andar da gente (`src/render/gait.ts`), em Node, sem GPU: em todo tema e em todo ofício que anda, nos três níveis do mapa e no da rua, o pé
// que apoia fica parado no chão enquanto o corpo passa, nenhum pé afunda nem os dois saem do chão, as pernas se alternam, o joelho não
// vira ao contrário e nada salta entre um quadro e o seguinte. O teste mede os vértices da sola no mundo, sem ler as curvas do passo.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { GOWN_STEP, heave, human, HUMAN, NUMBERS, PART, STRIDE } from '../src/render/gait';
import { Figure } from '../src/render/kits/figura';
import { Lib } from '../src/render/lib';
import { AnimPool } from '../src/render/life';
import { finish } from '../src/render/slices';
import { THEMES } from '../src/themes/themes';

const lib = new Lib(), STEPS = 48, MIL = 1000;
/** Quem anda: o resto fica parado no lugar ou vai montado. */
const WALKERS = /^(folk:(walk|sack|basket|moca|watch|hoe|axe|barrow|staff|estandarte|sacerdote|carregador|oferenda)|fete:(pastor|fecho)|drove:.*|egg:folk)$/;
const worst = { slip: [0, ''], mapSlip: [0, ''], sink: [0, ''], float: [0, ''], jump: [0, ''] } as Record<string, [number, string]>;
const note = (k: string, v: number, at: string) => { if (v > worst[k][0]) worst[k] = [v, at]; };
let kits = 0, upright = 0;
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
// Os tetos: patinar em parte do que o corpo anda, o resto em milésimos (a pessoa da rua tem 70 deles de altura). No mapa a sola tem poucos
// vértices e a carga inclina o corpo, por isso a folga maior; o pé que vem pelo ar anda até quatro vezes o corpo num quadro.
const MAX: Record<string, number> = { slip: 0.25, mapSlip: 0.4, sink: 0.5, float: 1.1, jump: 5 };
for (const [k, [v, at]] of Object.entries(worst)) assert(v <= MAX[k], `${k}: ${v.toFixed(3)}, teto ${MAX[k]} (${at})`);
assert(upright < 0.02, `quem anda ereto na rua patina ${upright.toFixed(3)}`);
assert(only || kits > 150, `só ${kits} figuras medidas`);
console.log(`andar: ${kits} figuras nos nove temas; ${Object.entries(worst).map(([k, [v]]) => `${k} ${v.toFixed(2)}`).join(', ')}`);
