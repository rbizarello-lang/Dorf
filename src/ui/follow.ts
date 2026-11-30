// A câmera que acompanha a ilha (J2.3): depois de cada jogada ela desliza o mínimo para a peça e as
// casas vazias em volta ficarem à vista. Aqui fica o que dá para testar sem câmera: a opção e a trégua.

/** Depois de quem joga mexer na câmera (arrastar, zoom, giro, teclas, minimapa), ela não se mexe sozinha por este tempo. */
export const FOLLOW_TRUCE_MS = 6000;

/** A opção guardada (`retalhos.follow`): ligada por padrão; só o valor '0' a desliga. */
export function followWanted(stored: string | null) {
  return stored !== '0';
}

/**
 * A câmera pode acompanhar esta jogada? Só com a opção ligada, fora da trégua e com o jogo na mão de
 * quem joga (`busy`: gravação, foto, a IA jogando sozinha).
 */
export function followNow(on: boolean, now: number, manualAt: number, busy = false) {
  return on && !busy && now - manualAt >= FOLLOW_TRUCE_MS;
}
