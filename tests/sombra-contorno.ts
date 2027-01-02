// O contorno da sombra leve (`shadeFirst`, kitMesh.ts): a área que sobra não diz nada sobre a forma, e 6% de uma torre já foram a cúpula inteira.
// Desenha a silhueta de cada construção de três lados, com o sol baixo, inteira e só com o trecho da sombra, e mede o maior quadrado que sumiu.
// Confere também que nenhum tampo deitado para cima entra no trecho das formas que ficam em pé (a placa já o descarta), que a pá e a roda,
// que giram, o conservam, que o sol padrão fica alto o bastante para isso em todo tema e hora, e um teto dos triângulos de sombra por tema.
import type * as THREE from 'three/webgpu';
import type { Shade } from '../src/render/kitMesh';
import { Lib } from '../src/render/lib';
import { finish } from '../src/render/slices';
import { LUZ, luzSky, skyFor } from '../src/render/skyPalette';
import { StreetHouses } from '../src/render/streetHouses';
import { housesAtEra } from '../src/themes/progress';
import { THEMES } from '../src/themes/themes';
import type { Theme } from '../src/themes/types';

/** Lado do ponto da silhueta e o maior quadrado que pode faltar, na unidade do kit (uma casa tem uns 0,2 de largura). */
const CELL = 0.006, MOST = 0.03, LOW = 0.45;

function missing(g: THREE.BufferGeometry): number {
  const p = g.attributes.position, { count, index } = g.userData.shade as Shade, n = index.count, x = new Float32Array(n), y = new Float32Array(n);
  let worst = 0;
  for (const az of [0.4, 1.97, 3.54]) {
    const c = Math.cos(az), s = Math.sin(az);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const j = index.getX(i), px = p.getX(j), pz = p.getZ(j);
      x[i] = (px * c - pz * s) / CELL;
      y[i] = (p.getY(j) * Math.cos(LOW) - (px * s + pz * c) * Math.sin(LOW)) / CELL;
      x0 = Math.min(x0, x[i]), x1 = Math.max(x1, x[i]), y0 = Math.min(y0, y[i]), y1 = Math.max(y1, y[i]);
    }
    const w = Math.ceil(x1 - x0) + 2, h = Math.ceil(y1 - y0) + 2, seen = new Uint8Array(w * h);
    for (let i = 0; i < n; i += 3) {
      const ax = x[i] - x0, ay = y[i] - y0, bx = x[i + 1] - x0, by = y[i + 1] - y0, cx = x[i + 2] - x0, cy = y[i + 2] - y0, area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      // Só as costas: é a face que o three desenha na sombra de um material de um lado só. A da frente taparia o buraco aqui, e não no jogo.
      if (area >= 0) continue;
      const bit = i < count ? 1 : 2, right = Math.max(ax, bx, cx), top = Math.max(ay, by, cy);
      for (let v = Math.floor(Math.min(ay, by, cy)); v <= top; v++) for (let u = Math.floor(Math.min(ax, bx, cx)); u <= right; u++) {
        const q = u + 0.5, r = v + 0.5;
        if (((bx - ax) * (r - ay) - (by - ay) * (q - ax)) / area >= 0 && ((cx - bx) * (r - by) - (cy - by) * (q - bx)) / area >= 0 && ((ax - cx) * (r - cy) - (ay - cy) * (q - cx)) / area >= 0) seen[v * w + u] |= bit;
      }
    }
    // O lado do maior quadrado todo faltando que termina em cada ponto.
    const side = new Uint16Array(w * h);
    for (let k = w + 1; k < seen.length; k++) if (seen[k] === 2 && k % w) worst = Math.max(worst, (side[k] = 1 + Math.min(side[k - 1], side[k - w], side[k - w - 1])));
  }
  return worst * CELL;
}

/** Triângulos na sombra, uma vez cada forma, somados por tema (mapa, todas as eras, e rua). O que subir daqui tem de se explicar. */
const MOST_TRIS: Record<string, number> = {
  holanda: 250071, egito: 127630, oriental: 237638, brasil: 247995, inverno: 194961, chamonix: 163285, provenca: 266457, novainglaterra: 207537, capadocia: 117533,
};
const tris: Record<string, number> = {};

/** Tampos (normal a menos de ~8° da vertical) no trecho da sombra. */
function flats(g: THREE.BufferGeometry): number {
  const p = g.attributes.position, { count, index } = g.userData.shade as Shade;
  let n = 0;
  for (let t = 0; t < count; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(t + k));
    const ux = p.getX(b) - p.getX(a), uy = p.getY(b) - p.getY(a), uz = p.getZ(b) - p.getZ(a), vx = p.getX(c) - p.getX(a), vy = p.getY(c) - p.getY(a), vz = p.getZ(c) - p.getZ(a);
    const ny = uz * vx - ux * vz;
    if (ny > 0.99 * Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx)) n++;
  }
  return n;
}

/** As formas que ficam em pé, no lote do mapa e na rua: casas (parede e telhado), construções, marcos e jardins. */
const UPRIGHT = /(: |, )(wall|roof|landmark|jardim|verde|gate|barn|shed|well|mureta|station)|na rua/;

const lib = new Lib(), done = new Set<THREE.BufferGeometry>();
let fails = 0, worst = 0;
const check = (theme: string, name: string, g: THREE.BufferGeometry | null) => {
  if (!g?.userData.shade || done.has(g)) return;
  done.add(g);
  tris[theme] = (tris[theme] ?? 0) + (g.userData.shade as Shade).count / 3;
  const flat = flats(g);
  if (flat && UPRIGHT.test(name)) fails++, console.error(`FALHOU: ${name}: ${flat} tampos na sombra`);
  if (!flat && /: (sails|wheel)$/.test(name)) fails++, console.error(`FALHOU: ${name}: gira, e a sombra perdeu os tampos`);
  const gap = missing(g);
  worst = Math.max(worst, gap);
  if (gap >= MOST) fails++, console.error(`FALHOU: ${name}: some da sombra um pedaço de ${gap.toFixed(3)}`);
};
for (const theme of THEMES) {
  lib.applyTheme(theme);
  for (let era = 0; era < 4; era++) {
    lib.setEra(era);
    for (const key of lib.geos.keys()) for (const g of [lib.geo(key), lib.farGeo(key), lib.closeGeo(key)]) check(theme.id, `${theme.id}, era ${era}: ${key}`, g);
  }
}
// As formas da rua, montadas pelo próprio jogo (`StreetHouses.raise`): as casas de cada era, o Centro, as igrejas, o moinho e os celeiros.
for (const theme of THEMES) {
  lib.applyTheme(theme);
  for (let era = 0; era < 4; era++) {
    lib.setEra(era);
    const street = new StreetHouses({ lib } as never) as unknown as { raise(t: Theme, key: string): Generator<void, true>; forms: Map<string, THREE.BufferGeometry | null> };
    const keys = [...housesAtEra(theme, era).map((_, i) => `wall:${i}`), 'center', ...(era === 3 ? [...lib.geos.keys()].filter((k) => /^(landmark|mill(:water)?$|barn|shed|farm:)/.test(k)) : [])];
    for (const key of keys) finish(street.raise(theme, key));
    for (const [id, g] of street.forms) check(theme.id, `${theme.id}, na rua, ${id}`, g);
  }
}
// O sol de sombra padrão (`luz=estudo`; a luz de pintor só baixa o sol dos materiais, não o da sombra). Abaixo de ~8° um tampo passaria a dar as costas a ele e sumiria da sombra.
let lowest = Infinity;
for (const theme of THEMES) for (const tod of ['dawn', 'aurora', 'day', 'golden', 'dusk', 'night'] as const) {
  const d = luzSky(skyFor(theme, tod), tod, 'estudo', theme).sunDir;
  lowest = Math.min(lowest, (Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180) / Math.PI);
}
if (!LUZ.estudo || lowest < 9) fails++, console.error(`FALHOU: o sol de sombra desce a ${lowest.toFixed(1)}°`);
for (const [theme, n] of Object.entries(tris)) {
  const most = MOST_TRIS[theme] ?? 0;
  if (n > most) fails++, console.error(`FALHOU: ${theme}: ${n} triângulos de sombra, teto ${most}`);
}
if (done.size < 500) fails++, console.error(`FALHOU: só ${done.size} formas com sombra leve`);
if (fails) process.exit(1);
console.log(`ok: contorno da sombra de ${done.size} formas, falta no máximo um quadrado de ${worst.toFixed(3)}`);
