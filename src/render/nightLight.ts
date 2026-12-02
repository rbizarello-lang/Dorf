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

/**
 * Hierarquia da luz à noite (rodada 3 do visual, item 5), por casa (`decoMaterial` com `vary`): `asleep` = parte das casas com
 * as janelas apagadas; `dim` e `bright` = a luz da casa mais fraca e da mais forte (a distribuição pende para a fraca, pelo cubo
 * do sorteio); `ember` = o tom de brasa que multiplica a cor da janela do tema e `emberShare` = até que fração das casas ele
 * chega (as outras ficam no tom do tema). Marcos, igrejas, lampiões e bancas não entram: ficam na luz cheia e viram o foco.
 */
export const NIGHT_VARY = { asleep: 0.2, dim: 0.22, bright: 1.05, ember: [1, 0.5, 0.2], emberShare: 0.8 } as const;

/**
 * Gradação da noite (item 5, a 4.1 do plano visual): com a noite, as sombras da imagem puxam para `shade` com força `shadeK` e
 * os realces (janelas, lampiões, halo) para a cor da janela do tema com força `lightK`. Nos temas de chão quente (Egito, Brasil)
 * a noite inteira saía parda; assim a sombra esfria e os focos seguem quentes. Só o pós (Alta e acima): o teste de legibilidade
 * mede a luz, não a gradação. `coolMin` é quanto dessa sombra fria vale num tema de prado verde ou branco, cuja noite já sai azulada
 * (Chamonix, Inverno, Holanda); o de prado quente leva a força inteira a partir de `warmAt` (o quanto o vermelho do prado passa
 * da média do verde e do azul, em sRGB de 0 a 1: a areia do Egito dá ~0,2).
 */
export const NIGHT_GRADE = { shade: '#5f7fd0', shadeK: 0.2, lightK: 0.1, coolMin: 0.4, warmAt: 0.16 } as const;
