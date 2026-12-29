import type { Theme } from '../themes/types';

/**
 * Seis cores que se separam para quem não distingue verde de vermelho
 * (a paleta de Okabe e Ito, com a estrada em cinza escuro no lugar do preto puro).
 * A ordem é a dos terrenos: prado, mata, plantação, vila, rio, estrada.
 */
export const SAFE_TERRAIN: [string, string, string, string, string, string] = ['#f0e442', '#009e73', '#e69f00', '#cc79a7', '#0072b2', '#333333'];

/**
 * O chão e a legenda passam a usar a mesma cor, para a borda na peça bater com o ícone. As cores próprias do chão da vila
 * (`villageGround`) saem, porque cobririam a cor segura entre as ruas; ficam só as medidas dela (neve pisada, moita), com
 * o quintal na cor da vila: verde, ele imitava o prado e a mata.
 */
export function withSafeColors(theme: Theme): Theme {
  const v = theme.villageGround;
  // A tinta da estação no chão (a palha da seca no Brasil, as folhas caídas) e a várzea do Nilo tirariam o prado e o quintal da cor da legenda.
  const seasonLook = theme.seasonLook && Object.fromEntries(Object.entries(theme.seasonLook).map(([s, look]) => [s, { ...look, ground: undefined, fallen: undefined }]));
  return { ...theme, terrainColors: SAFE_TERRAIN, ground: SAFE_TERRAIN, water: SAFE_TERRAIN[4], floodplain: undefined, seasonLook, villageGround: { cover: v?.cover, tuft: v?.tuft, tread: v?.tread, beds: false, yard: SAFE_TERRAIN[3] } };
}

/** Só a própria caixa grava uma escolha, para preservar o padrão de cada modo ao alterar outras opções. */
export function vivaPreference(control: { name: string; checked: boolean }): '0' | '1' | null {
  return control.name === 'viva' ? control.checked ? '1' : '0' : null;
}
