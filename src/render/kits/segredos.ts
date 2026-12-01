import * as THREE from 'three/webgpu';
import type { KPart, Prims } from './inverno';

// Kits dos segredos causados das paisagens (`Theme.eggs`): o mangue e o caranguejo-uçá da Guanabara, o pouso de tropa
// e a mula solta do Brasil, a toca e as pegadas da raposa branca do Inverno, o nilômetro e o escriba do Egito. Ficam num arquivo à parte para não
// disputar o lib.ts nem os arquivos de kit de cada tema com as outras frentes. As primitivas vêm do lib.ts por
// injeção (`Prims`). Convenções do lib: os bichos olham para +x e ficam sobre o chão (y = 0); `tint = 1` deixa a cor
// da instância tingir a parte; `glow` acende à noite.

type Col = THREE.ColorRepresentation;
type V3 = [number, number, number];

/** Gira a forma em torno da própria base e só então a põe no lugar. */
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);

// ---------------------------------------------------------------- Guanabara: mangue e caranguejo-uçá

const MUD = '#4b4034';
const ROOT = '#8a5236';

/**
 * Um mangue-vermelho: tronco fino que começa bem acima da lama, sobre um leque de raízes-escora em arco, e copa
 * larga lá em cima (as raízes precisam aparecer por baixo dela na vista do jogo: são elas que dizem "mangue").
 * `s` escala a árvore, `seed` muda a copa e o giro das raízes.
 */
function mangrove(P: Prims, x: number, z: number, s: number, seed: number, leaf: Col): KPart[] {
  const knee = 0.046 * s, top = 0.112 * s;
  const roots: KPart[] = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + seed * 1.7;
    const r = (0.04 + 0.009 * ((i * 7 + seed) % 3)) * s;
    const foot: V3 = [x + Math.cos(a) * r, -0.004, z + Math.sin(a) * r];
    const mid: V3 = [x + Math.cos(a) * r * 0.62, knee * 0.82, z + Math.sin(a) * r * 0.62];
    // Dois trechos por raiz: sobe quase a prumo da lama e dobra para o tronco, como um arco.
    roots.push({ geo: P.strut(foot, mid, 0.0044 * s), color: ROOT }, { geo: P.strut(mid, [x, knee * 1.15, z], 0.0048 * s), color: ROOT });
  }
  return [
    ...roots,
    { geo: P.cyl(0.005 * s, 0.007 * s, top - knee, 5, x, knee, z), color: ROOT },
    { geo: P.jitter(P.ico(0.036 * s, 1), 0.006 * s, 31 + seed).scale(1.25, 0.62, 1.15).translate(x, top + 0.012 * s, z), color: leaf, grad: [0.72, 1.12, top - 0.01, top + 0.04] },
    { geo: P.jitter(P.ico(0.022 * s, 0), 0.004 * s, 47 + seed).scale(1.2, 0.7, 1.1).translate(x + 0.024 * s, top - 0.004 * s, z - 0.018 * s), color: leaf, grad: [0.7, 1.05, top - 0.02, top + 0.02] },
  ];
}

/** O mangue do segredo: três mangues-vermelhos sobre um banco de lama escura, com as bocas das tocas do uçá. */
export function mangueGeometry(P: Prims): THREE.BufferGeometry {
  const holes: V3[] = [[0.03, 0, 0.05], [-0.05, 0, 0.02], [0.062, 0, -0.012], [-0.012, 0, -0.058], [-0.07, 0, -0.03]];
  return P.kit([
    // Banco de lama: um disco baixo e irregular, um pouco mais claro na beira.
    { geo: P.jitter(P.cyl(0.098, 0.108, 0.006, 9), 0.006, 12), color: MUD, grad: [1.12, 0.9, 0, 0.006] },
    { geo: P.jitter(P.cyl(0.05, 0.058, 0.004, 7, 0.06, 0.002, 0.05), 0.004, 13), color: '#57493a' },
    ...mangrove(P, -0.032, -0.02, 1.12, 1, '#4f9a4e'),
    ...mangrove(P, 0.046, -0.034, 0.9, 2, '#62aa55'),
    ...mangrove(P, 0.01, 0.046, 0.78, 3, '#58a252'),
    ...holes.map(([x, , z]) => ({ geo: P.cyl(0.0055, 0.0055, 0.0012, 6, x, 0.0064, z), color: '#1c1714' })),
  ]);
}

/**
 * Caranguejo-uçá: carapaça larga (a instância a tinge), olhos em pedúnculo, duas pinças e as patas abertas dos lados.
 * A frente dele (olhos e pinças) fica em +z e o corpo é largo em x: como os bichos andam para +x, ele anda de lado.
 * Sai `CRAB_SIZE` vezes maior que o natural: do tamanho de verdade ele sumia na lama, na distância em que se joga.
 */
const CRAB_SIZE = 1.9;
export function crabGeometry(P: Prims): THREE.BufferGeometry {
  const LEG = '#c8463a';
  const legs: KPart[] = [];
  for (const sx of [1, -1]) {
    for (let i = 0; i < 3; i++) {
      const z = -0.006 + i * 0.005;
      legs.push({ geo: P.strut([sx * 0.008, 0.009, z], [sx * 0.017, 0.011, z - 0.001], 0.0016), color: LEG });
      legs.push({ geo: P.strut([sx * 0.017, 0.011, z - 0.001], [sx * 0.021, 0, z - 0.002], 0.0014), color: LEG });
    }
  }
  return P.kit([
    { geo: P.ico(0.01, 0).scale(1.25, 0.5, 0.9).translate(0, 0.009, 0), color: '#fff', tint: 1 },
    { geo: P.box(0.016, 0.003, 0.012, 0, 0.004, 0.001), color: '#d9c7b0' },
    ...[0.004, -0.004].flatMap((x) => [
      { geo: P.box(0.001, 0.005, 0.001, x, 0.012, 0.007), color: '#3a2a2a' } as KPart,
      { geo: P.box(0.002, 0.002, 0.002, x, 0.0165, 0.007), color: '#16110f' } as KPart,
    ]),
    // Pinças: o braço sai para a frente e a quela, mais grossa, fecha para dentro.
    ...[1, -1].flatMap((sx) => [
      { geo: P.strut([sx * 0.008, 0.008, 0.006], [sx * 0.012, 0.007, 0.014], 0.0022), color: LEG } as KPart,
      { geo: P.box(0.006, 0.004, 0.005, sx * 0.0095, 0.005, 0.016), color: '#e0705c' } as KPart,
    ]),
    ...legs,
  ]).scale(CRAB_SIZE, CRAB_SIZE, CRAB_SIZE);
}

// ---------------------------------------------------------------- Brasil: pouso de tropa e mula solta

const THATCH = '#b99a58';
const WOOD = '#5c4634';
const LEATHER = '#6e4b32';

/**
 * Pouso de tropa: o rancho aberto de sapé sobre quatro esteios, as bruacas e os fardos empilhados à sombra, a
 * cangalha no varal, e do lado de fora a trempe com o caldeirão sobre o fogo (a brasa acende à noite). A frente do
 * rancho (o lado do fogo) fica em +z.
 */
export function pousoGeometry(P: Prims): THREE.BufferGeometry {
  const post = (x: number, z: number, h: number): KPart => ({ geo: P.box(0.007, h, 0.007, x, 0, z), color: WOOD });
  const W = 0.062, D = 0.04, EAVE = 0.062, RIDGE = 0.098;
  // Duas águas de sapé: cada uma é uma laje fina inclinada da cumeeira ao beiral, com a franja mais escura.
  const run = Math.hypot(D + 0.012, RIDGE - EAVE + 0.008), tilt = Math.atan2(RIDGE - EAVE + 0.008, D + 0.012);
  const water = (sz: number): KPart[] => [
    { geo: at(P.box(W * 2 + 0.02, 0.006, run), 0, (RIDGE + EAVE - 0.008) / 2 - 0.003, sz * (D + 0.012) / 2, sz * tilt), color: THATCH, grad: [0.82, 1.1, EAVE - 0.01, RIDGE] },
    { geo: at(P.box(W * 2 + 0.024, 0.004, 0.008), 0, EAVE - 0.012, sz * (D + 0.012), sz * tilt), color: '#8f7440' },
  ];
  const fire: V3 = [0.012, 0, 0.082];
  return P.kit([
    // Chão batido do rancho e o terreiro do fogo.
    { geo: P.jitter(P.cyl(0.092, 0.1, 0.004, 9, 0, 0, 0.018), 0.005, 21), color: '#a5805a' },
    post(W, D, EAVE), post(-W, D, EAVE), post(W, -D, EAVE), post(-W, -D, EAVE),
    post(W, 0, RIDGE - 0.004), post(-W, 0, RIDGE - 0.004),
    { geo: P.strut([-W - 0.008, RIDGE - 0.002, 0], [W + 0.008, RIDGE - 0.002, 0], 0.005), color: WOOD },
    ...water(1), ...water(-1),
    // A carga à sombra: bruacas de couro em pilha, fardos de pano e um barril.
    { geo: P.box(0.03, 0.02, 0.018, -0.034, 0.004, -0.014), color: LEATHER },
    { geo: P.box(0.03, 0.02, 0.018, -0.03, 0.004, 0.008), color: '#7a5638' },
    { geo: P.box(0.028, 0.016, 0.018, -0.032, 0.024, -0.004), color: LEATHER },
    { geo: P.box(0.024, 0.014, 0.02, 0.004, 0.004, -0.018), color: '#d9c08a' },
    { geo: P.box(0.022, 0.012, 0.018, 0.006, 0.018, -0.018), color: '#c9a66a' },
    { geo: P.cyl(0.009, 0.009, 0.022, 7, 0.038, 0.004, -0.016), color: '#7b5a3c' },
    // Varal com duas cangalhas e a manta vermelha da tropa.
    post(0.03, 0.012, 0.03), post(0.058, 0.012, 0.03),
    { geo: P.strut([0.026, 0.03, 0.012], [0.062, 0.03, 0.012], 0.003), color: WOOD },
    { geo: P.box(0.012, 0.012, 0.016, 0.038, 0.022, 0.012), color: '#a8372e' },
    { geo: P.box(0.01, 0.008, 0.02, 0.052, 0.027, 0.012), color: LEATHER },
    // Fogo de trempe: pedras, três varas, o caldeirão pendurado e a chama (acende à noite).
    ...[0, 1, 2, 3, 4].map((i) => ({ geo: P.ico(0.0052, 0).translate(fire[0] + Math.cos(i * 1.257) * 0.014, 0.006, fire[2] + Math.sin(i * 1.257) * 0.014), color: '#7d7870' })),
    ...[0, 1, 2].map((i) => ({ geo: P.strut([fire[0] + Math.cos(i * 2.094 + 0.5) * 0.02, 0.003, fire[2] + Math.sin(i * 2.094 + 0.5) * 0.02], [fire[0], 0.046, fire[2]], 0.002), color: '#3c2e24' })),
    { geo: P.cyl(0.0075, 0.006, 0.01, 7, fire[0], 0.02, fire[2]), color: '#26211f' },
    { geo: P.cone(0.0075, 0.016, 5, fire[0], 0.005, fire[2]), color: '#ff9a3c', glow: 1 },
    { geo: P.cone(0.004, 0.011, 4, fire[0] + 0.003, 0.006, fire[2] - 0.002), color: '#ffd76a', glow: 1 },
    // Um tronco para sentar e a viola encostada no esteio.
    { geo: at(P.cyl(0.006, 0.006, 0.034, 6), fire[0] - 0.034, 0.01, fire[2] + 0.004, Math.PI / 2, 0.5), color: '#6b513a' },
    { geo: at(P.box(0.007, 0.022, 0.003), W - 0.012, 0.004, D + 0.006, -0.25), color: '#b5803f' },
  ]);
}

/**
 * Mula solta no pouso: sem a carga, só com o cabresto e a marca da cangalha no lombo. A instância tinge o pelo
 * (a mula de tropa do comboio, `muleGeometry` em kits/brasil.ts, tem cor fixa e vai carregada).
 */
export function looseMuleGeometry(P: Prims): THREE.BufferGeometry {
  const DARK = '#33281f';
  const leg = (x: number, z: number): KPart => ({ geo: P.box(0.005, 0.026, 0.005, x, 0, z), color: DARK });
  return P.kit([
    { geo: P.box(0.04, 0.02, 0.016, 0, 0.026), color: '#fff', tint: 1, grad: [0.85, 1.08, 0.026, 0.046] },
    { geo: at(P.box(0.011, 0.024, 0.011), 0.022, 0.038, 0, 0, 0, -0.4), color: '#fff', tint: 1 },
    { geo: P.box(0.018, 0.011, 0.011, 0.036, 0.054), color: '#fff', tint: 1 },
    { geo: P.box(0.008, 0.005, 0.009, 0.045, 0.052), color: '#e2d8c8' },
    // Orelhas compridas, crina curta e o rabo.
    ...[0.0035, -0.0035].map((z) => ({ geo: at(P.cone(0.003, 0.018, 3), 0.03, 0.062, z, 0, 0, 0.3), color: DARK })),
    { geo: at(P.box(0.014, 0.004, 0.003), 0.021, 0.056, 0, 0, 0, -0.9), color: DARK },
    { geo: P.box(0.004, 0.017, 0.003, -0.022, 0.024), color: DARK },
    // Cabresto e a marca da cangalha.
    { geo: P.box(0.003, 0.012, 0.0125, 0.04, 0.054), color: '#a8372e' },
    { geo: P.box(0.016, 0.002, 0.0165, -0.002, 0.045), color: '#cdbfae' },
    leg(0.014, 0.006), leg(0.014, -0.006), leg(-0.014, 0.006), leg(-0.014, -0.006),
  ]);
}

// ---------------------------------------------------------------- Inverno: toca e pegadas da raposa branca

const SNOW = '#f1f5f8';

/**
 * Toca da raposa-do-ártico: um afloramento de pedra escura com bonés de neve e a boca virada para +x (de onde chega
 * o rastro), sobre um terreiro de neve pisada e azulada, e uma tramazeira com cachos de bagas vermelhas. Branco sobre
 * branco não lê na distância em que se joga: a pedra escura, a sombra azul e o vermelho das bagas marcam o lugar.
 */
export function tocaGeometry(P: Prims): THREE.BufferGeometry {
  const ROCK = '#4d5868';
  const twig = (a: V3, b: V3, r = 0.0028): KPart => ({ geo: P.strut(a, b, r), color: '#3a2c25' });
  const berries = (x: number, y: number, z: number, r = 0.011): KPart[] => [
    { geo: P.jitter(P.ico(r, 0), r * 0.15, Math.round(x * 900 + z * 300)).scale(1.15, 0.85, 1.1).translate(x, y, z), color: '#c8362b' },
    { geo: P.ico(r * 0.7, 0).scale(1.25, 0.45, 1.2).translate(x, y + r * 0.75, z), color: SNOW },
  ];
  // Uma pedra com o boné de neve: a neve cobre só o topo, a face escura fica à vista de qualquer lado.
  const rock = (x: number, z: number, r: number, h: number, seed: number): KPart[] => [
    { geo: P.jitter(P.ico(r, 0), r * 0.14, seed).scale(1.1, h, 1).translate(x, r * h * 0.55, z), color: ROCK, grad: [0.7, 1.12, 0, r * h * 1.4] },
    { geo: P.jitter(P.ico(r * 0.72, 0), r * 0.08, seed + 1).scale(1.15, 0.4, 1.05).translate(x - r * 0.08, r * h * 1.42, z), color: SNOW },
  ];
  const T: V3 = [-0.074, 0, 0.03];
  return P.kit([
    // Terreiro: a neve pisada em volta da boca, mais azul que a do campo.
    { geo: P.jitter(P.cyl(0.1, 0.11, 0.003, 9, 0.014, 0, 0), 0.006, 4), color: '#a9bdd6' },
    // O afloramento: duas pedras grandes que emolduram a boca e uma menor atrás.
    ...rock(-0.004, -0.04, 0.046, 0.95, 7), ...rock(0, 0.04, 0.038, 0.9, 11), ...rock(-0.05, -0.004, 0.034, 0.8, 15),
    // A boca da toca: um vão escuro entre as pedras, com a soleira de terra pisada.
    { geo: P.box(0.03, 0.04, 0.044, 0.012, 0, 0), color: '#14100e' },
    { geo: P.box(0.034, 0.002, 0.036, 0.05, 0.003, 0), color: '#7d6a56' },
    { geo: P.jitter(P.ico(0.01, 0), 0.002, 9).translate(0.056, 0.006, -0.05), color: '#566170' },
    // Tramazeira: tronco e galhos nus, cachos de bagas vermelhas com um boné de neve.
    twig([T[0], 0.002, T[2]], [T[0] - 0.004, 0.1, T[2] + 0.004], 0.0042),
    twig([T[0] - 0.003, 0.07, T[2] + 0.003], [T[0] - 0.034, 0.118, T[2] - 0.012]), twig([T[0] - 0.003, 0.08, T[2] + 0.003], [T[0] + 0.026, 0.128, T[2] + 0.018]),
    twig([T[0] - 0.004, 0.1, T[2] + 0.004], [T[0] - 0.01, 0.15, T[2] + 0.014]), twig([T[0] - 0.003, 0.06, T[2] + 0.003], [T[0] + 0.004, 0.1, T[2] - 0.03]),
    ...berries(T[0] - 0.036, 0.122, T[2] - 0.013), ...berries(T[0] + 0.028, 0.132, T[2] + 0.019), ...berries(T[0] - 0.011, 0.156, T[2] + 0.015, 0.012), ...berries(T[0] + 0.005, 0.104, T[2] - 0.032, 0.009),
  ]);
}

/**
 * Um passo do rastro: as quatro patas da raposa no trote (dois pares desencontrados), cada uma um furo raso e
 * azulado na neve com a borda levantada. O rastro segue para +x; a instância tinge os furos.
 */
export function pegadaGeometry(P: Prims): THREE.BufferGeometry {
  const paw = (x: number, z: number): KPart[] => [
    { geo: P.cyl(0.0052, 0.0056, 0.0012, 6, x, 0.0008, z), color: '#e4ecf5' },
    { geo: P.cyl(0.0042, 0.0042, 0.0012, 6).scale(1.25, 1, 1).translate(x, 0.0014, z), color: '#fff', tint: 1 },
  ];
  return P.kit([...paw(0.012, 0.004), ...paw(0.004, -0.004), ...paw(-0.008, 0.004), ...paw(-0.016, -0.004)]);
}

// ---------------------------------------------------------------- Egito: nilômetro e escriba

const LIME = '#f1e7cf';
const LAPIS = '#2c6f9c';
const OCHRE = '#b5462f';

/**
 * Nilômetro: um terraço de calcário claro com o poço quadrado no meio (a água do Nilo entra por baixo), a coluna
 * graduada em côvados de pé dentro dele, a escada que desce para o rio em +x (o kit na margem vira a frente para a
 * água) e, atrás, o toldo listrado do escriba com o banco e os jarros. O calcário quase branco, a água turquesa e
 * as listras de ocre é que o destacam da areia dourada.
 */
export function nilometroGeometry(P: Prims): THREE.BufferGeometry {
  const TOP = 0.024, POOL = 0.036;
  const rim = (x: number, z: number, w: number, d: number): KPart => ({ geo: P.box(w, 0.01, d, x, TOP, z), color: '#d9caa6' });
  const marks: KPart[] = [];
  for (let i = 0; i < 6; i++) marks.push({ geo: P.box(0.0195, 0.0028, 0.0195, 0.012, TOP + 0.016 + i * 0.015, 0), color: i % 2 ? '#3a2c22' : OCHRE });
  const steps: KPart[] = [];
  for (let i = 0; i < 6; i++) {
    const h = TOP - (i + 1) * 0.011;
    // Cada degrau é um bloco até bem abaixo do chão: o que a margem não cobre aparece, o resto fica enterrado.
    steps.push({ geo: P.box(0.022, h + 0.06, 0.07, 0.096 + i * 0.022, -0.06, 0), color: i % 2 ? '#e2d5b4' : LIME });
  }
  const pole = (x: number, z: number): KPart => ({ geo: P.box(0.005, 0.06, 0.005, x, TOP, z), color: '#6a4a30' });
  const AW = -0.058;
  return P.kit([
    { geo: P.box(0.17, TOP, 0.14, 0, 0, 0), color: LIME, grad: [0.8, 1.04, 0, TOP] },
    // Faixa pintada na borda do terraço: lápis-lazúli e ocre, como a cornija dos templos.
    { geo: P.box(0.174, 0.005, 0.144, 0, TOP - 0.009, 0), color: LAPIS },
    { geo: P.box(0.176, 0.003, 0.146, 0, TOP - 0.014, 0), color: OCHRE },
    // O poço: a mureta e a água parada, turquesa e mais escura no meio.
    rim(0.012, POOL + 0.005, POOL * 2 + 0.02, 0.01), rim(0.012, -POOL - 0.005, POOL * 2 + 0.02, 0.01), rim(0.012 - POOL - 0.005, 0, 0.01, POOL * 2), rim(0.012 + POOL + 0.005, 0, 0.01, POOL * 2),
    { geo: P.box(POOL * 2, 0.002, POOL * 2, 0.012, TOP + 0.002, 0), color: '#2f9aa6' },
    { geo: P.box(POOL * 1.3, 0.002, POOL * 1.3, 0.012, TOP + 0.0026, 0), color: '#1f7f93' },
    // A coluna graduada: fuste claro, as marcas dos côvados e o capitel dourado sobre a faixa azul.
    { geo: P.box(0.016, 0.116, 0.016, 0.012, TOP, 0), color: '#fbf5e4' },
    ...marks,
    { geo: P.box(0.022, 0.006, 0.022, 0.012, TOP + 0.108, 0), color: LAPIS },
    { geo: P.box(0.027, 0.009, 0.027, 0.012, TOP + 0.114, 0), color: '#e2b23c' },
    ...steps,
    // O posto do escriba: toldo de listras, banco e dois jarros.
    pole(AW - 0.02, 0.05), pole(AW + 0.02, 0.05), pole(AW - 0.02, -0.05), pole(AW + 0.02, -0.05),
    ...[0, 1, 2, 3, 4].map((i) => ({ geo: P.box(0.05, 0.004, 0.0216, AW, TOP + 0.06, -0.0432 + i * 0.0216), color: i % 2 ? '#f6efdc' : OCHRE })),
    { geo: P.box(0.016, 0.01, 0.022, AW, TOP, 0.004), color: '#8a6a44' },
    { geo: P.cyl(0.006, 0.009, 0.018, 6, AW + 0.004, TOP, -0.03), color: '#c47a4a' },
    { geo: P.cyl(0.005, 0.008, 0.014, 6, AW - 0.012, TOP, -0.038), color: '#b56a40' },
  ]);
}

/**
 * Escriba: saiote de linho (a instância o tinge), tronco nu, colar largo azul, peruca preta e o rolo de papiro
 * estendido nas mãos. Do tamanho dos aldeões (`folkGeometry` no lib.ts), olhando para +x, com o pé na origem.
 */
export function scribeGeometry(P: Prims): THREE.BufferGeometry {
  const SKIN = '#a8714a', WIG = '#1b1614';
  return P.kit([
    { geo: P.box(0.008, 0.011, 0.012), color: SKIN },
    { geo: P.cyl(0.0088, 0.0118, 0.015, 6, 0, 0.01), color: '#fff', tint: 1, grad: [0.86, 1.05, 0.01, 0.025] },
    { geo: P.cyl(0.0078, 0.0086, 0.013, 6, 0, 0.025), color: SKIN },
    { geo: P.cyl(0.0096, 0.0096, 0.003, 6, 0, 0.0365), color: LAPIS },
    { geo: P.ico(0.0072).translate(0, 0.0455, 0), color: SKIN },
    { geo: P.cyl(0.0078, 0.0084, 0.006, 6, 0, 0.0475), color: WIG },
    { geo: P.box(0.005, 0.013, 0.0135, -0.0058, 0.037), color: WIG },
    // Os braços à frente e o papiro aberto entre as mãos.
    ...[0.008, -0.008].map((z) => ({ geo: P.strut([0.002, 0.034, z], [0.013, 0.027, z * 0.8], 0.0022), color: SKIN })),
    { geo: at(P.box(0.003, 0.012, 0.017), 0.0145, 0.022, 0, 0, 0, -0.35), color: '#efe2b4' },
  ]).scale(1.4, 1.4, 1.4);
}
