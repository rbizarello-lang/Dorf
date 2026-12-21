// Ampliação nítida (A9 da direção de arte, `?amplia=fsr`): divide a densidade de desenho entre a tela e a cena. Lógica pura
// (tests/upscale.ts).
//
// Sem a ampliação, o renderizador desenha na densidade do nível (o teto de pixels da Média, 1080p, e o degrau da resolução
// dinâmica) e o navegador estica o quadro até a tela: numa tela 4K a Média sai ampliada 2× pelo navegador, sem borda nenhuma.
// Com ela, o quadro passa a ter a densidade da tela e só a cena fica na do nível; o FSR 1 (post.ts) leva uma à outra.

/** O EASU do FSR 1 amplia no máximo 2× por lado: além disso o quadro fica menor que a tela e o navegador estica o resto. */
export const FSR_MAX = 2;

/**
 * `draw`: densidade (pixels por unidade CSS) que o nível desenharia; `screen`: a da tela. Devolve a densidade do quadro
 * (`ratio`) e a fração do lado em que a cena é desenhada (`scale`), de modo que `ratio × scale = draw`.
 */
export function upscaleSplit(draw: number, screen: number): { ratio: number; scale: number } {
  // Abaixo de 1% de diferença não vale o passe: o quadro fica como está.
  if (!(draw > 0) || !(screen > draw * 1.01)) return { ratio: draw, scale: 1 };
  const ratio = Math.min(screen, draw * FSR_MAX);
  return { ratio, scale: draw / ratio };
}
