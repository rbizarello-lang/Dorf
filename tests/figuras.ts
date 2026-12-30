// Figuras esculpidas (`kits/figura.ts`, gente, bichos, veículos e barcos): cada uma existe nos três níveis, é a mesma figura nos três
// (altura, comprimento e pé), pesa menos de longe e cabe no teto; o focinho do bicho que pasta chega ao chão sem afundar; as juntas ficam dentro do corpo e quem tem perna anda; o vagão não
// encosta em quem o puxa; a bitola do trilho é a da roda; e a pose cabe num número só sem perder o ângulo.
import * as THREE from 'three/webgpu';
import { BOAT_KINDS, boatFigure } from '../src/render/kits/barcos';
import { BEASTS, beastFigure, hasFigure } from '../src/render/kits/bichos';
import { selectDetail, still, withLods, type Detail, type Figure } from '../src/render/kits/figura';
import { folkFigure, type Folk, type Tool } from '../src/render/kits/gente';
import { TRAIN, vehicleFigure, vehicleScale, type VehiclePart } from '../src/render/kits/veiculos';
import { HUMAN } from '../src/render/gait';
import { KitMesh, SHADE } from '../src/render/kitMesh';
import { packPose, packWalk } from '../src/render/materials';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    if (fails < 40) console.error('FALHOU:', msg);
  }
};

const FOLK: Folk = { skin: '#c99b74', hat: 'straw', hatColor: '#d8c07a' };
const LOOK = { colors: ['#7a4a2c', '#c9a24a'] as [string, string], folk: FOLK, animal: 'horse', lantern: true };
/** Tetos de triângulos por família: [de longe, na vista de jogo, de perto]. */
const CAPS = { bicho: [170, 380, 680], gente: [210, 420, 640], veículo: [560, 1480, 2650], barco: [420, 1550, 3400] };
/** O maior ângulo do pasto em `life.ts` (a cabeça baixa mais o balanço). */
const GRAZE = 1.19;
const heaviest: Record<string, [string, number]> = {};

function check(family: keyof typeof CAPS, name: string, make: (d: Detail) => Figure, legs: boolean) {
  const seen = ([0, 1, 2] as const).map((d) => {
    const g = make(d).build();
    g.computeBoundingBox();
    const p = g.attributes.position, j = g.attributes.joint, b = g.boundingBox!;
    let finite = true, inside = true, dip = Infinity, fore = 0, back = 0;
    for (let i = 0; i < p.count; i++) {
      for (const v of [p.getX(i), p.getY(i), p.getZ(i), j.getX(i), j.getY(i), j.getZ(i), j.getW(i), g.attributes.normal.getX(i)]) finite &&= Number.isFinite(v);
      if (!j.getZ(i) && !j.getW(i)) continue;
      inside &&= j.getX(i) >= b.min.x - 0.004 && j.getX(i) <= b.max.x + 0.004 && j.getY(i) >= b.min.y - 0.004 && j.getY(i) <= b.max.y + 0.004;
      fore = Math.max(fore, j.getW(i));
      back = Math.min(back, j.getW(i));
      // A junta de gente não pasta: o terceiro número dela é quanto o vértice segue a parte de baixo (`gait.ts`).
      if (Math.abs(j.getW(i)) >= HUMAN) continue;
      // A cabeça no pasto, com a mesma conta do material (`joints`, materials.ts) no maior ângulo que o `Life` pede.
      const a = GRAZE * j.getZ(i), dx = p.getX(i) - j.getX(i), dy = p.getY(i) - j.getY(i);
      if (j.getZ(i)) dip = Math.min(dip, j.getY(i) + dy * Math.cos(a) - dx * Math.sin(a));
    }
    const id = `${name} (nível ${d})`, tris = p.count / 3;
    ok(finite, `${id}: número inválido na geometria`);
    ok(inside, `${id}: junta fora do corpo`);
    ok(tris <= CAPS[family][d], `${id}: ${tris} triângulos, teto ${CAPS[family][d]}`);
    if (family === 'bicho') ok(dip === Infinity || (dip > -0.006 && dip < 0.025), `${id}: no pasto o focinho fica a ${dip.toFixed(4)} do chão`);
    if (legs) ok(fore > 0 && back < 0, `${id}: as pernas não alternam no passo`);
    return { tris, h: b.max.y, low: b.min.y, l: b.max.x - b.min.x };
  });
  const [far, mid, near] = seen;
  ok(far.tris < mid.tris && mid.tris < near.tris, `${name}: os níveis não ficam mais leves de longe (${seen.map((s) => s.tris).join(', ')})`);
  for (const s of [far, mid]) {
    ok(Math.abs(s.h / near.h - 1) < 0.12, `${name}: a altura muda de nível (${s.h.toFixed(4)} contra ${near.h.toFixed(4)})`);
    ok(Math.abs(s.l / near.l - 1) < 0.13, `${name}: o comprimento muda de nível (${s.l.toFixed(4)} contra ${near.l.toFixed(4)})`);
    ok(Math.abs(s.low - near.low) < 0.004, `${name}: o pé muda de nível (${s.low.toFixed(4)} contra ${near.low.toFixed(4)})`);
  }
  if (!heaviest[family] || near.tris > heaviest[family][1]) heaviest[family] = [name, near.tris];
}

for (const kind of BEASTS) {
  ok(hasFigure(kind), `${kind}: fora da lista de bichos`);
  check('bicho', kind, (d) => beastFigure(kind, d), !['duck', 'crocodile', 'marmot', 'hen', 'ibis', 'heron', 'rhea', 'anteater'].includes(kind));
}
const TOOLS: Tool[] = ['axe', 'hoe', 'sack', 'staff', 'wash', 'plain', 'rod', 'walk', 'basket', 'watch', 'plant', 'moca'];
for (const tool of TOOLS) check('gente', tool, (d) => folkFigure(tool, FOLK, '#7a5a3a', d), ['walk', 'sack', 'axe', 'hoe', 'basket', 'watch', 'moca'].includes(tool));
for (const kind of BOAT_KINDS) check('barco', kind, (d) => boatFigure(kind, LOOK.colors, FOLK, 'all', d), false);
// O barco atracado vai na peça que cai, que não preenche a pose: sem bandeira (pano = tint acima de 1), que depende da direção dela.
for (const kind of BOAT_KINDS) for (const d of [0, 1, 2] as const) {
  const cloth = (crew: typeof FOLK | null) => Array.from(boatFigure(kind, LOOK.colors, crew, 'all', d).build().attributes.tint.array).filter((t) => t > 1).length;
  ok(cloth(null) === 0 && cloth(FOLK) > 0, `${kind} (nível ${d}): pano ${cloth(null)} no atracado e ${cloth(FOLK)} no que viaja`);
}

for (const kind of ['steam', 'cart', 'oxcart', 'sled', 'caravan']) {
  const span = (part: VehiclePart) => {
    if (!vehicleFigure(kind, part, LOOK, 1)) return null;
    check('veículo', `${kind} ${part}`, (d) => vehicleFigure(kind, part, LOOK, d)!, false);
    const g = vehicleFigure(kind, part, LOOK, 1)!.build(vehicleScale(kind));
    g.computeBoundingBox();
    return g.boundingBox!;
  };
  // Cada carro começa onde o da frente acaba: no trem, com o engate justo; nos outros, os varais abraçam o cavalo e a mula vai à soga.
  const [lap, slack] = kind === 'steam' ? [0.02, 0.02] : [0.08, 0.045];
  let ahead = span('head')!, off = 0;
  for (const [i, at] of TRAIN[kind].entries()) {
    const b = span(i === 0 ? 'car' : 'load') ?? span('car')!;
    const gap = ahead.min.x - off - (b.max.x - at);
    ok(gap > -lap && gap < slack, `${kind}: vão de ${gap.toFixed(3)} entre o carro ${i} e o seguinte`);
    ahead = b;
    off = at;
  }
}

// Todo tema acha a figura do bicho que pede: nenhum volta calado ao kit de caixas.
for (const t of THEMES) for (const kind of [t.animals.kind, ...(t.fauna ?? []).map((f) => f.kind)]) ok(hasFigure(kind), `${t.id}: ${kind} sem figura esculpida`);

// Num lote que segue a roda o passo dá a volta inteira: peso ±1 ou ±2 só em roda (o que gira em torno do pivô sobe tanto quanto desce) ou em
// biela (o pivô de cada vértice). Perna de bicho vai pelo vaivém (`onWheels`, peso ±4), senão gira como hélice.
for (const [kind, part] of [['steam', 'head'], ['steam', 'car'], ['steam', 'load'], ['cart', 'car'], ['oxcart', 'head']] as [string, VehiclePart][]) for (const d of [0, 1, 2] as const) {
  const g = vehicleFigure(kind, part, LOOK, d)?.build();
  if (!g) continue;
  const p = g.attributes.position, j = g.attributes.joint, spans = new Map<string, [number, number, number]>();
  let legs = 0;
  for (let i = 0; i < p.count; i++) {
    const w = Math.abs(j.getW(i));
    if (!w || w >= HUMAN) continue;
    if (w > 2.5) { legs++; continue; }
    const id = `${j.getX(i).toFixed(5)},${j.getY(i).toFixed(5)}`, dy = p.getY(i) - j.getY(i), s = spans.get(id) ?? [0, 0, 0];
    spans.set(id, [Math.min(s[0], dy), Math.max(s[1], dy), s[2] + 1]);
  }
  for (const [id, [low, high, n]] of spans) if (n > 24) ok(high > -low * 0.7 && -low > high * 0.7, `${kind} ${part} (nível ${d}): em ${id} gira uma coisa que não é roda (${low.toFixed(4)} a ${high.toFixed(4)})`);
  ok(kind === 'oxcart' ? legs > 0 : !legs, `${kind} ${part} (nível ${d}): ${legs} vértices de perna no vaivém`);
}

// Os três níveis numa geometria só: os trechos cobrem tudo, sem sobra, e a troca tem folga para não piscar no limite.
const lods = withLods((d) => beastFigure('cow', d)), parts = lods.userData.lods as { start: number; count: number }[];
ok(parts.reduce((s, r) => s + r.count, 0) === lods.attributes.position.count && parts.every((r, i) => !i || r.start === parts[i - 1].start + parts[i - 1].count), 'os trechos dos níveis não cobrem a geometria');
const pick = (d: number) => (selectDetail(lods, d), parts.findIndex((r) => r.start === lods.drawRange.start));
ok(pick(3) === 2 && pick(5.2) === 2 && pick(5.5) === 1 && pick(5.2) === 1 && pick(16.3) === 1 && pick(17) === 0 && pick(16.3) === 0, 'a troca de nível pela distância não tem folga');
// A sombra: na vista de jogo (nível 1) sai da forma de longe e a cena volta ao trecho dela; de perto (nível 2) e de longe (nível 0) fica como está.
{
  const mesh = new KitMesh(lods, new THREE.MeshBasicMaterial(), 1), range = () => parts.findIndex((r) => r.start === mesh.geometry.drawRange.start && r.count === mesh.geometry.drawRange.count);
  const cast = () => { mesh.onBeforeShadow(); const seen = range(); mesh.onAfterShadow(); return seen; };
  for (const [d, level, shade] of [[3, 2, 2], [10, 1, 0], [20, 0, 0]]) {
    selectDetail(mesh.geometry, d);
    ok(range() === level && cast() === shade && range() === level, `a ${d} de distância a sombra não sai do nível ${shade}`);
  }
  selectDetail(mesh.geometry, 10);
  SHADE.thin = false;
  ok(cast() === 1, 'no passeio a sombra da figura não sai inteira');
  SHADE.thin = true;
}
ok(!still(beastFigure('cow', 1)).attributes.joint, 'a figura parada ainda leva a junta');

// A pose vai num número só: o pasto na parte inteira, o passo na fração (precisão do float de 32 bits do atributo).
for (let graze = -0.5; graze <= 1.4; graze += 0.13) for (let step = -9; step <= 9; step += 0.37) {
  const v = Math.fround(packPose(graze, step)), a = Math.floor(v) / 500 - 0.5, b = (v - Math.floor(v) - 0.5) * Math.PI * 2;
  const turn = Math.atan2(Math.sin(b - step), Math.cos(b - step));
  ok(Math.abs(a - graze) <= 0.0011 && Math.abs(turn) < 0.002, `pose (${graze.toFixed(2)}, ${step.toFixed(2)}) volta como (${a.toFixed(3)}, ${b.toFixed(3)})`);
}

// Num lote que anda a pé vão a pessoa, a força e a hora do passo, acima de toda pose de bicho.
for (let who = 0; who < 16; who++) for (let go = 0; go <= 1; go += 0.125) for (let phase = -2; phase < 9; phase += 0.37) {
  const v = Math.fround(packWalk(phase, go, who)) - 2048, foot = v - Math.floor(v), turn = Math.abs(foot - (phase - Math.floor(phase)));
  ok(v >= 0 && Math.floor(v / 32) === who && Math.abs((Math.floor(v) % 32) / 31 - go) < 0.017 && Math.min(turn, 1 - turn) < 0.002, `passo (${phase}, ${go}, ${who}) volta errado`);
}
ok(packPose(1.4, 9) < 2048, 'a pose de bicho passa do começo do passo de gente');

console.log(`figuras: ${BEASTS.length} bichos, ${TOOLS.length} ofícios, ${BOAT_KINDS.length} barcos e 5 veículos; os mais pesados de perto: ${Object.entries(heaviest).map(([f, [n, t]]) => `${f} ${n} ${t}`).join(', ')}`);
if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
