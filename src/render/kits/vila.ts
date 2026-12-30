import * as THREE from 'three/webgpu';
import { box, cone, cyl, jitter, kit, strut, type Part } from '../lib';
import type { PropKit } from '../../themes/types';
import { tuft } from './arvore';

// Detalhes vivos (onda V do plano visual, `Theme.details`): os enfeites de quintal e de rua da vila e o espantalho da lavoura.
// Seguem o contrato dos kits de lib.ts: cor por vértice, `tint` (1 = a cor da instância tinge a parte) e `glow`. Pé na origem e a
// frente em +z (o lado que olha para a rua). Tudo no molde dos aldeões (uma pessoa tem 0,05 de altura) e ampliado no fim.

/** Ampliação do molde: os aldeões usam 1,4; o enfeite vai a 2, a meio caminho das casas (que têm o dobro da escala de quem mora nelas), para ler do zoom de jogo. */
const PROP_SCALE = 2;

/** Cilindro sem tampas (aros, corpo de jarro): metade dos triângulos do `cyl`. */
const tube = (rt: number, rb: number, h: number, seg: number, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, true).translate(x, y + h / 2, z);

/** Bloco de pé na origem que afina para cima (`k` = fração da base que sobra no topo). */
const taperBox = (w: number, h: number, d: number, k: number) => new THREE.CylinderGeometry((Math.SQRT1_2 * k), Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(w, h, d).translate(0, h / 2, 0);

/** Sólido de revolução de pé na origem: o perfil vem em pares [raio, altura], de baixo para cima. */
const lathe = (pts: [number, number][], seg: number) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/** Pirâmide de base quadrada (`half` = meia largura da base), de pé em `y`. */
const pyramid = (half: number, h: number, y: number) => new THREE.ConeGeometry(half * Math.SQRT2, h, 4).rotateY(Math.PI / 4).translate(0, y + h / 2, 0);

/**
 * Pano pendurado pela beira de cima (na origem), de duas faces: preso no fio e solto embaixo, ondula em `z` a partir de `ph`. `shirt` abre as mangas
 * dos lados do alto. O pé sai um pouco torto, porque barra em nível lê como tábua.
 */
function cloth(w: number, h: number, ph: number, shirt: boolean): THREE.BufferGeometry {
  const at = (u: number, v: number): [number, number, number] => [(u - 0.5) * w * (1 - 0.08 * v * Math.sin(ph)), -h * v * (1 + 0.07 * Math.sin(u * 4 + ph)), h * 0.17 * v * Math.sin(u * 5.2 + v * 1.3 + ph)];
  const quads: [number, number, number][][] = [], N = 3;
  for (let i = 0; i < N; i++) quads.push([at(i / N, 0), at(i / N, 1), at((i + 1) / N, 1), at((i + 1) / N, 0)]);
  if (shirt) for (const s of [-1, 1]) quads.push([[s * w * 0.46, 0, 0], [s * w * 0.46, -h * 0.34, 0], [s * w * 0.98, -h * 0.56, h * 0.05], [s * w * 1.06, -h * 0.26, h * 0.05]]);
  const pos = quads.flatMap(([a, b, c, d]) => [a, b, c, a, c, d, a, c, b, a, d, c]).flat();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Enfeite de vila. A cor da instância tinge o que é pano, toldo, planta, barro ou pedra (o tema escolhe as cores em `details.props`);
 * a madeira usa a cor do tronco do tema.
 */
export function propGeometry(prop: PropKit, wood: THREE.ColorRepresentation): THREE.BufferGeometry {
  const parts: Part[] = [];
  switch (prop) {
    case 'varal': {
      // Dois esteios que cedem ao peso, o fio com barriga e a roupa: lençol, camisa de mangas abertas, toalha e outro lençol, dois na
      // cor da instância e dois crus. Cada peça ondula no vento e vira um pouco no fio: chapa reta lia como placa pregada.
      parts.push({ geo: strut([-0.0355, 0, 0], [-0.038, 0.043, 0], 0.002), color: wood }, { geo: strut([0.0355, 0, 0], [0.038, 0.043, 0], 0.002), color: wood });
      const line = (x: number) => 0.0395 - 0.0022 * (1 - (x / 0.0375) ** 2), knots = [-0.0375, 0, 0.0375];
      for (let i = 0; i < 2; i++) parts.push({ geo: strut([knots[i], line(knots[i]), 0], [knots[i + 1], line(knots[i + 1]), 0], 0.0005), color: '#d8d0c0' });
      const wear: [number, number, number, boolean, boolean][] = [[-0.0245, 0.0135, 0.022, false, false], [-0.0085, 0.0105, 0.015, true, true], [0.0085, 0.01, 0.0235, true, false], [0.0245, 0.0135, 0.0165, false, false]];
      wear.forEach(([x, w, h, dyed, shirt], i) => parts.push({ geo: cloth(w, h, 0.9 + i * 1.7, shirt).rotateY((i % 2 ? -1 : 1) * (0.2 + i * 0.09)).translate(x, line(x), 0), color: dyed ? '#ffffff' : '#f3eee2', tint: dyed ? 1 : 0, grad: [0.84, 1.04, line(x) - h, line(x)] }));
      break;
    }
    case 'banca': {
      // Banca de feira: mesa, quatro esteios, toldo listrado caindo para a frente (cor da instância e cru) e três montes de mercadoria.
      parts.push({ geo: box(0.05, 0.003, 0.026, 0, 0.016, 0), color: wood });
      for (const x of [-0.022, 0.022]) parts.push({ geo: box(0.003, 0.016, 0.022, x, 0, 0), color: wood });
      for (const x of [-0.0245, 0.0245]) parts.push({ geo: box(0.0022, 0.047, 0.0022, x, 0, -0.013), color: wood }, { geo: box(0.0022, 0.037, 0.0022, x, 0, 0.015), color: wood });
      for (let i = 0; i < 4; i++) parts.push({ geo: box(0.0136, 0.0014, 0.036).rotateX(0.33).translate(-0.0204 + i * 0.0136, 0.0412, 0.001), color: i % 2 ? '#f3eee2' : '#ffffff', tint: i % 2 ? 0 : 1 });
      for (const [x, c] of [[-0.014, '#d9772b'], [0.001, '#86a83c'], [0.015, '#c2452f']] as const) parts.push({ geo: new THREE.OctahedronGeometry(0.0058, 0).scale(1, 0.7, 1).translate(x, 0.0225, 0.002), color: c });
      parts.push({ geo: box(0.012, 0.008, 0.011, 0.037, 0, 0.004), color: wood, grad: [0.85, 1.08, 0, 0.008] });
      break;
    }
    case 'barris': {
      // Dois barris de pé (um com aros), um deitado e um saco na cor da instância.
      const barrel = '#8a5a34';
      parts.push({ geo: cyl(0.0082, 0.0082, 0.02, 8, -0.01, 0, 0), color: barrel, grad: [0.8, 1.08, 0, 0.02] });
      for (const y of [0.004, 0.014]) parts.push({ geo: tube(0.0087, 0.0087, 0.002, 8, -0.01, y, 0), color: '#4a4038' });
      parts.push({ geo: cyl(0.007, 0.007, 0.017, 7, 0.008, 0, -0.008), color: barrel, grad: [0.78, 1.04, 0, 0.017] });
      parts.push({ geo: cyl(0.007, 0.007, 0.018, 7).rotateX(Math.PI / 2).translate(0.011, 0.007, 0.012), color: barrel });
      parts.push({ geo: jitter(new THREE.IcosahedronGeometry(0.0075, 0), 0.001, 0x5ac0).scale(1, 0.8, 0.9).translate(-0.012, 0.006, 0.016), color: '#ffffff', tint: 1, grad: [0.82, 1.05, 0, 0.012] });
      break;
    }
    case 'lenha': {
      // Lenha empilhada entre duas estacas, com uma água de telhado na cor da instância: as pontas claras das toras olham para a rua.
      const rows = [3, 2, 1];
      rows.forEach((n, row) => {
        for (let i = 0; i < n; i++) parts.push({ geo: cyl(0.0052, 0.0052, 0.032, 6).rotateX(Math.PI / 2).translate((i - (n - 1) / 2) * 0.0108, 0.0052 + row * 0.0092, 0), color: row % 2 ? '#b08a5a' : '#a27a4c', grad: [0.82, 1.1, 0, 0.03] });
      });
      // Quatro esteios, um em cada canto, com a travessa da frente: com dois no meio a água do telhado parecia solta no ar.
      for (const x of [-0.02, 0.02]) for (const z of [-0.0145, 0.0145]) parts.push({ geo: box(0.0026, 0.0325 - z * 0.2, 0.0026, x, 0, z), color: wood });
      parts.push({ geo: box(0.044, 0.0024, 0.0024, 0, 0.0278, 0.0145), color: wood });
      parts.push({ geo: box(0.048, 0.0026, 0.039).rotateX(0.2).translate(0, 0.0325, 0), color: '#ffffff', tint: 1, grad: [0.86, 1.06, 0.028, 0.04] });
      break;
    }
    case 'canteiro': {
      // Horta: terra revolvida, três fileiras de quatro pés (cor da instância, com dois repolhos claros) e uma cerquinha atrás.
      parts.push({ geo: box(0.052, 0.004, 0.036), color: '#5a4030', grad: [0.85, 1.05, 0, 0.004] });
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const pale = (r * 4 + c) % 5 === 2;
        parts.push(tuft(0.0056, [-0.018 + c * 0.012, 0.0072, -0.011 + r * 0.011], r * 4 + c, 1, { s: [1, pale ? 0.7 : 1.05, 1], flat: 0, light: [0.72, 1.12], ...(pale ? { color: '#cfe0a8' } : {}) }));
      }
      parts.push({ geo: box(0.056, 0.0016, 0.0014, 0, 0.008, -0.02), color: wood });
      for (const x of [-0.026, -0.009, 0.009, 0.026]) parts.push({ geo: box(0.0018, 0.012, 0.0018, x, 0, -0.02), color: wood });
      break;
    }
    case 'anforas': {
      // Três ânforas de barro (cor da instância) sobre uma esteira; uma deitada.
      parts.push({ geo: box(0.05, 0.0012, 0.034), color: '#c9b27c' });
      const jar = (x: number, z: number, s: number, lying = false) => {
        const body = [tube(0.0078 * s, 0.004 * s, 0.017 * s, 6, 0, 0.001), tube(0.0036 * s, 0.0078 * s, 0.006 * s, 6, 0, 0.018 * s), cyl(0.0046 * s, 0.0036 * s, 0.0045 * s, 6, 0, 0.024 * s), cyl(0.004 * s, 0.004 * s, 0.001, 6, 0, 0.001)];
        for (const g of body) parts.push({ geo: (lying ? g.rotateZ(-1.35).translate(0, 0.0075 * s, 0) : g).translate(x, 0.0012, z), color: '#ffffff', tint: 1, grad: [0.78, 1.08, 0, 0.03 * s] });
      };
      jar(-0.013, -0.004, 1.15);
      jar(0.006, -0.008, 0.9);
      jar(0.004, 0.01, 1, true);
      break;
    }
    case 'toro': {
      // Lanterna de pedra (tōrō): base, haste, mesa, a caixa da luz com as quatro janelas acesas à noite, chapéu e remate.
      const stone = (geo: THREE.BufferGeometry, y0: number, y1: number): Part => ({ geo, color: '#ffffff', tint: 1, grad: [0.82, 1.06, y0, y1] });
      parts.push(stone(cyl(0.0085, 0.0105, 0.0045, 6), 0, 0.0045), stone(cyl(0.003, 0.0042, 0.02, 6, 0, 0.0045), 0.0045, 0.0245), stone(cyl(0.0088, 0.0058, 0.003, 6, 0, 0.0245), 0.0245, 0.0275));
      parts.push(stone(box(0.0085, 0.009, 0.0085, 0, 0.0275), 0.0275, 0.0365));
      parts.push({ geo: box(0.0089, 0.005, 0.0046, 0, 0.0295), color: '#ffd98a', glow: 0.8 }, { geo: box(0.0046, 0.005, 0.0089, 0, 0.0295), color: '#ffd98a', glow: 0.8 });
      parts.push(stone(cone(0.0125, 0.0075, 6, 0, 0.0365), 0.0365, 0.044), stone(new THREE.OctahedronGeometry(0.0026, 0).translate(0, 0.0455, 0), 0.043, 0.048));
      break;
    }
    case 'secador': {
      // Secador de peixe (hjell): dois cavaletes, a cumeeira, duas varas e os peixes pendurados em três fiadas.
      for (const x of [-0.031, 0.031]) for (const z of [-0.013, 0.013]) parts.push({ geo: strut([x, 0, z], [x, 0.043, 0], 0.002), color: wood });
      parts.push({ geo: box(0.068, 0.0016, 0.0016, 0, 0.042, 0), color: wood });
      for (const z of [-0.0062, 0.0062]) parts.push({ geo: box(0.066, 0.0013, 0.0013, 0, 0.0225, z), color: wood });
      for (let i = 0; i < 4; i++) {
        const x = -0.021 + i * 0.014;
        parts.push({ geo: box(0.0046, 0.012, 0.003, x, 0.029, 0), color: '#e4dcc8', grad: [0.8, 1.05, 0.029, 0.041] });
        parts.push({ geo: box(0.0046, 0.011, 0.003, x + 0.005, 0.011, (i % 2 ? 1 : -1) * 0.0062), color: '#d8cfb8', grad: [0.8, 1.05, 0.011, 0.022] });
      }
      break;
    }
    case 'rede': {
      // Rede de pesca secando em três varas (a malha na cor da instância, em barriga entre uma vara e outra), boias e um cesto. Os panos
      // da malha vão em ziguezague, como rede jogada sobre as varas: de quina ela não some.
      for (const x of [-0.032, 0, 0.032]) parts.push({ geo: cyl(0.0014, 0.0018, 0.04, 4, x, 0, 0), color: wood });
      for (const x0 of [-0.032, 0]) {
        for (let i = 0; i < 3; i++) {
          const sag = i === 1 ? 0.006 : 0.002;
          parts.push({ geo: box(0.0118, 0.02 - sag, 0.0009, 0, 0.016 - sag, 0).rotateY(i % 2 ? -0.5 : 0.5).translate(x0 + 0.0056 + i * 0.0104, 0, 0), color: '#ffffff', tint: 1, grad: [0.7, 1.08, 0.01, 0.036] });
        }
      }
      for (const x of [-0.024, -0.008, 0.01, 0.025]) parts.push({ geo: new THREE.OctahedronGeometry(0.0024, 0).translate(x, 0.037 - Math.abs(Math.abs(x) - 0.016) * 0.25, 0.0012), color: '#d98a3a' });
      parts.push({ geo: cyl(0.0075, 0.0055, 0.008, 6, 0.018, 0, 0.014), color: '#b89a62', grad: [0.8, 1.08, 0, 0.008] });
      break;
    }
    case 'feno': {
      // Meda de feno em volta de uma vara: um monte abaulado que estreita para cima, com mechas soltas penteadas para baixo na beirada
      // (o cilindro com um cone em cima lia como um pião de papel) e a ponta da vara de fora.
      parts.push({ geo: jitter(lathe([[0.0142, 0], [0.0166, 0.0055], [0.0158, 0.013], [0.0112, 0.0235], [0.0042, 0.0318], [0, 0.0342]], 10), 0.0007, 0xfe70), color: '#ffffff', tint: 1, grad: [0.7, 1.12, 0, 0.034] });
      for (let k = 0; k < 11; k++) {
        const a = k * 2.39996, row = k % 3, r = [0.0163, 0.0148, 0.0098][row], y = [0.0104, 0.0185, 0.0268][row], c = Math.cos(a), s = Math.sin(a), out = r + 0.0028, drop = 0.0095 - row * 0.0012;
        parts.push({ geo: strut([c * r * 0.93, y, s * r * 0.93], [c * out, y - drop, s * out], 0.0009), color: '#ffffff', tint: 1, grad: [0.78 + (k % 4) * 0.07, 1.14, y - drop, y] });
      }
      parts.push({ geo: cyl(0.001, 0.001, 0.008, 4, 0, 0.032), color: wood });
      break;
    }
    case 'bebedouro': {
      // Bebedouro de aldeia de montanha: cocho comprido (cor da instância), a água dentro, o esteio com a bica e o fio d'água.
      parts.push({ geo: box(0.046, 0.0105, 0.017), color: '#ffffff', tint: 1, grad: [0.8, 1.05, 0, 0.0105] });
      parts.push({ geo: box(0.041, 0.001, 0.012, 0, 0.0102), color: '#5f93ad' });
      parts.push({ geo: box(0.0042, 0.026, 0.0042, -0.0255, 0, 0), color: wood });
      parts.push({ geo: strut([-0.0245, 0.021, 0], [-0.0155, 0.0195, 0], 0.0018), color: wood });
      parts.push({ geo: box(0.0011, 0.0085, 0.0011, -0.0152, 0.0108, 0), color: '#cfe4ee' });
      break;
    }
    case 'vasos': {
      // Três vasos de barro de tamanhos diferentes: a planta de cada um leva a cor da instância (um deles, um pé mais alto).
      const clay = '#b5653a';
      const pots: [number, number, number, number][] = [[-0.013, 0.004, 0.0062, 0.009], [0.002, -0.006, 0.0052, 0.0075], [0.014, 0.006, 0.0046, 0.0065]];
      pots.forEach(([x, z, r, h], i) => {
        // Vaso de barriga com a borda virada.
        parts.push({ geo: lathe([[r * 0.62, 0], [r * 0.95, h * 0.5], [r * 0.84, h * 0.84], [r * 1.05, h], [0, h * 0.94]], 7).translate(x, 0, z), color: clay, grad: [0.78, 1.1, 0, h] });
        parts.push(i === 1
          ? tuft(r * 0.95, [x, h + 0.0075, z], 0x7c, 0, { small: true, s: [1, 1.7, 1], flat: 0.1 })
          : tuft(r * 1.25, [x, h + r * 0.6, z], 0x7a + i, 0, { small: true, s: [1, 0.85, 1], flat: 0.1 }));
      });
      break;
    }
    case 'cestos': {
      // Dois cestos de palha cheios (a colheita leva a cor da instância) e um vazio, tombado.
      const straw = '#c9a45c', rim = '#9a7a3e';
      for (const [x, z, r] of [[-0.011, 0.002, 0.0085], [0.008, -0.005, 0.0072]] as const) {
        parts.push({ geo: cyl(r, r * 0.74, 0.0095, 7, x, 0, z), color: straw, grad: [0.78, 1.06, 0, 0.0095] });
        parts.push({ geo: tube(r * 1.06, r * 1.06, 0.0018, 7, x, 0.0085, z), color: rim });
        // A colheita: um monte de frutos redondos que passa da borda.
        for (let k = 0; k < 6; k++) {
          const a = k * 1.2566 + r * 90, q = k === 5 ? 0 : r * 0.56, w = r * 0.42;
          parts.push({ geo: new THREE.OctahedronGeometry(w, 0).rotateY(k).translate(x + Math.cos(a) * q, k === 5 ? 0.0132 : 0.0108, z + Math.sin(a) * q), color: '#ffffff', tint: 1, round: true, grad: [0.72, 1.1, 0.008, 0.0165] });
        }
      }
      parts.push({ geo: tube(0.0068, 0.005, 0.009, 7).rotateZ(1.35).translate(0.02, 0.0062, 0.011), color: straw, grad: [0.8, 1.05, 0, 0.013] });
      break;
    }
    case 'sacos': {
      // Sacos de aniagem: dois de pé, encostados, e um deitado por cima (pano na cor da instância, a boca amarrada mais escura).
      const sack = (x: number, z: number, r: number, lean: number): Part[] => {
        // O saco assenta largo, afina na amarra e abre em babado; a amarra é uma cinta escura.
        const h = r * 2.5, pose = (g: THREE.BufferGeometry) => g.scale(1, 1, 0.84).rotateZ(lean).translate(x, 0, z);
        return [
          { geo: pose(lathe([[r * 0.78, 0], [r * 1.02, h * 0.2], [r * 0.94, h * 0.52], [r * 0.34, h * 0.8]], 7)), color: '#ffffff', tint: 1, round: true, grad: [0.72, 1.08, 0, h * 0.8] },
          { geo: pose(tube(r * 0.4, r * 0.4, h * 0.05, 5, 0, h * 0.78, 0)), color: '#7a5f3a' },
          { geo: pose(lathe([[r * 0.34, h * 0.8], [r * 0.6, h], [0, h * 0.88]], 6)), color: '#ffffff', tint: 1, grad: [0.86, 1.12, h * 0.8, h] },
        ];
      };
      parts.push(...sack(-0.0088, 0, 0.0082, 0.07), ...sack(0.0085, 0.002, 0.0074, -0.1));
      parts.push({ geo: lathe([[0.0026, 0], [0.0068, 0.0035], [0.0072, 0.009], [0.0024, 0.0145], [0.0042, 0.0175], [0, 0.0155]], 7).rotateZ(-1.45).scale(1, 0.8, 1).translate(-0.007, 0.0056, 0.0145), color: '#ffffff', tint: 1, round: true, grad: [0.72, 1.06, 0, 0.012] });
      break;
    }
    case 'feixes': {
      // Meda de feixes: quatro feixes de pé, encostados uns nos outros pela ponta, cada um com a sua atadura (palha na cor da instância).
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4, x = Math.cos(a) * 0.0085, z = Math.sin(a) * 0.0085;
        const g = cyl(0.0058, 0.0036, 0.026, 5).rotateZ(Math.cos(a) * 0.26).rotateX(-Math.sin(a) * 0.26).translate(x, 0, z);
        parts.push({ geo: g, color: '#ffffff', tint: 1, grad: [0.72, 1.12, 0, 0.027] });
        parts.push({ geo: tube(0.0044, 0.0044, 0.0022, 5).rotateZ(Math.cos(a) * 0.26).rotateX(-Math.sin(a) * 0.26).translate(x * 0.62, 0.0135, z * 0.62), color: '#8a6a34' });
      }
      break;
    }
    case 'tina': {
      // Tina de lavar: aduelas e dois aros, a água, um pano na borda (cor da instância) e o balde ao lado.
      parts.push({ geo: tube(0.0135, 0.012, 0.0115, 8, -0.006, 0, 0), color: wood, grad: [0.78, 1.08, 0, 0.0115] });
      for (const y of [0.0025, 0.0085]) parts.push({ geo: tube(0.0139, 0.0134, 0.0016, 8, -0.006, y, 0), color: '#4a4038' });
      parts.push({ geo: cyl(0.0122, 0.0122, 0.001, 8, -0.006, 0.0088, 0), color: '#6f9fb6' });
      parts.push({ geo: box(0.009, 0.0075, 0.0014, -0.006, 0.0048, 0.0135), color: '#ffffff', tint: 1 }, { geo: box(0.009, 0.0012, 0.006, -0.006, 0.0112, 0.011), color: '#ffffff', tint: 1 });
      parts.push({ geo: cyl(0.0052, 0.0042, 0.0075, 6, 0.016, 0, 0.006), color: wood, grad: [0.8, 1.06, 0, 0.0075] }, { geo: tube(0.0055, 0.0055, 0.0014, 6, 0.016, 0.0058, 0.006), color: '#4a4038' });
      break;
    }
    case 'marco': {
      // Marco de beira de caminho: pedra talhada (cor da instância) sobre uma soleira, com a testa mais clara e um ramo de flores ao pé.
      parts.push({ geo: box(0.017, 0.0035, 0.014), color: '#8f8a80' });
      parts.push({ geo: taperBox(0.0125, 0.027, 0.0095, 0.78).translate(0, 0.0035, 0), color: '#ffffff', tint: 1, grad: [0.78, 1.08, 0.0035, 0.031] });
      parts.push({ geo: box(0.0135, 0.003, 0.0105, 0, 0.0295, 0), color: '#ffffff', tint: 1 });
      parts.push({ geo: box(0.0068, 0.0075, 0.0008, 0, 0.0165, 0.0046), color: '#efe6cf' });
      // Touceira ao pé, com as flores por cima dela.
      parts.push(tuft(0.0052, [-0.0045, 0.0052, 0.009], 91, 1, { color: '#6f8f4a', s: [1.3, 0.8, 0.8] }), tuft(0.0044, [0.0055, 0.0048, 0.0088], 92, 1, { color: '#7d9a52', s: [1.2, 0.8, 0.8] }));
      for (const [x, y, z, c] of [[-0.0068, 0.0098, 0.0102, '#d9a3c0'], [-0.002, 0.0106, 0.0108, '#d9a3c0'], [0.0052, 0.0094, 0.011, '#f0d86a'], [0.0086, 0.0084, 0.0092, '#f0d86a']] as const) parts.push({ geo: new THREE.ConeGeometry(0.0021, 0.0014, 5).rotateX(Math.PI).translate(x, y, z), color: c });
      break;
    }
    case 'cerca': {
      // Cercado de quintal em L: uma fiada de mourões com duas réguas na frente e outra, mais curta, dobrando o canto.
      const post = (x: number, z: number) => parts.push({ geo: box(0.0024, 0.016, 0.0024, x, 0, z), color: wood, grad: [0.8, 1.08, 0, 0.016] });
      for (const x of [-0.04, -0.02, 0, 0.02, 0.04]) post(x, 0.014);
      for (const z of [-0.006, -0.026]) post(0.04, z);
      for (const y of [0.0058, 0.0122]) parts.push({ geo: box(0.0824, 0.0018, 0.0012, 0, y, 0.014), color: wood }, { geo: box(0.0012, 0.0018, 0.042, 0.04, y, -0.006), color: wood });
      break;
    }
    case 'bandeirolas': {
      // Dois mastros e um fio de bandeirolas em barriga: as pares levam a cor da instância, as ímpares ficam cruas.
      // Altas e de bandeira larga: de longe o fio some, o que lê é a fileira de cor. As bandeiras vão torcidas para um lado e
      // para o outro, senão o fio visto de ponta some.
      for (const x of [-0.046, 0.046]) parts.push({ geo: cyl(0.0018, 0.0024, 0.072, 5, x, 0, 0), color: wood });
      const sag = (u: number) => 0.069 - Math.sin(u * Math.PI) * 0.013;
      for (let i = 0; i < 7; i++) {
        const u = (i + 0.5) / 7, x = -0.046 + u * 0.092, y = sag(u);
        if (i < 6) parts.push({ geo: strut([x, y, 0], [-0.046 + ((i + 1.5) / 7) * 0.092, sag((i + 1.5) / 7), 0], 0.0008), color: '#d8d0c0' });
        parts.push({ geo: new THREE.ConeGeometry(0.0072, 0.0135, 3, 1).rotateX(Math.PI).scale(1, 1, 0.3).rotateY(i % 2 ? 0.85 : -0.85).translate(x, y - 0.0074, 0), color: i % 2 ? '#f3eee2' : '#ffffff', tint: i % 2 ? 0 : 1 });
      }
      break;
    }
    case 'divisa': {
      // Lance reto de cerca de divisa: cinco mourões e duas réguas. A cor da instância tinge a madeira (cada tema tem a sua).
      for (const x of [-0.046, -0.023, 0, 0.023, 0.046]) parts.push({ geo: box(0.0028, 0.019, 0.0028, x, 0, 0), color: '#ffffff', tint: 1, grad: [0.78, 1.06, 0, 0.019] });
      for (const y of [0.0068, 0.0142]) parts.push({ geo: box(0.095, 0.002, 0.0014, 0, y, 0), color: '#ffffff', tint: 1 });
      break;
    }
    case 'muro': {
      // Muro de pedra seca (os stone walls da Nova Inglaterra, os murets da Provença): duas fiadas de pedras soltas, desencontradas,
      // de tamanhos e tons diferentes, e uma fiada de capa mais estreita. A cor da instância tinge a pedra; o tom de cada pedra
      // varia em volta dela. Mais comprido que o lance de cerca (`divisa`): os dois lances de uma divisa quase se emendam e leem
      // de longe como uma linha só.
      const L = 0.056;
      // Pedra de campo, não bloco: cada uma com altura, fundo e inclinação próprios e as quinas bem tortas.
      const stone = (x: number, y: number, w: number, h: number, d: number, k: number, tone: number): Part => {
        const hh = h * (0.8 + ((k * 13) % 7) * 0.07), dd = d * (0.82 + ((k * 11) % 5) * 0.08);
        const g = box(w, hh, dd, 0, -hh / 2, 0).rotateZ((((k * 17) % 9) - 4) * 0.045).rotateY((((k * 7) % 5) - 2) * 0.09);
        return { geo: jitter(g.translate(x, y + hh / 2, (((k * 5) % 3) - 1) * 0.0012), Math.min(w, hh) * 0.42, 0x5707e + k), color: new THREE.Color('#ffffff').multiplyScalar(tone), tint: 1 };
      };
      let k = 0;
      for (const [y, h, off] of [[0, 0.0085, 0], [0.008, 0.0075, 0.007]] as const) {
        for (let x = -L + off; x < L - 0.002; k++) {
          const w = 0.013 + ((k * 7) % 5) * 0.0018;
          parts.push(stone(Math.min(x + w / 2, L - w / 2), y, w, h, 0.014 - y * 0.3, k, 0.84 + ((k * 3) % 4) * 0.055));
          x += w + 0.0007;
        }
      }
      for (let x = -L + 0.003; x < L - 0.003; k++) {
        const w = 0.016 + ((k * 5) % 3) * 0.0024;
        parts.push(stone(Math.min(x + w / 2, L - 0.003 - w / 2), 0.0152, w, 0.0046, 0.0098, k, 0.92 + ((k * 2) % 3) * 0.04));
        x += w + 0.0009;
      }
      break;
    }
    case 'tapetes': {
      // Kilims pendurados para arejar: dois esteios e a vara, um tapete na cor da instância com as faixas escuras e claras do
      // tear, outro de desenho fixo, e um enrolado no chão. Cada tapete cai dos dois lados da vara.
      parts.push({ geo: cyl(0.0018, 0.0022, 0.032, 5, -0.032, 0, 0), color: wood }, { geo: cyl(0.0018, 0.0022, 0.032, 5, 0.032, 0, 0), color: wood });
      parts.push({ geo: cyl(0.0015, 0.0015, 0.068, 5).rotateZ(Math.PI / 2).translate(0.034, 0.031, 0), color: wood });
      const rug = (x: number, w: number, h: number, base: string, tint: number, bands: [number, string][]) => {
        for (const side of [1, -1]) {
          const z = side * 0.0022, hh = side > 0 ? h : h * 0.7;
          parts.push({ geo: box(w, hh, 0.001, x, 0.031 - hh, z), color: base, tint, grad: [0.84, 1.04, 0.031 - hh, 0.031] });
          if (side > 0) for (const [f, c] of bands) parts.push({ geo: box(w + 0.0004, 0.0022, 0.0012, x, 0.031 - h * f, z + 0.0004), color: c });
        }
      };
      rug(-0.014, 0.028, 0.025, '#ffffff', 1, [[0.25, '#2f2a3c'], [0.5, '#e8dcc0'], [0.78, '#2f2a3c']]);
      rug(0.017, 0.024, 0.022, '#9a3a2e', 0, [[0.2, '#e0b050'], [0.45, '#2f4c8c'], [0.7, '#e0b050'], [0.9, '#2f4c8c']]);
      parts.push({ geo: cyl(0.0042, 0.0042, 0.03, 7).rotateZ(Math.PI / 2).translate(0.015, 0.0042, 0.016), color: '#ffffff', tint: 1, grad: [0.82, 1.04, 0, 0.0084] });
      break;
    }
    case 'damascos': {
      // Damascos (ou uvas) secando ao sol: o cavalete baixo de madeira e duas bandejas rasas cheias de frutas, na cor da instância.
      for (const [x, z] of [[-0.022, -0.01], [0.022, -0.01], [-0.022, 0.01], [0.022, 0.01]] as const) parts.push({ geo: box(0.0025, 0.011, 0.0025, x, 0, z), color: wood });
      parts.push({ geo: box(0.05, 0.002, 0.026, 0, 0.011, 0), color: wood });
      for (const [tx, k] of [[-0.012, 0], [0.012, 1]] as const) {
        parts.push({ geo: box(0.022, 0.002, 0.022, tx, 0.013, 0), color: '#c9a45c' });
        for (let i = 0; i < 9; i++) {
          const fx = tx + ((i % 3) - 1) * 0.0062 + ((i * 7 + k) % 3) * 0.0006, fz = (Math.floor(i / 3) - 1) * 0.0062;
          parts.push({ geo: new THREE.OctahedronGeometry(0.0026, 0).scale(1, 0.7, 1).translate(fx, 0.0165, fz), color: '#ffffff', tint: 1 });
        }
      }
      break;
    }
    case 'lavanda': {
      // Secador de lavanda: dois esteios, a vara e cinco ramos pendurados de cabeça para baixo, os talos atados e a flor na
      // cor da instância.
      parts.push({ geo: cyl(0.0018, 0.0022, 0.036, 4, -0.026, 0, 0), color: wood }, { geo: cyl(0.0018, 0.0022, 0.036, 4, 0.026, 0, 0), color: wood });
      parts.push({ geo: cyl(0.0015, 0.0015, 0.056, 4).rotateZ(Math.PI / 2).translate(0.028, 0.035, 0), color: wood });
      for (let i = 0; i < 5; i++) {
        const x = -0.018 + i * 0.009, drop = 0.004 + (i % 2) * 0.002;
        // O talo sobe até a vara: o ramo fica preso nela, não solto no ar.
        parts.push({ geo: cyl(0.0024, 0.0016, 0.008 + drop, 3).translate(x, 0.035 - drop - 0.008, 0), color: '#7d8c6c' });
        parts.push({ geo: box(0.0034, 0.0016, 0.0034, x, 0.035 - drop - 0.002, 0), color: '#8a6a44' });
        parts.push({ geo: cone(0.0042, 0.013, 5).rotateX(Math.PI).translate(x, 0.035 - drop - 0.008, 0), color: '#ffffff', tint: 1, grad: [0.8, 1.06, 0.01, 0.025] });
      }
      // Um cesto de ramos cortados no pé do secador.
      parts.push({ geo: cyl(0.0075, 0.0058, 0.008, 6, 0.006, 0, 0.012), color: '#c9a45c' });
      parts.push({ geo: new THREE.OctahedronGeometry(0.0068, 0).scale(1, 0.55, 1).translate(0.006, 0.0085, 0.012), color: '#ffffff', tint: 1 });
      break;
    }
    case 'oratorio': {
      // Oratório de beira de estrada (oratoire provençal): dois degraus, pilar de pedra, nicho em arco pleno com a estatueta, cornija,
      // teto em pirâmide e cruz de ferro. Tudo é pedra (cor da instância) menos o vão, a santa e o ferro.
      const iron = '#2d2926';
      parts.push({ geo: box(0.027, 0.003, 0.022), color: '#ffffff', tint: 1, grad: [0.74, 0.96, 0, 0.003] });
      parts.push({ geo: box(0.021, 0.003, 0.017, 0, 0.003, 0), color: '#ffffff', tint: 1 });
      parts.push({ geo: taperBox(0.0145, 0.045, 0.0125, 0.9).translate(0, 0.006, 0), color: '#ffffff', tint: 1, grad: [0.8, 1.06, 0.006, 0.051] });
      parts.push({ geo: box(0.0165, 0.024, 0.0135, 0, 0.051, 0), color: '#ffffff', tint: 1, grad: [0.98, 1.1, 0.051, 0.075] });
      // O nicho: vão retangular com o arco pleno em cima (meio disco), as faces um fio à frente da parede (z = 0,00675).
      parts.push({ geo: box(0.0078, 0.0105, 0.0009, 0, 0.0545, 0.00675), color: '#1c1815' });
      parts.push({ geo: new THREE.CircleGeometry(0.0039, 6, 0, Math.PI).translate(0, 0.065, 0.0072), color: '#1c1815' });
      parts.push({ geo: lathe([[0.0016, 0.0545], [0.0013, 0.059], [0.0009, 0.0605]], 5).translate(0, 0, 0.0066), color: '#efe9db' });
      parts.push({ geo: new THREE.OctahedronGeometry(0.0013, 0).translate(0, 0.0625, 0.0066), color: '#efe9db' });
      parts.push({ geo: box(0.0195, 0.002, 0.016, 0, 0.075, 0), color: '#ffffff', tint: 1 });
      parts.push({ geo: pyramid(0.0092, 0.0125, 0.077), color: '#ffffff', tint: 1, grad: [0.84, 1.12, 0.077, 0.0895] });
      parts.push({ geo: box(0.0012, 0.0085, 0.0012, 0, 0.0895, 0), color: iron });
      parts.push({ geo: box(0.0052, 0.0012, 0.0012, 0, 0.0935, 0), color: iron });
      break;
    }
    case 'fonte': {
      // Fonte de praça de fuste (fontaine à fût): bacia redonda de pedra com a borda grossa, a lâmina d'água, a coluna com quatro
      // bicas de bronze e um fio d'água de cada uma, rematada por uma urna. Pedra na cor da instância.
      parts.push({ geo: lathe([[0.012, 0], [0.028, 0.0112], [0.028, 0.0165], [0.0248, 0.0165], [0.0248, 0.0125]], 8), color: '#ffffff', tint: 1, grad: [0.78, 1.08, 0, 0.0165] });
      parts.push({ geo: new THREE.CircleGeometry(0.0252, 8).rotateX(-Math.PI / 2).translate(0, 0.0148, 0), color: '#5f9fb0' });
      parts.push({ geo: lathe([[0.0075, 0.0125], [0.0046, 0.046], [0.0078, 0.0555], [0.0066, 0.0655], [0.0014, 0.0752]], 6), color: '#ffffff', tint: 1, grad: [0.84, 1.1, 0.0125, 0.0752] });
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a);
        // A bica sai da coluna a meia altura e o fio cai dela até a lâmina.
        parts.push({ geo: new THREE.CylinderGeometry(0.0013, 0.0016, 0.0075, 3, 1, true).rotateZ(Math.PI / 2).rotateY(-a).translate(c * 0.0075, 0.0335, sn * 0.0075), color: '#8a6a3a' });
        parts.push({ geo: new THREE.CylinderGeometry(0.0006, 0.0006, 0.0185, 3, 1, true).translate(c * 0.0108, 0.0148 + 0.00925, sn * 0.0108), color: '#cfe6ee' });
      }
      break;
    }
    case 'calvario': {
      // Calvário de missão: três degraus que diminuem, plinto e a cruz. A cruz é de ferro forjado (as missões da Provença
      // quase sempre as eram, sobre pedra do lugar), com as pontas em trevo: uma folha em cada ponta livre.
      const iron = '#2f2b2a';
      parts.push({ geo: box(0.036, 0.003, 0.036), color: '#ffffff', tint: 1, grad: [0.74, 0.96, 0, 0.003] });
      parts.push({ geo: box(0.027, 0.003, 0.027, 0, 0.003, 0), color: '#ffffff', tint: 1 });
      parts.push({ geo: box(0.019, 0.003, 0.019, 0, 0.006, 0), color: '#ffffff', tint: 1 });
      parts.push({ geo: taperBox(0.0125, 0.016, 0.0125, 0.82).translate(0, 0.009, 0), color: '#ffffff', tint: 1, grad: [0.8, 1.08, 0.009, 0.025] });
      parts.push({ geo: box(0.0145, 0.002, 0.0145, 0, 0.025, 0), color: '#ffffff', tint: 1 });
      parts.push({ geo: box(0.0032, 0.0845, 0.0032, 0, 0.027, 0), color: iron });
      parts.push({ geo: box(0.027, 0.0032, 0.0032, 0, 0.0825, 0), color: iron });
      // Trevo: três folhas (octaedros achatados) por ponta, nas pontas dos braços e no alto.
      const leaf = (x: number, y: number) => ({ geo: new THREE.OctahedronGeometry(0.0026, 0).scale(1, 1, 0.55).translate(x, y, 0), color: iron });
      for (const [cx, cy, dx, dy] of [[-0.0135, 0.0841, -1, 0], [0.0135, 0.0841, 1, 0], [0, 0.1115, 0, 1]] as const) {
        parts.push(leaf(cx + dx * 0.0028, cy + dy * 0.0028));
        parts.push(leaf(cx + dy * 0.0028, cy + dx * 0.0028));
        parts.push(leaf(cx - dy * 0.0028, cy - dx * 0.0028));
      }
      break;
    }
    case 'borne': {
      // Marco de légua francês (borne): pedra de seção retangular com o topo em meio-cilindro (o arco no sentido da largura),
      // caiada, com a faixa vermelha das rotas nacionais no alto e a plaquinha escura de distância na frente.
      const lime = '#ece6d6';
      parts.push({ geo: taperBox(0.0128, 0.004, 0.0088, 0.9), color: '#ffffff', tint: 1, grad: [0.72, 0.95, 0, 0.004] });
      parts.push({ geo: box(0.0112, 0.0205, 0.0072, 0, 0.004, 0), color: lime, grad: [0.88, 1.04, 0.004, 0.0245] });
      parts.push({ geo: new THREE.CylinderGeometry(0.0056, 0.0056, 0.0072, 4, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 0.0245, 0), color: lime });
      parts.push({ geo: box(0.0118, 0.0038, 0.0078, 0, 0.0185, 0), color: '#b0402e' });
      parts.push({ geo: box(0.0066, 0.0036, 0.0007, 0, 0.0095, 0.00375), color: '#2a2622' });
      break;
    }
    case 'sidra': {
      // Sidra da colheita: dois barris de pé com aros, um engradado de ripas cheio de maçãs na cor da instância e duas
      // maçãs caídas no chão.
      const barrel = '#8a5a34';
      for (const [x, z, h] of [[-0.014, -0.004, 0.02], [0.001, -0.01, 0.018]] as const) {
        parts.push({ geo: cyl(0.0078, 0.0078, h, 8, x, 0, z), color: barrel, grad: [0.8, 1.08, 0, h] });
        for (const y of [h * 0.2, h * 0.7]) parts.push({ geo: tube(0.0083, 0.0083, 0.002, 8, x, y, z), color: '#4a4038' });
      }
      parts.push({ geo: box(0.022, 0.011, 0.016, 0.014, 0, 0.008), color: '#b08a5a', grad: [0.82, 1.04, 0, 0.011] });
      for (const y of [0.003, 0.0075]) parts.push({ geo: box(0.0225, 0.0015, 0.0165, 0.014, y, 0.008), color: '#8a6a44' });
      for (let i = 0; i < 6; i++) parts.push({ geo: new THREE.OctahedronGeometry(0.0034, 0).translate(0.0072 + (i % 3) * 0.0068, 0.0115, 0.0045 + Math.floor(i / 3) * 0.007), color: '#ffffff', tint: 1 });
      for (const [x, z] of [[-0.004, 0.016], [0.027, 0.02]] as const) parts.push({ geo: new THREE.OctahedronGeometry(0.0032, 0).translate(x, 0.0032, z), color: '#ffffff', tint: 1 });
      break;
    }
  }
  return kit(parts).scale(PROP_SCALE, PROP_SCALE, PROP_SCALE);
}

/** Espantalho da lavoura (~0,1 de altura): vara, braços abertos, camisa (cor da instância), cabeça de palha e chapéu. */
export function scarecrowGeometry(wood: THREE.ColorRepresentation): THREE.BufferGeometry {
  const straw = '#d9b86a';
  const parts: Part[] = [
    { geo: cyl(0.0014, 0.002, 0.04, 4), color: wood },
    { geo: box(0.036, 0.0018, 0.0018, 0, 0.0285, 0), color: wood },
    { geo: box(0.013, 0.015, 0.0062, 0, 0.0165, 0), color: '#ffffff', tint: 1, grad: [0.8, 1.05, 0.0165, 0.0315] },
    { geo: box(0.03, 0.0052, 0.0046, 0, 0.0268, 0), color: '#ffffff', tint: 1 },
    { geo: box(0.004, 0.006, 0.003, -0.0175, 0.0245, 0), color: straw },
    { geo: box(0.004, 0.006, 0.003, 0.0175, 0.0245, 0), color: straw },
    { geo: new THREE.IcosahedronGeometry(0.0055, 0).translate(0, 0.0375, 0), color: straw },
    { geo: cone(0.0105, 0.007, 6, 0, 0.0405), color: '#a87e42' },
  ];
  return kit(parts).scale(2.2, 2.2, 2.2);
}

/**
 * Galinha de quintal (detalhes vivos, `details.hens`), no molde dos bichos (a frente em +x): o corpo e a cauda levam a cor da
 * instância; crista e bico são dela.
 */
export function henGeometry(): THREE.BufferGeometry {
  return kit([
    { geo: new THREE.IcosahedronGeometry(0.0085, 0).scale(1.3, 0.95, 0.9).translate(0, 0.0125, 0), color: '#ffffff', tint: 1, grad: [0.8, 1.08, 0.004, 0.021] },
    { geo: new THREE.ConeGeometry(0.0055, 0.011, 4).rotateZ(0.9).translate(-0.011, 0.0185, 0), color: '#ffffff', tint: 1 },
    { geo: new THREE.OctahedronGeometry(0.0046, 0).translate(0.0105, 0.0215, 0), color: '#ffffff', tint: 1 },
    { geo: box(0.004, 0.003, 0.0016, 0.0105, 0.0255, 0), color: '#c8372d' },
    { geo: new THREE.ConeGeometry(0.0016, 0.005, 3).rotateZ(-Math.PI / 2).translate(0.0165, 0.0212, 0), color: '#e0a02a' },
    { geo: box(0.0012, 0.005, 0.0012, 0.001, 0, 0.003), color: '#c98a2a' },
    { geo: box(0.0012, 0.005, 0.0012, 0.001, 0, -0.003), color: '#c98a2a' },
  ]);
}

/** Cão de quintal sentado (`details.dog`), no molde dos bichos (a frente em +x): o pelo leva a cor da instância. */
export function dogGeometry(): THREE.BufferGeometry {
  return kit([
    // Sentado: o tronco inclinado, as ancas no chão, as patas da frente retas.
    { geo: box(0.02, 0.012, 0.011).rotateZ(0.75).translate(-0.002, 0.008, 0), color: '#ffffff', tint: 1, grad: [0.8, 1.06, 0, 0.026] },
    { geo: box(0.012, 0.008, 0.013, -0.008, 0, 0), color: '#ffffff', tint: 1 },
    { geo: box(0.003, 0.014, 0.003, 0.007, 0, 0.0036), color: '#ffffff', tint: 1 },
    { geo: box(0.003, 0.014, 0.003, 0.007, 0, -0.0036), color: '#ffffff', tint: 1 },
    { geo: box(0.0095, 0.0085, 0.0095, 0.0085, 0.021, 0), color: '#ffffff', tint: 1 },
    { geo: box(0.0065, 0.0042, 0.0056, 0.0155, 0.0215, 0), color: '#e8dfd0' },
    { geo: box(0.0016, 0.0016, 0.002, 0.019, 0.0245, 0), color: '#2a2622' },
    { geo: box(0.0026, 0.0052, 0.002, 0.006, 0.0285, 0.0038).rotateX(0.2), color: '#5a4636' },
    { geo: box(0.0026, 0.0052, 0.002, 0.006, 0.0285, -0.0038).rotateX(-0.2), color: '#5a4636' },
    { geo: strut([-0.013, 0.004, 0], [-0.021, 0.014, 0], 0.0022), color: '#ffffff', tint: 1 },
  ]);
}
