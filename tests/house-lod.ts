// Casas de perto e de longe (A8 da direção de arte, `render/lib.ts`). Para cada tema e era, monta as casas e confere:
//   1. a casa leve de longe (`lodGeo(k, 2)`) tem a mesma silhueta da de perto (caixa envolvente igual) e as mesmas janelas acesas
//      (a área que brilha à noite é a mesma), e custa bem menos triângulos;
//   2. a casa de perto, com o peitoril e a sombra da verga, não passa do orçamento: a média de hoje (18/12/2026) mais 3%;
//   3. nenhuma das duas guarda triângulo escondido: fundo apoiado no chão ou face dentro do corpo fechado (conta refeita aqui).
import * as THREE from 'three/webgpu';
import { BODY, Lib } from '../src/render/lib';
import { housesAtEra } from '../src/themes/progress';
import { THEMES } from '../src/themes/themes';

/** Média de triângulos por casa (parede + telhado, eras 1 a 3, os nove temas) antes da A8, em 18/12/2026, e a folga pedida. */
const NEAR_BEFORE = 275.9, NEAR_SLACK = 1.03;
/** A casa leve tem de sair ao menos 20% mais barata, na média. */
const FAR_MAX = 0.8;
/** Folga da silhueta: o peitoril de perto sai 6,5 milésimos da parede (vezes a escala da era). */
const SILHOUETTE = 0.009;

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    if (fails <= 20) console.error('FALHOU:', msg);
  }
};
const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const box = (g: THREE.BufferGeometry) => (g.computeBoundingBox(), g.boundingBox!.clone());
/** Área dos triângulos de brilho cheio (as janelas que acendem). */
function litArea(g: THREE.BufferGeometry) {
  const p = g.attributes.position, glow = g.attributes.glow;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let s = 0;
  for (let i = 0; i < p.count; i += 3) {
    if (glow.getX(i) < 0.9) continue;
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    s += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  return s;
}
/**
 * Pares de triângulos (alinhados de 6 em 6 vértices, como o lib os tira) que a vista não alcança, contados à parte da conta do lib:
 * fundo apoiado no chão ou centro dentro do corpo de caixa.
 */
function hidden(g: THREE.BufferGeometry, w: number, h: number, d: number) {
  const p = g.attributes.position;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  const hid = (i: number) => {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const ny = u.subVectors(b, a).cross(v.subVectors(c, a)).normalize().y;
    if (ny < -0.9 && Math.max(a.y, b.y, c.y) < 1e-3) return true;
    const mx = (a.x + b.x + c.x) / 3, my = (a.y + b.y + c.y) / 3, mz = (a.z + b.z + c.z) / 3;
    return Math.abs(mx) < w / 2 - 1e-3 && my > 1e-3 && my < h - 1e-3 && Math.abs(mz) < d / 2 - 1e-3;
  };
  let n = 0;
  for (let i = 0; i + 5 < p.count; i += 6) if (hid(i) && hid(i + 3)) n++;
  return n;
}

const lib = new Lib();
let near = 0, far = 0, houses = 0;
for (const theme of THEMES) {
  lib.applyTheme(theme);
  let tn = 0, tf = 0;
  for (let era = 0; era < 4; era++) {
    lib.setEra(era);
    housesAtEra(theme, era).forEach((k, i) => {
      for (const part of ['wall', 'roof'] as const) {
        const key = `${part}:${i}`, n = lib.lodGeo(key, 1)!, f = lib.lodGeo(key, 2)!;
        ok(!!n && !!f && n !== f, `${theme.id} era ${era} ${key}: sem casa leve de longe`);
        if (!n || !f) continue;
        const bn = box(n), bf = box(f);
        ok(bn.min.distanceTo(bf.min) < SILHOUETTE && bn.max.distanceTo(bf.max) < SILHOUETTE, `${theme.id} era ${era} ${key}: a silhueta de longe mudou (${bn.min.toArray().map((v) => v.toFixed(3))} ${bn.max.toArray().map((v) => v.toFixed(3))} → ${bf.min.toArray().map((v) => v.toFixed(3))} ${bf.max.toArray().map((v) => v.toFixed(3))})`);
        const ln = litArea(n), lf = litArea(f);
        ok(Math.abs(ln - lf) <= 1e-6 + ln * 1e-3, `${theme.id} era ${era} ${key}: janelas acesas de perto ${ln.toExponential(3)} e de longe ${lf.toExponential(3)}`);
        if (part === 'wall' && k.body !== 'round') {
          const s = k.scale ?? 1, { w, h, d } = BODY[k.body];
          for (const [g, lod] of [[n, 'perto'], [f, 'longe']] as const) {
            const g1 = g.clone().scale(1 / s, 1 / s, 1 / s);
            const hid = k.body === 'annex' ? 0 : hidden(g1, w, h, d);
            ok(hid === 0, `${theme.id} era ${era} ${key} (${lod}): ${hid} triângulos escondidos`);
          }
        }
        if (era > 0) (tn += tris(n)), (tf += tris(f));
      }
    });
    if (era > 0) houses += housesAtEra(theme, era).length;
  }
  ok(tf < tn, `${theme.id}: a casa leve não ficou mais barata (${tf} × ${tn})`);
  near += tn;
  far += tf;
}
const mn = near / houses, mf = far / houses;
console.log(`Casas: ${houses} (eras 1 a 3). Triângulos por casa: de perto ${mn.toFixed(1)} (antes da A8 ${NEAR_BEFORE}, teto ${(NEAR_BEFORE * NEAR_SLACK).toFixed(1)}), de longe ${mf.toFixed(1)} (${((mf / mn - 1) * 100).toFixed(1)}%)`);
ok(mn <= NEAR_BEFORE * NEAR_SLACK, `de perto ${mn.toFixed(1)} triângulos por casa, acima do teto ${(NEAR_BEFORE * NEAR_SLACK).toFixed(1)}`);
ok(mf <= mn * FAR_MAX, `de longe ${mf.toFixed(1)} triângulos por casa, acima de ${FAR_MAX} × ${mn.toFixed(1)}`);
if (fails) {
  console.log(`${fails} falha(s)`);
  process.exit(1);
}
