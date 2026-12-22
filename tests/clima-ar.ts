// Protótipo do ar (`?ar=`, docs/propostas/clima-e-ar): a frente de chuva atravessa a ilha e vai embora, a folha de fumaça fecha o ciclo
// sem sujar a beira dos quadros, e sem a chave nada disso liga.
import { PLUME, bakePlume } from '../src/render/plumeBake';
import { AR, FRONT, FRONT_LEN, rainAtCpu } from '../src/render/front';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

ok(AR.size === 0, 'sem ?ar= nenhuma parte do protótipo liga');
ok(rainAtCpu(0, 0) === 0, 'sem frente não chove');

// Frente no rumo +x: antes dela seco, dentro chove, depois dela seco de novo, em toda a largura da ilha.
FRONT.on.value = 1;
FRONT.dir.value.set(1, 0);
for (let z = -12; z <= 12; z += 1.5) {
  FRONT.lead.value = -2;
  ok(rainAtCpu(0, z) === 0, `z ${z}: ainda não chegou`);
  FRONT.lead.value = 3.5;
  ok(rainAtCpu(0, z) > 0.95, `z ${z}: chove dentro da frente`);
  FRONT.lead.value = FRONT_LEN + 2;
  ok(rainAtCpu(0, z) === 0, `z ${z}: a frente já passou`);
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
