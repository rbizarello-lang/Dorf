import * as THREE from 'three/webgpu';
import { lathe, loft, secY, type SPart, type V3 } from './escultura';

// Casas escavadas da Capadócia bizantina (estudo da arquitetura, dezembro de 2026, docs/propostas/arquitetura/): nos
// séculos X e XI a gente dos vales morava na rocha. A casa é o morrote de tufo com a fachada talhada a prumo, a porta em arco
// e as janelinhas; a casa grande é o conjunto de pátio (Çanlı Kilise, Selime, Açıksaray), com a fachada alta em dois registros
// de arcos cegos de ferradura e as alas que fecham o pátio; e há quem more numa chaminé de fada, como as celas de Paşabağ.
// O casario de pedra lavrada com arcos e balcões que se vê hoje em Ürgüp e Mustafapaşa é dos séculos XVIII e XIX e fica de
// fora. A cor forte é só o ocre vermelho das cruzes e das faixas pintadas na rocha, que os bizantinos usavam.
//
// Cada casa sai em duas geometrias, como as outras do lib.ts: a parede (a rocha até o ombro e a fachada, tingida pela cor da
// parede) e o telhado (o alto arredondado da rocha, ou o chapéu de basalto da chaminé, tingido pela cor do telhado). As duas
// usam o material de normais suaves (`Lib.material`, `softKeys`). A frente fica em +z, o pé em y = 0. Sem `painted` (a
// primeira era, as celas de eremitas) a rocha é crua: a porta e uma janela, sem pintura nem pombal.

type Col = THREE.ColorRepresentation;

/** Os telhados (`RoofStyle`) que fazem da casa uma casa escavada: o corpo inteiro sai daqui, não do molde de caixa. */
export const CARVED_ROOFS: ReadonlySet<string> = new Set(['rocha', 'patio', 'chamine']);
export type CarvedRoof = 'rocha' | 'patio' | 'chamine';

/** Ocre vermelho das cruzes e faixas pintadas na rocha; vão escavado; soleira de pedra. */
const OCHRE = '#a8442f', HOLE = '#3a2a24';
/** O tom de tufo mais escuro das arcadas cegas (multiplica a cor da casa). */
const SHADE = '#d2c2b2';

export interface CarvedOpts {
  /** Tom que multiplica a rocha (`HouseKind.tone`: o tufo cru das celas da primeira era). */
  tone?: Col;
  win: Col;
  door: Col;
  /** Brilho das janelas à noite (`HouseKind.bright`). */
  bright: number;
  /** Rocha pintada e com pombal: da segunda era em diante (com `trim`). */
  painted: boolean;
  /** Versão leve do zoom aberto: menos lados e sem os detalhes miúdos. */
  far: boolean;
}

/** Medidas de cada casa: a altura do ombro (onde a parede vira telhado) e o topo. */
export const ROCHA = { ys: [0, 0.035, 0.075, 0.105, 0.13, 0.148, 0.158], rx: [0.082, 0.077, 0.066, 0.054, 0.04, 0.024, 0], zf: 0.045, k: 0.88, split: 3 };
export const PATIO = { ys: [0, 0.04, 0.08, 0.11, 0.13, 0.145, 0.152], rx: [0.13, 0.125, 0.114, 0.1, 0.08, 0.055, 0], zf: 0.028, k: 0.62, split: 3 };
export const CHAMINE = { r: 0.058, H: 0.2, neck: 0.82 };

/** Altura do topo de cada casa escavada (para a fumaça, a flâmula e o lote). */
export function carvedTop(style: CarvedRoof): number {
  if (style === 'chamine') return CHAMINE.H * CHAMINE.neck + CHAMINE.r * 0.6;
  return (style === 'rocha' ? ROCHA : PATIO).ys.at(-1)!;
}

/** Anéis do morrote, com a frente cortada a prumo em `zf` (a fachada talhada). Superelipse `p` > 2 deixa a rocha mais cheia. */
function rings(m: typeof ROCHA, seg: number, p: number, from: number, to: number): V3[][] {
  const out: V3[][] = [];
  const top = m.ys.at(-1)!;
  for (let i = from; i <= to; i++) {
    const r = secY(m.ys[i], m.rx[i], m.rx[i] * m.k, seg, p);
    // A rocha não é um domo de torno: os lados incham e afundam de leve (mesmo desenho em toda casa, para a parede e o
    // telhado casarem na emenda) e o alto pende para trás, longe da fachada.
    const lean = -0.012 * (m.ys[i] / top) ** 2;
    out.push(r.map(([x, y, z], j) => {
      const a = (j / seg) * Math.PI * 2, f = 1 + 0.06 * Math.sin(3 * a + 1.3) + 0.035 * Math.sin(5 * a + i * 0.9);
      return [x * f, y, Math.min(z * f + lean, m.zf)] as V3;
    }));
  }
  return out;
}

/**
 * Cola na rocha, dos lados e atrás, o que foi desenhado de frente no plano z = 0 em volta da origem: acha a faceta da parede no
 * ângulo `a` (0 = +z, a fachada; π = os fundos) e na altura `y`, e a deita nela, para o vão não flutuar nem afundar.
 */
function onRock(m: typeof ROCHA, seg: number, p: number, a: number, y: number) {
  const all = rings(m, seg, p, 0, m.split), dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), eye = new THREE.Vector3(0, y, 0).addScaledVector(dir, 1);
  const ray = new THREE.Ray(eye, dir.clone().negate()), v = (q: V3) => new THREE.Vector3(...q), hit = new THREE.Vector3();
  let best = Infinity, normal = dir, at = eye;
  for (let i = 1; i < all.length; i++) for (let j = 0; j < seg; j++) {
    const k = (j + 1) % seg, q = [v(all[i - 1][j]), v(all[i - 1][k]), v(all[i][k]), v(all[i][j])];
    for (const [b, c, d] of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
      if (!ray.intersectTriangle(b, c, d, false, hit) || hit.distanceTo(eye) >= best) continue;
      best = hit.distanceTo(eye), at = hit.clone();
      normal = c.clone().sub(b).cross(d.clone().sub(b)).normalize();
      if (normal.dot(dir) < 0) normal.negate();
    }
  }
  const x = new THREE.Vector3(0, 1, 0).cross(normal).normalize();
  const turn = new THREE.Matrix4().makeBasis(x, normal.clone().cross(x), normal).setPosition(at.addScaledVector(normal, 0.0016));
  return (g: THREE.BufferGeometry[]) => g.map((q) => q.applyMatrix4(turn));
}

/** Arco (porta, janela ou arcada cega) num plano de frente em `z`: o retângulo e o meio disco em cima. */
function arch(x: number, y: number, z: number, w: number, h: number, seg = 6): THREE.BufferGeometry[] {
  return [new THREE.PlaneGeometry(w, h).translate(x, y + h / 2, z), new THREE.CircleGeometry(w / 2, seg, 0, Math.PI).translate(x, y + h, z)];
}

/**
 * Arco em ferradura: o meio disco passa da meia volta e fecha um pouco abaixo da nascença, como nas fachadas bizantinas. Os
 * pés direitos ficam mais estreitos que a corda de propósito: é o recuo da ferradura sobre o vão.
 */
function horseshoe(x: number, y: number, z: number, w: number, h: number, seg = 7): THREE.BufferGeometry[] {
  const over = 0.35;
  return [new THREE.PlaneGeometry(w * 0.86, h).translate(x, y + h / 2, z), new THREE.CircleGeometry(w / 2, seg, -over, Math.PI + 2 * over).translate(x, y + h, z)];
}

/** Soleira de pedra diante da porta: só a face de cima e a da frente (o fundo no chão não se vê). */
function sill(w: number, d: number, z: number): THREE.BufferGeometry[] {
  const h = 0.004;
  return [new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, h, z), new THREE.PlaneGeometry(w, h).translate(0, h / 2, z + d / 2)];
}

/**
 * Os vidros primeiro: a luz de cada janela é lida em pares de triângulos alinhados de 6 em 6 vértices (`tests/vbuf.ts`), e a
 * rocha tem contas ímpares de triângulos (os anéis que se fecham num ponto). Cada vidro tem número par de triângulos.
 */
function glassFirst(parts: SPart[]): SPart[] {
  return [...parts.filter((p) => p.glow), ...parts.filter((p) => !p.glow)];
}

/** Cruz pintada de ocre na rocha, de braços iguais. */
function cross(x: number, y: number, z: number, s: number): THREE.BufferGeometry[] {
  return [new THREE.PlaneGeometry(s * 0.28, s).translate(x, y, z), new THREE.PlaneGeometry(s, s * 0.28).translate(x, y, z)];
}

/** Parede (`part = 'wall'`) ou telhado (`'roof'`) de uma casa escavada. */
export function carvedParts(style: CarvedRoof, part: 'wall' | 'roof', o: CarvedOpts): SPart[] {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry | THREE.BufferGeometry[], color: Col, extra: Partial<SPart> = {}) => {
    for (const g of Array.isArray(geo) ? geo : [geo]) parts.push({ geo: g, color, ...extra });
  };
  const rock = { tint: 1, soft: 55 };
  const stone = o.tone ?? '#ffffff';
  const lit = { glow: o.bright };
  const seg = o.far ? 8 : 12;
  if (style === 'chamine') {
    const { r, H, neck } = CHAMINE;
    const prof: [number, number][] = [[r * 1.14, 0], [r, H * 0.06], [r * 0.9, H * 0.2], [r * 0.7, H * 0.5], [r * 0.5, H * 0.72], [r * 0.42, H * neck], [0, H * neck]];
    if (part === 'roof') {
      // O chapéu de basalto, um pouco tombado, como nas chaminés de Paşabağ.
      add(lathe([[r * 0.66, 0], [r * 0.62, r * 0.22], [r * 0.32, r * 0.5], [0, r * 0.6]], 8).rotateZ(0.06).translate(0, H * neck - r * 0.05, 0), '#ffffff', { tint: 1, soft: 50 });
      return parts;
    }
    // Sem o fundo: a rocha nasce do chão (o fundo voltado para baixo só pesaria).
    add(loft(prof.map(([rr, y]) => secY(y, rr, rr, seg)), [false, false]), stone, { ...rock, grad: [1.06, 0.88, 0, H] });
    // Raio do fuste na altura y: os vãos encostam na face e se inclinam com ela.
    const rAt = (y: number) => {
      for (let i = 1; i < prof.length; i++) if (y <= prof[i][1]) return prof[i - 1][0] + ((prof[i][0] - prof[i - 1][0]) * (y - prof[i - 1][1])) / (prof[i][1] - prof[i - 1][1]);
      return 0;
    };
    const onCone = (g: THREE.BufferGeometry[], a: number, y: number, h: number) => {
      const t = Math.atan2(rAt(y) - rAt(y + h), h);
      return g.map((q) => q.translate(0, -y, 0).rotateX(-t).translate(0, y, rAt(y) + 0.0015).rotateY(a));
    };
    add(onCone(arch(0, 0, 0, 0.022, 0.026), 0, 0, 0.034), HOLE);
    add(onCone(arch(0, 0.085, 0, 0.012, 0.012), 0.35, 0.085, 0.018), o.win, lit);
    add(onCone(arch(0, 0.125, 0, 0.009, 0.01), -0.6, 0.125, 0.014), o.painted ? o.win : HOLE, o.painted ? lit : {});
    // A janela dos fundos acende: fica também na casa de longe.
    if (o.painted) add(onCone(arch(0, 0.07, 0, 0.011, 0.012, 4), 2.7, 0.07, 0.018), o.win, lit);
    if (o.painted && !o.far) {
      add(onCone(cross(0, 0.058, 0, 0.012), 0, 0.052, 0.012), OCHRE);
      // Os fundos: o nicho e a portinha do depósito.
      add(onCone(arch(0, 0.002, 0, 0.016, 0.018), 3.5, 0.002, 0.026), HOLE);
      add(onCone(arch(0, 0.1, 0, 0.012, 0.008), 4.1, 0.1, 0.014), SHADE, { tint: 1 });
      // Os buracos de pombo no pescoço da chaminé.
      for (let i = 0; i < 4; i++) add(onCone([new THREE.PlaneGeometry(0.004, 0.005).translate(0, 0.148, 0)], 1.2 + i * 0.32, 0.146, 0.006), HOLE);
    }
    // A soleira de pedra diante da porta.
    add(sill(0.03, 0.014, rAt(0) + 0.004), '#bfa88c');
    return glassFirst(parts);
  }
  const m = style === 'rocha' ? ROCHA : PATIO;
  const pw = style === 'rocha' ? 2.6 : 3.4;
  if (part === 'roof') {
    // O alto da rocha, arredondado pelo vento, com a frente ainda a prumo.
    add(loft(rings(m, seg, pw, m.split, m.ys.length - 1), [false, false]), '#ffffff', { tint: 1, soft: 55, grad: [0.96, 1.08, m.ys[m.split], m.ys.at(-1)!] });
    return parts;
  }
  add(loft(rings(m, seg, pw, 0, m.split), [false, false]), stone, { ...rock, grad: [0.88, 1, 0, m.ys[m.split]] });
  const z = m.zf + 0.0012, zz = z + 0.0008;
  // Os lados e os fundos também são talhados: janelinhas, o arco cego em volta delas, a porta do depósito e os buracos de pombo. As
  // janelas acendem, então ficam também na casa de longe: sem elas a luz sumiria no zoom aberto. No pátio, os lados são das alas.
  const big = style === 'patio', on = (a: number, y: number) => onRock(m, seg, pw, a, y);
  const wins = big ? [[2.95, 0.058], [2.35, 0.062], [3.75, 0.064]] : [[2.75, 0.056], [1.5, 0.052], [4.6, 0.05]];
  for (const [i, [a, y]] of (o.painted ? wins : wins.slice(0, 2)).entries()) {
    const lay = on(a, y), ochre = i % 2 && o.painted;
    add(lay(arch(0, -0.006, 0.0004, 0.0115, 0.012, 4)), o.win, lit);
    if (!o.far) add(lay(horseshoe(0, -0.009, -0.0006, 0.019, 0.017, 5)), ochre ? OCHRE : SHADE, ochre ? {} : { tint: 1 });
  }
  if (!o.far) {
    add(on(big ? 3.35 : 3.4, 0.0165)(arch(0, -0.015, 0, 0.022, 0.024, 4)), HOLE);
    if (o.painted) for (const [a, y] of big ? [[2.1, 0.093], [3.2, 0.095]] : [[3.5, 0.09]]) {
      const holes = [-1, 0, 1].flatMap((i) => [0, 1].map((j) => new THREE.PlaneGeometry(0.0045, 0.0055).translate(i * 0.0105 + j * 0.005, j * 0.0095 - 0.005, 0)));
      add(on(a, y)(holes), HOLE);
    }
  }
  if (style === 'rocha') {
    // Porta em arco com a moldura pintada de ocre, as janelas, a cruz e, da segunda era, a fileira de buracos de pombo.
    if (o.painted) add(arch(0, 0, z, 0.03, 0.03, 7), OCHRE);
    add(arch(0, 0, zz, 0.022, 0.028, 7), o.painted ? o.door : HOLE);
    add(arch(0.036, 0.05, z, 0.013, 0.013), o.win, lit);
    if (o.painted) {
      add(arch(-0.036, 0.05, z, 0.013, 0.013), o.win, lit);
      if (!o.far) {
        add(cross(0, 0.063, z, 0.013), OCHRE);
        for (let i = 0; i < 5; i++) add(new THREE.PlaneGeometry(0.005, 0.006).translate(-0.024 + i * 0.012, 0.088, z), HOLE);
      }
    }
    add(sill(0.034, 0.014, m.zf + 0.006), '#bfa88c');
    return glassFirst(parts);
  }
  // Conjunto de pátio: as alas de rocha que fecham o pátio dos dois lados e a fachada alta do fundo, com o térreo de arcos
  // cegos e a porta no meio, a faixa entre os registros e o registro de cima com as janelas acesas entre os arcos.
  for (const s of [-1, 1]) {
    const wing = loft([0, 0.03, 0.06, 0.078, 0.086].map((y, i) => secY(y, [0.036, 0.034, 0.028, 0.018, 0][i], [0.04, 0.038, 0.032, 0.02, 0][i], o.far ? 6 : 9, 2.8, s * 0.098, 0.052)), [false, false]);
    add(wing, stone, { ...rock, grad: [0.9, 1.02, 0, 0.086] });
    // A porta do estábulo na ponta da ala.
    if (!o.far) add(arch(s * 0.098, 0, 0.0915, 0.014, 0.016, 5), HOLE);
  }
  const lower = [-0.07, -0.035, 0, 0.035, 0.07];
  for (const x of lower) {
    if (x === 0) add(horseshoe(0, 0, zz, 0.026, 0.03), HOLE);
    else add(horseshoe(x, 0.004, z, 0.022, 0.026, 5), SHADE, { tint: 1 });
  }
  add(new THREE.PlaneGeometry(0.17, 0.004).translate(0, 0.05, z), o.painted ? OCHRE : SHADE, o.painted ? {} : { tint: 1 });
  const upper = [-0.075, -0.045, -0.015, 0.015, 0.045, 0.075];
  upper.forEach((x, i) => {
    if (i === 1 || i === 4) add(horseshoe(x, 0.058, zz, 0.014, 0.016, 6), o.win, lit);
    else if (!o.far) add(horseshoe(x, 0.058, z, 0.018, 0.02, 5), SHADE, { tint: 1 });
  });
  if (o.painted && !o.far) {
    add(cross(0, 0.088, z, 0.012), OCHRE);
    for (let i = 0; i < 6; i++) add(new THREE.PlaneGeometry(0.005, 0.006).translate(-0.05 + i * 0.02 + (i > 2 ? 0.02 : 0) - 0.01, 0.099, z), HOLE);
  }
  // Chão batido do pátio, um tom acima do chão da vila.
  add(new THREE.PlaneGeometry(0.16, 0.05).rotateX(-Math.PI / 2).translate(0, 0.0015, m.zf + 0.026), '#e4d6c0');
  return glassFirst(parts);
}
