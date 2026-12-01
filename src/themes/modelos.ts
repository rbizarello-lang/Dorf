// Piloto de modelos prontos (`?modelos` / `#modelos`): liga a um tema os modelos convertidos de acervos CC0
// (`render/kits/modelos.ts`, gerados por scripts/modelos.mjs). Sem a chave nada disto roda e o jogo fica como sempre foi.
// É só dado (invariante 8): os modelos entram pelos mesmos campos que qualquer tema usa (`models`, `groundKits`, `fauna`).
import type { Theme } from './types';

// A cor da instância pinta as partes de cor primária destes modelos: a lona da barraca, a copa do pinheiro e o couro do porco.
const CANVAS = ['#d9c9a3', '#c9b48a', '#b9623f', '#6f8f7a', '#e6dcc2'];
const PINE = ['#3f6a48', '#4d7a52', '#35604a'];
const PIG = ['#e8a4b4', '#d98c9c', '#f0b8c2', '#c9a08c'];
const WHITE = ['#ffffff'];

/**
 * Põe os modelos do piloto no tema, no lugar (barcos, celeiro, poço, silo) ou a mais (enfeites do prado e um bicho).
 * Muda o próprio objeto do tema, uma vez, antes de o jogo o ler. Os sorteios novos vêm DEPOIS dos que o tema já tinha
 * nos mesmos geradores à parte, então o que já existia na peça fica onde estava.
 */
export function applyModelos(theme: Theme) {
  if (theme.models) return;
  theme.models = {
    // O veleiro leva o pano na cor de vela do tema; o bote ancorado, o casco na cor de casco do tema.
    boat: { id: 'veleiro', primary: theme.boatColors[1] },
    moored: { id: 'bote', primary: theme.boatColors[0] },
    barn: { id: 'celeiro' },
    well: { id: 'poco' },
    silo: { id: 'silo' },
  };
  const one: [number, number] = [1, 1];
  theme.groundKits = [
    ...(theme.groundKits ?? []),
    { kit: 'modelo:barraca', chance: 0.12, colors: CANVAS, count: one },
    { kit: 'modelo:fogueira', chance: 0.1, colors: WHITE, count: one },
    { kit: 'modelo:placa', chance: 0.12, colors: WHITE, count: one },
    { kit: 'modelo:galinheiro', chance: 0.1, colors: WHITE, count: one },
    { kit: 'modelo:arvore', chance: 0.12, colors: WHITE, count: one },
    { kit: 'modelo:salgueiro', chance: 0.08, colors: WHITE, count: one },
    { kit: 'modelo:pinheiro', chance: 0.12, colors: PINE, count: [1, 2] },
    { kit: 'modelo:toco', chance: 0.14, colors: WHITE, count: [1, 2] },
    { kit: 'modelo:tronco', chance: 0.1, colors: WHITE, count: one },
    { kit: 'modelo:pedra', chance: 0.12, colors: WHITE, count: [1, 2] },
  ];
  theme.fauna = [...(theme.fauna ?? []), { kind: 'modelo:porco', weight: 1, colors: PIG, where: 'prado', chance: 0.3 }];
}
