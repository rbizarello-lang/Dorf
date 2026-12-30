// O contorno da sombra leve (`shadeFirst`, kitMesh.ts): a área que sobra não diz nada sobre a forma, e 6% de uma torre já foram a cúpula inteira.
// Desenha a silhueta de cada construção de três lados, com o sol baixo, inteira e só com o trecho da sombra, e mede o maior quadrado que sumiu.
import type * as THREE from 'three/webgpu';
import { shadeFirst, type Shade } from '../src/render/kitMesh';
import { acabamentoJob } from '../src/render/kits/acabamento';
import { ACABAMENTOS } from '../src/render/kits/acabamentosDaRua';
import { STREET_HOUSES } from '../src/render/kits/casasDaRua';
import { Lib } from '../src/render/lib';
import { finish } from '../src/render/slices';
import { housesAtEra } from '../src/themes/progress';
import { THEMES } from '../src/themes/themes';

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
      if (!area) continue;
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

const lib = new Lib(), done = new Set<THREE.BufferGeometry>();
let fails = 0, worst = 0;
const check = (name: string, g: THREE.BufferGeometry | null) => {
  if (!g?.userData.shade || done.has(g)) return;
  done.add(g);
  const gap = missing(g);
  worst = Math.max(worst, gap);
  if (gap >= MOST) fails++, console.error(`FALHOU: ${name}: some da sombra um pedaço de ${gap.toFixed(3)}`);
};
for (const theme of THEMES) {
  lib.applyTheme(theme);
  for (let era = 0; era < 4; era++) {
    lib.setEra(era);
    for (const key of lib.geos.keys()) for (const g of [lib.geo(key), lib.farGeo(key)]) check(`${theme.id}, era ${era}: ${key}`, g);
  }
  for (const k of housesAtEra(theme, 3)) {
    const made = finish(STREET_HOUSES[theme.streetHouses!](k, theme.window));
    for (const g of made ? [made.wall, made.roof] : []) finish(shadeFirst(g)), check(`${theme.id}: casa da rua`, g);
  }
  // As formas de perto da igreja, do moinho, dos celeiros e do Centro (`StreetHouses.raise`).
  for (const key of [...lib.geos.keys()].filter((k) => /^(landmark|mill|barn|shed|silo|granary|center:3)/.test(k))) {
    const { body } = finish(acabamentoJob(lib.geo(key)!, ACABAMENTOS[theme.streetHouses!], 1, 1));
    finish(shadeFirst(body));
    check(`${theme.id}: ${key} da rua`, body);
  }
}
if (done.size < 500) fails++, console.error(`FALHOU: só ${done.size} formas com sombra leve`);
if (fails) process.exit(1);
console.log(`ok: contorno da sombra de ${done.size} formas, falta no máximo um quadrado de ${worst.toFixed(3)}`);
