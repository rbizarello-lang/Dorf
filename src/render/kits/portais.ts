import * as THREE from 'three/webgpu';
import type { KPart, Prims } from './inverno';
import { arch as archCurve, box, cut, foot, gateway, leaf, pane, rect, roofZ, XY, type P2 } from './recorte';

// Portais dos temas novos (`Theme.gate`, `GateStyle`): o portal de aldeia da Provença com o campanário de ferro, o arco de
// treliça da Nova Inglaterra, o portal de caravançarai da Capadócia e a porta de cidade da Holanda. Convenção dos portais do lib: a estrada passa ao longo
// de z pelo vão no meio, os pilares ficam em ±x e a base está em y = 0. `main` é a cor da estrutura e `top` a do detalhe.

/**
 * Enche o tímpano de um arco: blocos verticais da curva `y(x)` até `top`, em `n` fatias entre `x0` e `x1`, e as aduelas
 * (`ring`, um pouco mais fundas e saltadas na frente) ao longo da curva. Assim o arco lê como pedra talhada, sem caixa inteira.
 */
function archFill(P: Prims, y: (x: number) => number, x0: number, x1: number, top: number, d: number, n: number, fill: string, ring: string, z = 0): KPart[] {
  const parts: KPart[] = [];
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + w * i, b = a + w, m = (a + b) / 2;
    const yb = Math.min(y(a), y(b));
    parts.push({ geo: P.box(w + 0.0005, top - yb, d, m, yb, z), color: fill });
    // A aduela: um bloco curto ao longo da curva, inclinado pela tangente.
    const ang = Math.atan2(y(b) - y(a), b - a);
    parts.push({ geo: new THREE.BoxGeometry(Math.hypot(b - a, y(b) - y(a)) + 0.002, 0.012, d + 0.006).rotateZ(ang).translate(m, (y(a) + y(b)) / 2 + 0.004, z), color: ring });
  }
  return parts;
}

/**
 * Portal de aldeia provençal: dois pilares grossos de calcário, arco pleno, a parede por cima com cornija e, no alto, o
 * campanário de ferro batido (a gaiola em bulbo que deixa o mistral passar) com o sino dentro e o cata-vento.
 */
export function portailGeometry(P: Prims, [main, top]: [string, string]): THREE.BufferGeometry {
  const R = 0.075, y0 = 0.09, T = 0.2, D = 0.07;
  const parts: KPart[] = [];
  for (const s of [1, -1]) {
    parts.push({ geo: P.jitter(P.box(0.06, T, D, s * (R + 0.03), 0), 0.002, 0x9047 + s), color: main, grad: [0.86, 1.04, 0, T] });
    // Contraforte baixo e a pedra de canto.
    parts.push({ geo: P.taper(P.box(0.03, 0.06, D + 0.01, s * (R + 0.075), 0), 0.7), color: main });
    parts.push({ geo: P.box(0.064, 0.012, D + 0.006, s * (R + 0.03), 0.084), color: main, grad: [1.06, 1.06, 0, 1] });
  }
  parts.push(...archFill(P, (x) => y0 + Math.sqrt(Math.max(0, R * R - x * x)), -R, R, T, D, 10, main, main));
  parts.push({ geo: P.box(2 * R + 0.13, 0.012, D + 0.012, 0, T), color: main, grad: [1.08, 1.08, 0, 1] });
  // Campanário: base de pedra, quatro hastes que abrem em bulbo e fecham no topo, sino e cata-vento.
  parts.push({ geo: P.box(0.05, 0.018, 0.05, 0, T + 0.012), color: main });
  const b0 = T + 0.03;
  const bulb: [number, number][] = [[0.022, 0], [0.03, 0.03], [0.022, 0.058], [0, 0.075]];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    for (let i = 0; i < bulb.length - 1; i++) {
      const [r0, h0] = bulb[i], [r1, h1] = bulb[i + 1];
      parts.push({ geo: P.strut([Math.cos(a) * r0, b0 + h0, Math.sin(a) * r0], [Math.cos(a) * r1, b0 + h1, Math.sin(a) * r1], 0.0028), color: top });
    }
  }
  parts.push({ geo: P.cyl(0.024, 0.024, 0.003, 8, 0, b0), color: top });
  parts.push({ geo: P.cyl(0.006, 0.014, 0.022, 7, 0, b0 + 0.016), color: '#8a6a3a' });
  parts.push({ geo: P.cyl(0.0015, 0.0015, 0.03, 4, 0, b0 + 0.075), color: top });
  parts.push({ geo: P.box(0.022, 0.008, 0.0015, 0.006, b0 + 0.096), color: top });
  return P.kit(parts);
}

/**
 * Arco de treliça da Nova Inglaterra na entrada da vila: quatro postes brancos, o arco baixo de ripas com a treliça por
 * cima, as cercas de estacas que saem para os lados e a hera-americana (que fica vermelha no outono) subindo pelos postes.
 */
export function arborGeometry(P: Prims, [main, top]: [string, string]): THREE.BufferGeometry {
  const X = 0.085, Z = 0.026, H = 0.12;
  const parts: KPart[] = [];
  const rise = (x: number) => H + 0.03 * Math.cos((x / X) * (Math.PI / 2));
  for (const s of [1, -1]) {
    for (const z of [Z, -Z]) parts.push({ geo: P.box(0.008, rise(s * X) + 0.002, 0.008, s * X, 0, z), color: main });
    // Treliça dos lados, entre os postes da frente e de trás.
    for (const h of [0.03, 0.06, 0.09]) parts.push({ geo: P.box(0.003, 0.003, 2 * Z, s * X, h), color: main });
    // Cerca de estacas para fora, com travessas e as pontas em bico.
    for (let i = 0; i < 7; i++) {
      const x = s * (X + 0.016 + i * 0.016);
      parts.push({ geo: P.box(0.006, 0.05, 0.003, x, 0), color: main });
      parts.push({ geo: P.cone(0.0042, 0.008, 4).rotateY(Math.PI / 4).translate(x, 0.05, 0), color: main });
    }
    for (const h of [0.014, 0.038]) parts.push({ geo: P.box(0.12, 0.004, 0.003, s * (X + 0.064), h, -0.003), color: main });
  }
  // O arco: ripas curtas ao longo da curva, nas duas faces, e as travessas por cima.
  const n = 10;
  for (const z of [Z, -Z]) {
    for (let i = 0; i < n; i++) {
      const a = -X + (2 * X * i) / n, b = a + (2 * X) / n;
      const ang = Math.atan2(rise(b) - rise(a), b - a);
      parts.push({ geo: new THREE.BoxGeometry(Math.hypot(b - a, rise(b) - rise(a)) + 0.002, 0.008, 0.006).rotateZ(ang).translate((a + b) / 2, (rise(a) + rise(b)) / 2, z), color: main });
    }
  }
  for (let i = 0; i <= 8; i++) {
    const x = -X + (2 * X * i) / 8;
    parts.push({ geo: P.box(0.004, 0.004, 2 * Z + 0.016, x, rise(x) + 0.004), color: main });
  }
  // Hera-americana: tufos de folhas vermelhas no pé, subindo por um poste e espalhados no alto do arco.
  const leaf: [number, number, number, number][] = [[-X, 0.02, Z + 0.006, 0.012], [-X - 0.004, 0.06, Z + 0.004, 0.01], [-X + 0.01, 0.12, Z, 0.012], [-0.03, rise(-0.03) + 0.012, 0.006, 0.014], [0.02, rise(0.02) + 0.014, -0.008, 0.012], [X, 0.016, -Z - 0.006, 0.011], [0.055, rise(0.055) + 0.01, 0.01, 0.01]];
  leaf.forEach(([x, y, z, r], i) => parts.push({ geo: P.jitter(P.ico(r, 0).scale(1, 0.8, 1).translate(x, y, z), r * 0.3, 0xa4b + i), color: top, grad: [0.8, 1.08, y - r, y + r] }));
  return P.kit(parts);
}

/**
 * Portal de caravançarai seljúcida: o pishtaq, um bloco alto de pedra talhada com o vão em arco quebrado, o nicho recuado
 * com as fiadas de muqarnas por cima, as faixas lavradas em volta (na cor de `top`), os coruchéus nos cantos e o muro baixo
 * do pátio que sai para os lados com um contraforte.
 */
export function kervansarayGeometry(P: Prims, [main, top]: [string, string]): THREE.BufferGeometry {
  const W = 0.15, H = 0.25, D = 0.06, w = 0.055, y0 = 0.1, R = 0.08;
  const parts: KPart[] = [];
  // Arco quebrado: cada metade é um arco de raio R com o centro do lado de lá do eixo.
  const c = R - w;
  const arch = (x: number) => y0 + Math.sqrt(Math.max(0, R * R - (Math.abs(x) + c) ** 2));
  const shade = '#3a2c24';
  for (const s of [1, -1]) {
    // Os dois maciços do portal, o nicho mais fundo atrás do vão e o muro do pátio.
    parts.push({ geo: P.jitter(P.box(W - w, H, D, s * (w + W) / 2, 0), 0.0015, 0xc41 + s), color: main, grad: [0.86, 1.04, 0, H] });
    parts.push({ geo: P.box(0.11, 0.12, 0.05, s * (W + 0.055), 0, -0.012), color: main, grad: [0.84, 1.02, 0, 0.12] });
    parts.push({ geo: P.box(0.11, 0.01, 0.054, s * (W + 0.055), 0.12, -0.012), color: main, grad: [1.06, 1.06, 0, 1] });
    parts.push({ geo: P.taper(P.box(0.03, 0.12, 0.06, s * (W + 0.115), 0, -0.012), 0.75), color: main });
    // Faixa lavrada que emoldura o portal (dos lados) e o coruchéu do canto.
    parts.push({ geo: P.box(0.012, H - 0.02, 0.004, s * (W - 0.012), 0.01, D / 2 + 0.002), color: top });
    parts.push({ geo: P.box(0.006, y0 + 0.02, 0.004, s * (w + 0.008), 0, D / 2 + 0.002), color: top });
    parts.push({ geo: P.cyl(0.008, 0.01, 0.03, 8, s * (W - 0.012), H), color: main });
    parts.push({ geo: P.cone(0.009, 0.022, 8, s * (W - 0.012), H + 0.03), color: top });
  }
  // O tímpano por cima do arco, as aduelas na cor da faixa e a faixa de cima, larga.
  parts.push(...archFill(P, arch, -w, w, H, D, 12, main, top));
  parts.push({ geo: P.box(2 * W - 0.024, 0.014, 0.004, 0, H - 0.024, D / 2 + 0.002), color: top });
  parts.push({ geo: P.box(2 * W + 0.01, 0.01, D + 0.01, 0, H), color: main, grad: [1.08, 1.08, 0, 1] });
  // O nicho: as duas folhas da porta de madeira abertas contra os lados do vão (a estrada passa) e as fiadas de muqarnas,
  // pequenas pirâmides em degraus no alto.
  for (const s of [1, -1]) parts.push({ geo: P.box(0.006, y0 + 0.02, 0.05, s * (w - 0.005), 0, -0.004), color: shade });
  for (let row = 0; row < 3; row++) {
    const k = 5 - row, y = y0 + 0.035 + row * 0.014;
    for (let i = 0; i < k; i++) {
      const x = -w * 0.7 + ((i + 0.5) * (w * 1.4)) / k;
      if (y > arch(x) - 0.01) continue;
      parts.push({ geo: P.cone(0.009, 0.012, 4).rotateX(Math.PI).translate(x, y, -D / 2 + 0.02), color: main, grad: [0.75, 1.05, y - 0.012, y] });
    }
  }
  return P.kit(parts);
}

/**
 * Porta de cidade holandesa (stadspoort), como a Amsterdamse Poort de Haarlem: a passagem em arco pleno com aduelas de pedra, as duas
 * torres oitavadas de telhado em agulha, a empena de degraus dos dois lados e, na cumeeira, a torrinha do relógio com o cata-vento.
 * O tijolo leva as faixas claras (speklagen). As duas faces são iguais: a rua passa por baixo. `[tijolo, pedra]`.
 */
export function stadspoortGeometry(P: Prims, [brick, stone]: [string, string], win: string): THREE.BufferGeometry {
  const HW = 0.09, SPRING = 0.082, D = 0.038, X = 0.136, TOP = 0.212, SLATE = '#46525e', DOORS = '#2f5a48', GOLD = '#d9a53c';
  const parts: KPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: string, extra: Partial<KPart> = {}) => { parts.push({ geo, color, ...extra }); };
  const grad = (h: number): Partial<KPart> => ({ grad: [0.78, 1.06, 0, h] });
  add(cut(XY, gateway(-X, X, 0, [[X, TOP], [-X, TOP]], 0, HW, SPRING, 10), D, -D, { back: true, skip: foot(0) }), brick, grad(TOP));
  for (const s of [1, -1]) {
    const face = s * D, out = s * (D + 0.004), one = { skip: foot(0) };
    // O arco: a volta de pedra, a pedra-chave e o friso por cima.
    add(cut(XY, [...archCurve(0, HW + 0.014, SPRING, 10), ...archCurve(0, HW, SPRING, 10).reverse()], out, face, one), stone);
    for (const x of [-1, 1]) add(cut(XY, rect(x * (HW + 0.007), 0, 0.014, SPRING), out, face, one), stone, grad(SPRING));
    for (let i = 1; i < 6; i += 2) {
      const a = (i / 6) * Math.PI, r = HW + 0.008;
      add(cut(XY, rect(0, -0.009, 0.013, 0.019), out + s * 0.0012, out, one).rotateZ(a - Math.PI / 2).translate(r * Math.cos(a), SPRING + r * Math.sin(a), 0), brick);
    }
    add(cut(XY, [[-0.007, SPRING + HW - 0.004], [0.007, SPRING + HW - 0.004], [0.011, SPRING + HW + 0.022], [-0.011, SPRING + HW + 0.022]], out + s * 0.003, face), stone);
    // A empena de degraus, com a lousa de pedra em cada degrau.
    const steps: [number, number][] = [[0.118, 0.018], [0.09, 0.036], [0.062, 0.054], [0.034, 0.072]];
    const side: P2[] = steps.flatMap(([x, h]): P2[] => [[x, TOP + h - 0.018], [x, TOP + h]]);
    const z0 = s * (D + 0.002), z1 = s * (D - 0.008);
    add(cut(XY, [...side, ...side.map(([x, y]): P2 => [-x, y]).reverse()], z0, z1, { back: true, skip: foot(TOP) }), brick, { grad: [0.9, 1.08, TOP, TOP + 0.08] });
    for (const [i, [x, h]] of steps.entries()) {
      const w = i === steps.length - 1 ? x : 0.03;
      for (const e of i === steps.length - 1 ? [0] : [-1, 1]) add(box(i === steps.length - 1 ? 2 * x + 0.004 : w, 0.004, 0.014, e * (x - w / 2 + 0.002), TOP + h, s * (D - 0.003)), stone);
    }
    // Faixa clara, as janelas de venezianas e o escudo dourado.
    const sd = s > 0 ? 'b' : 'f';
    add(leaf(sd, rect(0, TOP + 0.0315, 0.122, 0.0045), z0), stone);
    for (const x of [-0.038, 0.038]) parts.push(...pane({ window: win }, sd, x, TOP + 0.006, 0.013, 0.02, z0, stone, '#8c2f2a'));
    parts.push(...pane({ window: win }, sd, 0, TOP + 0.041, 0.012, 0.018, z0, stone, '#8c2f2a'));
    add(leaf(sd, [[-0.009, TOP + 0.026], [-0.009, TOP + 0.013], [0, TOP + 0.003], [0.009, TOP + 0.013], [0.009, TOP + 0.026]], z0, 0.002), stone);
    add(leaf(sd, [[-0.0065, TOP + 0.0235], [-0.0065, TOP + 0.0135], [0, TOP + 0.0065], [0.0065, TOP + 0.0135], [0.0065, TOP + 0.0235]], z0, 0.003), GOLD);
    // A cornija entre as torres e a folha do portão, aberta contra a parede.
    add(box(2 * X, 0.006, 0.008, 0, TOP - 0.008, s * (D + 0.002)), stone);
    add(box(0.003, 0.1, 0.034, s * (HW - 0.0018), 0.002, 0.012), DOORS);
    for (const y of [0.02, 0.078]) add(box(0.0042, 0.005, 0.034, s * (HW - 0.0018), y, 0.012), '#2c2a28');
    // As torres: soco de pedra, faixas claras, seteiras, beiral e o telhado em agulha com o pomo.
    const cx = s * 0.15, R = 0.034, H = 0.216, turn = Math.PI / 8;
    const drum = (r0: number, r1: number, y: number, h: number) => new THREE.CylinderGeometry(r1, r0, h, 8, 1, true).rotateY(turn).translate(cx, y + h / 2, 0);
    add(drum(R + 0.005, R + 0.002, 0, 0.022), stone, grad(0.03));
    add(drum(R, R * 0.96, 0.02, H - 0.02), brick, grad(H));
    for (const y of [0.066, 0.112, 0.158]) add(drum(R + 0.0006, R + 0.0004, y, 0.006), stone);
    add(new THREE.CylinderGeometry(R + 0.007, R + 0.001, 0.008, 8).rotateY(turn).translate(cx, H + 0.003, 0), stone);
    for (const [y, h] of [[0.128, 0.02], [0.18, 0.02]]) for (const f of ['f', 'b'] as const) {
      add(leaf(f, rect(cx, y - 0.002, 0.012, h + 0.004), (f === 'f' ? -1 : 1) * R * 0.925), stone);
      add(leaf(f, rect(cx, y, 0.007, h), (f === 'f' ? -1 : 1) * R * 0.925, 0.0025), win, { glow: 1 });
    }
    add(new THREE.CylinderGeometry(0.014, R + 0.009, 0.05, 8, 1, true).rotateY(turn).translate(cx, H + 0.032, 0), SLATE, { grad: [0.84, 1.1, H, H + 0.09] });
    add(new THREE.ConeGeometry(0.014, 0.046, 8, 1, true).rotateY(turn).translate(cx, H + 0.08, 0), SLATE, { grad: [0.84, 1.1, H, H + 0.09] });
    add(new THREE.SphereGeometry(0.0042, 5, 4).translate(cx, H + 0.105, 0), GOLD);
  }
  // O telhado entre as duas empenas e a torrinha do relógio.
  add(roofZ(2 * D - 0.012, 0.22, 0.062, TOP - 0.001, 0, 0, 0.004), SLATE, { grad: [0.86, 1.08, TOP, TOP + 0.07] });
  const C = TOP + 0.05;
  add(box(0.04, 0.052, 0.04, 0, C, 0), '#f1ead8', { grad: [0.88, 1.04, C, C + 0.05] });
  add(box(0.047, 0.005, 0.047, 0, C + 0.05, 0), stone);
  for (let k = 0; k < 4; k++) {
    const dial = (r: number, d: number, n: number) => new THREE.CircleGeometry(r, n).translate(0, C + 0.034, 0.02 + d).rotateY((k * Math.PI) / 2);
    add(dial(0.0135, 0.0008, 12), '#2d4a66');
    add(dial(0.0108, 0.0016, 12), '#f8f1dc', { glow: 0.3 });
    add(new THREE.PlaneGeometry(0.0016, 0.0085).translate(0, C + 0.038, 0.0224).rotateY((k * Math.PI) / 2), '#2c2a28');
    add(new THREE.PlaneGeometry(0.006, 0.0016).translate(0.003, C + 0.034, 0.0224).rotateY((k * Math.PI) / 2), '#2c2a28');
  }
  // Bulbo de ardósia, lanternim e o cata-vento.
  const bulb: [number, number][] = [[0.0275, 0], [0.0295, 0.009], [0.021, 0.022], [0.008, 0.03], [0.0065, 0.04], [0, 0.056]];
  add(new THREE.LatheGeometry(bulb.map(([r, y]) => new THREE.Vector2(r, y)), 8).rotateY(Math.PI / 8).translate(0, C + 0.055, 0), SLATE, { grad: [0.84, 1.12, C + 0.055, C + 0.1] });
  add(P.cyl(0.0011, 0.0011, 0.026, 4, 0, C + 0.108), GOLD);
  add(P.box(0.017, 0.007, 0.0012, 0.004, C + 0.12), GOLD);
  return P.kit(parts);
}
