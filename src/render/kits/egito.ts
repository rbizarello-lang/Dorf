import * as THREE from 'three/webgpu';
import { mulberry32 } from '../../core/rng';
import { box, cone, cyl, kit, taper, type Part } from '../lib';
import { PEAK } from '../relief';

// Kits do Egito do Nilo (T2): falésia de arenito, pilone de entrada, terraço de adobe com toldo, shaduf, ibis, crocodilo,
// boi de chifres de lira e os easter eggs (esfinge, gato, ibis em pé, pirâmide). Tudo procedural, no contrato de lib.ts
// (position, normal, color, tint, glow). O lib.ts importa este arquivo; as funções só rodam depois que os dois módulos carregaram.

type V3 = [number, number, number];

// ---------------------------------------------------------------- falésia de arenito

/** Altura da mesa de arenito em relação à serra do `relief.ts`: a falésia é baixa e de topo quase chato. */
const MESA_H = 0.58;
/**
 * Os blocos da falésia, no espaço do kit (x, z do centro, raio da parede e altura): um maciço alto, um bloco mais baixo
 * encostado nele e uma torre estreita e solta, de alturas diferentes. O conjunto cabe na pegada da serra (`PEAK_REACH`),
 * para o tileBuilder tratar as duas igual.
 */
const MESA_BLOCKS: readonly { x: number; z: number; R: number; H: number; n: number; nFar: number }[] = [
  { x: -0.05, z: 0.02, R: 0.31, H: PEAK.h * MESA_H, n: 14, nFar: 8 },
  { x: 0.29, z: 0.17, R: 0.23, H: PEAK.h * MESA_H * 0.62, n: 10, nFar: 6 },
  { x: 0.1, z: -0.3, R: 0.17, H: PEAK.h * MESA_H * 0.92, n: 8, nFar: 6 },
];

const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

/**
 * Falésia de arenito: 3 massas de alturas diferentes, cada uma uma pele contínua do talude ao topo. O contorno tem
 * contrafortes e uma ravina que se abrem para baixo, a parede inclina e ondula, a quina de cima é gasta e o topo, abaulado.
 * O estrato é só cor, em faixas estreitas e levemente inclinadas: anéis que saíam e recuavam liam como lajes empilhadas.
 * `tint = 1` na rocha (recebe a cor da instância); o pé e o topo de areia têm cor fixa. A versão leve tem a mesma
 * silhueta, com menos lados e menos anéis.
 */
export function mesaGeometry(o: { foot: THREE.ColorRepresentation; far?: boolean }): THREE.BufferGeometry {
  const rng = mulberry32(0x3e5a11);
  const foot = new THREE.Color(o.foot), cap = new THREE.Color('#dcc58c');
  const pos: number[] = [], nor: number[] = [], col: number[] = [], tint: number[] = [];
  MESA_BLOCKS.forEach(({ x: ox, z: oz, R, H, n, nFar }, k) => {
    const N = o.far ? nFar : n + 2;
    const ph = [rng() * 6.28, rng() * 6.28, rng() * 6.28], am = [0.1 + rng() * 0.06, 0.08 + rng() * 0.05, 0.05 + rng() * 0.04];
    const notchA = rng() * 6.28, notchW = 0.34 + rng() * 0.2, notchD = 0.24 + rng() * 0.1, tilt = 0.06 + rng() * 0.05, dir = rng() * 6.28, seam = rng() * 6.28;
    /** Raio do contorno no ângulo `a` e na altura `t` (0 a 1): os contrafortes somem no alto, a ravina fica funda no meio. */
    const contour = (a: number, t: number) => {
      let dn = Math.abs(a - notchA) % (Math.PI * 2);
      if (dn > Math.PI) dn = Math.PI * 2 - dn;
      const but = am[0] * Math.sin(2 * a + ph[0]) + am[1] * Math.sin(3 * a + ph[1] + t * 0.5) + am[2] * (1.5 - t) * Math.sin(6 * a + ph[2] - t * 0.6);
      return 1 + but - notchD * Math.exp(-((dn / notchW) ** 2)) * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, t + 0.15)));
    };
    // Perfil [altura, raio, parte do contorno]: talude côncavo, parede inclinada com um ombro, quina gasta e topo abaulado.
    const full: [number, number, number][] = [[-0.06, 1.42, 0.45], [0.07, 1.2, 0.6], [0.22, 1.03, 0.95], [0.42, 0.97, 1], [0.58, 0.9, 1], [0.72, 0.8, 1], [0.84, 0.72, 1], [0.94, 0.56, 1], [1, 0.3, 0.8]];
    const prof = o.far ? [full[0], full[2], full[5], full[7]] : full;
    const ring = prof.map(([t, r, w], ri) =>
      Array.from({ length: N }, (_, i) => {
        const a = ((i + (o.far ? 0 : Math.sin(i * 12.9 + k) * 0.16)) / N) * Math.PI * 2;
        const rr = R * r * (1 + (contour(a, t) - 1) * w) * (o.far ? 1 : 1 + 0.018 * Math.sin(i * 7.7 + ri * 3.1 + k));
        // O alto sobe e desce em volta: ombros e selas no lugar da beira em nível, que lia como tampo cortado.
        const lift = 1 + tilt * 2 * Math.cos(a - dir) * (rr / R) + 0.1 * t * Math.sin(3 * a + ph[0]) * (rr / R) + 0.06 * t * Math.sin(5 * a + ph[1]) * (rr / R);
        return [ox + Math.cos(a) * rr, H * (t > 0 ? t * lift : t), oz + Math.sin(a) * rr] as V3;
      }),
    );
    const v: V3[] = ring.flat();
    // O cume fica no meio do último anel, um nada acima: numa altura fixa ele virava ponta, com os gomos em estrela.
    const last = ring[ring.length - 1];
    v.push([0, 1, 2].map((h) => last.reduce((m, q) => m + q[h], 0) / N + (h === 1 ? H * 0.025 : 0)) as V3);
    const tri: [number, number, number][] = [];
    for (let ri = 0; ri + 1 < ring.length; ri++)
      for (let i = 0; i < N; i++) {
        const a = ri * N + i, b = ri * N + ((i + 1) % N), d = b + N, e = a + N;
        if ((i + ri + k) % 2) tri.push([a, e, d], [a, d, b]);
        else tri.push([a, e, b], [b, e, d]);
      }
    for (let i = 0; i < N; i++) tri.push([(ring.length - 1) * N + i, v.length - 1, (ring.length - 1) * N + ((i + 1) % N)]);
    // Normal de cada vértice: a média das faces em volta. A face entra com um terço da sua na parede, para a rocha não virar argila lisa, e quase nada no topo.
    const vn = v.map(() => new THREE.Vector3()), fn = tri.map(([a, b, d]) => new THREE.Vector3(v[b][0] - v[a][0], v[b][1] - v[a][1], v[b][2] - v[a][2]).cross(new THREE.Vector3(v[d][0] - v[a][0], v[d][1] - v[a][1], v[d][2] - v[a][2])));
    tri.forEach((t, i) => t.forEach((q) => vn[q].add(fn[i])));
    vn.forEach((q) => q.normalize());
    const c = new THREE.Color(), q = new THREE.Vector3();
    tri.forEach((t, i) => {
      fn[i].normalize();
      for (const id of t) {
        const [x, y, z] = v[id], up = vn[id].y, h = y / H;
        q.copy(vn[id]).multiplyScalar(up > 0.7 ? 12 : 2).add(fn[i]).normalize();
        // Estrato: um anel claro, um escuro, na mesma ordem de longe e com a força variando em volta; onda mais fina que os anéis se perdia
        // entre os vértices. O pé e o topo levam a areia.
        const ri = Math.floor(id / N), layer = o.far ? [0, 2, 5, 7][ri] ?? 9 : ri;
        const f = (0.94 + (layer % 2 ? 0.16 : -0.24) * (0.75 + 0.35 * Math.sin(2 * Math.atan2(z - oz, x - ox) + seam))) * (0.88 + 0.16 * Math.min(1, Math.max(0, h) * 1.3));
        const low = y < 0.015, sand = low ? 1 : smooth(0.8, 0.98, up) * smooth(0.5, 0.9, h) * 0.75;
        c.setRGB(f * 1.03, f ** 1.25 * 0.98, f ** 1.6 * 0.91).lerp(low ? foot : cap, sand);
        pos.push(x, y, z);
        nor.push(q.x, q.y, q.z);
        col.push(c.r, c.g, c.b);
        tint.push(1 - sand);
      }
    });
    // Blocos caídos no pé do maciço (só na versão cheia).
    if (k === 0 && !o.far)
      for (let j = 0; j < 5; j++) {
        const a = 0.4 + j * 1.25 + rng() * 0.4, rr = R * (1.3 + rng() * 0.2) * (1 + (contour(a, 0) - 1) * 0.6), s = 0.02 + rng() * 0.028, f = 0.9 + rng() * 0.16;
        const g = new THREE.IcosahedronGeometry(s, 0).scale(1, 0.7, 0.8).rotateY(rng() * 3).translate(ox + Math.cos(a) * rr, s * 0.25, oz + Math.sin(a) * rr);
        const gp = g.getAttribute('position'), gn = g.getAttribute('normal');
        for (let u = 0; u < gp.count; u++) {
          pos.push(gp.getX(u), gp.getY(u), gp.getZ(u));
          nor.push(gn.getX(u), gn.getY(u), gn.getZ(u));
          col.push(f * 1.03, f * 0.98, f * 0.9);
          tint.push(1);
        }
      }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 1));
  g.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(tint.length), 1));
  return g;
}

// ---------------------------------------------------------------- pilone (portal da trilha)

/** Pilone de entrada da vila: duas torres de paredes inclinadas, cornija na cor do topo, travessa com o disco solar alado e dois mastros com flâmulas. */
export function pylonGateGeometry([main, top]: [string, string]): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (const s of [-1, 1]) {
    const x = s * 0.128;
    parts.push(
      { geo: taper(box(0.078, 0.17, 0.054, x, 0), 0.8), color: main, grad: [0.84, 1.06, 0, 0.17] },
      // Cornija (garganta egípcia) e um friso fino abaixo dela.
      { geo: box(0.09, 0.008, 0.064, x, 0.166), color: main },
      { geo: box(0.066, 0.007, 0.056, x, 0.152), color: top },
      // Mastro e flâmula: a flâmula é a cor do topo (lápis-lazúli).
      { geo: cyl(0.0022, 0.0022, 0.12, 4, x + s * 0.026, 0.17, 0.03), color: '#6a4a2a' },
      { geo: box(0.0015, 0.026, 0.014, x + s * 0.026, 0.262, 0.037), color: top },
    );
  }
  parts.push(
    // Travessa entre as torres e o disco alado no centro.
    { geo: box(0.2, 0.024, 0.04, 0, 0.12), color: main, grad: [0.9, 1.05, 0.12, 0.144] },
    { geo: box(0.2, 0.004, 0.046, 0, 0.144), color: main, grad: [0.85, 0.85, 0, 1] },
    { geo: box(0.2, 0.004, 0.042, 0, 0.12), color: top },
    { geo: cyl(0.012, 0.012, 0.004, 8, 0, 0).rotateX(Math.PI / 2).translate(0, 0.132, 0.021), color: '#e0b84a', glow: 0.3 },
    ...[-1, 1].map((s) => ({ geo: box(0.036, 0.007, 0.004, s * 0.03, 0.131, 0.021), color: top })),
  );
  return kit(parts);
}

// ---------------------------------------------------------------- casa de terraço e toldo

/** Medidas da casa de terraço (a mesma entrada de BODY em lib.ts). */
export const TERRACE = { w: 0.13, h: 0.085, d: 0.12 };
/** Sala do andar de cima: ocupa o fundo do terraço. */
const ROOM = { w: 0.074, h: 0.05, d: 0.058, x: -0.022, z: -0.026 };
const SLAB = 0.014;

/** Partes que a `wallGeometry` acrescenta ao cubo: sala do andar de cima, escada externa e vão da porta de cima. */
export function terraceWallParts(win: THREE.ColorRepresentation, door: THREE.ColorRepresentation, bright = 1, rim = false): Part[] {
  const { w, h, d } = TERRACE;
  const y0 = h + SLAB;
  const parts: Part[] = [
    { geo: box(ROOM.w, ROOM.h, ROOM.d, ROOM.x, y0, ROOM.z), color: '#fff', tint: 1, bands: { ys: [y0 + ROOM.h * 0.25], f: [0.85, 1] } },
    // Porta e janelinha da sala (planos colados à parede da frente).
    { geo: new THREE.PlaneGeometry(0.02, 0.03).translate(ROOM.x - 0.014, y0 + 0.015, ROOM.z + ROOM.d / 2 + 0.0035), color: door },
    { geo: new THREE.PlaneGeometry(0.016, 0.02).translate(ROOM.x + 0.018, y0 + 0.026, ROOM.z + ROOM.d / 2 + 0.0035), color: win, glow: bright },
  ];
  // Terraço egípcio (`roof: 'terraco'`): o parapeito é a parede que passa do piso, em volta da parte aberta (a sala do andar de
  // cima fecha o canto do fundo e a escada chega pela lateral +x, onde a mureta abre).
  if (rim) {
    const t = 0.009, hh = 0.016, e = 0.003;
    parts.push(
      { geo: box(w + 2 * e, hh, t, 0, y0, d / 2 + e - t / 2), color: '#fff', tint: 1 },
      { geo: box(t, hh, d + 2 * e - t, -w / 2 - e + t / 2, y0, -t / 2), color: '#fff', tint: 1 },
      { geo: box(w / 2 + e - (ROOM.x + ROOM.w / 2), hh, t, (w / 2 + e + ROOM.x + ROOM.w / 2) / 2, y0, -d / 2 - e + t / 2), color: '#fff', tint: 1 },
      { geo: box(t, hh, d * 0.42, w / 2 + e - t / 2, y0, d / 2 + e - d * 0.21), color: '#fff', tint: 1 },
    );
  }
  // Escada externa pela lateral +x: sobe de frente para trás, até a altura do terraço.
  const n = 5;
  for (let i = 0; i < n; i++) {
    const hh = ((i + 1) / n) * (h + 0.004);
    parts.push({ geo: box(0.024, hh, 0.02, w / 2 + 0.012, 0, d / 2 - 0.016 - i * 0.02), color: '#fff', tint: 1, grad: [0.88, 1, 0, 0.09] });
  }
  return parts;
}

/**
 * Telhado do terraço (`awning`): laje do cubo, laje da sala do andar de cima e o toldo de cana listrado em lapis-lazúli,
 * marfim e ocre sobre a frente do terraço, com dois esteios. Laje com `tint = 1`; toldo e esteios têm cor fixa.
 */
export function awningRoofParts(plain = false): { parts: Part[]; top: number } {
  const { w, h, d } = TERRACE;
  const y0 = h + SLAB;
  const parts: Part[] = [
    { geo: box(w + 0.01, SLAB, d + 0.01, 0, h), color: '#fff', tint: 1 },
    { geo: box(ROOM.w + 0.008, 0.012, ROOM.d + 0.008, ROOM.x, y0 + ROOM.h), color: '#fff', tint: 1 },
  ];
  // Mureta baixa no lado da escada e no fundo (no terraço egípcio o parapeito vem com a parede).
  if (!plain) {
    parts.push(
      { geo: box(0.008, 0.01, d + 0.01, -w / 2 - 0.001, h + SLAB), color: '#fff', tint: 1 },
      { geo: box(w + 0.01, 0.01, 0.008, 0, h + SLAB, -d / 2), color: '#fff', tint: 1 },
    );
  }
  // Toldo: sobre a metade da frente do terraço, caindo para a frente, com listras no sentido do declive. Liso (`plain`), é a
  // esteira de junco, em dois tons de palha.
  const colors = plain ? ['#b89a5c', '#c4a868', '#b89a5c', '#ad9054'] : ['#2a4b8d', '#efe6cf', '#b5533a', '#efe6cf'];
  const z0 = d / 2 + 0.012, z1 = 0.012, yHi = y0 + 0.052, yLo = y0 + 0.034;
  const len = Math.hypot(z0 - z1, yHi - yLo), tilt = Math.atan2(yHi - yLo, z0 - z1);
  const sw = 0.02;
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * sw + 0.012;
    if (x - sw / 2 < -w / 2 || x + sw / 2 > w / 2 + 0.004) continue;
    parts.push({ geo: new THREE.BoxGeometry(sw * 0.96, 0.003, len).rotateX(tilt).translate(x, (yHi + yLo) / 2, (z0 + z1) / 2), color: colors[i % colors.length] });
  }
  // Esteios na beira da frente.
  for (const x of [-0.044, 0.05]) parts.push({ geo: cyl(0.0026, 0.0026, yLo - y0 + 0.004, 4, x, y0 - 0.002, z0 - 0.006), color: '#5a4026' });
  return { parts, top: y0 + ROOM.h + 0.012 };
}

// ---------------------------------------------------------------- shaduf

/** Shaduf: poste de dois esteios, braço com o balde de couro numa ponta (sobre a água, +x) e o contrapeso de barro na outra. */
export function shadufGeometry(): THREE.BufferGeometry {
  const wood = '#6a4a2a';
  const mud = '#8a6a44';
  return kit([
    { geo: box(0.05, 0.008, 0.03, 0, 0), color: mud, grad: [0.8, 1, 0, 0.008] },
    // Dois esteios de barro e a travessa de cima.
    ...[-0.008, 0.008].map((z) => ({ geo: box(0.01, 0.07, 0.008, 0, 0.004, z), color: mud, grad: [0.85, 1.05, 0, 0.07] as [number, number, number, number] })),
    { geo: box(0.012, 0.008, 0.028, 0, 0.074), color: mud },
    // Braço: levemente inclinado, a ponta do balde mais baixa.
    { geo: box(0.1, 0.004, 0.004, 0.008, 0.08).rotateZ(-0.12), color: wood },
    // Contrapeso (bola de barro) na ponta de trás.
    { geo: new THREE.IcosahedronGeometry(0.01, 0).translate(-0.04, 0.092, 0), color: mud },
    // Corda e balde.
    { geo: cyl(0.0007, 0.0007, 0.04, 3, 0.058, 0.042), color: '#cdb98a' },
    { geo: cyl(0.0065, 0.005, 0.01, 6, 0.058, 0.034), color: '#7a5030' },
  ]);
}

// ---------------------------------------------------------------- animais

/** Íbis sagrado: corpo branco, cabeça e ponta da cauda pretas, bico longo e curvo, pernas finas. A cor da instância tinge o corpo. */
export function ibisGeometry(): THREE.BufferGeometry {
  const dark = '#2a2628';
  return kit([
    { geo: new THREE.IcosahedronGeometry(0.0105, 0).scale(1.7, 1, 1).translate(0, 0.034, 0), color: '#fff', tint: 1 },
    { geo: box(0.006, 0.026, 0.006, 0.013, 0.036).rotateZ(-0.35), color: '#fff', tint: 1 },
    { geo: box(0.009, 0.008, 0.008, 0.02, 0.063), color: dark },
    // Bico em foice: dois segmentos que descem.
    { geo: cone(0.0028, 0.016, 3).rotateZ(-Math.PI / 2 - 0.15).translate(0.025, 0.063, 0), color: dark },
    { geo: cone(0.002, 0.01, 3).rotateZ(-Math.PI / 2 - 0.95).translate(0.038, 0.06, 0), color: dark },
    { geo: box(0.01, 0.004, 0.008, -0.019, 0.033), color: dark },
    ...[0.004, -0.004].map((z) => ({ geo: cyl(0.0009, 0.0009, 0.026, 3, 0.002, 0.006, z), color: '#4a3a34' })),
  ]);
}

/** Crocodilo do Nilo: corpo baixo e comprido, cauda afilada, focinho largo, olhos salientes e escudos no dorso. A cor da instância tinge o couro. */
export function crocodileGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [
    { geo: box(0.05, 0.011, 0.021, 0, 0.004), color: '#fff', tint: 1 },
    // Cauda: dois segmentos que afinam para trás.
    { geo: box(0.03, 0.008, 0.015, -0.038, 0.004), color: '#fff', tint: 1 },
    { geo: box(0.026, 0.006, 0.009, -0.066, 0.004), color: '#fff', tint: 1 },
    { geo: box(0.03, 0.007, 0.012, 0.037, 0.004), color: '#fff', tint: 1 },
    { geo: box(0.014, 0.006, 0.014, 0.027, 0.011), color: '#fff', tint: 1 },
    ...[0.007, -0.007].map((z) => ({ geo: box(0.004, 0.004, 0.004, 0.027, 0.016, z), color: '#e8d890' })),
    // Escudos do dorso: fileira de cubinhos escuros.
    ...[-0.022, -0.012, -0.002, 0.008, 0.018].map((x) => ({ geo: box(0.006, 0.004, 0.009, x, 0.015), color: '#3a4a32' })),
  ];
  // Patas curtas e abertas.
  for (const [x, z] of [[0.016, 0.014], [0.016, -0.014], [-0.014, 0.014], [-0.014, -0.014]]) parts.push({ geo: box(0.01, 0.005, 0.006, x, 0, z), color: '#4a5a3a' });
  return kit(parts);
}

/** Boi de chifres de lira (gado do Egito antigo): o corpo da vaca com chifres que sobem e se fecham. A cor da instância tinge o couro. */
export function oxGeometry(): THREE.BufferGeometry {
  const leg = (x: number, z: number) => ({ geo: box(0.006, 0.022, 0.006, x, 0, z), color: '#3a3230' });
  const horn = (s: number): Part[] => [
    { geo: cone(0.003, 0.02, 4).rotateX(-s * 0.7).translate(0.036, 0.04, s * 0.008), color: '#e8dcc0' },
    { geo: cone(0.002, 0.016, 4).rotateX(s * 0.35).translate(0.036, 0.057, s * 0.02), color: '#e8dcc0' },
  ];
  return kit([
    { geo: box(0.054, 0.027, 0.024, 0, 0.022), color: '#fff', tint: 1 },
    { geo: box(0.018, 0.018, 0.016, 0.034, 0.03), color: '#fff', tint: 1 },
    { geo: box(0.006, 0.006, 0.016, 0.044, 0.028), color: '#2a2220' },
    ...horn(1),
    ...horn(-1),
    { geo: box(0.004, 0.018, 0.003, -0.028, 0.024), color: '#3a3230' },
    leg(0.019, 0.008), leg(0.019, -0.008), leg(-0.019, 0.008), leg(-0.019, -0.008),
  ]);
}

// ---------------------------------------------------------------- easter eggs

// A esfinge e a pirâmide são esculpidas em kits/segredos.ts (`esfingeGeometry`, `piramideGeometry`).
