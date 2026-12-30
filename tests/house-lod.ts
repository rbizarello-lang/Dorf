// Casas de perto e de longe (A8 da direção de arte, `render/lib.ts`). Para cada tema e era, monta as casas e confere:
//   1. a casa leve de longe (`lodGeo(k, 2)`) tem a mesma silhueta da de perto (caixa envolvente igual) e as mesmas janelas acesas
//      (a área que brilha à noite é a mesma), e custa bem menos triângulos;
//   2. a casa de perto, com o peitoril e a sombra da verga, não passa do orçamento: a média de hoje (18/12/2026) mais 3%;
//   3. nenhuma das duas guarda triângulo escondido: fundo apoiado no chão ou face dentro do corpo fechado (conta refeita aqui).
import * as THREE from 'three/webgpu';
import { cullHidden, Lib } from '../src/render/lib';
import { housesAtEra } from '../src/themes/progress';
import { THEMES } from '../src/themes/themes';

/**
 * Média de triângulos por casa (parede + telhado, eras 1 a 3, os nove temas) antes da A8, em 18/12/2026, e a folga pedida. A folga
 * passou de 1,03 para 1,05 em 21/12/2026: quatro temas (Inverno, Provença, Nova Inglaterra e Capadócia) ganharam arquitetura própria a
 * pedido do Roger, cada um com o custo de 300 peças abaixo dos 10% de triângulos e de chamadas, e a média de todos passou de 284,2.
 * E para 1,06 em 30/12/2026: as casas escavadas da Capadócia ganharam janelas, porta e pombal nas costas, que eram rocha lisa; a média
 * foi de 289,0 para 292,2.
 */
const NEAR_BEFORE = 275.9, NEAR_SLACK = 1.06;
/** A casa leve tem de sair ao menos 20% mais barata, na média. */
const FAR_MAX = 0.8;
/** Folga da silhueta na planta: o peitoril de perto sai 6,5 milésimos da parede (vezes a escala da era). Na altura, nenhuma. */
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
/** Pares de triângulos (alinhados de 6 em 6 vértices, como o lib os tira) deitados no chão e voltados para baixo: o fundo que sai. */
function groundPairs(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  const down = (i: number) => {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    return u.subVectors(b, a).cross(v.subVectors(c, a)).normalize().y < -0.9 && Math.max(a.y, b.y, c.y) < 1e-3;
  };
  let n = 0;
  for (let i = 0; i + 5 < p.count; i += 6) if (down(i) && down(i + 3)) n++;
  return n;
}

// 3. A regra do corte numa casa montada à mão, com a resposta contada aqui: corpo 0,1 × 0,1 × 0,1 em duas partes (a base de pedra
//    até 0,04 e a parede em cima, como `HouseKind.base`); um cunhal de 0,01 no canto (+x, +z), metade dentro do corpo; uma cinta de
//    0,004 de altura que passa 0,002 da parede em volta; uma caixa solta fora.
{
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z).toNonIndexed();
  const parts = [box(0.1, 0.04, 0.1, 0, 0, 0), box(0.1, 0.06, 0.1, 0, 0.04, 0), box(0.01, 0.1, 0.01, 0.05, 0, 0.05), box(0.104, 0.004, 0.104, 0, 0.05, 0), box(0.02, 0.02, 0.02, 0.2, 0, 0)];
  const merged = new THREE.BufferGeometry();
  const all = parts.flatMap((g) => [...(g.attributes.position.array as Float32Array)]);
  merged.setAttribute('position', new THREE.BufferAttribute(new Float32Array(all), 3));
  merged.computeVertexNormals();
  const n0 = merged.attributes.position.count / 3;
  const out = cullHidden(merged, [[0, 0.1, 0.1, 0.1]]);
  const removed = n0 - out.attributes.position.count / 3;
  // Saem 5 faces: o fundo da base, do cunhal e da caixa solta (no chão) e a emenda entre a base e a parede (o topo de uma e o fundo
  // da outra, inteiras dentro do corpo). Ficam as faces de fora, as do cunhal voltadas para dentro (a ponta delas passa da fachada
  // vizinha e aparece) e as seis da cinta (a borda de fora passa da parede).
  ok(removed === 10, `casa montada à mão: o corte tirou ${removed} triângulos, a conta dá 10 (5 faces)`);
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
        ok(bn.min.distanceTo(bf.min) < SILHOUETTE && bn.max.distanceTo(bf.max) < SILHOUETTE && Math.abs(bn.min.y - bf.min.y) < 1e-4 && Math.abs(bn.max.y - bf.max.y) < 1e-4, `${theme.id} era ${era} ${key}: a silhueta de longe mudou (${bn.min.toArray().map((v) => v.toFixed(3))} ${bn.max.toArray().map((v) => v.toFixed(3))} → ${bf.min.toArray().map((v) => v.toFixed(3))} ${bf.max.toArray().map((v) => v.toFixed(3))})`);
        const ln = litArea(n), lf = litArea(f);
        ok(Math.abs(ln - lf) <= 1e-6 + ln * 1e-3, `${theme.id} era ${era} ${key}: janelas acesas de perto ${ln.toExponential(3)} e de longe ${lf.toExponential(3)}`);
        if (part === 'wall') {
          for (const [g, lod] of [[n, 'perto'], [f, 'longe']] as const) {
            const hid = groundPairs(g);
            ok(hid === 0, `${theme.id} era ${era} ${key} (${lod}): ${hid} pares de triângulos no chão voltados para baixo`);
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
