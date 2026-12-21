import * as THREE from 'three/webgpu';
import type { KitPart, KitTools } from './brasil';

// Casas da Nova Inglaterra (rodada própria de arquitetura, 21/12/2026; docs/propostas/arquitetura/NOVAINGLATERRA.md): os
// quatro telhados da vila de Vermont e New Hampshire entre 1820 e 1860 (a Cape de chaminé central, o frontão do Revival
// Grego, a saltbox e as quatro águas baixas do sobrado Federal), a casa de tábuas com as persianas e a cabana de troncos da
// primeira era. Convenções do lib: a porta fica em +z, o pé em y = 0, `tint = 1` deixa a cor da instância tingir a parte.
// As primitivas vêm por parâmetro (`KitTools`), sem importar o lib.ts.

type Col = THREE.ColorRepresentation;
type V3 = [number, number, number];

/** Os telhados deste arquivo. */
const IANQUE_ROOFS = ['cape', 'grega', 'saltbox', 'federal'] as const;
export type IanqueRoof = (typeof IANQUE_ROOFS)[number];
export const isIanqueRoof = (s: string): s is IanqueRoof => (IANQUE_ROOFS as readonly string[]).includes(s);

/** Chaminé de tijolo que o telhado escolhe (o lib desenha a fumaça na boca da primeira). */
export interface Chimney { x: number; z: number; top: number; w: number; pair?: boolean }

/** Plano voltado para +z (girado por `rotY`), com o pé em `y`: tábua, persiana ou vidro sobre a parede, 2 triângulos. */
const plane = (w: number, h: number, x: number, y: number, z: number, rotY = 0) => new THREE.PlaneGeometry(w, h).rotateY(rotY).translate(x, y + h / 2, z);

const BRICK = '#8a3e2c';
const WHITE = '#f4f1e8';
const PITCH_CAPE = (45 * Math.PI) / 180;
const PITCH_GREGA = (28 * Math.PI) / 180;
const SALT_RIDGE = 0.2; // a cumeeira da saltbox fica adiantada: 0,2 da profundidade à frente do meio
const SALT_FRONT = (48 * Math.PI) / 180;

function triangle(a: V3, b: V3, c: V3) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c]), 3));
  g.computeVertexNormals();
  return g;
}

/** Polígonos convexos em leque (três ou quatro cantos), num só buffer. */
function polys(list: V3[][]) {
  const pos: number[] = [];
  for (const p of list) for (let i = 1; i < p.length - 1; i++) pos.push(...p[0], ...p[i], ...p[i + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Água de telhado em placa: `len` ao longo do eixo da cumeeira, `run` na horizontal até o beiral, caída `ang`, com
 * espessura `t`. `axis` 'x' = cumeeira ao longo de x (a água desce para +z com `side` 1); 'z' = ao longo de z (desce para +x).
 * O topo da placa passa por (`ridge`, `yR`) na linha da cumeeira.
 */
function slab(axis: 'x' | 'z', side: 1 | -1, len: number, run: number, ang: number, t: number, ridge: number, yR: number, along = 0) {
  const L = run / Math.cos(ang);
  const g = axis === 'x' ? new THREE.BoxGeometry(len, t, L) : new THREE.BoxGeometry(L, t, len);
  // A placa deitada, inclinada para descer no lado `side`; o centro vai para o meio da água, meia espessura abaixo do topo.
  if (axis === 'x') g.rotateX(side * ang);
  else g.rotateZ(-side * ang);
  const mid = ridge + (side * run) / 2, my = yR - (run / 2) * Math.tan(ang) - t / 2 / Math.cos(ang);
  return axis === 'x' ? g.translate(along, my, mid) : g.translate(mid, my, along);
}

/** As águas de telha de madeira: a cor do tema tinge, mais escura no beiral e clara na cumeeira (degradê, sem fatiar a placa). */
const shingles = (geo: THREE.BufferGeometry, y0: number, y1: number): KitPart => ({ geo, color: '#fff', tint: 1, grad: [0.9, 1.06, y0, y1] });

/** Altura da cumeeira sobre o topo da parede, para a empena (que é da parede, na cor dela) acompanhar o telhado. */
function rise(style: IanqueRoof, w: number, d: number) {
  if (style === 'cape') return (d / 2) * Math.tan(PITCH_CAPE);
  if (style === 'grega') return (w / 2) * Math.tan(PITCH_GREGA);
  if (style === 'saltbox') return (d / 2 - d * SALT_RIDGE) * Math.tan(SALT_FRONT);
  return 0;
}

/**
 * As empenas de tábua sob as duas águas: são parede, sobem com ela e levam a cor dela (como as do `lajes` e do `kirizuma`).
 * A Cape e a saltbox têm a empena nas laterais; o Revival Grego, na frente e nos fundos, virada para a rua como um frontão.
 */
export function ianqueGables(style: IanqueRoof, w: number, h: number, d: number): THREE.BufferGeometry[] {
  const r = rise(style, w, d);
  if (!r) return [];
  if (style === 'grega') return [1, -1].map((s) => triangle([(-s * w) / 2, h, (s * d) / 2], [(s * w) / 2, h, (s * d) / 2], [0, h + r, (s * d) / 2]));
  const zr = style === 'saltbox' ? d * SALT_RIDGE : 0;
  return [1, -1].map((s) => triangle([(s * w) / 2, h, (s * d) / 2], [(s * w) / 2, h, (-s * d) / 2], [(s * w) / 2, h + r, zr]));
}

/**
 * Os quatro telhados ianques. A cor sorteada é a da telha de madeira (cinza do tempo); cimalha e cornija em branco; a
 * chaminé de tijolo sai no lugar da lareira de cada planta.
 */
export function ianqueRoof(T: KitTools, style: IanqueRoof, w: number, h: number, d: number): { parts: KitPart[]; top: number; chim: Chimney } {
  const t = 0.007, o = 0.009, rake = 0.006;
  const parts: KitPart[] = [];
  switch (style) {
    case 'cape': {
      // Um andar e meio: duas águas íngremes, a cumeeira paralela à rua, beiral curto e a chaminé larga no meio (a lareira central).
      const yR = h + rise('cape', w, d), run = d / 2 + o;
      for (const s of [1, -1] as const) parts.push(shingles(slab('x', s, w + 2 * rake, run, PITCH_CAPE, t, 0, yR + 0.002), h - 0.01, yR));
      parts.push({ geo: T.box(w + 2 * rake + 0.002, 0.006, 0.01, 0, yR - 0.002), color: '#5e5852' });
      return { parts, top: yR, chim: { x: 0, z: 0, top: yR + 0.016, w: 0.032 } };
    }
    case 'saltbox': {
      // A cumeeira adiantada: a água da frente curta e íngreme e a de trás comprida, mais baixa.
      const zr = d * SALT_RIDGE, r = rise('saltbox', w, d), yR = h + r;
      const fr = d / 2 - zr, br = d / 2 + zr, back = Math.atan2(r, br);
      parts.push(shingles(slab('x', 1, w + 2 * rake, fr + o, SALT_FRONT, t, zr, yR + 0.002), h - 0.01, yR));
      parts.push(shingles(slab('x', -1, w + 2 * rake, br + o, back, t, zr, yR + 0.002), h - 0.01, yR));
      parts.push({ geo: T.box(w + 2 * rake + 0.002, 0.006, 0.01, 0, yR - 0.002, zr), color: '#5e5852' });
      return { parts, top: yR, chim: { x: 0, z: zr - 0.004, top: yR + 0.018, w: 0.03 } };
    }
    case 'grega': {
      // O frontão para a rua: duas águas baixas com a cumeeira para o fundo, a cornija horizontal fechando o triângulo da
      // frente (e o dos fundos) e as tábuas de beirada brancas subindo pelas águas.
      const r = rise('grega', w, d), yR = h + r, run = w / 2 + o, len = d + 0.016;
      for (const s of [1, -1] as const) parts.push(shingles(slab('z', s, len, run, PITCH_GREGA, t, 0, yR + 0.002), h - 0.01, yR));
      // Planos sobre a empena (2 triângulos cada): em caixa, as seis tábuas custavam 72.
      for (const sz of [1, -1]) {
        const z = sz * (d / 2 + 0.004), rot = sz > 0 ? 0 : Math.PI;
        parts.push({ geo: plane(w + 0.012, 0.013, 0, h - 0.012, z, rot), color: WHITE });
        // A janela do sótão no tímpano, escura: dá ao triângulo a leitura de frontão.
        parts.push({ geo: plane(0.026, 0.011, 0, h + r * 0.3, z + sz * 0.0006, rot), color: '#2e3a40' });
        // As tábuas de beirada do frontão, ao longo das duas águas.
        for (const s of [1, -1]) {
          const L = Math.hypot(w / 2 + 0.004, r);
          // O giro em y espelha o x: nos fundos a inclinação troca de sinal, senão as tábuas formam um V acima do telhado.
          parts.push({ geo: new THREE.PlaneGeometry(L, 0.01).rotateZ(sz * s * PITCH_GREGA).rotateY(rot).translate((-s * (w / 2 + 0.004)) / 2, h + r / 2 - 0.002, z), color: WHITE });
        }
      }
      // Na cumeeira, no eixo da casa: a fumaça sai do mesmo x da Cape que este tipo é no Povoado.
      return { parts, top: yR, chim: { x: 0, z: -d * 0.18, top: yR + 0.014, w: 0.024 } };
    }
    case 'federal': {
      // Quatro águas baixas com cumeeira (não a pirâmide de antes), a cimalha branca larga e as chaminés de tijolo nas pontas.
      const r = 0.036, yE = h - 0.002, X = w / 2 + o, Z = d / 2 + o, ridge = Math.max(0.004, (w - d) / 2), yR = h + r;
      const geo = polys([
        [[-X, yE, Z], [X, yE, Z], [ridge, yR, 0], [-ridge, yR, 0]],
        [[X, yE, -Z], [-X, yE, -Z], [-ridge, yR, 0], [ridge, yR, 0]],
        [[X, yE, Z], [X, yE, -Z], [ridge, yR, 0]],
        [[-X, yE, -Z], [-X, yE, Z], [-ridge, yR, 0]],
      ]);
      parts.push(shingles(geo, yE, yR));
      parts.push({ geo: T.box(w + 0.008, 0.01, d + 0.008, 0, h - 0.012), color: WHITE });
      // O par de chaminés internas, perto das empenas laterais (a lareira de cada sala).
      return { parts, top: yR, chim: { x: 0.05, z: 0, top: yR + 0.016, w: 0.022, pair: true } };
    }
  }
}

/** A chaminé de tijolo (e o par, no Federal), com a capa escura na boca. Devolve a boca da primeira, para a fumaça. */
export function ianqueChimney(T: KitTools, c: Chimney, h: number): { parts: KitPart[]; mouth: V3 } {
  const parts: KitPart[] = [];
  for (const x of c.pair ? [c.x, -c.x] : [c.x]) {
    parts.push({ geo: T.box(c.w, c.top - h + 0.004, c.w * 0.8, x, h - 0.004, c.z), color: BRICK, grad: [0.85, 1.02, h, c.top] });
    parts.push({ geo: T.box(c.w + 0.006, 0.005, c.w * 0.8 + 0.006, x, c.top - 0.002, c.z), color: '#4a2e26' });
  }
  return { parts, mouth: [c.x, c.top + 0.015, c.z] };
}

/** Janelas da frente e dos fundos, onde o lib as desenha (`windowsFor`): [x, y] do pé do vidro. */
function windowSpots(body: string, h: number): [number, number][] {
  if (body === 'cottage' || body === 'annex') return [-0.042, 0.042].map((x) => [x, h * 0.42]);
  if (body !== 'sobrado') return [];
  const out: [number, number][] = [];
  for (let f = 0; f < 2; f++) for (const x of [-0.054, 0, 0.054]) if (f > 0 || Math.abs(x) >= 0.03) out.push([x, 0.03 + f * 0.066]);
  return out;
}

/**
 * A casa de tábuas (`trimStyle: 'ianque'`): as tábuas sobrepostas (clapboard) marcadas nas quatro faces, cunhais e cimalha
 * brancos (no Revival Grego, pilastras largas e o friso sob o beiral das laterais), as persianas almofadadas dos dois lados
 * de cada janela da frente e dos fundos na cor da porta, e a bandeira de vidro sobre a porta (mais larga, com a verga branca, no sobrado).
 * `trim` é o branco das molduras; as persianas levam `shutter`.
 */
export function ianqueTrim(body: string, roof: string, trim: Col, shutter: Col, win: Col, w: number, h: number, d: number): KitPart[] {
  const parts: KitPart[] = [];
  const greek = roof === 'grega';
  // Tábuas: um filete mais escuro a cada fiada larga, nas quatro faces (de longe somem, `farParts`). Poucos filetes: na
  // distância de jogo a tábua de verdade não se vê, só o ritmo.
  const n = body === 'sobrado' ? 4 : 3;
  for (let i = 1; i <= n; i++) {
    const y = 0.016 + ((h - 0.03) * i) / (n + 1);
    for (const s of [1, -1]) {
      parts.push({ geo: plane(w, 0.0016, 0, y, s * (d / 2 + 0.0008), s > 0 ? 0 : Math.PI), color: '#d6cfc2', tint: 1 });
      parts.push({ geo: plane(d, 0.0016, s * (w / 2 + 0.0008), y, 0, (s * Math.PI) / 2), color: '#d6cfc2', tint: 1 });
    }
  }
  // Cunhais (pilastras no Revival Grego, com o capitel).
  const cw = greek ? 0.016 : 0.008;
  // Cada cunhal são as duas tábuas das faces de fora, em plano; param um pouco abaixo do topo (no canto o cunhal passava da água
  // do telhado e aparecia como um risco branco).
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const x = sx * (w / 2 + 0.0012), z = sz * (d / 2 + 0.0012), hh = h - 0.008;
    parts.push({ geo: plane(cw, hh, sx * (w / 2 - cw / 2 + 0.0012), 0, z, sz > 0 ? 0 : Math.PI), color: trim });
    parts.push({ geo: plane(cw, hh, x, 0, sz * (d / 2 - cw / 2 + 0.0012), (sx * Math.PI) / 2), color: trim });
  }
  // Cimalha sob o beiral (frente e fundos) ou o friso largo das laterais, sob as águas do frontão.
  if (greek) for (const s of [1, -1]) parts.push({ geo: plane(d + 0.003, 0.022, s * (w / 2 + 0.0016), h - 0.024, 0, (s * Math.PI) / 2), color: trim });
  else if (roof !== 'federal') for (const s of [1, -1]) parts.push({ geo: plane(w + 0.003, 0.008, 0, h - 0.01, s * (d / 2 + 0.0016), s > 0 ? 0 : Math.PI), color: trim });
  // Persianas almofadadas, dos dois lados de cada janela (o vidro mede 0,03 × 0,036 e a moldura 0,005 em volta). Estreitas: entre
  // duas janelas do sobrado (a 0,054) cabem as duas sem se cobrir, e na casa térrea a de fora para antes do canto.
  const sw = 0.0065, gh = 0.036 + 0.01;
  for (const [x, y] of windowSpots(body, h)) for (const s of [1, -1]) {
    const z = s * (d / 2 + 0.003), rot = s > 0 ? 0 : Math.PI;
    for (const dx of [-1, 1]) parts.push({ geo: plane(sw, gh, x + dx * (0.015 + 0.005 + sw / 2 + 0.0005), y - 0.005, z, rot), color: shutter });
  }
  // Bandeira sobre a porta: a faixa de vidro, mais larga no sobrado (Federal e Revival Grego), com a verga branca por cima.
  const dh = 0.056, zf = d / 2 + 0.0036;
  if (body === 'sobrado') {
    // Um só quadrilátero de vidro: o material acende as janelas de 6 em 6 vértices, e o leque de 7 triângulos acendia aos gomos.
    parts.push({ geo: plane(0.044, 0.014, 0, dh + 0.006, zf), color: win, glow: 1 });
    parts.push({ geo: plane(0.058, 0.006, 0, dh + 0.029, zf + 0.0006), color: trim });
  } else if (body === 'cottage') {
    parts.push({ geo: plane(0.04, 0.009, 0, dh + 0.006, zf), color: win, glow: 1 });
    parts.push({ geo: plane(0.054, 0.005, 0, dh + 0.017, zf + 0.0006), color: trim });
  }
  return parts;
}

/**
 * A cabana de troncos da primeira era (`trimStyle: 'troncos'`, a casa da fronteira de Vermont entre 1760 e 1790): as juntas
 * escuras entre os troncos deitados nas quatro faces e, nos cantos, as cabeças das toras cruzadas, na cor do `trim`.
 */
export function troncosTrim(T: KitTools, trim: Col, w: number, h: number, d: number): KitPart[] {
  const parts: KitPart[] = [];
  const n = Math.round(h / 0.014);
  for (let i = 1; i < n; i++) {
    const y = (h * i) / n - 0.001;
    for (const s of [1, -1]) {
      parts.push({ geo: plane(w, 0.0028, 0, y, s * (d / 2 + 0.0008), s > 0 ? 0 : Math.PI), color: '#3a2c22' });
      parts.push({ geo: plane(d, 0.0028, s * (w / 2 + 0.0008), y, 0, (s * Math.PI) / 2), color: '#3a2c22' });
    }
  }
  // Cabeças das toras: o canto engrossa e passa um pouco das duas faces.
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) parts.push({ geo: T.jitter(T.box(0.016, h, 0.016, x, 0, z), 0.0015, Math.round(x * 100 + z * 10)), color: trim });
  return parts;
}
