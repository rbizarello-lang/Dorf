// Ampliação nítida (A9 da direção de arte, `?amplia=fsr`): divide a densidade de desenho entre a tela e a cena. Lógica pura
// (tests/upscale.ts).
//
// Sem a ampliação, o renderizador desenha na densidade do nível (o teto de pixels da Média, 1080p, e o degrau da resolução
// dinâmica) e o navegador estica o quadro até a tela: numa tela 4K a Média sai ampliada 2× pelo navegador, sem borda nenhuma.
// Com ela, o quadro passa a ter a densidade da tela e só a cena fica na do nível; o FSR 1 (post.ts) leva uma à outra.

/** Menor fração do lado que a reconstrução temporal aceita: abaixo de metade cada pixel da tela espera quadros demais por uma amostra. */
export const TAAU_MIN = 0.5;

/**
 * Reconstrução temporal (TAAU, a Alta numa placa forte): o quadro sai na densidade da tela e a cena é desenhada com no máximo
 * `target` pixels; a média de vários quadros, cada um com um desvio de menos de um pixel, devolve o detalhe da tela cheia.
 * `out` = pixels do quadro na densidade da tela; `res` = degrau da resolução dinâmica (1 = cheio). Devolve a fração do lado em que a
 * cena é desenhada (`scale`) e a do quadro (`frame`): a cena cede primeiro, e o quadro só encolhe quando ela chega ao piso.
 */
export function taauSplit(out: number, target: number, res = 1): { scale: number; frame: number } {
  if (!(out > 0) || !(target > 0)) return { scale: 1, frame: 1 };
  const want = Math.min(1, Math.sqrt(target / out)) * res;
  const scale = Math.max(TAAU_MIN, want);
  // Colado em 1 não vale desenhar a cena um fio menor que o quadro.
  return { scale: scale > 0.99 ? 1 : scale, frame: Math.min(1, want / scale) };
}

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
