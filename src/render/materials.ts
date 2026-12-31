import type { Theme } from '../themes/types';
import * as THREE from 'three/webgpu';
import { boardClarity, figureColors, gardenStudy, lakeStudy, livingSoil, sites, tracks } from './boardClarity';
import { AR, FRONT, coated, gloomAt, rainAt, rainRings, ringsOnWater, squallAt, wetAt, wetColor } from './front';
import {
  BRDF_GGX,
  BRDF_Lambert,
  F_Schlick,
  Fn,
  If,
  Loop,
  abs,
  acos,
  atan,
  attribute,
  cameraPosition,
  cameraViewMatrix,
  clamp,
  cos,
  cross,
  dFdx,
  dFdy,
  diffuseContribution,
  dot,
  exp,
  float,
  floor,
  fract,
  fwidth,
  hash,
  instanceIndex,
  length,
  materialColor,
  log2,
  luminance,
  max,
  min,
  mix,
  mod,
  modelWorldMatrix,
  normalGeometry,
  normalLocal,
  normalFlat,
  normalView,
  normalWorld,
  normalWorldGeometry,
  output,
  positionGeometry,
  positionLocal,
  positionPrevious,
  positionViewDirection,
  positionWorld,
  property,
  reference,
  refract,
  renderGroup,
  roughness,
  select,
  sign,
  sin,
  smoothstep,
  sqrt,
  specularColor,
  specularColorBlended,
  specularF90,
  step,
  texture,
  uniform,
  uniformArray,
  varying,
  vertexIndex,
  vec2,
  vec3,
  vec4,
  vertexColor,
  reflect,
  diffuseColor,
} from 'three/tsl';
import { GROUND_EXTENT, GROUND_SIZE, HEIGHT_RANGE, groundMap } from './groundMap';
import { WIND_FREQ, WIND_SPEED } from '../core/worldRhythm';
import { CLIFF_DEPTH_MAX, GROUND_COLOR_RANGE, ICE_SPLAT, PADDY_A, ROW_SPAN, TULIP_OFF, TULIP_TOP } from './groundMesh';
import { PROP_COLOR_RANGE } from './propLayer';
import { FLAP_H0 } from './flap';
import { auroraSky } from './aurora';
import { RIVER_DMAX, riverMap } from './riverMap';
import { SEA_DMAX, seaMap, wellMap } from './seaMap';
import { ARTE, arteBuild } from './arte';
import { BARE, GOWN, HUMAN, heave, human, type Ops, PART, SWING } from './gait';
import { DOG, dog } from './paws';
import { melt, packMelt, STREET_CUT, STREET_LENT, STREET_REAL, barkNear, figureNear, groundNear, plantScale, wallNear } from './streetDetail';
import { CAUSTIC_FRAMES, CAUSTIC_SIZE, makeBrushTexture, makeCausticTexture, makeNoiseTexture, makeWaterTexture } from './noise';
import { TULIP_AXIS_X, TULIP_AXIS_Z, TULIP_CLUSTER_PITCH, TULIP_PALETTE_SIZE, TULIP_PITCH, TULIP_ROW_PITCH, TULIP_ROWS } from './tulipFields';

// Materiais do jogo em TSL (nós do three.js), que compilam tanto para WebGPU
// quanto para WebGL2. Atributos por vértice dos kits (ver lib.ts):
//   color = cor fixa da parte; tint = 1 → a parte recebe a cor da instância (e leva a marca da copa, `LEAF_MARK`); glow = 1 → acende à noite.
// Atributo por instância: iColor (a cor sorteada para cada árvore, casa, planta...).
// As instâncias usam `InstancedMesh` com a geometria embrulhada por `withInstanceColor`.

/** Uniformes globais, atualizados pelo World a cada quadro. */
export const U = {
  time: uniform(0),
  /** Força da pincelada nas copas, nas paredes e na lavoura (1 = a de sempre); o estudo de miniatura (`?miniatura`, parte "tinta") a aumenta. */
  handmade: uniform(1),
  /** Tufos de folha com sombra própria na copa vista de longe (`Theme.leafClumps`; 0 = a copa lisa). */
  leafClump: uniform(0),
  /** Passo do quadro (para o vetor de movimento das plantas no antisserrilhado temporal). */
  dt: uniform(1 / 60),
  wind: uniform(new THREE.Vector2(0.8, 0.6).normalize()),
  /**
   * Caminho que o vento já andou (a soma de `wind` × `dt`, feita em `World.tick`). Quem desliza um ruído com o vento lê
   * daqui, nunca `wind` × `time`: a direção do vento muda devagar, e multiplicada pelo tempo da sessão ela arrastava o
   * desenho inteiro de lado cada vez mais depressa (depois de uns minutos, manchas cruzando o mapa a várias peças por segundo).
   */
  windDrift: uniform(new THREE.Vector2()),
  night: uniform(0),
  /** Preenchimento das fachadas em contraluz, de dia (`?fachada=base` = 0), e a cor do céu que ele leva (`World` a põe). */
  facadeFill: uniform(0.62),
  /** Contraluz da encosta no chão do Relevo e da Terra (`slopeFill`, `makeGroundMaterial`): quanto da própria cor volta à face em sombra. */
  slopeFill: uniform(0.5),
  fillSky: uniform(new THREE.Color('#bcd4ff')),
  /** Vidro escuro nas janelas de dia (`?vidro=base` = 0: o amarelo chapado de antes). */
  dayGlass: uniform(1),
  clouds: uniform(0.16),
  sparkle: uniform(new THREE.Color('#ffffff')),
  glow: uniform(new THREE.Color('#ffd98a')),
  water: uniform(new THREE.Color('#63b1dc')),
  /** Onda no chão quando uma peça assenta: (x, z, instante inicial, força). */
  ripple: uniform(new THREE.Vector4(0, 0, -100, 0)),
  /** Força do empurrão da onda do pouso nas copas e na lavoura vizinhas (1 = ligado; 0 com `?pouso=base` e com menos movimento). */
  landSway: uniform(1),
  /**
   * Água que chega pela comporta (Theme.sluice): (x, z) da comporta, instante em que a água chega e força (0 = nada); `sluiceDir`
   * aponta para o arrozal de baixo. O espelho raso desse lado acende num anel que corre da comporta para fora.
   */
  sluice: uniform(new THREE.Vector4(0, 0, -100, 0)),
  sluiceDir: uniform(new THREE.Vector2(1, 0)),
  /** Depuração de legibilidade (?silhueta): 1 pinta as decorações de preto e o chão de branco. */
  silhouette: uniform(0),
  /** Onda dourada do avanço de era: (x, z, instante inicial, força). */
  eraWave: uniform(new THREE.Vector4(0, 0, -100, 0)),
  /** Direção (para o sol) e cor da luz do sol: o caminho do sol dentro da água e a luz de contorno dos kits. */
  sunDir: uniform(new THREE.Vector3(-0.5, 0.8, 0.3).normalize()),
  sun: uniform(new THREE.Color('#fff0d8')),
  /** Quanto da metade fina das plantas aparece (1 = toda): o nível de detalhe muda aos poucos. */
  fine: uniform(1),
  /** Luz que chega ao chão (sol + céu) vezes o ganho do rebatimento: o chão devolve na cor dele. */
  bounce: uniform(new THREE.Color(0, 0, 0)),
  /** Costura de cor entre peças (0 a 1): 0 na pilha, que não tem mapa do chão. */
  seam: uniform(1),
  /** Força dos lampiões (0 de dia): poças de luz na cor das janelas em volta das casas. */
  lamps: uniform(0),
  /** Halo largo e morno em volta das casas acesas (só o Ultra, à noite): faz as vezes da luz que o SSGI espalhava. */
  halo: uniform(0),
  /** Reflexo das luzes das casas e dos lampiões na água, 0 de dia (estudo da luz, `NIGHT_DEEP.glint`). */
  lampGlint: uniform(0),
  /** Luar na borda das casas e das serras (`rimSun`), 0 a 1 com a noite (V10, `LuzSpec.night`). */
  moonRim: uniform(0),
  /** Estação da partida: 0 primavera, 1 verão, 2 outono, 3 inverno. */
  season: uniform(1),
  /** 1 no inverno: neve nas faces viradas para cima e gelo na beira da água. */
  snow: uniform(0),
  /** Quanto a neve do telhado é contida (Theme.roofSnow): 0 = o véu de sempre, 1 = pouca, para a cor da telha ler de longe. */
  roofSnow: uniform(0),
  /**
   * Estação com cara própria no tema (`Theme.seasonLook`, estudo da vegetação): `seasonStd` desliga a tinta padrão das copas
   * (primavera clara, outono ocre); `seasonLeaf` é para onde as copas que perdem a folha puxam (rgb, e em `a` quanto), em
   * `seasonLeafShare` das árvores; `seasonGround` é para onde puxam o prado e as plantas rasteiras (rgb e quanto). Tudo em 0 =
   * a estação de sempre.
   */
  seasonStd: uniform(1),
  seasonLeaf: uniform(new THREE.Vector4(0, 0, 0, 0)),
  seasonLeafShare: uniform(1),
  seasonGround: uniform(new THREE.Vector4(0, 0, 0, 0)),
  /** Folhas no chão da mata (`SeasonLook.fallen`): as duas cores, com a quantidade no `w`; 0 = nenhuma. */
  fallenA: uniform(new THREE.Vector4(0, 0, 0, 0)),
  fallenB: uniform(new THREE.Vector4(0, 0, 0, 0)),
  /** Via de terra ou areia: a cor do sulco das rodas, onde a água junta primeiro, e no `w` 1; na via calçada, 0 (a pedra molhada brilha, sem barro). */
  rut: uniform(new THREE.Vector4(0, 0, 0, 0)),
  /** Areia que corre rente ao chão: a cor dela e, no `w`, quanto (0 = tema sem areia ou movimento reduzido). */
  sandRun: uniform(new THREE.Vector4(0, 0, 0, 0)),
  /** Quanto da neve de inverno cobre as parcelas de plantação do chão (Theme.fieldSnow; 1 = tudo, como sempre). */
  fieldSnow: uniform(1),
  tulipField: uniform(0),
  tulipGarden: uniform(0),
  tulipPreview: uniform(new THREE.Vector4(TULIP_AXIS_X, TULIP_AXIS_Z, 0, 0)),
  tulipSoil: uniform(new THREE.Color()),
  /** Tom da folhagem do campo em faixas, multiplicado no verde da tulipa (1 = como sempre; a lavanda puxa para o cinza-sálvia). */
  tulipLeaf: uniform(new THREE.Vector3(1, 1, 1)),
  tulipColors: Array.from({ length: TULIP_PALETTE_SIZE }, () => uniform(new THREE.Color())),
  /** Fileiras da lavoura no chão (Theme.fieldRows): força (0 desliga) e passo. */
  fieldRows: uniform(new THREE.Vector2(0, 0.15)),
  /** Arrozal alagado no campo grande (Theme.paddyFields): 1 liga a água e as taipas no chão das peças marcadas (`PADDY_A`); a cor da água, a da taipa e o passo dos talhões. */
  paddyField: uniform(0),
  paddyWater: uniform(new THREE.Color('#3f6b66')),
  paddyBund: uniform(new THREE.Color('#7d8a55')),
  paddyPitch: uniform(0.34),
  /**
   * Tapete do campo em faixas: 1 = os canteiros maduros cobrem a terra com a cor da flor já na vista de jogo (faixas contínuas,
   * como os bollenvelden vistos de longe); 0 = o desenho de antes (`?tulipas=base`), terra com tufos e a cor só bem de longe.
   */
  tulipCarpet: uniform(1),
  /** Pétala fosca: quanto do brilho de seda sai das corolas e quanto a cor do chão cede debaixo delas (0 = o de antes, `?tom=base`). */
  tulipMatte: uniform(1),
  /** Joelho do brilho de seda das plantas: quanto maior, mais baixo o teto da soma (`g / (1 + joelho × g)`; 0 = sem teto, `?tom=base`). */
  silkKnee: uniform(1.2),
  /**
   * Campo em faixas em repouso (`SeasonLook.fieldRest`, o inverno da Holanda): rgb é a cobertura dos canteiros (palha) e `w`, de
   * 0 a 1, quanto. Em repouso o chão mostra os canteiros cobertos, a neve fica nos sulcos e as flores (`crop:<faixa>`) afundam.
   */
  bandRest: uniform(new THREE.Vector4(0, 0, 0, 0)),
  /** Neve soprada em manchas sobre a cobertura dos canteiros (`SeasonLook.fieldDrift`), 0 a 1. */
  bandDrift: uniform(0),
  /** Lago congelado no campo grande (Theme.iceFields): 1 liga o gelo no chão das peças marcadas (`PADDY_A`); gelo limpo, leitoso e a neve soprada. */
  iceField: uniform(0),
  /** Serra por família (`serra.ts`): o que cobre os topos (neve, ou a mata em dois verdes) e se é mata (1) ou neve (0). */
  cragCover: uniform(new THREE.Color('#f4f7fb')),
  cragCover2: uniform(new THREE.Color('#dbe8f6')),
  cragWood: uniform(0),
  iceDeep: uniform(new THREE.Color('#5f86a3')),
  iceMilk: uniform(new THREE.Color('#b8d0e0')),
  iceSnow: uniform(new THREE.Color('#eef3f7')),
  /** Raso da margem do lago. */
  iceShore: uniform(new THREE.Color('#a5d8da')),
  /** Força do vento do tema (1 = o balanço de sempre). */
  gust: uniform(1),
  /**
   * Um vento só (A4 da direção de arte, padrão desde 21/12/2026): 1 = copas e plantações dobram com a mesma mancha de rajada que corre
   * no chão, e nuvens, calombos dos cúmulos e névoa andam no rumo do vento (`core/worldRhythm.ts`). 0 = o vento de antes (`?vento=0`).
   */
  oneWind: uniform(1),
  /** Brisa (A12, padrão; `?brisa=0` = 0): 1 faz o pano das bandeiras tremular (`flagFlap`); 0 = o pano parado de sempre. */
  brisa: uniform(0),
  /** Várzea (Theme.floodplain): 1 liga a cor fértil perto do rio (0 na pilha e nos temas sem ela), alcance em unidades do mundo e a cor. */
  flood: uniform(0),
  /** Quanto da cor fértil a lavoura leva (`floodplain.field`): abaixo de 1 ela não se confunde com o prado da margem. */
  floodField: uniform(1),
  floodReach: uniform(2),
  floodColor: uniform(new THREE.Color('#4a3a28')),
  /**
   * Terra contínua (encaixe fluido, 0 nos outros modos e na pilha): 1 faz o chão ler o campo de terreno do mundo (`groundMap.landTexture`)
   * no lugar dos pesos por vértice, então as manchas de prado, mata, lavoura e vila atravessam as emendas com contorno orgânico.
   */
  land: uniform(0),
  /** Encostas fora do encaixe fluido: o chão lê a normal suave do mapa de alturas (no fluido isso já vale por `land`). */
  hillN: uniform(0),
  /** Calçamento da vila (`?calcada`, protótipo D58): 0 = terra como sempre, 1 = pedras em fiadas no chão de vila (também na pilha, que é a mesma peça). */
  pave: uniform(0),
  /** Chão da vila habitada (`?vilachao=base` = 0): quintais, hortas, trechos calçados e caminhos de terra batida, tudo pelo ruído do mundo. */
  vilaChao: uniform(1),
  /** Entorno pintado (`Theme.surroundLook`, `makeVoidMaterial`); `?campo=base` = 0: o entorno liso de antes. */
  campo: uniform(1),
  /** Inclinação (o y da normal) em que o chão deixa de ser topo e vira lateral de terra lisa: abaixo de x é lateral, acima de y é topo (`?barranco=base` volta a 0,55 e 0,9). */
  topSlope: uniform(new THREE.Vector2(0.3, 0.62)),
  /** Copa à noite: quanto a folha clara desce (2; 0 = `?luar=base`, o luar igual em toda a copa). */
  leafNight: uniform(2),
  /** Brilho do sol no rio e no lago visto de longe: a sobra, e onde o recuo começa e termina (`?cintilo=base` = 0,28, de 8 a 32). */
  farGlint: uniform(new THREE.Vector3(0.1, 6, 15)),
  /** Brilho do sol na água: o joelho, a qualquer distância, e quanto o ruído fino o quebra em cintilas de perto (`?cintilo=base` = 0 e 0). */
  nearGlint: uniform(new THREE.Vector2(1, 1)),
  /**
   * Entorno de pergaminho: de quanto a quanto da costa (unidades do mundo; uma casa tem 1,73) o traço da grade de hexágonos some. Ele
   * serve para mostrar onde a próxima peça cabe; no entorno inteiro virava um ladrilho por cima da paisagem. `?grade=base` o estende.
   */
  grade: uniform(new THREE.Vector2(0.9, 2.2)),
  /** 1 = o vazio em volta da ilha: sombra com a cor do chão nos temas secos e, de perto (`nearK`), laje rala, traço fino e textura do lugar. `?vazio=base` põe 0. */
  vazio: uniform(1),
  /** Verde do quintal da vila: o prado do tema puxado para a moita (num prado ocre ou seco, só com a cor dele, o quintal sumiria). */
  yard: uniform(new THREE.Color('#6f9048')),
  /**
   * O que o tema troca no chão da vila (`Theme.villageGround`, posto por `setVillageGround`). Cores em linear; nos `Vector4`, o `w`
   * diz se o tema deu a cor (0 = a conta padrão). `vilaTread` é quanto a neve sai dos lugares pisados.
   */
  vilaBase: uniform(new THREE.Vector4()),
  vilaPath: uniform(new THREE.Vector4()),
  vilaPave: uniform(new THREE.Vector4()),
  vilaLitter: uniform(0),
  vilaLitterA: uniform(new THREE.Color()),
  vilaLitterB: uniform(new THREE.Color()),
  /** 1 = o que fica junto das casas é folha solta, uma a uma (`leaves`); 0 = mancha de terra e palha. */
  vilaLeaves: uniform(0),
  vilaCover: uniform(0),
  vilaTread: uniform(0),
  vilaTuft: uniform(0.55),
  vilaBeds: uniform(1),
  /** Via (`Theme.roadLook`): o segundo tom e a junta do tijolo; o alcance do cascalho na de terra (0 nas outras). */
  roadAlt: uniform(new THREE.Color()),
  roadJoint: uniform(new THREE.Color()),
  roadGrit: uniform(0),
  /** Cor de cada terreno do tema [prado, mata, plantação, vila]: a cor do campo de terreno, para somar só a diferença à cor do vértice. */
  landCol: [uniform(new THREE.Color()), uniform(new THREE.Color()), uniform(new THREE.Color()), uniform(new THREE.Color())],
  /** Modo Relevo: 1 mostra a rocha das encostas íngremes no chão (0 nos outros modos e na pilha) e a cor dela (a rocha do tema). */
  rock: uniform(0),
  rockColor: uniform(new THREE.Color('#8a857c')),
  /** Falésia (a parede da beira, `makeGroundMaterial`): terra e terra funda do tema, e a cota do fundo comum (o pé molhado). */
  cliffSoil: uniform(new THREE.Color('#8a6a4a')),
  cliffDark: uniform(new THREE.Color('#4a3a2a')),
  cliffFloor: uniform(-0.28),
  /** 1 = a face da falésia de costas para o sol ganha luz quente (`wallFill`); 0 = como antes (`?quina=base`). */
  wallWarm: uniform(1),
  /** Aurora boreal (Theme.skyFx): 0 a 1, sobe à noite (aurora.ts). */
  aurora: uniform(0),
};

/** Põe nos uniformes o que o tema troca no chão da vila; o que ele não dá volta ao padrão (`yard`: o `World` já pôs o do tema). */
export function setVillageGround(spec: Theme['villageGround']) {
  const c = new THREE.Color();
  const tint = (v: THREE.Vector4, hex?: string) => {
    c.set(hex ?? '#000000');
    v.set(c.r, c.g, c.b, hex ? 1 : 0);
  };
  tint(U.vilaBase.value, spec?.base);
  tint(U.vilaPath.value, spec?.path);
  tint(U.vilaPave.value, spec?.pave);
  if (spec?.yard) U.yard.value.set(spec.yard);
  U.vilaLitter.value = spec?.litter ? 1 : 0;
  if (spec?.litter) {
    U.vilaLitterA.value.set(spec.litter[0]);
    U.vilaLitterB.value.set(spec.litter[1]);
  }
  U.vilaLeaves.value = spec?.leaves ? 1 : 0;
  U.vilaCover.value = spec?.cover ?? 0;
  U.vilaTread.value = spec?.tread ?? 0;
  U.vilaTuft.value = spec?.tuft ?? 0.55;
  U.vilaBeds.value = spec?.beds === false ? 0 : 1;
}

export const noiseTex = makeNoiseTexture();
/**
 * Número de célula (inteiro, dos dois lados do zero) em semente nunca negativa. O `hash` do three começa por `toUint()`: no WebGPU um
 * negativo satura em 0 e metade do mapa fica com um sorteio só; no WebGL2 o resultado é indefinido. Semente por posição passa por aqui.
 */
const signed = (n: N): N => abs(n).mul(2).add(step(0, n));
/** Opacidade das casas vazias em mancha (encaixe fluido): o SkyDriver e o World a atualizam junto da opacidade do material (hora do dia, mar ou papel). */
export const slotAlpha = uniform(0.5);
/**
 * Casa vazia em mancha: o disco (raio 1) esmaece do meio para a borda, e o raio treme pelo ruído do MUNDO, então duas manchas
 * vizinhas se fundem num véu contínuo em volta da ilha em vez de lerem como seis lados.
 */
export const slotBlob = () => {
  const wob = texture(noiseTex, positionWorld.xz.div(2.3)).g.sub(0.5).mul(0.6);
  // Em repouso o véu fica ralo (`SLOT_REST_VEIL`) e só volta ao corpo de antes perto do fantasma.
  const body = mix(float(1), slotNear().mul(1 - SLOT_REST_VEIL).add(SLOT_REST_VEIL), slotRest);
  return smoothstep(float(1).add(wob), float(0.45).add(wob), length(positionGeometry.xz)).mul(slotAlpha).mul(body);
};
/**
 * Casas vazias em repouso (visual, rodada 2, item 1.2). A laje cheia era o elemento mais claro da tela à noite e sobre o papel:
 * disputava com a ilha. Em repouso cada casa vazia é só um contorno fino e um resto de preenchimento; a laje cheia aparece em
 * volta do fantasma (`slotFocus`: x, z e força de 0 a 1, que o World anima), onde quem joga está olhando.
 * `slotRest` = 0 volta à laje cheia de sempre (`?lajes=base`).
 */
export const slotFocus = uniform(new THREE.Vector3());
export const slotRest = uniform(1);
/** 1 com o entorno de mar: lá a sombra de contato na laje não alivia (`footTint`). */
export const slotSea = uniform(0);
/** Quanto do preenchimento fica em repouso (hexágono) e quanto do véu (mancha do encaixe fluido). */
const SLOT_REST_FILL = 0.22;
const SLOT_REST_VEIL = 0.4;
/** Largura do contorno em fração do apótema e quanto ele pesa a mais que o preenchimento de antes (teto 1 de opacidade). */
const SLOT_LINE_W = 0.06;
const SLOT_LINE_GAIN = 1.25;
/** Piso de opacidade do contorno: na areia à noite a laje é quase transparente e o fio sumia junto. */
const SLOT_LINE_MIN = 0.3;
/** Raios (em unidades do mundo) em que a laje cheia começa a sumir e some em volta do fantasma: a casa do fantasma e as vizinhas ficam cheias. */
const SLOT_NEAR_IN = 2.3;
const SLOT_NEAR_OUT = 4.6;
/** Traço da casa vazia com a câmera em cima (na vista de jogo vale `SLOT_LINE_W`). */
const SLOT_LINE_NEAR = 0.022;
const NEAR_IN = 8;
const NEAR_OUT = 17;
/**
 * 1 com a câmera em cima do chão, 0 com a ilha inteira na tela (no começo da partida, de poucas peças, a câmera já está perto). Pela
 * distância, não pelo pixel, para valer igual em 1080p e em 4K. A Maquete clara (`?mesa=clara`) tem o seu traço e fica fora. De perto a laje
 * lisa e o traço largo, feitos para mostrar de longe onde a peça cabe, liam como piso de concreto rejuntado.
 */
const nearK = (): N => boardClarity ? float(0) : smoothstep(NEAR_OUT, NEAR_IN, length(cameraPosition.sub(positionWorld))).mul(U.vazio);
const slotNear = (): N => float(1).sub(smoothstep(SLOT_NEAR_IN, SLOT_NEAR_OUT, length(positionWorld.xz.sub(slotFocus.xy)))).mul(slotFocus.z);
/** Opacidade da casa vazia em hexágono (raio 0,9, vértice no +x): contorno pela distância à borda, preenchimento pelo fantasma. */
export const slotHex = () => {
  const p = abs(positionGeometry.xz);
  // 0 no meio, 1 na borda do hexágono.
  const d = max(p.y, p.x.mul(0.8660254).add(p.y.mul(0.5))).div(0.9 * 0.8660254);
  // À noite o chão é quase liso e o traço largo é o que mostra a casa: ele só afina de dia.
  const width = boardClarity ? float(0.038) : mix(float(SLOT_LINE_W), float(SLOT_LINE_NEAR), nearK().mul(float(1).sub(U.night)));
  const line = smoothstep(float(1 - 0.03).sub(width), float(1).sub(width), d);
  const restFill = boardClarity ? 0.36 : SLOT_REST_FILL;
  // Só o repouso rareia de perto: em volta do fantasma a laje continua cheia.
  const fill = mix(float(restFill).mul(float(1).sub(nearK().mul(0.6))), float(1), slotNear());
  const rest = max(slotAlpha.mul(fill), line.mul(slotAlpha.mul(SLOT_LINE_GAIN).max(SLOT_LINE_MIN))).min(1);
  return mix(slotAlpha, rest, slotRest);
};
/** Pinceladas (noise.ts): traços longos, toques curtos e manchas de tom. */
const brushTex = makeBrushTexture();
const waterTex = makeWaterTexture();

// Os tipos do TSL distinguem nós "variáveis" de expressões e travam composições válidas;
// nos auxiliares abaixo usamos um tipo aberto (a validação real é a compilação do shader).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;
type N2 = N;
type N3 = N;

/** Camada das nuvens (clouds.ts): a base plana e o topo dos cúmulos mais altos. */
export const CLOUD_BASE = 4.4;
export const CLOUD_TOP = 6.6;

/**
 * Deriva das nuvens (unidades do mundo, somada ao ponto lido). Antes, só pelo tempo e num rumo fixo, entre 143° e 180° do vento:
 * a sombra da nuvem cruzava o campo contra a mancha da rajada. Com `U.oneWind`, o caminho do vento na mesma velocidade.
 */
const cloudDrift = (): N => mix(vec2(U.time.mul(0.13), U.time.mul(0.071)), U.windDrift.mul(-WIND_SPEED.cloud), U.oneWind);

/**
 * Cobertura de nuvens em (x, z). `field` = o ruído, manchas grandes que andam com o vento; `puff` = onde há nuvem de verdade
 * (0 a 1): cúmulos menores agrupados dentro das manchas mais densas. É o que clouds.ts desenha no céu com a câmera longe e o que
 * faz a sombra funda no chão. Os dois saem da mesma leitura: esta conta roda em todo pixel iluminado.
 */
const cloudCover = (xz: N2): { field: N; puff: N } => {
  const p = xz.add(cloudDrift()).toVar();
  const field = texture(noiseTex, p.div(42)).r.toVar();
  const puff = smoothstep(0.56, 0.7, field).mul(smoothstep(0.45, 0.68, texture(noiseTex, p.div(17)).g)).mul(U.clouds.div(0.16).min(1));
  return { field, puff };
};
/** Só onde há nuvem (ver `cloudCover`). */
export const cloudPuff = (xz: N2): N => cloudCover(xz).puff;

/**
 * Sombra das nuvens (1 = sol pleno): só escurece a luz direta. Lê a cobertura no ponto em que
 * o raio até o sol cruza a camada das nuvens, então cada sombra fica sob a sua nuvem.
 */
const cloudLight = Fn(([p]: [N2]) => {
  const q = p.add(U.sunDir.xz.div(U.sunDir.y.max(0.15)).mul((CLOUD_BASE + CLOUD_TOP) / 2));
  // Véu leve onde o ruído passa da metade e sombra mais funda sob os cúmulos.
  const { field, puff } = cloudCover(q);
  const lit = float(1).sub(U.clouds.mul(smoothstep(0.47, 0.7, field)).mul(1.8)).sub(puff.mul(0.3));
  return AR.has('frente') ? lit.mul(float(1).sub(gloomAt(p))) : lit;
});

/**
 * Onda que corre pelo chão a partir da peça que assentou: um pulso que sobe e desce,
 * some em ~1,5 s e não mexe na própria peça (começa na borda dela).
 */
const rippleY = (pw: N, t: N) => {
  const d = length(pw.xz.sub(U.ripple.xy));
  const age = t.sub(U.ripple.z).max(0);
  const x = d.sub(age.mul(3.2).add(0.75));
  const wave = sin(x.mul(10)).mul(exp(x.mul(x).mul(-14)));
  return wave.mul(exp(age.mul(-1.9))).mul(smoothstep(0.6, 0.95, d)).mul(U.ripple.w).mul(0.042);
};

/**
 * Faixa dourada do avanço de era (0 a 1): ~0,8 de largura, corre a 6 unidades/s a partir do
 * Centro e se apaga devagar enquanto atravessa o mapa.
 */
const eraBand = (pw: N, t: N) => {
  const d = length(pw.xz.sub(U.eraWave.xy));
  const age = t.sub(U.eraWave.z).max(0);
  const x = d.sub(age.mul(6)).div(0.4);
  return exp(x.mul(x).negate()).mul(exp(age.mul(-0.35))).mul(U.eraWave.w);
};
const ERA_GOLD = vec3(1, 0.74, 0.3);

/**
 * Desloca `positionLocal` (e `positionPrevious`, para o TRAA) pela onda e por um extra opcional.
 * Com `lift`, a faixa da era estica as construções em y (+15% a partir do chão).
 */
function displaced(extra?: (p: N, t: N, now: boolean, pw: N) => N, lift = false) {
  return Fn(() => {
    const now = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz;
    const prev = modelWorldMatrix.mul(vec4(positionPrevious, 1)).xyz;
    const tPrev = U.time.sub(U.dt);
    let dNow: N = vec3(0, rippleY(now, U.time), 0);
    let dPrev: N = vec3(0, rippleY(prev, tPrev), 0);
    if (lift) {
      const h = max(positionGeometry.y, 0).mul(0.15);
      dNow = dNow.add(vec3(0, h.mul(eraBand(now, U.time)), 0));
      dPrev = dPrev.add(vec3(0, h.mul(eraBand(prev, tPrev)), 0));
    }
    if (extra) {
      dNow = dNow.add(extra(positionLocal, U.time, true, now));
      dPrev = dPrev.add(extra(positionPrevious, tPrev, false, prev));
    }
    positionPrevious.addAssign(dPrev);
    return positionLocal.add(dNow);
  })();
}

// ---------------------------------------------------------------- luz indireta

/**
 * Luz indireta (o céu) que chega a cada pixel, gravada pelo modelo de luz dos materiais do
 * jogo. A oclusão de ambiente (post.ts) escurece só essa parte da cor: o sol direto, as
 * janelas acesas e o contorno das copas não ganham halo escuro nos cantos.
 */
const indirectLight = property('vec3', 'IndirectLight');
const splitLit = new WeakSet<THREE.Material>();

const GROUND_TEXEL = (GROUND_EXTENT * 2) / GROUND_SIZE;

/**
 * Luz que não vem do sol nem do céu, lida do mapa do chão visto de cima (groundMap.ts): o
 * chão iluminado rebate a cor dele nas faces viradas para os lados e para baixo (paredes,
 * beirais, o miolo das copas), e os lampiões acendem poças de luz em volta das casas.
 */
const extraLight = Fn(() => {
  const p = positionWorld;
  const uv = p.xz.div(GROUND_EXTENT * 2).add(0.5);
  // Altura do ponto acima do chão da casa (R3): em platô de nível 1 ou 2 o y absoluto sobe 0,3 ou 0,6 e as poças dos lampiões
  // e o rebatimento sumiriam. No nível 0 o chão vale 0 e a conta é a de sempre.
  const py = p.y.sub(texture(groundMap.heightTexture, uv).level(float(0)).r.mul(HEIGHT_RANGE));
  // Só acima do chão (as laterais das peças olham para o vazio, não para o chão) e dentro do
  // mapa: fora dele, a borda esticada riscaria o chão com poças de lampião.
  const above = smoothstep(-0.03, 0.02, py).mul(step(max(abs(p.x), abs(p.z)), GROUND_EXTENT));
  // Quanto mais alto o ponto, mais largo o pedaço de chão que ele vê (um nível por dobra).
  const lod = log2(max(py, 0.02).mul(2 / GROUND_TEXEL)).max(0);
  const ground = texture(groundMap.texture, uv).level(lod).rgb;
  const bounce = ground.mul(U.bounce).mul(float(1).sub(normalWorld.y).mul(0.5));
  // Lampiões: perto do chão, mais no chão que nas paredes, tremulando devagar.
  // De dia, com `U.lamps` e `U.halo` em 0, as três leituras não acontecem.
  const light = bounce.toVar();
  const up = normalWorld.y.toVar(), high = py.toVar(), at = uv.toVar();
  If(U.lamps.add(U.halo).greaterThan(0), () => {
    const pool = texture(groundMap.texture, at).level(float(0.5)).a;
    const flicker = texture(noiseTex, p.xz.mul(0.5).add(vec2(U.time.mul(0.37), U.time.mul(-0.29)))).g.mul(0.5).add(0.75);
    const lamp = U.glow.mul(U.lamps.mul(pool).mul(flicker).mul(smoothstep(0.5, 0, high)).mul(up.mul(0.7).add(0.3)));
    // Halo: a mesma luz dos lampiões lida num nível grosso do mapa, então a poça vira uma
    // mancha larga que alcança o chão, a água e as paredes ao redor (sem custo de passe).
    const halo = U.glow.mul(U.halo.mul(texture(groundMap.texture, at).level(float(3.5)).a).mul(smoothstep(0.9, 0, high)).mul(up.mul(0.5).add(0.5)));
    light.addAssign(lamp.add(halo));
  });
  return light.mul(above);
});

class SplitLighting extends THREE.PhysicalLightingModel {
  indirect(builder: N) {
    builder.context.irradiance.addAssign(extraLight());
    super.indirect(builder);
  }

  finish(builder: N) {
    super.finish(builder);
    const { indirectDiffuse, indirectSpecular } = builder.context.reflectedLight;
    indirectLight.assign(indirectDiffuse.add(indirectSpecular));
  }
}

/** Material padrão dos kits, do chão e da água: o mesmo PBR, gravando a luz indireta. */
class LitMaterial extends THREE.MeshStandardNodeMaterial {
  constructor(params?: ConstructorParameters<typeof THREE.MeshStandardNodeMaterial>[0]) {
    super(params);
    splitLit.add(this);
  }

  setupLightingModel() {
    return new SplitLighting();
  }
}

/**
 * Fração da cor final que é luz indireta (0 a 1), para uma saída do passe da cena. Os
 * materiais sem o modelo acima (vazio, galeria) recebem a oclusão inteira, como antes.
 */
export const indirectShare = (m: THREE.Material | null | undefined): N =>
  m && splitLit.has(m) ? luminance(indirectLight).div(luminance(output.rgb).max(1e-4)).min(1) : float(1);

/** Recebe a sombra do sol e multiplica pelas nuvens (o tipo do three declara a função sem parâmetro). */
const plainShadow = Fn(([shadow]: [N]) => shadow.mul(cloudLight(positionWorld.xz))) as unknown as () => THREE.Node;
/**
 * Pacote `?arte=sombra` (A1): o que a sombra tira do sol volta na cor fria do tema (`ARTE.shadowTint`; preto = a sombra de sempre).
 * A sombra passa de escalar a cor, e o three a multiplica pela cor da luz direta do mesmo jeito. Só entra no shader com o pacote
 * compilado (o padrão; `?arte=base` não compila).
 */
const tintedShadow = Fn(([shadow]: [N]) => {
  const s = shadow.mul(cloudLight(positionWorld.xz));
  return vec3(s).add(vec3(float(1).sub(s)).mul(ARTE.shadowTint));
}) as unknown as () => THREE.Node;
/** A sombra que os materiais recebem; a escolha acontece quando o shader é montado, depois de o `main.ts` decidir o `?arte`. */
const shadowWithClouds = ((shadow: N) => ((arteBuild.compiled ? tintedShadow : plainShadow) as unknown as (s: N) => N)(shadow)) as unknown as () => THREE.Node;

/** O que o mar do entorno e o pé dos maciços leem juntos (`makeVoidMaterial` e `makeRangeMaterial`): a hora e o raio movem os dois. */
const OPEN_SEA = {
  bg: uniform(new THREE.Color()),
  center: uniform(new THREE.Vector2()),
  radius: uniform(6),
  deep: uniform(new THREE.Color('#1c5a9c')),
  sky: uniform(new THREE.Color('#9cc8ee')),
  seaDim: uniform(1),
};

/** Cordilheira do entorno (`Theme.relief.range`, `rangeLayer.ts`): cores e cotas dos andares da montanha; o World as põe ao trocar de tema. */
export const RANGE = {
  forest: uniform(new THREE.Color('#3f5a3c')),
  /** Segunda cor de mata, em manchas largas (a folhagem de outono); igual à primeira nos temas que não a pedem. */
  forest2: uniform(new THREE.Color('#3f5a3c')),
  meadow: uniform(new THREE.Color('#84a35d')),
  stone: uniform(new THREE.Color('#7c858a')),
  /** Cotas acima do pé dos maciços: fim da mata, fim do pasto e começo da neve. */
  lines: uniform(new THREE.Vector3(1.2, 2, 2.8)),
  /** Altura do chão do entorno (o pé dos maciços). */
  base: uniform(0),
  /** Cor do chão em que o pé se funde e quanto dela é própria (não iluminada), como no entorno: o pergaminho guarda a cor à noite. */
  foot: uniform(new THREE.Color('#bfcdd3')),
  footEmit: uniform(0.6),
  /** A cor do pé longe do tabuleiro, onde o entorno pintado volta ao papel ou ao fundo, e o anel dessa passagem: centro (x, y), começo (z) e largura (w). */
  footFar: uniform(new THREE.Color('#bfcdd3')),
  ring: uniform(new THREE.Vector4(0, 0, 1e4, 10)),
  /** 1 = o pé some num véu da cor do entorno (névoa do pergaminho, areia); 0 = entra direto no chão (o mar). */
  veil: uniform(1),
  /** 1 = no mar com véu, o pé entra na água (`range.shore`): a cor do mar junto à linha d'água, rocha molhada e bruma solta acima. */
  shore: uniform(0),
  /** Quanto da normal é a do campo (o resto é a da faceta), quanto o arvoredo salpica o pasto (0 = pasto liso) e quanto o pé deita a luz na do chão do entorno (0 no mar e com `?campo=base`). */
  soft: uniform(0.6),
  copses: uniform(0),
  flatFoot: uniform(0),
  /** Quanto das manchas do chão o pé leva: à noite o luar cobre parte delas na areia. */
  footLook: uniform(1),
  /** Quanto a montanha vira silhueta ao luar (0 de dia; `rangeFoot`, world.ts) e o tom dela. */
  moon: uniform(0),
  moonTint: uniform(new THREE.Color(0.7, 0.96, 1.65)),
};

/** Quanto da cor do mar do entorno é iluminada e quanto é própria (o pé dos maciços no mar usa as mesmas). */
const SEA_LIT = 0.72;
const SEA_EMIT = 0.2;

/** Entorno pintado (`Theme.surroundLook`): os números do lugar, divididos pelo material do vazio e pelo pé dos maciços. */
const PAINTED = {
  /** Entorno pintado (`Theme.surroundLook`, posto pelo `setSurround`): 1 = o tema tem; o resto são os números dele. */
  look: uniform(0),
  relief: uniform(0),
  scale: uniform(5),
  stretch: uniform(1),
  /** Rumo (cos, sin) das dunas, sulcos e bancos. */
  axis: uniform(new THREE.Vector2(1, 0)),
  /** 1 = o detalhe de perto são folhas caídas na segunda cor; 0 = tufos (o próprio chão, mais escuro). */
  leaves: uniform(0),
  /** > 0 cristas de duna; < 0 sulcos de erosão; 0 colinas redondas. */
  ridge: uniform(0),
  detail: uniform(0),
  /** Tons do lugar como multiplicadores do chão (cor do tema ÷ cor do chão): acompanham a hora sem mais uniformes. */
  tintA: uniform(new THREE.Color(1, 1, 1)),
  tintB: uniform(new THREE.Color(1, 1, 1)),
  patch: uniform(0),
  /** 1 = as manchas seguem a altura (bancos de névoa, vales) em vez de um ruído à parte. */
  byHeight: uniform(0),
  trail: uniform(0),
  layers: uniform(0),
  drift: uniform(0),
  /** Só no pergaminho: a cor da aquarela do lugar (multiplicador do papel), que entra longe da costa. */
  wash: uniform(new THREE.Color(1, 1, 1)),
};

/**
 * Entorno pintado: o chão em volta ondula e pega luz. A altura h(p) sai de UMA leitura de ruído largo (mais contas: cristas de duna
 * ou sulcos), lida no ponto e um passo na direção do sol; a diferença é o claro e o escuro (passo mais comprido com o sol baixo,
 * quase nada à noite). Por cima, manchas, trilhas, estratos e, só de perto, tufos ou folhas. Devolve um multiplicador do chão.
 * Três leituras de textura; com a câmera perto, mais duas (quatro com folhas, seis com a névoa dos Alpes).
 */
const lookMul = Fn(([q, fade]: [N2, N]) => {
  const drift = vec2(U.time.mul(PAINTED.drift), U.time.mul(PAINTED.drift).mul(0.37));
  const turn = (v: N2): N2 => vec2(v.x.mul(PAINTED.axis.x).add(v.y.mul(PAINTED.axis.y)), v.y.mul(PAINTED.axis.x).sub(v.x.mul(PAINTED.axis.y)));
  const sample = (at: N2) => {
    const r = turn(at).div(vec2(PAINTED.scale, PAINTED.scale.mul(PAINTED.stretch))).add(drift);
    const n = texture(noiseTex, r.div(4).add(vec2(0.13, 0.57)));
    const soft = n.r.mul(0.6).add(n.g.mul(0.4));
    // Duna: subida longa a barlavento, descida curta e sombria a sotavento; o ruído entorta a crista e a interrompe.
    const phase = fract(r.x.mul(0.9).add(n.a.mul(2.2)).add(n.r.mul(1.3)));
    const dune = min(smoothstep(0.0, 0.74, phase), float(1).sub(smoothstep(0.74, 1.0, phase))).mul(smoothstep(0.34, 0.6, n.g)).mul(0.42).add(soft.mul(0.45).add(0.1));
    // Sulco: um vale estreito e fundo ao longo das curvas do ruído fino.
    const gully = soft.sub(float(1).sub(smoothstep(0.0, 0.09, abs(n.a.sub(0.5)))).mul(0.16));
    const h = mix(mix(soft, dune, PAINTED.ridge.max(0)), gully, PAINTED.ridge.negate().max(0));
    return vec4(h, n.a, n.g, n.r);
  };
  const s0 = sample(q).toVar();
  const sunLow = smoothstep(0.78, 0.4, U.sunDir.y);
  const step = U.sunDir.xz.normalize().mul(PAINTED.scale.mul(0.11).div(U.sunDir.y.max(0.35)));
  const s1 = sample(q.add(step)).toVar();
  const slope = clamp(s0.x.sub(s1.x).mul(9), -1, 1);
  const k = PAINTED.relief.mul(sunLow.mul(0.35).add(1)).mul(float(1).sub(U.night.mul(0.8)));
  // Sombra um tico mais fria e a luz mais quente, para o relevo ler como sol e não como mancha.
  const light = vec3(1).add(mix(vec3(1.1, 1.0, 0.82), vec3(0.95, 1.0, 1.1), step01(slope)).mul(slope).mul(k));
  const patchSrc = mix(s0.y.mul(0.55).add(s0.z.mul(0.45)), s0.x, PAINTED.byHeight);
  const spot = smoothstep(0.46, 0.64, patchSrc).mul(PAINTED.patch);
  const col = light.mul(mix(vec3(1), PAINTED.tintA, spot)).toVar();
  // Estratos: faixas finas que seguem as curvas de nível (o tufo em camadas); trilhas: a linha sinuosa de um ruído, interrompida.
  const band = smoothstep(0.3, 0.7, abs(fract(s0.x.mul(8)).sub(0.5)).mul(2)).mul(PAINTED.layers).mul(smoothstep(0.35, 0.6, s0.z));
  col.assign(mix(col, col.mul(PAINTED.tintB), band));
  const path = float(1).sub(smoothstep(0.004, 0.022, abs(s0.y.sub(0.56)))).mul(smoothstep(0.46, 0.62, s0.w)).mul(PAINTED.trail);
  col.assign(mix(col, col.mul(PAINTED.tintB), path));
  // Só de perto: grão do chão, tufos ou folhas (pontos na segunda cor, com um lado claro) e a ondulação do vento na areia.
  const fine = texture(noiseTex, q.mul(0.34).add(vec2(0.71, 0.29)));
  const near = float(1).sub(fade);
  // Os pontos são menores que a ondulação: somem antes (com o pixel em uns 0,06), senão a vista aberta vira granulado.
  const tiny = float(1).sub(fade.mul(5)).max(0);
  const close = nearK().toVar();
  // As folhas trocam de desenho com a câmera em cima (mais abaixo): estes pontos, ampliados, liam como granilite.
  const speck = smoothstep(0.66, 0.76, fine.b).mul(PAINTED.detail).mul(tiny).mul(float(1).sub(PAINTED.leaves.mul(close)));
  col.assign(mix(col, col.mul(mix(vec3(0.78, 0.82, 0.74), PAINTED.tintB, PAINTED.leaves)), speck));
  col.mulAssign(float(1).add(smoothstep(0.36, 0.26, fine.b).mul(PAINTED.detail).mul(tiny).mul(0.07)));
  const ripple = sin(turn(q).x.mul(24).add(s0.y.mul(22)).add(fine.g.mul(5))).mul(0.055).mul(PAINTED.ridge.max(0)).mul(near);
  col.mulAssign(float(1).add(ripple));
  // Com a câmera em cima, as formas (umas quatro peças de largura) não cabem na tela e o chão ficava liso: entra uma oitava menor delas,
  // com a mesma luz e a mesma mancha. Só ali se pagam as duas leituras.
  If(close.greaterThan(0.01), () => {
    const small = (at: N2): N => {
      const n = texture(noiseTex, turn(at).div(vec2(1, PAINTED.stretch)).mul(CLOSE_FREQ).add(drift.mul(2)).add(vec2(0.37, 0.19)));
      return vec2(n.r.mul(0.55).add(n.g.mul(0.3)).add(n.b.mul(0.15)), n.g);
    };
    const c0 = small(q).toVar();
    const tilt = clamp(c0.x.sub(small(q.add(U.sunDir.xz.normalize().mul(0.12))).x).mul(7), -1, 1);
    const lit = vec3(1).add(mix(vec3(1.1, 1.0, 0.82), vec3(0.95, 1.0, 1.1), step01(tilt)).mul(tilt).mul(k));
    const dab = mix(vec3(1), PAINTED.tintA, smoothstep(0.44, 0.6, c0.x).mul(PAINTED.patch).mul(0.7));
    // A segunda cor (capim, terra, folhas) em manchas largas: de longe ela só aparece nos tufos.
    const soil = mix(vec3(1), PAINTED.tintB, smoothstep(0.48, 0.6, c0.y).mul(PAINTED.detail).mul(0.45));
    col.mulAssign(mix(vec3(1), lit.mul(dab).mul(soil), close));
    // Folhas caídas: miúdas, em dois tons e juntas em montes, com o chão limpo entre eles.
    If(PAINTED.leaves.greaterThan(0.5), () => {
      const leaf = texture(noiseTex, q.mul(0.95).add(vec2(0.11, 0.83)));
      // O monte baixa o corte do ruído: no meio dele as folhas se encostam, na beira rareiam, e fora quase não há.
      const pile: N = smoothstep(0.47, 0.66, texture(noiseTex, q.mul(0.13).add(vec2(0.43, 0.27))).g).toVar();
      const cut: N = mix(float(0.8), float(0.585), pile);
      const on = smoothstep(cut, cut.add(0.035), leaf.b).mul(tiny).mul(close);
      const tone: N = mix((PAINTED.tintB as N).mul(vec3(1.15, 0.95, 0.6)), (PAINTED.tintB as N).mul(vec3(1.05, 0.55, 0.45)), smoothstep(0.44, 0.56, leaf.g));
      col.assign(mix(col, col.mul(vec3(0.9, 0.86, 0.78)), pile.mul(close).mul(0.7)));
      col.assign(mix(col, tone, on.mul(0.6)));
    });
    // Névoa que anda (`drift`): de perto ela ganha novelos, claros em cima e azulados nos vãos; lisa, lia como laje de cimento.
    If(PAINTED.drift.greaterThan(0), () => {
      const puff = (at: N2): N => {
        const n = texture(noiseTex, at.mul(0.11).add(drift.mul(1.5)).add(vec2(0.21, 0.67)));
        const m = texture(noiseTex, at.mul(0.29).sub(drift).add(vec2(0.53, 0.09)));
        return abs(n.g.sub(0.5)).mul(1.6).add(abs(m.g.sub(0.5)).mul(0.9)).add(n.r.sub(0.5).mul(0.6));
      };
      const h = puff(q).toVar();
      const side = clamp(h.sub(puff(q.add(U.sunDir.xz.normalize().mul(0.18)))).mul(6), -1, 1);
      const cloud = mix(vec3(0.62, 0.76, 0.92), vec3(1.16, 1.14, 1.1), smoothstep(0.0, 0.34, h)).mul(float(1).add(side.mul(0.16)));
      col.assign(mix(col, cloud, close.mul(0.95)));
    });
  });
  return col;
});
/** Frequência da oitava de perto do entorno pintado, em voltas do ruído por unidade do mundo. */
const CLOSE_FREQ = 0.16;

/**
 * Material dos maciços da cordilheira: os andares saem da COTA DO MUNDO (mata no pé, pasto, rocha e neve), não do molde, então o
 * maciço que encolhe perto do tabuleiro vira um morro de mata e o gigante do fundo fica com a neve: a linha da neve é a mesma em
 * toda a serra. Faces íngremes mostram a rocha em qualquer cota. Facetado de leve (a normal mistura faceta e campo); recebe a sombra das nuvens.
 */
export function makeRangeMaterial() {
  const m = new LitMaterial({ roughness: 0.95, metalness: 0 });
  const p = positionWorld;
  const y = p.y.sub(RANGE.base);
  const line: N = RANGE.lines, forest: N3 = RANGE.forest, meadow: N3 = RANGE.meadow, stone: N3 = RANGE.stone;
  // Rodada 4: a normal é meio a da faceta, meio a do campo (`MassifMould.nrm`): ainda se veem os planos da escultura, mas a encosta
  // não quebra em pirâmide nem risca o traço de tinta a cada aresta. Os andares leem só a do campo (`normalWorldGeometry`: a `normalWorld` daria a mistura), que é contínua.
  // As linhas ondulam com um ruído largo do mundo (a mata sobe pelos vales, a neve desce pelas grotas) e um miúdo que recorta a divisa.
  const wob = texture(noiseTex, p.xz.mul(0.09)).r.sub(0.5).mul(1.1).add(texture(noiseTex, p.xz.mul(0.41)).g.sub(0.5).mul(0.4));
  const fine = texture(noiseTex, p.xz.mul(1.15)).b.sub(0.5);
  const up = normalWorldGeometry.y;
  const vc = vertexColor();
  const face: N3 = vec3(vc.r);
  // A forma do lugar, do molde: +1 na crista, -1 na grota. É ela que desenha as divisas, como na montanha de verdade: a mata sobe
  // pelas grotas e desce pelas costelas, a neve escorre pelos corredores e o vento a tira das cristas.
  const curv = vc.g.mul(2).sub(1);
  // Rocha: estratos largos (a serra é dezenas de vezes maior que a da peça), a grota mais escura (a sombra da ravina) e a crista só um pouco mais clara.
  const strata = texture(noiseTex, vec2(p.x.add(p.z).mul(0.21), y.mul(1.3))).g.mul(0.3).add(0.85);
  let col: N3 = stone.mul(strata).mul(face).mul(curv.max(0).mul(0.06).add(curv.min(0).mul(0.2)).add(1));
  // Pasto: acima da mata, nas faces deitadas, em manchas de dois verdes; a rocha aflora primeiro nas costelas.
  const meadowEdge = y.add(wob.mul(0.8)).add(fine.mul(0.5)).sub(line.y).add(curv.mul(0.3));
  const grass = float(1).sub(smoothstep(-0.12, 0.12, meadowEdge)).mul(smoothstep(0.45, 0.62, up));
  const pasture: N3 = mix(meadow, meadow.mul(vec3(1.1, 1.05, 0.8)), smoothstep(0.35, 0.65, texture(noiseTex, p.xz.mul(0.62)).g));
  // Mata: a densidade cai até a linha e as copas viram tufos soltos (a divisa lê como árvores rareando, não como faixa).
  const treeEdge = y.add(wob.mul(0.6)).add(fine.mul(0.4)).sub(line.x).add(curv.mul(0.45));
  const dense = float(1).sub(smoothstep(-0.55, 0.18, treeEdge)).mul(smoothstep(0.3, 0.55, up));
  const tufts = texture(noiseTex, p.xz.mul(4.3)).b;
  const wood = smoothstep(tufts.sub(0.12), tufts.add(0.12), dense);
  // Arvoredo no pasto (`range.copses`): capões soltos, mais cheios na grota e ralos na crista; sem eles o morro lia como papel dobrado.
  const copse: N = Fn(() => {
    const k = float(0).toVar(), t = tufts.toVar(), c = curv.toVar();
    // Só o tema que pede paga a leitura.
    If(RANGE.copses.greaterThan(0), () => {
      k.assign(smoothstep(0.5, 0.62, t.mul(0.45).add(texture(noiseTex, p.xz.mul(0.62).add(vec2(0.31, 0.77))).b.mul(0.55)).sub(c.mul(0.1))).mul(RANGE.copses));
    });
    return k;
  })();
  // Copas: claro e escuro miúdos (cada copa e o vão entre elas), mais escuro na grota.
  const canopy = smoothstep(0.3, 0.7, texture(noiseTex, p.xz.mul(7.7)).r).mul(0.4).add(0.66).mul(curv.mul(0.1).add(1));
  // Duas cores de mata em manchas do tamanho de um bosque (a mesma cor nos temas de mata de uma cor só).
  const grove = smoothstep(0.38, 0.62, texture(noiseTex, p.xz.mul(0.33)).r.mul(0.7).add(texture(noiseTex, p.xz.mul(1.7)).g.mul(0.3)));
  const leaves: N3 = mix(forest, RANGE.forest2, grove);
  col = mix(col, mix(pasture.mul(face.mul(0.4).add(0.6)), leaves.mul(canopy).mul(1.12), copse), grass);
  col = mix(col, leaves.mul(canopy).mul(face.mul(0.3).add(0.7)), wood);
  // Neve: a linha desce pelas grotas e sobe nas cristas, com escorridos verticais; face muito em pé segura pouca. Bem acima da linha,
  // quase tudo (o gelo eterno dos gigantes); abaixo dela, restos nos patamares deitados.
  const streak = texture(noiseTex, vec2(p.x.mul(1.3).add(p.z.mul(0.9)), y.mul(0.22))).r.sub(0.5);
  const snowEdge = y.add(wob.mul(0.9)).add(fine.mul(0.6)).add(streak.mul(0.8)).sub(line.z).sub(curv.mul(0.55));
  const hold = smoothstep(0.26, 0.5, up);
  const patch = smoothstep(0.8, 0.92, up).mul(smoothstep(-0.9, -0.25, snowEdge)).mul(smoothstep(0.55, 0.68, texture(noiseTex, p.xz.mul(1.9)).g));
  const snow = max(max(smoothstep(-0.08, 0.08, snowEdge).mul(hold), smoothstep(0.8, 1.6, snowEdge).mul(0.9)), patch);
  // A neve da grota e da face virada para baixo fica azulada (a sombra na neve é fria).
  const snowCol: N3 = mix(SNOW, SNOW.mul(vec3(0.84, 0.89, 0.98)), curv.negate().max(0).mul(0.6).add(float(1).sub(up).mul(0.35)).min(1));
  col = mix(col, snowCol.mul(face.mul(0.2).add(0.8)), snow);
  // O pé se funde no chão do entorno, sem linha de corte: some numa barra de altura irregular na cor do entorno (com a mesma parte
  // própria e a mesma parte iluminada dele) e um véu mais fino sobe um pouco pela mata. No mar (`veil` 0) a rocha entra na água.
  // No entorno pintado (`flatFoot`) o pé leva as mesmas manchas e ondulações do chão, lidas no mesmo ponto: só com a cor média do lugar
  // a barra ficava recortada em volta de cada morro.
  const ground: N3 = Fn(() => {
    const g = vec3(1).toVar();
    If(RANGE.flatFoot.greaterThan(0.5).and(y.lessThan(1.6)), () => { g.assign(mix(vec3(1), lookMul(p.xz, float(0.5)) as N, RANGE.footLook)); });
    return g;
  })();
  const foot: N3 = mix(RANGE.foot.mul(ground), RANGE.footFar, smoothstep(0, 1, length(p.xz.sub(RANGE.ring.xy)).sub(RANGE.ring.z).div(RANGE.ring.w)));
  const veil = float(1).sub(smoothstep(0.05, 0.5, y.add(wob.mul(0.35)))).max(float(1).sub(smoothstep(0.2, 1.5, y)).mul(0.3)).mul(RANGE.veil);
  // Ao luar a montanha perde a cor própria e o contraste (mata, rocha e neve viram três azuis fundos, a neve só um pouco mais clara)
  // e a crista pega um fio a mais de luz: silhueta mais escura que a ilha, ainda com relevo. Só contas, nenhuma leitura de textura.
  const dayCol: N3 = snowOn(col, 0.85);
  const moonCol: N3 = RANGE.moonTint.mul(luminance(dayCol).mul(0.25).add(0.022)).mul(curv.max(0).mul(0.45).add(1));
  // Pé no mar (`RANGE.shore`): a barra junto à água volta à cor do mar aberto, com a mesma luz (normal deitada, mesma parte própria),
  // e a silhueta se desfaz sem borda clara; acima dela a rocha molhada, uma renda de espuma quebrada e a bruma solta, de altura
  // irregular. Só contas com os ruídos que o maciço já leu.
  const shore: N = RANGE.shore;
  const wl = y.add(wob.mul(0.16)).add(fine.mul(0.12));
  const water = float(1).sub(smoothstep(0.03, 0.34, wl)).mul(shore);
  const away = length(positionWorld.xz.sub(OPEN_SEA.center));
  let far: N = smoothstep(OPEN_SEA.radius.add(3), OPEN_SEA.radius.add(11), away);
  if (arteBuild.compiled) far = mix(far, smoothstep(OPEN_SEA.radius.add(6), OPEN_SEA.radius.add(20), away), ARTE.fundo);
  let sea: N3 = OPEN_SEA.deep.mul(0.95);
  if (arteBuild.compiled) sea = mix(sea, (OPEN_SEA.deep as N).mul(vec3(0.55, 0.62, 0.72)).mul(0.95), smoothstep(OPEN_SEA.radius.sub(1), OPEN_SEA.radius.add(10), away).mul(ARTE.fundo).mul(0.75));
  const fres = float(1).sub(cameraPosition.sub(positionWorld).normalize().y.max(0)).pow(4).mul(0.85).add(0.04);
  sea = mix(mix(sea, OPEN_SEA.sky, fres.mul(float(1).sub(far)).mul(0.45)), OPEN_SEA.bg.mul(0.9), far.mul(0.85)).mul(OPEN_SEA.seaDim);
  const wet = float(1).sub(smoothstep(0.16, 0.6, wl)).mul(shore);
  const surf = smoothstep(0.1, 0.17, wl).mul(float(1).sub(smoothstep(0.17, 0.27, wl))).mul(smoothstep(-0.02, 0.22, fine.add(wob.mul(0.22)))).mul(shore);
  const mistY = y.add(wob.mul(0.75)).add(fine.mul(0.08));
  const mist = smoothstep(0.24, 0.8, mistY).mul(float(1).sub(smoothstep(0.8, 1.7, mistY))).mul(smoothstep(-0.45, 0.45, wob).mul(0.7).add(0.3)).mul(0.34).mul(RANGE.veil).mul(shore);
  // Sem o mar (`shore` 0) é o véu de sempre; com ele, a bruma no lugar.
  const haze: N = mix(veil, mist, shore);
  const rock: N3 = mix(dayCol, moonCol, RANGE.moon).mul(float(1).sub(wet.mul(0.42)));
  const mountain: N3 = mix(mix(rock, vec3(0.72, 0.8, 0.8), surf.mul(0.6)), foot.mul(float(1).sub(RANGE.footEmit)), haze);
  // O pé fundido no entorno também recebe a luz dele: com a normal da encosta a barra saía de outro tom, com a borda à vista.
  m.normalNode = mix(mix(normalFlat, normalView, RANGE.soft), cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz, max(water, veil.mul(RANGE.flatFoot))).normalize();
  m.colorNode = mix(mix(mountain, sea.mul(SEA_LIT), water), vec3(0.9), U.silhouette);
  // A neve devolve a luz do céu mesmo na face em sombra (de dia): sem isso o cume em contraluz sai cinza-azulado e não lê como neve.
  const glare = SNOW.mul(snow).mul(float(1).sub(haze)).mul(float(1).sub(U.night)).mul(0.22);
  const own: N3 = foot.mul(RANGE.footEmit).mul(haze);
  const seaOwn: N3 = sea.mul(float(1).sub(U.night.mul(0.7))).mul(SEA_EMIT);
  m.emissiveNode = mix(own.add(glare), seaOwn, water).mul(float(1).sub(U.silhouette));
  m.receivedShadowNode = shadowWithClouds;
  return m;
}

export function makeHarborMaterial() {
  const material = new LitMaterial({ vertexColors: true, roughness: 0.88 });
  material.receivedShadowNode = shadowWithClouds;
  return material;
}

/**
 * Empurrão da onda do pouso nas plantas vizinhas (A3, `landing.ts`): a frente da onda (a mesma de `rippleY`, 3,2 unidades/s) chega
 * à planta e a inclina para fora da peça numa mola amortecida, um balanço só (período de ~0,84 s, some em ~1,4 s). Só as vizinhas:
 * as plantas da própria peça já seguem a mola do pouso. `pw` é a posição no mundo; zero com `U.landSway` em 0.
 */
const landPush = (pw: N3, t: N): N3 => {
  const rel = pw.xz.sub(U.ripple.xy);
  const d = length(rel).max(1e-3);
  const age = t.sub(U.ripple.z).sub(d.sub(0.75).max(0).div(3.2));
  const a = age.max(0);
  const spring = sin(a.mul(7.5)).mul(exp(a.mul(-2.6))).mul(step(0, age));
  const reach = smoothstep(2.6, 1.2, d).mul(smoothstep(0.6, 0.95, d));
  const k = spring.mul(reach).mul(U.ripple.w.min(1.5)).mul(U.landSway).mul(0.04);
  const dir = rel.div(d);
  return vec3(dir.x, float(0), dir.y).mul(k);
};

/**
 * Rajada larga do chão (`makeGroundMaterial`, `GUST_WIDE`) lida no vértice, de 0 a 1. Com `U.oneWind` é ela que dobra copas e
 * plantações: a mancha clara que cruza o campo é a rajada que deita o trigo, no mesmo rumo e na mesma velocidade em qualquer
 * ponto do mapa. A onda de seno de antes (`dot(p, vento) − t`) mudava de velocidade com a distância ao centro quando o vento
 * girava. `now` falso: o caminho do vento no quadro anterior, para o vetor de movimento do TRAA (invariante 9).
 */
const gustAt = (p: N3, now: boolean): N => {
  const drift = now ? U.windDrift : U.windDrift.sub(U.wind.mul(U.dt));
  return texture(noiseTex, p.xz.mul(WIND_FREQ.gust).sub(drift.mul(GUST_WIDE))).level(float(0)).g;
};

/** Deslocamento do vento nas copas (espaço do mundo; `h` = altura acima do tronco). */
const treeSway = (p: N3, h: N, t: N, now: boolean) => {
  const ph = p.x.mul(0.55).add(p.z.mul(0.45));
  const gust = mix(sin(dot(p.xz, U.wind).mul(0.8).sub(t.mul(0.9))).mul(0.4).add(0.6), smoothstep(0.3, 0.7, gustAt(p, now)).mul(0.8).add(0.2), U.oneWind);
  return vec3(sin(t.mul(1.6).add(ph)).mul(0.05), float(0), cos(t.mul(1.3).add(ph.mul(1.2))).mul(0.04)).mul(h.mul(gust).mul(U.gust));
};

/**
 * Vento hierárquico (copas com `vol`): o tronco fica parado, a copa inteira balança devagar (mais no alto) e as pontas
 * tremem mais rápido e mais longe do eixo. A fase inclui o sorteio da instância, então duas árvores vizinhas não andam juntas.
 */
const crownSway = (p: N3, vol: N, t: N, inst: N, now: boolean) => {
  const hk = vol.x, rr = vol.y;
  const ph = p.x.mul(0.55).add(p.z.mul(0.45)).add(inst.mul(6.2832));
  const gust = mix(sin(dot(p.xz, U.wind).mul(0.8).sub(t.mul(0.9))).mul(0.4).add(0.6), smoothstep(0.3, 0.7, gustAt(p, now)).mul(0.8).add(0.2), U.oneWind);
  // Planta de jardim (`FIRME`, kits/jardins/folhagem.ts): baixa e podada, anda um oitavo do que anda uma copa.
  const firm = select(rr.greaterThan(1.5), float(0.12), float(1));
  const slow = vec3(sin(t.mul(1.6).add(ph)).mul(0.9), float(0), cos(t.mul(1.3).add(ph.mul(1.2))).mul(0.7)).mul(hk.pow(1.4).mul(0.03));
  const tips = vec3(sin(t.mul(5.1).add(ph.mul(2.3)).add(p.y.mul(40))), sin(t.mul(4.3).add(ph.mul(1.7))).mul(0.4), cos(t.mul(4.7).add(ph.mul(1.9)).add(p.y.mul(33)))).mul(hk.pow(2).mul(rr).mul(0.011));
  return slow.add(tips).mul(gust.mul(0.6).add(0.55)).mul(U.gust).mul(firm);
};

/**
 * Tremular do pano das bandeiras (A12, padrão; `?brisa=0` desliga): cada vértice do pano anda pelo eixo da espessura (`dir`, o `z` do kit já girado
 * pela instância) numa onda que corre do mastro à ponta (`w` = peso de `flap.ts`: 0 no mastro, 1 na ponta de um pano de `FLAP_H0`).
 * Lenta (1,4 onda por segundo, uma onda e pouco no pano), com fase por instância, mais ampla na rajada do chão (`gustAt`) e de 10
 * a 18% da altura do pano na ponta. Sem a brisa (`U.brisa` = 0) ou no vértice sem peso, nem lê a rajada: zero.
 */
const flagFlap = (p: N3, t: N, w: N, dir: N3, inst: N, now: boolean): N3 => {
  const out = vec3(0, 0, 0).toVar();
  If(U.brisa.greaterThan(0.5).and(w.greaterThan(0)), () => {
    const k = smoothstep(0.3, 0.7, gustAt(p, now));
    const ph = t.mul(8.8).sub(w.mul(9)).add(inst.mul(6.2832));
    const wave = sin(ph).add(sin(ph.mul(1.9).add(1.3)).mul(0.22));
    out.assign(dir.mul(w.mul(0.15 * FLAP_H0).mul(k.mul(0.5).add(0.7)).mul(wave)));
  });
  return out;
};

/** Onda de vento que atravessa as plantações: dobra as plantas a favor do vento. */
const cropBend = (p: N3, hgt: N, t: N, now: boolean) => {
  const wave = mix(sin(dot(p.xz, U.wind).mul(2.4).sub(t.mul(2.2))).mul(0.5).add(0.5), smoothstep(0.32, 0.72, gustAt(p, now)), U.oneWind);
  const gust = wave.mul(wave);
  const bend = hgt.mul(hgt).mul(gust.mul(3.8).add(1.2)).mul(U.gust);
  const jig = vec2(sin(t.mul(3.1).add(p.x.mul(9))), cos(t.mul(2.7).add(p.z.mul(7)))).mul(hgt.mul(0.06));
  const xz = U.wind.mul(bend).add(jig);
  return { d: vec3(xz.x, bend.mul(-0.45), xz.y), gust };
};

interface DecoOpts {
  /** Casas, marcos e enfeites: preenchimento da face em sombra virada para a câmera e vidro escuro de dia. */
  facade?: boolean;
  graze?: boolean;
  /** Casa, telhado e marco: a troca entre a forma do mapa e a da rua se dissolve (`melt`). */
  melts?: boolean;
  sway?: 'tree' | 'crop';
  /** Pano das bandeiras: o `tint` acima de 1 é o peso de tremular (`flap.ts`) e, com `U.brisa`, o pano ondula (`flagFlap`). */
  flap?: boolean;
  /**
   * Enfeites da malha de região (`propLayer.ts`): a cor do kit e o `tint` vêm num vec4 de 16 bits normalizados (`color`), a cor da
   * instância e o `glow` em outro (`iColor`), e a cor dos dois está dividida por este valor (`PROP_COLOR_RANGE`).
   */
  packed?: number;
  /** Metade fina das plantas (chaves com "~"): cada instância afunda no chão quando `U.fine` cai. */
  fade?: boolean;
  /** Flores do campo em faixas: afundam no chão enquanto o campo repousa (`U.bandRest`, a palha do inverno). */
  rest?: boolean;
  /**
   * Casas assentadas no chão (kits tingidos): oclusão de contato nos primeiros centímetros da parede, desgaste e umidade no pé,
   * leve gradiente de altura e, com `shingles`, variação de cor telha a telha.
   */
  grounded?: boolean;
  /** Fiadas de telha nas superfícies inclinadas tingidas (telhados), só de perto. */
  shingles?: boolean;
  /** Contorno luminoso nas bordas das copas, na cor do sol. */
  rim?: boolean;
  /**
   * Luz de borda só do lado do sol (casas e marcos): destaca a silhueta contra o chão de longe e
   * com a câmera baixa, como a máscara de fresnel do Dorfromantik. O valor é a intensidade.
   */
  rimSun?: number;
  /**
   * Translucência das copas: contra o sol a folha deixa a luz passar e brilha em verde amarelado (subsurface falso,
   * só conta). O valor é a intensidade; só aparece quando a câmera olha para o lado do sol.
   */
  translucent?: number;
  /**
   * Volume da copa (geometria com `vol`, lib.ts): gradiente vertical (topo claro e quente, base escura e fria), oclusão por copa
   * (o miolo e a barriga escurecem), variação de cor por instância e vento hierárquico.
   */
  volume?: boolean;
  /**
   * Brilho de seda das plantações (Kajiya-Kay): cada folha é um fio inclinado a favor do vento, e o brilho corre com as ondas de vento
   * e muda com o ângulo câmera-sol-vento. O valor é a intensidade.
   */
  silk?: number;
  /** As partes tingidas são pétalas, não fios de folha: quase não levam o brilho de seda (`PETAL_SILK`, `U.tulipMatte`). */
  petals?: boolean;
  /** Figura com juntas (atributos `joint` e `iPose`): pernas, pescoço, rodas e bielas; o pano da bandeira treme como no `flap`. */
  joints?: boolean;
  /** Rocha (serras): estratos horizontais, pé mais escuro e encostas íngremes mais frias. */
  rock?: boolean;
  /**
   * Neve ou mata nos topos da rocha (`serra.ts`), pelo atributo `glow`, que aí não acende. Fora da serra a rocha não a usa: nas chaminés e
   * no mosteiro da Capadócia o `glow` são as janelas.
   */
  cover?: boolean;
  /** A tinta da instância entra no vértice (serra: a mesma face vai da rocha tingida ao mato e à neve sem tinta). */
  blend?: boolean;
  /** Normais da geometria (copas arredondadas em lib.ts), em vez da normal plana de cada face. */
  smooth?: boolean;
  /** Pincelada nas partes tingidas: toques nas copas, traços verticais nas paredes. */
  paint?: 'canopy' | 'wall';
  /** Copa perene (conífera): a estação não a tinge, só a neve. */
  evergreen?: boolean;
  /** Quanto da neve de inverno cobre as faces de cima (1 = a de sempre; o gelo do lago congelado quase não leva). */
  snow?: number;
  /** Inclinação (normal.y) em que a neve começa a pegar (0,7 = a de sempre). O morro, o dique e os kits esculpidos de normais suaves
   *  usam menos: com 0,7 a encosta do dique ficava verde e o topo meio branco, e no inverno ele lia como uma faixa translúcida. */
  snowSlope?: number;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  side?: THREE.Side;
}

const SNOW = vec3(0.957, 0.973, 0.984);

/**
 * Só faz a conta da neve quando há neve da estação (`U.snow`) ou frente no mapa: no resto do ano a leitura do ruído multiplicava zero
 * em todo pixel de chão, copa e telhado. O que a conta lê e outra parte do material também usa entra pronto (`base`, `y`, `cap`): um
 * nó calculado primeiro dentro do ramo não vale fora dele.
 */
const whenSnow = (base: N3, y: N, f: (base: N3, y: N, cap: N) => N3, cap: number | N = 1): N3 => Fn(() => {
  const out = vec3(base).toVar(), up = float(y).toVar(), k = float(cap).toVar();
  If(AR.has('frente') ? max(U.snow, FRONT.on).greaterThan(0) : U.snow.greaterThan(0), () => {
    out.assign(f(out, up, k));
  });
  return out;
})();

/**
 * Neve da estação neste ponto. Com a estação cheia é `U.snow`; na passagem, que dura jogadas, a neve pega em manchas que crescem e se
 * juntam (e derrete do mesmo jeito): um véu igual em tudo deixava o mapa inteiro da cor de leite, sem campo nem mata. Só dentro do
 * ramo de `whenSnow`; as leituras a mais só acontecem na passagem ou com uma frente no mapa. O telhado segue com o véu: a mancha cortada na água dele lia como remendo.
 */
const seasonSnow = (): N => {
  const k = U.snow.toVar();
  If(U.snow.lessThan(0.999), () => {
    const wide = texture(noiseTex, positionWorld.xz.mul(0.16).add(vec2(0.31, 0.47))).level(float(0)).g;
    const fine = texture(noiseTex, positionWorld.xz.mul(0.83)).level(float(0)).r;
    const late: N = smoothstep(0.3, 0.7, wide.mul(0.72).add(fine.mul(0.28)));
    k.assign(smoothstep(late, late.add(0.22), U.snow.mul(1.22)));
  });
  return k;
};

/**
 * Neve do telhado. O véu igual em tudo soma branco à cor da telha, e no tema que vive no inverno a vila de longe virava uma mancha
 * cinza. Contida (`U.roofSnow`), cada casa guarda a cor dela e umas têm mais neve que outras, sem borda: em placas de borda dura o
 * telhado lia como camuflagem.
 */
const roofSnowOn = (base: N3, cap: number): N3 => whenSnow(base, normalWorld.y, (b, y) => {
  const n = texture(noiseTex, positionWorld.xz.mul(0.7)).r;
  const up = smoothstep(0.7, 0.9, y);
  const full = n.mul(0.35).add(0.65).mul(cap);
  const snowed = mix(b, SNOW, up.mul(U.snow).mul(mix(full, smoothstep(0.35, 0.65, n).mul(0.24).add(0.06), U.roofSnow)));
  // A neve ou a areia que a frente deixa vem inteira, como em `snowOn`: é a nevada que passa, não a da estação.
  return AR.has('frente') ? coated(snowed, positionWorld.xz, up.mul(full)) : snowed;
});

/** Neve nas faces de cima. `cap` limita o branco para telhado e copa não sumirem no chão. */
const snowOn = (base: N3, cap: number | N, lo = 0.7): N3 => whenSnow(base, normalWorld.y, (b, y, most) => {
  const n = texture(noiseTex, positionWorld.xz.mul(0.7)).r.mul(0.35).add(0.65);
  const face = smoothstep(lo, lo + 0.2, y).mul(n).mul(most);
  const snowed = mix(b, SNOW, face.mul(seasonSnow()));
  // A neve ou a areia que a frente deixa (`front.ts`) por cima da estação.
  return AR.has('frente') ? coated(snowed, positionWorld.xz, face) : snowed;
}, cap);

/** Folha nova da primavera: multiplica, para clarear sem lavar. Misturar branco-rosado (até 23/12/2026) deixava a mata cinza. */
const SPRING_LEAF = vec3(1.3, 1.2, 0.8);
/** Luar na copa: a folha vista de perto à noite guarda a cor em vez de fechar em preto (só o que olha para o céu recebe cheio). */
const MOON_LEAF = vec3(0.17, 0.2, 0.24);

/** Copas: primavera mais clara, outono puxado para ocre ou ferrugem, inverno com neve contida. Só na folha (`tint`): o tronco, o banco e a pedra do kit ficam. */
const seasonFoliage = (base: N3, evergreen: boolean | undefined, seed: N, tint: N) => {
  // Perene (pinheiros, abetos, ciprestes): a primavera não clareia e o outono não amarela; só a neve vale.
  if (evergreen) return snowOn(base, 0.62);
  // `U.season` é contínua em [0, 4) com a estação em fusão (o padrão): a primavera mede a distância dando a volta (3,5 é meio
  // inverno e meio primavera, nunca outono). Nas estações inteiras dá o mesmo de sempre (1 na própria, 0 a uma ou mais de distância).
  const spring = float(1).sub(smoothstep(0, 1, min(U.season, float(4).sub(U.season)))).mul(U.seasonStd);
  const autumn = float(1).sub(smoothstep(0, 1, abs(U.season.sub(2)))).mul(U.seasonStd);
  const fall = mix(vec3(0.851, 0.51, 0.169), vec3(0.722, 0.263, 0.165), step(0.5, hash(seed)));
  // Só parte das árvores vira (hash por instância): o resto da mata segue verde e o contraste de valor fica.
  const turns = step(hash(seed.add(13)), 0.3);
  // Só a folha verde rejuvenesce: o ouro e o vermelho do bordo e a flor da cerejeira ficam na cor do tema.
  const green = smoothstep(0.02, 0.22, base.g.sub(base.r).div(base.g.max(1e-3)));
  const blossomed = mix(base, base.mul(SPRING_LEAF), spring.mul(green).mul(tint));
  const std = mix(blossomed, mix(blossomed, fall, turns.mul(tint).mul(0.3)), autumn);
  // Estação própria do tema: a parte das copas que vira puxa para a cor dela (a seca do cerrado, a galharia do inverno).
  const own = U.seasonLeaf.w.mul(tint).mul(step(hash(seed.add(29)), U.seasonLeafShare));
  return snowOn(mix(std, U.seasonLeaf.xyz, own), 0.62);
};

/** Altura do kit da fogueira (`fireGeometry`), na unidade dele: as peças o põem com escala de 0,36 a 0,5. */
export const FIRE_H = 0.2;

/**
 * Chama das torres (`flameGeometry`): miolo amarelo-claro onde a face olha para a câmera, laranja e vermelho na beirada e nas pontas, de dia
 * e de noite. Balança em ondas que sobem da base para a ponta, sem piscar. `tall` é a altura do kit; com `dusk` (a fogueira da praça e dos
 * jardins) ela nasce do chão com a noite e some de dia.
 */
function flameMaterial(tall = 0.1, dusk = false) {
  const m = new THREE.MeshBasicNodeMaterial({ fog: false });
  const h = positionGeometry.y.div(tall), turn = hash(instanceIndex.add(7)).mul(6.2832);
  m.positionNode = displaced((p, t, _now, pw) => {
    const k = h.mul(h).mul(0.0085), up = t.mul(4.2).add(turn).sub(h.mul(3.4));
    const wave = vec3(sin(up).mul(k), sin(t.mul(2.7).add(turn)).mul(h).mul(0.005), sin(up.mul(0.83).add(1.9)).mul(k)).mul(tall * 10);
    // A faixa da era estica a torre (`lift`): a chama sobe com o braseiro, que fica a uns 0,4 do pé dela.
    if (!dusk) return wave.add(vec3(0, positionGeometry.y.add(0.4).mul(0.15).mul(eraBand(pw, t)), 0));
    const lit = smoothstep(0.12, 0.6, U.night);
    // `p` já vem no lugar da instância, com a escala e o giro dela: de dia tudo recolhe ao pé da fogueira.
    return wave.mul(lit).add(attribute('im3', 'vec4').xyz.sub(p).mul(float(1).sub(lit)));
  });
  const face = dot(cameraPosition.sub(positionWorld).normalize(), normalWorld).max(0);
  const heat = face.mul(1.15).sub(h.mul(0.85)).add(vertexColor().r.sub(0.72)).add(sin(U.time.mul(3.1).add(h.mul(5)).add(turn)).mul(0.05));
  const body = mix(vec3(0.86, 0.1, 0.015), vec3(1.25, 0.36, 0.03), smoothstep(-0.05, 0.3, heat));
  const core = mix(body, vec3(1.5, 0.98, 0.3), smoothstep(0.4, 0.92, heat));
  m.colorNode = mix(core.mul(mix(float(1), float(dusk ? 0.62 : 1.25), U.night)), vec3(0.02), U.silhouette);
  return m;
}

/** Pose das figuras (`iPose`): passos por radiano do pasto e o menor ângulo que cabe. */
const POSE_GRAZE = 500, POSE_LOW = 0.5;
/** Amplitude (rad) da perna do bicho que puxa num lote que segue a roda (`Figure.onWheels`). */
const HITCH_SWING = 0.42;
/** Junta o ângulo do pasto (−0,5 a ~1,5 rad) e o do passo (qualquer, em volta) num número só. */
export const packPose = (graze: number, step: number) => {
  const turn = step / (Math.PI * 2) + 0.5;
  return Math.max(0, Math.round((graze + POSE_LOW) * POSE_GRAZE)) + Math.min(0.9998, Math.max(0.0001, turn - Math.floor(turn)));
};

/** Onde começa a pose de um lote que anda a pé, e as doses da força do passo. */
const POSE_FOOT = 2048, POSE_GO = 31;
/**
 * A pose de um lote com gente que anda (`Figure`, `userData.afoot`): na fração a hora do passo (`phase`, em ciclos), na parte inteira a força
 * dele (`go`, 0 a 1) e quem é a pessoa (`who`, 0 a 15), que dá os gestos e a cor da roupa de baixo.
 */
export const packWalk = (phase: number, go: number, who: number) => POSE_FOOT + who * (POSE_GO + 1) + Math.round(go * POSE_GO) + Math.min(0.9997, Math.max(0.0003, phase - Math.floor(phase)));
/** Doses do rabo que abana e do focinho que desce, e o maior giro da cabeça (rad) para cada lado. */
const WAGS = 32, DIPS = 64, YAWS = 4;
/**
 * O cachorro (`paws.ts`) leva o resto da pose nos dois `w` livres da matriz da instância, que valem zero em quem não os usa: no primeiro,
 * o quanto está sentado (na fração) e o rabo que abana; no segundo, o focinho (−1 a 1) e a cabeça virada (rad, na fração em volta do zero).
 */
export const packBody = (sit: number, wag: number) => Math.round(Math.min(1, Math.max(0, wag)) * WAGS) + Math.min(1, Math.max(0, sit)) * 0.996;
export const packHead = (yaw: number, dip: number) => Math.round(Math.min(1, Math.max(-1, dip)) * DIPS) + Math.min(0.48, Math.max(-0.48, yaw / YAWS));
/** A força do passo que a pose leva, ou −1 se ela não é de gente a pé. */
export const strideOf = (pose: number) => (pose < POSE_FOOT ? -1 : (Math.floor(pose - POSE_FOOT) % (POSE_GO + 1)) / POSE_GO);

/** A conta do andar (`gait.ts`) em nós de TSL. */
const NODES: Ops<N> = {
  n: (v) => float(v),
  add: (a, ...b) => b.reduce((s, v) => s.add(v), a),
  mul: (a, ...b) => b.reduce((s, v) => s.mul(v), a),
  sub: (a, b) => a.sub(b),
  div: (a, b) => a.div(b),
  min: (a, b) => min(a, b),
  max: (a, b) => max(a, b),
  sin: (a) => sin(a),
  cos: (a) => cos(a),
  acos: (a) => acos(a),
  angle: (y, x) => atan(y, x),
  sqrt: (a) => sqrt(a),
  fract: (a) => fract(a),
  step: (e, x) => step(e, x),
  keep: (a) => a.toVar(),
};

/** A roupa de baixo de cada um: calça e saia puxam para um tom diferente por pessoa. `who` 0 (lote parado) fica como o kit manda. */
function folkDye(color: N3, joint: N, packed: N): N3 {
  const who = floor(max(packed.sub(POSE_FOOT), 0).div(POSE_GO + 1)), code = abs(joint.w);
  const cloth = step(PART.leg - 0.5, code).mul(step(code, PART.leg + BARE - 0.5)).add(step(PART.skirt + GOWN - 0.5, code).mul(step(code, PART.head - 0.5)));
  const turn = who.mul(0.381).mul(Math.PI * 2), hue = vec3(cos(turn), cos(turn.sub(2.1)), cos(turn.sub(4.2))).mul(0.26).add(1).mul(fract(who.mul(0.618)).mul(0.7).add(0.8));
  // Linho e meia clara quase não mudam: tingidos, liam como roupa de neon.
  const dark = smoothstep(0.45, 0.12, luminance(vertexColor().rgb));
  return color.mul(varying(mix(vec3(1), hue, cloth.mul(step(0.5, who)).mul(dark)), 'vCloth'));
}

/** Sorteio de uma planta pelo lugar dela: o índice muda quando a lista das que estão na tela é refeita (`viewLots.ts`). */
const plantTurn = () => {
  const at = floor(attribute('im3', 'vec4').xz.mul(512).add(65536));
  return hash(at.x.toUint().mul(7919).add(at.y.toUint()));
};

/** Parte do brilho de seda que fica na pétala da tulipa: um toque de cera, sem acender a faixa. */
const PETAL_SILK = 0.1;
/** Luz do sol que atravessa a pétala na face à sombra: sem ela a tulipa branca contra o sol lê como pedra cinza sobre o tapete claro. */
const PETAL_THROUGH = 0.3;

/** Material dos kits instanciados: cor por vértice × cor da instância (onde tint = 1), janelas acesas à noite. */
function decoMaterial(o: DecoOpts) {
  const m = new LitMaterial({ roughness: o.roughness ?? 0.85, metalness: o.metalness ?? 0, flatShading: !o.smooth, side: o.side ?? THREE.FrontSide });
  const c4 = o.packed ? vertexColor() : null;
  const i4 = o.packed ? attribute('iColor', 'vec4') : null;
  const tint0: N = c4 ? c4.w : attribute('tint', 'float');
  // Com `flap`, `tint` = 1 + peso nos vértices do pano (ou -peso, no desenho de cor própria): a cor lê de 0 a 1 e o tremular, o resto.
  const tint: N = o.flap || o.joints ? clamp(tint0, 0, 1) : tint0;
  const held: N = i4 ? i4.w : attribute('glow', 'float');
  // Nas figuras, negativo = de que a parte é feita (`STUFF`), só no nível da rua.
  const hold: N = o.joints || o.paint === 'canopy' ? max(held, 0) : held;
  const glow: N = o.cover ? float(0) : hold;
  const iColor: N3 = i4 ? i4.xyz.mul(o.packed!) : attribute('iColor', 'vec3');
  // O índice muda ao emprestar uma copa a outro lote. A cor sorteada acompanha
  // a planta, mantendo a pincelada, a estação e a fase do vento na troca.
  const stable = o.paint === 'canopy';
  // A casa emprestada ao lote de perto leva o índice que tinha no do mapa (`StreetHouses.lend`): pincelada, telha e janela acesa são as mesmas.
  const lentAs = o.melts ? attribute('im1', 'vec4').w : null;
  const who: N = lentAs ? (varying(select(lentAs.greaterThan(0), lentAs.mul(65536).sub(1), instanceIndex.toFloat()), 'vWho') as N).add(0.5).toUint() : instanceIndex;
  const seed = stable ? iColor.r.mul(65536).floor().toUint() : who;
  let seasonSeed: N = instanceIndex;
  const dyed: N3 = (c4 ? c4.xyz.mul(o.packed!) : vertexColor().rgb).mul(mix(vec3(1), iColor, tint));
  // Serra: a cor pronta é que se interpola. Interpolar a cor e o peso da tinta em separado clareia o meio do caminho entre a rocha e o mato.
  let base: N3 = o.blend ? varying(dyed, 'vDyed') : dyed;
  // positionLocal já vem transformado pela instância (r186: instância antes do positionNode).
  let sheenV = null as N;
  const vol = o.volume ? attribute('vol', 'vec2') : null;
  if (o.sway === 'tree' && vol) {
    const inst = hash(seed.add(31));
    m.positionNode = displaced((p, t, now, pw) => crownSway(p, vol, t, inst, now).add(landPush(pw, t).mul(vol.x.pow(1.4))));
  } else if (o.sway === 'tree') {
    const h = max(positionGeometry.y.sub(0.08), 0);
    m.positionNode = displaced((p, t, now, pw) => treeSway(p, h, t, now).add(landPush(pw, t).mul(h.mul(4))));
  } else if (o.sway === 'crop') {
    const hgt = max(positionGeometry.y, 0);
    const sheen = varying(float(0), 'vSheen');
    sheenV = sheen;
    // Cada planta tem a sua vez de afundar (some sem pipocar); 0,2 cabe na espessura da peça.
    const sink = o.fade ? float(1).sub(smoothstep(0, 0.25, U.fine.mul(1.25).sub(plantTurn()))).mul(0.2) : null;
    // O canteiro coberto de palha não tem flor: as plantas descem para dentro da peça (0,2 cabe na espessura dela), cada uma na sua vez,
    // porque a passagem para o inverno dura jogadas: descendo todas juntas, a flor baixa sumia do campo inteiro na segunda.
    const rest = o.rest ? smoothstep(0, 0.25, U.bandRest.w.mul(1.25).sub(plantTurn())).mul(0.2) : null;
    const near = plantScale();
    m.positionNode = displaced((p, t, now, pw) => {
      const b = cropBend(p, hgt, t, now);
      if (now) sheen.assign(b.gust.mul(clamp(hgt.mul(14), 0, 1)));
      const down = sink && rest ? sink.add(rest).min(0.2) : sink ?? rest;
      const d = b.d.add(landPush(pw, t).mul(hgt.mul(6)));
      // Na rua a planta encolhe em volta do pé dela, com o balanço junto (o lote não anda: vale a matriz de agora nos dois quadros).
      const s = near, own = d.mul(s).add(attribute('im3', 'vec4').xyz.sub(p).mul(float(1).sub(s)));
      return down ? own.sub(vec3(0, down, 0)) : own;
    });
    base = base.mul(sheen.mul(0.22).add(1));
  } else if (o.graze) {
    // Gira só a cabeça ao redor do pescoço, no eixo em que a vaca está virada.
    // A base do pescoço fica dentro do tronco e o quadro anterior acompanha o giro.
    const pose = attribute('iGraze', 'vec4');
    const neck = attribute('neck', 'float');
    m.positionNode = displaced((_p, _t, now) => {
      const angle = now ? pose.z : pose.w;
      const dx = positionGeometry.x.sub(0.021), dy = positionGeometry.y.sub(0.047);
      const c = cos(angle).sub(1), s = sin(angle);
      const forward = dx.mul(c).add(dy.mul(s));
      const up = dy.mul(c).sub(dx.mul(s));
      return vec3(pose.x.mul(forward), length(pose.xy).mul(up), pose.y.mul(forward)).mul(neck);
    }, true);
  } else if (o.joints) {
    // Figuras (`kits/figura.ts`): cada vértice gira em torno do pivô dele (`joint.xy`) no plano do corpo, tanto quanto segue o pescoço
    // (`z`) e o passo (`w`); de 20 em diante é parte de uma pessoa, e a conta é a de `gait.ts`.
    // `iPose` = [direção x, z (com a escala), pose de agora, a do quadro anterior]; a pose junta num número só o
    // ângulo do pasto (parte inteira) e o do passo (fração), porque não cabe outro atributo de instância (`packPose`, life.ts).
    const pose = attribute('iPose', 'vec4');
    const joint = attribute('joint', 'vec4');
    const inst = hash(instanceIndex.add(43));
    const w = max(tint0.sub(1), tint0.negate()).max(0);
    // Sem pose (a peça que cai, o fantasma e a pilha não a preenchem) a direção é zero: o pano fica parado em vez de virar NaN.
    const side: N = vec3(pose.y.negate(), 0, pose.x).div(max(length(pose.xy), 1e-4));
    m.positionNode = displaced((p, t, now) => {
      const packed: N = now ? pose.z : pose.w;
      // Lote que anda a pé (`packWalk`): a hora e a força do passo no lugar do pasto e do ângulo.
      const afoot = step(POSE_FOOT, packed).toVar(), whole = floor(packed).toVar(), turn = fract(packed).toVar(), info = whole.sub(POSE_FOOT).toVar();
      const go = mod(info, POSE_GO + 1).div(POSE_GO).toVar(), code = abs(joint.w).toVar();
      const forward = float(0).toVar(), up = float(0).toVar(), aside = float(0).toVar();
      If(code.lessThan(HUMAN), () => {
        const graze = mix(whole.div(POSE_GRAZE).sub(POSE_LOW), float(0), afoot), pace = mix(turn.sub(0.5).mul(Math.PI * 2), sin(turn.mul(Math.PI * 2)).mul(go).mul(SWING), afoot);
        // Peso de 3 a 4 (as rodas têm 1 ou 2): perna de bicho num lote que segue a roda (`Figure.onWheels`): vaivém no lugar da volta inteira.
        const swing: N = select(code.greaterThan(2.5), sin(pace.mul(2)).mul(sign(joint.w)).mul(code.sub(3)).mul(HITCH_SWING), pace.mul(joint.w));
        const angle = graze.mul(joint.z).add(swing);
        const d = positionGeometry.xy.sub(joint.xy), c = cos(angle).sub(1), s = sin(angle);
        forward.assign(d.x.mul(c).add(d.y.mul(s)));
        up.assign(d.y.mul(c).sub(d.x.mul(s)));
      }).ElseIf(code.lessThan(DOG.body - 1), () => {
        // Gente (`gait.ts`). Ao lado das rodas, dois ciclos por volta delas, sempre a passo inteiro.
        const phase = mix(turn.mul(2), turn, afoot).toVar(), force = mix(step(code, PART.head - 0.5), go, afoot).toVar();
        const to = human(NODES, positionGeometry as unknown as { x: N; y: N; z: N }, joint as unknown as { x: N; y: N; z: N; w: N }, { phase, go: force, low: heave(NODES, phase, force).mul(afoot), who: floor(info.div(POSE_GO + 1)).max(0), time: t });
        forward.assign(to.x);
        up.assign(to.y);
        aside.assign(to.z);
      }).Else(() => {
        const torso = attribute('im0', 'vec4').w, head = attribute('im1', 'vec4').w, dip = floor(head.add(0.5)).toVar();
        const to = dog(NODES, positionGeometry as unknown as { x: N; y: N; z: N }, joint as unknown as { y: N; z: N; w: N }, { phase: turn, go, who: floor(info.div(POSE_GO + 1)).max(0), time: t, sit: fract(torso).div(0.996), wag: floor(torso).div(WAGS), dip: dip.div(DIPS), yaw: head.sub(dip).mul(YAWS) });
        forward.assign(to.x);
        up.assign(to.y);
        aside.assign(to.z);
        if (!now) return;
        // A garupa que baixa e a coxa que dobra viram para outra luz.
        const ahead = vec3(pose.x, 0, pose.y).div(max(length(pose.xy), 1e-4)), a = dot(normalLocal, ahead).toVar(), b = normalLocal.y.toVar(), c = cos(to.turn).toVar(), s = sin(to.turn).toVar();
        normalLocal.addAssign(ahead.mul(a.mul(c.sub(1)).sub(b.mul(s))).add(vec3(0, a.mul(s).add(b.mul(c.sub(1))), 0)));
      });
      // No passeio, a figura que o lote de perto já desenha se recolhe ao pé neste lote (`STREET_CUT`).
      const origin = attribute('im3', 'vec4').xyz;
      const gone = STREET_LENT.mul(step(length(origin.xz.sub(STREET_CUT.xy)), STREET_CUT.z));
      return origin.sub(p).mul(gone).add( vec3(pose.x.mul(forward), length(pose.xy).mul(up), pose.y.mul(forward)).add(side.mul(length(pose.xy)).mul(aside)).add(flagFlap(p, t, w, side, inst, now)).mul(float(1).sub(gone)));
    }, true);
  } else if (o.flap) {
    const inst = hash(instanceIndex.add(43));
    const w = max(tint0.sub(1), tint0.negate()).max(0);
    // Normal do kit na direção do `z` do pano (`kit` põe +z nas bordas finas): a das duas faces maiores vira para o mesmo lado.
    const dir = normalLocal.mul(select(normalGeometry.z.lessThan(0), float(-1), float(1)));
    m.positionNode = displaced((p, t, now) => flagFlap(p, t, w, dir, inst, now), true);
  } else m.positionNode = displaced(undefined, true);
  if (vol) {
    const hk = vol.x, rr = vol.y;
    // Gradiente: topo claro e quente (sol), base escura e fria (céu). Só nas partes tingidas.
    const lit = smoothstep(0.08, 0.85, hk);
    const grad = mix(gardenStudy ? vec3(0.55, 0.66, 0.81) : vec3(0.48, 0.6, 0.8), vec3(1.22, 1.13, 0.86), lit);
    // Oclusão: a barriga da copa (normais para baixo) e o miolo (faces viradas para o eixo, perto dele) recebem pouca luz.
    const ng = normalGeometry;
    const radial = dot(ng.xz, positionGeometry.xz).div(max(length(ng.xz).mul(length(positionGeometry.xz)), 1e-4));
    const inner = smoothstep(0.1, -0.7, radial).mul(float(1).sub(rr.mul(0.6)));
    const belly = smoothstep(0.1, -0.8, ng.y);
    const ao = float(1).sub(belly.mul(0.5)).sub(inner.mul(0.4)).sub(float(1).sub(smoothstep(0, 0.5, hk)).mul(0.3));
    // Cada árvore tem o seu tom: valor ±13% e um desvio de matiz (mais quente ou mais frio).
    const h1 = hash(instanceIndex.add(5)).sub(0.5), h2 = hash(instanceIndex.add(19)).sub(0.5);
    const own = vec3(h1.mul(0.28).add(1).add(h2.mul(0.16)), h1.mul(0.28).add(1), h1.mul(0.28).add(1).sub(h2.mul(0.2)));
    // Nas copas em camadas, a sombra pintada já se soma à do próprio volume.
    const shade = gardenStudy ? ao.max(0.35).mul(0.74).add(0.26) : ao.max(0.35);
    base = mix(base, base.mul(grad).mul(shade).mul(own), tint);
  }
  const near = o.paint === 'wall' && o.grounded && !o.graze;
  let kitScale: N = null;
  // Quanto falta da troca de forma da instância (`Pool.melt`): só onde há casa, telhado ou marco que troca.
  let fading: N = o.melts && !o.paint ? (varying(packMelt(vec2(0), attribute('im0', 'vec4').w), 'vBrush') as N).x : null;
  if (o.paint) {
    // Coordenadas do próprio kit (a pincelada gira com a instância), deslocadas por instância
    // para duas árvores iguais não terem os mesmos toques.
    const pg = positionGeometry;
    const brush = vec2(hash(seed), hash(seed.add(7))).mul(5);
    // A Alta já ocupa todas as saídas de vértice em algumas placas.
    const stroke = stable ? varying(vec3(brush, float(seed)), 'vBrush') : null;
    // Nas casas, a escala do lote vai na mesma saída: a fiada de tijolo tem o tamanho dela na casa pequena e na grande (`wallNear`).
    const sized = near ? varying(vec4(packMelt(brush, attribute('im0', 'vec4').w), length(attribute('im0', 'vec4').xyz), length(attribute('im1', 'vec4').xyz)), 'vBrush') : null;
    if (sized) kitScale = sized.zw;
    const off: N = stroke ? stroke.xy : sized ? sized.xy : varying(o.melts ? packMelt(brush, attribute('im0', 'vec4').w) : brush, 'vBrush');
    if (o.melts) fading = off.x;
    if (stroke) seasonSeed = stroke.z.add(0.5).toUint();
    if (o.paint === 'canopy') {
      const b = texture(brushTex, vec2(pg.x.add(pg.z.mul(0.6)), pg.y.add(pg.z.mul(0.3))).mul(3).add(off));
      // Toque claro ou escuro, e um tom mais quente ou mais frio de um toque para outro.
      const dab = vec3(b.g.sub(0.5).mul(gardenStudy ? 0.27 : 0.4).mul(U.handmade).add(1)).mul(mix(vec3(0.95, 1.0, 1.05), vec3(1.06, 1.0, 0.88), b.b));
      base = base.mul(mix(vec3(1), dab, tint));
      // De perto, a mesma pincelada miúda desenha a folhagem: toques claros sobre vãos escuros, só na massa da copa (`LEAF_MARK`). O plano
      // da pincelada é o da própria face (a normal sai das derivadas, sem gastar saída de vértice): projetada de lado ela esticaria em pelo.
      const fn = abs(cross(dFdx(pg), dFdy(pg)));
      const flat = fn.y.greaterThan(max(fn.x, fn.z));
      const plane = select(flat, pg.xz, select(fn.x.greaterThan(fn.z), pg.zy, pg.xy));
      const leafy = texture(brushTex, plane.mul(19).add(off)).g;
      const mark = step(abs(fract(tint.mul(10)).sub(LEAF_MARK.at)), LEAF_MARK.half);
      const nearK = smoothstep(9, 4, length(cameraPosition.sub(positionWorld)));
      base = base.mul(mix(float(1), smoothstep(0.32, 0.68, leafy).mul(0.56).add(0.71), mark.mul(nearK)));
      if (vol) {
        // De longe a pincelada some e a copa vista de cima, toda na cor do alto, lia como bola lisa (`Theme.leafClumps`): tufos
        // de folha maiores, com vão quente e escuro, e a base mais fechada que o alto. Três senos, sem leitura de textura;
        // somem de novo quando o tufo fica menor que uns pixels. No ramo do uniforme: só o tema que usa paga os senos por pixel.
        const plain = base, eye = cameraPosition, wpos = positionWorld;
        base = Fn(() => {
          const c = vec3(plain).toVar();
          const d = length(eye.sub(wpos)).toVar();
          const q = pg.mul(vec3(62, 80, 62)).add(vec3(off.x, off.y, off.x.add(off.y)).mul(2.3)).toVar();
          If(U.leafClump.greaterThan(0).and(d.greaterThan(4)).and(d.lessThan(40)), () => {
            const n = sin(q.x.add(sin(q.z))).add(sin(q.z.add(sin(q.y).mul(1.6)))).add(sin(q.y.add(sin(q.x))));
            const clump = mix(vec3(0.6, 0.48, 0.46), vec3(1.07, 1.05, 0.98), smoothstep(-1.1, 0.8, n));
            const low = mix(vec3(0.72, 0.6, 0.58), vec3(1), smoothstep(0.35, 0.9, vol.x));
            // Toda parte tingida, e não só a marcada (`LEAF_MARK`): a massa de longe não tem normal pronta e sai sem a marca.
            const farK = smoothstep(4, 9, d).mul(smoothstep(40, 22, d)).mul(step(0.2, tint)).mul(U.leafClump);
            c.mulAssign(mix(vec3(1), clump.mul(low), farK));
          });
          return c;
        })();
      }
    } else {
      const wall = tint.mul(smoothstep(0.5, 0.3, abs(normalWorld.y)));
      const b = texture(brushTex, vec2(pg.y.mul(1.5), pg.x.add(pg.z).mul(3)).add(off));
      base = base.mul(b.r.sub(0.5).mul(0.16).mul(U.handmade).mul(wall).add(1));
    }
  }
  if (o.rock) {
    // Estratos: faixas horizontais deformadas por ruído (a luz rasante lê cada degrau), mais escuras no pé da serra
    // (oclusão do chão) e nas encostas íngremes. A neve (vértices claros) quase não leva as faixas.
    const sideP = positionWorld.x.add(positionWorld.z);
    const band = texture(noiseTex, vec2(sideP.mul(0.8), positionWorld.y.mul(7.5))).g;
    const crack = smoothstep(0.7, 0.9, texture(noiseTex, vec2(sideP.mul(2.6), positionWorld.y.mul(3.2))).b);
    const foot = smoothstep(0, 0.45, positionGeometry.y).mul(0.3).add(0.7);
    const steep = smoothstep(0.75, 0.3, normalWorld.y);
    const stone = band.mul(0.62).add(0.7).mul(foot).mul(float(1).sub(crack.mul(0.35))).mul(float(1).sub(steep.mul(0.1)));
    const cool = mix(vec3(1.03, 1.01, 0.96), vec3(0.95, 0.99, 1.06), steep);
    const bright = smoothstep(0.7, 0.9, luminance(base));
    base = mix(base.mul(stone).mul(cool), base.mul(stone.mul(0.4).add(0.6)), bright);
  }
  if (o.cover) {
    // Neve ou mata nos topos, com a borda cortada no pixel: o ruído largo a faz entrar e sair, o miúdo a recorta.
    const wide = texture(noiseTex, positionWorld.xz.mul(0.9)), fine = texture(noiseTex, positionWorld.xz.mul(4.6).add(positionWorld.y.mul(1.7)));
    const held: N = (varying(hold, 'vHold') as N).add(wide.g.sub(0.5).mul(0.22)).add(fine.b.sub(0.5).mul(mix(float(0.1), float(0.2), U.cragWood)));
    const edge = fwidth(held).max(0.012);
    const over = smoothstep(edge.negate().add(0.5), edge.add(0.5), held);
    // Neve: branca no alto e azulada junto da borda. Mata: copas claras e o vão escuro entre elas, em dois verdes.
    const deepSnow = mix(U.cragCover2, U.cragCover, smoothstep(0.5, 0.64, held));
    const canopy = mix(U.cragCover, U.cragCover2, smoothstep(0.38, 0.62, wide.r)).mul(smoothstep(0.32, 0.68, fine.r).mul(0.5).add(0.68));
    base = mix(base, mix(deepSnow, canopy, U.cragWood), over);
  }
  const toCam = cameraPosition.sub(positionWorld);
  const camDist = length(toCam);
  if (o.shingles) {
    const roof = smoothstep(0.3, 0.45, normalWorld.y).mul(smoothstep(0.97, 0.9, normalWorld.y)).mul(tint);
    const rows = smoothstep(0.25, 0.6, abs(fract(positionWorld.y.mul(72)).sub(0.5)).mul(2));
    const near = roof.mul(smoothstep(15, 6, camDist));
    base = base.mul(mix(float(1), rows.mul(0.17).add(0.85), near));
    if (o.grounded) {
      // Cada telha tem o seu tom (valor ±9%, algumas bem mais escuras) e um desvio quente ou frio; fileiras alternadas.
      const row = floor(positionWorld.y.mul(72));
      const col = floor(positionGeometry.x.add(positionGeometry.z).mul(46).add(row.mul(0.5)));
      const hs = hash(col.add(row.mul(37)).add(who.mul(3)));
      const old = step(0.92, hs);
      const tile = hs.sub(0.5).mul(0.32).sub(old.mul(0.14));
      base = base.mul(mix(vec3(1), vec3(tile.add(1), tile.mul(0.8).add(1), tile.mul(0.55).add(1)), near));
    }
  }
  if (o.grounded) {
    // Parede assentada: só nas faces de lado dos kits tingidos (o telhado visto de cima e as peças chatas ficam de fora).
    const y = positionGeometry.y;
    const sideK = tint.mul(smoothstep(0.6, 0.25, abs(normalWorld.y)));
    const n = texture(noiseTex, vec2(positionGeometry.x.add(positionGeometry.z).mul(5.5), y.mul(2.5)).add(hash(who).mul(3))).g;
    // Oclusão de contato: os primeiros ~3 cm escurecem, sem recortar a janela (que é mais alta).
    const contactAo = mix(float(0.38), float(1), smoothstep(0, 0.05, y));
    // Umidade e desgaste: o pé escurece e esverdeia, com borda irregular (ruído), subindo mais onde o ruído é alto.
    const damp = float(1).sub(smoothstep(0.02, 0.1, y.add(n.sub(0.5).mul(0.07))));
    const stain = mix(vec3(1), vec3(0.58, 0.67, 0.52), damp.mul(0.72));
    // Gradiente leve de altura: a parede clareia para cima (a luz do céu chega mais ao beiral).
    const rise = mix(float(0.9), float(1.05), smoothstep(0.02, 0.22, y));
    base = mix(base, base.mul(contactAo).mul(stain).mul(rise), sideK);
  }
  if (o.joints) base = figureNear(folkDye(base, attribute('joint', 'vec4'), attribute('iPose', 'vec4').z), held, noiseTex);
  if (o.paint === 'canopy') base = barkNear(base, held, noiseTex);
  if (near) base = wallNear(base, { tint, own: iColor, seed: who, scale: kitScale, noise: noiseTex });
  if (fading) base = melt(base, fading);
  // Cada janela acende num momento diferente do anoitecer.
  const lit = smoothstep(0, 0.25, U.night.mul(1.25).sub(hash(who).mul(0.5)));
  let lamp: N;
  if (sites && !o.packed && !o.sway && !o.joints) {
    // Obra em curso: a face que fecha o corte (todos os cantos acima da altura construída) é o miolo da casa, com as vigas do assoalho.
    // Vai no mesmo pacote da janela: as casas já usam os 16 valores que o WebGPU deixa passar do vértice ao pixel.
    const h: N = attribute('im2', 'vec4').w;
    const pack: N = varying(vec3(lit, step(0.0001, h).mul(step(h.sub(0.0001), positionGeometry.y)), positionGeometry.x.add(positionGeometry.z).mul(26)), 'vLit');
    lamp = pack.x;
    base = mix(base, mix(vec3(0.16, 0.11, 0.075), vec3(0.42, 0.3, 0.19), step(0.62, fract(pack.z))), step(0.995, pack.y)) as N3;
  } else lamp = varying(lit, 'vLit');
  // Telhados e paredes: neve contida, para o branco do inverno não apagar a casa.
  // As plantas rasteiras (capim, lavoura, junco) acompanham o chão na estação própria do tema: douram com ele na seca.
  if (o.sway === 'crop') base = mix(base, U.seasonGround.xyz, U.seasonGround.w.mul(0.45));
  const seasoned = o.paint === 'canopy' ? seasonFoliage(base, o.evergreen, seasonSeed, tint) : o.grounded && o.snow === undefined ? roofSnowOn(base, 0.55) : snowOn(base, 0.55 * (o.snow ?? 1), o.snowSlope);
  // Frente de chuva: telhado, parede e copa molhados escurecem, e o que olha para cima ganha o brilho do céu.
  const wet: N | null = AR.has('frente') ? wetAt(positionWorld.xz).mul(mix(float(0.45), float(1), smoothstep(0, 0.5, normalWorld.y))).toVar() : null;
  if (wet) m.roughnessNode = mix(float(o.roughness ?? 0.85), float(0.34), wet.mul(o.sway ? 0.5 : 1));
  m.colorNode = mix(wet ? wetColor(seasoned, wet) : seasoned, vec3(0.02), U.silhouette);
  if (o.facade) {
    // A janela é a peça de brilho forte na cor da janela do tema (a cromaticidade: o degradê do kit só muda o valor). Ouro,
    // chama e enfeite colorido ficam de fora. Some antes da noite, que sai como sempre.
    const raw: N3 = c4 ? c4.xyz.mul(o.packed!) : vertexColor().rgb;
    const chroma = (c: N3) => c.div(max(c.r, max(c.g, c.b)).max(1e-3));
    // A segunda é a janela fixa dos marcos do ateliê (`C.glow` em kits/marcos-oficina.ts).
    const near = (c: N3, d: number) => step(length(chroma(raw).sub(chroma(c))), d);
    const pane = step(0.5, glow).mul(max(near(U.glow as unknown as N3, 0.14), near(vec3(1, 0.603, 0.162), 0.08)));
    // Sol a 27° (hora dourada) devolve parte do amarelo, janela sim, janela não; a 32° ou mais (dia) é vidro.
    const noon = smoothstep(0.46, 0.52, U.sunDir.y);
    const pg = positionGeometry;
    const own = hash(floor(pg.x.add(pg.z.mul(3.7)).mul(23).add(pg.y.mul(17))).add(who.mul(19)).add(512));
    const k = pane.mul(U.dayGlass).mul(float(1).sub(smoothstep(0, 0.3, U.night))).mul(max(noon, step(own, 0.55)))
      .mul(float(1).sub(U.silhouette));
    // Faixa diagonal do céu refletido no vidro escuro, com o tom de cada vidraça.
    const sheen: N = smoothstep(-0.2, 0.9, sin(dot(pg, vec3(95, 150, 95)).add(hash(who.add(3)).mul(6.2832))));
    const glass = mix(vec3(0.028, 0.05, 0.085), (U.fillSky as N).mul(vec3(0.3, 0.38, 0.48)), sheen.mul(0.75)).mul(own.mul(0.5).add(0.75));
    m.colorNode = mix(m.colorNode, glass, k);
  }
  // Superfícies grandes com brilho parcial (cúpulas e ornamentos) conservam cor; os focos pequenos continuam fortes.
  let emissive: N3 = U.glow.mul(glow).mul(lamp).mul(mix(float(1.35), float(2.6), step(0.9, glow)));
  if (o.grounded) {
    // Os vidros são pares de triângulos no kit não indexado. Um índice por plano evita cortar o vidro em células.
    const seed = floor(vertexIndex.toFloat().div(6));
    const window = step(0.9, glow).mul(step(0.025, positionGeometry.y)).mul(step(positionGeometry.y, 0.22));
    const room = hash(seed.add(who.mul(17)));
    const occupied = step(0.28, room);
    // Sortear no vértice: o arredondamento da interpolação do índice não pode virar cintilação por pixel.
    const light = varying(smoothstep(0.02, 0.28, U.night.sub(room.mul(0.42))).mul(occupied), 'vRoomLight');
    const warmth: N3 = varying(mix(vec3(1, 0.48, 0.19), vec3(1, 0.87, 0.63), hash(seed.add(who).add(43))), 'vRoomWarmth');
    const strength = varying(mix(float(0.38), float(0.86), hash(seed.add(who.mul(7)).add(11))), 'vRoomStrength');
    emissive = mix(emissive, U.glow.mul(warmth).mul(glow).mul(light).mul(strength), window);
    // O vidro apagado recebe o céu escuro, em vez de continuar amarelo como a janela acesa.
    m.colorNode = mix(m.colorNode, vec3(0.022, 0.035, 0.052), window.mul(U.night).mul(float(1).sub(light.mul(0.65))).mul(float(1).sub(U.silhouette)));
  }
  if (wet && !o.sway) {
    const v = cameraPosition.sub(positionWorld).normalize();
    const fr = float(1).sub(dot(v, normalWorld).max(0)).pow(3).mul(0.5).add(0.1);
    emissive = emissive.add((U.fillSky as N).mul(fr).mul(wet).mul(smoothstep(0.2, 0.7, normalWorld.y)).mul(float(1).sub(U.night.mul(0.8))).mul(0.45));
  }
  if (o.emissive) emissive = emissive.add(uniform(new THREE.Color(o.emissive)).mul(o.emissiveIntensity ?? 0.6));
  if (o.paint === 'canopy') {
    // Quanto mais clara a folha, mais ela desce à noite (a conta das tulipas, sem tocar no verde fundo): o bordo amarelo acendia como um letreiro. E o luar
    // vem do lado da lua: com o de cima, igual em todas as faces, a copa vista do alto virava um polígono liso.
    const calm = float(1).div(luminance(seasoned).sub(0.06).max(0).mul(U.night).mul(U.leafNight).mul(float(1).sub(U.snow)).add(1));
    m.colorNode = (m.colorNode as N3).mul(calm);
    const above = smoothstep(-0.5, 0.8, normalWorld.y).mul(0.75).add(0.25);
    const side = smoothstep(-0.25, 0.95, dot(normalWorld, U.sunDir)).mul(1.15).add(0.35);
    const sky = mix(above, side, step(0.001, U.leafNight));
    emissive = emissive.add(seasoned.mul(calm).mul(MOON_LEAF).mul(sky).mul(U.night).mul(float(1).sub(U.snow.mul(0.6))));
  }
  if (o.rim) {
    const v = toCam.div(camDist);
    const rim = float(1).sub(max(dot(normalWorld, v), 0)).pow(3);
    emissive = emissive.add(U.sun.mul(base).mul(rim.mul(0.35)).mul(float(1).sub(U.night)));
  }
  if (o.translucent) {
    const v = toCam.div(camDist);
    // Olhando para o sol através da copa: lóbulo largo, mais forte no alto da copa (folha fina) e nas faces de lado.
    const back = max(dot(v, U.sunDir.negate()).add(0.15), 0).pow(2);
    const thin = positionGeometry.y.mul(2.2).clamp(0.35, 1).mul(float(1).sub(abs(normalWorld.y).mul(0.5)));
    const leaf = base.mul(vec3(1.18, 1.22, 0.55));
    emissive = emissive.add(U.sun.mul(leaf).mul(back.mul(thin).mul(o.translucent)).mul(tint).mul(float(1).sub(U.night)).mul(float(1).sub(U.snow.mul(0.6))));
  }
  if (o.silk && sheenV) {
    const v = toCam.div(camDist);
    // Fio da folha: quase vertical, inclinado a favor do vento onde a onda passa. O brilho é o seno do ângulo entre o fio e o meio-vetor.
    const lean = sheenV.mul(1.5).add(0.3);
    const lw: N = U.wind.mul(lean);
    const tan: N = vec3(lw.x, float(1), lw.y).normalize();
    const hv = U.sunDir.add(v).normalize();
    const th = dot(tan, hv);
    const kk = float(1).sub(th.mul(th)).max(0).pow(3);
    const wave = sheenV.mul(0.75).add(0.25);
    // Contra o sol, a seda somava até 4,5 vezes a cor da planta: o trigo, o capim e as faixas de tulipa estouravam e o pós fazia halo.
    // O joelho segura o pico; a onda de vento continua visível, com cerca de metade do contraste de antes.
    const silk = o.petals ? mix(float(1), float(PETAL_SILK), tint.mul(U.tulipMatte)).mul(o.silk) : float(o.silk);
    // Na rua o talo enche a tela, e o fio de luz que se lia de cima viraria uma lâmina acesa.
    const lit = kk.mul(wave).mul(silk).mul(mix(float(1), float(0.4), STREET_REAL));
    emissive = emissive.add(U.sun.mul(base).mul(lit.div(lit.mul(U.silkKnee).add(1))).mul(smoothstep(0, 0.012, positionGeometry.y)).mul(float(1).sub(U.night)).mul(float(1).sub(U.snow.mul(0.7))));
  }
  if (o.petals) {
    const shaded = float(1).sub(smoothstep(-0.2, 0.7, dot(normalWorld, U.sunDir)));
    emissive = emissive.add(U.sun.mul(base).mul(shaded.mul(PETAL_THROUGH).mul(tint).mul(U.tulipMatte)).mul(float(1).sub(U.night)).mul(float(1).sub(U.snow.mul(0.6))));
  }
  if (o.rimSun) {
    const v = toCam.div(camDist);
    // Faces de lado para a câmera e viradas para o sol; o telhado visto de cima fica de fora.
    const rim = float(1).sub(max(dot(normalWorld, v), 0)).pow(2).mul(smoothstep(-0.1, 0.5, dot(normalWorld, U.sunDir)));
    emissive = emissive.add(U.sun.mul(base).mul(rim.mul(o.rimSun)).mul(float(1).sub(U.night)));
    // Luar (V10): a mesma borda acende em prata à noite, meio na cor da casa, meio num cinza claro, para o telhado escuro
    // não sumir na mata (Chamonix).
    // As águas de telhado viradas para a lua ganham um brilho prateado (a parede, de pé, quase não).
    const moonFace = smoothstep(0.3, 1, dot(normalWorld, U.sunDir)).mul(0.3);
    emissive = emissive.add(U.sun.mul(base.mul(0.5).add(0.12)).mul(rim.mul(o.rimSun).add(moonFace)).mul(U.moonRim));
  }
  if (o.facade || o.paint === 'canopy') {
    // Contraluz (nas árvores, só no que não é folha: sem ela o tronco à sombra fecha em preto): a face virada para quem joga e de costas para o sol lê a própria cor, com o azul do céu por cima e o
    // rebatimento quente do chão no pé. É luz somada (a oclusão não a apaga), só de dia e na hora dourada.
    const flat = toCam.xz.div(length(toCam.xz).max(1e-4));
    const facing = max(dot(normalWorld.xz, flat).mul(0.75).add(0.25), 0);
    const shaded = float(1).sub(smoothstep(-0.15, 0.5, dot(normalWorld, U.sunDir)));
    const wall = float(1).sub(smoothstep(0.55, 0.92, normalWorld.y));
    const low: N = o.grounded ? float(1).sub(smoothstep(0, 0.13, positionGeometry.y)) : float(0.35);
    const fill = mix(mix(U.fillSky as N, vec3(1), 0.45), vec3(1.05, 0.74, 0.48), low.mul(0.65));
    const dayK = float(1).sub(smoothstep(0, 0.5, U.night));
    emissive = emissive.add((m.colorNode as N3).mul(fill).mul(facing.mul(shaded).mul(wall).mul(o.facade ? U.facadeFill : U.facadeFill.mul(float(1).sub(tint))).mul(dayK).mul(float(1).sub(U.silhouette))));
  }
  if (o.joints && figureColors) {
    // Na vista de jogo um bicho claro (ovelha, zebu) tem poucos pixels e a sombra própria o iguala ao prado: o que é claro ganha
    // um pouco de luz com a distância; de perto, à noite e na neve (chão já claro) não muda nada. Sem leitura de textura.
    const pale = smoothstep(0.45, 0.8, luminance(m.colorNode as N3)), far = smoothstep(9, 18, camDist);
    emissive = emissive.add((m.colorNode as N3).mul(pale.mul(far).mul(0.7).mul(float(1).sub(smoothstep(0, 0.5, U.night))).mul(float(1).sub(U.snow))));
  }
  emissive = emissive.add(ERA_GOLD.mul(eraBand(positionWorld, U.time)).mul(2));
  m.emissiveNode = emissive.mul(float(1).sub(U.silhouette));
  m.receivedShadowNode = shadowWithClouds;
  if (o.cover) m.userData.cover = true;
  if (o.melts) m.userData.melts = true;
  return m;
}

/**
 * A marca da massa de copa, sem gastar atributo: o `tint` dela fica um centésimo abaixo do décimo (0,99 em vez de 1; 0,29 em vez de 0,3), e
 * o material pinta a folhagem onde a parte fracionária de `tint` × 10 está a menos de `half` de `at`. As outras partes que vão neste material usam décimos inteiros,
 * que caem longe da janela dos dois lados: o `tint` chega interpolado, e um 0,9999999 não pode ligar a pincelada na fronde nem na agulha.
 */
export const LEAF_MARK = { at: 0.9, half: 0.05 };
export const leafTint = (tint: number) => Math.ceil(tint * 10 - 1e-6) / 10 - 0.01;

export type MatKey = 'deco' | 'figure' | 'dairy' | 'prop' | 'relief' | 'crag' | 'reliefSoft' | 'foliage' | 'evergreen' | 'crop' | 'cropFine' | 'cropRest' | 'cropRestFine' | 'ice' | 'crystal' | 'glass' | 'fire' | 'flame';

export function makeDecoMaterials(): Record<MatKey, THREE.Material> {
  return {
    deco: decoMaterial({ melts: true, facade: true, shingles: true, grounded: true, paint: 'wall', rimSun: 0.3, flap: true }),
    // Gente, bichos, barcos e veículos esculpidos (`kits/figura.ts`): normais do vértice, juntas e pouca neve (só o que fica parado a junta).
    figure: decoMaterial({ joints: true, smooth: true, rimSun: 0.3, snow: 0.3 }),
    dairy: decoMaterial({ facade: true, graze: true, grounded: true, paint: 'wall', rimSun: 0.3 }),
    // Enfeites parados numa malha só por região (`propLayer.ts`): os vértices já vêm no lugar, então nada aqui pode ler a altura
    // do vértice no kit (`grounded`); a oclusão do pé é escrita na cor do vértice.
    prop: decoMaterial({ facade: true, shingles: true, paint: 'wall', rimSun: 0.3, packed: PROP_COLOR_RANGE }),
    // Serra (faces planas) e morro (normais suaves): sem as fileiras de telha do `deco`, que listrariam a rocha.
    relief: decoMaterial({ paint: 'wall', rimSun: 0.3, rock: true }),
    // O maciço esculpido da serra: o mesmo, com as normais do vértice (cristas vivas, vertentes alisadas).
    crag: decoMaterial({ facade: true, smooth: true, blend: true, paint: 'wall', rimSun: 0.3, rock: true, cover: true }),
    // Morro, dique e kits esculpidos: no inverno, a mesma neve do chão (0,85; com a metade, o dique da Holanda ficava verde-pálido
    // sobre o prado nevado e lia como uma película translúcida).
    reliefSoft: decoMaterial({ melts: true, facade: true, smooth: true, paint: 'wall', rimSun: 0.3, snow: 1 / 0.55, snowSlope: 0.45, flap: true }),
    foliage: decoMaterial({ sway: 'tree', roughness: 0.9, rim: true, smooth: true, paint: 'canopy', translucent: 3.4, volume: true }),
    evergreen: decoMaterial({ sway: 'tree', roughness: 0.9, rim: true, smooth: true, paint: 'canopy', evergreen: true, translucent: 2, volume: true }),
    crop: decoMaterial({ sway: 'crop', roughness: 0.9, side: THREE.DoubleSide, silk: 4.5 }),
    cropFine: decoMaterial({ sway: 'crop', roughness: 0.9, side: THREE.DoubleSide, fade: true, silk: 4.5 }),
    // As flores do campo em faixas num tema que tem estação de repouso (`SeasonLook.fieldRest`): as mesmas, mais o afundar.
    cropRest: decoMaterial({ sway: 'crop', roughness: 0.9, side: THREE.DoubleSide, silk: 4.5, petals: true, rest: true }),
    cropRestFine: decoMaterial({ sway: 'crop', roughness: 0.9, side: THREE.DoubleSide, fade: true, silk: 4.5, petals: true, rest: true }),
    // Lago congelado (rachaduras, buracos e pesqueiro): quase sem neve por cima, para o gelo e a água escura lerem.
    ice: decoMaterial({ roughness: 0.55, side: THREE.DoubleSide, snow: 0.03 }),
    crystal: decoMaterial({ sway: 'tree', roughness: 0.25, metalness: 0.1, emissive: '#3a2a66', emissiveIntensity: 0.6 }),
    // `glass` está sem uso desde que o telhado de cúpula saiu. Fica por ora: tirá-lo desloca o `Math.random` semeado de `tests/town-parade.ts`
    // (cada material gera um UUID) e, nessa outra sequência, um carregador do cortejo sai do mapa (defeito a consertar em `parade.ts`).
    glass: decoMaterial({ melts: true, roughness: 0.2, metalness: 0.2 }),
    fire: flameMaterial(FIRE_H, true),
    flame: flameMaterial(),
  };
}

/**
 * Chão das peças. Cor por vértice (a paleta do tema) × detalhe procedural por tipo de
 * terreno, com pesos por vértice em `splat` = [prado, floresta, plantação, vila]:
 *   prado: manchas grandes claras e escuras (mais amarelas no claro) e textura fina;
 *   floresta: chão de mata mais escuro, musgo e folhas secas;
 *   plantação: terra arada com sulcos suaves;
 *   vila: terra batida com pedrinhas.
 * O topo ganha uma leve ondulação de normal (a luz rasante revela o relevo); as laterais,
 * estratos e pedras. Tudo em coordenadas de mundo, sem costura entre peças.
 */

/** Faixa (do mundo) em que a cor de uma peça se mistura com a da vizinha, e o nível do mip que a borra. */
const SEAM_WIDTH = 0.35;
const SEAM_LOD = 2.2;

/** Barro: quanto a terra encharcada multiplica a cor da via (mais quente e escura que a só molhada). */
const MUD = vec3(0.6, 0.43, 0.29);

/**
 * Rajada no chão: quanto do caminho do vento (`U.windDrift`) cada ruído anda. Dividido pela frequência do ruído (0,055 e 0,19)
 * dá a velocidade no mundo: ~0,5 e ~0,3 unidade por segundo. Antes eram 2 e 1,1, e o Roger as viu como sombras rápidas (05/12/2026).
 */
const GUST_WIDE = 0.0275;
const GUST_FINE = 0.057;
// `core/worldRhythm.ts` guarda as velocidades de todas as camadas do vento; as duas do chão ficam aqui com o valor exato de sempre.

/**
 * Campo de terreno do mundo (terra contínua). O mapa dos pesos de terreno é lido em um nível borrado do mip, num ponto deslocado
 * por ruído do mundo; cada peso ganha um ruído próprio e o terreno que vence vira a mancha, com a borda mole de `LAND_SOFT` (em peso).
 * Borrar arredonda a quina do hexágono; deslocar e somar ruído faz o contorno ondular; a mesma conta vale nos dois lados de uma emenda.
 */
const LAND_LOD = 2.1;
/** Borda da lavoura na encosta: o borrão do mapa que faz a passagem (menor que `LAND_LOD`, para a cultura vizinha não entrar no talhão) e o
 * quanto a leitura sobe a ladeira, para a cor da água e da areia do pé não entrar na média. */
const CROP_LOD = 1.4, CROP_UPHILL = 0.35;
/** Duas culturas lado a lado: o borrão da média de cada lado da emenda e a diferença de cor em que a passagem abre. */
const CROP_SIDE_LOD = 3.2, CROP_OTHER = [0.05, 0.14] as const;
const LAND_SOFT = 0.2;
/** Encosta do campo contínuo: o y da normal onde a cor já deixou a do vértice (até 85%) e onde começa a deixar (~44 e ~26 graus). */
const SLOPE_BLEND = [0.72, 0.9] as const;
/** Deslocamento do ponto lido (unidades do mundo) e escala do ruído que o move. */
const LAND_WARP = 1.5;
const LAND_WARP_SCALE = 6;
/** Escala do ruído somado a cada peso e a força dele por terreno [prado, mata, plantação, vila]. */
const LAND_NOISE_SCALE = 7;
const LAND_NOISE_AMP: readonly [number, number, number, number] = [0.34, 0.34, 0.3, 0.14];
/** Passo da diferença central do mapa de alturas (um pouco mais de um texel): quanto mais largo, mais lisa a encosta. */
const RELIEF_E = 0.19;

/** O ponto do chão medido do centro da peça em que ele cai. */
const hexLocal = (p: N2): N2 => {
  // Centro do hexágono (flat-top, HEX_R = 1) por arredondamento cúbico.
  const fx = p.x.mul(2 / 3);
  const fz = p.y.mul(Math.sqrt(3) / 3).sub(p.x.div(3));
  const fy = fx.add(fz).negate();
  const rx = floor(fx.add(0.5)), ry = floor(fy.add(0.5)), rz = floor(fz.add(0.5));
  const dx = abs(rx.sub(fx)), dy = abs(ry.sub(fy)), dz = abs(rz.sub(fz));
  const fixX = dx.greaterThan(dy).and(dx.greaterThan(dz));
  const fixZ = fixX.not().and(dy.lessThanEqual(dz));
  const q = select(fixX, ry.add(rz).negate(), rx);
  const r = select(fixZ, rx.add(ry).negate(), rz);
  return vec2(p.x.sub(q.mul(1.5)), p.y.sub(r.add(q.mul(0.5)).mul(Math.sqrt(3))));
};
/** A normal, para fora, da borda da peça mais próxima do ponto (`l` é o de `hexLocal`), e as escolhas que a deram. */
const edgeOut = (l: N2) => {
  const s1 = l.x.mul(0.8660254).add(l.y.mul(0.5)), s3 = l.x.mul(-0.8660254).add(l.y.mul(0.5));
  const w1 = abs(s1).greaterThanEqual(abs(l.y)).and(abs(s1).greaterThanEqual(abs(s3)));
  const w2 = w1.not().and(abs(l.y).greaterThanEqual(abs(s3)));
  const out: N2 = select(w1, vec2(0.8660254, 0.5).mul(sign(s1)), select(w2, vec2(0, 1).mul(sign(l.y)), vec2(-0.8660254, 0.5).mul(sign(s3))));
  return { s1, s3, w1, w2, out };
};

/**
 * Peso da costura de cor (1 na borda do hexágono, 0 a SEAM_WIDTH para dentro) e a cor média do
 * mapa do chão em volta do ponto, só das peças já postas. O mip borrado é o mesmo dos dois lados
 * da emenda, então as duas peças calculam a mesma cor ali e a divisa some.
 */
const seamAt = Fn(() => {
  const p = positionWorld;
  const l = hexLocal(p.xz);
  // Distância à borda: o apótema menos a maior projeção nas três normais das bordas (30, 90 e 150 graus).
  const proj = max(abs(l.x.mul(0.8660254).add(l.y.mul(0.5))), max(abs(l.y), abs(l.x.mul(-0.8660254).add(l.y.mul(0.5)))));
  const edge = float(0.8660254).sub(proj);
  const uv = p.xz.div(GROUND_EXTENT * 2).add(0.5);
  const inMap = step(max(abs(p.x), abs(p.z)), GROUND_EXTENT - 1);
  const seam = vec4(0).toVar();
  // O miolo da peça e a pilha não têm costura e não pagam as leituras (todas com o nível explícito: o ramo muda de pixel para pixel).
  If(edge.lessThan(SEAM_WIDTH).and(U.seam.greaterThan(0)), () => {
    const cov = texture(groundMap.coverTexture, uv).level(float(SEAM_LOD)).r;
    const col = texture(groundMap.texture, uv).level(float(SEAM_LOD)).rgb.div(max(cov, 0.02));
    // Só onde há peça do outro lado da borda: o ponto espelhado pela borda mais próxima cai na vizinha.
    // Sem vizinha, a peça fica com a cor dela (uma peça isolada sai igual à de sempre).
    const { s1, s3, w1, w2, out } = edgeOut(l);
    const across = p.xz.add(out.mul(edge.mul(2).add(0.03)));
    const nb = texture(groundMap.coverTexture, across.div(GROUND_EXTENT * 2).add(0.5)).level(float(1)).r;
    const near = float(1).sub(smoothstep(0, SEAM_WIDTH, edge)).mul(smoothstep(0.25, 0.6, nb)).toVar();
    // Perto do canto a borda mais próxima troca na bissetriz: com vizinha de um lado só, a costura acabava ali numa reta. A segunda
    // borda entra também, e vale a maior das duas. `?arte=base` fica com uma borda só.
    if (arteBuild.compiled) {
      const a1 = abs(s1), a2 = abs(l.y), a3 = abs(s3);
      const mid = max(min(a1, a2), min(max(a1, a2), a3));
      const edge2 = float(0.8660254).sub(mid);
      If(edge2.lessThan(SEAM_WIDTH), () => {
        const m1 = w1.not().and(a1.greaterThanEqual(mid));
        const m2 = w2.not().and(m1.not()).and(a2.greaterThanEqual(mid));
        const out2 = select(m1, vec2(0.8660254, 0.5).mul(sign(s1)), select(m2, vec2(0, 1).mul(sign(l.y)), vec2(-0.8660254, 0.5).mul(sign(s3))));
        const nb2 = texture(groundMap.coverTexture, p.xz.add(out2.mul(edge2.mul(2).add(0.03))).div(GROUND_EXTENT * 2).add(0.5)).level(float(1)).r;
        near.assign(max(near, float(1).sub(smoothstep(0, SEAM_WIDTH, edge2)).mul(smoothstep(0.25, 0.6, nb2))));
      });
    }
    const k = near.mul(U.seam).mul(inMap).mul(step(0.02, cov));
    seam.assign(vec4(col, k));
  });
  return seam;
});

/** Arrozal alagado (Theme.paddyFields): passo padrão dos talhões, giro da grade das taipas no mundo e meia largura da taipa (unidades do mundo). */
export const PADDY_PITCH = 0.34;
const PADDY_TURN = 0.38, PADDY_BUND = 0.0075;
/** Lago congelado (Theme.iceFields): rumo do vento que deita as línguas de neve, o mesmo em todo o mundo. */
const ICE_WIND = 0.9, ICE_WIND_C = Math.cos(ICE_WIND), ICE_WIND_S = Math.sin(ICE_WIND);

/** Tijolo da via (`Theme.roadLook`): largura (a peça tem o dobro disso de comprido) e onde começa a fiada de borda, na distância do eixo à beira. */
const BRICK_W = 0.021, KERB = 0.83;

/** Conta que só acontece com o uniforme `on` acima de zero; sem ele vale `none`. Só para o que o resto do material não lê por conta própria. */
const whenOn = (on: N, f: () => N, none: N): N => Fn(() => {
  const out = none.toVar();
  If(on.greaterThan(0), () => {
    out.assign(f());
  });
  return out;
})();

/**
 * Leitura que só acontece onde o peso `k` dela não é zero; no resto vale `none`. O ramo muda de pixel para pixel, então as derivadas
 * da coordenada saem antes dele: lidas lá dentro, a beira do ramo pegaria o nível de mipmap errado.
 */
const readWhen = (k: N, map: THREE.Texture, uv: N2, f: (texel: N) => N, none: N): N => Fn(() => {
  const at = vec2(uv).toVar(), dx = vec2(0).toVar(), dy = vec2(0).toVar(), w = float(k).toVar();
  // Por atribuição: `dFdx(at).toVar()` lido só pelo `.grad()` nasce no primeiro uso, dentro do ramo (o three não conta essa leitura).
  dx.assign(dFdx(at));
  dy.assign(dFdy(at));
  const out = none.toVar();
  If(w.greaterThan(0), () => {
    out.assign(f(texture(map, at).grad(dx, dy)));
  });
  return out;
})();

export function makeGroundMaterial(land = false) {
  const m = new LitMaterial({ roughness: 0.95, metalness: 0, flatShading: true });
  m.positionNode = displaced();
  const p = positionWorld.xz;
  const spRaw = attribute('splat', 'vec4');
  // Piso de tijolo (`laid`, `tileBuilder.ts`): os pesos dele levam o ponto no desenho; o resto do material o lê como a marca da estrada.
  const isLaid = spRaw.y.greaterThan(0.999).and(spRaw.z.greaterThan(0.89)).and(spRaw.x.add(spRaw.w).lessThan(1.45));
  // Por peso, e não por `select`: ele vira um ramo, e o que nascesse dentro dele (a normal do Relevo) valeria zero fora.
  const laidK = select(isLaid, float(1), float(0));
  const sp0: N = mix(spRaw, vec4(0, 0, 0, 0.001), laidK);
  // A cor de vértice do chão vem em 16 bits, dividida por `GROUND_COLOR_RANGE` (`groundMesh.ts`).
  const vcol = vertexColor().rgb.mul(GROUND_COLOR_RANGE);
  let sp: N = sp0;
  let nG: N = normalWorld;
  /** Quanto o chão é deitado, para o que só vale no topo: a do triângulo ou, no campo contínuo, a da normal suave. */
  let flatY: N = normalWorld.y;
  /** Campo contínuo: a cor do chão no terreno que venceu. */
  let landed: N = null;
  /** Campo contínuo: quanto das fileiras da lavoura fica (some na passagem para a peça ao lado). */
  let rowsIn: N = float(1);
  // --- Campo contínuo do terreno (`land`, um material à parte para o fluido: os outros modos compilam o chão de sempre).
  if (land) {
    // --- Campo contínuo do terreno (U.land): o mapa do chão lido borrado e deslocado, no lugar dos pesos por vértice.
    const landUV = (q: N2) => q.div(GROUND_EXTENT * 2).add(0.5);
    const lWarp = vec2(texture(noiseTex, p.div(LAND_WARP_SCALE).add(vec2(0.21, 0.64))).a, texture(noiseTex, p.div(LAND_WARP_SCALE).add(vec2(0.77, 0.18))).a).sub(0.5).mul(LAND_WARP);
    const lRaw = texture(groundMap.landTexture, landUV(p.add(lWarp))).level(float(LAND_LOD));
    const lSum = lRaw.x.add(lRaw.y).add(lRaw.z).add(lRaw.w);
    const lCn = texture(noiseTex, p.div(LAND_NOISE_SCALE).add(vec2(0.5, 0.3)));
    const lNoisy = lRaw.div(max(lSum, 0.02)).add(vec4(lCn.r, lCn.a, lCn.g, lCn.b).sub(0.5).mul(vec4(...LAND_NOISE_AMP)));
    const lTop = max(max(lNoisy.x, lNoisy.y), max(lNoisy.z, lNoisy.w));
    const lWin = smoothstep(lTop.sub(LAND_SOFT), lTop, lNoisy);
    // A lavoura não entra na peça que não planta: o campo borrado abria uma cunha laranja na vila, sem fileiras e na cor padrão do tema em
    // vez da cor da cultura ao lado. O talhão acaba onde a peça dele acaba, como nos outros modos.
    const sum0 = sp0.x.add(sp0.y).add(sp0.z).add(sp0.w);
    const own = sp0.div(max(sum0, 0.001));
    const shut = lWin.z.mul(float(1).sub(smoothstep(0, 0.2, own.z)));
    const lKept = lWin.sub(vec4(0, 0, shut, 0)).add(own.mul(shut));
    const lField = lKept.div(lKept.x.add(lKept.y).add(lKept.z).add(lKept.w).max(0.001));
    // Só onde há peça assentada sob o ponto (a peça que cai e a pilha não estão no mapa) e na face de cima.
    const lHave = step(0.5, texture(groundMap.coverTexture, landUV(p)).level(float(0)).r);
    // Normal suave do relevo (U.land): diferença central do mapa de alturas, no lugar da normal plana de cada triângulo (as encostas
    // deixam de ter quinas retas nas divisas dos setores). A parede e o que se afasta do mapa ficam com a do triângulo.
    const hAt = (q: N2) => texture(groundMap.reliefTexture, landUV(q)).level(float(0)).r;
    const hdx = hAt(p.add(vec2(RELIEF_E, 0))).sub(hAt(p.sub(vec2(RELIEF_E, 0))));
    const hdz = hAt(p.add(vec2(0, RELIEF_E))).sub(hAt(p.sub(vec2(0, RELIEF_E))));
    const nSmooth = vec3(hdx.negate(), RELIEF_E * 2, hdz.negate()).normalize();
    // Pela inclinação do próprio triângulo, a encosta forte trocava de normal de um triângulo para o outro, e a rocha (`rockK`) abria nela
    // cacos claros de beira reta. Onde o triângulo acompanha o mapa de alturas, a normal é a do mapa, por mais íngreme que seja.
    const lUp = smoothstep(0.35, 0.7, normalWorld.y).mul(smoothstep(0.0, 0.12, sum0));
    const follows = arteBuild.compiled ? max(lUp, smoothstep(0.6, 0.85, dot(normalWorld, nSmooth))) : lUp;
    nG = mix(normalWorld, nSmooth, U.land.mul(lHave).mul(follows)).normalize();
    if (arteBuild.compiled) flatY = nG.y;
    const lK = U.land.mul(lHave).mul(smoothstep(U.topSlope.x, U.topSlope.y, flatY));
    // Cada cultura tem a sua cor, e a do tema é só uma delas: onde a peça planta, a da lavoura é a do vértice.
    const crop = mix(U.landCol[2], vcol, smoothstep(0.1, 0.5, own.z));
    /** Cor média do terreno de um peso [prado, mata, plantação, vila] (normalizado: só a proporção conta). */
    const landMix = (s: N) => U.landCol[0].mul(s.x).add(U.landCol[1].mul(s.y)).add(crop.mul(s.z)).add(U.landCol[3].mul(s.w)).div(max(s.x.add(s.y).add(s.z).add(s.w), 0.001));
    // A parte do chão que é terreno (e não areia de beira de rio, estrada...) fica a do vértice; o campo só reparte os terrenos.
    sp = mix(sp0, lField.mul(min(sum0, 1)), lK);
    // Onde o terreno mudou, a cor é a do terreno que venceu, com a variação da peça (a razão entre a cor do vértice e a do peso dele) presa
    // a 12%. Somar a diferença entre as duas cores passava do ponto onde o vértice já trazia a passagem (o pé da árvore, a cunha entre
    // dois setores) e abria chapas vermelhas e verdes; trocar só a parte ganha deixava uma reta na divisa, porque o resto ficava na cor velha.
    const moved = abs(lField.sub(own)).dot(vec4(0.5)).min(1);
    const tone = clamp(vcol.div(max(landMix(own), vec3(0.01))), vec3(0.88), vec3(1.12));
    landed = mix(vcol, landMix(lField).mul(tone), smoothstep(0, 0.3, moved).mul(smoothstep(0.35, 0.9, sum0)).mul(lK));
    // Onde o campo não trocou o terreno, e no pé da saia, que perde peso (`SPLAT_WALL`), a cor acima segue a do vértice: na encosta, a de uma
    // saia acabava numa reta contra a da vizinha (mata contra vila). Ali ela puxa para a do terreno do campo, que só depende da posição.
    // A média do mapa do chão, no lugar dela, trazia a cor da rua e a da água para o talhão e para a margem.
    if (arteBuild.compiled) {
      // Ficam como estavam: a pilha (`U.land` em 0), que não está no mapa; a estrada e a areia (peso perto de zero); a paredinha que se afasta
      // do mapa de alturas (degrau, arrimo); e a lavoura, porque cada cultura tem a sua cor.
      const flank = U.land.mul(lHave).mul(follows).mul(smoothstep(0.15, 0.5, sum0)).mul(smoothstep(SLOPE_BLEND[1], SLOPE_BLEND[0], flatY)).mul(float(1).sub(smoothstep(0, 0.4, lField.z)));
      sp = mix(sp, lField.mul(min(sum0, 1)), flank);
      landed = mix(landed, landMix(lField), flank.mul(0.85));
      // Borda da lavoura: `shut` a prende na peça que planta, e a cor da cultura (a do vértice) acabava numa reta contra o prado ou contra
      // outra cultura. Aqui a cor sai do próprio mapa do chão, borrado: a média das duas, igual nos dois lados da emenda, sem a cor padrão
      // do tema. Ficam de fora a estrada (peso perto de zero; o pé da saia ainda tem 0,2), a vila (`share.w`), que manchava a rua, e o pé molhado (`dry`), onde a média traria a cor da água.
      const cUV = landUV(p.sub(nSmooth.xz.mul(CROP_UPHILL))), cCov = texture(groundMap.coverTexture, cUV).level(float(CROP_LOD)).r;
      const cCol = texture(groundMap.texture, cUV).level(float(CROP_LOD)).rgb.div(max(cCov, 0.02));
      const cRaw = texture(groundMap.landTexture, cUV).level(float(CROP_LOD));
      const cSum = cRaw.x.add(cRaw.y).add(cRaw.z).add(cRaw.w), share = cRaw.div(max(cSum, 0.02));
      const dry = smoothstep(0.55, 0.85, cSum.div(max(cCov, 0.02)));
      // Só na borda: no meio do talhão a média apagaria as faixas da lavanda e das tulipas. Entre dois talhões a passagem só abre onde a cor
      // média muda de um lado para o outro da emenda mais próxima (outra cultura).
      const cl = hexLocal(p), side = edgeOut(cl).out, cEdge = float(0.8660254).sub(dot(cl, side));
      const meanAt = (d: number) => { const u = landUV(p.add(side.mul(cEdge.add(d)))), c = texture(groundMap.coverTexture, u).level(float(CROP_SIDE_LOD)).r; return vec4(texture(groundMap.texture, u).level(float(CROP_SIDE_LOD)).rgb.div(max(c, 0.02)), smoothstep(0.4, 0.8, c)); };
      const mIn = meanAt(-0.45), mOut = meanAt(0.45), dif = abs(mIn.xyz.sub(mOut.xyz));
      const other = smoothstep(...CROP_OTHER, max(dif.x, max(dif.y, dif.z))).mul(mIn.w).mul(mOut.w).mul(float(1).sub(smoothstep(0.12, 0.32, cEdge)));
      const hereRaw = texture(groundMap.landTexture, landUV(p)).level(float(CROP_LOD));
      const here = hereRaw.z.div(max(hereRaw.x.add(hereRaw.y).add(hereRaw.z).add(hereRaw.w), 0.02));
      const rim = max(float(1).sub(smoothstep(0.8, 0.97, here)), other);
      const pass = smoothstep(0.05, 0.4, here).mul(rim).mul(float(1).sub(smoothstep(0.02, 0.2, share.w)));
      const passK = U.land.mul(lHave).mul(follows).mul(pass).mul(dry).mul(smoothstep(0.03, 0.15, sum0));
      landed = mix(landed, cCol, passK);
      sp = mix(sp, cRaw.div(max(cCov, 0.02)), passK);
      rowsIn = mix(float(1), smoothstep(0.5, 0.85, share.z), passK);
    }
  }
  if (!land) {
    // Encostas no Clássico e nos outros modos: normal suave do mapa de alturas, só no topo, sem inclinação forte (os paredões dos platôs ficam com a normal do triângulo).
    const uv = (q: N2) => q.div(GROUND_EXTENT * 2).add(0.5);
    const have = step(0.5, texture(groundMap.coverTexture, uv(p)).level(float(0)).r);
    const hAt = (q: N2) => texture(groundMap.reliefTexture, uv(q)).level(float(0)).r;
    const hdx = hAt(p.add(vec2(RELIEF_E, 0))).sub(hAt(p.sub(vec2(RELIEF_E, 0))));
    const hdz = hAt(p.add(vec2(0, RELIEF_E))).sub(hAt(p.sub(vec2(0, RELIEF_E))));
    const nS = vec3(hdx.negate(), RELIEF_E * 2, hdz.negate()).normalize();
    const grad = hdx.mul(hdx).add(hdz.mul(hdz)).sqrt().div(RELIEF_E * 2);
    const sumN = sp0.x.add(sp0.y).add(sp0.z).add(sp0.w);
    nG = mix(normalWorld, nS, U.hillN.mul(have).mul(smoothstep(0.35, 0.7, normalWorld.y)).mul(smoothstep(0.0, 0.12, sumN)).mul(float(1).sub(smoothstep(0.6, 1.0, grad)))).normalize();
  }
  const blot = texture(noiseTex, p.div(2.6)).g;
  const blot2 = texture(noiseTex, p.div(1.1).add(vec2(0.31, 0.77))).r;
  const fine = texture(noiseTex, p.mul(0.85)).b;
  const grain = texture(noiseTex, p.mul(2.9).add(vec2(0.5, 0.2))).b;
  // Fatores multiplicativos por terreno (preservam a cor do tema).
  const warm = vec3(1.07, 1.03, 0.86);
  const cool = vec3(0.9, 0.97, 1.04);
  // Manchas de escala grande (~12 unidades): oliva e limão atravessando várias peças.
  const big = texture(noiseTex, p.div(12).add(vec2(0.13, 0.41))).g;
  const patch = mix(vec3(0.9, 0.93, 0.84), vec3(1.1, 1.08, 0.94), big).mul(big.sub(0.5).mul(0.5).add(1));
  const grass = mix(cool, warm, blot).mul(patch).mul(blot2.mul(0.18).add(0.86)).mul(fine.sub(0.5).mul(0.14).add(1));
  const litter = smoothstep(0.62, 0.8, grain);
  const forest = mix(vec3(0.74, 0.8, 0.74), vec3(0.98, 0.96, 0.9), blot.mul(0.7).add(blot2.mul(0.3))).mul(mix(vec3(1), vec3(1.25, 1.02, 0.7), litter.mul(0.55)));
  // Endurece os pesos com ruído para a fronteira entre terrenos virar lóbulos: o pincel da
  // plantação e a terra da vila invadem o vizinho aos pedaços, e a soma é preservada.
  const wn = texture(noiseTex, p.div(1.7).add(vec2(0.13, 0.41))).g.sub(0.5).mul(0.45);
  const hard: N = smoothstep(float(0.2), float(0.8), sp.add(wn));
  const sw = hard.mul(sp.x.add(sp.y).add(sp.z).add(sp.w).div(hard.x.add(hard.y).add(hard.z).add(hard.w).max(0.001)));
  // Plantação pintada: traços longos de pincel, e o tom passa do rosado ao dourado de um traço para outro (os campos do Dorfromantik).
  // O traço ondula devagar pelo mapa: o ponto é empurrado pelo ruído e o rumo é um só. Girar o plano por um ângulo que muda de lugar
  // para lugar apertava os traços quanto mais longe do centro do mapa, e o campo lia como veio de madeira.
  const sway = texture(noiseTex, p.div(9));
  const bent = p.add(vec2(sway.a, sway.r).sub(0.5).mul(0.4));
  const rot = vec2(bent.x.mul(0.83).add(bent.y.mul(0.56)), bent.y.mul(0.83).sub(bent.x.mul(0.56)));
  // Só onde a lavoura pesa (`sw.z`).
  const field: N3 = readWhen(sw.z, brushTex, rot.mul(vec2(0.35, 1.4)), (stroke) => vec3(stroke.r.sub(0.5).mul(0.36).mul(U.handmade).add(1)).mul(mix(vec3(1.07, 0.93, 0.96), vec3(1.06, 1.04, 0.84), stroke.b)), vec3(1));
  // Fileiras da lavoura (`Theme.fieldRows`) no lugar das pinceladas, que giravam com o ruído e liam como veio de madeira. O alfa traz a
  // distância através das fileiras da peça: leira clara, sulco escuro e, a cada quatro, um eito de outro tom, que ainda se lê quando a
  // fileira não cabe mais em pixels.
  // Alfa cheio = peça sem fileiras (sem lavoura).
  const rowsOn = step(0.001, U.fieldRows.x).mul(step(vertexColor().a, 0.97)).mul(rowsIn);
  const tilled = Fn(() => {
    const tone = field.toVar();
    If(U.fieldRows.x.greaterThan(0), () => {
      const u = vertexColor().a.sub(0.5).mul(ROW_SPAN).div(U.fieldRows.y).add(texture(noiseTex, p.mul(0.8).add(vec2(0.07, 0.59))).a.sub(0.5).mul(0.3));
      const crisp = float(1).sub(smoothstep(0.25, 0.6, fwidth(u)));
      const ridge = cos(u.mul(Math.PI * 2)).mul(0.5).add(0.5);
      const lane = u.div(4).add(0.5), at = fract(lane), aa = fwidth(lane).max(0.02);
      const step01 = smoothstep(float(0.5).sub(aa), float(0.5).add(aa), abs(at.sub(0.5)).mul(2));
      const rows = mix(vec3(0.62, 0.58, 0.6), vec3(1.2, 1.18, 1.1), mix(float(0.62), ridge, crisp));
      // Na encosta íngreme (Relevo) a fileira viraria listra em pé.
      const flat = smoothstep(0.68, 0.86, flatY);
      tone.assign(mix(tone, mix(vec3(1), rows, U.fieldRows.x).mul(mix(1, mix(float(0.9), float(1.08), step01), U.fieldRows.x)), rowsOn.mul(flat)));
    });
    return tone;
  })();
  const pebble = smoothstep(0.7, 0.86, grain);
  // Calçamento (U.pave): pedras em fiadas desencontradas (~0,07 de lado), cada uma com o seu tom e um rejunte escuro; some ao
  // longe (cintilaria) e falha em manchas largas (terra batida entre os trechos calçados).
  const cq = p.mul(vec2(13, 17));
  const crow = floor(cq.y);
  const ccol = floor(cq.x.add(crow.mul(0.5)));
  const cf = vec2(fract(cq.x.add(crow.mul(0.5))), fract(cq.y));
  const cEdge = min(min(cf.x, float(1).sub(cf.x)).mul(1.3), min(cf.y, float(1).sub(cf.y)));
  const cStone = smoothstep(0.04, 0.2, cEdge);
  const cTone = hash(signed(ccol).add(signed(crow).mul(2053))).sub(0.5).mul(0.22).add(1);
  const paved = U.pave.mul(smoothstep(0.3, 0.5, blot.add(blot2.mul(0.4)))).mul(smoothstep(18, 8, length(cameraPosition.sub(positionWorld))));
  const cobble = mix(vec3(0.74, 0.71, 0.67), vec3(1.05, 1.03, 0.99).mul(cTone), cStone);
  const villageOld = vec3(blot.mul(0.2).add(0.88)).mul(mix(vec3(1), vec3(1.16, 1.12, 1.06), pebble.mul(0.6))).mul(mix(vec3(1), cobble, paved));
  // Vila habitada (`U.vilaChao`): tudo por posição de mundo, então passa pelas emendas. As manchas têm de 0,3 a 0,8 de largura e se
  // leem na vista de jogo; o miúdo (pedra, leira) só entra quando cabe em pixels, senão cintila. A cor do vértice é a da terra da
  // vila (`landCol[3]`), então cada material entra como razão sobre ela e a variação da peça continua.
  // Só dentro da vila (fora dela o chão não paga as leituras de ruído) e só com a chave ligada.
  // Ruas e passeios ficam livres (peso 0,99 só de vila, a mesma marca da costura de cor).
  const lane = abs(sp0.w.sub(0.99)).add(sp0.x).add(sp0.y).add(sp0.z).lessThan(0.00002);
  // Devolve (fator de cor, quanto da neve sai dali: a vila pisada).
  const village = Fn(() => {
    const v = vec4(villageOld, 0).toVar();
    // Fora do `If`: `lane` também é lida na costura de cor, e um nó calculado primeiro dentro do ramo não vale fora dele.
    const offLane = select(lane, float(0), float(1)).toVar();
    // A parede da falésia tem peso de vila na marca dela e não paga o ramo.
    If(U.vilaChao.greaterThan(0.5).and(sp.w.greaterThan(0.02)).and(sp0.x.add(sp0.w).lessThan(1.5)), () => {
      const vg = max(U.landCol[3], vec3(0.02));
      const px = length(fwidth(p));
      const vWarp = vec2(texture(noiseTex, p.mul(0.9).add(vec2(0.19, 0.53))).r, texture(noiseTex, p.mul(0.9).add(vec2(0.63, 0.07))).r).sub(0.5).mul(0.12);
      const vq = p.add(vWarp);
      const soft = (v: N, at: N | number) => {
        const w = fwidth(v).max(0.018);
        return smoothstep(float(at).sub(w), float(at).add(w), v);
      };
      // Perto da orla (o peso da vila já cedendo ao vizinho) os quintais são mais fartos.
      const orla = float(1).sub(smoothstep(0.6, 0.98, sp.w));
      const nYard = texture(noiseTex, vq.div(4.3).add(vec2(0.07, 0.83))).g;
      const yardV = nYard.add(orla.mul(0.16)).add(U.vilaCover);
      const yardK = soft(yardV, 0.57).mul(offLane);
      // Beirada do quintal (sebe baixa, mureta): um fio mais escuro que separa a mancha da terra em volta.
      const yardRim = yardK.sub(soft(yardV, 0.6)).max(0);
      const nPave = texture(noiseTex, vq.div(2.9).add(vec2(0.57, 0.29))).r;
      const paveK = soft(nPave, 0.55).mul(float(1).sub(yardK)).mul(offLane);
      // Caminhos de terra batida: isolinhas de um ruído largo, mais claras que o chão (ou na cor do tema, e então mais largos).
      const nPath = abs(texture(noiseTex, vq.div(5.2).add(vec2(0.83, 0.41))).g.sub(0.5));
      const pathAA = px.mul(0.45).add(0.006);
      const pathK = float(1).sub(smoothstep(float(0.012), float(0.045).add(U.vilaPath.w.mul(0.02)).add(pathAA), nPath)).mul(offLane);
      const tuft = texture(noiseTex, p.mul(1.7).add(vec2(0.4, 0.9))).b.sub(0.5);
      // Horta: canteiros em grade do mundo girada em parte dos quintais, com moldura de grama. A leira que dobra de largura com a
      // distância é que se lê no zoom de jogo. O canteiro é de enxada: beira torta (`vq`), cantos redondos, tamanho próprio e tom
      // perto do quintal. Reto e com terra quase preta ele lia como retângulo duro pintado no chão.
      const bq = vec2(vq.x.mul(0.921).add(vq.y.mul(0.389)), vq.y.mul(0.921).sub(vq.x.mul(0.389))).div(vec2(0.52, 0.42));
      const cell = floor(bq);
      const pick = hash(signed(cell.x).add(signed(cell.y).mul(613)).add(911));
      const bf = fract(bq);
      const half = vec2(0.215, 0.165).mul(hash(pick.mul(731)).mul(0.26).add(0.74));
      const corner = max(abs(bf.sub(0.5)).mul(vec2(0.52, 0.42)).sub(half).add(0.09), vec2(0));
      const plot = float(1).sub(smoothstep(float(0.07).sub(px.mul(0.6)), float(0.1).add(px.mul(0.6)), length(corner).add(tuft.mul(0.05))));
      const hortaK = plot.mul(step(pick, 0.55)).mul(soft(yardV, 0.47)).mul(offLane).mul(float(1).sub(pathK)).mul(U.vilaBeds);
      // Três leiras atravessam o canteiro de perto; de longe, uma faixa verde entre duas de terra (período do canteiro).
      const across = mix(bf.x, bf.y, step(pick, 0.2));
      const rows = (n: number) => smoothstep(-0.3, 0.3, sin(across.mul(n).add(0.25).mul(Math.PI * 2)).negate());
      const leira = mix(rows(3), smoothstep(0.22, 0.32, across).sub(smoothstep(0.68, 0.78, across)), smoothstep(0.014, 0.022, px));
      // Só vira a média quando nem a faixa larga cabe em pixels.
      const leiraK = mix(leira, float(0.5), smoothstep(0.06, 0.1, px));
      // O quintal e a horta secam junto com o prado na estação própria do tema (`Theme.seasonLook`).
      const yardC = mix(U.yard, U.seasonGround.xyz, U.seasonGround.w);
      const lawnC = yardC.mul(tuft.mul(U.vilaTuft).add(1));
      const bedC = mix(mix(U.cliffSoil.mul(0.8), yardC, 0.25), yardC.mul(vec3(1.18, 1.26, 0.92)), leiraK);
      // Calçamento na cor do tema: a terra da vila puxada para a rocha dele, um tom abaixo; a pedra só de perto.
      const stoneNear = float(1).sub(smoothstep(0.006, 0.014, px));
      const paveC = mix(mix(vg, U.rockColor, 0.35).mul(0.94), U.vilaPave.xyz, U.vilaPave.w).mul(mix(vec3(1), cobble, stoneNear.mul(0.85)));
      const packed = mix(mix(vg, vec3(1), 0.2), U.vilaPath.xyz, U.vilaPath.w);
      const speck = vec3(blot.mul(0.14).add(0.9)).mul(mix(vec3(1), vec3(1.1, 1.08, 1.04), pebble.mul(0.35)));
      let lived: N = speck;
      lived = mix(lived, speck.mul(U.vilaBase.xyz.div(vg)), U.vilaBase.w.mul(offLane));
      lived = mix(lived, paveC.div(vg), paveK.mul(0.7));
      lived = mix(lived, packed.div(vg), pathK.mul(float(1).sub(yardK)).mul(mix(float(0.55), float(0.85), U.vilaPath.w)));
      lived = mix(lived, lawnC.div(vg).mul(float(1).sub(yardRim.mul(0.28))), yardK.mul(0.94));
      lived = mix(lived, bedC.div(vg), hortaK);
      // Junto das casas (a sombra de contato delas no mapa do chão): folhas caídas, ou terra e palha à porta, na cor do tema.
      const house = texture(groundMap.shadeTexture, p.div(GROUND_EXTENT * 2).add(0.5)).r.mul(U.seam);
      // Terra e palha se misturam ao quintal aos poucos; só a folha caída tem beira dura. Com ela, a grama dos Alpes lia de perto como camuflagem.
      const litterW = mix(float(0.45), float(0.07), U.vilaLeaves);
      const litterK = smoothstep(0.015, 0.16, house).mul(smoothstep(litterW.negate(), litterW, tuft.add(blot2.sub(0.5).mul(0.3)))).mul(U.vilaLitter).mul(offLane).mul(float(1).sub(U.night.mul(0.6)));
      // Folha caída (`leaves`): uma por casinha de grade, fora do centro e em três tons. Em mancha, o ocre e o ferrugem liam de perto como
      // camuflagem e de longe como confete entre os telhados. Quando a folha não cabe em pixels fica só a média dela, rala.
      const fallen = mix(lived, mix(U.vilaLitterA, U.vilaLitterB, smoothstep(0.42, 0.58, nPave)).div(vg), litterK).toVar();
      const bare = lived.toVar(), leafy = litterK.mul(0.75).add(yardK.mul(0.14)).toVar(), pxV = px.toVar(), warpV = vWarp.toVar();
      If(U.vilaLeaves.greaterThan(0.5), () => {
        const fq = p.add(warpV.mul(0.5)).mul(34);
        const fc = floor(fq);
        const f1 = hash(signed(fc.x).add(signed(fc.y).mul(1031))), f2 = hash(f1.mul(9973).add(5)), f3 = hash(f2.mul(9689).add(11));
        const fd = fract(fq).sub(vec2(f1, f2).mul(0.44).add(0.28));
        const fr = vec2(fd.x.add(fd.y.mul(f3.sub(0.5))), fd.y.sub(fd.x.mul(f3.sub(0.5)))).mul(vec2(1, 1.55));
        const leaf = float(1).sub(smoothstep(0.2, 0.28, length(fr))).mul(step(f3, leafy));
        const leafC = mix(U.vilaLitterA, U.vilaLitterB, smoothstep(0.35, 0.75, f1)).mul(f2.mul(0.35).add(0.82));
        const afar = mix(bare, mix(U.vilaLitterA, U.vilaLitterB, 0.4).div(vg), leafy.mul(0.34));
        fallen.assign(mix(afar, mix(bare, leafC.div(vg), leaf.mul(0.92)), float(1).sub(smoothstep(0.007, 0.016, pxV))));
      });
      lived = fallen;
      // Na neve, a própria rua é o caminho pisado: a cor dela puxa para a dos caminhos.
      const street = float(1).sub(offLane).mul(U.vilaTread);
      lived = mix(lived, lived.mul(U.vilaPath.xyz.div(vg)), street.mul(U.vilaPath.w));
      // Onde a neve sai: nos caminhos, nas ruas, à porta e, pela metade, no chão entre os quintais; o quintal fica fofo.
      const trod = max(max(pathK, litterK), max(float(0.55), paveK.mul(0.7))).mul(float(1).sub(yardK));
      v.assign(vec4(lived.mul(mix(vec3(1), cobble, paved)), U.vilaTread.mul(max(trod, street))));
    });
    return v;
  })();
  const rest = float(1).sub(sp.x.add(sp.y).add(sp.z).add(sp.w)).max(0);
  // Terra e cascalho na via de terra (`U.roadGrit`), pela marca do piso, que esmaece com a beira: manchas de barro e pedriscos claros.
  const gritK = smoothstep(0.0002, 0.0009, sp0.w).mul(U.roadGrit);
  const gritty = mix(vec3(0.8, 0.77, 0.74), vec3(1.14, 1.13, 1.1), blot2.mul(0.55).add(fine.mul(0.45))).mul(mix(vec3(1), vec3(1.35, 1.36, 1.38), smoothstep(0.66, 0.78, grain)));
  const plain = mix(vec3(texture(noiseTex, p.div(3.5)).g.mul(0.2).add(0.9)), gritty, gritK);
  const t2 = texture(waterTex, p.mul(2.3).add(vec2(0.17, 0.43)));
  const t3 = texture(waterTex, p.mul(6.4).add(vec2(0.61, 0.29)));
  // O micro-relevo só se lê quando cabe em vários pixels; no panorama prevalecem a cor e a encosta larga.
  const micro = smoothstep(20, 7, length(cameraPosition.sub(positionWorld)))
    .mul(float(1).sub(smoothstep(0.018, 0.065, length(fwidth(p)))));
  const roughPatch = smoothstep(0.52, 0.76, blot2).mul(0.65).add(0.35);
  const wGrass = sp.x.add(sp.y.mul(0.9));
  const detail = grass.mul(sw.x).add(forest.mul(sw.y)).add(tilled.mul(sw.z)).add(village.xyz.mul(sw.w)).add(plain.mul(rest));
  // Topo × lateral (normal plana de cada triângulo).
  // Encosta de colina é topo, com a relva e a costura dela: com o corte em 0,55 a 0,9, cada quadrado mais inclinado da malha (30 a 50
  // graus) virava uma chapa escura e lisa no meio do prado. Lateral é só o arrimo e o barranco quase em pé.
  const top = smoothstep(U.topSlope.x, U.topSlope.y, nG.y);
  // Rajada no chão: manchas largas de luz que correm no rumo do vento (como as ondas que dobram o trigo), em prado,
  // mata e plantação. A média fica em 1 e `U.gust` a escala; no pó do mapa (vila) e na lateral não entra.
  // Devagar, como sombra de nuvem alta: as manchas largas a ~0,5 unidade por segundo (um quarto de peça) e as miúdas a ~0,3.
  const drift = U.windDrift;
  const gA = texture(noiseTex, p.mul(WIND_FREQ.gust).sub(drift.mul(GUST_WIDE))).g;
  const gB = texture(noiseTex, p.mul(0.19).add(vec2(0.37, 0.12)).sub(drift.mul(GUST_FINE))).r;
  const gustField = gA.mul(0.65).add(gB.mul(0.35)).sub(0.5);
  const gustAmt = sw.x.add(sw.y.mul(0.7)).add(sw.z).min(1).mul(top).mul(U.gust.min(2));
  const gustTone = mix(vec3(0.96, 0.98, 1.04), vec3(1.06, 1.04, 0.93), gustField.mul(2.2).add(0.5).clamp(0, 1));
  const gusted = mix(vec3(1), gustTone, gustAmt.mul(1.0)).mul(gustField.mul(gustAmt).mul(1.5).add(1));
  // Folhas caídas (`SeasonLook.fallen`): (cor, quanto cobre). Duas grades de casinhas viradas uma contra a outra, uma folha em cada, para se
  // sobreporem; quando a folha não cabe em pixels fica a média delas. A terceira grade, rala, corre com o vento e só aparece na rajada.
  const fallen: N | null = livingSoil ? Fn(() => {
    const out = vec4(0).toVar();
    If(U.fallenA.w.greaterThan(0.001), () => {
      const px = length(fwidth(p)).toVar();
      const heap = smoothstep(0.32, 0.62, blot2.mul(0.6).add(grain.mul(0.4)));
      const dense = sw.y.mul(heap.mul(0.55).add(0.4)).add(sw.x.mul(smoothstep(0.5, 0.8, blot2)).mul(0.2)).mul(U.fallenA.w).min(1).toVar();
      const near = float(1).sub(smoothstep(0.007, 0.018, px)).toVar();
      // Lida aqui, e não no ramo de perto: ele muda de um pixel para o outro, e ali a textura escolheria o mip errado.
      const gust = smoothstep(0.03, 0.14, gustField).mul(U.fallenA.w).toVar();
      out.assign(vec4(mix(U.fallenA.xyz, U.fallenB.xyz, blot.mul(0.6).add(0.15)), dense.mul(mix(float(0.62), float(0.26), near))));
      const lay = (q0: N, seed: number, share: N, spin: N): { body: N; tone: N } => {
        const c: N = floor(q0);
        const h1 = hash(signed(c.x).add(signed(c.y).mul(1031)).add(seed)), h2 = hash(h1.mul(9973).add(5)), h3 = hash(h2.mul(9689).add(11));
        const d: N = fract(q0).sub(vec2(h1, h2).mul(0.4).add(0.3)), a = h3.mul(6.283).add(spin);
        const l: N = vec2(d.x.mul(cos(a)).add(d.y.mul(sin(a))), d.y.mul(cos(a)).sub(d.x.mul(sin(a))));
        // Mais larga no meio e pontuda nas duas pontas, com a nervura clara.
        const body = float(1).sub(smoothstep(0.86, 1.06, abs(l.x).div(0.36).add(l.y.mul(l.y).div(0.04)))).mul(step(hash(h3.mul(9341).add(3)), share));
        const tone = mix(U.fallenA.xyz, U.fallenB.xyz, smoothstep(0.25, 0.75, h1)).mul(h2.mul(0.45).add(0.75)).mul(smoothstep(0.05, 0, abs(l.y)).mul(0.2).add(0.94));
        return { body, tone };
      };
      If(near.greaterThan(0.001), () => {
        const add = (leaf: { body: N; tone: N }, k: N) => {
          const cover = leaf.body.mul(k).toVar();
          out.assign(vec4(mix(out.xyz, leaf.tone, cover), max(out.w, cover)));
        };
        add(lay(p.mul(31), 0, dense.mul(0.9), float(0)), near.mul(0.88));
        add(lay(vec2(p.x.mul(0.8).add(p.y.mul(0.6)), p.y.mul(0.8).sub(p.x.mul(0.6))).mul(27).add(7.3), 77, dense.mul(0.8), float(0)), near);
        add(lay(p.sub(drift.mul(0.14)).mul(21), 191, float(0.03), U.time.mul(1.1)), near.mul(gust));
      });
    });
    return out;
  })() : null;
  // Areia que corre rente ao chão, em fiapos no rumo do vento, dentro da rajada. O ruído é esticado no rumo médio do vento (`windAngle`), que
  // é fixo: esticado no rumo de cada instante, o desenho giraria em volta da origem e varreria o mapa. Quem anda é o ponto lido.
  const running: N | null = tracks ? Fn(() => {
    // Escrita aqui fora: a luz da rajada (`gusted`), montada depois, lê a mesma conta também onde não há areia correndo (invariante 9).
    const out = float(0).toVar(), blow = gustField.toVar();
    If(U.sandRun.w.greaterThan(0.001), () => {
      const at = p.sub(drift.mul(0.5)).toVar(), along = at.x.mul(0.796).add(at.y.mul(0.605)), side = at.y.mul(0.796).sub(at.x.mul(0.605)).add(gB.mul(0.5));
      const wisp = texture(noiseTex, vec2(along.mul(0.31), side.mul(1.9))).g.mul(0.6).add(texture(noiseTex, vec2(along.mul(0.67).add(0.37), side.mul(4.3))).g.mul(0.4));
      const open = rest.add(sw.w.mul(0.8)).min(1);
      out.assign(smoothstep(0.5, 0.68, wisp).mul(smoothstep(-0.06, 0.08, blow)).mul(open).mul(top).mul(U.sandRun.w));
    });
    return out;
  })() : null;
  const sideP = positionWorld.x.add(positionWorld.z);
  // Só na lateral: no topo, que é quase tudo o que se vê, as duas leituras valeriam zero.
  const side = float(1).sub(top);
  const strata = readWhen(side, noiseTex, vec2(sideP.mul(0.9), positionWorld.y.mul(7)), (t) => t.g, float(0.5));
  const stones = smoothstep(0.66, 0.8, readWhen(side, noiseTex, vec2(sideP.mul(3.1), positionWorld.y.mul(9)), (t) => t.b, float(0.5)));
  const sideF = vec3(strata.mul(0.32).add(0.8)).mul(mix(vec3(1), vec3(1.22, 1.18, 1.1), stones.mul(0.8)));
  // Costura de cor com a peça vizinha, só no topo (a lateral fica com a cor do vértice).
  const seam = seamAt();
  // Na terra contínua a divisa entre peças é do campo (acima), e a costura do hexágono (que supõe a grade sem deslocamento) fica de fora.
  // Na via que atravessa a divisa, a média do terreno apagava a trilha dos dois lados.
  // O peso 0,99 só de vila vem da faixa de rua. A tolerância inclui a quantização de 16 bits.
  // O piso das estradas traz a sua marca (`PAVED`, 0,001 só de vila), pequena demais para contar como terreno.
  const via = abs(sp0.w.sub(0.001)).add(sp0.x).add(sp0.y).add(sp0.z).lessThan(0.00002);
  // Do lado da lavoura a passagem de cor é curta, seja qual for a vizinha: o campo termina como talhão, e não como mancha borrada.
  const seamK = mix(seam.a, smoothstep(0.55, 1, seam.a), rowsOn.mul(sp.z.mul(1.7).min(1)));
  const blend = seamK.mul(top).mul(select(lane.or(via), 0.18, 1));
  // Tijolo em espinha de peixe, 2 por 1, a 45 graus da via, com uma fiada em pé de cada lado: cada peça com o seu tom, areia nas juntas e capim que
  // entra pela beira. De longe o desenho vira a média dele (cintilaria) e ficam as manchas e as fiadas de borda.
  const bricks = Fn(() => {
    const at = vec2(spRaw.x, spRaw.w).div(0.7).sub(0.5).mul(2).div(BRICK_W).toVar(), near = spRaw.z.sub(0.9).mul(10).toVar();
    const px = fwidth(at).toVar(), wide = blot2.toVar(), grit = fine.toVar(), speck = grain.toVar(), out = vec3(vcol).toVar();
    If(isLaid, () => {
      const q = vec2(at.x.add(at.y), at.y.sub(at.x)).mul(Math.SQRT1_2), c = floor(q), f = fract(q), m = mod(c.x.sub(c.y), 4);
      const lying = step(m, 1.5), second = select(lying.greaterThan(0.5), step(0.5, m), step(m, 2.5));
      const long = mix(f.y, f.x, lying).add(second), short = mix(f.x, f.y, lying);
      const id = c.sub(mix(vec2(0, 1), vec2(1, 0), lying).mul(second));
      const kerb = step(KERB, near), stand = select(kerb.greaterThan(0.5), floor(at.y), float(0)), fk = fract(at.y);
      const kerbAt = near.sub(KERB).mul(0.1055 / BRICK_W);
      const edge = mix(min(min(short, float(1).sub(short)), min(long, float(2).sub(long))), min(min(fk, float(1).sub(fk)), kerbAt), kerb);
      const aa = max(px.x, px.y), body = smoothstep(0.03, aa.mul(0.8).add(0.12), edge);
      const seed = mix(signed(id.x).add(signed(id.y).mul(613)), signed(stand).add(7001), kerb);
      const t1 = hash(seed), t2 = hash(seed.add(3571));
      const sharp = float(1).sub(smoothstep(0.3, 0.85, aa));
      const tone = mix(vcol, U.roadAlt, mix(float(0.42), smoothstep(0.25, 0.95, t1), sharp)).mul(mix(float(1), t2.mul(0.36).add(0.84), sharp));
      const clay = tone.mul(wide.mul(0.3).add(0.86)).mul(mix(float(1), float(0.74), kerb));
      out.assign(mix(clay, mix(U.roadJoint, clay, body), mix(float(0.22), float(1), sharp)));
      out.assign(mix(out, U.landCol[0].mul(0.72), smoothstep(0.79, 0.92, near.mul(0.62).add(grit.mul(0.28)).add(speck.mul(0.16))).mul(0.85)));
    });
    return out;
  })();
  const base0 = land ? mix(mix(landed, bricks, laidK), seam.rgb, blend.mul(float(1).sub(U.land))) : mix(bricks, seam.rgb, blend);
  // Várzea: o prado e a plantação perto da água puxam para a cor fértil do tema (mapa de distância ao rio).
  // A plantação conta por inteiro já com 1/4 do peso: a célula da lavoura leva 0,6 e o bisel dela 0,25 (`tileBuilder`), e com o
  // peso cru o bisel ficava menos fértil que o chão em volta e desenhava um contorno claro em cada célula (lóbulos com borda).
  // Só nos temas de várzea (`U.flood`).
  const riverD = whenOn(U.flood, () => texture(riverMap.texture, positionWorld.xz.div(GROUND_EXTENT * 2).add(0.5)).r.mul(RIVER_DMAX), float(RIVER_DMAX));
  const nearRiver = float(1).sub(smoothstep(U.floodReach.mul(0.3), U.floodReach, riverD));
  const fertile = nearRiver.mul(U.flood).mul(sp.x.mul(1.4).add(sp.z.mul(4)).min(1)).mul(mix(float(1), U.floodField, sp.z.mul(4).min(1))).mul(top).mul(0.92);
  // Campo em faixas (`Theme.tulipFields`): a coordenada do canteiro fica fora do `If` porque a neve, mais abaixo, também a lê.
  // A pilha projeta a peça local nas fileiras da casa-alvo, mesmo durante o giro.
  const tulipPreview = positionGeometry.xz.dot(U.tulipPreview.xy).add(U.tulipPreview.z);
  const rows = mix(tulipPreview, p.dot(vec2(TULIP_AXIS_X, TULIP_AXIS_Z)), U.seam).div(TULIP_PITCH);
  const within = fract(rows).sub(0.5);
  // As cinco fileiras de um canteiro ficam no meio da faixa, separadas do canteiro vizinho por um corredor de terra.
  const bed = float(1).sub(smoothstep(0.373, 0.450, abs(within)));
  // O alfa leva a floração (0 a `TULIP_TOP`) ou marca a peça de lavoura mista fora das faixas (`TULIP_OFF`, `groundMesh.ts`).
  const tulipA = vertexColor().a;
  const offBand = step((TULIP_TOP + TULIP_OFF) / 2, tulipA).mul(step(tulipA, (TULIP_OFF + 1) / 2));
  // Perto de um terreno que não é lavoura, a pintura das fileiras acaba numa beira gasta: cheia até a divisa, ela desenhava a reta do
  // hexágono (a lavanda contra o prado). A parte de lavoura do chão em volta sai do mapa, borrada e igual nos dois lados da emenda, então
  // entre dois campos, e na costa do mar, nada muda; na margem do rio ela também se gasta. No campo contínuo quem faz isso é o `rowsIn`.
  const worn = land ? float(0) : whenOn(step(0.5, U.tulipField).mul(U.seam), () => {
    const c = texture(groundMap.coverTexture, p.div(GROUND_EXTENT * 2).add(0.5)).level(float(SEAM_LOD)).rg;
    return smoothstep(0.14, 0.5, float(1).sub(c.y.div(max(c.x, 0.02))).add(texture(noiseTex, p.mul(1.7)).level(float(0)).g.sub(0.5).mul(0.35))).mul(step(0.02, c.x));
  }, float(0));
  const cultivated = smoothstep(0.36, 0.78, sp.z.sub(sp.w.mul(0.21))).mul(smoothstep(0.68, 0.86, flatY)).mul(float(1).sub(offBand)).mul(step(0.5, U.tulipField)).mul(float(1).sub(worn));
  // Em repouso (a palha do inverno), a neve cobre os corredores e só polvilha o alto dos canteiros.
  const bedRest = U.bandRest.w.mul(cultivated).mul(bed);
  // --- Arrozal alagado no campo grande (U.paddyField, Theme.paddyFields): na peça marcada pelo alfa da cor (`PADDY_A`), o chão da
  // lavoura vira água rasa com taipas finas numa grade do mundo, então os talhões se emendam de peça em peça, sem corredor de prado.
  // Tudo dentro de um ramo uniforme: nos outros temas (`U.paddyField` = 0) o chão não paga as leituras do ruído nem a grade.
  // `pad` = (força da água e da taipa, taipa, tom do talhão).
  const pad = Fn(() => {
    const r = vec3(0).toVar();
    If(U.paddyField.greaterThan(0), () => {
      const padA = vertexColor().a;
      // Só nas células da lavoura (`lavouraCells`): o miolo delas leva peso de plantação 0,6 e nada dos outros (`spIn` no `tileBuilder`),
      // a beira 0,25 e o resto do setor, 1. Pelos pesos do vértice (`sp0`), que o campo contínuo não troca: a água acaba no contorno
      // arredondado do campo, e não na reta do hexágono.
      const padCell = smoothstep(0.3, 0.55, sp0.z).mul(float(1).sub(smoothstep(0.75, 0.9, sp0.x.add(sp0.y).add(sp0.z).add(sp0.w))));
      const padK = U.paddyField.mul(step(PADDY_A - 0.03, padA)).mul(step(padA, PADDY_A + 0.03)).mul(padCell).mul(smoothstep(0.68, 0.86, flatY));
      // A grade gira `PADDY_TURN` e ondula pelo ruído (a taipa segue o terreno, não a régua); cada faixa tem o seu comprimento de talhão.
      const pw = p.add(vec2(texture(noiseTex, p.mul(0.37)).a, texture(noiseTex, p.mul(0.37).add(vec2(0.41, 0.17))).a).sub(0.5).mul(0.09));
      const pu = pw.dot(vec2(Math.cos(PADDY_TURN), Math.sin(PADDY_TURN))).div(U.paddyPitch);
      const pRow = floor(pu);
      const pLen = hash(signed(pRow).add(31)).mul(0.9).add(0.9);
      const pv = pw.dot(vec2(-Math.sin(PADDY_TURN), Math.cos(PADDY_TURN))).div(U.paddyPitch.mul(pLen)).add(hash(signed(pRow).add(4099)));
      const pCol = floor(pv);
      const padD = min(min(fract(pu), float(1).sub(fract(pu))), min(fract(pv), float(1).sub(fract(pv))).mul(pLen)).mul(U.paddyPitch);
      const padAA = fwidth(padD).mul(0.8).max(0.0008);
      // No patamar da encosta (`Theme.paddyFields.steps`, a marca 0,68 no peso) a taipa é da geometria: a grade do plano sai.
      const padBund = float(1).sub(smoothstep(float(PADDY_BUND).sub(padAA), float(PADDY_BUND).add(padAA), padD)).mul(float(1).sub(smoothstep(0.615, 0.65, sp0.z)));
      // Cada talhão com o seu tom, um mais claro, outro de lama. O smoke reconhece o shader do chão pelo 7919 (`watchGroundShader`).
      const padTone = hash(signed(pRow).mul(613).add(signed(pCol)).add(7919));
      r.assign(vec3(padK, padBund, padTone));
    });
    return r;
  })();
  const padK = pad.x, padBund = pad.y, padTone = pad.z;
  // --- Lago congelado no campo grande (U.iceField, Theme.iceFields): na peça marcada pelo mesmo alfa do arrozal (`PADDY_A`; o tema
  // tem um ou outro), o chão da lavoura vira gelo, tudo pelo ruído do MUNDO (a divisa de peça não aparece): manchas largas de gelo
  // limpo e escuro e de gelo leitoso, rachaduras finas que somem de longe e línguas de neve soprada no rumo do vento. Sem lâmina:
  // nada flutua sobre o chão curvo. Ramo uniforme, como o do arrozal. `iceV` = (força do gelo, neve soprada, gelo limpo, rachadura).
  // Neve soprada: línguas compridas no rumo do vento, de borda nítida (o ruído esticado num eixo girado), quebradas na ponta.
  const iceTongue = (q: N2): N => {
    const w = vec2(q.x.mul(ICE_WIND_C).add(q.y.mul(ICE_WIND_S)), q.y.mul(ICE_WIND_C).sub(q.x.mul(ICE_WIND_S)));
    return texture(noiseTex, w.mul(vec2(0.16, 0.62)).add(vec2(0.11, 0.37))).r.add(texture(noiseTex, q.mul(1.9).add(vec2(0.7, 0.2))).g.sub(0.5).mul(0.2));
  };
  // `iceV` = (força do gelo, neve, distância à margem, 0). O setor de lavoura inteiro da peça marcada é lago: onde a célula de gelo não
  // chega (entre os lóbulos), a neve cobre tudo; antes o chão nu da lavoura aparecia ali, com os sulcos do pincel, como veio de madeira.
  const iceV = lakeStudy ? Fn(() => {
    const r = vec4(0).toVar();
    If(U.iceField.greaterThan(0), () => {
      const iA = vertexColor().a;
      const sum = sp0.x.add(sp0.y).add(sp0.z).add(sp0.w);
      const cell = smoothstep(0.3, 0.55, sp0.z).mul(float(1).sub(smoothstep(0.78, 0.9, sum)));
      const iK = U.iceField.mul(step(PADDY_A - 0.03, iA)).mul(step(iA, PADDY_A + 0.03)).mul(smoothstep(0.12, 0.45, sp0.z)).mul(smoothstep(0.68, 0.86, flatY));
      const off = smoothstep(ICE_SPLAT.shore, ICE_SPLAT.deep, sp0.z);
      const tongue = smoothstep(0.605, 0.635, iceTongue(p));
      // Banco de neve da margem: entra e sai com o ruído do mundo, então a beira não segue o contorno da célula.
      const bank = float(1).sub(smoothstep(-0.03, 0.03, off.sub(texture(noiseTex, p.mul(0.62).add(vec2(0.23, 0.81))).b.sub(0.36).mul(1.5))));
      r.assign(vec4(iK, max(max(tongue, bank), float(1).sub(cell)), off, 0));
    });
    return r;
  })() : Fn(() => {
    const r = vec4(0).toVar();
    If(U.iceField.greaterThan(0), () => {
      const iA = vertexColor().a;
      const iCell = smoothstep(0.3, 0.55, sp0.z).mul(float(1).sub(smoothstep(0.75, 0.9, sp0.x.add(sp0.y).add(sp0.z).add(sp0.w))));
      const iK = U.iceField.mul(step(PADDY_A - 0.03, iA)).mul(step(iA, PADDY_A + 0.03)).mul(iCell).mul(smoothstep(0.68, 0.86, flatY));
      // Gelo limpo × leitoso: manchas de ~4 unidades, com a beira quebrada por um ruído menor.
      const clear = smoothstep(0.36, 0.56, texture(noiseTex, p.mul(0.23).add(vec2(0.31, 0.58))).g.add(texture(noiseTex, p.mul(1.1)).b.sub(0.5).mul(0.22)));
      // Neve soprada: línguas compridas no rumo do vento (o ruído esticado num eixo girado), quebradas na ponta.
      const wq = vec2(p.x.mul(ICE_WIND_C).add(p.y.mul(ICE_WIND_S)), p.y.mul(ICE_WIND_C).sub(p.x.mul(ICE_WIND_S)));
      const drift = smoothstep(0.56, 0.7, texture(noiseTex, wq.mul(vec2(0.16, 0.62)).add(vec2(0.11, 0.37))).r.add(texture(noiseTex, p.mul(1.9).add(vec2(0.7, 0.2))).g.sub(0.5).mul(0.2)));
      // Rachaduras: isolinhas finas de dois ruídos deformados; brancas no gelo limpo, quase nada no leitoso, nenhuma sob a neve.
      const cw = p.add(vec2(texture(noiseTex, p.mul(0.5)).a, texture(noiseTex, p.mul(0.5).add(vec2(0.43, 0.19))).a).sub(0.5).mul(0.35));
      const c1 = abs(texture(noiseTex, cw.mul(0.62)).a.sub(0.5)), c2 = abs(texture(noiseTex, cw.mul(1.45).add(vec2(0.27, 0.71))).g.sub(0.5));
      const caa = fwidth(c1).max(0.0005), caa2 = fwidth(c2).max(0.0005);
      const crack = max(float(1).sub(smoothstep(caa.mul(0.6), caa.mul(1.6), c1)), float(1).sub(smoothstep(caa2.mul(0.5), caa2.mul(1.4), c2)).mul(0.35));
      // Só onde a rachadura cabe em pixels (de longe ela cintilaria) e fora da neve.
      const crackK = crack.mul(float(1).sub(smoothstep(0.02, 0.06, length(fwidth(p))))).mul(float(1).sub(drift)).mul(clear.mul(0.7).add(0.3));
      r.assign(vec4(iK, drift, clear, crackK));
    });
    return r;
  })();
  const iceK = iceV.x, iceDrift = iceV.y, iceClear = iceV.z, iceCrack = iceV.w;
  // Gelo sem neve: liso e brilhante (o céu aparece nele); a neve soprada fica fosca.
  const iceGloss = iceK.mul(float(1).sub(iceDrift));
  // Água sem taipa: rugosidade baixa e normal lisa, o céu aparece nela.
  const padWet = padK.mul(float(1).sub(padBund));
  const base = Fn(() => {
    const rgb = mix(base0, U.floodColor, fertile).toVar();
    // Os ramos abaixo dividem estas duas leituras: nascidas dentro do primeiro (as tulipas), nos outros temas o gelo e o arrozal liam zero.
    const fineV = fine.toVar(), grainV = grain.toVar();
    If(U.tulipField.greaterThan(0), () => {
      const cp = U.tulipCarpet;
      const band = floor(rows).sub(floor(rows.div(TULIP_PALETTE_SIZE)).mul(TULIP_PALETTE_SIZE));
      let bloom: N = U.tulipColors[0];
      for (let i = 1; i < TULIP_PALETTE_SIZE; i++) bloom = select(band.equal(i), U.tulipColors[i], bloom);
      // À noite a pétala clara (branca, rosa, amarela) devolvia a lua como um letreiro no meio da ilha: quanto mais clara, mais desce.
      bloom = bloom.div(luminance(bloom).mul(U.night).mul(1.6).add(1));
      // Debaixo das tulipas (`tulipGarden`; a lavanda fica como é) o chão desce em claro e em cor: igual às flores, a faixa lia como tinta acesa.
      bloom = mix(bloom, mix(vec3(luminance(bloom)), bloom, 0.86).mul(0.72), U.tulipMatte.mul(U.tulipGarden));
      const previewAlong = positionGeometry.xz.dot(vec2(U.tulipPreview.y.negate(), U.tulipPreview.x)).add(U.tulipPreview.w);
      // No ensaio dos jardins a fileira tem dois ramos e a palha do repouso, um terceiro: o que os três leem é escrito antes deles.
      const shared = (n: N): N => (gardenStudy ? n.toVar() : n);
      const along = shared(mix(previewAlong, p.dot(vec2(-TULIP_AXIS_Z, TULIP_AXIS_X)), U.seam).div(TULIP_CLUSTER_PITCH));
      const mid = shared(within), tilled = shared(bed);
      const rowCount = mid.div(TULIP_ROW_PITCH).add(TULIP_ROWS / 2);
      const rowId = floor(rowCount).clamp(0, TULIP_ROWS - 1);
      const across = shared(rowCount.sub(rowId).sub(0.5));
      const cells = along.add(mod(rowId, 2).mul(0.5));
      const cell = floor(cells);
      const rowSeed = signed(floor(rows)).mul(787).add(rowId.mul(193));
      const tint = hash(signed(cell).mul(61).add(rowSeed));
      const shape = hash(signed(cell).mul(61).add(rowSeed).add(21));
      const patches = hash(signed(floor(cells.div(5))).mul(61).add(rowSeed).add(71));
      const x = fract(cells).sub(0.5).add(shape.sub(0.5).mul(0.14));
      const y = across.add(tint.sub(0.5).mul(0.13));
      const stage = tulipA.div(TULIP_TOP).min(1).mul(3);
      // Até o canteiro sozinho já mostra alguma cor: as primeiras flores abrem antes do primeiro encaixe.
      const flowering = mix(0.45, 1, step(0.5, stage));
      const mature = step(2.5, stage);
      const growth = stage.div(3);
      const pixel = max(fwidth(along), fwidth(rows).div(TULIP_ROW_PITCH));
      const aa = pixel.mul(0.6).clamp(0.025, 0.19);
      const tuft = (d: N, radius: N | number) => float(1).sub(smoothstep(float(radius).sub(aa), float(radius).add(aa), d));
      const furrow = float(1).sub(smoothstep(0.07, 0.46, abs(across))).mul(tilled);
      const foliage = mix(vec3(0.033, 0.074, 0.017), vec3(0.105, 0.178, 0.042), tint.mul(0.62).add(grainV.mul(0.38))).mul(U.tulipLeaf);
      const rowStrip = float(1).sub(smoothstep(0.12, 0.48, abs(across)));
      // Ao abrir o zoom, a cobertura média funde fileiras maduras e mantém a terra entre os canteiros.
      const rowCover = mix(0.3, 0.97, growth);
      const distantSoil = shared(U.tulipSoil.mul(mix(0.90, 1.08, fineV)));
      const rowColor = vec3(0).toVar();
      const legacyRows = () => {
        const fullness = mix(0.90, 1.12, patches);
        const leafDist = length(vec2(x.mul(0.84), y)).add(grainV.sub(0.5).mul(0.08));
        const leaves = tuft(leafDist, fullness.mul(mix(0.26, 0.56, growth))).mul(tilled);
        // No tapete (padrão) as corolas maduras são maiores e quase se tocam ao longo da fileira.
        const bright = tuft(length(vec2(x.add(0.10), y.sub(0.12))), mix(0.10, mix(0.2, 0.27, cp), growth));
        const muted = tuft(length(vec2(x.sub(0.16), y.add(0.14))), mix(0.07, mix(0.14, 0.2, cp), growth));
        const filled = smoothstep(0.05, 0.4, patches).mul(mix(0.72, 1, tint));
        const soil = U.tulipSoil.mul(mix(0.77, 1.12, fineV)).mul(mix(1.16, 0.80, furrow));
        const leafLight = y.mul(0.35).add(0.93).clamp(0.62, 1.08);
        // No tapete maduro, as folhas e as pétalas na sombra cobrem a terra entre as corolas.
        const carpet = cp.mul(tilled).mul(flowering).mul(smoothstep(0.2, 1, growth)).mul(mix(0.78, 1, rowStrip));
        const shaded = mix(foliage, bloom.mul(0.55), 0.7).mul(leafLight);
        const vegetation = mix(mix(soil, foliage.mul(leafLight), leaves.mul(0.90)), shaded, carpet.mul(0.88));
        const flowers = max(bright, muted.mul(0.72)).mul(filled).mul(tilled).mul(flowering).mul(mix(mix(0.22, 0.5, growth), mix(0.32, 0.95, growth), cp));
        // De perto a corola é do kit: o chão só leva pétalas miúdas entre as folhas, em grão. Um disco de cor por flor lia como bolinha pintada.
        const petals = smoothstep(0.44, 0.6, grainV.mul(0.55).add(fineV.mul(0.45))).mul(rowStrip).mul(tilled).mul(flowering).mul(mix(0.25, 0.8, growth));
        const upClose = mix(vegetation, bloom.mul(mix(0.85, 1.04, fineV)), mix(flowers, petals, cp));
        const distantPlant = mix(foliage, bloom, flowering.mul(mix(0.3, 1, growth)));
        const canopy = mix(rowStrip, mix(mix(0.70, 0.88, cp), 1, rowStrip), mature).mul(rowCover).mul(tilled);
        const atDistance = mix(distantSoil, distantPlant, canopy);
        const broad = mix(smoothstep(0.20, 0.88, pixel), smoothstep(0.07, 0.42, pixel), cp);
        rowColor.assign(mix(upClose, atDistance, broad));
      };
      if (gardenStudy) If(U.tulipGarden.greaterThan(0), () => {
        // De perto, a cor pertence às flores do kit. No chão ficam a terra e o verde estreito sob as hastes.
        const softSoil = U.tulipSoil.mul(mix(0.88, 1.12, fineV)).mul(mix(1, 0.86, furrow));
        const youngRow = rowStrip.mul(tilled).mul(mix(0.21, 0.69, growth)).mul(mix(0.74, 1, patches));
        const nearRow = mix(softSoil, foliage.mul(mix(0.84, 1.14, grainV)), youngRow);
        // Com as flores de volume pequenas na tela, a cor volta como média, distribuída ao longo da fileira.
        const petals = mix(foliage, bloom.mul(0.84), flowering.mul(mix(0.43, 0.98, growth)));
        const farCover = mix(rowStrip, mix(0.68, 1, rowStrip), cp.mul(mix(0.42, 1, growth))).mul(tilled).mul(mix(0.55, 0.98, growth));
        const farRow = mix(distantSoil, petals, farCover);
        // Mesmo num monitor de alta resolução, as faixas devem unir as peças no zoom de jogo.
        const broad = max(smoothstep(0.12, 0.45, pixel), smoothstep(2.4, 5.7, length(cameraPosition.sub(positionWorld))));
        rowColor.assign(mix(nearRow, farRow, broad.mul(0.81).add(0.19)));
      }).Else(legacyRows);
      else legacyRows();
      // Repouso (inverno): os canteiros cobertos de palha, abaulados, com fibras ao longo da fileira; a terra molhada nos corredores.
      If(U.bandRest.w.greaterThan(0), () => {
        const ridge = float(1).sub(abs(mid).div(0.42).pow(2)).clamp(0, 1);
        // Fibras finas ao longo da fileira e as cinco fileiras cobertas, cada uma um pouco abaulada.
        const fiber = texture(noiseTex, vec2(along.mul(0.35), rows.mul(11))).g;
        const rowHump = mix(0.88, 1.04, float(1).sub(smoothstep(0.15, 0.5, abs(across))));
        const straw = U.bandRest.xyz.mul(mix(0.88, 1.08, fiber)).mul(rowHump).mul(mix(0.84, 1.04, ridge)).mul(mix(0.95, 1.04, fineV));
        // Neve soprada em manchas largas por cima da palha: sem ela o campo inteiro virava uma laje bege no meio da ilha branca.
        const drift = smoothstep(0.42, 0.62, texture(noiseTex, positionWorld.xz.mul(0.21).add(vec2(0.31, 0.12))).g.mul(0.75).add(fiber.mul(0.25)));
        const frosted = mix(straw, SNOW, drift.mul(0.85).add(0.15).mul(U.bandDrift));
        rowColor.assign(mix(rowColor, mix(distantSoil.mul(0.7), frosted, tilled), U.bandRest.w));
      });
      rgb.assign(mix(rgb, rowColor, cultivated));
    });
    if (lakeStudy) If(U.iceField.greaterThan(0), () => {
      const off = iceV.z;
      // Gelo limpo × leitoso em manchas largas, só longe da margem; o raso é turquesa.
      const clear = smoothstep(0.4, 0.6, texture(noiseTex, p.mul(0.23).add(vec2(0.31, 0.58))).g.add(fineV.sub(0.5).mul(0.16))).mul(smoothstep(0.35, 1, off));
      const ice = mix(mix(U.iceShore, U.iceMilk, smoothstep(0.1, 0.75, off)), U.iceDeep, clear).mul(mix(0.96, 1.04, fineV)).toVar();
      // Fraturas: a linha clara da superfície e a mesma fenda vista mais fundo, larga e fosca, deslocada pelo olhar.
      const q = p.div(4.6), look = cameraPosition.sub(positionWorld).normalize();
      const sink = q.sub(look.xz.div(look.y.max(0.4)).mul(0.045 / 4.6));
      const top1 = texture(brushTex, q).a, low = texture(brushTex, sink).a;
      const aa = fwidth(top1).max(0.05);
      const thin = texture(noiseTex, p.mul(0.9)).a.mul(0.22).add(0.79);
      const line = smoothstep(thin.sub(aa), thin.add(aa), top1), slab = smoothstep(0.2, 0.9, low);
      ice.assign(mix(ice, U.iceShore, slab.mul(0.5)));
      ice.assign(mix(ice, U.iceSnow, line.mul(0.65)));
      // A neve tem espessura: do lado oposto ao sol, uma sombra azul e estreita no gelo.
      const lee = smoothstep(0.605, 0.635, iceTongue(p.add(U.sunDir.xz.div(U.sunDir.y.max(0.35)).mul(0.022))));
      ice.assign(ice.mul(mix(vec3(1), vec3(0.62, 0.74, 0.9), lee.mul(float(1).sub(iceV.y)))));
      rgb.assign(mix(rgb, mix(ice, U.iceSnow.mul(mix(0.96, 1.02, grainV)), iceV.y), iceV.x));
    });
    else If(U.iceField.greaterThan(0), () => {
      const ice = mix(U.iceMilk, U.iceDeep, iceClear).mul(mix(0.95, 1.04, fineV));
      const cracked = mix(ice, U.iceMilk.mul(1.22), iceCrack.mul(0.85));
      const snow = U.iceSnow.mul(mix(0.95, 1.02, grainV));
      rgb.assign(mix(rgb, mix(cracked, snow, iceDrift), iceK));
    });
    If(U.paddyField.greaterThan(0), () => {
      const water = U.paddyWater.mul(mix(0.8, 1.14, padTone)).mul(mix(0.94, 1.05, fineV));
      const bund = U.paddyBund.mul(mix(0.84, 1.1, grainV));
      rgb.assign(mix(rgb, mix(water, bund, padBund), padK));
    });
    return rgb;
  })();
  // `fieldSnow` (Theme.fieldSnow) tira neve só das parcelas de plantação (o gelo do lago congelado); 1 = como sempre.
  // Sombreamento de fundo: as depressões do micro-relevo (altura do mapa) escurecem e os cumes clareiam um pouco.
  const hgt = t2.b.mul(0.6).add(t3.b.mul(0.4));
  const cavity = mix(float(1), hgt.sub(0.5).mul(0.7).add(0.98).clamp(0.84, 1.06), micro.mul(roughPatch).mul(wGrass.mul(0.9).add(0.3).min(1)));
  // Inclinação (para os morros do relevo): o prado e a mata ficam terrosos nas encostas e pedregosos nas mais íngremes.
  const ny = nG.y;
  const dirtK = smoothstep(0.97, 0.82, ny).mul(top).mul(sp.x.add(sp.y).min(1));
  const slopeRock = smoothstep(0.78, 0.6, ny).mul(top).mul(sp.x.add(sp.y).min(1));
  const slopeTone = mix(mix(vec3(1), vec3(1.1, 0.95, 0.8), dirtK.mul(0.8)), vec3(0.86, 0.88, 0.95), slopeRock.mul(0.7));
  // Sombra de contato das casas (mapa do chão): escurece o chão colado à parede; 0 na pilha, que não tem mapa.
  const contact = texture(groundMap.shadeTexture, positionWorld.xz.div(GROUND_EXTENT * 2).add(0.5)).r.mul(U.seam).mul(top);
  // Estação própria do tema (`Theme.seasonLook`): o prado e a mata puxam para a cor dela (a palha da seca), só no topo da peça.
  const seasonal: N3 = mix(base, U.seasonGround.xyz, U.seasonGround.w.mul(wGrass.min(1)).mul(top));
  // Neve da estação no lago: nenhuma no gelo à vista (o peso parcial da célula deixava passar um véu branco, que o desbotava) e a do prado
  // onde a neve o cobre, então o banco da margem continua o chão em volta.
  const iceCap = (cap: N): N => (lakeStudy ? mix(cap, iceDrift.mul(0.85), iceK) : cap);
  // No gelo o pincel da plantação, o relevo miúdo do capim e a rajada não entram (o gelo tem a própria variação).
  const soil: N3 = seasonal.mul(mix(sideF, mix(detail.mul(cavity).mul(slopeTone), vec3(1), iceK), top));
  // As folhas entram por cima da terra e por baixo da neve; a encosta quase em pé não as segura.
  const strewn: N3 = fallen ? mix(soil, fallen.xyz.mul(cavity), fallen.w.mul(top).mul(float(1).sub(slopeRock))) : soil;
  const blown: N3 = running ? mix(strewn, U.sandRun.xyz, running.mul(0.8)) : strewn;
  const ground = snowOn(blown.mul(mix(gusted, vec3(1), iceK)).mul(mix(vec3(1), vec3(0.5, 0.52, 0.58), contact.mul(0.85))), iceCap(mix(float(0.85), float(0.85).mul(U.fieldSnow), sp.z.min(1))).mul(float(1).sub(bedRest.mul(0.6))).mul(float(1).sub(village.w.mul(sw.w.min(1)))));
  // Rocha pela inclinação (modo Relevo): só onde a encosta é íngreme, em estratos discretos por altura (cada faixa com o seu valor).
  // A lateral quase vertical fica de fora: ela já tem as camadas de terra e rocha da própria malha.
  const lean = float(1).sub(nG.y);
  const rockTone = whenOn(U.rock, () => {
    const band = floor(positionWorld.y.mul(9).add(texture(noiseTex, p.mul(0.7)).g.mul(1.6)));
    return hash(band.add(17)).mul(0.34).add(0.78).mul(texture(noiseTex, vec2(p.x.mul(2.3).add(p.y), positionWorld.y.mul(11))).b.mul(0.22).add(0.9));
  }, float(1));
  const rockK = smoothstep(0.28, 0.45, lean.add(grain.sub(0.5).mul(0.08))).mul(smoothstep(0.35, 0.55, nG.y)).mul(U.rock);
  // A rocha leva um tanto da cor do vértice (o pé da encosta é terra escura): nada de cinza chapado ao lado do verde.
  const rockCol = mix(U.rockColor, (land && arteBuild.compiled ? landed : vcol).mul(1.15), 0.4).mul(rockTone);
  // --- Falésia (a parede da beira em corte de maquete, marcada pelos pesos: `CLIFF` no `tileBuilder`). Tudo pelo mundo, então a
  // emenda entre peças não aparece. Só a parede paga o ramo; as leituras do ruído vão com o nível explícito (fluxo não uniforme).
  const isWall = sp0.x.add(sp0.w).greaterThan(1.5);
  const wallNoise = (q: N2) => texture(noiseTex, q).level(float(0));
  // Devolve (cor, peso da relva); a relva também guia a normal.
  const cliff = Fn(() => {
    const r = vec4(0).toVar();
    If(isWall, () => {
      const y = positionWorld.y;
      const d = sp0.y.mul(CLIFF_DEPTH_MAX);
      // Coordenada da parede: o plano do mundo torcido pela altura (vale para os três rumos das bordas).
      const q = p.add(vec2(y.mul(0.63), y.mul(-0.47)));
      const lip = wallNoise(p.mul(1.15));
      const tuft = wallNoise(p.mul(0.43).add(vec2(0.37, 0.11)));
      // Barra da relva: ondas largas e línguas que pendem, sem quina.
      const capH = lip.g.sub(0.5).mul(0.035).add(0.055).add(smoothstep(0.45, 0.85, tuft.b).mul(0.035)).max(0.03);
      const cap = float(1).sub(smoothstep(capH.sub(0.009), capH.add(0.009), d));
      // Estratos: duas ondas deitadas, deslocadas por ruído largo; somem de longe (cintilariam).
      const near = smoothstep(17, 8, length(cameraPosition.sub(positionWorld)));
      const warp = wallNoise(p.mul(0.55)).a.sub(0.5);
      const h = y.add(warp.mul(0.16)).add(lip.a.sub(0.5).mul(0.035));
      const s1 = sin(h.mul(62)), s2 = sin(h.mul(27).add(1.7));
      const layer = smoothstep(-0.35, 0.35, s1).mul(0.6).add(smoothstep(-0.25, 0.25, s2).mul(0.4));
      // Três tons deitados (terra, rocha do tema e rocha clara), puxados para a terra: rocha cinza pura lia como asfalto na sombra.
      const low = mix(U.cliffSoil, U.rockColor, 0.2).mul(1.05), high = mix(mix(U.rockColor, U.cliffSoil, 0.5), vec3(0.8, 0.68, 0.5), 0.38);
      const rock = mix(low, high, mix(float(0.5), layer, near.mul(0.35).add(0.3)));
      // Fenda escura no encontro de estratos.
      const seam = smoothstep(0.8, 0.98, s2.negate()).mul(near);
      const soilEdge = float(0.18).add(warp.mul(0.12)).add(lip.b.sub(0.5).mul(0.05));
      const soil = mix(U.cliffSoil, U.cliffDark, 0.18).mul(wallNoise(q.mul(1.6)).b.sub(0.5).mul(0.5).add(1));
      const body = mix(soil, rock.mul(float(1).sub(seam.mul(0.14))), smoothstep(soilEdge.sub(0.02), soilEdge.add(0.02), d)).toVar();
      // Pedras salientes: a mancha do ruído, clara em cima e com a sombra dela logo abaixo.
      const stoneAt = (dy: number) => smoothstep(0.66, 0.73, wallNoise(vec2(q.x.add(q.y.mul(0.2)), y.add(dy).mul(1.9).add(q.y.mul(0.35))).mul(0.62)).b);
      const stone = stoneAt(0);
      const above = stoneAt(0.022);
      body.assign(mix(body, body.mul(mix(1.22, 1.04, above)), stone));
      body.mulAssign(float(1).sub(above.sub(stone).max(0).mul(0.16)));
      // Sombra sob a relva e a parede que escurece para baixo.
      body.mulAssign(float(1).sub(float(1).sub(smoothstep(capH, capH.add(0.055), d)).mul(0.45)));
      body.mulAssign(mix(float(1.3), float(1.05), smoothstep(0.08, 0.34, d)));
      // Pé molhado, de contorno irregular.
      const wet = float(1).sub(smoothstep(0.025, 0.1, y.sub(U.cliffFloor).add(lip.g.sub(0.5).mul(0.07))));
      body.assign(mix(body, U.cliffDark.mul(0.42), wet.mul(0.8)));
      // A relva: a cor da beira, com tufos, a borda de baixo mais funda e a quina de cima mais clara; neve no inverno.
      // A várzea do tema (perto da água) vale também para a relva que pende, senão ela sai mais clara que o chão de cima.
      // Na parede, o peso da plantação diz quanto a beira de cima é lavoura (`cliffQuad`), que leva só parte da cor (`floodplain.field`).
      const fertileLip = float(1).sub(smoothstep(U.floodReach.mul(0.3), U.floodReach, riverD)).mul(U.flood).mul(mix(float(1), U.floodField, sp0.z)).mul(0.92);
      const turf = mix(mix(vcol, U.floodColor, fertileLip), U.seasonGround.xyz, U.seasonGround.w)
        .mul(mix(vec3(1), grass, 0.6))
        .mul(wallNoise(q.mul(1.3)).g.sub(0.5).mul(0.45).add(1))
        .mul(wallNoise(q.mul(3.1)).b.sub(0.5).mul(0.3).add(1))
        .mul(mix(float(1.02), float(0.72), smoothstep(0, capH, d)))
        // Quina de cima: um filete claro onde a relva dobra.
        .mul(float(1).sub(smoothstep(0.004, 0.018, d)).mul(0.16).add(1));
      const lipSnow = U.snow.mul(float(1).sub(smoothstep(capH.mul(0.5), capH, d))).mul(0.85);
      r.assign(vec4(mix(body, mix(turf, SNOW, lipSnow), cap), cap));
    });
    return r;
  })();
  const wallColor = Fn(() => {
    const rgb = mix(ground, rockCol, rockK).toVar();
    If(isWall, () => {
      rgb.assign(cliff.xyz);
    });
    return rgb;
  })();
  // Frente de chuva: o chão escurece, e a água junta em poças na rua, nos caminhos da vila e na estrada (na grama ela some). `puddle` =
  // (inclinação dos anéis em x e z, crista, poça); as leituras só acontecem com a frente no mapa e da Alta para cima.
  const wetK: N | null = AR.has('frente') ? wetAt(p).toVar() : null;
  const puddle: N | null = wetK ? (Fn(([w, up, near]: [N, N, N]) => {
    const out = vec4(0).toVar();
    If(w.mul(up).mul(FRONT.fine).greaterThan(0.02), () => {
      const q = p.add(vec2(texture(noiseTex, p.mul(0.9).add(vec2(0.19, 0.53))).r, texture(noiseTex, p.mul(0.9).add(vec2(0.63, 0.07))).r).sub(0.5).mul(0.12));
      const path = float(1).sub(smoothstep(0.012, 0.075, abs(texture(noiseTex, q.div(5.2).add(vec2(0.83, 0.41))).g.sub(0.5))));
      const street = float(1).sub(smoothstep(0.00001, 0.00003, abs(sp0.w.sub(0.99)).add(sp0.x).add(sp0.y).add(sp0.z)));
      const bare = float(1).sub(sp0.x.add(sp0.y).add(sp0.z).add(sp0.w)).clamp(0, 1);
      const n = texture(noiseTex, p.mul(0.62).add(vec2(0.21, 0.67))).g.mul(0.78).add(texture(noiseTex, p.mul(1.9)).g.mul(0.22));
      const where = max(max(path.mul(smoothstep(0.6, 0.95, sp0.w)), street), bare.mul(0.85));
      const pool = smoothstep(0.53, 0.58, n).mul(where).mul(up).mul(smoothstep(0.35, 0.9, w)).toVar();
      if (livingSoil) {
        // A água junta aos poucos: no sulco das rodas primeiro (a cor do vértice dele), depois nas baixadas do ruído, com a beira mole. A
        // margem da via (`bare` pela metade) fica fora, senão a poça terminava na reta do triângulo.
        const rut = float(1).sub(smoothstep(0.05, 0.2, length(vcol.sub(U.rut.xyz)))).mul(U.rut.w);
        const soft = max(max(path.mul(smoothstep(0.6, 0.95, sp0.w)), street), smoothstep(0.55, 1, bare));
        pool.assign(smoothstep(0.49, 0.66, n.add(rut.mul(0.12))).mul(soft).mul(up).mul(smoothstep(0.35, 0.9, w)));
      }
      out.w.assign(pool);
      If(pool.mul(near).mul(FRONT.streak).greaterThan(0.01), () => {
        out.xyz.assign(rainRings(p, U.time).mul(rainAt(p)).mul(near));
      });
    });
    return out;
  })(wetK, smoothstep(0.94, 0.985, nG.y).mul(top), micro) as N).toVar() : null;
  // Onde a cor do vértice é verde (prado, lavoura) a água some na relva; no quintal, pintado por cima da terra da vila, ela entra um
  // pouco. Não lê `ground`: a poça entra na normal, que o three monta à parte da cor, e a cor pronta lida lá saía depois sem os ramos
  // dela (sumiam as faixas das tulipas, a água do arrozal e o gelo escuro; o smoke confere, `watchGroundShader`).
  const pool: N | null = puddle ? puddle.w.mul(float(1).sub(smoothstep(-0.01, 0.03, vcol.y.sub(vcol.x)))).toVar() : null;
  // Barro: em volta da água a terra encharcada escurece e amarronza; na via calçada e na trilha coberta de neve, não.
  const mud: N | null = livingSoil && pool ? smoothstep(0, 0.45, pool).mul(U.rut.w).mul(float(1).sub(U.snow)).toVar() : null;
  const nearColor = groundNear(wallColor, { p, sp: mix(sp0, vec4(1, 0, 0, 0), laidK), vcol, flat: top, bare: float(1).sub(U.snow.mul(0.9)), noise: noiseTex, sunDir: U.sunDir, night: U.night });
  m.colorNode = mix(wetK ? (mud ? mix(wetColor(nearColor, wetK), wetColor(nearColor, wetK).mul(MUD), mud).mul(float(1).sub(pool!.mul(0.2))) : wetColor(nearColor, wetK).mul(float(1).sub(pool!.mul(0.55)))) : nearColor, vec3(1), U.silhouette);
  // Micro-relevo: três escalas do mapa de declive (a mesma textura da água) inclinam a normal, então a luz rasante lê tufos de
  // capim, folhiço, torrões e pedregulhos; as escalas finas somem com a distância (cintilariam). Nos campos, sulcos na direção do pincel.
  const wField = sp.z, wVill = sp.w;
  const s1 = texture(waterTex, p.mul(0.45)).rg.sub(0.5).mul(sp.x.add(sp.y).mul(0.18).add(0.06));
  const s2 = t2.rg.sub(0.5).mul(wGrass.mul(1.25).add(wVill.mul(0.55)).add(wField.mul(0.4))).mul(micro.mul(0.88).add(0.12)).mul(roughPatch);
  const s3 = t3.rg.sub(0.5).mul(wGrass.mul(0.9).add(wVill.mul(1.1)).add(0.15)).mul(micro).mul(roughPatch);
  // No campo em faixas os sulcos do pincel (ao longo do traço) dão lugar ao canteiro abaulado:
  // a normal inclina do meio da faixa para os corredores, na direção das fileiras.
  const banded = cultivated.mul(U.tulipCarpet);
  const furrow = vec2(-0.56, 0.83).mul(cos(rot.y.mul(38)).mul(0.18).mul(wField).mul(micro).mul(float(1).sub(max(banded, rowsOn))).mul(lakeStudy ? float(1).sub(iceK) : float(1)));
  // Na pilha as fileiras seguem o eixo da casa-alvo (`U.tulipPreview`), como as faixas de cor.
  const bedSlope = gardenStudy ? mix(-0.55, -0.26, U.tulipGarden) : float(-0.55);
  const bedTilt = mix(U.tulipPreview.xy, vec2(TULIP_AXIS_X, TULIP_AXIS_Z), U.seam).mul(within.mul(bedSlope).mul(bed).mul(banded).mul(micro.mul(0.6).add(0.4)));
  // Pedras abauladas: a normal inclina do meio para a borda de cada pedra (só onde há calçamento).
  const dome = cf.sub(0.5).mul(paved.mul(wVill).mul(0.55)).mul(cStone).mul(micro);
  const tilt = s1.add(s2).add(s3).add(furrow).add(dome).add(bedTilt).mul(float(1).sub(padWet.mul(0.85))).mul(float(1).sub((lakeStudy ? iceGloss : iceK).mul(0.8)));
  // O gelo é liso: a normal puxa para cima (a faceta plana de cada triângulo brilhava em losangos no reflexo do céu).
  const nW = mix(vec3(nG.x.sub(tilt.x), nG.y, nG.z.sub(tilt.y)).normalize(), vec3(0, 1, 0), (lakeStudy ? iceGloss : iceK).mul(0.75)).normalize();
  const nWet = pool ? mix(nW, vec3(puddle!.x.negate(), 1, puddle!.y.negate()).normalize(), pool).normalize() : nW;
  const topN = mix(normalView, cameraViewMatrix.mul(vec4(nWet, 0)).xyz.normalize(), top);
  // Na parede o rumo vem da face e a inclinação é a mesma em todas (a relva arredondada em cima): sem isso cada triângulo da
  // malha torcida pegava a luz de um jeito e a beira lia serrilhada.
  m.normalNode = Fn(() => {
    const n = topN.toVar();
    If(isWall, () => {
      // O rumo é o da BORDA do hexágono, não o da face (os dois triângulos de um trecho torcido diferem): um ponto um passo para
      // dentro dá o centro da peça, e a normal da borda é a das três que mais se alinha com o ponto visto dele.
      const inner = positionWorld.xz.sub(normalWorld.xz.add(vec2(0, 0.0001)).normalize().mul(0.3));
      const fx = inner.x.mul(2 / 3), fz = inner.y.mul(Math.sqrt(3) / 3).sub(inner.x.div(3));
      const fy = fx.add(fz).negate();
      const rx = floor(fx.add(0.5)), ry = floor(fy.add(0.5)), rz = floor(fz.add(0.5));
      const dx = abs(rx.sub(fx)), dy = abs(ry.sub(fy)), dz = abs(rz.sub(fz));
      const fixX = dx.greaterThan(dy).and(dx.greaterThan(dz));
      const q = select(fixX, ry.add(rz).negate(), rx);
      const s = select(fixX.not().and(dy.lessThanEqual(dz)), rx.add(ry).negate(), rz);
      const l = positionWorld.xz.sub(vec2(q.mul(1.5), s.add(q.mul(0.5)).mul(Math.sqrt(3))));
      const s1 = l.x.mul(0.8660254).add(l.y.mul(0.5)), s3 = l.x.mul(-0.8660254).add(l.y.mul(0.5));
      const w1 = abs(s1).greaterThanEqual(abs(l.y)).and(abs(s1).greaterThanEqual(abs(s3)));
      const w2 = w1.not().and(abs(l.y).greaterThanEqual(abs(s3)));
      const out = select(w1, vec2(0.8660254, 0.5).mul(sign(s1)), select(w2, vec2(0, 1).mul(sign(l.y)), vec2(-0.8660254, 0.5).mul(sign(s3))));
      // Pedras e estratos inclinam um pouco a luz (a relva fica lisa).
      const bump = wallNoise(p.mul(2.6).add(positionWorld.y.mul(1.7))).g.sub(0.5).mul(0.5).mul(float(1).sub(cliff.w));
      n.assign(cameraViewMatrix.mul(vec4(vec3(out.x, mix(float(0.55), float(1.2), cliff.w).add(bump), out.y).normalize(), 0)).xyz.normalize());
    });
    return n;
  })();
  // O barro fica fosco (o brilho dele vem de `shine`): num liso de verdade a beira mole da poça pegava o sol num filete branco.
  const dryRough = mix(mix(float(0.95), float(0.32), padWet), mix(float(0.68), float(0.46), iceClear), iceGloss);
  m.roughnessNode = wetK ? mix(mix(dryRough, dryRough.min(0.55), wetK), livingSoil ? 0.5 : 0.08, pool!) : dryRough;
  // Contraluz na parede da beira: o mesmo preenchimento das fachadas (`facade`), com o céu por cima e o rebatido do mar no pé. Sem
  // ele a face de costas para o sol saía quase preta, ao lado de outra clara.
  const wallFill = Fn(() => {
    const e = vec3(0).toVar();
    If(isWall, () => {
      // Com a chave ligada quem decide a sombra é a normal da FACE: a inclinada do `normalNode` fazia a face rasante contar como
      // iluminada e o preenchimento não chegava nela.
      const shaded = float(1).sub(mix(smoothstep(-0.15, 0.5, dot(normalWorld, U.sunDir)), smoothstep(0.05, 0.6, dot(normalWorldGeometry, U.sunDir)), U.wallWarm));
      // Só o céu e a luz do ambiente chegam à face em sombra, os dois azuis: o preenchimento é quente, senão ela sai azul-marinho,
      // com corte seco contra a vizinha.
      const fill = mix(mix(U.fillSky as N, vec3(1.02, 0.9, 0.76), 0.55), vec3(0.32, 0.2, 0.12), U.wallWarm);
      // A cor é a já resolvida do material: relida aqui, `cliff` (calculada dentro do `If` da cor) quase não chegava ao emissivo.
      e.assign(mix(cliff.xyz, diffuseColor.rgb, U.wallWarm).mul(fill).mul(shaded).mul(U.facadeFill.mul(1.4))
        .mul(float(1).sub(smoothstep(0, 0.5, U.night))).mul(float(1).sub(U.silhouette)));
    });
    return e;
  })();
  // Contraluz da encosta (Relevo e Terra, `land`; leva 23): a face íngreme de costas para o sol só recebe o céu, azul, e o chão pardo
  // ou a lateral de rocha fria fechavam em azul-marinho, sem forma. Volta um tanto da própria cor, quente, na medida da inclinação;
  // o que é claro (neve, areia) quase não muda, a face ao sol nada, à noite nada. Na parede da beira vale o `wallFill`. `?arte=base`
  // volta (a escolha é feita quando o shader é montado, como em `shadowWithClouds`).
  const slopeFill = Fn(() => {
    if (!land || !arteBuild.compiled) return vec3(0);
    const lean = smoothstep(0.06, 0.45, float(1).sub(nG.y));
    const shaded = float(1).sub(smoothstep(-0.2, 0.65, dot(nG, U.sunDir)));
    const dark = float(1).sub(smoothstep(0.25, 0.6, luminance(diffuseColor.rgb)));
    // O de cima puxa para o céu e o mais em pé para o rebatido quente: duas faces vizinhas não saem do mesmo tom.
    const fill = mix(vec3(1.1, 0.76, 0.5), mix(U.fillSky as N, vec3(1), 0.6), smoothstep(0.35, 0.95, nG.y));
    return diffuseColor.rgb.mul(fill).mul(lean.mul(shaded).mul(dark).mul(U.slopeFill).mul(float(1).sub(step(1.5, sp0.x.add(sp0.w))))
      .mul(float(1).sub(smoothstep(0, 0.5, U.night))).mul(float(1).sub(U.silhouette)));
  })();
  let shine: N = vec3(0);
  if (pool) {
    const v = cameraPosition.sub(positionWorld).normalize();
    const fr = float(1).sub(dot(v, nWet).max(0)).pow(3).mul(0.85).add(0.13);
    shine = (U.fillSky as N).mul(fr.add(puddle!.z.mul(0.25))).mul(pool).mul(float(1).sub(U.night.mul(0.8))).mul(0.62);
    // O barro reflete pouco de cima e mais ao rasante; com o brilho inteiro a poça lia como placa clara de gesso.
    if (livingSoil) {
      const low = float(1).sub(dot(v, nWet).max(0)).pow(5).mul(0.6).add(0.12);
      shine = (U.fillSky as N).mul(low.add(puddle!.z.mul(0.16))).mul(smoothstep(0.62, 0.95, pool)).mul(float(1).sub(U.night.mul(0.8))).mul(mix(float(0.8), float(0.6), U.rut.w));
    }
  }
  m.emissiveNode = ERA_GOLD.mul(eraBand(positionWorld, U.time)).add(wallFill).add(slopeFill).add(shine);
  m.receivedShadowNode = shadowWithClouds;
  return m;
}

// ---------------------------------------------------------------- água

/** Índice de refração da água e a refletância de frente de um dielétrico com ele. */
const IOR = 1.333;
const WATER_F0 = ((IOR - 1) / (IOR + 1)) ** 2;
/** Coluna d'água mais funda (tileBuilder: do leito escavado até a superfície). */
const DEPTH_MAX = 0.028;
/**
 * Absorção por canal, medida em colunas inteiras: uma turbidez igual nos três canais e um
 * extra para os canais fracos na cor da água do tema (numa água azul, o vermelho some antes).
 */
const ABS_BASE = 0.65;
const ABS_HUE = 0.5;
/** Ganho do reflexo do céu: o ambiente do jogo é bem mais escuro que um céu de verdade (sky.ts). */
const SKY_GAIN = 2.2;
/** Cáusticas: lado do ladrilho no mundo, duração do ciclo (s) e força. */
const CAUSTIC_TILE = 0.6;
const CAUSTIC_LOOP = 7;
const CAUSTIC_GAIN = 0.8;

const causticTex = makeCausticTexture();

/** Esteiras dos barcos, preenchidas pelo life.ts: (x, z, rumo × força), os mais perto da câmera. */
export const WAKE_MAX = 8;
export const WAKES = uniformArray(Array.from({ length: WAKE_MAX }, () => new THREE.Vector4()), 'vec4');
export const WAKE_N = uniform(0, 'int');
/** Tamanho das esteiras: o dos barcos, que crescem com a câmera longe, e um pouco mais. */
export const WAKE_K = uniform(1);

/**
 * Máscara do reflexo de tela (post.ts) gravada por material no lugar da rugosidade. A da
 * água varia com a distância (filtro abaixo) e deixou de servir de assinatura.
 */
export const ssrMask = new WeakMap<THREE.Material, N>();

/** Fresnel exato de um dielétrico (luz não polarizada), do ar para a água. */
const fresnelWater = (cosI: N) => {
  const c = cosI.clamp(0, 1);
  const cosT = float(1).sub(float(1).sub(c.mul(c)).div(IOR * IOR)).max(0).sqrt();
  const rs = c.sub(cosT.mul(IOR)).div(c.add(cosT.mul(IOR)));
  const rp = c.mul(IOR).sub(cosT).div(c.mul(IOR).add(cosT));
  return rs.mul(rs).add(rp.mul(rp)).mul(0.5);
};

interface WaterShade {
  /** Normal do leito (espaço de câmera): a luz difusa vem de baixo, não das ondas. */
  bedN: N;
  /** Refletância difusa sob a luz direta: leito com cáusticas, água turva e espuma. */
  lit: N;
  /** Quanto do reflexo do céu passa (1 = todo); a comporta (U.sluice) o apaga e acende. Omitir = 1. */
  sky?: N;
  /** Ganho do brilho solar: o remanso e a água distante deixam mais leito e cor à vista. */
  glint: N;
  /** Joelho do brilho do sol (`U.nearGlint.x`): o brilho tende a 1/joelho em vez de crescer sem teto. */
  knee: N;
}

/**
 * Luz da água. A superfície só reflete: o sol pelo GGX e o céu com o Fresnel exato. O que
 * vem de baixo (leito e água turva) é difuso e iluminado como o chão do leito, então a beira
 * molhada continua o barranco seco sem emenda; as cáusticas multiplicam só a luz direta,
 * e por isso somem na sombra e à noite.
 */
class WaterLighting extends SplitLighting {
  private shade: WaterShade;

  constructor(shade: WaterShade) {
    super();
    this.shade = shade;
  }

  direct({ lightDirection, lightColor, reflectedLight }: N) {
    const v = positionViewDirection;
    const dotVH = v.dot(lightDirection.add(v).normalize()).clamp();
    const F = (F_Schlick as N)({ f0: specularColor, f90: specularF90, dotVH });
    const bedNL = this.shade.bedN.dot(lightDirection).clamp();
    reflectedLight.directDiffuse.addAssign(lightColor.mul(bedNL).mul((BRDF_Lambert as N)({ diffuseColor: this.shade.lit })).mul(F.oneMinus()));
    const dotNL = normalView.dot(lightDirection).clamp();
    const spec = (BRDF_GGX as N)({ lightDirection, f0: specularColorBlended, f90: float(1), roughness });
    const sun = lightColor.mul(dotNL).mul(spec).mul(this.multiScatteringCompensation as N).mul(this.shade.glint).toVar();
    // Joelho do brilho: sem ele a crista inteira estourava num branco de beira dura, como retalho de papel.
    reflectedLight.directSpecular.addAssign(sun.div(max(max(sun.r, sun.g), sun.b).mul(this.shade.knee).add(1)));
  }

  indirectSpecular(builder: N) {
    const { radiance, iblIrradiance, reflectedLight } = builder.context;
    const F = fresnelWater(normalView.dot(positionViewDirection)).toVar();
    reflectedLight.indirectSpecular.addAssign(radiance.mul(F).mul(SKY_GAIN).mul(this.shade.sky ?? float(1)));
    reflectedLight.indirectDiffuse.addAssign(diffuseContribution.mul(iblIrradiance).mul(1 / Math.PI).mul(F.oneMinus()));
  }
}

class WaterMaterial extends LitMaterial {
  shade!: WaterShade;

  setupSpecular() {
    specularColor.assign(vec3(WATER_F0));
    specularColorBlended.assign(vec3(WATER_F0));
    specularF90.assign(1);
  }

  setupLightingModel() {
    return new WaterLighting(this.shade);
  }
}

/**
 * Ondinhas que não vêm do mapa de ondas: esteiras dos barcos (o V de Kelvin e as ondas
 * transversais), anéis de peixe (uma célula sorteada por hash, de tempos em tempos) e a
 * onda de quando uma peça assenta. Devolve (inclinação x, inclinação z, espuma).
 */
const ripples = (p: N, depth: N) =>
  Fn(() => {
    const t = U.time;
    const slope = vec2(0).toVar();
    const foam = float(0).toVar();
    Loop(WAKE_N, ({ i }: { i: N }) => {
      const b = WAKES.element(i) as N;
      const rel = p.sub(b.xy).div(WAKE_K);
      const s = length(b.zw);
      const dir = b.zw.div(s.max(1e-4));
      const side = vec2(dir.y.negate(), dir.x);
      const ahead = dot(rel, dir);
      const back = ahead.negate().max(0);
      const across = dot(rel, side);
      const decay = exp(back.mul(-2.5)).mul(smoothstep(0.03, -0.03, ahead)).mul(s);
      // Braços do V (ângulo de Kelvin, ~19,5°): uma crista de cada lado, que alarga e some
      // a uns 3 comprimentos de barco. A inclinação não cai com a largura, senão some de longe.
      const off = abs(across).sub(back.mul(0.354));
      const x = off.div(back.mul(0.035).add(0.004));
      const arm = exp(x.pow2().negate()).mul(decay);
      const dOff = side.mul(sign(across)).add(dir.mul(0.354));
      slope.addAssign(dOff.mul(x.mul(arm).mul(-1.05)));
      // Ondas transversais dentro do V, paradas em relação ao barco.
      const inV = smoothstep(0.36, 0.18, abs(across).div(back.max(0.01))).mul(decay);
      slope.addAssign(dir.mul(cos(back.mul(120))).mul(inV.mul(-0.18)));
      // Espuma: o contorno do casco (elipse do tamanho médio dos barcos, mais forte na proa)
      // e o começo dos braços.
      const hull = length(vec2(ahead.div(0.085), across.div(0.03)));
      const bow = smoothstep(-0.04, 0.07, ahead).mul(0.4).add(0.6);
      foam.addAssign(arm.mul(smoothstep(0.24, 0.05, back)).mul(0.6).add(exp(hull.sub(1).pow2().mul(-30)).mul(bow).mul(s).mul(0.55)));
    });
    // Peixes: em metade das células de 0,9, um anel duplo nasce a cada 5 a 10 s e se abre.
    const CELL = 0.9;
    const cell = floor(p.div(CELL)) as N;
    const seed = cell.x.add(512).add(cell.y.add(512).mul(1024)).mul(8);
    const h = (k: number) => hash(seed.add(k));
    const period = h(0).mul(5).add(5);
    const age = fract(t.div(period).add(h(1))).mul(period);
    const rel = p.sub(cell.add(vec2(h(2), h(3)).mul(0.6).add(0.2)).mul(CELL));
    const r = length(rel).max(1e-4);
    const R = age.mul(0.07);
    const env = exp(age.mul(-1.1)).mul(smoothstep(0, 0.25, age)).mul(step(h(4), 0.5)).mul(smoothstep(0.003, 0.01, depth));
    const x1 = r.sub(R), x2 = r.sub(R.mul(0.6));
    const g1 = exp(x1.div(0.007).pow2().negate());
    const g2 = exp(x2.div(0.005).pow2().negate());
    const dh = x1.mul(-2 / 0.007 ** 2).mul(g1).add(x2.mul((-2 * 0.6) / 0.005 ** 2).mul(g2)).mul(env).mul(0.0009);
    slope.addAssign(rel.div(r).mul(dh));
    foam.addAssign(g1.mul(env).mul(smoothstep(0.8, 0, age)).mul(0.35));
    // Peça que assenta: a inclinação da onda de `rippleY` (que já sobe e desce os vértices)
    // e uma franja de ondinhas finas atrás da frente.
    const rd = length(p.sub(U.ripple.xy)).max(1e-4);
    const rage = t.sub(U.ripple.z).max(0);
    const fx = rd.sub(rage.mul(3.2).add(0.75));
    const renv = exp(rage.mul(-1.9)).mul(smoothstep(0.6, 0.95, rd)).mul(U.ripple.w);
    const main = cos(fx.mul(10)).mul(10).sub(fx.mul(28).mul(sin(fx.mul(10)))).mul(exp(fx.mul(fx).mul(-14))).mul(0.042);
    const fine = cos(fx.mul(90)).mul(exp(fx.mul(fx).mul(-60))).mul(0.06);
    slope.addAssign(p.sub(U.ripple.xy).div(rd).mul(main.add(fine).mul(renv)));
    return vec3(slope, foam);
  })();

/**
 * Água dos rios e lagos, com coluna d'água. Atributos por vértice (tileBuilder): `wflow` =
 * correnteza no plano; `wbed` = cor do leito e profundidade exata (a malha da água repete a
 * do leito, então a profundidade chega a zero exatamente onde o barranco corta a água).
 *   - ondulação que desce o rio (mapa de fluxo em duas fases), esteiras e anéis;
 *   - o olhar refrata, atravessa a coluna e encontra o leito; cada canal é absorvido conforme
 *     a cor da água do tema, e a água turva que sobra ganha a cor funda do tema;
 *   - cáusticas no leito (volume pré-calculado em noise.ts), só na luz direta;
 *   - reflexo com Fresnel exato; o brilho do sol é o GGX da luz, com a rugosidade alargada
 *     pela variação das ondas dentro do pixel: de longe vira um caminho de luz estável;
 *   - espuma rendada na beira, rastros na correnteza e espuma das esteiras.
 */
export function makeWaterMaterial() {
  const m = new WaterMaterial({ roughness: 0.05, metalness: 0 });
  m.positionNode = displaced();
  const p = positionWorld.xz;
  const t = U.time;
  // Correnteza em coordenadas de mundo (o bloco estático já vem girado; a peça viva não).
  const fl = attribute('wflow', 'vec2');
  const f = modelWorldMatrix.mul(vec4(fl.x, 0, fl.y, 0)).xz;
  const soil = attribute('wbed', 'vec4');
  // Tanque de jardim: o leito vem com 2 a mais no vermelho (`PaddyBuf.fan`). Fica colado às janelas e às lanternas, e ali o reflexo das
  // luzes, feito para o rio que passa ao longe, branqueava a água inteira.
  const pond = step(1.5, soil.r);
  const bed = vec4(soil.r.sub(pond.mul(2)), soil.gba);
  const depth = bed.w.max(0);
  const speed = length(f);
  const CYCLE = 2.6;
  const ph0 = fract(t.div(CYCLE));
  const ph1 = fract(t.div(CYCLE).add(0.5));
  const wA = float(1).sub(abs(ph0.mul(2).sub(1)));
  const drift = f.mul(0.13 * CYCLE);
  const sc = 1 / 1.35;
  // Lagos e remansos (sem correnteza) ainda ondulam devagar.
  const calm = vec2(t.mul(0.011), t.mul(-0.007));
  const uvA = p.sub(drift.mul(ph0)).mul(sc).add(calm);
  const uvB = p.sub(drift.mul(ph1)).mul(sc).add(calm).add(vec2(0.37, 0.61));
  const nA = texture(waterTex, uvA);
  const nB = texture(waterTex, uvB);
  const nn = mix(nB, nA, wA);
  const big = texture(waterTex, p.mul(0.23).add(vec2(t.mul(-0.004), t.mul(0.006))));
  const extra0 = ripples(p, depth);
  const extra = (AR.has('frente') ? extra0.add((ringsOnWater(p, t, smoothstep(22, 8, length(cameraPosition.sub(positionWorld)))) as N).mul(vec3(1, 1, 0.4))) : extra0).toVar();
  const flowWave = smoothstep(0.12, 0.85, speed).mul(0.22).add(0.22);
  const pixelWave = float(1).sub(smoothstep(0.025, 0.09, length(fwidth(p))).mul(0.65));
  const slope = nn.rg.sub(0.5).mul(2).mul(flowWave).mul(pixelWave).add(big.rg.sub(0.5).mul(0.3)).add(extra.xy);
  const nW = vec3(slope.x.negate(), 1, slope.y.negate()).normalize().toVar();
  m.normalNode = cameraViewMatrix.mul(vec4(nW, 0)).xyz.normalize();

  // O olhar refrata na superfície e desce até o leito; o sol faz o mesmo caminho na descida.
  const view = cameraPosition.sub(positionWorld).normalize();
  const tr = refract(view.negate(), nW, 1 / IOR);
  const pathV = depth.div(tr.y.negate().max(0.3));
  const pBed = p.add(tr.xz.mul(pathV));
  const sunCosT = float(1).sub(float(1).sub(U.sunDir.y.mul(U.sunDir.y)).div(IOR * IOR)).sqrt();
  const pathS = depth.div(sunCosT);
  // Absorção por canal a partir da cor da água do tema.
  const wc = U.water as N;
  const hue = wc.div(max(max(wc.r, wc.g), wc.b).max(1e-3)).max(0.02);
  const sigma = hue.log().negate().mul(ABS_HUE).add(ABS_BASE).div(DEPTH_MAX);
  const tView = exp(sigma.mul(pathV).negate());
  const tBed = exp(sigma.mul(pathV.add(pathS)).negate());

  // Leito: a cor dos vértices do chão logo abaixo, com o mesmo detalhe "liso" do material do
  // chão (na beira os dois casam) e pedrinhas que só aparecem com alguma água por cima.
  const plain = texture(noiseTex, pBed.div(3.5)).g.mul(0.2).add(0.9);
  const grain = texture(noiseTex, pBed.mul(2.9).add(vec2(0.5, 0.2))).b;
  const pebbles = smoothstep(0.62, 0.8, grain).mul(0.2).sub(smoothstep(0.38, 0.2, grain).mul(0.14)).mul(smoothstep(0.004, 0.014, depth));
  const seen = bed.rgb.mul(plain).mul(pebbles.add(1)).mul(tBed);
  const murk = wc.mul(vec3(0.42, 0.62, 0.88)).mul(tView.oneMinus());

  // Cáusticas: duas fases da correnteza, misturadas sem perder contraste (são padrões
  // independentes); somem no raso (a luz ainda não focou) e quando o ladrilho fica menor
  // que o pixel.
  const caus = (uv: N, frame: N) => {
    const f0 = floor(frame);
    const a = texture(causticTex, uv).depth(mod(f0, CAUSTIC_FRAMES).toInt()).r;
    const b = texture(causticTex, uv).depth(mod(f0.add(1), CAUSTIC_FRAMES).toInt()).r;
    return mix(a, b, frame.sub(f0));
  };
  const cz = t.mul(CAUSTIC_FRAMES / CAUSTIC_LOOP);
  const cA = caus(pBed.sub(drift.mul(ph0)).div(CAUSTIC_TILE), cz);
  const cB = caus(pBed.sub(drift.mul(ph1)).div(CAUSTIC_TILE).add(vec2(0.31, 0.57)), cz.add(11.7));
  const cMix = mix(cB, cA, wA).mul(4 / 0.94).sub(1).div(wA.mul(wA).add(wA.oneMinus().pow2()).sqrt()).add(1);
  const texPerPx = length(fwidth(pBed)).mul(CAUSTIC_SIZE / CAUSTIC_TILE);
  const cK = smoothstep(0.002, 0.012, depth).mul(float(1).sub(smoothstep(0.9, 2.6, texPerPx))).mul(CAUSTIC_GAIN);
  const caustic = cMix.sub(1).mul(cK).add(1).max(0);

  // Espuma: a faixa que lambe a beira, a renda (onde dois ruídos se cruzam) no raso,
  // os rastros onde a água corre e a das esteiras.
  const lap = sin(t.mul(1.1).add(big.b.mul(9))).mul(0.0011);
  // Faixa larga e firme, como a margem branca desenhada do Dorfromantik, mais a linha fina.
  const edgeLine = max(float(1).sub(smoothstep(0, float(0.0026).add(lap), depth)), float(1).sub(smoothstep(0.0045, float(0.0065).add(lap), depth)).mul(0.8));
  const n1 = texture(waterTex, p.mul(1.9).add(vec2(t.mul(0.021), t.mul(-0.013)))).b;
  const n2 = texture(waterTex, p.mul(2.6).add(vec2(t.mul(-0.017), t.mul(0.019))).add(0.5)).b;
  const lace = smoothstep(0.07, 0, abs(n1.sub(n2))).mul(float(1).sub(smoothstep(0.002, 0.016, depth)));
  const streak = nn.a.mul(smoothstep(0.4, 1, speed)).mul(smoothstep(0.004, 0.014, depth)).mul(0.12);
  const foam = max(edgeLine, lace).mul(0.85).add(streak).add(extra.z).clamp(0, 1).toVar();
  const foamCol = vec3(0.97, 0.98, 1).mul(float(1).sub(U.night.mul(0.5)));
  // Comporta (U.sluice): no arrozal de baixo, o espelho raso ainda sem água fica fosco e turvo até o anel claro passar por ele,
  // correndo da comporta para fora; depois volta ao reflexo de sempre. Com a força em 0 nada muda (o mix com 0 devolve o mesmo valor).
  const sAge = t.sub(U.sluice.z);
  const sRel = p.sub(U.sluice.xy);
  const sD = length(sRel);
  const sK = step(0, sAge).mul(float(1).sub(smoothstep(2.4, 3.2, sAge))).mul(U.sluice.w)
    .mul(smoothstep(-0.01, 0.03, dot(sRel, U.sluiceDir)))
    .mul(float(1).sub(smoothstep(0.34, 0.5, sD)))
    .mul(float(1).sub(smoothstep(0.016, 0.03, depth)));
  const sFront = sAge.mul(0.19);
  const dry = smoothstep(sFront, sFront.add(0.05), sD).mul(sK);
  // x·x e não pow2: o pow do GLSL com base negativa dá NaN, e NaN × 0 não zera (o rio dos outros temas mudava).
  const sX = sD.sub(sFront).div(0.034);
  const sRing = exp(sX.mul(sX).negate()).mul(sK);
  const mud = bed.rgb.mul(0.45);
  const wet = mix(mix(seen.add(murk), foamCol, foam), mud, dry.mul(0.85)).add(foamCol.mul(sRing.mul(0.4)));
  // Beira congelada: a coluna rasa vira gelo, o leito fundo continua água.
  const ice = smoothstep(0.02, 0, depth).mul(U.snow);
  m.colorNode = mix(wet, vec3(0.86, 0.92, 0.96), ice.mul(0.85));
  // Normal do leito: a mesma do chão (quase "para cima", com o relevo fino do material do chão).
  const bedSlope = texture(waterTex, pBed.mul(0.45)).rg.sub(0.5).mul(0.12);
  const bedW = vec3(bedSlope.x.negate(), 1, bedSlope.y.negate()).normalize();
  const lit = mix(seen.mul(caustic).add(murk), foamCol, foam);
  const far = smoothstep(U.farGlint.y, U.farGlint.z, length(cameraPosition.sub(positionWorld)));
  // De perto a crista quebra em cintilas: o ruído fino da própria água recorta o brilho.
  const crumb = smoothstep(0.38, 0.62, n1.add(n2).mul(0.5)).mul(1.3);
  m.shade = {
    glint: mix(float(0.72), U.farGlint.x, far)
      .mul(mix(float(0.65), float(1), smoothstep(0.2, 0.75, abs(view.y))))
      .mul(mix(float(1), crumb, U.nearGlint.y.mul(float(1).sub(far)))),
    knee: U.nearGlint.x,
    bedN: cameraViewMatrix.mul(vec4(bedW, 0)).xyz.normalize(),
    lit: mix(lit, mud, dry.mul(0.85)).add(foamCol.mul(sRing.mul(0.4))),
    // Antes do anel, o espelho ainda não reflete o céu; no anel, reflete a mais (a água acabou de chegar e está lisa).
    sky: float(1).sub(dry.mul(0.92)).add(sRing.mul(0.7)),
  };

  // Rugosidade com o filtro de Kaplanyan: a variação da normal dentro do pixel vira
  // rugosidade (α² += 2σ²), então o brilho do sol não pisca quando as ondas ficam menores
  // que o pixel. Espuma é fosca e apaga o reflexo de tela.
  const dnx = dFdx(nW), dny = dFdy(nW);
  const kernel = min(dot(dnx, dnx).add(dot(dny, dny)).mul(0.5), 0.18);
  m.roughnessNode = mix(mix(float(0.05 ** 4).add(kernel).sqrt().sqrt(), float(0.6), foam), float(0.75), dry);
  ssrMask.set(m, mix(float(0.065), float(0.2), foam));
  // Luzes na água (estudo da luz): o reflexo de uma luz baixa numa água ondulada é um risco comprido que vem na direção de quem
  // olha. Cada ponto da água lê a luz dos lampiões (o alfa do mapa do chão) em três distâncias para o lado de lá, com o desvio da
  // onda: perto de uma casa acesa o rio ganha riscos mornos que tremem com a correnteza. Três leituras, sem passe; de dia vale 0.
  const away = p.sub(cameraPosition.xz).normalize();
  const lampAt = (reach: number, lod: number) => texture(groundMap.texture, p.add(away.mul(reach)).add(slope.mul(reach * 0.9)).div(GROUND_EXTENT * 2).add(0.5)).level(float(lod)).a;
  const lights = lampAt(0.1, 1).mul(0.4).add(lampAt(0.3, 1.6).mul(0.34)).add(lampAt(0.65, 2.4).mul(0.26));
  // A onda quebra o risco em traços (a face da onda virada para a luz reflete, a outra não).
  const dash = smoothstep(-0.25, 0.35, dot(slope, away).negate()).mul(0.75).add(0.25);
  m.emissiveNode = (U.glow as N).mul(lights.mul(dash).mul(U.lampGlint).mul(float(1).sub(pond.mul(0.8)))).mul(float(1).sub(foam)).mul(float(1).sub(dry));
  m.receivedShadowNode = shadowWithClouds;
  return m;
}

/** Cores da cachoeira (Theme.relief.fall): o World as põe ao trocar de tema. */
export const FALL = {
  tint: uniform(new THREE.Color('#9fd3ee')),
  foam: uniform(new THREE.Color('#f4f9ff')),
};

/**
 * Lâmina d'água de uma cachoeira (R3). Atributo `fdat` por vértice: x = altura de 0 (lábio) a 1 (pé), y = lado em unidades
 * do mundo, z = semente da queda. Fios alongados que escorrem em duas velocidades, faixas brancas mais largas, e mais branco
 * no lábio (água rasa e rápida) e no pé (respingo). O mesmo material de pedra, sol e sombra dos outros: sem GLSL.
 */
export function makeFallMaterial() {
  const m = new LitMaterial({ roughness: 0.32, metalness: 0, side: THREE.DoubleSide });
  m.positionNode = displaced();
  const d = attribute('fdat', 'vec4');
  const t = U.time;
  const y = positionWorld.y;
  const lat = d.y.add(d.z.mul(9.7));
  // Os padrões andam para baixo: a coordenada vertical soma o tempo, então a feição fixa em v desce com o relógio.
  const sA = texture(noiseTex, vec2(lat.mul(2.4), y.mul(0.5).add(t.mul(1.1)))).b;
  const sB = texture(noiseTex, vec2(lat.mul(3.7).add(0.37), y.mul(0.8).add(t.mul(1.7)).add(0.21))).b;
  const strand = smoothstep(0.38, 0.7, sA.mul(0.55).add(sB.mul(0.45)));
  const band = smoothstep(0.62, 0.9, texture(noiseTex, vec2(lat.mul(1.1).add(0.6), y.mul(0.22).add(t.mul(0.55)))).g);
  const v = d.x;
  const lip = smoothstep(0.35, 0, v);
  // Respingo no pé: na água da vizinha (v = 1) e, onde a casa vizinha ainda está vazia e a queda segue até o mar, no fim dela.
  const foot = smoothstep(0.7, 1, v).mul(float(1).sub(smoothstep(1.12, 1.4, v))).max(smoothstep(0.82, 1, v.div(d.w)));
  const tint = FALL.tint as N;
  const body = mix(tint.mul(0.82), tint.mul(1.22), strand);
  const white = clamp(band.mul(0.55).add(lip.mul(0.5)).add(foot.mul(0.75)).add(strand.mul(0.16)), 0, 1);
  const col = mix(body, FALL.foam as N, white);
  m.colorNode = col;
  // Um pouco de luz própria: de costas para o sol a queda ficava cinza; à noite ela apaga junto com o resto.
  m.emissiveNode = col.mul(float(0.24).mul(float(1).sub(U.night.mul(0.85))));
  // Rugosidade: espuma é fosca.
  m.roughnessNode = mix(float(0.28), float(0.7), white);
  m.receivedShadowNode = shadowWithClouds;
  return m;
}

/**
 * Sombra de contato ao pé das laterais: 1 longe da peça, ~0,2 junto da parede, em ~1,3 do pé (uma faixa larga e macia mais um beiral estreito colado na parede) (`d` = distância
 * do `seaMap`, que cada peça pinta ao assentar). O entorno e a laje das casas vazias usam a MESMA curva: sem
 * a laje a sombra sumia (a laje, clara e meio opaca, cobre toda a faixa onde ela cai).
 */
const footShade = (d: N): N => {
  const wide = float(1).sub(smoothstep(0.0, 1.3, d)).pow(1.5);
  const tight = float(1).sub(smoothstep(0.0, 0.35, d)).pow(2);
  // A penumbra larga se acumula dos dois lados de uma casa cercada.
  // Mantém o filete escuro encostado na parede, alivia o fundo do encaixe.
  return float(1).sub(wide.mul(boardClarity ? 0.44 : 0.66)).mul(float(1).sub(tight.mul(0.4)));
};
/**
 * No poço (casa vazia fechada) a sombra de contato pesa menos: cercado de paredes por todo lado, o fundo inteiro ficava cinza. No chão
 * seco o alívio é menor, para o vazio guardar o fundo, e some à noite (claro, ele lia como laguinho).
 */
const wellFoot = (foot: N, enc: N, sea: N): N => mix(foot, float(1), enc.mul(mix(float(0.42).mul(float(1).sub(U.night)), float(0.6), sea)));
/** Quanto a sombra de contato alivia no chão seco e quanto ela puxa para a cor do chão, de dia. */
const FOOT_EASE = 0.42;
const FOOT_HUE = 1.6;
/** O mesmo alívio na areia da praia, com a câmera perto. */
const BEACH_EASE = 0.6;
/**
 * Sombra de contato com a cor do chão: multiplicar por um cinza só tirava a cor junto com a luz, e o vazio lia como concreto. A luz que
 * sobra na sombra já bateu no próprio chão, então o canal mais forte dele cai menos que os outros. No seco ela também alivia; no mar só a
 * areia muda (a água é fria, e o corte de `hue` a deixa de fora). À noite fica a conta de antes.
 */
const footTint = (col: N, foot: N, sea: N): N => {
  const k = U.vazio.mul(float(1).sub(U.night));
  const top = max(max(col.x, col.y), col.z).max(0.001);
  // Só o chão quente ou verde puxa inteiro para a cor: o cinza frio, saturado, lia como água rasa.
  const hue = vec3(1).sub(col.div(top)).mul(smoothstep(-0.06, 0.1, max(col.x, col.y).sub(col.z).div(top)));
  // Na praia, só de perto: a faixa de areia ao pé da parede ficava marrom de lama.
  const beach = sea.mul(nearK()).mul(smoothstep(0.08, 0.3, float(1).sub(col.z.div(top))));
  return col.mul(vec3(mix(foot, float(1), k.mul(float(1).sub(sea).mul(FOOT_EASE).add(beach.mul(BEACH_EASE))))).pow(vec3(1).add(hue.mul(k.mul(FOOT_HUE)))));
};
/** Cor da laje das casas vazias: a do material com a sombra de contato no ponto, lida do mapa do mar (sem malha nem passe novo). */
export const slotFoot = (): N => {
  const at = positionWorld.xz.div(GROUND_EXTENT * 2).add(0.5);
  const foot = footShade(texture(seaMap.texture, at).r.mul(SEA_DMAX));
  return footTint(materialColor.toVar(), arteBuild.compiled ? wellFoot(foot, texture(wellMap.texture, at).r.mul(ARTE.poco), float(0)) : foot, slotSea);
};

/** Antisserrilhado do brilho do mar: quanto da variação da normal no pixel vira rugosidade (ao quadrado) e o teto dessa soma. */
const SEA_GLINT_K = 12;
const SEA_GLINT_MAX = 0.14;

/** 1 no lado sombreado (declive negativo), 0 no iluminado, sem salto no meio: escolhe o tom da luz do entorno pintado. */
const step01 = (v: N): N => smoothstep(0.25, -0.25, v);

/** O sol do entorno não deve disputar o foco com a ilha; a cor e a sombra continuam iluminadas. */
class SeaLighting extends THREE.PhysicalLightingModel {
  constructor(private gain: N) { super(); }

  direct(input: N, builder: N) {
    const previous = input.reflectedLight.directSpecular.toVar();
    super.direct(input, builder);
    input.reflectedLight.directSpecular.assign(mix(previous, input.reflectedLight.directSpecular, this.gain));
  }
}

class SeaMaterial extends THREE.MeshStandardNodeMaterial {
  glintGain: N = float(1);

  setupLightingModel() { return new SeaLighting(this.glintGain); }
}
/**
 * Terra incógnita: o vazio é um mapa antigo de pergaminho. Perto do tabuleiro (até o raio
 * explorado R), papel com grão e fibras e, junto da ilha (`U.grade`), a grade hexagonal a nanquim, tremida como feita à
 * mão; de R a R+4 a tinta desbota e o papel puxa para o sépia; além disso, uma névoa clara
 * rolando cobre o desconhecido e recua quando o mapa cresce.
 */
export function makeVoidMaterial() {
  const u = {
    bg: OPEN_SEA.bg,
    fill: uniform(new THREE.Color()),
    line: uniform(new THREE.Color()),
    center: OPEN_SEA.center,
    /** Raio explorado R (o World persegue o alvo com amortecimento). */
    radius: OPEN_SEA.radius,
    /** Entorno do tema (aos poucos): mar e areia, de 0 a 1; o resto é pergaminho. */
    sea: uniform(0),
    sand: uniform(0),
    /** Multiplicador da largura da faixa de areia do mar (a peça magra do Relevo estreita). */
    sandK: uniform(1),
    /** 1 = a areia vira chapada: capim seco com manchas de terra vermelha, no lugar das dunas (só vale com `sand` em 1). */
    cap: uniform(0),
    /** Cores do mar (raso e fundo), da areia e do céu refletido na água. */
    shallow: uniform(new THREE.Color('#5fd0c8')),
    deep: OPEN_SEA.deep,
    sandCol: uniform(new THREE.Color('#e6d4a6')),
    /** Terra que aparece em manchas na chapada. */
    earthCol: uniform(new THREE.Color('#a5603a')),
    /** Tom que multiplica o entorno seco (pergaminho, areia e chapada; o mar não): branco de dia; com a noite funda escurece e esfria (`NIGHT_DEEP.land`, posto pelo `applySky`). */
    landDim: uniform(new THREE.Color(1, 1, 1)),
    /** Quanto o mar do entorno escurece com a noite funda (1 = como sempre; `NIGHT_DEEP.sea`). */
    seaDim: OPEN_SEA.seaDim,
    sky: OPEN_SEA.sky,
    /** 1 = o brilho do sol no mar com teto pela variação da normal no pixel (padrão); 0 = como antes (`?brilho=base`). */
    glint: uniform(1),
    ...PAINTED,
  };
  // Parte iluminada (recebe a sombra do tabuleiro e a oclusão) e parte emissiva (a cor
  // do tema se mantém igual ao fundo e à névoa, que não são iluminados).
  const m = new SeaMaterial({ roughness: 1, metalness: 0 });
  m.envMapIntensity = 0;
  // O mapa acompanha também as reentrâncias e os vazios no interior da ilha.
  const coast = texture(seaMap.texture, positionWorld.xz.div(GROUND_EXTENT * 2).add(0.5)).r.mul(SEA_DMAX).toVar();
  const t = U.time;
  const view = cameraPosition.sub(positionWorld).normalize().toVar();
  // Tamanho do pixel no mundo, fora dos ramos: o detalhe miúdo (onda, tufo, ondulação da areia) some antes de virar granulado.
  const pixelFade = smoothstep(0.025, 0.11, length(fwidth(positionWorld.xz))).toVar();

  const grid = Fn(([fade1]: [N]) => {
    const p = positionWorld.xz;
    const qf = p.x.mul(2 / 3);
    const rf = p.x.div(-3).add(p.y.mul(0.57735027));
    const c = vec3(qf, qf.negate().sub(rf), rf);
    const rc = c.add(0.5).floor().toVar();
    const d = abs(rc.sub(c));
    const fixX = d.x.greaterThan(d.y).and(d.x.greaterThan(d.z));
    const fixY = d.y.greaterThan(d.z);
    rc.x.assign(select(fixX, rc.y.negate().sub(rc.z), rc.x));
    rc.y.assign(select(fixX.not().and(fixY), rc.x.negate().sub(rc.z), rc.y));
    rc.z.assign(select(fixX.not().and(fixY.not()), rc.x.negate().sub(rc.y), rc.z));
    const ctr = vec2(rc.x.mul(1.5), rc.z.add(rc.x.mul(0.5)).mul(1.7320508));
    const a = abs(p.sub(ctr));
    // Traço a mão: a distância ao hexágono treme um pouco ao longo da linha.
    const wobble = texture(noiseTex, p.mul(0.37)).b.sub(0.5).mul(0.03);
    const hd = max(a.y, a.x.mul(0.8660254).add(a.y.mul(0.5))).add(wobble);
    const aa = fwidth(hd).mul(1.2);
    const lineW = smoothstep(float(0.831).sub(aa), float(0.831), hd);
    const inner = float(1).sub(smoothstep(float(0.8).sub(aa), float(0.8), hd));
    const dist = length(p.sub(u.center));
    const band = smoothstep(u.radius, u.radius.add(4), dist);
    // No Relevo e na Terra a casa vazia é uma mancha sem contorno: lá a grade cobre a casa vizinha inteira, até a borda de fora.
    const reach = U.grade.add(vec2(0.8, 0.4).mul(U.land));
    const fade = boardClarity ? float(1).sub(smoothstep(1.1, 2.45, coast)) : float(1).sub(band).mul(float(1).sub(smoothstep(reach.x, reach.y, coast)));
    // Papel: grão miúdo e fibras compridas, ±3%.
    const grain = texture(noiseTex, p.div(4)).b.sub(0.5).mul(0.06);
    const fiber = texture(noiseTex, vec2(p.x.div(3), p.y.div(30))).g.sub(0.5).mul(0.04);
    const paper = float(1).add(grain).add(fiber);
    // Sépia como tinta multiplicativa (mantém o brilho da paleta, de dia e de noite).
    const sepia = mix(vec3(1), vec3(1.17, 1.02, 0.74), band.mul(0.35));
    const col = mix(u.bg, u.fill, inner.mul(fade).mul(0.9)).mul(sepia).mul(paper).toVar();
    // Terra incógnita pintada: junto da ilha o papel e a grade; longe da costa a aquarela do lugar, sob o traço.
    If(u.look.mul(U.campo).greaterThan(0.5), () => {
      // A cor do lugar chega até o pé da ilha, com metade da força que tem ao longe: com o papel puro ali, as casas livres dos Alpes liam
      // como ladrilho branco em volta do tabuleiro, e papel liso cercado de paredes, como laje.
      const away = max(smoothstep(0.15, 2.2, coast), nearK().mul(0.05).add(0.5));
      col.mulAssign(mix(vec3(1), u.wash, away).mul(mix(vec3(1), (lookMul(p, fade1) as N), away.mul(0.4).add(0.6))));
      // O desconhecido bem longe volta ao papel liso, para fundir no fundo sem linha.
      col.assign(mix(col, (u.bg as N).mul(sepia).mul(paper), smoothstep(u.radius.add(7), u.radius.add(17), dist)));
    });
    col.assign(mix(col, u.line, lineW.mul(fade).mul(float(1).sub(nearK().mul(0.7).mul(float(1).sub(U.night)))).mul(float(0.85).add(grain.mul(4)))));
    // Névoa do desconhecido: duas oitavas de ruído rolando devagar, um véu de 25% na cor do fundo clareada
    // (não branco: o vazio precisa de valor próprio contra o prado).
    const drift = vec2(U.time.mul(0.01), U.time.mul(0.006));
    const mist = texture(noiseTex, p.div(9).add(drift)).r.mul(0.65).add(texture(noiseTex, p.div(3.7).sub(drift.mul(1.7))).g.mul(0.35));
    const veil = smoothstep(u.radius.add(4), u.radius.add(7), dist).mul(smoothstep(0.3, 0.7, mist).mul(0.6).add(0.4));
    const haze = mix(mix(u.bg, vec3(1), 0.3), u.fill, U.night.mul(0.8));
    return mix(col, haze, veil.mul(0.25));
  });

  // Mar e areia em volta das peças: a distância até a peça mais próxima vem do `seaMap`
  // (0 em cima da peça, DMAX ou mais longe). Do tabuleiro para fora: faixa de areia, espuma
  // que lambe a areia, água rasa e turquesa que vai ficando funda; mais longe que o raio
  // explorado, tudo desbota para a cor do fundo, para o mar não parecer infinito.
  const p = positionWorld.xz;
  const d = coast;
  // Pacote de arte (A1): os nós abaixo marcados com `arte` só entram no shader com o pacote compilado (`arteBuild.compiled`, o padrão;
  // `?arte=base` não compila).
  const arte = arteBuild.compiled;
  let farN: N = smoothstep(u.radius.add(3), u.radius.add(11), length(p.sub(u.center)));
  // `?arte=fundo`: o mar desbota para o fundo mais longe, para o largo escuro aparecer antes da névoa.
  if (arte) farN = mix(farN, smoothstep(u.radius.add(6), u.radius.add(20), length(p.sub(u.center))), ARTE.fundo);
  const far: N = farN.toVar();
  // `?arte=poco`: 1 dentro de uma casa vazia fechada (`wellMap`, escrito pelo World na CPU), 0 fora.
  const enc: N = arte ? texture(wellMap.texture, p.div(GROUND_EXTENT * 2).add(0.5)).r.mul(ARTE.poco).toVar() : float(0);
  // As ondas só existem no mar: `If` sobre uniform (o mesmo para todo pixel), e fora dele a normal e a rugosidade ficam neutras.
  // `waveB` guarda o azul das três leituras para a espuma e a cor da água, sem ler de novo.
  const waveB: N = property('vec3', 'voidWaveB');
  const waves: N = Fn(() => {
    const pf = pixelFade.toVar();
    const fr = far.toVar();
    const en = (enc as N).toVar();
    const out = vec3(0, 0, 0.5).toVar();
    If(u.sea.greaterThan(0.5), () => {
      const big = texture(waterTex, p.mul(0.23).add(vec2(t.mul(-0.004), t.mul(0.006)))).toVar();
      const wA = texture(waterTex, p.div(1.35).add(vec2(t.mul(0.011), t.mul(-0.007)))).toVar();
      const wB = texture(waterTex, p.div(1.1).add(vec2(t.mul(-0.009).add(0.37), t.mul(0.008).add(0.61)))).toVar();
      waveB.assign(vec3(big.b, wA.b, wB.b));
      const wave = wA.rg.add(wB.rg).sub(1).mul(0.5);
      // Bancos largos de água calma, movidos pelo relógio do mundo. A onda miúda perde força antes de virar um pixel.
      const windPatch = texture(noiseTex, p.div(12).add(vec2(t.mul(0.002), t.mul(-0.001)))).g;
      const activity = smoothstep(0.34, 0.68, windPatch);
      const fineWave = mix(float(0.22), float(0.72), activity).mul(float(1).sub(pf.mul(0.75)));
      const oldSlope = wave.mul(0.5).add(big.rg.sub(0.5).mul(0.35));
      const calmSlope = wave.mul(0.5).mul(fineWave).add(big.rg.sub(0.5).mul(0.18));
      let slope: N = mix(oldSlope, calmSlope, u.glint).mul(u.sea).mul(float(1).sub(fr.mul(0.6)));
      // A lagoa do poço fica quase parada.
      if (arte) slope = slope.mul(float(1).sub(en.mul(0.7)));
      out.assign(vec3(slope, activity));
    });
    return out;
  })().toVar();
  const activity = waves.z;
  const nW = vec3(normalWorld.x.sub(waves.x), normalWorld.y, normalWorld.z.sub(waves.y)).normalize().toVar();
  m.normalNode = cameraViewMatrix.mul(vec4(nW, 0)).xyz.normalize();
  // Brilho do sol com teto (visual, rodada 2, item 1.4): com a câmera longe as ondas ficam menores que o pixel, a normal muda de um
  // pixel para o outro e o reflexo do sol vira um granulado que toma meio mar (Inverno de dia). A variação da normal dentro do pixel
  // entra na rugosidade (antisserrilhado de brilho: o reflexo se espalha e baixa em vez de piscar); de perto a normal quase não
  // varia de um pixel para o outro e o brilho fica como era.
  const nDx = dFdx(nW), nDy = dFdy(nW);
  const spread = dot(nDx, nDx).add(dot(nDy, nDy)).mul(SEA_GLINT_K).min(SEA_GLINT_MAX).mul(u.glint);
  const seaRough = mix(float(0.16), float(0.6), far);
  m.roughnessNode = mix(float(1), seaRough.mul(seaRough).add(spread).sqrt().min(1), u.sea);
  // Atenua o reflexo direto, sem apagar a espuma, o céu ou a aurora. Em vista rasante o brilho ocupa menos do quadro.
  const distanceFade = smoothstep(12, 48, length(cameraPosition.sub(positionWorld)));
  const grazing = smoothstep(0.8, 0.25, abs(view.y));
  const gain = mix(float(0.55), float(0.18), distanceFade).mul(mix(float(0.5), float(1), activity)).mul(float(1).sub(grazing.mul(0.35)));
  // A lagoa do poço fica quase parada e viraria um espelho: com o sol no ângulo do reflexo, ela inteira estourava em branco.
  m.glintGain = mix(float(1), arte ? gain.mul(float(1).sub(enc.mul(0.88))) : gain, u.sea.mul(u.glint));

  const seaLook = Fn(([pixel]: [N]) => {
    const big = { b: waveB.x }, wA = { b: waveB.y }, wB = { b: waveB.z };
    const wobble = big.b.sub(0.5).mul(0.2).add(wA.b.sub(0.5).mul(0.08));
    const dd = d.add(wobble);
    // Água: do raso turquesa ao fundo, acompanhando a distância; ondas escuras e claras.
    const depth = smoothstep(0.1, 2.6, dd);
    let water: N = mix(u.shallow, u.deep, depth.pow(0.7));
    if (arte) {
      // `?arte=fundo`: rampa longa (até 5,6 da costa, perto do limite do `seaMap`, em vez de 2,6) e, além dela, o largo que escurece
      // pela distância à ilha. A ilha passa a ser a parte clara da tela.
      const depthLong = smoothstep(0.05, 5.6, dd).pow(0.55);
      const open = smoothstep(u.radius.sub(1), u.radius.add(10), length(p.sub(u.center)));
      water = mix(water, mix(u.shallow, u.deep, depthLong), ARTE.fundo);
      water = mix(water, (u.deep as N).mul(vec3(0.55, 0.62, 0.72)), open.mul(ARTE.fundo).mul(0.75));
    }
    water = water.mul(float(0.9).add(wA.b.mul(0.2)).add(wB.b.mul(0.1)).sub(0.1));
    if (arte) {
      // Fundo à vista no raso: areia com marcas de onda e pedras escuras, através de uma água que absorve com a profundidade, e uma
      // cáustica fina, lenta e só de dia, até 0,75 da costa. Fora dos poços.
      const bedN = texture(noiseTex, p.mul(1.3)).b;
      const ripple = sin(p.x.mul(6).add(p.y.mul(2.5)).add(bedN.mul(7))).mul(0.5).add(0.5);
      const stones = smoothstep(0.7, 0.78, texture(noiseTex, p.mul(0.85).add(0.3)).g);
      const bed = u.sandCol.mul(float(0.72).add(ripple.mul(0.14)).add(bedN.mul(0.12))).mul(float(1).sub(stones.mul(0.5)));
      const open = ARTE.fundo.mul(float(1).sub(enc));
      // De perto o fundo some mais depressa: espalhado, virava um esfumado pardo em volta da ilha.
      water = mix(water, bed.mul(u.shallow.mul(0.7).add(0.42)), exp(dd.mul(mix(float(-2.6), float(-5.5), nearK()))).mul(open).mul(0.5));
      const c1 = texture(waterTex, p.mul(3.1).add(vec2(t.mul(0.012), t.mul(0.007)))).b;
      const c2 = texture(waterTex, p.mul(3.7).add(vec2(t.mul(-0.009), t.mul(0.011))).add(0.41)).b;
      const cShallow = float(1).sub(smoothstep(0.25, 0.75, dd)).mul(float(1).sub(pixel));
      water = water.add(smoothstep(0.05, 0, abs(c1.sub(c2))).mul(cShallow).mul(open).mul(float(1).sub(U.night)).mul(0.14));
    }
    if (AR.has('frente')) {
      // A frente no mar: chumbo e picado de gotas sob a chuva; na dianteira dela a rajada eriça a água em manchas (patas de gato).
      const w = (water as N).toVar();
      If(FRONT.on.greaterThan(0.001), () => {
        const rn = rainAt(p), sq = squallAt(p);
        const pit = texture(waterTex, p.mul(5.3).add(vec2(t.mul(0.13), t.mul(-0.11)))).b.mul(texture(waterTex, p.mul(4.1).add(vec2(t.mul(-0.12), t.mul(0.1)))).b);
        w.assign(mix(w, w.mul(vec3(0.72, 0.76, 0.8)).add(smoothstep(0.24, 0.42, pit).mul(FRONT.streak).mul(0.05)), rn.mul(FRONT.gloom.mul(1.6).min(1))));
        const g = smoothstep(0.5, 0.68, texture(noiseTex, p.mul(WIND_FREQ.gust * 1.6).sub(U.windDrift.mul(WIND_SPEED.gust * WIND_FREQ.gust * 1.6)).add(vec2(0.3, 0.1))).g).mul(sq);
        const comb = texture(waterTex, vec2(dot(p, vec2(FRONT.dir.y.negate(), FRONT.dir.x)).mul(0.9), dot(p, FRONT.dir).mul(3.4).sub(t.mul(0.35)))).b;
        w.assign(w.mul(float(1).sub(g.mul(0.2))).add(u.sky.mul(smoothstep(float(0.56).sub(FRONT.rough.sub(1).mul(0.06)), 0.74, comb)).mul(g).mul(FRONT.rough.mul(0.16)).mul(float(1).sub(U.night.mul(0.7)))));
      });
      water = w;
    }
    // Brilho do céu pela inclinação da onda (Fresnel simples): mais forte rente ao horizonte.
    const fres = float(1).sub(dot(view, nW).max(0)).pow(4).mul(0.85).add(0.04);
    water = mix(water, u.sky, fres.mul(float(1).sub(far)).mul(0.45));
    // Aurora boreal (Theme.skyFx): a cortina refletida no mar; some com `U.aurora` em 0.
    water = water.add(auroraSky(vec3(view.x.negate(), view.y, view.z.negate())).mul(float(1).sub(far)).mul(fres.mul(1.2).add(0.35)));
    if (arte) {
      // `?arte=nuvem`: reflexo das nuvens. O raio refletido sobe até a camada das nuvens e lê a mesma cobertura que faz a sombra
      // (`cloudCover`): manchas claras que andam no mar com as nuvens. Mais fraco onde o tema pede (`Theme.art.cloudGlint`); à noite quase somem.
      const R = reflect(view.negate(), nW);
      const at = p.add(R.xz.mul(float(CLOUD_BASE + 0.6).sub(positionWorld.y).div(R.y.max(0.08))));
      const cover = cloudCover(at);
      const cloudR = cover.puff.add(smoothstep(0.5, 0.72, cover.field).mul(0.35)).min(1);
      const veil = cloudR.mul(fres.mul(0.9).add(0.1)).mul(ARTE.nuvem).mul(ARTE.cloudGlint).mul(float(1).sub(far)).mul(float(1).sub(U.night.mul(0.8)));
      water = mix(water, mix(u.sky, vec3(1), 0.3).mul(float(1).sub(U.night.mul(0.7))), veil);
    }
    // Espuma: a faixa que avança e recua sobre a areia, mais a renda de dois ruídos.
    const lap = sin(t.mul(1.05).add(big.b.mul(10))).mul(0.06).add(0.3);
    const foamEdge = smoothstep(lap.sub(0.15), lap.sub(0.03), dd).mul(float(1).sub(smoothstep(lap, lap.add(0.17), dd)));
    const n1 = texture(waterTex, p.mul(2.1).add(vec2(t.mul(0.021), t.mul(-0.013)))).b;
    const n2 = texture(waterTex, p.mul(2.9).add(vec2(t.mul(-0.017), t.mul(0.019))).add(0.5)).b;
    const lace = smoothstep(0.09, 0, abs(n1.sub(n2))).mul(float(1).sub(smoothstep(0.35, 0.95, dd))).mul(smoothstep(0.1, 0.25, dd));
    let foam: N = max(foamEdge, lace.mul(0.8)).clamp(0, 1).mul(float(1).sub(far));
    // De perto a faixa cheia, larga e lisa, lia como fumaça (na sombra da ilha, roxa): fica o fio da onda e a renda atrás dele.
    const crisp = nearK().toVar();
    const torn = smoothstep(0.34, 0.6, n1.add(n2).mul(0.5).add(smoothstep(0.12, 0.0, abs(dd.sub(lap))).mul(0.3)));
    if (arte) {
      // `?arte=costa`: uma ou duas faixas finas de espuma que nascem na arrebentação e se afastam devagar (0,05 de fase por segundo do
      // mundo: cada faixa leva uns 20 s para sumir), quebradas pelo ruído e só até 1,1 da costa. Abaixo de um pixel elas apagam.
      const ph = dd.mul(1.6).sub(t.mul(0.05)).add(big.b.mul(0.9));
      const sph = fract(ph);
      const line = smoothstep(0.07, 0.02, min(sph, float(1).sub(sph))).mul(smoothstep(0.46, 0.62, n1.add(n2).mul(0.5).add(big.b.mul(0.35))));
      const bands = line.mul(float(1).sub(smoothstep(0.6, 1.1, dd))).mul(smoothstep(0.34, 0.46, dd)).mul(float(1).sub(pixel.mul(0.7))).mul(0.4);
      foam = mix(foam, max(max(foamEdge, lace.mul(0.6)), bands).clamp(0, 1).mul(float(1).sub(far)), ARTE.costa);
      foam = mix(foam, max(foamEdge.mul(torn), max(lace, bands)), crisp.mul(ARTE.costa).mul(float(1).sub(far)));
      foam = foam.mul(float(1).sub(enc.mul(0.85)));
    }
    const foamCol = vec3(0.97, 0.98, 1).mul(float(1).sub(U.night.mul(0.45)));
    // Areia molhada logo abaixo da espuma, seca mais perto da peça.
    const wet = smoothstep(0.0, 0.3, dd);
    const sandNear = mix(u.sandCol, u.sandCol.mul(0.78), wet);
    const shore = smoothstep(u.sandK.mul(0.34), u.sandK.mul(0.2), dd);
    let col: N = mix(water, sandNear, arte ? shore.mul(float(1).sub(enc.mul(0.9))) : shore);
    col = mix(col, foamCol, foam);
    if (arte) {
      // Poço: lagoa rasa e clara (o júri leu a água funda no poço como um buraco escuro). Fundo claro do tema, um anel mais claro colado
      // na parede, o céu refletido por cima e uma linha molhada fina no pé da parede. À noite a lagoa volta a ser água (clara ela brilhava).
      const rim = smoothstep(0.45, 0.05, dd);
      const floorC = mix(ARTE.lagoon, u.shallow, 0.25).mul(float(0.94).add(wA.b.mul(0.08)));
      const lagoon = mix(mix(floorC, floorC.mul(1.1).add(0.03), rim.mul(0.6)), u.sky, fres.mul(0.4).add(0.06)).add(foamCol.mul(smoothstep(0.09, 0.0, dd)).mul(0.3));
      col = mix(col, lagoon, enc.mul(float(1).sub(U.night.mul(0.6))));
    }
    // Longe: a cor do fundo (a mesma da névoa).
    return mix(col, u.bg.mul(0.9), far.mul(0.85));
  });

  const sandLook = Fn(([fade]: [N]) => {
    const col0 = vec3(0).toVar();
    If(u.look.mul(U.campo).greaterThan(0.5), () => {
      col0.assign(u.sandCol.mul(0.98).mul((lookMul(p, fade) as N)));
    }).Else(() => {
      // Dunas: cristas largas e rugas finas, ±7%; a areia escurece e desbota longe do tabuleiro.
      const big = texture(waterTex, p.mul(0.23).add(vec2(t.mul(-0.004), t.mul(0.006))));
      const ridge = sin(p.x.mul(0.7).add(p.y.mul(0.35)).add(big.b.mul(7)).mul(2.2)).mul(0.5).add(0.5);
      const fine = texture(noiseTex, p.mul(1.7)).b.sub(0.5);
      const shade = float(0.94).add(ridge.mul(0.09)).add(fine.mul(0.08));
      col0.assign(u.sandCol.mul(shade));
    });
    const dust = smoothstep(0.0, 0.45, d).mul(0.08);
    const farS = smoothstep(u.radius.add(6), u.radius.add(16), length(p.sub(u.center)));
    const col = mix(col0, u.sandCol.mul(0.8), dust);
    // À noite a duna esfria para o tom do luar (o `fill` da hora) em vez de virar um marrom chapado.
    const moonTint: N3 = vec3(0.82, 1.08, 1.55);
    const moon = mix(col, u.fill.mul(moonTint), U.night.mul(0.7));
    return mix(moon, u.bg.mul(0.95), farS.mul(0.8));
  });

  // Chapada (Theme.surround = 'chapada'): mar de capim seco. Faixas largas de capim mais claro e mais escuro levadas pelo
  // "vento", manchas de terra vermelha nos vãos e tufos finos; desbota para o fundo como a areia.
  const capimLook = Fn(([fade]: [N]) => {
    const col0 = vec3(0).toVar();
    If(u.look.mul(U.campo).greaterThan(0.5), () => {
      col0.assign(u.sandCol.mul((lookMul(p, fade) as N)));
    }).Else(() => {
      const wide = texture(noiseTex, p.div(6).add(vec2(0.17, 0.41))).r;
      const mid = texture(noiseTex, p.mul(0.55)).g;
      const fine = texture(noiseTex, p.mul(2.6)).b.sub(0.5);
      const streak = texture(noiseTex, vec2(p.x.mul(0.9).add(p.y.mul(0.35)), p.y.mul(0.12))).r.sub(0.5);
      const earth = smoothstep(0.58, 0.76, wide.mul(0.7).add(mid.mul(0.3))).mul(0.5);
      const grass = u.sandCol.mul(float(0.9).add(mid.mul(0.2)).add(streak.mul(0.18)).add(fine.mul(0.12)));
      col0.assign(mix(grass, u.earthCol.mul(float(0.95).add(fine.mul(0.1))), earth));
    });
    const col = col0;
    const dust = smoothstep(0.0, 0.45, d).mul(0.06);
    const farS = smoothstep(u.radius.add(6), u.radius.add(16), length(p.sub(u.center)));
    return mix(col.mul(float(1).sub(dust)), u.bg.mul(0.95), farS.mul(0.8));
  });

  // Só o visual do tema em uso é calculado: os `If` olham uniformes (iguais em todo pixel), então os outros não custam nada.
  const surround: N = Fn(() => {
    const fade = pixelFade.toVar();
    // Calculado pela primeira vez dentro de um `If`, um nó não vale fora dele: o que os ramos e o resto do material dividem (a costa,
    // o poço, o longe, a vista e a normal, que traz junto as ondas) nasce aqui. Só a atribuição garante a ordem: um `toVar()` sem
    // uso é descartado.
    property('vec3', 'voidNormal').assign(nW);
    property('vec3', 'voidView').assign(view);
    property('vec3', 'voidShared').assign(vec3(coast, far, enc));
    const out = vec3(0).toVar();
    If(u.sea.greaterThan(0.5), () => {
      out.assign(seaLook(fade).mul(u.seaDim));
    }).ElseIf(u.sand.greaterThan(0.5), () => {
      const dry = vec3(0).toVar();
      If(u.cap.greaterThan(0.5), () => {
        dry.assign(capimLook(fade).mul(u.landDim));
      }).Else(() => {
        dry.assign(sandLook(fade).mul(u.landDim));
      });
      if (boardClarity) {
        // Deixa areia e chapada mais discretas junto da ilha. O horizonte retoma a
        // cor da névoa e a noite conserva o luar. A paleta do terreno não muda.
        const k = float(1).sub(smoothstep(2, 6, d)).mul(float(1).sub(U.night)).mul(mix(1, 0.68, u.cap));
        const gray = dot(dry, vec3(0.2126, 0.7152, 0.0722));
        dry.assign(mix(dry, mix(dry, vec3(gray), 0.29).mul(vec3(0.76, 0.8, 0.86)), k));
      }
      if (AR.has('frente')) dry.assign(coated(wetColor(dry, wetAt(p).mul(0.8)), p, float(0.7).mul(float(1).sub(U.night.mul(0.75)))));
      out.assign(dry);
    }).Else(() => {
      const paper = (grid(fade).mul(u.landDim) as N).toVar();
      if (AR.has('frente')) paper.assign(coated(wetColor(paper, wetAt(p).mul(0.7)), p, float(0.6).mul(float(1).sub(U.night.mul(0.75)))));
      out.assign(paper);
    });
    return out;
  })().toVar();
  // Mar e areia usam a luz da cena (sol, sombra do tabuleiro). A areia guarda mais emissão que o mar:
  // sob o céu colorido de um tema (Marte) a parte iluminada sozinha tingiria demais a cor dela.
  const dim = float(1).sub(U.night.mul(0.7));
  const LIT = float(0.4).add(u.sea.mul(SEA_LIT - 0.4)).add(u.sand.mul(0.1));
  const emitK = mix(mix(float(1 - 0.4 * 0.95), float(SEA_EMIT).mul(dim), u.sea), float(0.45).mul(dim), u.sand);
  // Sombra de contato: o entorno escurece suave ao pé das laterais (distância do `seaMap`, que cada
  // peça pinta ao assentar), no lugar da faixa clara sem sombra sob as bordas.
  // No poço do pacote `?arte=poco`, a sombra de contato pesa menos e a lagoa guarda um pouco de luz própria: cercada de paredes, ela
  // ficava na sombra das peças e lia como buraco.
  const lit = footTint(surround, arte ? wellFoot(footShade(d), enc, u.sea) : footShade(d), u.sea).toVar();
  m.colorNode = lit.mul(LIT);
  m.emissiveNode = arte ? lit.mul(emitK.add(enc.mul(u.sea).mul(0.18).mul(dim))) : lit.mul(emitK);
  m.fog = true;
  // `?arte=nuvem`: a sombra das nuvens também cai no entorno (sem a chave ela para na beira da ilha).
  // Na névoa a sombra dura das árvores e da parede denunciava uma laje: de perto ela se espalha.
  const veil = u.look.mul(U.campo).mul(smoothstep(0, 0.001, PAINTED.drift)).mul(float(1).sub(u.sea)).mul(nearK()).mul(0.7);
  if (arte) m.receivedShadowNode = Fn(([shadow]: [N]) => mix(shadow, vec3(1), veil).mul(mix(float(1), cloudLight(positionWorld.xz), ARTE.nuvem))) as unknown as () => THREE.Node;
  return { material: m, u };
}

/**
 * Filtro de sombra suave: grade de 4×4 amostras com comparação bilinear do hardware
 * (cada uma já filtra 2×2), sem ruído. O PCF padrão do three gira 5 amostras por um
 * ruído fixo por pixel, que o antisserrilhado temporal não consegue suavizar.
 * O espalhamento usa `shadow.radius` (em texels).
 */
export const softShadowFilter = Fn(({ depthTexture, shadowCoord, shadow, depthLayer }: { depthTexture: THREE.DepthTexture; shadowCoord: N; shadow: THREE.LightShadow; depthLayer: N }) => {
  const mapSize = (reference('mapSize', 'vec2', shadow) as N).setGroup(renderGroup);
  const radius = (reference('radius', 'float', shadow) as N).setGroup(renderGroup);
  const step = vec2(1).div(mapSize).mul(radius);
  const tap = (ox: number, oy: number) => {
    let t: N = texture(depthTexture, shadowCoord.xy.add(vec2(ox, oy).mul(step)));
    if ((depthTexture as unknown as { isArrayTexture?: boolean }).isArrayTexture) t = t.depth(depthLayer);
    return t.compare(shadowCoord.z);
  };
  let sum: N = float(0);
  for (const oy of [-1.5, -0.5, 0.5, 1.5]) for (const ox of [-1.5, -0.5, 0.5, 1.5]) sum = sum.add(tap(ox, oy));
  return sum.div(16);
});
