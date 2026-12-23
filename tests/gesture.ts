// Gesto de dois dedos no mapa (src/ui/gesture.ts): torcer e deslizar de lado giram, subir e descer inclina, abrir e fechar aproxima.
import { TwoFingers, type Point } from '../src/ui/gesture';

let fails = 0;
const ok = (v: boolean, msg: string) => {
  if (!v) fails++;
  console.log(`${v ? '  ok' : 'FALHOU'}  ${msg}`);
};

/** Leva os dedos de `a0`,`b0` a `a1`,`b1` em `n` quadros e soma o que saiu. `late`: no primeiro quadro só o primeiro dedo foi lido. */
function run(at: (k: number) => [Point, Point], n = 40, late = false) {
  let [a, b] = at(0);
  const g = new TwoFingers(a, b);
  const sum = { turn: 0, tilt: 0, zoom: 1, pan: 0, steps: 0 };
  let worst = 0;
  for (let i = 1; i <= n; i++) {
    const [na, nb] = at(i / n);
    a = na;
    if (!late || i > 1) b = nb;
    const s = g.move(a, b);
    if (!s) continue;
    sum.turn += s.turn;
    sum.tilt += s.tilt;
    sum.zoom *= s.zoom;
    if (s.from && s.to) sum.pan += Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y);
    worst = Math.max(worst, Math.abs(s.turn));
    sum.steps++;
  }
  return { ...sum, worst };
}
const P = (x: number, y: number): Point => ({ x, y });
const polar = (c: Point, r: number, ang: number): Point => P(c.x + Math.cos(ang) * r, c.y + Math.sin(ang) * r);
const c = P(195, 350);

console.log('Torcer');
{
  const two = run((k) => [polar(c, 80, Math.PI + k), polar(c, 80, k)]);
  ok(two.turn > 0.8 && two.turn <= 1.001, `os dois dedos em volta do meio: o mapa acompanha (${two.turn.toFixed(2)} de 1 rad)`);
  ok(two.tilt === 0 && Math.abs(two.zoom - 1) < 0.05, 'torcer não inclina nem aproxima');
  const back = run((k) => [polar(c, 80, Math.PI - k), polar(c, 80, -k)]);
  ok(Math.abs(back.turn + two.turn) < 1e-6, 'para o outro lado, o mesmo tanto ao contrário');
  // O polegar parado e o indicador em arco: é como quase todo mundo torce, e antes caía sempre no zoom ou na inclinação.
  for (const [name, start] of [['ao lado', 0], ['acima', -Math.PI / 2], ['na diagonal', -Math.PI / 4]] as const) {
    const s = run((k) => [c, polar(c, 160, start + k)]);
    ok(s.turn > 0.85 && s.tilt === 0, `com um dedo parado e o outro ${name} (${s.turn.toFixed(2)} de 1 rad)`);
  }
  const seam = run((k) => [polar(c, 80, 3 + k), polar(c, 80, 3 + k + Math.PI)]);
  ok(seam.turn > 0.8 && seam.turn < 1.001 && seam.worst < 0.1, 'passar por ±180° não dá volta inteira');
}

console.log('Deslizar os dois dedos juntos');
{
  const right = run((k) => [P(120 + 150 * k, 350), P(260 + 150 * k, 370)]);
  ok(right.turn < -0.8 && right.tilt === 0 && right.zoom === 1 && right.pan === 0, `de lado gira, como o botão direito do mouse (${right.turn.toFixed(2)} rad em 150 px)`);
  const fast = run((k) => [P(120 + 150 * k, 350), P(260 + 150 * k, 370)], 8, true);
  ok(fast.turn < -0.5 && fast.pan === 0, 'rápido, com um dedo lido um quadro antes do outro, continua sendo giro');
  const up = run((k) => [P(120 + 8 * k, 350 - 150 * k), P(260 + 8 * k, 370 - 150 * k)]);
  ok(up.tilt < -0.6 && up.turn === 0 && up.zoom === 1, 'para cima só inclina, mesmo com um desvio de lado');
}

console.log('Abrir e fechar');
{
  const open = run((k) => [P(155 - 60 * k, 350), P(235 + 60 * k, 350)]);
  ok(open.zoom < 0.55 && open.turn === 0 && open.tilt === 0, `afastar os dedos aproxima, sem girar (distância × ${open.zoom.toFixed(2)})`);
  const wobble = run((k) => [P(155 - 60 * k, 350), polar(P(155 - 60 * k, 350), 80 + 120 * k, 0.07 * Math.sin(k * 9))]);
  ok(wobble.turn === 0, 'um tremor de poucos graus durante a pinça não gira o mapa');
  const both = run((k) => [polar(c, 60 + 60 * k, Math.PI + k), polar(c, 60 + 60 * k, k)]);
  ok(both.turn > 0.8 && both.zoom < 0.6, 'abrir e torcer ao mesmo tempo faz as duas coisas');
}

console.log('Toque parado');
{
  const still = run((k) => [P(120 + 3 * k, 350), P(260, 370 - 3 * k)]);
  ok(still.steps === 0, 'dois dedos quase parados não mexem no mapa');
  const same = new TwoFingers(P(100, 100), P(100, 100)).move(P(100, 100), P(100, 130));
  ok(!same || (Number.isFinite(same.zoom) && Number.isFinite(same.turn)), 'dois dedos no mesmo ponto não dão número inválido');
}

if (fails) {
  console.error(`\n${fails} falha(s)`);
  process.exit(1);
}
console.log('\nGesto de dois dedos: tudo certo');
