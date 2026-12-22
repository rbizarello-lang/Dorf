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
 * Noite funda (estudo da luz, dezembro de 2026; `docs/propostas/luz/ESTUDO.md`): a noite deixa de ser o dia com um filtro azul.
 * O céu pesa menos e o luar um pouco mais (`hemi` multiplica o céu, `moon` o luar): a face virada para a lua segue clara e o
 * lado de sombra escurece, então o relevo e as casas ganham volume. O chão deitado perde 6% da luz (luar × 0,8 + céu × 0,5, a
 * conta do teste de legibilidade, que lê estes números). `curve` é a curva de contraste da noite no pós (os tons baixos descem,
 * os realces quentes ficam; a Baixa não tem pós e fica sem ela); `bloom` é a força do brilho em volta das janelas e dos
 * lampiões com a noite fechada (o limiar também desce); `lamps` multiplica as poças dos lampiões, que passam a cair à frente
 * da porta de cada casa, `glint` é o reflexo dessas luzes na água,
 * `land` escurece (e esfria) o entorno seco (pergaminho, areia, chapada), que era a maior mancha clara da noite, e `sea`
 * escurece o mar do entorno.
 */
export const NIGHT_DEEP = { glow: 1.7, halo: 1.3, hemi: 0.62, moonRim: 0.7, moon: 1.05, lamps: 1.2, bloom: 0.85, curve: 0.45, glint: 1.9, land: 0.55, sea: 0.52 } as const;

/**
 * Moldura da noite (leva 3 do plano visual): a cordilheira do entorno vira silhueta azul ao luar, o pé dela recebe o mesmo
 * escurecimento do entorno, as nuvens baixam e a pilha da peça da vez segue a hora. Só a moldura: a ilha e `NIGHT_DEEP` ficam
 * como eram. `#noite=base` (main.ts) volta tudo ao de antes.
 */
export const NIGHT_FRAME = { on: true };

/**
 * Quanto a hora é a dourada (0 a 1), pela altura do sol (`sunY`, direção normalizada): a luz de diorama o põe a 27° nela e nunca
 * abaixo de 32° de dia (`LUZ`, skyPalette.ts). Segue a fusão entre as horas e zera na noite.
 */
export const goldenAmount = (sunY: number, night: number) => Math.min(1, Math.max(0, (0.525 - sunY) / 0.06)) * (1 - Math.min(1, night));
