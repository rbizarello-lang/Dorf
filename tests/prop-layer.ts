// Malha de enfeites da região (src/render/propLayer.ts) em Node, sem GPU. Desde o ponto 5 da auditoria (dezembro de 2026) os
// vértices vão em 28 bytes (posição em float32, cor e `tint`, cor da instância e `glow` em 16 bits normalizados), as faixas nascem do
// tamanho exato, a sobra é repartida e as faixas são juntadas no começo do buffer quando as sobras crescem. Aqui uma sequência
// longa de peças que ganham, perdem e trocam enfeites (como a Paisagem viva e as Encostas fazem) é conferida, depois de cada
// passo, contra uma conta escrita no teste: o que cada peça tem no buffer, nada fora das faixas vivas, faixas sem sobreposição,
// sobras dentro do limite, nenhuma cor cortada e o buffer final perto do que está em uso. No fim, uma camada nova com o mesmo
// conteúdo tem de dar, peça por peça, exatamente os mesmos vértices.
import * as THREE from 'three/webgpu';
import { PROP_COLOR_RANGE, PropLayer, type PropItem } from '../src/render/propLayer';

let failed = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed++;
    if (failed <= 12) console.error('FALHOU:', msg);
  }
};

function mulberry(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry(20261211);

// Kits de teste: triângulos soltos, alguns virados para baixo (ficam de fora da malha), cor até 1,12 (há kit assim no jogo).
function kit(tris: number): THREE.BufferGeometry {
  const n = tris * 3;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), tint = new Float32Array(n), glow = new Float32Array(n);
  for (let t = 0; t < tris; t++) {
    const down = rnd() < 0.2;
    const tv = rnd() < 0.5 ? 1 : rnd() < 0.5 ? 0 : 0.5, gv = rnd() < 0.15 ? 1 : 0;
    for (let k = 0; k < 3; k++) {
      const i = t * 3 + k;
      pos[i * 3] = rnd() * 0.1 - 0.05;
      pos[i * 3 + 1] = rnd() * 0.06;
      pos[i * 3 + 2] = rnd() * 0.1 - 0.05;
      nor[i * 3 + 1] = down ? -1 : 1;
      for (let c = 0; c < 3; c++) col[i * 3 + c] = rnd() * 1.12;
      tint[i] = tv;
      glow[i] = gv;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 1));
  g.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  return g;
}
const KITS = [kit(4), kit(12), kit(30), kit(70), kit(150), kit(9)];

function item(): PropItem {
  const k = Math.floor(rnd() * KITS.length);
  const s = 0.6 + rnd() * 0.8;
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(rnd() * 12, rnd() * 0.4, rnd() * 12),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2),
    new THREE.Vector3(s, s * (0.8 + rnd() * 0.4), s),
  );
  return { key: `prop:k${k}`, geo: KITS[k], m, color: new THREE.Color(rnd() * 1.06, rnd() * 1.06, rnd() * 1.06) };
}

// A conta do teste: os vértices que a peça tem de ter, na ordem, com a posição no mundo e as cores como o material as lê.
const FOOT_AO = 0.7, FOOT_H = 0.022;
const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function expected(items: PropItem[]): number[][] {
  const out: number[][] = [];
  for (const it of items) {
    const P = it.geo.getAttribute('position'), N = it.geo.getAttribute('normal'), C = it.geo.getAttribute('color');
    const T = it.geo.getAttribute('tint'), G = it.geo.getAttribute('glow');
    const e = it.m.elements, sy = Math.hypot(e[4], e[5], e[6]);
    for (let t = 0; t + 2 < P.count; t += 3) {
      if (N.getY(t) < -0.95 && N.getY(t + 1) < -0.95 && N.getY(t + 2) < -0.95) continue;
      for (let i = t; i < t + 3; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        const ao = FOOT_AO + (1 - FOOT_AO) * smooth(y * sy, 0, FOOT_H * sy);
        out.push([
          e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14],
          C.getX(i) * ao, C.getY(i) * ao, C.getZ(i) * ao, T.getX(i), it.color.r, it.color.g, it.color.b, G.getX(i),
        ]);
      }
    }
  }
  return out;
}

interface Inside {
  used: number;
  cap: number;
  pos: Float32Array;
  col: Uint16Array;
  ic: Uint16Array;
  segs: Map<number, { start: number; cap: number; count: number }>;
  holes: { start: number; cap: number }[];
  holed: number;
  clipped: number;
}
const inside = (l: PropLayer) => l as unknown as Inside;
const R = PROP_COLOR_RANGE;
/** O que a camada guarda para a peça, decodificado como o material lê. */
function stored(l: PropLayer, owner: number): number[][] {
  const s = inside(l), sg = s.segs.get(owner);
  if (!sg) return [];
  const out: number[][] = [];
  for (let v = sg.start; v < sg.start + sg.count; v++) {
    const c = (k: number) => (s.col[v * 4 + k] / 65535) * (k < 3 ? R : 1), i = (k: number) => (s.ic[v * 4 + k] / 65535) * (k < 3 ? R : 1);
    out.push([s.pos[v * 3], s.pos[v * 3 + 1], s.pos[v * 3 + 2], c(0), c(1), c(2), c(3), i(0), i(1), i(2), i(3)]);
  }
  return out;
}

const parent = new THREE.Object3D();
const mat = new THREE.MeshBasicNodeMaterial();
const layer = new PropLayer(mat, parent);
const OWNERS = 48;
const content = new Map<number, PropItem[]>();
let worstHoled = 0, ops = 0;
const STEP_COL = R / 65535 + 1e-9;

function audit(tag: string) {
  const s = inside(layer);
  const g = layer.mesh.geometry;
  check(g.drawRange.start === 0 && g.drawRange.count === s.used, `${tag}: a faixa desenhada (${g.drawRange.count}) não é o que está em uso (${s.used})`);
  check(s.used <= s.cap && s.pos.length === s.cap * 3 && s.col.length === s.cap * 4 && s.ic.length === s.cap * 4, `${tag}: buffers de tamanho errado`);
  check(parent.children.length === 1 && parent.children[0] === layer.mesh, `${tag}: a camada deixou ${parent.children.length} malhas na cena`);
  // Faixas vivas e sobras: dentro do que está em uso e sem sobreposição.
  const spans: [number, number, string][] = [];
  for (const [o, sg] of s.segs) {
    check(sg.count <= sg.cap, `${tag}: peça ${o} com ${sg.count} vértices numa faixa de ${sg.cap}`);
    spans.push([sg.start, sg.start + sg.cap, `peça ${o}`]);
  }
  let holed = 0;
  for (const h of s.holes) {
    holed += h.cap;
    spans.push([h.start, h.start + h.cap, 'sobra']);
  }
  check(holed === s.holed, `${tag}: soma das sobras ${holed}, a camada diz ${s.holed}`);
  spans.sort((a, b) => a[0] - b[0]);
  for (let k = 0; k < spans.length; k++) {
    check(spans[k][0] >= 0 && spans[k][1] <= s.used, `${tag}: ${spans[k][2]} fora do que está em uso`);
    if (k) check(spans[k][0] >= spans[k - 1][1], `${tag}: ${spans[k - 1][2]} e ${spans[k][2]} se sobrepõem`);
  }
  // Sobras dentro do limite (as faixas são juntadas acima de 20% do que está em uso ou de 2048 vértices).
  check(s.holed <= Math.max(2048, s.used * 0.2), `${tag}: sobras de ${s.holed} vértices com ${s.used} em uso`);
  worstHoled = Math.max(worstHoled, s.holed);
  // Fora das faixas vivas, nenhum triângulo com área: a posição é zero até o fim do buffer.
  const live = new Uint8Array(s.cap);
  for (const sg of s.segs.values()) live.fill(1, sg.start, sg.start + sg.count);
  let stray = 0;
  for (let v = 0; v < s.cap; v++) if (!live[v] && (s.pos[v * 3] || s.pos[v * 3 + 1] || s.pos[v * 3 + 2])) stray++;
  check(stray === 0, `${tag}: ${stray} vértices com posição fora das faixas vivas`);
  // O conteúdo de cada peça, contra a conta do teste.
  for (let o = 0; o < OWNERS; o++) {
    const want = expected(content.get(o) ?? []), got = stored(layer, o);
    if (!want.length) {
      check(!s.segs.has(o), `${tag}: peça ${o} sem enfeite ainda tem faixa`);
      continue;
    }
    check(got.length === want.length, `${tag}: peça ${o} com ${got.length} vértices, esperados ${want.length}`);
    let bad = 0;
    for (let v = 0; v < Math.min(got.length, want.length); v++)
      for (let k = 0; k < 11; k++) {
        const tol = k < 3 ? 1e-5 * (1 + Math.abs(want[v][k])) : STEP_COL;
        if (Math.abs(got[v][k] - want[v][k]) > tol) bad++;
      }
    check(bad === 0, `${tag}: peça ${o} com ${bad} valores diferentes da conta`);
  }
  check(s.clipped === 0, `${tag}: ${s.clipped} cores cortadas pelos 16 bits`);
}

// Formato: só posição (float32 × 3), cor e cor da instância (16 bits normalizados × 4); sem normal, `tint` e `glow` soltos.
{
  layer.set(999, [item()]);
  const g = layer.mesh.geometry, P = g.getAttribute('position') as THREE.BufferAttribute, C = g.getAttribute('color') as THREE.BufferAttribute, I = g.getAttribute('iColor') as THREE.BufferAttribute;
  check(P.array instanceof Float32Array && P.itemSize === 3, 'a posição não é float32 × 3');
  check(C.array instanceof Uint16Array && C.itemSize === 4 && C.normalized, 'a cor não é 16 bits normalizados × 4');
  check(I.array instanceof Uint16Array && I.itemSize === 4 && I.normalized, 'a cor da instância não é 16 bits normalizados × 4');
  check(Object.keys(g.attributes).sort().join() === 'color,iColor,position', `atributos a mais: ${Object.keys(g.attributes).join()}`);
  check(layer.stats.bytes === layer.stats.cap * 28, `${layer.stats.bytes / layer.stats.cap} bytes por vértice, esperados 28`);
  layer.set(999, []);
  check(!inside(layer).segs.has(999) && inside(layer).used === 0, 'a peça que ficou sem enfeite não devolveu a faixa');
}

// A partida: a maioria das peças ganha enfeites aos poucos (a camada sobe), algumas são refeitas com outro conjunto e umas ficam
// vazias; de tempos em tempos, uma leva de peças novas na fronteira.
for (let round = 0; round < 1600; round++) {
  const o = Math.floor(rnd() * OWNERS);
  const cur = content.get(o) ?? [];
  const r = rnd();
  let next: PropItem[];
  if (r < 0.55) next = [...cur, ...Array.from({ length: 1 + Math.floor(rnd() * 3) }, item)];
  else if (r < 0.8) next = Array.from({ length: Math.floor(rnd() * 8) }, item);
  else if (r < 0.9) next = cur.slice(0, Math.floor(cur.length / 2));
  else next = [];
  if (next.length > 14) next = next.slice(next.length - 14);
  content.set(o, next);
  layer.set(o, next);
  ops++;
  if (round % 7 === 0 || round > 1580) audit(`passo ${round}`);
}
audit('fim');

// Uma camada nova com o mesmo conteúdo dá os mesmos vértices, peça por peça (a reconstrução bate com a cena incremental).
const fresh = new PropLayer(mat, new THREE.Object3D());
for (let o = 0; o < OWNERS; o++) if (content.get(o)?.length) fresh.set(o, content.get(o)!);
let same = true;
for (let o = 0; o < OWNERS; o++) {
  const a = stored(layer, o), b = stored(fresh, o);
  if (a.length !== b.length || a.some((row, v) => row.some((x, k) => x !== b[v][k]))) same = false;
  check(JSON.stringify(layer.digest(o)) === JSON.stringify(fresh.digest(o)), `peça ${o}: o registro dos enfeites difere da camada nova`);
}
check(same, 'a camada que passou por muitas trocas guarda vértices diferentes de uma camada nova com o mesmo conteúdo');

// Memória: mesmo depois de muitas trocas, o buffer não passa de 1,5 vez o que está vivo, mais a capacidade inicial.
const st = layer.stats, live = st.tris * 3;
check(st.cap <= live * 1.5 + 4096, `buffer de ${st.cap} vértices para ${live} vivos`);
console.log(
  `malha de enfeites: ${ops} trocas em ${OWNERS} peças; ${live} vértices vivos, ${st.used} em uso, ${st.cap} de capacidade ` +
    `(${(st.cap / Math.max(1, live)).toFixed(2)}×, ${(st.bytes / 1e6).toFixed(2)} MB), pior sobra ${worstHoled}, ${st.compactions} junções`,
);
if (failed) {
  console.error(`${failed} falha(s)`);
  process.exit(1);
}
