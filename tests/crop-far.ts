// Plantação leve de longe (O6 do plano de otimização, `cropFarGeometry` em lib.ts): o `World` troca o lote inteiro de cada cultura
// por ela no zoom aberto (`setFarTrees`). Confere, em todos os temas, que toda cultura pesada tem a versão leve, que ela corta mesmo
// os triângulos, que tem os mesmos atributos (a troca não pode compilar outro programa de shader) e que de longe lê como a planta:
// mesma altura e mesmo pé, e vista do alto e de lado cobre o mesmo tanto, com a mesma cor e a mesma parte tingida pela cor da fileira.
import * as THREE from 'three/webgpu';
import { Lib } from '../src/render/lib';
import { THEMES } from '../src/themes/themes';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const box = (g: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute);

/**
 * O que a câmera vê da planta: um rasterizador ortográfico com teste de profundidade (as faces de trás de uma copa fechada ficam
 * escondidas, como na tela), numa grade de 64 × 64 que cobre a planta cheia, de 8 giros a 55° acima do horizonte (o zoom aberto)
 * e a 20° (de lado). Devolve a parte da grade coberta e a cor e o tingido médios do que ficou à vista.
 */
const GRID = 64;
const VIEWS = { top: 55, side: 20 } as const;
function view(g0: THREE.BufferGeometry, ref: THREE.Box3, deg: number) {
  const g = g0.index ? g0.toNonIndexed() : g0;
  const p = g.attributes.position, c = g.attributes.color, t = g.attributes.tint;
  let filled = 0;
  const sum = [0, 0, 0, 0];
  for (let k = 0; k < 8; k++) {
    const e = (deg * Math.PI) / 180, a = (k / 8) * Math.PI * 2 + 0.3;
    const v = new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
    const right = new THREE.Vector3(0, 1, 0).cross(v).normalize(), up = v.clone().cross(right);
    // A grade cobre a caixa da planta cheia vista desta direção (a mesma para as duas versões).
    let u0 = Infinity, u1 = -Infinity, w0 = Infinity, w1 = -Infinity;
    for (const x of [ref.min.x, ref.max.x]) for (const y of [ref.min.y, ref.max.y]) for (const z of [ref.min.z, ref.max.z]) {
      const q = new THREE.Vector3(x, y, z);
      u0 = Math.min(u0, q.dot(right));
      u1 = Math.max(u1, q.dot(right));
      w0 = Math.min(w0, q.dot(up));
      w1 = Math.max(w1, q.dot(up));
    }
    const depth = new Float32Array(GRID * GRID).fill(-Infinity), pix = new Float32Array(GRID * GRID * 4);
    const P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < p.count; i += 3) {
      const sx: number[] = [], sy: number[] = [], sz: number[] = [];
      for (let j = 0; j < 3; j++) {
        P[j].fromBufferAttribute(p, i + j);
        sx.push(((P[j].dot(right) - u0) / (u1 - u0)) * GRID);
        sy.push(((P[j].dot(up) - w0) / (w1 - w0)) * GRID);
        sz.push(P[j].dot(v));
      }
      const den = (sy[1] - sy[2]) * (sx[0] - sx[2]) + (sx[2] - sx[1]) * (sy[0] - sy[2]);
      if (Math.abs(den) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(...sx))), x1 = Math.min(GRID - 1, Math.ceil(Math.max(...sx)));
      const y0 = Math.max(0, Math.floor(Math.min(...sy))), y1 = Math.min(GRID - 1, Math.ceil(Math.max(...sy)));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5;
          const b0 = ((sy[1] - sy[2]) * (px - sx[2]) + (sx[2] - sx[1]) * (py - sy[2])) / den;
          const b1 = ((sy[2] - sy[0]) * (px - sx[2]) + (sx[0] - sx[2]) * (py - sy[2])) / den;
          const b2 = 1 - b0 - b1;
          if (b0 < 0 || b1 < 0 || b2 < 0) continue;
          const d = b0 * sz[0] + b1 * sz[1] + b2 * sz[2], at = y * GRID + x;
          if (d <= depth[at]) continue;
          depth[at] = d;
          const bs = [b0, b1, b2];
          pix[at * 4] = bs.reduce((s2, b, j) => s2 + b * c.getX(i + j), 0);
          pix[at * 4 + 1] = bs.reduce((s2, b, j) => s2 + b * c.getY(i + j), 0);
          pix[at * 4 + 2] = bs.reduce((s2, b, j) => s2 + b * c.getZ(i + j), 0);
          pix[at * 4 + 3] = bs.reduce((s2, b, j) => s2 + b * t.getX(i + j), 0);
        }
    }
    for (let at = 0; at < GRID * GRID; at++) {
      if (depth[at] === -Infinity) continue;
      filled++;
      for (let j = 0; j < 4; j++) sum[j] += pix[at * 4 + j];
    }
  }
  return { cover: filled / (8 * GRID * GRID), rgb: [sum[0] / filled, sum[1] / filled, sum[2] / filled], tint: sum[3] / filled };
}
const rgbGap = (x: number[], y: number[]) => Math.max(...x.map((v, i) => Math.abs(v - y[i])));

const lib = new Lib();
const seen = new Set<string>();
let checked = 0, mids = 0;
for (const theme of THEMES) {
  lib.applyTheme(theme);
  for (const c of theme.crops) {
    const key = `crop:${c.style}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const full = lib.geo(key)!, far = lib.farGeo(key);
    const name = `${theme.id} ${key}`;
    // O gelo do Inverno é chato (discos e rachaduras) e não tem versão leve; as outras culturas acima de 24 triângulos têm.
    if (c.style === 'icefield') {
      ok(!far, `${name}: o gelo não deveria ter versão leve`);
      continue;
    }
    if (!far) {
      ok(tris(full) <= 24, `${name}: ${tris(full)} triângulos e sem versão leve de longe`);
      continue;
    }
    checked++;
    const tf = tris(full), tl = tris(far);
    ok(tl <= tf * 0.75 && tl <= 60, `${name}: a versão leve tem ${tl} triângulos (a cheia, ${tf}): teto de 75% e de 60`);
    // Mesmos atributos e tamanhos: o lote troca de geometria sem trocar de programa de shader.
    const attrs = (g: THREE.BufferGeometry) => Object.entries(g.attributes).map(([k, v]) => `${k}:${v.itemSize}`).sort().join(',');
    ok(attrs(far) === attrs(full), `${name}: atributos ${attrs(far)} ≠ ${attrs(full)}`);
    // Quase a mesma altura e o mesmo pé: a troca no zoom aberto não pode mudar o tamanho da plantação. A folga para mais é a das
    // pontas do octaedro, que precisa passar um pouco da esfera para cobrir o mesmo chão (a cobertura é conferida abaixo).
    const bf = box(full), bl = box(far);
    const hf = bf.max.y - bf.min.y, hl = bl.max.y - bl.min.y;
    ok(hl >= hf * 0.8 && hl <= hf * 1.2, `${name}: altura ${hl.toFixed(3)} contra ${hf.toFixed(3)}`);
    for (const ax of ['x', 'z'] as const) {
      const wf = bf.max[ax] - bf.min[ax], wl = bl.max[ax] - bl.min[ax];
      ok(wl >= wf * 0.6 && wl <= wf * 1.4, `${name}: largura em ${ax} ${wl.toFixed(3)} contra ${wf.toFixed(3)}`);
    }
    // Do alto (o zoom aberto) e de lado: a parte da vista coberta pela planta, a cor média e a parte tingida pela cor da fileira.
    const out: string[] = [];
    for (const [k, deg] of Object.entries(VIEWS)) {
      const vf = view(full, bf, deg), vl = view(far, bf, deg);
      const side = k === 'top' ? 'do alto' : 'de lado';
      const cov = vl.cover / vf.cover;
      ok(cov >= 0.8 && cov <= 1.3, `${name}: cobre ${(cov * 100).toFixed(0)}% do que a planta cheia cobre, vista ${side}`);
      ok(rgbGap(vl.rgb, vf.rgb) <= 0.08, `${name}: cor vista ${side} ${vl.rgb.map((x) => x.toFixed(2))} contra ${vf.rgb.map((x) => x.toFixed(2))}`);
      ok(Math.abs(vl.tint - vf.tint) <= 0.12, `${name}: tingido visto ${side} ${vl.tint.toFixed(2)} contra ${vf.tint.toFixed(2)}`);
      out.push(`${k} ${(cov * 100).toFixed(0)}% cor ${rgbGap(vl.rgb, vf.rgb).toFixed(2)} tinta ${vf.tint.toFixed(2)}→${vl.tint.toFixed(2)}`);
    }
    if (process.env.VERBOSE) console.log(name.padEnd(34), `${tf} → ${tl}`, out.join(' | '));
    // A forma do meio (a da vista de jogo): menos faces, mas ninguém pode notar a troca. As folgas são bem mais curtas que as de longe.
    const mid = lib.midGeo(key);
    if (!mid) continue;
    mids++;
    ok(tris(mid) <= tf * 0.55, `${name}: a forma do meio tem ${tris(mid)} triângulos (a cheia, ${tf}): teto de 55%`);
    ok(attrs(mid) === attrs(full), `${name}: atributos da forma do meio ${attrs(mid)} ≠ ${attrs(full)}`);
    const bm = box(mid), hm = (bm.max.y - bm.min.y) / hf;
    ok(hm >= 0.88 && hm <= 1.08, `${name}: a forma do meio tem ${(hm * 100).toFixed(0)}% da altura`);
    for (const [k, deg] of Object.entries(VIEWS)) {
      const vf = view(full, bf, deg), vm = view(mid, bf, deg), cov = vm.cover / vf.cover;
      if (process.env.VERBOSE) console.log(`  meio ${k}: ${tris(mid)} triângulos, cobre ${(cov * 100).toFixed(0)}%, cor ${rgbGap(vm.rgb, vf.rgb).toFixed(3)}, tinta ${(vm.tint - vf.tint).toFixed(3)}`);
      ok(cov >= 0.92 && cov <= 1.08, `${name}: a forma do meio cobre ${(cov * 100).toFixed(0)}% do que a cheia cobre (${k})`);
      ok(rgbGap(vm.rgb, vf.rgb) <= 0.04, `${name}: cor da forma do meio (${k}) ${vm.rgb.map((x) => x.toFixed(2))} contra ${vf.rgb.map((x) => x.toFixed(2))}`);
      ok(Math.abs(vm.tint - vf.tint) <= 0.05, `${name}: tingido da forma do meio (${k}) ${vm.tint.toFixed(2)} contra ${vf.tint.toFixed(2)}`);
    }
  }
}
ok(mids >= 5, `só ${mids} culturas com a forma do meio (os três cereais, a lavanda e a tulipa)`);
ok(checked >= 15, `só ${checked} culturas com versão leve (esperado: quase todas)`);
console.log(fails ? `plantação leve de longe: ${fails} falha(s)` : `plantação leve de longe: ${checked} culturas ok`);
process.exit(fails ? 1 : 0);
