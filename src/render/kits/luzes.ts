import * as THREE from 'three/webgpu';
import { box, jitter, kit, strut, type Part } from '../lib';
import { curve, lathe, sculpt, tube, type SPart, type V3 } from './escultura';
import type { Prims } from './inverno';
import type { StreetLight } from '../../themes/types';

// Luz de rua de cada tema (estudo da luz, onda 2, `Theme.streetLight`): o lampião, o braseiro ou a tocha do lugar. Seguem o
// contrato dos kits de lib.ts: cor por vértice, `tint` (1 = a cor da instância tinge a parte: o corpo de madeira, pedra ou
// rocha) e `glow` (1 = acende com a noite e ganha a poça de luz no chão, `LAMPS` em lib.ts). Pé na origem, a frente em +z (o
// lado da rua) e já no tamanho do mundo: de 0,13 a 0,17 de altura, pouco mais de duas pessoas, abaixo do beiral das casas.
// São enfeites parados (`prop:luz`), desenhados na malha da região: as formas são torneadas e curvas, mas o material é o de
// faces planas dos enfeites, e o peso fica abaixo de 180 triângulos (`tests/luzes.ts`).

const IRON = '#2b2a2c';
const GLASS = '#ffd98a';
const FLAME = '#ffb45a';
const CORE = '#ffe6a8';
const STONE = '#a9a397';

/** Tronco de pirâmide de quatro faces viradas para os eixos, com a base em `y`: `w0` embaixo, `w1` em cima (larguras inteiras). */
const frustum = (w0: number, w1: number, h: number, y: number, x = 0, z = 0, seg = 4, open = false) =>
  new THREE.CylinderGeometry(w1 / (2 * Math.cos(Math.PI / seg)), w0 / (2 * Math.cos(Math.PI / seg)), h, seg, 1, open).rotateY(Math.PI / seg).translate(x, y + h / 2, z);

/** Os quatro montantes de ferro de uma lanterna de vidros, de `w0` embaixo a `w1` em cima: uma fita em cada quina, virada para fora. */
const mullions = (parts: Part[], w0: number, w1: number, h: number, y: number, x = 0, z = 0, color = IRON) => {
  const v: number[] = [], hw = 0.0019, out = 0.0006;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    // A fita atravessa a quina: `p` é a direção dela no plano, perpendicular à diagonal.
    const px = (-sz * hw) / Math.SQRT2, pz = (sx * hw) / Math.SQRT2, ox = (sx * out) / Math.SQRT2, oz = (sz * out) / Math.SQRT2;
    const b: V3 = [x + (sx * w0) / 2 + ox, y, z + (sz * w0) / 2 + oz], t: V3 = [x + (sx * w1) / 2 + ox, y + h, z + (sz * w1) / 2 + oz];
    const q: V3[] = [[b[0] - px, b[1], b[2] - pz], [b[0] + px, b[1], b[2] + pz], [t[0] + px, t[1], t[2] + pz], [t[0] - px, t[1], t[2] - pz]];
    // A ordem dos vértices que deixa a face para fora depende da quina.
    const tris = sx * sz > 0 ? [q[0], q[2], q[1], q[0], q[3], q[2]] : [q[0], q[1], q[2], q[0], q[2], q[3]];
    for (const c of tris) v.push(...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  parts.push({ geo: g, color });
};

/**
 * Chama parada da luz de rua, sobre a brasa (base em `y`): uma língua torta e duas menores, cada uma clara no pé, laranja no meio e vermelha na
 * ponta. A gota única de uma cor só lia como um losango de plástico.
 */
const flame = (parts: Part[], r: number, h: number, y: number, x = 0, z = 0) => {
  const tongue = (cx: number, cz: number, w: number, tall: number, lean: number, turn: number, seg: number, rings: [number, number, string][]) => {
    const c = Math.cos(turn), s = Math.sin(turn);
    const at = ([rad, t]: readonly [number, number, string], k: number): V3 => {
      const a = (k / seg) * Math.PI * 2 + turn, off = lean * t * t - Math.sin(t * 3.6) * w * 0.3;
      return [x + cx + Math.cos(a) * rad * w + c * off, y + t * tall, z + cz + Math.sin(a) * rad * w + s * off];
    };
    for (let i = 1; i < rings.length; i++) {
      const lo = rings[i - 1], up = rings[i], v: number[] = [];
      for (let k = 0; k < seg; k++) {
        v.push(...at(lo, k), ...at(up, k), ...at(lo, k + 1));
        if (up[0]) v.push(...at(lo, k + 1), ...at(up, k), ...at(up, k + 1));
      }
      parts.push({ geo: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), color: lo[2], glow: 1 });
    }
  };
  tongue(0, 0, r * 0.82, h * 1.18, r * 0.75, 0.7, 5, [[0.72, 0, CORE], [1, 0.24, FLAME], [0.62, 0.55, '#d8431a'], [0, 1, '']]);
  const low: [number, number, string][] = [[0.85, 0, FLAME], [0.95, 0.36, '#d8431a'], [0, 1, '']];
  tongue(r * 0.5, -r * 0.3, r * 0.5, h * 0.72, r * 0.7, -0.4, 3, low);
  tongue(-r * 0.48, r * 0.28, r * 0.46, h * 0.6, r * 0.7, 2.7, 3, low);
};

/** Anel aberto de ferro (aro do cesto, coroa da lanterna). */
const hoop = (r: number, h: number, seg: number, y: number, x = 0, z = 0) => new THREE.CylinderGeometry(r, r, h, seg, 1, true).translate(x, y + h / 2, z);

/** Luzes dos marcos e do Centro (braseiros do templo, lanternas do pagode, a janela das primeiras eras): `?luz=base`,
 * `?luz=diorama` e `?luzes=base` as tiram, para capturas antes e depois com o mesmo build. */
export let MARK_LIGHTS = true;
export const setMarkLightsBase = (on: boolean) => {
  MARK_LIGHTS = !on;
};

/** A luz de rua `style`. O corpo leva a cor da instância (`Theme.streetLight.color`). */
export function streetLightGeometry(style: StreetLight): THREE.BufferGeometry {
  const parts: Part[] = [];
  const body = (geo: THREE.BufferGeometry, y0: number, y1: number, lo = 0.8, hi = 1.06): Part => ({ geo, color: '#ffffff', tint: 1, grad: [lo, hi, y0, y1] });
  switch (style) {
    case 'lampiao': {
      // Amsterdã: poste de madeira que alarga no pé, a travessa onde o acendedor apoia a escada, a lanterna de quatro vidros mais
      // larga em cima e o capelo de folha com a chaminé.
      parts.push(body(lathe([[0.0125, 0], [0.0125, 0.005], [0.0074, 0.018], [0.0052, 0.105], [0.0082, 0.11], [0.0082, 0.113]], 6), 0, 0.113));
      parts.push({ geo: box(0.036, 0.0028, 0.0028, 0, 0.093, 0), color: IRON });
      parts.push({ geo: frustum(0.018, 0.03, 0.03, 0.113), color: GLASS, glow: 1 });
      mullions(parts, 0.019, 0.031, 0.03, 0.113);
      parts.push({ geo: lathe([[0.021, 0.143], [0.012, 0.153], [0.0045, 0.157], [0.0045, 0.164], [0, 0.169]], 6), color: IRON });
      break;
    }
    case 'braseiro': {
      // Nilo: tigela de barro sobre tripé de madeira, com a brasa e duas línguas de fogo.
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.5, c = Math.cos(a), s = Math.sin(a);
        parts.push(body(strut([c * 0.031, 0.002, s * 0.031], [c * 0.009, 0.066, s * 0.009], 0.0048), 0, 0.066));
      }
      parts.push({ geo: hoop(0.0185, 0.003, 6, 0.03), color: '#6a5238' });
      parts.push({ geo: lathe([[0.007, 0.056], [0.021, 0.062], [0.03, 0.075], [0.032, 0.084], [0.027, 0.084]], 7), color: '#9c5a3a', grad: [0.78, 1.08, 0.056, 0.084] });
      parts.push({ geo: new THREE.CircleGeometry(0.0265, 7).rotateX(-Math.PI / 2).translate(0, 0.0805, 0), color: '#e2641e', glow: 1 });
      flame(parts, 0.016, 0.036, 0.081);
      break;
    }
    case 'andon': {
      // Edo: o tsuji-andon da esquina. Pedra de assento, poste de cedro, a caixa de papel com a moldura de ripas e o telhadinho.
      parts.push({ geo: frustum(0.034, 0.028, 0.01, 0), color: STONE });
      parts.push(body(box(0.0115, 0.086, 0.0115, 0, 0.01, 0), 0.01, 0.096));
      parts.push({ geo: box(0.03, 0.037, 0.03, 0, 0.098, 0), color: '#fff0c8', glow: 1 });
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) parts.push(body(box(0.0042, 0.041, 0.0042, sx * 0.0152, 0.096, sz * 0.0152), 0.096, 0.137, 0.9, 1.02));
      for (const y of [0.0955, 0.1345]) parts.push(body(box(0.0365, 0.003, 0.0365, 0, y, 0), y, y + 0.003, 0.95, 1));
      parts.push({ geo: lathe([[0.041, 0.1375], [0.026, 0.1445], [0.012, 0.1535], [0.004, 0.1575], [0.004, 0.1615], [0, 0.164]], 4).rotateY(Math.PI / 4), color: '#3c4046', grad: [0.85, 1.1, 0.1375, 0.164] });
      break;
    }
    case 'braco': {
      // Minas: soco de pedra, poste fino de ferro, o braço em voluta com a mão-francesa e a lanterna sextavada pendurada sobre a rua.
      parts.push({ geo: frustum(0.026, 0.02, 0.013, 0), color: '#b9b2a2' });
      parts.push(body(lathe([[0.0068, 0.013], [0.0046, 0.03], [0.0042, 0.148], [0.0064, 0.153], [0, 0.166]], 5), 0.013, 0.166, 0.9, 1.1));
      parts.push(body(tube(curve([[0, 0.138, 0.002], [0, 0.159, 0.016], [0, 0.156, 0.034], [0, 0.143, 0.041]] as V3[], 5), 0.0026, 0.002, 3), 0.138, 0.16, 1, 1));
      parts.push(body(tube(curve([[0, 0.108, 0.003], [0, 0.126, 0.019], [0, 0.146, 0.022]] as V3[], 3), 0.0019, 0.0019, 3), 0.108, 0.146, 1, 1));
      parts.push({ geo: frustum(0.016, 0.025, 0.028, 0.108, 0, 0.041, 6, true), color: GLASS, glow: 1 });
      parts.push({ geo: lathe([[0.0165, 0.136], [0.006, 0.144], [0.003, 0.15]], 6, 0, 0.041), color: IRON });
      parts.push({ geo: lathe([[0, 0.101], [0.0095, 0.108]], 6, 0, 0.041), color: IRON });
      break;
    }
    case 'tocha': {
      // Norte: estaca alcatroada, cesto de ferro de cinco varas com o aro e a lenha em brasa.
      parts.push(body(lathe([[0.0085, 0], [0.0062, 0.02], [0.0056, 0.09]], 5), 0, 0.09));
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        parts.push({ geo: strut([c * 0.006, 0.086, s * 0.006], [c * 0.021, 0.122, s * 0.021], 0.003), color: IRON });
      }
      parts.push({ geo: hoop(0.022, 0.0045, 7, 0.119), color: IRON }, { geo: hoop(0.0135, 0.0035, 6, 0.1), color: IRON });
      parts.push({ geo: jitter(new THREE.IcosahedronGeometry(0.0125, 0), 0.002, 0x70c4a).translate(0, 0.108, 0), color: '#ff8a3a', glow: 1 });
      flame(parts, 0.015, 0.038, 0.112);
      break;
    }
    case 'alpina': {
      // Alpes: pedra de assento, poste de lariço, o braço com a mão-francesa, o telhadinho de tabuinhas e a lanterna de ferro pendurada.
      parts.push({ geo: frustum(0.03, 0.024, 0.01, 0), color: '#9a968e' });
      parts.push(body(box(0.0125, 0.122, 0.0125, 0, 0.01, 0), 0.01, 0.132));
      parts.push(body(box(0.0085, 0.0085, 0.052, 0, 0.117, 0.02), 0.117, 0.126, 0.95, 1));
      parts.push(body(strut([0, 0.086, 0.006], [0, 0.117, 0.036], 0.0062), 0.086, 0.117, 0.9, 1));
      for (const sd of [1, -1]) parts.push({ geo: new THREE.BoxGeometry(0.03, 0.0032, 0.068).rotateZ(-sd * 0.62).translate(sd * 0.0115, 0.1365, 0.018), color: '#4a3a2c' });
      parts.push({ geo: box(0.0016, 0.012, 0.0016, 0, 0.105, 0.037), color: IRON });
      parts.push({ geo: frustum(0.015, 0.018, 0.024, 0.079, 0, 0.037), color: GLASS, glow: 1 });
      mullions(parts, 0.016, 0.019, 0.024, 0.079, 0, 0.037);
      parts.push({ geo: frustum(0.024, 0.004, 0.009, 0.103, 0, 0.037), color: IRON }, { geo: box(0.019, 0.002, 0.019, 0, 0.077, 0.037), color: IRON });
      break;
    }
    case 'ferragem': {
      // Provença: pilar de calcário com capitel, o braço de ferro batido em voluta e a lanterna de quatro vidros mais larga em cima.
      parts.push(body(frustum(0.032, 0.027, 0.012, 0), 0, 0.012, 0.8, 0.92));
      parts.push(body(frustum(0.0245, 0.021, 0.096, 0.012), 0.012, 0.108));
      parts.push(body(frustum(0.027, 0.031, 0.008, 0.108), 0.108, 0.116, 1, 1.08));
      parts.push(body(new THREE.ConeGeometry(0.014, 0.012, 4).rotateY(Math.PI / 4).translate(0, 0.122, 0), 0.116, 0.128, 1, 1.08));
      parts.push({ geo: tube(curve([[0, 0.096, 0.011], [0, 0.128, 0.022], [0, 0.135, 0.04], [0, 0.124, 0.05]] as V3[], 5), 0.0026, 0.002, 3), color: IRON });
      parts.push({ geo: tube(curve([[0, 0.068, 0.0115], [0, 0.086, 0.03], [0, 0.104, 0.028], [0, 0.1, 0.019]] as V3[], 4), 0.0019, 0.0019, 3), color: IRON });
      parts.push({ geo: frustum(0.013, 0.021, 0.027, 0.09, 0, 0.05), color: GLASS, glow: 1 });
      mullions(parts, 0.014, 0.022, 0.027, 0.09, 0, 0.05);
      parts.push({ geo: frustum(0.026, 0.004, 0.009, 0.117, 0, 0.05), color: IRON });
      break;
    }
    case 'poste': {
      // Nova Inglaterra: poste torneado pintado, a travessa da escada, a lanterna de quatro vidros e o capelo em pirâmide com a bola.
      parts.push(body(lathe([[0.0115, 0], [0.0115, 0.008], [0.0072, 0.015], [0.0066, 0.03], [0.008, 0.035], [0.0052, 0.043], [0.005, 0.104], [0.008, 0.11]], 6), 0, 0.11, 0.86, 1.04));
      parts.push(body(box(0.038, 0.003, 0.003, 0, 0.09, 0), 0.09, 0.093, 1, 1));
      parts.push({ geo: frustum(0.021, 0.029, 0.034, 0.11), color: GLASS, glow: 1 });
      mullions(parts, 0.022, 0.03, 0.034, 0.11);
      parts.push({ geo: box(0.025, 0.002, 0.025, 0, 0.109, 0), color: IRON });
      parts.push({ geo: frustum(0.037, 0.006, 0.015, 0.144), color: IRON }, { geo: new THREE.OctahedronGeometry(0.0045, 0).translate(0, 0.163, 0), color: IRON });
      break;
    }
    case 'nicho': {
      // Capadócia: pedra de tufo em cone com o chapéu escuro e, na frente e atrás, o nicho em arco onde arde a lamparina.
      parts.push(body(lathe([[0.03, 0], [0.031, 0.003]], 7), 0, 0.003, 0.8, 0.8));
      parts.push(body(jitter(lathe([[0.031, 0.003], [0.028, 0.03], [0.023, 0.072], [0.015, 0.102], [0.009, 0.116]], 7), 0.0016, 0x71c40), 0, 0.116, 0.82, 1.06));
      parts.push({ geo: jitter(lathe([[0.011, 0.112], [0.0165, 0.119], [0.0105, 0.133], [0, 0.138]], 6), 0.001, 0x71c41), color: '#6a5e54', grad: [0.85, 1.1, 0.112, 0.138] });
      for (const turn of [0, Math.PI]) {
        // O vão (moldura mais escura que a rocha) e, dentro dele, a luz em dois panos, o de cima mais estreito: o arco.
        const lean = (g: THREE.BufferGeometry, y: number, z: number) => g.rotateX(-0.125).translate(0, y, z).rotateY(turn);
        parts.push(body(lean(new THREE.BoxGeometry(0.025, 0.03, 0.003), 0.049, 0.0243), 0.034, 0.064, 0.6, 0.6));
        parts.push({ geo: lean(new THREE.PlaneGeometry(0.018, 0.018), 0.045, 0.0264), color: GLASS, glow: 1 });
        parts.push({ geo: lean(new THREE.PlaneGeometry(0.012, 0.007), 0.0575, 0.0249), color: GLASS, glow: 1 });
      }
      break;
    }
  }
  return kit(parts);
}

/**
 * Chama do fogo de torre: um corpo torcido que afina até a ponta, quatro línguas menores abertas para os lados e duas fagulhas soltas.
 * Altura ~0,1, base em y = 0. O `flameMaterial` dá a cor (miolo claro, beirada e pontas avermelhadas) e o balanço. A cor do vértice só
 * diz quão quente é a parte. Até 29/12/2026 eram gotas maciças acesas por igual, e o Roger viu "apenas uma bola laranja". ~450 triângulos.
 */
export function flameGeometry(P: Prims): THREE.BufferGeometry {
  const parts: SPart[] = [];
  const tongue = (x: number, z: number, r: number, h: number, lean: number, turn: number, heat: number, y = 0) => {
    const g = lathe([[r * 0.62, 0], [r, h * 0.16], [r * 0.94, h * 0.3], [r * 0.6, h * 0.52], [r * 0.27, h * 0.76], [0, h]], heat > 0.9 ? 9 : 6);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      // Uma onda só, da base à ponta: a língua serpenteia em vez de subir reta.
      const t = pos.getY(i) / h, off = lean * t * t + Math.sin(t * 4.4) * r * 0.32 * t;
      pos.setXYZ(i, x + pos.getX(i) + Math.cos(turn) * off, y + pos.getY(i), z + pos.getZ(i) + Math.sin(turn) * off);
    }
    parts.push({ geo: g, color: new THREE.Color(heat, heat, heat), soft: 80 });
  };
  tongue(0, 0, 0.0185, 0.1, 0.008, 0.6, 1);
  tongue(0.013, 0.006, 0.0115, 0.062, 0.014, 0.35, 0.86);
  tongue(-0.012, 0.009, 0.0105, 0.052, 0.013, 2.6, 0.8);
  tongue(-0.007, -0.013, 0.0115, 0.068, 0.012, 4.2, 0.88);
  tongue(0.01, -0.011, 0.0085, 0.042, 0.012, 5.3, 0.74);
  for (const [x, y, z, k] of [[0.02, 0.092, -0.004, 1], [-0.013, 0.112, 0.008, 0.75]] as const) tongue(x, z, 0.0026 * k, 0.011 * k, 0.001, 1, 0.7, y);
  return sculpt(P, parts);
}
