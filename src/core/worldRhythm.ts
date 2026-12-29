// Ritmo do mundo (A4 da direção de arte, dezembro de 2026). Só aparência, sem save nem replay: o `World` lê daqui quando a troca
// de estação anima, a curva das trocas e a velocidade de cada camada que o vento desenha; `tests/ritmo.ts` confere sem desenhar.
//
// - Estação e hora em fusão (padrão desde 21/12/2026; `?fusao=0` desliga): a estação caminha ao longo de dez jogadas (`seasonDrift`, em
//   `seasons.ts`), cada passo em ~5 s do mundo, e a hora em ~8 s reais, com entrada e saída suaves,
//   para os estados do meio (o outono entrando pelas copas, a neve pousando aos poucos) aparecerem. Antes: a estação trocava num
//   quadro e a hora chegava a 95% em 1,9 s.
// - Um vento só (padrão; `?vento=0` desliga): rajada no chão, copas, plantações, nuvens e névoa andam no rumo de `U.wind`, a uma velocidade que não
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
  /** Rajada larga no tom do chão (`makeGroundMaterial`): a mesma mancha dobra copas e plantações com o vento só (padrão). */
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

/** Estação em fusão: segundos do mundo do passo que cada jogada dá. */
export const SEASON_FADE = 5;
/** Hora em fusão: segundos reais da troca inteira (a hora segue o tempo real, invariante 13). */
export const HOUR_FADE = 8;

/**
 * Dia e noite (pedido do Roger, 23/12/2026): quem joga escolhe só um dos dois; amanhecer, hora dourada e entardecer são a passagem.
 * `restHour` diz de que lado fica cada hora (valor guardado de antes do corte, `?time=` das capturas).
 */
export type RestHour = 'day' | 'night';
export const REST_HOURS: readonly RestHour[] = ['day', 'night'];
export const restHour = (tod: string): RestHour => (tod === 'dusk' || tod === 'night' ? 'night' : 'day');

/** A passagem inteira, em segundos reais, e as horas por onde a luz passa (`at`: fração da passagem em que ela chega a cada uma). */
export const PASSAGE = 24;
export const PASSAGE_STOPS: Record<RestHour, readonly { hour: 'dawn' | 'golden' | 'dusk'; at: number }[]> = {
  night: [{ hour: 'golden', at: 0.3 }, { hour: 'dusk', at: 0.65 }],
  day: [{ hour: 'dawn', at: 0.5 }],
};
/**
 * Depois que a luz chega, a vila e os bichos seguem mais um pouco na última hora da passagem (segundos): a volta para casa com lanternas
 * já no escuro, a saída para o trabalho já de dia. Sem isso a rotina de `townDay.ts` não caberia nos 24 s.
 */
export const PASSAGE_LINGER: Record<RestHour, number> = { night: 45, day: 90 };

/**
 * O dia que passa sozinho (padrão desde 26/12/2026, escolha do Roger): quanto cada metade dura, em segundos, do começo da passagem que leva
 * a ela até o começo da próxima. Um dia inteiro tem 10 minutos. Tocar em Dia ou Noite fixa a hora.
 */
export const DAY_SPAN: Record<RestHour, number> = { day: 360, night: 240 };
/** A passagem do ciclo é mais lenta que a do botão: ninguém está à espera dela, e a hora dourada merece tempo (72 s em vez de 24). */
export const DAY_SLOW = 3;

/** O relógio do ciclo: quem joga pode tê-lo parado (hora fixa), e `span` encurta a espera nas capturas e nos testes. */
export class DayCycle {
  private age = 0;
  constructor(public running: boolean, private readonly span: Record<RestHour, number> = DAY_SPAN) {}
  /** A hora acabou de ser posta (abertura, botão, volta ao automático): a metade recomeça inteira. */
  restart() {
    this.age = 0;
  }
  /** Um quadro com o mundo em `at`. Devolve a hora para onde ir quando a metade termina. */
  step(dt: number, at: RestHour): RestHour | null {
    if (!this.running) return null;
    this.age += dt;
    if (this.age < this.span[at]) return null;
    this.age = 0;
    return at === 'day' ? 'night' : 'day';
  }
  /** Quantas vezes mais lenta que a do botão é a passagem que leva a `to`: com `span` curto ela encolhe, para caber na metade dela. */
  slow(to: RestHour): number {
    return Math.min(DAY_SLOW, (0.6 * this.span[to]) / PASSAGE);
  }
}

/** Os três estados do botão de hora, em roda: automático, a outra hora fixa, a de antes fixa, automático. Todo toque muda alguma coisa à vista. */
export function nextHour(auto: boolean, flipped: boolean, at: RestHour): { auto: boolean; flipped: boolean; hour: RestHour } {
  const other: RestHour = at === 'day' ? 'night' : 'day';
  if (auto) return { auto: false, flipped: false, hour: other };
  return flipped ? { auto: true, flipped: false, hour: at } : { auto: false, flipped: true, hour: other };
}

/** Em que trecho da passagem a luz está (`leg`: 0 = do céu de partida à primeira hora) e quanto dele já andou, parando de leve em cada hora. */
export function passageAt(to: RestHour, u: number): { leg: number; k: number } {
  const stops = PASSAGE_STOPS[to], x = Math.min(1, Math.max(0, u));
  let leg = 0;
  while (leg < stops.length && x >= stops[leg].at) leg++;
  const from = leg ? stops[leg - 1].at : 0, end = leg < stops.length ? stops[leg].at : 1, t = (x - from) / (end - from);
  return { leg, k: t * t * (3 - 2 * t) };
}

/** Hora em que a vila e os bichos vivem `age` segundos depois do começo da passagem. A troca é no meio do caminho entre duas horas da luz. */
export function passageHour(to: RestHour, age: number): RestHour | 'dawn' | 'golden' | 'dusk' {
  if (age >= PASSAGE + PASSAGE_LINGER[to]) return to;
  const stops = PASSAGE_STOPS[to], u = age / PASSAGE;
  let hour: RestHour | 'dawn' | 'golden' | 'dusk' = to === 'day' ? 'night' : 'day', before = 0;
  for (const s of stops) {
    if (u >= (before + s.at) / 2) hour = s.hour;
    before = s.at;
  }
  return hour;
}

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
  /** Quanto falta andar de `from` a `to`, com sinal: soma os passos, então quem fica muito para trás (o filme de uma partida longa) não volta. */
  way: number;
  /** Aonde vai: a estação da jogada, também contínua (`seasonDrift`). */
  to: number;
  /** Segundos do mundo desde o começo do passo (`SEASON_FADE` ou mais = parada). */
  age: number;
  /** Peças no tabuleiro no último passo. */
  count: number;
}

export const newSeasonFade = (): SeasonFade => ({ shown: -1, from: 0, way: 0, to: 0, age: SEASON_FADE, count: -1 });

/** A estação está andando (a economia de quadros desenha a taxa cheia enquanto isso). */
export const seasonFading = (f: SeasonFade) => f.shown >= 0 && f.age < SEASON_FADE;

/** De `a` a `b` pelo lado mais curto da volta das estações, em [-2, 2): do inverno (3) para a primavera (0) é +1, nunca pelo outono. */
const seasonWay = (a: number, b: number) => ((b - a + 6) % 4) - 2;

/**
 * O passo anima? Uma peça a mais ou uma a menos (desfazer), com a estação andando no máximo uma inteira. Carregar, recomeçar, `?auto`
 * (várias peças de um passo) e trocar de tema põem a estação no lugar de uma vez.
 */
export const seasonAnimates = (count0: number, season0: number, count: number, season: number) => Math.abs(count - count0) === 1 && Math.abs(seasonWay(season0, season)) <= 1 + 1e-9;

/**
 * Um passo da estação desenhada. `season` é a da jogada (`seasonDrift`, contínua): cada peça posta perto da virada leva a paisagem um
 * décimo do caminho, em `SEASON_FADE` s. `animate` falso (sem `?fusao`, reconstrução, estação forçada) põe no lugar.
 * Devolve `f.shown`.
 */
export function stepSeason(f: SeasonFade, season: number, count: number, dt: number, animate: boolean): number {
  if (!animate || f.shown < 0) snapSeason(f, season);
  else if (season !== f.to) {
    if (seasonAnimates(f.count, f.to, count, season)) {
      // Menos de uma volta de atraso: no filme de mil peças o que ficou para trás correria todo no fecho, com a neve piscando.
      f.way = (f.way * (1 - fadeEase(f.age / SEASON_FADE)) + seasonWay(f.to, season)) % 4;
      f.from = f.shown;
      f.to = season;
      f.age = 0;
    } else snapSeason(f, season);
  }
  f.count = count;
  if (f.age < SEASON_FADE) {
    f.age += dt;
    // A soma dos passos fica um fio abaixo do fim (0,1 × 50 = 4,999…): termina exatamente na estação da jogada.
    if (f.age >= SEASON_FADE - 1e-6) {
      f.age = SEASON_FADE;
      f.shown = f.to;
    } else f.shown = (((f.from + f.way * fadeEase(f.age / SEASON_FADE)) % 4) + 4) % 4;
  }
  return f.shown;
}

function snapSeason(f: SeasonFade, season: number) {
  f.shown = season;
  f.from = season;
  f.way = 0;
  f.to = season;
  f.age = SEASON_FADE;
}

/** Estação inteira mais perto da desenhada (para quem decide por estação no CPU: fumaça do inverno, flores da primavera). */
export const seasonIndex = (shown: number) => (Math.round(shown) % 4) as 0 | 1 | 2 | 3;

// Tabuleiro que cresce (A11, padrão; `?cresce=0` desliga): a jogada que muda as vizinhas (Paisagem viva, Encostas, camada dos detalhes vivos) faz as
// árvores, casas e enfeites que mudaram crescerem em onda a partir do contato da peça, em vez de trocarem num quadro. O estado final
// continua saindo só do tabuleiro (`buildTile`, invariante 3): a onda decide só quando cada instância chega a ele.

/** Ritmo da onda: velocidade (unidades do mundo por segundo, a partir da borda da peça que pousou) e duração de cada instância (s do mundo). */
export const GROW = {
  speed: 2.4,
  dur: 0.65,
  /** Tamanho de partida do que nasce (e de chegada do que sai), em fração do final. */
  seed: 0.02,
  /** A onda parte da borda da peça (fração do raio): o que está dentro dela começa no contato. */
  edge: 0.85,
  /** Teto do atraso (s): a Terra fecha manchas longe da jogada, e a peça a 30 unidades não espera 12 s para mudar. */
  last: 3,
} as const;

/** Segundos depois do contato em que começa a instância a `d` unidades do centro da peça que pousou (`hexR`: raio da peça). */
export const growDelay = (d: number, hexR: number) => Math.min(GROW.last, Math.max(0, d - hexR * GROW.edge) / GROW.speed);

/** Curva de quem cresce: sai rápido, passa ~5% do tamanho final e assenta. */
export function growEase(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const v = u - 1;
  return 1 + 2.2 * v * v * v + 1.2 * v * v;
}

/**
 * Forma de partida de uma instância que nasce (ou de chegada da que sai): a matriz `end` (16 números, coluna a coluna) encolhida a
 * `GROW.seed`. Construções (`rises`) encolhem só na altura do próprio eixo: sobem do chão em vez de brotar de um ponto.
 */
export function seedShape(end: ArrayLike<number>, rises: boolean): Float32Array {
  const out = Float32Array.from(end);
  for (let c = 0; c < 3; c++) {
    if (rises && c !== 1) continue;
    for (let e = 0; e < 3; e++) out[c * 4 + e] *= GROW.seed;
  }
  return out;
}

/** Só a posição mudou (a encosta subiu ou baixou a instância): ela acompanha o chão, que troca num quadro, e fica fora da onda. */
export function onlyMoved(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  for (let e = 0; e < 12; e++) if (Math.abs(a[e] - b[e]) > 1e-5) return false;
  return true;
}

/** Mistura `from` → `to` em `k` (pode passar de 1) em `out`. */
export function growMix(from: ArrayLike<number>, to: ArrayLike<number>, k: number, out: Float32Array): Float32Array {
  for (let e = 0; e < 16; e++) out[e] = from[e] + (to[e] - from[e]) * k;
  return out;
}
