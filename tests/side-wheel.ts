// A roda lateral do mouse gira a peça (src/ui/sideWheel.ts): um giro por empurrão, sem mexer com o zoom nem com o touchpad.
import { SideWheel } from '../src/ui/sideWheel';

let fails = 0;
const ok = (v: boolean, msg: string) => {
  if (!v) fails++;
  console.log(`${v ? '  ok' : 'FALHOU'}  ${msg}`);
};

type Ev = [dx: number, dy?: number, mode?: number];
/** Manda os eventos a cada `gap` ms, a partir de `t0`, e devolve os giros na ordem. */
function roll(w: SideWheel, evs: Ev[], gap: number, t0 = 1000) {
  return evs.map(([dx, dy = 0, mode = 0], i) => w.read(dx, dy, mode, t0 + i * gap)).filter(Boolean);
}
const times = (n: number, ev: Ev): Ev[] => Array.from({ length: n }, () => ev);
const is = (got: number[], want: number[]) => got.length === want.length && got.every((v, i) => v === want[i]);

console.log('Um empurrão, um giro');
ok(is(roll(new SideWheel(), [[100]], 0), [1]), 'um dente para a direita gira para a direita');
ok(is(roll(new SideWheel(), [[-100]], 0), [-1]), 'um dente para a esquerda gira para a esquerda');
ok(is(roll(new SideWheel(), times(6, [120]), 40), [1]), 'seis dentes num empurrão de 0,2 s: um giro só');
ok(is(roll(new SideWheel(), times(30, [8]), 8), [1]), 'roda fina, 30 eventos de 8 px em 0,24 s: um giro só');
ok(is(roll(new SideWheel(), [[1, 0, 1]], 0), [1]), 'evento em linhas (Firefox): um dente gira');
ok(is(roll(new SideWheel(), times(3, [6]), 16), []), 'esbarrão de 18 px não gira');

ok(is(roll(new SideWheel(), [[100], [700]], 220), [1]), 'quadro lento, com o resto do empurrão junto num evento 0,22 s depois: um giro só');
ok(is(roll(new SideWheel(), [[30], [30], [-1], [30], [30], [-2], [30]], 16), [1]), 'tremor de um ou dois pixels para trás no meio do empurrão: um giro só');

console.log('Vários giros');
ok(is(roll(new SideWheel(), times(4, [100]), 400), [1, 1, 1, 1]), 'dente a dente, com pausa: um giro por dente');
{
  const n = roll(new SideWheel(), times(50, [40]), 40).length;
  ok(n >= 4 && n <= 6, `roda andando sem parar por 2 s: um giro a cada 0,4 s, mais ou menos (${n})`);
}
ok(is(roll(new SideWheel(), [[100], [100], [-100], [-100]], 50), [1, -1]), 'passou do ponto e voltou: gira de volta na hora');

console.log('Zoom e touchpad');
ok(is(roll(new SideWheel(), times(20, [0, 100]), 30), []), 'a roda de cima nunca gira a peça');
ok(is(roll(new SideWheel(), times(30, [12, 5]), 16), []), 'deslize inclinado no touchpad não gira');
ok(is(roll(new SideWheel(), [[4], [6], [9, 2], ...times(20, [15])], 16), []), 'deslize que começa reto e entorta não gira até parar');
{
  const w = new SideWheel();
  roll(w, times(5, [0, 100]), 20);
  ok(is(roll(w, [[100]], 0, 1500), [1]), 'depois do zoom, com a roda parada, a lateral volta a girar');
}

console.log(fails ? `\n${fails} falha(s)` : '\ntudo certo');
process.exit(fails ? 1 : 0);
