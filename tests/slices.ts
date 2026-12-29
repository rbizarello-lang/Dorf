// A obra em fatias do passeio na rua (`src/render/slices.ts`), em Node: o tempo do quadro é um só para todas as obras, a que não acaba segue no
// quadro seguinte, e o que ela devolve é o mesmo de quem a faz de uma vez.
import assert from 'node:assert/strict';
import { Slices, finish } from '../src/render/slices';

const now = performance.now.bind(performance);
let clock = 1000;
performance.now = () => clock;
/** Obra de `n` pedaços de `ms` cada. */
function* work(n: number, ms: number): Generator<void, number> {
  for (let i = 0; i < n; i++) {
    clock += ms;
    yield;
  }
  return n;
}
const s = new Slices();
assert.equal(finish(work(7, 1)), 7);
/** `n` quadros de `ms`. */
const frames = (n: number, ms: number) => { while (n--) (clock += ms), s.frame(); };
s.frame();
frames(8, 200);
// A máquina lenta ganha mais tempo, com teto; a normal, só o piso.
let at = clock;
const long = work(1000, 1);
assert.equal(s.run(long), undefined);
assert(clock - at >= 40 && clock - at <= 101, `num quadro de 200 ms a obra levou ${clock - at} ms`);
frames(8, 16);
at = clock;
assert.equal(s.run(long), undefined);
assert(clock - at >= 4 && clock - at <= 7, `num quadro de 16 ms a obra levou ${clock - at} ms`);
// Um soluço no meio dos quadros normais não dá mais tempo ao quadro seguinte: na RTX 3060 um engasgo puxava outro.
frames(3, 16);
frames(1, 300);
at = clock;
assert.equal(s.run(long), undefined);
assert(clock - at >= 4 && clock - at <= 7, `depois de um soluço de 300 ms a obra levou ${clock - at} ms`);
frames(8, 16);
s.run(long);
// A segunda obra do mesmo quadro não ganha outro tanto.
const late = work(3, 1);
at = clock;
assert.equal(s.run(late), undefined);
assert.equal(clock, at, 'a segunda obra passou do tempo do quadro');
clock += 11;
s.frame();
assert.equal(s.run(late), 3);
performance.now = now;
console.log('ok: fatias');
