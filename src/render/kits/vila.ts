import * as THREE from 'three/webgpu';
import { box, cone, cyl, jitter, kit, strut, type Part } from '../lib';
import type { PropKit } from '../../themes/types';

// Detalhes vivos (onda V do plano visual, `Theme.details`): os enfeites de quintal e de rua da vila e o espantalho da lavoura.
// Seguem o contrato dos kits de lib.ts: cor por vértice, `tint` (1 = a cor da instância tinge a parte) e `glow`. Pé na origem e a
// frente em +z (o lado que olha para a rua). Tudo no molde dos aldeões (uma pessoa tem 0,05 de altura) e ampliado no fim.

/** Ampliação do molde: os aldeões usam 1,4; o enfeite vai a 2, a meio caminho das casas (que têm o dobro da escala de quem mora nelas), para ler do zoom de jogo. */
const PROP_SCALE = 2;

/** Cilindro sem tampas (aros, corpo de jarro): metade dos triângulos do `cyl`. */
const tube = (rt: number, rb: number, h: number, seg: number, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, true).translate(x, y + h / 2, z);

/**
 * Enfeite de vila. A cor da instância tinge o que é pano, toldo, planta, barro ou pedra (o tema escolhe as cores em `details.props`);
 * a madeira usa a cor do tronco do tema.
 */
export function propGeometry(prop: PropKit, wood: THREE.ColorRepresentation): THREE.BufferGeometry {
  const parts: Part[] = [];
  switch (prop) {
    case 'varal': {
      // Dois esteios, o fio e quatro panos de tamanhos diferentes: dois na cor da instância, dois crus. Cada pano vira um pouco no
      // fio (vento): de qualquer lado se vê algum de chapa, e o varal não some quando a câmera o pega de quina.
      parts.push({ geo: cyl(0.0018, 0.0022, 0.043, 5, -0.037, 0, 0), color: wood }, { geo: cyl(0.0018, 0.0022, 0.043, 5, 0.037, 0, 0), color: wood });
      parts.push({ geo: box(0.074, 0.0008, 0.0008, 0, 0.0395, 0), color: '#d8d0c0' });
      const cloth: [number, number, number, boolean][] = [[-0.024, 0.013, 0.021, false], [-0.008, 0.014, 0.014, true], [0.008, 0.01, 0.023, true], [0.024, 0.013, 0.016, false]];
      cloth.forEach(([x, w, h, dyed], i) => parts.push({ geo: box(w, h, 0.0012, 0, 0.0395 - h, 0).rotateY((i % 2 ? -1 : 1) * (0.35 + i * 0.12)).translate(x, 0, 0), color: dyed ? '#ffffff' : '#f3eee2', tint: dyed ? 1 : 0, grad: [0.86, 1.04, 0.0395 - h, 0.0395] }));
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
      for (const x of [-0.019, 0.019]) parts.push({ geo: box(0.002, 0.03, 0.002, x, 0, 0), color: wood });
      parts.push({ geo: box(0.048, 0.0016, 0.042).rotateX(0.2).translate(0, 0.033, 0), color: '#ffffff', tint: 1 });
      break;
    }
    case 'canteiro': {
      // Horta: terra revolvida, três fileiras de quatro pés (cor da instância, com dois repolhos claros) e uma cerquinha atrás.
      parts.push({ geo: box(0.052, 0.004, 0.036), color: '#5a4030', grad: [0.85, 1.05, 0, 0.004] });
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const pale = (r * 4 + c) % 5 === 2;
        parts.push({ geo: new THREE.OctahedronGeometry(0.0046, 0).scale(1, pale ? 0.9 : 1.3, 1).translate(-0.018 + c * 0.012, 0.0075, -0.011 + r * 0.011), color: pale ? '#cfe0a8' : '#ffffff', tint: pale ? 0 : 1, grad: [0.75, 1.1, 0.003, 0.013] });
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
      // Meda de feno em volta de uma vara: corpo, cone e a ponta da vara de fora.
      parts.push({ geo: jitter(cyl(0.0115, 0.015, 0.017, 7), 0.0012, 0xfe70), color: '#ffffff', tint: 1, grad: [0.74, 1.02, 0, 0.017] });
      parts.push({ geo: cone(0.0125, 0.017, 7, 0, 0.0165), color: '#ffffff', tint: 1, grad: [0.95, 1.12, 0.0165, 0.034] });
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
