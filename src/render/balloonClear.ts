// Quando um balão de ar quente (`Theme.balloons`) fica entre a câmera próxima e o que se olha, ele cobre a vila: esta é a
// regra que o tira da frente. Só números (sem three.js), para o teste conferir.

/** O balão visto da câmera neste quadro. */
export interface BalloonView {
  /** Fração da altura da tela que o balão cobre. */
  size: number;
  /** Centro dele na tela, em coordenadas de recorte (-1 a 1). */
  x: number;
  y: number;
  /** Distância da câmera ao balão e ao ponto olhado. */
  depth: number;
  focus: number;
}

/**
 * O balão está na frente? Grande na tela, sobre ela e mais perto que o ponto olhado. Com histerese (`was`): para voltar ele
 * precisa ficar bem menor, sair mais da tela ou passar para trás, e por isso não pisca na divisa.
 */
export function balloonInWay(was: boolean, v: BalloonView) {
  if (v.depth <= 0 || v.depth > v.focus * (was ? 1.02 : 0.94)) return false;
  const edge = (was ? 1.08 : 0.92) + v.size;
  return v.size > (was ? 0.17 : 0.21) && Math.abs(v.x) < edge && Math.abs(v.y) < edge;
}
