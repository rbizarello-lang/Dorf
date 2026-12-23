// Clima em frente (src/render/front.ts): cada tempo atravessa a ilha e vai embora, a troca não deixa resto, o clima do lugar entra na
// ordem do botão, `?ar=base` volta ao de antes, e a folha de fumaça fecha o ciclo sem sujar a beira dos quadros.
import { AirLayer } from '../src/render/airLayer';
import { PLUME, bakePlume } from '../src/render/plumeBake';
import { AR, FRONT, FRONTS, parseAr, rainAtCpu, type FrontKind } from '../src/render/front';
import { THEMES } from '../src/themes/themes';
import { WEATHER_LABEL, weatherOrder } from '../src/ui/weather';
import * as THREE from 'three/webgpu';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

ok(AR.size === 2, 'sem ?ar= as duas partes estão ligadas');
ok(parseAr('base').size === 0, '?ar=base desliga tudo');
ok([...parseAr('fumaca,xis')].join() === 'fumaca', 'lista: só as partes que existem');
ok(rainAtCpu(0, 0) === 0, 'sem frente não chove');

// Cada frente numa ilha de raio R: seco antes, forte no meio da travessia em toda a largura, seco depois, e fora de cena no fim.
const cam = new THREE.PerspectiveCamera();
const run = (air: AirLayer, secs: number) => {
  for (let t = 0; t < secs - 1e-6; t += 0.05) air.tick(0.05, cam, '#ffffff', 0);
};
for (const R of [4, 12, 30])
  for (const kind of Object.keys(FRONTS) as FrontKind[]) {
    const air = new AirLayer(), id = `${kind}, raio ${R}`;
    air.setIsle(3, -2, R);
    air.startFront(kind);
    run(air, 0.05);
    ok(rainAtCpu(3, -2) === 0 && air.active, `${id}: começa fora do centro da ilha`);
    let peak = 0, secs = 0, heard = 0;
    while (air.active && secs < 200) {
      run(air, 0.5);
      secs += 0.5;
      peak = Math.max(peak, rainAtCpu(3, -2));
      heard = Math.max(heard, air.heardAt(3, -2));
    }
    ok(peak > 0.95, `${id}: passa por cima do centro (${peak.toFixed(2)})`);
    ok(heard > 0.9 && heard <= 1, `${id}: o som chega ao máximo com ela em cima (${heard.toFixed(2)})`);
    ok(secs > 25 && secs < 75, `${id}: a travessia fica calma e não se arrasta (${secs} s)`);
    ok(rainAtCpu(3, -2) === 0, `${id}: já passou do centro quando o botão se apaga`);
    run(air, 46);
    ok(FRONT.on.value === 0, `${id}: a frente sai de cena`);
  }

// Trocar no meio: a anterior some antes, a nova espera; desligar no meio apaga em poucos segundos.
{
  const air = new AirLayer();
  air.setIsle(0, 0, 6);
  air.startFront('snow');
  run(air, 20);
  air.startFront('rain');
  ok(air.active && FRONT.coat.value.w === FRONTS.snow.coat, 'troca: a neve ainda está no chão');
  run(air, 1.5);
  ok(air.active && FRONT.coat.value.w === 0 && FRONT.wet.value === 1 && rainAtCpu(0, 0) === 0, 'troca: a chuva começa de fora da ilha');
  run(air, 18);
  air.stop();
  ok(!air.active, 'desligar: o botão se apaga na hora');
  run(air, 3);
  ok(FRONT.on.value === 0, 'desligar: a frente some');
  // O vídeo retoma a frente no ponto em que a gravação começou.
  air.startFront('rain', 20);
  run(air, 0.05);
  const at = FRONT.lead.value;
  const now = air.now!;
  ok(now.wx === 'rain' && Math.abs(now.age - 20.05) < 0.01, 'a gravação sabe que tempo passa e há quanto');
  // A frente já saiu e o chão ainda seca: a gravação que começa agora também a leva.
  air.clear();
  air.startFront('snow', 45);
  run(air, 5);
  ok(!air.active && air.now?.wx === 'snow' && FRONT.on.value > 0.5, 'depois da travessia a neve no chão ainda conta');
  air.clear();
  ok(air.now === null, 'limpar: nada para a gravação');
  ok(!air.active && FRONT.on.value === 0, 'limpar: some na hora');
  air.startFront('rain');
  run(air, 20.05);
  ok(Math.abs(FRONT.lead.value - at) < 0.05, 'retomar com idade dá o mesmo lugar que andar até lá');
}

// A ordem do botão: o clima do lugar primeiro, sem repetir, todos com rótulo; sem a chave, a de sempre.
for (const t of THEMES) {
  const o = weatherOrder(t.ownWeather, true);
  ok(new Set(o).size === o.length && o.every((k) => WEATHER_LABEL[k]) && o.includes('rain') && o.includes('sun'), `${t.id}: ordem do clima`);
  ok(!t.ownWeather || o[0] === t.ownWeather.kind, `${t.id}: o clima do lugar vem primeiro`);
  ok(weatherOrder(t.ownWeather, false).join() === 'rain,snow,sun', `${t.id}: ?ar=base volta à ordem de antes`);
}

const { w, h, cols, rows } = PLUME, W = cols * w, a = bakePlume(), b = bakePlume();
ok(a.length === W * rows * h * 4, 'tamanho da folha');
ok(a.every((v, i) => v === b[i]), 'a mesma semente dá a mesma folha');
const at = (f: number, x: number, y: number) => a[((Math.floor(f / cols) * h + y) * W + (f % cols) * w + x) * 4 + 3];
const step = (f: number, g: number) => {
  let s = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s += Math.abs(at(f, x, y) - at(g, x, y));
  return s / (w * h);
};
const last = cols * rows - 1;
let inner = 0;
for (let f = 0; f < last; f++) inner = Math.max(inner, step(f, f + 1));
ok(step(last, 0) <= inner * 1.1, `o ciclo fecha sem salto (${step(last, 0).toFixed(2)} contra ${inner.toFixed(2)} entre quadros vizinhos)`);
for (let f = 0; f <= last; f++) {
  let edge = 0, body = 0;
  for (let y = 0; y < h; y++) {
    edge = Math.max(edge, at(f, 0, y), at(f, w - 1, y));
    for (let x = 0; x < w; x++) body = Math.max(body, at(f, x, y));
  }
  for (let x = 0; x < w; x++) edge = Math.max(edge, at(f, x, h - 1));
  ok(edge === 0, `quadro ${f}: beira limpa (o vizinho da folha não vaza)`);
  ok(body > 60, `quadro ${f}: tem fumaça`);
}

if (fails) process.exit(1);
console.log('clima-ar: ok');
