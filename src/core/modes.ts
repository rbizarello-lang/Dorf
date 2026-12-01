import type { Rules } from './board';
import { FARM_SPEC } from './farm';
import { T } from './tiles';

// Versões alternativas do jogo. Um modo é dado: muda regras e o que a interface oferece
// (desfazer, semente do dia). As regras finais são padrão ← tema ← modo.

export type ModeId = 'classico' | 'zen' | 'diario' | 'exploradores' | 'entrepostos' | 'rotas' | 'rapida' | 'relevo' | 'terra' | 'fazenda';

export interface Mode {
  id: ModeId;
  name: string;
  tagline: string;
  rules: Partial<Rules>;
  /** Quantas vezes dá para desfazer a última jogada. */
  undos: number;
  /** Semente do dia: a mesma sequência de peças para todo mundo, e as regras padrão (sem as do tema). */
  daily?: boolean;
  /** Modo ainda em teste: o menu o põe em "Mais modos", fora da lista principal, até ser equilibrado. */
  more?: boolean;
  /** Protótipo atrás de chave: o menu só mostra o modo com `?<key>` ou `#<key>` na URL (ou com ele já em jogo). `?mode=`/`#mode=` abrem direto. */
  key?: string;
}

export const MODES: readonly Mode[] = [
  {
    id: 'classico',
    name: 'Clássico',
    tagline: 'Missões, eras da vila e sítios escondidos. A partida acaba quando a pilha esvazia.',
    rules: {},
    undos: 3,
  },
  {
    id: 'zen',
    name: 'Zen',
    tagline: 'Peças sem fim e sem pressa. A pontuação e as eras continuam, por gosto.',
    rules: { infinite: true },
    undos: 99,
  },
  {
    id: 'diario',
    name: 'Desafio do dia',
    tagline: 'A mesma sequência de peças e a mesma regra do dia para todo mundo hoje. Sem desfazer.',
    rules: {},
    undos: 0,
    daily: true,
  },
  {
    id: 'exploradores',
    name: 'Exploradores',
    tagline: 'Dez sítios escondidos. Ache todos com o mínimo de peças: cada uma que sobrar vale 150 pontos.',
    // Sítios à metade da distância: com o padrão (até 15 casas), nem quem caça sítios achava os 10 com 60 peças.
    // A peça que sobra vale 150: é o que uma peça na pilha rende no resto da partida a quem joga bem. Com 20, ignorar os
    // sítios e jogar a pilha toda rendia 58% a mais do que cumprir o objetivo do modo; com 150 os dois empatam
    // (docs/propostas/regras/PLANO.md, D4).
    rules: { sites: 10, siteScale: 0.5, startTiles: 60, endOnSites: true, leftoverPoints: 150 },
    undos: 1,
  },
  {
    id: 'entrepostos',
    name: 'Entrepostos',
    tagline: 'Comece com 24 peças e leve o rio da vila até os três cais. Escolha a carta e o frete.',
    // `synergyTilesEvery: 0`: a viagem é contada peça a peça, então as construções não produzem aqui.
    rules: { riverTrade: true, startTiles: 24, sites: 0, maxQuests: 0, blessings: false, influence: false, wonderStages: 0, eraTiles: 0, synergyTilesEvery: 0 },
    undos: 5,
  },
  {
    id: 'rotas',
    name: 'Estrada Real',
    tagline: 'Mais trilhos. Mercados e portos da mesma rede rendem pela distância, e a rota de 6 ou mais casas devolve uma peça.',
    rules: { railChance: 0.2, routes: true },
    undos: 3,
    more: true,
  },
  {
    id: 'rapida',
    name: 'Partida rápida',
    tagline: '30 peças e nada mais: sem missões nem peças extras. Uma partida inteira em 10 a 12 minutos.',
    // Pilha fixa: com missões, encaixes perfeitos e eras devolvendo peças a partida passaria de 30
    // (a média do Clássico chega a ~100). Sem missões, sítios, maravilha e cartas, que só dão peças.
    rules: { startTiles: 30, fixedStack: true, questChance: 0, sites: 0, wonderStages: 0, blessings: false },
    undos: 1,
  },
  {
    id: 'relevo',
    name: 'Relevo',
    tagline: 'Cada peça traz a sua altura (baixa, alta, em rampa, com morro), e as bordas também precisam encaixar nela.',
    // Sem maravilha: o canteiro pede o meio da peça plano, e aqui a peça pode ter degraus.
    rules: { relief: true, stepPoints: 3, fallPoints: 5, wonderStages: 0, springs: true, flowPoints: 8, seaPoints: 60, seaTiles: 2, waterChance: 0.24, hiddenSprings: 4, hiddenSpringPoints: 30 },
    undos: 3,
    more: true,
  },
  {
    id: 'fazenda',
    name: 'Fazenda',
    tagline: 'Cada lavoura é uma fazenda: feche a cerca e ela ergue celeiro, poço, curral, silo, moinho, carroça e, por fim, a sede. Cada construção traz peças.',
    // Sem missões e sem a produção das interações: quem devolve peças são as construções da fazenda (src/core/farm.ts).
    rules: { farm: FARM_SPEC, startTiles: 60, questChance: 0, synergyTilesEvery: 0 },
    undos: 3,
    more: true,
    key: 'fazenda',
  },
  {
    id: 'terra',
    name: 'Terra contínua',
    tagline: 'O Relevo com a paisagem como um campo só: a emenda paga pela continuidade, e a mancha de terra paga quando você a fecha.',
    // É o Relevo (altura por peça, degraus, águas que descem, nascentes escondidas, fluido) com a pontuação nova: as emendas pagam até 12, o degrau 2 e a cachoeira 3 (menos que no Relevo, para o placar não passar do dele)
    // (o perfeito vale 28), a mancha paga ao crescer e ao ser fechada (no máximo 200 por mancha; a peça de volta fica sem limite), a umidade
    // chega às peças de antes. Sem maravilha, como o Relevo. Números calibrados na bancada (docs/TERRA.md).
    // `synergyTilesEvery: 0`: aqui quase toda jogada tem interação (a emenda de baixa continuidade), então a produção das
    // construções devolveria peças demais; a peça de volta do modo é a da mancha fechada.
    rules: { relief: true, stepPoints: 2, fallPoints: 3, wonderStages: 0, springs: true, flowPoints: 8, seaPoints: 60, seaTiles: 2, waterChance: 0.24, hiddenSprings: 4, hiddenSpringPoints: 30, terra: true, matchPoints: 12, perfectBonus: 28, closedBonus: 30, terraCloseCap: 200, synergyTilesEvery: 0 },
    undos: 3,
    more: true,
  },
];

export const modeById = (id: string | null | undefined): Mode => MODES.find((m) => m.id === id) ?? MODES[0];

/** Semente do desafio do dia (AAAAMMDD, no fuso de quem joga). */
export function dailySeed(d = new Date()) {
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

/** Uma variação de regra do Desafio do dia: só dados de `Rules`, que o oráculo dos testes já cobre. */
export interface DailyRule {
  id: string;
  name: string;
  /** Uma frase para o jogador, mostrada ao começar. */
  desc: string;
  rules: Partial<Rules>;
}

export const DAILY_RULES: readonly DailyRule[] = [
  // Era "Interações em dobro" (10 pontos por interação): baixava o placar de quem a seguia, porque a interação estraga o cerco.
  { id: 'prados', name: 'Prados floridos', desc: 'Cada borda de prado encaixada rende 3 pontos a mais.', rules: { matchBonus: { [T.Grass]: 3 } } },
  { id: 'rios', name: 'Rios valorizados', desc: 'Cada borda de rio encaixada rende 5 pontos a mais.', rules: { matchBonus: { [T.Water]: 5 } } },
  { id: 'curta', name: 'Pilha curta', desc: 'A pilha começa com 36 peças em vez de 50: cada jogada pesa.', rules: { startTiles: 36 } },
  { id: 'farta', name: 'Pilha farta', desc: 'A pilha começa com 70 peças em vez de 50.', rules: { startTiles: 70 } },
  { id: 'perfeitos', name: 'Perfeição premiada', desc: 'O encaixe perfeito vale 40 pontos de bônus em vez de 20.', rules: { perfectBonus: 40 } },
  { id: 'cercos', name: 'Cerco fechado', desc: 'Cercar uma peça com seis vizinhas vale 60 pontos em vez de 30.', rules: { closedBonus: 60 } },
  { id: 'verao', name: 'Verão sem fim', desc: 'A estação fica em verão o dia todo: a interação do moinho vale 3 a mais.', rules: { seasonLock: 1 } },
  { id: 'bosques', name: 'Bosques generosos', desc: 'Cada borda de floresta encaixada rende 3 pontos a mais.', rules: { matchBonus: { [T.Forest]: 3 } } },
];

/** Dia (AAAAMMDD) de uma semente do desafio, ou null se a semente não for uma data válida (?seed= qualquer). */
export function dailyDate(seed: number): { y: number; m: number; d: number } | null {
  const y = Math.floor(seed / 10000), m = Math.floor(seed / 100) % 100, d = seed % 100;
  if (y < 1970 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? { y, m, d } : null;
}

/**
 * A regra do dia, sorteada só pela semente do dia (AAAAMMDD da data local de quem joga, a mesma
 * do desafio). Dias seguidos percorrem a lista em ordem, então nunca se repete de um dia para o
 * outro. Uma semente que não é data (um ?seed= qualquer) usa o próprio número como índice.
 * Como a semente vai no save, o replay reconstrói a mesma regra sem guardar mais nada.
 */
export function dailyRule(seed: number): DailyRule {
  const dt = dailyDate(seed);
  const n = dt ? Math.floor(Date.UTC(dt.y, dt.m - 1, dt.d) / 86400000) : seed;
  return DAILY_RULES[((n % DAILY_RULES.length) + DAILY_RULES.length) % DAILY_RULES.length];
}

/** Regras próprias do modo para esta semente: as do modo e, no desafio do dia, as da regra do dia. */
export const modeRules = (m: Mode, seed: number): Partial<Rules> => (m.daily ? { ...m.rules, ...dailyRule(seed).rules } : m.rules);
