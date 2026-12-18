// Ritmo do mundo (A4 da direção de arte, dezembro de 2026). Só aparência, sem save nem replay: o `World` lê daqui quando a troca
// de estação anima, a curva das trocas e a velocidade de cada camada que o vento desenha; `tests/ritmo.ts` confere sem desenhar.
//
// - Estação e hora em fusão (`?fusao=1`): a estação caminha em ~5 s do mundo e a hora em ~8 s reais, com entrada e saída suaves,
//   para os estados do meio (o outono entrando pelas copas, a neve pousando aos poucos) aparecerem. Antes: a estação trocava num
//   quadro e a hora chegava a 95% em 1,9 s.
// - Um vento só (`?vento=1`): rajada no chão, copas, plantações, nuvens e névoa andam no rumo de `U.wind`, a uma velocidade que não
//   depende do lugar no mapa nem do tempo de sessão. Antes as nuvens e a névoa iam contra as rajadas, e a frente das copas e das
//   plantações mudava de velocidade com a distância ao centro (chegava a inverter além de 37 unidades).

/** Direção do vento (radianos) no instante `t` do mundo: gira devagar, ida e volta a cada ~126 s. */
export const windAngle = (t: number) => 0.65 + Math.sin(t * 0.05) * 0.5;

/**
 * Velocidade do desenho de cada camada (unidades do mundo por segundo, no rumo do vento). O material desliza a coordenada lida do
 * ruído por `windDrift × velocidade × frequência`, subtraída: a mancha anda para onde o vento sopra. Somada, ela anda contra.
 * Todas abaixo da rajada larga do chão (0,5), a que o Roger aprovou em 05/12 depois de reclamar das sombras rápidas.
 */
export const WIND_SPEED = {
  /** Rajada larga no tom do chão (`makeGroundMaterial`): a mesma mancha dobra copas e plantações com `?vento=1`. */
  gust: 0.5,
  /** Rajada fina no chão. */
  gustFine: 0.3,
  /** Nuvens, sombra e reflexo delas e os calombos dos cúmulos: a velocidade de antes (0,148), agora no rumo do vento. */
  cloud: 0.15,
  /** Bancos da névoa rasteira (`atmosphere.ts`). */
  mist: 0.108,
} as const;

/** Frequência (por unidade do mundo) do ruído que cada camada lê. */
export const WIND_FREQ = { gust: 0.055, gustFine: 0.19, cloud: 1 / 42, mist: 1 / 9 } as const;

/** Quanto do caminho do vento a coordenada lida anda (o número que vai no material). */
export const windSlide = (layer: keyof typeof WIND_FREQ) => WIND_SPEED[layer] * WIND_FREQ[layer];

/** Estação em fusão: segundos do mundo da troca inteira. */
export const SEASON_FADE = 5;
/** Hora em fusão: segundos reais da troca inteira (a hora segue o tempo real, invariante 13). */
export const HOUR_FADE = 8;

/** Curva das trocas (smootherstep): começa e termina parada, sem quina nas pontas. */
export function fadeEase(u: number): number {
  const x = Math.min(1, Math.max(0, u));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/** Estado da estação desenhada (um por `World`). */
export interface SeasonFade {
  /** Estação desenhada agora, contínua em [0, 4): 3,5 é metade do caminho do inverno para a primavera; -1 = ainda nada. */
  shown: number;
  from: number;
  to: 0 | 1 | 2 | 3;
  /** Segundos do mundo desde o começo da troca (`SEASON_FADE` ou mais = parada). */
  age: number;
  /** Peças no tabuleiro no último passo. */
  count: number;
}

export const newSeasonFade = (): SeasonFade => ({ shown: -1, from: 0, to: 0, age: SEASON_FADE, count: -1 });

/** A troca está andando (a economia de quadros desenha a taxa cheia enquanto isso). */
export const seasonFading = (f: SeasonFade) => f.shown >= 0 && f.age < SEASON_FADE;

/**
 * A troca anima? Só na jogada que vira a estação: uma peça a mais e a estação seguinte. Carregar, desfazer, recomeçar, `?auto`
 * (várias peças de um passo) e trocar de tema põem a estação no lugar de uma vez.
 */
export const seasonAnimates = (count0: number, season0: number, count: number, season: number) => count === count0 + 1 && season === (season0 + 1) % 4;

/**
 * Um passo da estação desenhada. `animate` falso (sem `?fusao`, reconstrução, estação forçada) põe no lugar. Sempre para a frente:
 * do inverno (3) para a primavera passa por 3,5, que o material lê como meio inverno e meio primavera, nunca pelo outono.
 * Devolve `f.shown`.
 */
export function stepSeason(f: SeasonFade, season: 0 | 1 | 2 | 3, count: number, dt: number, animate: boolean): number {
  if (!animate || f.shown < 0) snapSeason(f, season);
  else if (season !== f.to) {
    if (seasonAnimates(f.count, f.to, count, season)) {
      f.from = f.shown;
      f.to = season;
      f.age = 0;
    } else snapSeason(f, season);
  }
  f.count = count;
  if (f.age < SEASON_FADE) {
    f.age += dt;
    // A soma dos passos fica um fio abaixo do fim (0,1 × 50 = 4,999…): termina exatamente na estação nova.
    if (f.age >= SEASON_FADE - 1e-6) {
      f.age = SEASON_FADE;
      f.shown = f.to;
    } else {
      const goal = f.to < f.from ? f.to + 4 : f.to;
      f.shown = (f.from + (goal - f.from) * fadeEase(f.age / SEASON_FADE)) % 4;
    }
  }
  return f.shown;
}

function snapSeason(f: SeasonFade, season: 0 | 1 | 2 | 3) {
  f.shown = season;
  f.from = season;
  f.to = season;
  f.age = SEASON_FADE;
}

/** Estação inteira mais perto da desenhada (para quem decide por estação no CPU: fumaça do inverno, flores da primavera). */
export const seasonIndex = (shown: number) => (Math.round(shown) % 4) as 0 | 1 | 2 | 3;
