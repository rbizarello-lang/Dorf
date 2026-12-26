// Contas puras das nuvens esculpidas: a volta em torno da ilha sem salto à vista e a regra de não cobrir o tabuleiro na tela.
import { mulberry32 } from '../src/core/rng';
import { CLOUD_SLOTS, boardClear, cloudLayout, edgeFade, screenClear, wrapUnit } from '../src/render/cloudLayout';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

const spots = cloudLayout();
ok(spots.length === CLOUD_SLOTS && JSON.stringify(spots) === JSON.stringify(cloudLayout()), 'o arranjo é fixo');
ok(spots.every((s) => Math.abs(s.u) <= 1 && Math.abs(s.v) <= 1 && s.r > 1 && s.r < 2.8 && s.y >= 3 && s.y <= 4.6), 'lugares dentro da caixa, da laje e do tamanho');

// Andando muito num rumo, a nuvem fica na caixa, e onde a posição salta a opacidade é zero.
for (const step of [0.013, -0.021]) {
  let u = 0.3;
  for (let i = 0; i < 1000; i++) {
    const next = wrapUnit(u + step);
    ok(next >= -1 && next < 1, `volta dentro da caixa (${next})`);
    if (Math.abs(next - u) > 1) ok(edgeFade(u, 0) < 0.08 && edgeFade(next, 0) < 0.08, `salto só com a nuvem apagada (${u} -> ${next})`);
    u = next;
  }
}
ok(edgeFade(0, 0) === 1 && edgeFade(1, 0) === 0 && edgeFade(0, -1) === 0, 'some na beira');

// Oráculo da regra da tela: amostra o contorno da nuvem, lança o olhar de cada ponto até o chão e vê se algum cai no círculo.
const cam = { x: 2, y: 22, z: 20 };
const circle = { x: 1, z: -1, r: 9 };
let seen = 0, hidden = 0;
for (let x = -22; x <= 24; x += 1.5) {
  for (let z = -24; z <= 22; z += 1.5) {
    const at = { x, y: 5, z }, r = 1.6, h = 1;
    const k = screenClear(cam, at, r, h, circle, 3);
    let covers = false;
    for (let a = 0; a < 32; a++) {
      for (const y of [at.y, at.y + h]) {
        const px = x + Math.cos((a * Math.PI) / 16) * r, pz = z + Math.sin((a * Math.PI) / 16) * r;
        const t = cam.y / (cam.y - y);
        if (Math.hypot(cam.x + (px - cam.x) * t - circle.x, cam.z + (pz - cam.z) * t - circle.z) < circle.r) covers = true;
      }
    }
    if (covers) ok(k === 0, `nuvem sobre a ilha na tela fica apagada (${x}, ${z}: ${k})`);
    if (k === 1) seen++;
    else if (k === 0) hidden++;
  }
}
ok(seen > 100 && hidden > 50, `há nuvens à vista e nuvens recolhidas (${seen}, ${hidden})`);
// Contra o tabuleiro em L: a enseada dentro do círculo fica livre; sobre uma casa, nunca.
const cells = [...Array(8).keys()].flatMap((i) => [{ x: i * 1.8 - 7, z: -7 }, { x: -7, z: i * 1.8 - 7 }]);
const bound = { x: 0, z: 0, r: 12 };
const top = { x: 0, y: 40, z: 0.01 };
ok(boardClear(top, { x: 3, y: 4, z: 3 }, 1.5, 1, bound, cells, 2) === 1, 'a enseada fica livre');
ok(boardClear(top, { x: -6, y: 4, z: -1 }, 1.5, 1, bound, cells, 2) === 0, 'sobre uma casa some');

// A conta com a rejeição por distância dá o mesmo que a regra casa a casa.
const rnd = mulberry32(5);
let mixed = 0;
for (let i = 0; i < 4000; i++) {
  const eye = { x: rnd() * 40 - 20, y: 3 + rnd() * 30, z: rnd() * 40 - 20 }, at = { x: rnd() * 40 - 20, y: 3 + rnd() * 2, z: rnd() * 40 - 20 };
  const r = 0.8 + rnd() * 2, h = 0.5 + rnd(), soft = 1 + rnd() * 3, some = cells.slice(0, Math.floor(rnd() * (cells.length + 1)));
  const round = screenClear(eye, at, r, h, bound, soft);
  const want = round === 1 || !some.length ? round : Math.min(...some.map((c) => screenClear(eye, at, r, h, { ...c, r: 1.15 }, soft)));
  const got = boardClear(eye, at, r, h, bound, some, soft);
  if (want > 0 && want < 1) mixed++;
  if (Math.abs(got - want) > 1e-9) ok(false, `casa a casa ${want}, com a rejeição ${got}`);
}
ok(mixed > 100, `a faixa de passagem apareceu na amostra (${mixed})`);

ok(screenClear({ x: 0, y: 5.2, z: 0 }, { x: 30, y: 5, z: 0 }, 1, 1, circle, 3) === 0, 'câmera na altura das nuvens: somem');

if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log('clouds: ok');
