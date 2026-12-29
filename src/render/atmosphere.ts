import * as THREE from 'three/webgpu';
import { Fn, If, abs, cameraPosition, dot, exp, float, length, max, mix, output, positionView, positionWorld, select, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { auroraHaze } from './aurora';
import { AR, FRONT, frontFog } from './front';
import { U, noiseTex } from './materials';

// Atmosfera: a névoa da cena, no lugar do THREE.Fog linear de cor única. São três camadas:
//   bruma: ar que fica mais denso perto do chão e azula a distância, mais quente na direção do sol;
//   névoa rasteira: uma camada fina colada no chão (forte no amanhecer), em manchas que andam
//     com o vento; telhados e copas saem por cima dela;
//   alcance: longe do foco, tudo vai para a cor do fundo (a borda da tela some no vazio).
// As duas primeiras somam uma profundidade óptica com a integral exata de uma densidade que
// cai exponencialmente com a altura, ao longo do raio da câmera até o ponto.

/** Uniformes da névoa, atualizados pelo World (hora do dia e zoom). */
export const A = {
  /** Cor do fundo, para onde vai a névoa de alcance. */
  bg: uniform(new THREE.Color()),
  /** Cor da bruma longe do sol. */
  haze: uniform(new THREE.Color()),
  /** Cor da névoa rasteira longe do sol (mais clara que a bruma: a gota espalha muita luz). */
  mistColor: uniform(new THREE.Color()),
  /** Brilho que a bruma ganha olhando na direção do sol (espalhamento para a frente). */
  glow: uniform(new THREE.Color()),
  /** Faixa da névoa de alcance, em distância de vista. */
  near: uniform(10),
  far: uniform(40),
  /** Densidade da bruma ao nível do chão (por unidade de distância). */
  hazeDensity: uniform(0.01),
  /** Densidade da névoa rasteira no chão e espessura da camada. */
  mist: uniform(0),
  mistHeight: uniform(0.14),
  /**
   * Névoa rasteira em bancos (visual, rodada 2, item 1.3): 1 = bancos soltos sobre o entorno e quase nada sobre a ilha (padrão);
   * 0 = a névoa de antes, que no amanhecer e no entardecer cobria o mar inteiro e deixava a ilha atrás de um véu cinza (`?nevoa=base`).
   */
  mistBanks: uniform(1),
};
/** Quanto da névoa rasteira fica sobre o chão das peças (o resto fica só no entorno, abaixo do chão). */
const MIST_LAND = 0.22;

/** Altura de escala da bruma: metade do ar some a cada ~2 unidades de subida. */
const HAZE_H = 3;
/** Extinção por canal: o azul se perde antes, e a distância puxa para a cor da bruma. */
const EXTINCTION = vec3(0.86, 0.97, 1.17);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

/**
 * Profundidade óptica de uma camada ρ(y) = ρ0·e^(−y/h) ao longo de `dist`, do ponto (altura
 * `y`) até a câmera, `dy` mais alta. (1 − e^(−k))/k tende a 1 quando o raio é horizontal.
 */
const layer = (rho0: N, h: N, y: N, dy: N, dist: N) => {
  const k = dy.div(h);
  const f = select(abs(k).lessThan(1e-3), float(1), float(1).sub(exp(k.negate())).div(k));
  return rho0.mul(exp(y.negate().div(h))).mul(dist).mul(f);
};

/** Nó de névoa da cena (`scene.fogNode`): recebe a cor do material em `output`. */
export const fogNode = Fn(() => {
  const toP = positionWorld.sub(cameraPosition);
  const dist = length(toP);
  // O vazio fica abaixo do chão: sem o piso, a névoa rasteira se acumularia nele.
  const y = max(positionWorld.y, -0.06);
  const dy = cameraPosition.y.sub(y);
  // Manchas da névoa rasteira, que andam devagar com o vento. Somado à coordenada lida, o caminho as levava contra o vento;
  // com `U.oneWind` ele é subtraído e elas andam a favor, à mesma velocidade (`WIND_SPEED.mist`, 0,108 unidade por segundo).
  const drift = U.windDrift.mul(0.012).mul(U.oneWind.mul(-2).add(1));
  // Sem névoa rasteira nem frente (o dia limpo) a leitura não acontece: ela rodava em todo pixel da tela.
  const patch = float(0).toVar();
  If(max(A.mist, FRONT.on).greaterThan(0), () => {
    patch.assign(texture(noiseTex, positionWorld.xz.div(9).add(drift).add(vec2(0.37, 0.11))).a);
  });
  // Em bancos: só as manchas mais densas do ruído, sem o véu de fundo, e rala acima do pé das peças (a ilha fica limpa).
  const banks = mix(smoothstep(0.35, 0.72, patch).mul(1.6).add(0.15), smoothstep(0.55, 0.82, patch).mul(1.6).add(0.02), A.mistBanks);
  const land = mix(float(1), float(MIST_LAND), smoothstep(-0.1, -0.01, positionWorld.y).mul(A.mistBanks));
  const mist = A.mist.mul(banks).mul(land);
  const tMist: N = exp(EXTINCTION.mul(layer(mist, A.mistHeight, y, dy, dist).negate()));
  const tHaze: N = exp(EXTINCTION.mul(layer(A.hazeDensity, float(HAZE_H), y, dy, dist).negate()));
  const fwd = max(dot(toP.div(dist), U.sunDir), 0);
  const glow: N = A.glow.mul(fwd.pow(3).mul(0.45).add(fwd.pow(20).mul(0.55)));
  // Primeiro a névoa colada no chão, depois a bruma do caminho inteiro até a câmera.
  const misted0: N = output.rgb.mul(tMist).add(glow.add(A.mistColor).mul(vec3(1).sub(tMist)));
  let misted: N = misted0;
  if (AR.has('frente')) {
    // Neblina, areia ou neve no ar dentro da frente (`FRONT.fog`), em bancos que andam com o vento; só conta com a frente no mapa.
    misted = (misted0 as N).toVar();
    const glowV = (glow as N).toVar(), patchV = (patch as N).toVar();
    If(FRONT.on.mul(FRONT.fog.w).greaterThan(0.001), () => {
      const rho = frontFog(positionWorld.xz).mul(smoothstep(0.25, 0.75, patchV).mul(0.9).add(0.45));
      const tFront: N = exp(layer(rho, FRONT.fogH, y, dy, dist).negate()).max(0.3);
      misted.assign(mix(glowV.mul(0.5).add(A.mistColor).mul(FRONT.fog.xyz), misted, tFront));
    });
  }
  const col: N = misted.mul(tHaze).add(glow.add(A.haze).mul(vec3(1).sub(tHaze)));
  const range = smoothstep(A.near, A.far, positionView.z.negate());
  // Aurora boreal (Theme.skyFx): a luz da cortina tinge o fundo para onde a névoa de alcance leva o chão.
  const bg: N = A.bg.toVar();
  If(U.aurora.greaterThan(1e-3), () => {
    bg.addAssign(auroraHaze(toP.div(dist)));
  });
  return vec4(mix(col, bg, range) as N, output.a);
})();
