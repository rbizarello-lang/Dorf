import * as THREE from 'three/webgpu';
import { Fn, If, texture3D, cameraProjectionMatrixInverse, cameraWorldMatrix, convertToTexture, diffuseColor, dot, float, getViewPosition, hash, length, max, min, mix, mrt, normalView, output, packNormalToRGB, pass, perspectiveDepthToViewZ, renderOutput, rtt, roughness, sample, screenCoordinate, screenSize, screenUV, select, smoothstep, uniform, unpackRGBToNormal, vec2, vec3, vec4, velocity } from 'three/tsl';
import { bilateralBlur } from 'three/addons/tsl/display/BilateralBlurNode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { denoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { godrays } from 'three/addons/tsl/display/GodraysNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { sharpen } from 'three/addons/tsl/display/SharpenNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { lut3D } from 'three/addons/tsl/display/Lut3DNode.js';
import { fsr1 } from 'three/addons/tsl/display/FSR1Node.js';
import { arteBuild } from './arte';
import { LUT_N } from './lut';
import { indirectShare, ssrMask, U } from './materials';
import { OrphanBuild } from './orphanBuilds';
import { sharpTaau } from './taau';

// Pós-processamento por perfil de qualidade, montado como um grafo de nós (RenderPipeline).
//   cinema: luz indireta SSGI (mais amostras), reflexos SSR na água em resolução cheia, raios de luz,
//          aberração cromática da lente e grão de filme (a supersamplagem vem de world.ts)
//   ultra: GTAO em meia resolução (16 amostras) + luz rebatida do chão (groundMap, um pouco mais forte)
//          + bloom + profundidade de campo + TRAA + o grão e a lente do Cinema; o céu na água vem do
//          Fresnel do material, sem SSGI, SSR nem raios de luz (que ficam no Cinema)
//   high:  GTAO em meia resolução + bloom + profundidade de campo + TRAA + o mesmo grão e lente
//          (GTAO lê a profundidade, que no WebGPU não pode ser multiamostrada: por isso TRAA, não MSAA)
//   (cinema, ultra e high também desenham o traço de tinta, o contorno dos objetos)
//   medium: MSAA 4× + gradação e vinheta (um passe barato)
//   low:   sem pipeline (desenho direto, com o MSAA do canvas)

export type Quality = 'cinema' | 'ultra' | 'high' | 'medium' | 'low';

interface Config {
  ao: number; // 0 = desligado; senão, escala de resolução
  gi: boolean; // SSGI: luz que rebate entre superfícies; já inclui a oclusão (substitui o GTAO)
  ssr: boolean;
  rays: boolean;
  bloom: boolean;
  dof: boolean;
  /** Desfoque de miniatura (tilt-shift): meia resolução, só pela posição vertical na tela. Barato; no lugar do `dof` na Alta e no Ultra. */
  tilt?: boolean;
  /** Traço de tinta (contorno); precisa ler a profundidade, então não combina com MSAA. */
  ink: boolean;
  aa: 'traa' | 'msaa' | 'fxaa';
  /** Grão e aberração, depois do TRAA. Barato: não mexe em amostras nem em resolução. */
  finish?: boolean;
  /** Cinema: mais amostras, reflexo em resolução cheia, e o acabamento (`finish`). */
  film?: boolean;
}

const CONFIG: Record<Exclude<Quality, 'low'>, Config> = {
  cinema: { ao: 0, gi: true, ssr: true, rays: true, bloom: true, dof: true, ink: true, aa: 'traa', film: true },
  ultra: { ao: 0.5, gi: false, ssr: false, rays: false, bloom: true, dof: false, tilt: true, ink: true, aa: 'traa', finish: true },
  high: { ao: 0.5, gi: false, ssr: false, rays: false, bloom: true, dof: false, tilt: true, ink: true, aa: 'traa', finish: true },
  medium: { ao: 0, gi: false, ssr: false, rays: false, bloom: false, dof: false, ink: false, aa: 'msaa' },
};

/** Traço mais leve de longe, nas casas miúdas da vista de jogo; `?tinta=base` (main.ts) o desliga. */
export const INK_SOFT = { on: true };
/** A nitidez do RCAS de antes da rodada 2 do visual (`?nitidez=base`). */
export const SHARP_BASE = 0.4;
/** Força da lente de antes (`P.lensBase` = 1), em UV. */
const LENS_BASE = 0.0028;
/** Nitidez do RCAS na ampliação nítida (FSR 1: 0 = a máxima, 2 = nenhuma); 0,25 foi a do protótipo da A9 (76% do detalhe a 60%). */
const UPSCALE_SHARPNESS = 0.25;

/** Força e limiar do brilho (bloom) de dia. */
export const BLOOM = 0.35;
/** Quanto da distância ao foco fica nítido no foco da Maquete (`P.macroDead`). */
export const MACRO_DEAD = 0.15;
export const BLOOM_THRESHOLD = 0.92;
/** De perto (`P.macroClose` = 1): quanto a zona nítida da Maquete ganha (fração da distância) e quanto o raio do borrão perde. */
const MACRO_CLOSE = { dead: 0.17, radius: 0.5 };

/** A vinheta de sempre (a `tinta` da miniatura a fecha mais, e ao desligar volta a este valor). */
export const VIGNETTE = 0.22;
/** Raio do borrão, em pixels da imagem cheia, a partir do qual o desfoque de miniatura entra (ver `P.blurPx`). */
const BLUR_PX = 1.5;

/** Parâmetros ajustáveis em tempo real (sem recompilar). */
export const P = {
  aoStrength: uniform(0.85),
  vignette: uniform(VIGNETTE),
  saturation: uniform(1.06),
  focus: uniform(10),
  focalLength: uniform(4),
  /** Força do desfoque de miniatura (0 a 1): some de perto, cheia no zoom aberto. */
  tilt: uniform(1),
  bokeh: uniform(1.2),
  bloomStrength: uniform(BLOOM),
  /** Limiar do brilho: desce à noite (estudo da luz), para as janelas e os lampiões ganharem o halo sem estourar o dia. */
  bloomThreshold: uniform(BLOOM_THRESHOLD),
  /** Curva de contraste da noite (0 = nenhuma): os tons baixos descem e os realces quentes ficam (`NIGHT_DEEP.curve`). */
  nightCurve: uniform(0),
  giStrength: uniform(0.8),
  reflection: uniform(0.9),
  /** Intensidade dos raios de luz; world.ts aumenta no amanhecer e no entardecer. */
  rays: uniform(0.25),
  rayColor: uniform(new THREE.Color(1, 0.95, 0.85)),
  /**
   * Nitidez devolvida depois do TRAA (RCAS): 0 = máxima, 2 = nenhuma. Com 0,4 a Alta saía ~30% menos nítida que a mesma cena
   * com MSAA (variância do laplaciano na ilha, `docs/propostas/visual-2/PLANO.md`); 0,15 devolve quase tudo sem serrilhar.
   * `?nitidez=base` volta ao 0,4 (`SHARP_BASE`).
   */
  sharpness: uniform(0.15),
  /** Miniatura contida (1, o padrão): as duas metades da tela com a faixa nítida larga e o desfoque a 60%. 0 = como antes (`?nitidez=base`). */
  crisp: uniform(1),
  /**
   * Estudo de miniatura (`?miniatura`, parte "foco"; `macro` = 1 liga): o desfoque de miniatura troca a faixa da tela pelo foco de
   * lente macro, medido na profundidade (nítido no plano do alvo da câmera, borrado para a frente e para o fundo). Desde o ponto 4 da
   * auditoria (dezembro de 2026) é um uniforme, não uma opção de montagem: ligar e desligar a Maquete na Alta, no Ultra e no Cinema
   * não refaz o pós (refazer compilava de 31 a 40 programas a cada troca, sem nunca reaproveitar os de antes, e segurava a tela
   * por segundos). Com 0 a imagem é a da faixa, a mesma de antes; o custo é uma leitura da profundidade por pixel no passe do desfoque.
   * `macroDead` e `macroSpan` = quanto da distância ao foco fica nítido e em quanto mais o desfoque chega ao máximo
   * (fração da profundidade do ponto); `macroNear` alarga a zona nítida do lado de cá do foco; `macroRadius` = raio máximo, em fração da altura da tela.
   */
  macro: uniform(0),
  macroDead: uniform(MACRO_DEAD),
  macroNear: uniform(1.5),
  macroSpan: uniform(0.4),
  // Metade do de antes (0,02 até 05/12/2026): o Roger achou o esmaecimento da Maquete forte demais e pediu 50% menos.
  macroRadius: uniform(0.01),
  /**
   * De perto (1) a zona nítida se abre e o borrão encolhe (26/12/2026: no zoom o Roger achou o embaçamento exagerado). O que fica na
   * tela é uma faixa da distância ao foco: a três casas da câmera ela vai de metade a uma vez e meia, e com a zona nítida de sempre
   * só uma tira no meio da tela saía limpa. O World a leva a 0 no zoom de jogo; `?foco=base` a deixa em 0.
   */
  macroClose: uniform(0),
  /**
   * Onde o desfoque de miniatura passa a usar a cópia em meia resolução: a imagem cheia fica até o raio do borrão passar de
   * `blurPx` pixels e some de vez em 3×. 0 = a regra de antes, que trocava pela meia resolução logo que a máscara saía do zero
   * e amolecia o alto e o pé da tela (`?nitidez=meia` e `?nitidez=base`).
   */
  blurPx: uniform(BLUR_PX),
  /**
   * Foco que acompanha a ilha (A5): a meia faixa nítida do desfoque de miniatura acima e abaixo do meio da tela (fração da altura).
   * 0,2 = a de sempre; o World a alarga até cobrir a ilha na tela (`isleTiltBand`), e `?foco=base` a deixa em 0,2.
   */
  tiltTop: uniform(0.2),
  tiltFoot: uniform(0.2),
  /**
   * Teto de linhas na conta da troca pela meia resolução (A5, tela 4K): o raio do borrão é fração da altura, mas `blurPx` é em pixels;
   * em 2160 linhas o mesmo borrão mede o dobro de pixels e a troca subia até 87% da altura, amolecendo o pé da tela. Com o teto em
   * 1080 a faixa nítida fica a mesma de 1080 a 2160 linhas; 0 = sem teto (`?foco=base`).
   */
  blurRows: uniform(1080),
  /**
   * Foco inclinado (`?miniatura=inclinado`): quanto a distância do foco muda de um lado ao outro da tela (x) e de cima a baixo (y),
   * em fração dela. (0, 0) = plano de foco de frente para a câmera, como sempre. Com x e y positivos a faixa nítida fica mais
   * estreita e corre na diagonal, como na foto de maquete com a lente basculada.
   */
  slant: uniform(new THREE.Vector2(0, 0)),
  /** Filtro do tema (atmos.filter): multiplica a imagem, canal a canal. */
  filter: uniform(new THREE.Vector3(1, 1, 1)),
  /** Gradação por hora (world.ts): os realces puxam para a cor do sol e as sombras para o tom oposto. */
  shade: uniform(new THREE.Color(1, 1, 1)),
  light: uniform(new THREE.Color(1, 1, 1)),
  /** Lente: deslocamento máximo de cada cor nas bordas da tela (fração da altura; ver `aberration`) e força do grão. */
  aberration: uniform(0.0007),
  /** 1 = a lente de antes (`LENS_BASE`, em fração da largura e sem teto), para capturas antes e depois (`?nitidez=base`). */
  lensBase: uniform(0),
  grain: uniform(0.032),
  /** Muda a cada quadro (world.ts): o grão não fica parado na tela. */
  grainSeed: uniform(0),
  /** Pixels do desenho por pixel da tela: o grão tem o tamanho de um pixel da tela, com ou sem supersamplagem. */
  grainCell: uniform(1),
  /** Traço de tinta: força (0 = sem contorno) e a cor da tinta (linear). */
  ink: uniform(0.9),
  inkColor: uniform(new THREE.Color(0.045, 0.03, 0.022)),
  /** Distâncias da câmera em que o traço começa a sumir e some de todo (world.ts, pelo zoom). */
  inkNear: uniform(20),
  inkFar: uniform(40),
  /** Conferência de valores (`?valor`): 1 = imagem em cinza. Sem efeito na Baixa (sem pós). */
  valor: uniform(0),
  /**
   * Pacote de arte (direção de arte, A1 e A2; só entram no grafo com o pacote compilado, o padrão): força da tabela de cor do tema depois da conversão para
   * sRGB (0 = desligada), largura do traço sobre a de hoje (1; o traço fino da A2 usa 0,5), quanto a linha leva a cor do próprio objeto
   * (0 = tinta quase preta) e o divisor da largura (a altura do desenho dividida por ele: 360 dá 3 px em 1080p e 6 em 4K; `?traco=N`).
   */
  lutMix: uniform(0),
  inkW: uniform(1),
  inkTint: uniform(0),
  /** Quanto o traço de longe leva a cor do próprio objeto (0 = tinta, como de perto); o World o sobe pelo zoom (`INK_SOFT`). */
  inkSoft: uniform(0),
  inkDiv: uniform(360),
};

/** Tabela de cor 3D do pacote `?arte=lut` (`LUT_N`³, RGBA8, 144 KB): o World a preenche com a gradação do tema (`fillLut`). */
const lutData = new Uint8Array(LUT_N * LUT_N * LUT_N * 4);
const lutTex = new THREE.Data3DTexture(lutData, LUT_N, LUT_N, LUT_N);
lutTex.format = THREE.RGBAFormat;
lutTex.type = THREE.UnsignedByteType;
lutTex.minFilter = lutTex.magFilter = THREE.LinearFilter;
lutTex.wrapS = lutTex.wrapT = lutTex.wrapR = THREE.ClampToEdgeWrapping;
lutTex.unpackAlignment = 1;
/** Copia a tabela (`lutTable` em `lut.ts`) para a textura do pós. */
export function fillLut(table: Uint8Array) {
  lutData.set(table);
  lutTex.needsUpdate = true;
}

/**
 * Máscara do reflexo no alfa da normal: só a água grava valores entre ~0,04 e ~0,09 (a
 * máscara própria dela, `ssrMask`); os outros materiais gravam a rugosidade (o vidro e o
 * cristal ficam em 0,2 ou mais; materiais sem PBR leem 0). A espuma apaga o reflexo.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const WATER_MASK = (r: any) => smoothstep(0.02, 0.04, r).mul(smoothstep(0.14, 0.09, r));

/**
 * Ombro suave: identidade até 0,8 e compressão exponencial até 1. As paletas dos temas
 * foram escolhidas sem tone mapping; curvas filmicas (AgX, ACES, Neutral) mudam os tons
 * médios e escuros. Esta só atua nos realces (bloom, brilhos na água).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const shoulder = (x: any) => {
  const a = 0.8;
  return x.min(a).add(float(1).sub(x.sub(a).max(0).div(1 - a).negate().exp()).mul(1 - a));
};

/** Luminância linear em que a curva da noite não mexe: o chão ao luar fica logo abaixo e o chão aceso pelos lampiões, acima. */
const NIGHT_PIVOT = 0.085;

/**
 * Vinheta, gradação por zona, saturação e o ombro, em espaço linear. Os realces ganham um
 * toque da cor do sol e as sombras um do tom oposto (na tarde: realce dourado, sombra azulada,
 * como numa foto com o céu iluminando a sombra); no escuro profundo a cor some um pouco.
 */
const grade = Fn(([c]: [ReturnType<typeof vec4>]) => {
  const p = screenUV.sub(0.5).mul(vec2(1, 1.15));
  const v = smoothstep(0.9, 0.25, length(p));
  const lit = c.rgb.mul(mix(float(1).sub(P.vignette), float(1), v));
  const l = dot(lit, vec3(0.299, 0.587, 0.114));
  // O luar esfria só os tons baixos; a cor quente de lampiões e janelas continua nos realces.
  const moonShade = mix(vec3(1), vec3(0.86, 0.98, 1.18), U.night.mul(smoothstep(0.28, 0.035, l)));
  const rgb = lit.mul(mix(vec3(1), P.shade, smoothstep(0.3, 0.02, l))).mul(mix(vec3(1), P.light, smoothstep(0.35, 0.85, l)))
    .mul(mix(P.filter, vec3(1), U.night.mul(0.6))).mul(moonShade);
  const sat = P.saturation.mul(smoothstep(0, 0.06, l).mul(0.12).add(0.88));
  // Noite funda (estudo da luz): uma curva de potência em volta do pivô (expoente 1 + curva). Abaixo dele os tons descem, acima
  // sobem, e em volta dele o contraste cresce: a noite deixa de ser um azul médio de ponta a ponta, o lado de sombra escurece e o
  // que está aceso continua aceso. Com a curva em 0 o fator é 1.
  const deep = l.max(1e-4).div(NIGHT_PIVOT).pow(P.nightCurve).clamp(0.4, 1.25);
  const out = shoulder(mix(vec3(l), rgb, sat).mul(deep));
  // `?valor`: a imagem em cinza, para conferir a estrutura de valores (claro e escuro) antes da cor.
  return vec4(mix(out, vec3(dot(out, vec3(0.2126, 0.7152, 0.0722))), P.valor), c.a);
});

/**
 * Aberração cromática lateral, como numa lente: o vermelho abre e o azul fecha em direção às
 * bordas, com o deslocamento crescendo com o quadrado da distância ao centro (nada no meio).
 *
 * A distância é medida em meias alturas da tela e para de crescer em 1 (`P.aberration` = o deslocamento máximo de cada canal,
 * em fração da altura: 0,0007 dá ~0,75 px em 1080p). Antes a conta era em UV, com a largura inteira: numa janela larga a franja
 * vermelha e ciano chegava a 1,7 px por canal nas laterais e 2,7 px nos cantos, e toda aresta ali saía dobrada (lia como
 * serrilhado e falta de foco). `P.lensBase` = 1 volta a essa conta (`?nitidez=base`).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const aberration = (tex: any) =>
  Fn(() => {
    const d = screenUV.sub(0.5);
    const aspect = screenSize.x.div(screenSize.y);
    const e = vec2(d.x.mul(aspect), d.y).mul(2);
    const r = length(e).max(1e-4);
    const amt = r.mul(r).min(1).mul(P.aberration);
    const off = vec2(e.x.div(aspect), e.y).div(r).mul(amt);
    const wide = d.mul(dot(d, d).mul(LENS_BASE).mul(2));
    const o = mix(off, wide, P.lensBase);
    const c = tex.sample(screenUV);
    return vec4(tex.sample(screenUV.add(o)).r, c.g, tex.sample(screenUV.sub(o)).b, c.a);
  })();

/** Distância do foco no pixel: a do alvo da câmera, inclinada por `P.slant` (zero = a mesma em toda a tela). */
const slanted = () => P.focus.mul(float(1).add(dot(screenUV.sub(0.5), P.slant)));

/**
 * Opção do estudo de miniatura que vale na montagem (trocar pede refazer o pós, e o `World` só o refaz na Média): `mediumTilt` dá à
 * Média a faixa de desfoque leve (8 amostras). Desligada, a Média compila como sempre e não paga o passe. O foco macro e o foco
 * inclinado são uniformes (`P.macro`, `P.slant`): com (0, 0) o `slanted()` dá o próprio `P.focus`.
 */
export const postOptions = {
  mediumTilt: false,
  /**
   * Ampliação nítida (A9, `?amplia=fsr`): na Média, a cena é desenhada na resolução do nível e o FSR 1 (EASU + RCAS) a leva à
   * densidade da tela, em vez de o navegador esticar o quadro. A escala muda ao vivo (`Post.setScale`), sem recompilar.
   */
  upscale: false,
  /**
   * Reconstrução temporal (TAAU) na Alta: a cena, a oclusão e o traço são desenhados numa fração do quadro (`taauSplit`, por
   * `Post.setScale`) e o antisserrilhado temporal os leva ao tamanho da tela. O World a liga numa placa que desenha os pixels da tela.
   */
  taau: false,
};

/**
 * Desfoque de miniatura (tilt-shift): a imagem nítida numa faixa horizontal no meio da tela e
 * borrada para o alto e para o pé, o ar de maquete das referências. Custa uma cópia em meia
 * resolução (média de 4 amostras) e uma passada de 16 amostras em espiral, onde o raio do borrão
 * passa de `P.blurPx` pixels: sem profundidade, então não há halo em volta das peças, e o centro sai idêntico.
 * A câmera orbital mantém o foco no centro da tela, então a faixa nítida segue o foco sozinha.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tiltShift = (full: any, viewZ: any, taps = 16) => {
  const texel = vec2(1).div(vec2(full.size(0)));
  const half = rtt(
    Fn(() => {
      const o = texel.mul(0.5);
      const s = full.sample(screenUV.add(vec2(o.x, o.y))).add(full.sample(screenUV.add(vec2(o.x.negate(), o.y)))).add(full.sample(screenUV.add(vec2(o.x, o.y.negate())))).add(full.sample(screenUV.sub(o)));
      return s.mul(0.25);
    })(),
    null,
    null,
    { resolutionScale: 0.5 },
  );
  const out = Fn(() => {
    const dyS = screenUV.y.sub(0.5);
    const dy = dyS.abs();
    // A faixa nítida tem 40% da altura da tela e o desfoque máximo é 60%, nas duas metades; daí para as bordas ele cresce com
    // a potência 1,5. O `screenUV.y` cresce para BAIXO: `foot` é a metade de baixo da tela (a peça perto da câmera e a pilha).
    // Antes (`P.crisp` = 0) só o pé tinha essa faixa larga; a metade de cima (o tabuleiro distante) ficava com a faixa de 22% e
    // o desfoque cheio, o contrário do que se queria, e o alto da ilha perdia metade da nitidez no zoom de jogo.
    const foot = dyS.greaterThan(0);
    // A5: a meia faixa nítida segue a ilha na tela (`P.tiltTop`, `P.tiltFoot`; 0,2 = a de sempre).
    const half0 = select(foot, P.tiltFoot, mix(float(0.11), P.tiltTop, P.crisp));
    const span = select(foot, float(0.3), mix(float(0.39), float(0.3), P.crisp));
    const gain = select(foot, float(0.6), mix(float(1), float(0.6), P.crisp));
    let m: any = dy.sub(half0).div(span).clamp(0, 1).pow(1.5).mul(gain).mul(P.tilt); // eslint-disable-line @typescript-eslint/no-explicit-any
    let radius: any = m.mul(0.016); // eslint-disable-line @typescript-eslint/no-explicit-any
    // Foco de lente macro (estudo de miniatura, `P.macro`): o desfoque cresce com a distância ao plano do foco, dividida pela
    // profundidade do ponto (o círculo de confusão de uma lente fina vai com |1/foco - 1/z|). Sem a profundidade (Média, com MSAA)
    // só existe a faixa.
    if (viewZ) {
      const z = viewZ.negate().max(1e-3);
      // Para a frente do foco a zona nítida é mais larga (`macroNear` × a de trás): é ali, perto de quem joga, que as peças entram.
      const off = z.sub(slanted()).div(z);
      const mm = off.abs().sub(P.macroDead.add(P.macroClose.mul(MACRO_CLOSE.dead)).mul(select(off.lessThan(0), P.macroNear, float(1)))).div(P.macroSpan).clamp(0, 1).pow(1.3);
      const on = P.macro.greaterThan(0.5);
      m = select(on, mm, m);
      radius = select(on, mm.mul(P.macroRadius).mul(float(1).sub(P.macroClose.mul(MACRO_CLOSE.radius))), radius);
    }
    const sharp = full.sample(screenUV);
    // Raio em fração da altura da tela, com o x corrigido pela proporção.
    const aspect = vec2(texel.x.div(texel.y), 1);
    // A mistura vai pelo tamanho do borrão em pixels, não pela máscara: o borrão lê a cópia em MEIA resolução, e com a regra de
    // antes (`smoothstep(0, 0.1, m)`, `?nitidez=base`) a imagem já trocava pela meia resolução onde o raio mal passava de um
    // pixel. No zoom de jogo isso amolecia o alto e o pé da tela inteiros (58% da altura), sem desfoque que se visse; no foco
    // macro da Maquete a zona nítida escapava disso, e era por isso que ela parecia mais definida. Agora a imagem fica a cheia
    // até o raio do borrão passar de `BLUR_PX` pixels da imagem cheia (perto de um texel da meia resolução).
    // Contado como numa tela de no máximo `P.blurRows` linhas (A5): em 4K o pé da tela não amolece antes do que em 1080p. O foco
    // macro da Maquete fica como era.
    const rows = float(1).div(texel.y);
    const px = radius.mul(select(P.blurRows.greaterThan(0).and(P.macro.lessThan(0.5)), min(rows, P.blurRows), rows));
    const blend = select(P.blurPx.greaterThan(0), smoothstep(P.blurPx, P.blurPx.mul(3), px), smoothstep(0, 0.1, m)).toVar();
    // Na faixa nítida, que é boa parte da tela, as amostras do borrão não acontecem. O nível vai explícito: o ramo muda de pixel para
    // pixel (a cópia não tem mipmaps, então é a mesma leitura).
    const rgb = vec3(sharp.rgb).toVar(), reach = aspect.mul(radius).toVar();
    If(blend.greaterThan(0), () => {
      let acc: any = vec3(0); // eslint-disable-line @typescript-eslint/no-explicit-any
      for (let i = 0; i < taps; i++) {
        // Espiral de girassol: amostras bem espalhadas sem padrão de grade.
        const a = i * 2.39996323;
        const r = Math.sqrt((i + 0.5) / taps);
        acc = acc.add(half.sample(screenUV.add(vec2(Math.cos(a) * r, Math.sin(a) * r).mul(reach))).level(float(0)).rgb);
      }
      rgb.assign(mix(rgb, acc.div(taps), blend));
    });
    return vec4(rgb, sharp.a);
  })();
  return { out, full, half };
};

/**
 * Grão de filme em sRGB, mais forte nos meios-tons (some no preto e no branco), com o tamanho
 * de um pixel da tela e um padrão novo a cada quadro.
 */
const grain = Fn(([c]: [ReturnType<typeof vec4>]) => {
  const px = screenCoordinate.xy.div(P.grainCell).floor();
  const n = hash(px.x.add(px.y.mul(4096)).add(P.grainSeed)).sub(0.5);
  const l = dot(c.rgb, vec3(0.299, 0.587, 0.114)).clamp(0, 1);
  return vec4(c.rgb.add(n.mul(P.grain).mul(l.mul(float(1).sub(l)).mul(4))), c.a);
});

/** Ruído triangular de ±1 nível de 8 bits, depois da conversão para sRGB: tira as faixas do céu e da névoa. */
const dither = Fn(([c]: [ReturnType<typeof vec4>]) => {
  const px = screenCoordinate.xy.floor();
  const seed = px.x.add(px.y.mul(4096));
  const n = hash(seed).add(hash(seed.add(4194304))).sub(1);
  return vec4(c.rgb.add(n.div(255)), c.a);
});

/**
 * Normal da cena para GTAO, SSGI e SSR. O WebGPU limita a 32 bytes por amostra o total das
 * saídas (cada RGBA8 conta 8): cor, normal, difusa e velocidade já ocupam tudo, então a
 * rugosidade (máscara da água) vai no alfa; sem reflexos, o alfa leva a parte indireta da
 * luz (ver `indirectShare`). Materiais transparentes (partículas, casas vazias) saem com
 * alfa 0: a mistura usa o alfa de cada saída e a normal de trás fica intacta; antes, cada
 * partícula deixava um quadrado de normal errada na oclusão.
 */
const sceneNormal = (withRoughness: boolean) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Fn((builder: any) => {
    const m = builder.material as (THREE.Material & { roughness?: number }) | null;
    if (m?.transparent) return vec4(0);
    const mask = m && ssrMask.get(m);
    return vec4(packNormalToRGB(normalView), !withRoughness ? indirectShare(m) : mask ? mask : m?.roughness !== undefined ? roughness : float(1));
  })();

/**
 * Traço de tinta, como o contorno desenhado do Dorfromantik. Cada pixel olha os vizinhos até
 * `w` pixels (3 em 1080p, 6 em 4K): se algum está bem mais longe, o pixel é a silhueta de um
 * objeto à frente e escurece na cor dele (o traço fica do lado do objeto, não do fundo). Com a
 * normal, as quinas vivas (canto de parede, beiral) ganham um traço mais leve; as facetas do
 * chão e das copas dobram menos que o limiar. Vem antes do TRAA, que o antisserrilha.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ink = (input: any, depth: any, normal: any, camera: THREE.PerspectiveCamera) =>
  Fn(() => {
    // Lido a cada quadro: no passeio na rua o plano próximo chega mais perto.
    const near = uniform(camera.near).onRenderUpdate(() => camera.near);
    const far = uniform(camera.far);
    const size = vec2(depth.size(0));
    // Com o pacote de arte compilado (o padrão) a largura passa por `P.inkDiv` e `P.inkW` (abaixo de 1 o piso de 2 px desce a 1 px);
    // com `?arte=base`, a conta de antes.
    const w = arteBuild.compiled ? max(select(P.inkW.lessThan(1), float(1), float(2)), size.y.div(P.inkDiv).mul(P.inkW).round()) : max(float(2), size.y.div(360).round());
    const px = vec2(1).div(size);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const distAt = (uv: any) => perspectiveDepthToViewZ(depth.sample(uv).r, near, far).negate();
    const dc = distAt(screenUV);
    // Oito direções na distância w e quatro na metade: a linha fica cheia também na diagonal.
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
    const offs = [...dirs.map(([x, y]) => px.mul(vec2(x, y)).mul(w)), ...dirs.slice(0, 4).map(([x, y]) => px.mul(vec2(x, y)).mul(w.mul(0.5).ceil()))];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let gap: any = float(0);
    // Modo Relevo: o traço fica só na silhueta da ilha (o que está atrás é o mar ou o céu); a divisa entre uma peça e a vizinha, que
    // é chão contra chão, quase some. `back` = o quanto o pixel mais fundo da vizinhança é fundo de mar (abaixo do chão das peças) ou céu.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let back: any = float(0);
    for (const o of offs) {
      const uv = screenUV.add(o);
      const g = distAt(uv).sub(dc);
      const raw = depth.sample(uv).r;
      const wy = cameraWorldMatrix.mul(vec4(getViewPosition(uv, raw, cameraProjectionMatrixInverse), 1)).y;
      const isBack = max(smoothstep(-0.3, -0.36, wy), smoothstep(0.985, 0.999, raw));
      back = select(g.greaterThan(gap), isBack, back);
      gap = max(gap, g);
    }
    // Salto relativo: o chão visto de lado varia pouco por pixel; uma casa contra o chão, muito.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let e: any = smoothstep(0.015, 0.04, gap.div(dc)).mul(mix(float(1), mix(float(0.15), float(1), back), U.rock));
    if (normal) {
      const nc = unpackRGBToNormal(normal.sample(screenUV).rgb);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let bend: any = float(0);
      for (const o of offs.slice(8)) bend = max(bend, float(1).sub(dot(nc, unpackRGBToNormal(normal.sample(screenUV.add(o)).rgb))));
      e = max(e, smoothstep(0.3, 0.6, bend).mul(mix(float(0.5), float(0.2), U.rock)));
    }
    e = e.mul(smoothstep(P.inkFar, P.inkNear, dc)).mul(P.ink).mul(float(1).sub(P.inkSoft.mul(0.15)));
    // Quase só tinta, com um pouco da cor do objeto: escuro também sobre a mata escura.
    let line = mix(input.rgb.mul(0.3), P.inkColor, 0.7);
    // `?arte=traco` (A2): a linha puxa para a cor do próprio objeto, escurecida, em vez da tinta quase preta.
    if (arteBuild.compiled) line = mix(line, input.rgb.mul(0.42), P.inkTint);
    line = mix(line, input.rgb.mul(0.52), P.inkSoft);
    return vec4(mix(input.rgb, line, e), input.a);
  })();

/** Cor difusa da cena (rebatimento do SSGI) e, no alfa, a parte indireta da luz. */
const sceneDiffuse = Fn((builder: { material: THREE.Material | null }) => {
  const m = builder.material;
  return m?.transparent ? vec4(0) : vec4(diffuseColor.rgb, indirectShare(m));
})();

/**
 * Oclusão com rebatimento colorido (Jimenez et al., 2016): uma superfície clara devolve aos
 * cantos parte da luz que a oclusão tira, na cor dela. O pé da grama fica verde-escuro, não cinza.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const multiBounce = (occ: any, albedo: any) => {
  const a = albedo.mul(2.0404).sub(0.3324);
  const b = albedo.mul(-4.7951).add(0.6417);
  const c = albedo.mul(2.7552).add(0.6903);
  return max(vec3(occ), occ.mul(a).add(b).mul(occ).add(c).mul(occ));
};

export interface Post {
  /** Compila em segundo plano o programa de uma malha da cena que ainda não apareceu, com as saídas do passe da cena. */
  prepareMesh(mesh: THREE.Mesh): Promise<void>;
  pipeline: THREE.RenderPipeline;
  /** A cena grava a cor difusa (saída `diffuse`) para a luz indireta. */
  gi: boolean;
  /** Há média temporal (TRAA): o ruído que muda a cada quadro some. */
  temporal: boolean;
  /** Fração do lado em que a cena é desenhada (1 = a do quadro). Só age no pós montado com a ampliação nítida ou com o TAAU; muda sem recompilar. */
  setScale(s: number): void;
  dispose(): void;
}

/** Efeitos que `?fx=` pode ligar um a um (depuração de custo): ao, gi, ssr, rays, traa, msaa, bloom, dof (só o Cinema), tilt (miniatura da Alta e do Ultra), ink, finish, film. */
export const FX_FLAGS = ['ao', 'gi', 'ssr', 'rays', 'traa', 'msaa', 'bloom', 'dof', 'tilt', 'ink', 'finish', 'film'] as const;

/**
 * A projeção sem o tremor do TRAA, num objeto só. O TRAA e o TAAU a entregam ao vetor de movimento no começo do passe e a tiram no fim,
 * e o three escolhe entre ela e a da câmera ao MONTAR o material: o que era compilado em segundo plano (`prepareMesh`), entre dois
 * passes, ficava com a da câmera. Eram dois defeitos: o tremor entrava no movimento da malha (a história do pixel lida fora do lugar)
 * e o programa não era o mesmo do quadro, então a peça compilava de novo na estreia. Sem o TRAA ninguém lê a velocidade.
 */
const steadyProjection = new THREE.Matrix4();
velocity.setProjectionMatrix(steadyProjection);
velocity.setProjectionMatrix = (m) => {
  if (m) steadyProjection.copy(m);
};

/**
 * `rayLight` é a luz cujo mapa de sombra os raios percorrem. Precisa ser uma DirectionalLight
 * com sombra própria: as cascatas do sol (CSMShadowNode) não expõem um mapa único.
 * `clouds` é a cena das nuvens, desenhada por cima da cena principal.
 */
export function buildPost(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, q: Exclude<Quality, 'low'>, fx?: string[], rayLight?: THREE.DirectionalLight, clouds?: THREE.Scene): Post {
  const cfg: Config = fx
    ? { ao: fx.includes('ao') ? CONFIG[q].ao || 0.5 : 0, gi: fx.includes('gi'), ssr: fx.includes('ssr'), rays: fx.includes('rays'), bloom: fx.includes('bloom'), dof: fx.includes('dof'), tilt: fx.includes('tilt'), ink: fx.includes('ink') && !fx.includes('msaa'), aa: fx.includes('traa') ? 'traa' : fx.includes('msaa') ? 'msaa' : 'fxaa', finish: fx.includes('finish'), film: fx.includes('film') }
    : { ...CONFIG[q] };
  if (!rayLight) cfg.rays = false;
  // Estudo de miniatura: a Média ganha a faixa de desfoque, com metade das amostras e sem ler a profundidade (o passe dela tem MSAA).
  const lightTilt = q === 'medium' && !fx && postOptions.mediumTilt;
  if (lightTilt) cfg.tilt = true;
  const disposables: { dispose(): void }[] = [];
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera, { samples: cfg.aa === 'msaa' ? 4 : 0 });
  let overPass: ReturnType<typeof pass> | null = null;
  let overBase = 1;
  const temporalUp = postOptions.taau && q === 'high' && cfg.aa === 'traa';
  /** O que mais muda de tamanho com a cena sob o TAAU (`setScale`). */
  const follow: ((s: number) => void)[] = [];
  disposables.push(scenePass);
  const outputs: Record<string, unknown> = { output };
  if (cfg.ao || cfg.gi || cfg.ssr) outputs.normal = sceneNormal(cfg.ssr);
  // Alfa 0 pelo mesmo motivo da normal (partículas, casas vazias); as opacas gravam sem
  // mistura e levam no alfa a parte indireta da luz.
  if (cfg.gi) outputs.diffuse = sceneDiffuse;
  if (cfg.aa === 'traa') outputs.velocity = velocity;
  if (Object.keys(outputs).length > 1) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sceneMrt = mrt(outputs as any);
    // Sem isto, só a saída `output` mistura: as outras são sobrescritas até por partículas.
    // Com a mistura do material, o alfa 0 dos transparentes deixa a normal e a difusa intactas.
    for (const k of ['normal', 'diffuse']) if (outputs[k]) sceneMrt.setBlendMode(k, new THREE.BlendMode(THREE.MaterialBlending));
    scenePass.setMRT(sceneMrt);
  }
  if (outputs.normal) scenePass.getTexture('normal').type = THREE.UnsignedByteType;
  if (cfg.gi) scenePass.getTexture('diffuse').type = THREE.UnsignedByteType;
  if (cfg.aa === 'traa') scenePass.getTexture('velocity').type = THREE.HalfFloatType;

  const color = scenePass.getTextureNode('output');
  const depth = scenePass.getTextureNode('depth');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let node: any = color;
  const nrm = outputs.normal ? scenePass.getTextureNode('normal') : null;
  const normalOf = nrm ? sample((uv) => unpackRGBToNormal(nrm.sample(uv).rgb)) : null;
  // Parte indireta da luz em cada pixel: a oclusão só escurece essa parte da cor.
  const diffuse = cfg.gi ? scenePass.getTextureNode('diffuse') : null;
  const share = diffuse ? diffuse.a : nrm && !cfg.ssr ? nrm.a : float(1);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const occlude = (rgb: any, occ: any) => rgb.mul(vec3(1).sub(vec3(1).sub(occ).mul(share)));

  if (cfg.gi && normalOf) {
    // Luz indireta: a cor das superfícies vizinhas tinge as sombras (grama sob as casas,
    // telhado colorido sobre a parede). O canal alfa traz a oclusão.
    const g = ssgi(color, depth, normalOf, camera);
    // No Cinema, mais direções e passos: menos ruído para o TRAA limpar.
    g.sliceCount.value = cfg.film ? 3 : 2;
    g.stepCount.value = cfg.film ? 16 : 12;
    g.radius.value = 3;
    g.thickness.value = 0.35;
    g.giIntensity.value = 4;
    g.aoIntensity.value = 1;
    g.useTemporalFiltering = cfg.aa === 'traa';
    disposables.push(g);
    // Sem o rebatimento colorido da oclusão: aqui a luz rebatida vem do próprio SSGI.
    const occ = mix(float(1), g.a, P.aoStrength);
    // A luz rebatida entra só onde há oclusão (sob as copas, junto às paredes). No chão
    // aberto e ondulado, o SSGI soma o próprio chão iluminado e apagaria as sombras longas.
    const bounce = diffuse!.rgb.mul(g.rgb).mul(P.giStrength).mul(float(1).sub(g.a));
    node = vec4(occlude(color.rgb, occ).add(bounce), color.a);
  }

  if (cfg.ao && normalOf) {
    const aoNode = ao(depth, normalOf, camera);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    aoNode.resolutionScale = cfg.ao;
    aoNode.radius.value = 0.22;
    aoNode.thickness.value = 0.6;
    aoNode.distanceExponent.value = 1.4;
    aoNode.scale.value = 1.1;
    aoNode.samples.value = q === 'ultra' ? 16 : 12;
    // Com TRAA, o ruído do GTAO gira a cada quadro e a média temporal o apaga.
    aoNode.useTemporalFiltering = cfg.aa === 'traa';
    disposables.push(aoNode);
    // Filtro de ruído que respeita profundidade e normal: a oclusão sai limpa já no
    // primeiro quadro, sem depender da média temporal.
    const den = denoise(aoNode.getTextureNode(), depth, normalOf, camera);
    den.radius.value = 6;
    disposables.push(den);
    // O filtro (16 voltas por pixel, cada uma com 3 leituras e a posição de vista) roda em meia resolução, como o GTAO que ele
    // limpa: o raio é medido em texels do mapa de oclusão, então a mancha é a mesma, em um quarto dos pixels. A leitura em
    // resolução cheia é bilinear.
    const clean = rtt(den, null, null, { resolutionScale: 0.5 });
    disposables.push(clean);
    follow.push((s) => {
      aoNode.resolutionScale = cfg.ao * s;
      clean.setResolutionScale(0.5 * s);
    });
    const occ = mix(float(1), (clean as unknown as { r: ReturnType<typeof float> }).r, P.aoStrength);
    // Sem a cor difusa no passe, o rebatimento usa a matiz do pixel com a claridade de um chão.
    const albedo = diffuse ? diffuse.rgb : color.rgb.div(max(color.r, max(color.g, color.b)).max(1e-4)).mul(0.42);
    node = vec4(occlude(node.rgb, multiBounce(occ, albedo)), color.a);
  }

  if (cfg.ssr && normalOf) {
    // Reflexos só na água: céu, margens, casas e árvores espelhados na correnteza.
    const mask = WATER_MASK(scenePass.getTextureNode('normal').a);
    // As ondas da normal espalham demais os raios: o reflexo usa uma normal mais calma,
    // puxada para o "para cima" do mundo (em espaço de câmera).
    const up = uniform(camera.matrixWorldInverse).mul(vec4(0, 1, 0, 0)).xyz;
    const calm = sample((uv) => {
      const n = nrm!.sample(uv);
      return mix(unpackRGBToNormal(n.rgb), up, WATER_MASK(n.a).mul(0.8)).normalize();
    });
    const r = ssr(convertToTexture(node), depth, calm, { metalnessNode: mask, roughnessNode: float(0.05), camera });
    r.maxDistance.value = 12;
    r.thickness.value = 0.6;
    r.quality.value = 1;
    r.resolutionScale = cfg.film ? 1 : 0.5;
    disposables.push(r);
    node = vec4(node.rgb.add(r.rgb.mul(P.reflection)), node.a);
  }

  if (cfg.rays && rayLight) {
    // Raios de luz: o mapa de sombra percorrido pelo ar dá os feixes entre árvores e telhados.
    const gr = godrays(depth, camera, rayLight);
    gr.raymarchSteps.value = cfg.film ? 64 : 48;
    gr.density.value = 0.5;
    gr.maxDensity.value = 0.5;
    gr.distanceAttenuation.value = 1.2;
    disposables.push(gr);
    const blurred = bilateralBlur(gr.getTextureNode(), vec2(1, 1), 2, 0.6);
    disposables.push(blurred);
    // O canal vermelho é a luz espalhada no ar iluminado ao longo do raio (0 = nenhuma).
    const lit = blurred.r.mul(P.rays);
    node = vec4(mix(node.rgb, P.rayColor, lit), node.a);
  }

  // O traço vem antes das nuvens: elas passam por cima do mapa sem contorno.
  if (cfg.ink) node = ink(node, depth, nrm, camera);

  if (clouds) {
    // Nuvens (clouds.ts) num passe à parte, por cima da luz indireta, da oclusão e dos reflexos:
    // no passe da cena, elas herdariam a oclusão e o rebatimento do chão que fica embaixo delas.
    // Sem MSAA (`samples: 0`): o padrão do passe é o do renderizador (4×), e a nuvem tem a borda macia, sem serrilhado de geometria;
    // o alvo com 4 amostras custava limpar e resolver 4× os pixels da tela a cada quadro, mesmo sem nuvem à vista.
    // Com profundidade: as nuvens só mostram a superfície mais perto (a aurora e os feixes não a testam).
    const over = pass(clouds, camera, { depthBuffer: true, samples: 0 });
    // Limpa com alfa 0 (o renderizador limparia com 1): onde não há nuvem, a cena passa inteira.
    over.setMRT(mrt({ output }).setClearColor('output', 0x000000, 0));
    // Meia resolução: a nuvem é macia, e o passe custa um quarto. O Ultra e o
    // Cinema, com TRAA, ficam em resolução cheia: o TRAA acumula os quadros e a borda da nuvem sai mais firme.
    overBase = cfg.aa !== 'traa' || q === 'high' ? 0.5 : 1;
    over.setResolutionScale(overBase);
    overPass = over;
    disposables.push(over);
    // A mistura do material já deixa a cor multiplicada pelo alfa.
    const c = over.getTextureNode('output');
    node = vec4(node.rgb.mul(float(1).sub(c.a)).add(c.rgb), node.a);
  }

  if (cfg.aa === 'traa') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let t: any;
    if (temporalUp) {
      // Tudo até aqui (cena, oclusão, traço, nuvens) sai no tamanho da cena; daqui em diante, no da tela.
      const small = rtt(node);
      follow.push((s) => small.setResolutionScale(s));
      disposables.push(small);
      t = sharpTaau(small, depth, scenePass.getTextureNode('velocity'), camera);
    } else t = traa(node, depth, scenePass.getTextureNode('velocity'), camera);
    disposables.push(t);
    // O TRAA amolece a imagem; o RCAS devolve o detalhe sem realçar o ruído do SSGI.
    const sh = sharpen(t, P.sharpness, true);
    disposables.push(sh);
    node = sh;
  }

  // Ampliação nítida (A9): só a Média, que não tem TRAA nem passes depois da cena que dependam do tamanho dela. A cena e as nuvens
  // descem para a escala; o resultado vai para um alvo nesse tamanho e o FSR 1 o leva ao quadro inteiro. Com escala 1 o EASU
  // amostra no centro dos texels (cópia) e o RCAS fica desligado (nitidez 2): a imagem sai como sem a chave.
  let low: ReturnType<typeof rtt> | null = null;
  const fsrSharp = uniform(2);
  if (postOptions.upscale && q === 'medium' && !fx && cfg.aa === 'msaa') {
    low = rtt(node);
    disposables.push(low);
    const f = fsr1(low, fsrSharp);
    disposables.push(f);
    node = f;
  }

  if (cfg.bloom) {
    const b = bloom(node, P.bloomStrength, 0.45, P.bloomThreshold as unknown as number);
    disposables.push(b);
    // O alfa do TAAU é a confiança da média, não opacidade.
    node = temporalUp ? vec4(node.rgb.add(b.rgb), 1) : node.add(b);
  }

  if (cfg.dof) {
    const d = dof(node, scenePass.getViewZNode(), slanted(), P.focalLength, P.bokeh);
    disposables.push(d);
    node = d;
  }

  if (cfg.tilt) {
    // O foco macro lê a profundidade; o passe com MSAA (a Média, `?fx=msaa`) não a dá ao desfoque e fica só com a faixa.
    const t = lightTilt ? tiltShift(convertToTexture(node), null, 8) : tiltShift(convertToTexture(node), cfg.aa === 'msaa' ? null : scenePass.getViewZNode());
    disposables.push(t.full, t.half);
    node = t.out;
  }

  // Grão e lente: o Cinema (`film`, junto com as amostras a mais) e também o Ultra e a Alta
  // (`finish`). Vêm depois do TRAA para a média temporal não apagá-los. A cópia da imagem
  // e as três leituras da aberração são o custo inteiro.
  const polish = cfg.film || cfg.finish;
  if (polish) {
    const tex = convertToTexture(node);
    disposables.push(tex);
    node = aberration(tex);
  }

  // A conversão para sRGB fica aqui, e não no fim do pipeline, para o dither vir depois dela.
  pipeline.outputColorTransform = false;
  node = renderOutput(grade(node));
  // `?arte=lut` (A1): a gradação do tema em sRGB, como a de um editor de foto, por cima da `grade` de sempre: uma leitura de textura
  // 3D por pixel, sem passe novo. Sem a chave o nó nem entra.
  if (arteBuild.compiled) node = lut3D(node, texture3D(lutTex), LUT_N, P.lutMix);
  if (cfg.aa === 'fxaa') node = fxaa(node);
  pipeline.outputNode = dither(polish ? grain(node) : node);
  // O r186 põe na chave do material a profundidade do passe (a cena roda dentro do pós), e o `compileAsync` usa sempre 0: sem o ajuste
  // do `prepareMesh`, o primeiro desenho compilaria tudo de novo. A profundidade depende dos efeitos do nível: vale a observada.
  let sceneDepth: number | undefined;
  const before = scene.onBeforeRender;
  const observe: typeof before = function (...args) {
    if (renderer.getRenderTarget() === scenePass.renderTarget) {
      sceneDepth = (renderer as unknown as { _callDepth?: number })._callDepth;
      scene.onBeforeRender = before;
    }
    before.apply(scene, args);
  };
  scene.onBeforeRender = observe;
  return {
    pipeline,
    async prepareMesh(mesh) {
      // `_callDepth` e `_renderContexts` são internos do three: se sumirem numa versão nova, fica só o aquecimento de quem chama.
      const contexts = (renderer as unknown as { _renderContexts?: { get(rt: unknown, mrt: unknown, depth?: number): unknown } })._renderContexts;
      if (sceneDepth === undefined || !contexts) return;
      const get = contexts.get, target = renderer.getRenderTarget(), mrt = renderer.getMRT();
      let done: Promise<void>;
      try {
        renderer.setRenderTarget(scenePass.renderTarget);
        renderer.setMRT(scenePass.getMRT());
        contexts.get = (rt, outputs, depth) => get.call(contexts, rt, outputs, rt === scenePass.renderTarget ? sceneDepth : depth);
        // O three lê o alvo e o contexto antes de ceder a vez: tudo volta ao lugar antes do próximo quadro.
        done = renderer.compileAsync(mesh, camera, scene) as Promise<void>;
      } finally {
        contexts.get = get;
        renderer.setMRT(mrt);
        renderer.setRenderTarget(target);
      }
      // Material descartado no meio (troca de nível): quem chamou segue, e o primeiro desenho monta o novo.
      await done.catch((e: unknown) => {
        if (!(e instanceof OrphanBuild)) throw e;
      });
    },
    gi: cfg.gi,
    temporal: cfg.aa === 'traa',
    setScale(s: number) {
      if (temporalUp) {
        // As nuvens continuam em metade do quadro: são poucas e baratas.
        scenePass.setResolutionScale(s);
        for (const f of follow) f(s);
        return;
      }
      if (!low) return;
      scenePass.setResolutionScale(s);
      low.setResolutionScale(s);
      overPass?.setResolutionScale(overBase * s);
      fsrSharp.value = s < 0.99 ? UPSCALE_SHARPNESS : 2;
    },
    dispose() {
      if (scene.onBeforeRender === observe) scene.onBeforeRender = before;
      for (const d of disposables) d.dispose();
      pipeline.dispose();
    },
  };
}
