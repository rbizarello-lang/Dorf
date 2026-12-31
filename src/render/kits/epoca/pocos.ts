import * as THREE from 'three/webgpu';
import type { Prims } from '../inverno';
import type { OficioColors } from '../oficios';
import { lathe, loft, sculpt, secY, tube, type SPart, type V3 } from '../escultura';

type Col = THREE.ColorRepresentation;
type Kit = (P: Prims, c: OficioColors) => THREE.BufferGeometry;

const tone = (c: Col, k: number) => new THREE.Color(c).multiplyScalar(k);
const GOLD = '#e8bc45', ROPE = '#cdb27c', IRON = '#38332f';
const Q = Math.PI / 2;

function bench(P: Prims, k = 1) {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => { parts.push({ geo, color, ...extra }); };
  return { add, done: () => sculpt(P, parts).scale(k, k, k) };
}
type Add = ReturnType<typeof bench>['add'];

/** Anel fechado: o perfil [raio, altura] dá a volta inteira e emenda no começo (bordas de tanque, bocas de jarro). */
function annulus(profile: [number, number][], seg: number, x = 0, z = 0, phase = 0) {
  const g = loft([...profile, profile[0]].map(([r, y]) => secY(y, r, r, seg, 2)), [false, false]);
  return g.rotateY(phase).translate(x, 0, z);
}
/** Cinta saliente em volta de um corpo redondo (sem tampas). */
const band = (r: number, y: number, h: number, seg: number, x = 0, z = 0) => loft([secY(y, r, r, seg, 2, x, z), secY(y + h / 2, r * 1.07, r * 1.07, seg, 2, x, z), secY(y + h, r, r, seg, 2, x, z)], [false, false]);
/** Forma desenhada em (x, y) com espessura em z, de `z0` a `z0 + d`. */
function slab(pts: [number, number][], z0: number, d: number) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, z0);
}
/** Disco deitado (água, fundo de boca). */
const disc = (r: number, seg: number, x: number, y: number, z: number) => new THREE.CircleGeometry(r, seg).rotateX(-Q).translate(x, y, z);

/** Jarro de barro de pé: pé pequeno, bojo, ombro, colo e beiço, com a boca escura. `h` = altura. */
function jar(add: Add, x: number, z: number, h: number, r: number, color: Col, y = 0, seg = 7) {
  add(lathe([[r * 0.45, y], [r * 0.82, y + h * 0.18], [r, y + h * 0.46], [r * 0.86, y + h * 0.68], [r * 0.38, y + h * 0.86], [r * 0.55, y + h]], seg, x, z), color, { soft: 50, grad: [0.78, 1.1, y, y + h] });
  add(disc(r * 0.4, seg, x, y + h + 0.0002, z), '#2a1c14');
}
/** Duas asas em alça no ombro do jarro. */
function handles(add: Add, x: number, z: number, h: number, r: number, color: Col, y = 0) {
  for (const s of [-1, 1]) add(tube([[x + s * r * 0.34, y + h * 0.92, z], [x + s * r * 0.92, y + h * 0.84, z], [x + s * r * 0.86, y + h * 0.66, z]], r * 0.11, r * 0.11, 3), color, { soft: 60 });
}

// ---------------------------------------------------------------- poços

/** Cisterna de Deir el-Medina: borda baixa de adobe assentada em fiadas, água funda, degraus descendo por um lado, jarros e corda. */
const poçoEgito: Kit = (P) => {
  const { add, done } = bench(P), adobe = '#b88558', pedra = '#d9c193';
  const HW = 0.028, HD = 0.024, X = 0.006, Z = -0.004;
  // Piso de terra batida em volta.
  add(slab([[-0.041, -0.034], [0.024, -0.039], [0.044, -0.012], [0.04, 0.03], [0.004, 0.04], [-0.036, 0.03], [-0.045, 0.002]], 0, 0.0016).rotateX(Q).translate(0, 0.0016, 0), '#c9a473');
  // A água e o fundo escuro dela.
  add(P.box(HW * 2, 0.0068, HD * 2, X, 0, Z), '#1f5560');
  add(P.box(HW * 1.1, 0.0004, HD * 0.8, X + 0.01, 0.0068, Z - 0.006), '#3f8490');
  // Borda: duas fiadas de tijolo cru de juntas desencontradas e a capa de lajes claras no alto.
  const course = (y: number, h: number, n: number, off: number, col: Col, t: number, seed: number) => {
    for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) {
      const len = ax ? HD * 2 : HW * 2 + t * 2;
      const cuts = [0, ...Array.from({ length: n - 1 }, (_, i) => (i + 1 + (off * ((s + ax) % 2 ? 1 : -1))) / n), 1];
      for (let i = 0; i + 1 < cuts.length; i++) {
        const w = (cuts[i + 1] - cuts[i]) * len - 0.0009, m = -len / 2 + ((cuts[i] + cuts[i + 1]) / 2) * len;
        const g = ax ? P.box(t, h, w, X + s * (HW + t / 2), y, Z + m) : P.box(w, h, t, X + m, y, Z + s * (HD + t / 2));
        add(P.jitter(g, 0.0008, seed + i + ax * 9 + s), tone(col, 0.88 + ((i * 5 + ax * 3 + s + 7) % 4) * 0.075));
      }
    }
  };
  course(0, 0.0064, 2, 0.14, adobe, 0.0085, 11);
  course(0.0064, 0.0058, 2, -0.14, adobe, 0.0085, 31);
  course(0.0122, 0.004, 2, 0.08, pedra, 0.0105, 51);
  // Degraus do lado esquerdo, descendo da borda até a água.
  for (let i = 0; i < 4; i++) add(P.box(0.0074, 0.0155 - i * 0.0022, 0.03, X - HW + 0.0037 + i * 0.0074, 0, Z - 0.006), tone(pedra, 1.12 - i * 0.14));
  // Jarros ao lado: dois de pé e um menor, um deles de boca tampada.
  jar(add, 0.034, 0.027, 0.028, 0.0095, '#b4643c');
  handles(add, 0.034, 0.027, 0.028, 0.0095, '#a55a36');
  jar(add, -0.033, -0.028, 0.032, 0.0105, '#a8583a');
  // Corda: o rolo no chão e a ponta que passa por cima da borda e mergulha.
  add(new THREE.TorusGeometry(0.0082, 0.0017, 3, 9).rotateX(-Q).translate(-0.022, 0.0032, 0.034), ROPE);
  add(tube([[-0.016, 0.004, 0.033], [-0.001, 0.014, 0.03], [0.008, 0.0182, 0.023], [0.011, 0.007, 0.012]], 0.0012, 0.0012, 3), ROPE);
  return done();
};

/** Poço ido de Edo: laje de pedra, brocal de tábuas cruzadas nas pontas (igeta), dois esteios, travessa, roldana e os baldes. */
const poçoOriental: Kit = (P) => {
  const { add, done } = bench(P), madeira = '#8a6342', escura = '#5a3f2c', pedra = '#9aa09a';
  // Lajes com junta, levemente irregulares.
  for (const [x, z, w, d, k] of [[-0.001, -0.019, 0.08, 0.036, 0.94], [-0.017, 0.019, 0.045, 0.036, 1.04], [0.025, 0.019, 0.033, 0.036, 0.9]] as const) add(P.jitter(P.box(w, 0.005, d, x, 0, z), 0.0012, x * 900 + z * 300), tone(pedra, k));
  const R = 0.023, T = 0.006;
  add(P.box(R * 2 - T, 0.0012, R * 2 - T, 0, 0.005, 0), '#1d343c');
  add(P.box(R * 1.1, 0.0004, R * 0.9, 0.005, 0.0062, -0.004), '#35606a');
  // Igeta: quatro fiadas, cada par passando das quinas, alternando x e z.
  for (let i = 0; i < 5; i++) {
    const y = 0.005 + i * 0.0058, k = 0.9 + (i % 3) * 0.09;
    for (const s of [-1, 1]) {
      const alongX = i % 2 === 0;
      add(alongX ? P.box(R * 2 + 0.018, 0.0055, T, 0, y, s * R) : P.box(T, 0.0055, R * 2 + 0.018, s * R, y, 0), tone(madeira, k));
      // O topo serrado claro nas pontas cruzadas.
      for (const e of [-1, 1]) {
        const topo = new THREE.PlaneGeometry(T - 0.0014, 0.0042).rotateY(alongX ? e * Q : e > 0 ? 0 : Math.PI);
        add(alongX ? topo.translate(e * (R + 0.0091), y + 0.0028, s * R) : topo.translate(s * R, y + 0.0028, e * (R + 0.0091)), '#d3ae7c');
      }
      // Nos vãos das outras fiadas, a tábua que fecha a parede por dentro.
      add(alongX ? P.box(T * 0.6, 0.0058, R * 2 - T, s * R, y, 0) : P.box(R * 2 - T, 0.0058, T * 0.6, 0, y, s * R), tone(madeira, k * 0.8));
    }
  }
  // Esteios sobre pedras, travessa que passa deles e a roldana.
  for (const s of [-1, 1]) {
    add(P.box(0.011, 0.007, 0.012, s * 0.035, 0.004, 0), tone(pedra, 0.82));
    add(P.box(0.0058, 0.092, 0.0058, s * 0.035, 0.009, 0), escura, { grad: [0.85, 1.15, 0, 0.1] });
  }
  add(P.box(0.09, 0.0065, 0.0075, 0, 0.096, 0), tone(escura, 1.1));
  add(P.box(0.0016, 0.011, 0.0016, 0, 0.086, 0), IRON);
  add(new THREE.CylinderGeometry(0.008, 0.008, 0.0036, 8).rotateX(Q).translate(0, 0.0825, 0), '#b08a5a');
  add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.0048, 6).rotateX(Q).translate(0, 0.0825, 0), IRON);
  // Balde de aduelas: aro, alça de madeira e água.
  const balde = (x: number, y: number, z: number) => {
    add(lathe([[0.0068, y], [0.0088, y + 0.013]], 7, x, z), '#c29560', { soft: 30 });
    add(band(0.0087, y + 0.0092, 0.0022, 7, x, z), IRON);
    add(disc(0.0076, 7, x, y + 0.01315, z), '#3b2a1c');
    for (const s of [-1, 1]) add(P.box(0.0022, 0.007, 0.0026, x + s * 0.0076, y + 0.012, z), '#8a6342');
    add(P.box(0.018, 0.0024, 0.0026, x, y + 0.019, z), '#8a6342');
  };
  balde(-0.008, 0.042, 0);
  balde(0.023, 0.0338, 0.023);
  // A corda: desce de um lado até o balde pendurado, sobe pela roldana e cai do outro até o balde pousado.
  add(P.strut([-0.0078, 0.063, 0], [-0.0078, 0.083, 0], 0.0013), ROPE);
  add(tube([[-0.0078, 0.083, 0], [0, 0.0912, 0], [0.008, 0.083, 0.001], [0.018, 0.066, 0.012], [0.023, 0.055, 0.023]], 0.0007, 0.0007, 4), ROPE);
  return done();
};

/** Chafariz mineiro do século XVIII: parede caiada em moldura de pedra-sabão, frontão de volutas, cruz, duas carrancas e o tanque. */
const poçoBrasil: Kit = (P, c) => {
  const { add, done } = bench(P, 0.94), sabao = '#7f9188', cantaria = '#b9ab90', cal = '#fbf6ea';
  const Z = -0.022;
  add(P.box(0.09, 0.008, 0.07, 0, 0, 0.002), tone(cantaria, 0.82));
  // Pano caiado, soco de cantaria e pilastras de pedra-sabão com base e capitel.
  add(P.box(0.064, 0.058, 0.014, 0, 0.008, Z), cal, { grad: [0.9, 1.04, 0.008, 0.066] });
  add(P.box(0.068, 0.012, 0.017, 0, 0.008, Z), cantaria);
  for (const s of [-1, 1]) {
    add(P.box(0.0095, 0.058, 0.019, s * 0.035, 0.008, Z), sabao, { grad: [0.85, 1.08, 0, 0.07] });
    add(P.box(0.0125, 0.01, 0.022, s * 0.035, 0.008, Z), tone(sabao, 0.86));
    add(P.box(0.0125, 0.0045, 0.022, s * 0.035, 0.0615, Z), tone(sabao, 1.14));
    // Coruchéu sobre a pilastra.
    add(lathe([[0.0046, 0.072], [0.0022, 0.075], [0.0044, 0.079], [0.0016, 0.084], [0, 0.0885]], 4, s * 0.035, Z), tone(sabao, 1.02), { soft: 40 });
  }
  // Cornija em dois ressaltos.
  add(P.box(0.084, 0.0038, 0.022, 0, 0.066, Z), sabao);
  add(P.box(0.09, 0.0028, 0.026, 0, 0.0698, Z), tone(sabao, 1.14));
  // Frontão: a mesma silhueta em pedra e, à frente, o miolo caiado; volutas nas pontas.
  const front: [number, number][] = [[-0.029, 0.0725], [0.029, 0.0725], [0.025, 0.081], [0.014, 0.083], [0.011, 0.093], [0.005, 0.0975], [-0.005, 0.0975], [-0.011, 0.093], [-0.014, 0.083], [-0.025, 0.081]];
  add(slab(front, Z - 0.005, 0.01), sabao);
  add(slab(front.map(([x, y]) => [x * 0.78, 0.0725 + (y - 0.0725) * 0.8] as [number, number]), Z + 0.004, 0.0024), cal);
  for (const s of [-1, 1]) {
    add(new THREE.RingGeometry(0.0024, 0.0066, 8).translate(s * 0.0252, 0.0778, Z + 0.0068), tone(sabao, 1.1));
    add(new THREE.CircleGeometry(0.0024, 6).translate(s * 0.0252, 0.0778, Z + 0.0067), tone(sabao, 0.75));
  }
  add(new THREE.CircleGeometry(0.0058, 10).translate(0, 0.0828, Z + 0.0068), '#2f6fa8');
  // Cruz sobre o acrotério.
  add(P.box(0.011, 0.004, 0.011, 0, 0.097, Z), tone(sabao, 1.14));
  add(P.box(0.0028, 0.017, 0.0028, 0, 0.101, Z), tone(sabao, 0.9));
  add(P.box(0.011, 0.0028, 0.0028, 0, 0.1095, Z), tone(sabao, 0.9));
  // Carrancas: rosto redondo de pedra com sobrancelha, olhos, nariz, boca escura, a bica e o fio d'água.
  for (const s of [-1, 1]) {
    const x = s * 0.0155, f = Z + 0.007;
    add(new THREE.CylinderGeometry(0.0098, 0.0108, 0.0036, 7).rotateX(Q).translate(x, 0.045, f + 0.0018), sabao);
    add(P.box(0.0135, 0.003, 0.003, x, 0.0478, f + 0.0046), tone(sabao, 1.2));
    for (const e of [-1, 1]) add(new THREE.PlaneGeometry(0.003, 0.0026).translate(x + e * 0.0033, 0.0464, f + 0.0039), IRON);
    add(P.box(0.003, 0.0056, 0.0045, x, 0.0425, f + 0.0045), tone(sabao, 1.1));
    add(new THREE.PlaneGeometry(0.0078, 0.004).translate(x, 0.0388, f + 0.0039), IRON);
    add(P.box(0.0036, 0.0022, 0.009, x, 0.0372, f + 0.0085), tone(sabao, 0.9));
    add(tube([[x, 0.0382, f + 0.012], [x, 0.036, f + 0.017], [x, 0.029, f + 0.02], [x, 0.0195, f + 0.0215]], 0.0012, 0.0017, 3), '#bfe6ee', { glow: 0.25 });
  }
  // Tanque de cantaria com a água e a borda saliente.
  const tz = 0.012;
  add(new THREE.PlaneGeometry(0.06, 0.03).rotateX(-Q).translate(0, 0.0185, tz), '#3f7f8c');
  for (const s of [-1, 1]) {
    add(P.box(0.007, 0.016, 0.03, s * 0.0335, 0.008, tz), cantaria);
    add(P.box(0.009, 0.0035, 0.034, s * 0.0335, 0.024, tz), tone(sabao, 1.1));
  }
  add(P.box(0.072, 0.016, 0.007, 0, 0.008, tz + 0.0185), cantaria);
  for (const x of [-0.012, 0.012]) add(new THREE.PlaneGeometry(0.001, 0.016).translate(x, 0.016, tz + 0.0222), tone(cantaria, 0.7));
  add(P.box(0.076, 0.0035, 0.01, 0, 0.024, tz + 0.0185), tone(sabao, 1.1));
  // Um cântaro de barro esperando a vez.
  jar(add, 0.037, 0.041, 0.022, 0.0082, c.roof, 0, 6);
  return done();
};

/** Brunnen alpino: cocho de tronco escavado sobre pedras, coluna de madeira com bica de ferro, capitel e o vaso de gerânios. */
const poçoChamonix: Kit = (P) => {
  const { add, done } = bench(P, 0.91), tronco = '#8a5f3c', veio = '#d2a873', pedra = '#a3a49e';
  // Calçada de pedras sob o conjunto.
  for (const [x, z, r, k] of [[-0.031, 0.002, 0.02, 0.92], [0.02, 0.002, 0.026, 1.02]] as const) add(P.jitter(P.cyl(r, r * 1.05, 0.0028, 7, x, 0, z), 0.002, x * 700), tone(pedra, k));
  for (const x of [-0.014, 0.032]) add(P.jitter(P.box(0.012, 0.009, 0.033, x, 0.002, 0), 0.0012, x * 500), tone(pedra, 0.84));
  // O tronco: seção em U extrudada ao comprido, fechada nas duas pontas, com o topo serrado claro.
  const x0 = -0.024, x1 = 0.045, y0 = 0.01, y1 = 0.033, W = 0.018;
  const u: [number, number][] = [[-W, y1], [-W, y0 + 0.012], [-W * 0.66, y0 + 0.002], [0, y0], [W * 0.66, y0 + 0.002], [W, y0 + 0.012], [W, y1], [W * 0.66, y1], [W * 0.62, y0 + 0.011], [-W * 0.62, y0 + 0.011], [-W * 0.66, y1]];
  add(slab(u, x0, x1 - x0).rotateY(Q), tronco, { grad: [0.8, 1.12, y0, y1] });
  const end: [number, number][] = [[-W, y1], [-W, y0 + 0.012], [-W * 0.66, y0 + 0.002], [0, y0], [W * 0.66, y0 + 0.002], [W, y0 + 0.012], [W, y1]];
  for (const x of [x0, x1 - 0.006]) add(slab(end, x, 0.006).rotateY(Q), tone(tronco, 0.94));
  add(slab(end.map(([a, b]) => [a * 0.74, y0 + 0.005 + (b - y0) * 0.66] as [number, number]), x1, 0.0008).rotateY(Q), veio);
  add(new THREE.TorusGeometry(0.0055, 0.0007, 3, 7).rotateY(Q).translate(x1 + 0.0012, y0 + 0.014, 0), tone(tronco, 0.9));
  add(P.box(x1 - x0 - 0.01, 0.0012, W * 1.3, (x0 + x1) / 2, 0.0305, 0), '#4c93a6');
  add(P.box(0.02, 0.0003, 0.007, x0 + 0.02, 0.0297, 0.002), '#9fd0da');
  // Aros de ferro abraçando o tronco.
  for (const x of [-0.008, 0.029]) for (const s of [-1, 1]) add(P.box(0.0035, 0.02, 0.0012, x, 0.0135, s * (W + 0.0004)), IRON);
  // Coluna de madeira oitavada, com base de pedra, anel, capitel e o vaso.
  const cx = -0.035;
  add(P.box(0.022, 0.012, 0.022, cx, 0.001, 0), pedra);
  add(lathe([[0.0092, 0.013], [0.0082, 0.02], [0.0076, 0.066]], 6, cx), tronco, { grad: [0.82, 1.1, 0.01, 0.07] });
  for (const y of [0.024, 0.06]) add(band(0.009, y, 0.004, 6, cx), tone(tronco, 0.72));
  add(lathe([[0.0078, 0.066], [0.0125, 0.071], [0.0125, 0.0745], [0.009, 0.0765]], 6, cx), tone(tronco, 1.14));
  // Bica de ferro curva, sua roseta e o jato caindo no cocho.
  add(new THREE.CircleGeometry(0.0046, 8).rotateY(Q).translate(cx + 0.0082, 0.051, 0), IRON);
  add(tube([[cx + 0.007, 0.051, 0], [cx + 0.016, 0.056, 0], [cx + 0.023, 0.053, 0], [cx + 0.025, 0.047, 0]], 0.002, 0.0017, 5), IRON, { soft: 60 });
  add(tube([[cx + 0.025, 0.047, 0], [cx + 0.0265, 0.039, 0], [cx + 0.027, 0.0295, 0]], 0.001, 0.0015, 4), '#c4ebf2', { glow: 0.25 });
  // Vaso de barro, folhagem e flores.
  add(lathe([[0.0066, 0.0765], [0.0108, 0.0885], [0.012, 0.0885], [0.012, 0.0915]], 8, cx), '#b5603a', { soft: 30 });
  for (const [x, y, z] of [[-0.006, 0.094, 0.002], [0.006, 0.094, 0.003], [0, 0.097, -0.003]] as const) add(P.jitter(P.ico(0.0075), 0.002, x * 3000 + z * 900).translate(cx + x, y, z), '#4f8a3e');
  for (const [x, y, z] of [[-0.008, 0.099, 0.006], [0.007, 0.1, 0.005], [0, 0.105, 0], [0.002, 0.1, 0.011], [-0.005, 0.101, -0.006]] as const) add(P.oct(0.0044).translate(cx + x, y, z), '#d8342c');
  return done();
};

/** Fonte provençal: tanque oitavado de calcário, pilar central com urna e bola, quatro bicas de ferro e musgo. */
const poçoProvenca: Kit = (P) => {
  const { add, done } = bench(P), cal = '#e2d5b6', ph = Math.PI / 8;
  add(lathe([[0.043, 0], [0.043, 0.004]], 8).rotateY(ph), tone(cal, 0.8));
  // Tanque: soco, pano e o beiral moldurado, com a parede de dentro.
  add(annulus([[0.04, 0.004], [0.04, 0.008], [0.0368, 0.0095], [0.0368, 0.0215], [0.0408, 0.0245], [0.0408, 0.029], [0.033, 0.029], [0.033, 0.006]], 8, 0, 0, ph), cal, { grad: [0.84, 1.08, 0.004, 0.029] });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(new THREE.PlaneGeometry(0.018, 0.0085).translate(0, 0.0153, 0.0344).rotateY(a), tone(cal, i % 2 ? 0.9 : 0.94));
  }
  add(disc(0.034, 8, 0, 0.0225, 0).rotateY(ph), '#4f8e93');
  // Pilar: plinto, fuste, capitel, urna e bola.
  add(P.box(0.02, 0.024, 0.02, 0, 0.006, 0), tone(cal, 0.92));
  add(lathe([[0.0125, 0.03], [0.0125, 0.033], [0.0085, 0.036], [0.0074, 0.063], [0.0098, 0.066], [0.0135, 0.069], [0.0135, 0.073], [0.007, 0.0755]], 8), cal, { soft: 40, grad: [0.88, 1.06, 0.03, 0.075] });
  add(lathe([[0.005, 0.0755], [0.0042, 0.079], [0.0105, 0.085], [0.0112, 0.09], [0.0066, 0.0925], [0.0076, 0.0945], [0.0028, 0.096]], 8), tone(cal, 1.04), { soft: 45 });
  add(P.ico(0.0064).translate(0, 0.101, 0), tone(cal, 0.96), { soft: 70 });
  // Bicas de ferro nos quatro lados, com o fio d'água em arco até o tanque.
  for (let i = 0; i < 4; i++) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(i * Q + ph * 2);
    add(turn(new THREE.CircleGeometry(0.0038, 7).translate(0, 0.052, 0.0092)), IRON);
    add(turn(tube([[0, 0.052, 0.008], [0, 0.053, 0.016], [0, 0.0505, 0.0195]], 0.0017, 0.0014, 3)), IRON);
    add(turn(tube([[0, 0.0505, 0.0195], [0, 0.044, 0.025], [0, 0.034, 0.028], [0, 0.0228, 0.029]], 0.0009, 0.0013, 3)), '#cdeef2', { glow: 0.25 });
  }
  // Musgo discreto: no beiral, no pé e escorrendo sob uma bica.
  for (const [x, y, z, r] of [[0.036, 0.029, 0.008, 0.0048], [0.033, 0.029, 0.017, 0.0032], [-0.02, 0.029, -0.031, 0.004], [-0.038, 0.005, 0.014, 0.0055], [0.008, 0.067, 0.008, 0.0036]] as const) add(P.jitter(P.oct(r * 1.1), r * 0.3, x * 2000).scale(1, 0.34, 1).translate(x, y * 1, z), '#748a48');
  add(P.box(0.006, 0.012, 0.0008, 0.006, 0.0165, 0.0374), '#7d8a55');
  return done();
};

/** Sarnıç de tufo: o maciço rosado escavado, o arco de aduelas sobre a água, o degrau, as ânforas e a concha. */
const poçoCapadocia: Kit = (P) => {
  const { add, done } = bench(P), tufo = '#dcaa8a', claro = '#ecc7a8';
  const R = 0.019, S = 0.022;
  // O maciço: silhueta irregular com o vão em arco recortado, em duas fatias de fundo para a rocha não ficar chapada.
  const arc = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [Math.cos(a) * R, S + Math.sin(a) * R] as [number, number]; });
  const face: [number, number][] = [[-0.043, 0], [-R, 0], ...arc.slice().reverse(), [R, 0], [0.043, 0], [0.04, 0.026], [0.031, 0.047], [0.017, 0.058], [-0.004, 0.064], [-0.022, 0.056], [-0.036, 0.038]];
  add(P.jitter(slab(face, -0.022, 0.028), 0.0026, 7), tufo, { grad: [0.78, 1.08, 0, 0.064] });
  add(P.jitter(slab([[-0.038, 0], [0.038, 0], [0.033, 0.033], [0.016, 0.05], [-0.01, 0.054], [-0.029, 0.04]], -0.036, 0.015), 0.003, 13), tone(tufo, 0.88), { grad: [0.82, 1.08, 0, 0.055] });
  // Fundo sombreado do nicho.
  add(P.box(R * 2 + 0.002, S + R, 0.002, 0, 0, -0.0215), '#6d4a40', { grad: [0.6, 1.1, 0, 0.04] });
  // Aduelas claras em volta do arco e os dois pés-direitos.
  for (let i = 0; i < 7; i++) {
    const a = ((i + 0.5) / 7) * Math.PI;
    add(P.box(0.0098, 0.0072, 0.007, 0, -0.0036, 0).rotateZ(a - Q).translate(Math.cos(a) * (R + 0.0032), S + Math.sin(a) * (R + 0.0032), 0.0068), tone(claro, i % 2 ? 0.9 : 1.05));
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(P.box(0.0078 + (i % 2) * 0.0016, 0.0071, 0.007, s * (R + 0.0034), i * 0.0074, 0.0068), tone(claro, i % 2 ? 1 : 0.88));
  // Pombais entalhados na face.
  for (const [x, y] of [[-0.028, 0.032], [0.028, 0.03], [0.002, 0.0535]] as const) add(slab([[x - 0.0032, y], [x + 0.0032, y], [x + 0.0032, y + 0.0042], [x, y + 0.0068], [x - 0.0032, y + 0.0042]], 0.0072, 0.001), '#5a3b34');
  // Água no nicho avançando até a mureta, e o degrau.
  add(P.box(R * 2, 0.007, 0.038, 0, 0, -0.001), '#356a70');
  add(P.box(0.018, 0.0004, 0.01, -0.004, 0.007, 0.004), '#86bcc0');
  for (const s of [-1, 1]) add(P.box(0.007, 0.011, 0.014, s * (R + 0.001), 0, 0.016), tone(claro, 0.9));
  add(P.box(R * 2 + 0.012, 0.011, 0.0065, 0, 0, 0.0232), claro);
  add(P.jitter(P.box(0.03, 0.0055, 0.012, -0.003, 0, 0.0325), 0.0012, 21), tone(tufo, 1.08));
  // Ânforas encostadas de um lado e, na mureta, a concha de cobre.
  jar(add, 0.035, 0.019, 0.036, 0.0095, '#b96a45');
  handles(add, 0.035, 0.019, 0.036, 0.0095, '#a85e3e');
  jar(add, 0.03, 0.035, 0.024, 0.0075, '#c98458', 0, 6);
  add(lathe([[0.002, 0.011], [0.0052, 0.0135], [0.006, 0.017]], 8, -0.017, 0.024), '#a8653a', { soft: 50 });
  add(disc(0.0052, 8, -0.017, 0.0165, 0.024), '#5c3420');
  add(P.strut([-0.022, 0.0165, 0.024], [-0.034, 0.018, 0.03], 0.0022), '#8a5030');
  // Tufos de capim no alto e no pé.
  for (const [x, y, z] of [[-0.016, 0.059, -0.008], [0.026, 0.05, -0.014], [-0.039, 0.002, 0.017]] as const) add(P.jitter(P.oct(0.0064), 0.0018, x * 999).scale(1, 0.6, 1).translate(x, y, z), '#8a9458');
  return done();
};

// ---------------------------------------------------------------- moedas (até 60 triângulos)

/** As moedas viram em torno de x sobre quem parou no mercado: o centro delas fica na origem. */
const soup = (v: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  return g;
};
const quad = (v: number[], a: V3, b: V3, c: V3, d: V3) => v.push(...a, ...b, ...c, ...a, ...c, ...d);

/** Deben: fita de cobre dourado em espiral (duas faces) com o miolo aceso. */
const moedaEgito: Kit = (P) => {
  const { add, done } = bench(P), N = 13;
  const at = (i: number, out: number, y: number): V3 => {
    const a = (i / N) * Math.PI * 4, r = 0.0135 + (i / N) * 0.02 + out;
    return [Math.cos(a) * r, y, -Math.sin(a) * r];
  };
  for (let i = 0; i < N; i++) {
    const v: number[] = [];
    const w = (k: number) => (k === 0 || k === N ? 0.0022 : 0.0042);
    quad(v, at(i, -w(i), 0.0028), at(i, w(i), 0.0028), at(i + 1, w(i + 1), 0.0028), at(i + 1, -w(i + 1), 0.0028));
    quad(v, at(i, -w(i), -0.0028), at(i + 1, -w(i + 1), -0.0028), at(i + 1, w(i + 1), -0.0028), at(i, w(i), -0.0028));
    add(soup(v), i % 2 ? '#d99a42' : '#eab455', { glow: 0.12 });
  }
  add(P.oct(0.0068).scale(1, 0.6, 1), '#fff0c0', { glow: 1 });
  return done();
};

/** Mon: disco de bronze com o furo quadrado; o chanfro da borda é o aro que brilha. */
const moedaOriental: Kit = (P) => {
  const { add, done } = bench(P), N = 10, H = 0.0032, h = 0.0105;
  const o = (i: number, r: number, y: number): V3 => { const a = (i / N) * Math.PI * 2; return [Math.cos(a) * r, y, -Math.sin(a) * r]; };
  const s = (k: number, y: number): V3 => { const a = (k / 4) * Math.PI * 2 + Math.PI / 4; return [Math.cos(a) * h * Math.SQRT2, y, -Math.sin(a) * h * Math.SQRT2]; };
  const top: number[] = [], bottom: number[] = [], rim: number[] = [], hole: number[] = [];
  // Canto do furo de cada ponto de fora, e o triângulo a mais onde o canto muda (10 + 4 triângulos por face).
  const corner = (i: number) => Math.floor((((i + 0.5) / N) % 1) * 4);
  for (let i = 0; i < N; i++) {
    const k = corner(i), prev = corner((i + N - 1) % N);
    top.push(...s(k, H), ...o(i, 0.0305, H), ...o(i + 1, 0.0305, H));
    bottom.push(...s(k, -H), ...o(i + 1, 0.035, -H), ...o(i, 0.035, -H));
    if (k !== prev) {
      top.push(...s(prev, H), ...o(i, 0.0305, H), ...s(k, H));
      bottom.push(...s(prev, -H), ...s(k, -H), ...o(i, 0.035, -H));
    }
    quad(rim, o(i, 0.0305, H), o(i, 0.035, -H), o(i + 1, 0.035, -H), o(i + 1, 0.0305, H));
  }
  for (let k = 0; k < 4; k++) quad(hole, s(k, H), s(k + 1, H), s(k + 1, -H), s(k, -H));
  add(soup(top), '#b8893f', { glow: 0.1 });
  add(soup(bottom), '#855f30');
  add(soup(rim), '#ffe29a', { glow: 0.2 });
  add(soup(hole), '#ffe29a', { glow: 0.2 });
  return done();
};

/** Inverno: argola de braço de prata, aberta, de dois fios torcidos com um filete de ouro e as pontas em botão. */
const moedaInverno: Kit = (P) => {
  const { add, done } = bench(P), N = 20, R = 0.0255, A0 = 0.42;
  const spot = (t: number, turn: number, out: number): V3 => {
    const a = -Q + A0 + t * (Math.PI * 2 - A0 * 2), u = t * Math.PI * 6 + turn, d = R + Math.cos(u) * out;
    return [Math.cos(a) * d, Math.sin(u) * out, -Math.sin(a) * d];
  };
  const coil = (turn: number, out: number, r: number, color: Col, glow: number, n = 4) => {
    const pts = Array.from({ length: N + 1 }, (_, i) => spot(i / N, turn, out));
    add(tube(pts, r, r, n, [false, false]), color, { soft: 60, glow });
  };
  coil(0, 0.0042, 0.0048, '#a9b6c6', 0.06);
  coil(Math.PI, 0.0042, 0.0048, '#7f8da0', 0.03);
  coil(Q, 0.0072, 0.0016, GOLD, 0.35, 3);
  for (const t of [0, 1]) {
    const [x, , z] = spot(t, 0, 0);
    add(P.ico(0.0096, 0).translate(x, 0, z), '#c9d3de', { soft: 60, glow: 0.12 });
    add(P.oct(0.0042).translate(x, 0.0078, z), GOLD, { glow: 0.6 });
  }
  return done();
};

// ---------------------------------------------------------------- tesouros (o lado x negativo fica livre para o bicho)

/** Egito: jarros de alabastro selados e ânfora numa esteira de junco, e o cofrinho aberto com os anéis de ouro. */
const tesouroEgito: Kit = (P) => {
  const { add, done } = bench(P), alabastro = '#f4ead4';
  // Esteira: talas de junco em tons alternados, amarradas por dois cordões.
  for (let i = 0; i < 7; i++) add(P.box(0.0102, 0.0022, 0.064 - (i % 3) * 0.002, -0.014 + i * 0.0108, 0, 0.001), i % 2 ? '#c2994f' : '#ddbd74');
  for (const z of [-0.024, 0.026]) add(new THREE.PlaneGeometry(0.074, 0.0028).rotateX(-Q).translate(0.018, 0.0024, z), '#8a6a3a');
  const selado = (x: number, z: number, h: number, r: number) => {
    add(lathe([[r * 0.62, 0.002], [r, h * 0.62], [r * 0.56, h * 0.86], [r * 0.78, h * 0.95]], 7, x, z), alabastro, { soft: 50, grad: [0.82, 1.08, 0, h] });
    add(band(r * 0.98, h * 0.55, h * 0.07, 7, x, z), '#3f7f8a');
    add(lathe([[r * 0.86, h * 0.93], [r * 0.6, h * 1.08], [0, h * 1.16]], 7, x, z), '#8e5a3a', { soft: 50 });
  };
  selado(-0.004, -0.017, 0.046, 0.0125);
  selado(0.022, -0.022, 0.036, 0.0105);
  jar(add, 0.045, -0.009, 0.05, 0.012, '#b4643c', 0.002);
  handles(add, 0.045, -0.009, 0.05, 0.012, '#a55a36', 0.002);
  // Cofrinho: pés, caixa pintada, filetes e a tampa aberta para trás.
  const x = 0.02, z = 0.015, w = 0.034, d = 0.024;
  for (const s of [-1, 1]) add(P.box(0.0046, 0.006, d - 0.002, x + s * (w / 2 - 0.003), 0.002, z), '#4a2e1c');
  add(P.box(w, 0.013, d, x, 0.006, z), '#7a4628', { grad: [0.84, 1.08, 0.006, 0.019] });
  add(P.box(w + 0.0016, 0.0022, d + 0.0016, x, 0.0172, z), GOLD);
  for (let i = 0; i < 5; i++) add(new THREE.PlaneGeometry(0.0042, 0.0058).translate(x - 0.012 + i * 0.006, 0.0118, z + d / 2 + 0.0004), i % 2 ? '#2f6f9a' : '#d8b45a');
  add(P.box(w - 0.004, 0.0012, d - 0.004, x, 0.0192, z), '#4a2a18');
  const lid = (g: THREE.BufferGeometry) => g.rotateX(-1.95).translate(x, 0.02, z - d / 2);
  add(lid(P.box(w, 0.004, d, 0, -0.002, d / 2)), '#8a5432');
  add(lid(P.box(w - 0.006, 0.0008, d - 0.006, 0, 0.002, d / 2)), GOLD, { glow: 0.2 });
  const anel = (ax: number, y: number, az: number, tx: number, ty: number) => add(new THREE.TorusGeometry(0.0058, 0.0018, 3, 6).rotateX(tx).rotateY(ty).translate(ax, y, az), GOLD, { glow: 0.3 });
  anel(x - 0.008, 0.0215, z - 0.002, Q - 0.25, 0.4);
  anel(x + 0.004, 0.023, z + 0.002, Q + 0.3, -0.3);
  anel(x + 0.008, 0.0215, z - 0.005, Q, 1);
  anel(x + 0.024, 0.0042, z + 0.012, Q, 0);
  anel(x + 0.032, 0.0042, z + 0.001, Q, 1);
  return done();
};

/** Japão: senryōbako de madeira com ferragens sobre o furoshiki, a tampa fora do lugar e os koban ovais. */
const tesouroOriental: Kit = (P) => {
  const { add, done } = bench(P), pano = '#2f4f8a', madeira = '#b78a54', ferro = '#2e2a28';
  const cx = 0.018;
  // O pano em losango, com barra clara e as pontas amarrotadas.
  const losango = (rx: number, rz: number, y: number, col: Col) => add(slab([[rx, 0], [0, rz], [-rx, 0], [0, -rz]], 0, 0.0012).rotateX(Q).translate(cx, y, 0), col);
  losango(0.047, 0.05, 0.0012, '#e8dfc8');
  losango(0.042, 0.045, 0.0024, pano);
  for (const [x, z] of [[0.044, 0], [0, 0.047], [0, -0.047]] as const) add(P.jitter(P.ico(0.0052), 0.0018, x * 900 + z * 500).scale(1.2, 0.6, 1.2).translate(cx + x, 0.0035, z), tone(pano, 1.15));
  for (const [x, z] of [[-0.022, 0.022], [0.02, 0.026], [0.026, -0.02], [-0.02, -0.024], [0.001, 0.035]] as const) add(disc(0.0027, 6, cx + x, 0.0027, z), '#e8dfc8');
  // A caixa: paredes, alças de corda não; cantoneiras e cintas de ferro com cravos.
  const W = 0.05, H = 0.023, D = 0.029, X = cx - 0.002, Z = -0.006, Y = 0.0026;
  add(P.box(W, H, D, X, Y, Z), madeira, { grad: [0.82, 1.08, Y, Y + H] });
  for (const s of [-1, 1]) for (const t of [-1, 1]) add(P.box(0.0064, H + 0.0012, 0.0064, X + s * (W / 2 - 0.0024), Y, Z + t * (D / 2 - 0.0024)), ferro);
  for (const y of [Y, Y + H - 0.0036]) add(P.box(W + 0.0008, 0.0036, D + 0.0008, X, y, Z), ferro);
  for (const u of [-0.011, 0.011]) {
    add(P.box(0.0036, H, 0.0008, X + u, Y, Z + D / 2 + 0.0006), ferro);
    for (const y of [0.007, 0.014]) add(P.box(0.0018, 0.0018, 0.0008, X + u, Y + y, Z + D / 2 + 0.0012), '#c9b98a');
  }
  add(new THREE.CircleGeometry(0.0043, 8).translate(X, Y + 0.013, Z + D / 2 + 0.0012), ferro);
  // O ouro dentro, rente à borda.
  add(P.box(W - 0.009, 0.0012, D - 0.009, X, Y + H, Z), '#c8922e', { glow: 0.15 });
  const koban = (x: number, y: number, z: number, a: number, tilt = 0, k = 1) => {
    const g = new THREE.CylinderGeometry(0.0062, 0.0062, 0.0014, 7).scale(1, 1, 0.66).rotateX(tilt).rotateY(a).translate(x, y, z);
    add(g, tone(GOLD, k), { glow: 0.3 });
  };
  for (const [u, v, a, t] of [[-0.014, -0.003, 0.3, 0.2], [-0.004, 0.003, -0.5, -0.15], [0.007, -0.002, 0.9, 0.1], [0.015, 0.003, -0.2, 0.25]] as const) koban(X + u, Y + H + 0.0026 + Math.abs(t) * 0.006, Z + v, a, t, 1.02 + t * 0.3);
  // Tampa apoiada atrás, inclinada para fora.
  const lid = (g: THREE.BufferGeometry) => g.rotateX(-1.92).translate(X, Y + H, Z - D / 2);
  add(lid(P.box(W + 0.002, 0.0046, D, 0, -0.0046, D / 2)), tone(madeira, 0.92));
  for (const u of [-0.018, 0, 0.018]) add(lid(P.box(0.0036, 0.0062, D + 0.001, u, -0.0054, D / 2)), ferro);
  // Koban derramados em leque no pano e uma pilha.
  for (const [x, z, a] of [[0.004, 0.02, 0.5], [0.017, 0.022, -0.3], [0.03, 0.017, 1.1], [0.012, 0.031, 1.6], [-0.008, 0.026, -0.8]] as const) koban(cx + x, 0.0034, z, a);
  for (let i = 0; i < 3; i++) koban(cx + 0.034, 0.0034 + i * 0.0016, 0.001, i * 0.12 + 1.4, 0, 0.94 + (i % 2) * 0.1);
  return done();
};

/** Cofre de madeira com cintas de ferro, a tampa abaulada aberta para trás e as moedas à mostra. Centro da caixa em (`X`, `Z`). Devolve quem põe mais moedas. */
function cofre(add: Add, P: Prims, X: number, Z: number, madeira: Col, chapa: Col) {
  // Cofre: pés, caixa, cintas de ferro com cravos, fecho e a tampa de meia-volta aberta.
  const W = 0.04, D = 0.025, H = 0.018;
  add(P.box(W, H, D, X, 0.003, Z), madeira, { grad: [0.82, 1.1, 0, H] });
  for (const s of [-1, 1]) for (const t of [-1, 1]) add(P.box(0.005, 0.005, 0.005, X + s * (W / 2 - 0.002), 0, Z + t * (D / 2 - 0.002)), chapa);
  for (const u of [-0.0165, -0.006, 0.006, 0.0165]) add(P.box(0.0034, H + 0.0006, D + 0.0012, X + u, 0.003, Z), chapa);
  for (const u of [-0.0165, -0.006, 0.006, 0.0165]) for (const y of [0.007, 0.0145]) add(new THREE.PlaneGeometry(0.0018, 0.0018).translate(X + u, y + 0.0008, Z + D / 2 + 0.0015), '#e0cf9a');
  add(P.box(0.007, 0.008, 0.0014, X, 0.012, Z + D / 2 + 0.0012), '#c9a24a');
  add(P.box(W - 0.005, 0.0012, D - 0.005, X, 0.021, Z), '#b8892c', { glow: 0.15 });
  const moeda = (x: number, y: number, z: number, tx = 0, tz = 0) => add(new THREE.CircleGeometry(0.0046, 6).rotateX(-Q + tx).rotateZ(tz).translate(x, y, z), GOLD, { glow: 0.3 });
  for (const [u, v, tx, tz] of [[-0.012, -0.003, 0.3, 0.1], [-0.005, 0.004, -0.2, -0.3], [0.002, -0.004, 0.15, 0.25], [0.009, 0.003, -0.25, 0.1], [0.013, -0.004, 0.2, -0.2], [-0.001, 0.001, 0.4, 0]] as const) moeda(X + u, 0.024, Z + v, tx, tz);
  // Tampa abaulada: meio cilindro deitado, girado na dobradiça de trás.
  const lid = (g: THREE.BufferGeometry) => g.rotateX(-1.85).translate(X, 0.021, Z - D / 2);
  const bow: [number, number][] = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [Math.cos(a) * D / 2, Math.sin(a) * 0.008] as [number, number]; });
  add(lid(slab(bow, -W / 2, W).rotateY(Q).translate(0, 0, D / 2)), tone(madeira, 1.1));
  for (const u of [-0.0165, 0.0165]) add(lid(slab(bow.map(([a, b]) => [a * 1.06, b * 1.14] as [number, number]), u - 0.0017, 0.0034).rotateY(Q).translate(0, -0.0002, D / 2)), chapa);
  return moeda;
}

/** Capadócia: pithoi meio enterrados e o cofre bizantino de chapas, aberto, com moedas finas de ouro. */
const tesouroCapadocia: Kit = (P) => {
  const { add, done } = bench(P), barro = '#b8714a', chapa = '#6a6460', madeira = '#704630';
  const pithos = (x: number, z: number, r: number, h: number, tampa: boolean) => {
    // Terra revolvida em volta: o jarro sai dela pela barriga.
    add(P.jitter(P.cyl(r * 1.02, r * 1.4, 0.006, 7, x, 0, z), 0.0022, x * 800), '#b9947a');
    add(lathe([[r * 0.9, 0.003], [r, h * 0.35], [r * 0.9, h * 0.66], [r * 0.56, h * 0.84], [r * 0.72, h]], 8, x, z), barro, { soft: 50, grad: [0.76, 1.1, 0, h] });
    add(band(r * 0.965, h * 0.52, 0.0036, 8, x, z), tone(barro, 0.74));
    add(band(r * 0.72, h - 0.0024, 0.0034, 8, x, z), tone(barro, 1.14));
    if (tampa) {
      add(lathe([[r * 0.66, h], [r * 0.66, h + 0.0036], [r * 0.2, h + 0.005], [r * 0.18, h + 0.009]], 7, x, z), '#d8c0a4', { soft: 30 });
    } else {
      add(disc(r * 0.54, 8, x, h - 0.001, z), '#3a2418');
      for (const [u, v] of [[-0.25, 0], [0.2, 0.18], [0.05, -0.22]] as const) add(P.cyl(0.0034, 0.0034, 0.0012, 5, x + u * r, h - 0.0004, z + v * r), GOLD, { glow: 0.3 });
    }
  };
  pithos(-0.003, -0.02, 0.0175, 0.05, true);
  pithos(0.052, -0.01, 0.0148, 0.04, false);
  const moeda = cofre(add, P, 0.018, 0.017, madeira, chapa);
  // Moedas caídas na frente.
  for (const [x, z] of [[-0.004, 0.038], [0.008, 0.042], [0.019, 0.037], [0.042, 0.032], [0.052, 0.012]] as const) moeda(x, 0.0012, z);
  add(P.cyl(0.0044, 0.0046, 0.0055, 6, 0.049, 0, 0.022), tone(GOLD, 0.92), { glow: 0.3 });
  return done();
};

/**
 * O baú dos temas sem tesouro próprio: o cofre desenterrado, com a terra revolvida em volta, a pá fincada, o saco de couro
 * tombado que derrama moedas e a taça. A cor da madeira é a do tema.
 */
const bauEnterrado: Kit = (P, c) => {
  const { add, done } = bench(P, 1.32), terra = '#7d5f42', couro = '#9c7348';
  add(P.jitter(lathe([[0.05, 0], [0.043, 0.004], [0.03, 0.0062], [0, 0.007]], 11, 0.004, 0.002), 0.0022, 3).scale(1, 1, 0.8), terra, { soft: 40 });
  for (const [x, z, r] of [[-0.031, -0.022, 0.013], [-0.018, -0.03, 0.01], [0.033, -0.025, 0.012], [0.04, 0.004, 0.007]] as const) add(P.jitter(P.ico(r, 0), r * 0.25, x * 900).scale(1.2, 0.62, 1).translate(x, 0.003, z), tone(terra, 0.86 + r * 14), { soft: 30 });
  const moeda = cofre(add, P, 0.004, 0, new THREE.Color('#7a4a28').lerp(new THREE.Color(c.wood), 0.3), '#4e4a48');
  // O saco: bojo mole, o gargalo amarrado e a boca virada para as moedas.
  add(lathe([[0.004, 0], [0.0105, 0.003], [0.0125, 0.009], [0.009, 0.016], [0.004, 0.0195], [0.0072, 0.0245]], 8).rotateZ(-1.15).rotateY(-0.5).translate(0.03, 0.0105, 0.021), couro, { soft: 60 });
  add(band(0.0042, 0.0182, 0.0026, 7).rotateZ(-1.15).rotateY(-0.5).translate(0.03, 0.0105, 0.021), ROPE);
  for (const [x, y, z, t] of [[0.05, 0.0014, 0.03, 0], [0.055, 0.002, 0.037, 0.3], [0.047, 0.003, 0.036, -0.25], [0.058, 0.0012, 0.029, 0.1], [0.044, 0.0012, 0.041, 0.1], [0.014, 0.0045, 0.024, 0.2], [0.003, 0.0045, 0.028, -0.2], [-0.007, 0.0045, 0.022, 0.1]] as const) moeda(x, y, z, t, t);
  // A taça de ouro em pé e a pá fincada na terra.
  add(lathe([[0.0052, 0.004], [0.0016, 0.0062], [0.0014, 0.011], [0.0056, 0.0145], [0.0062, 0.021], [0.0048, 0.021], [0.003, 0.016]], 8, -0.023, 0.018), GOLD, { soft: 45, glow: 0.25 });
  add(tube([[-0.031, 0.006, -0.012], [-0.04, 0.062, -0.018]], 0.0018, 0.0016, 5), '#a07a4e', { soft: 80 });
  add(tube([[-0.0405, 0.062, -0.0235], [-0.0405, 0.0625, -0.0125]], 0.0017, 0.0017, 5), '#8a6440', { soft: 80 });
  add(P.box(0.0016, 0.017, 0.0125, -0.0306, 0.004, -0.0118), '#7d8388');
  return done();
};
export const chestGeometry = (P: Prims, c: OficioColors) => bauEnterrado(P, c);

export const POCOS = {
  'cisterna-adobe': poçoEgito,
  'poco-ido': poçoOriental,
  'chafariz': poçoBrasil,
  'cocho': poçoChamonix,
  'fonte-praca': poçoProvenca,
  'cisterna-tufo': poçoCapadocia,
  'anel-espiral': moedaEgito,
  'moeda-furada': moedaOriental,
  'argola': moedaInverno,
  'alabastro': tesouroEgito,
  'senryobako': tesouroOriental,
  'cofre-bizantino': tesouroCapadocia,
};
