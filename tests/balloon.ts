// A regra que tira da frente o balão que cobriria a vila (src/render/balloonClear.ts). Os casos são medidas de tela, à mão.
import { balloonInWay, type BalloonView } from '../src/render/balloonClear';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};
const near: BalloonView = { size: 0.45, x: 0.1, y: -0.2, depth: 2, focus: 3.2 };

ok(balloonInWay(false, near), 'grande, no meio e à frente sai');
ok(!balloonInWay(false, { ...near, size: 0.12, depth: 6, focus: 8.5 }), 'na vista de jogo o balão fica');
ok(!balloonInWay(false, { ...near, depth: 4 }), 'atrás do que se olha fica');
ok(!balloonInWay(false, { ...near, depth: -1 }), 'atrás da câmera não conta');
ok(!balloonInWay(false, { ...near, x: 1.6 }), 'fora da tela fica');
// Histerese: nos três limites, quem já saiu continua fora e quem está à vista continua à vista.
for (const [nome, v] of [['tamanho', { ...near, size: 0.19 }], ['borda', { ...near, x: 1.45 }], ['fundo', { ...near, depth: 3.1 }]] as const) {
  ok(!balloonInWay(false, v), `${nome}: à vista continua`);
  ok(balloonInWay(true, v), `${nome}: escondido continua`);
}
ok(!balloonInWay(true, { ...near, size: 0.1 }), 'pequeno volta');

if (fails) process.exit(1);
console.log('balloon: ok');
