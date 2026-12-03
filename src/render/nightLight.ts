// Luz da noite (luar e céu), sem three.js: o World a usa em `skyFor` e o teste de legibilidade
// confere com ela se prado, mata e plantação ainda se distinguem no escuro.
export const NIGHT_LIGHT = {
  // Luar forte e pouco azul: com o luar fraco e muito azul, todos os verdes viravam um só.
  sun: '#c4cef0',
  sunI: 1.2,
  hemiSky: '#5d6b96',
  hemiGround: '#242a3a',
  hemiI: 1.2,
} as const;

/**
 * Noite com foco (V10, `LuzSpec.night` da luz de diorama): as janelas e os lampiões acesos ficam no centro da imagem. `glow`
 * multiplica a luz das janelas, dos lampiões e do halo; `halo` é a mancha larga de luz quente em volta das vilas; `hemi` baixa
 * o céu da noite (o teste de legibilidade a aplica sobre `NIGHT_LIGHT.hemiI`); `moonRim` acende de luar a borda das casas e
 * das serras, para o telhado escuro não sumir na mata.
 */
export const NIGHT_FOCUS = { glow: 1.5, halo: 2, hemi: 0.85, moonRim: 0.7 } as const;
