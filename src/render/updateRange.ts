/**
 * Marca para envio a faixa [início, início + n), junto com a que o atributo ainda não mandou. O three manda as faixas quando
 * desenha a malha e só então as limpa; malha escondida não é desenhada e as guarda. Por isso a faixa nova se soma à pendente em vez de tomar o lugar dela (senão o lote que volta à vista mandaria só a última e a GPU ficaria com instâncias
 * velhas), e fica uma só, para a lista não crescer enquanto o lote está escondido.
 */
export function widen(attr: { updateRanges: { start: number; count: number }[]; clearUpdateRanges(): void; needsUpdate: boolean; addUpdateRange(start: number, count: number): void }, start: number, n: number) {
  let lo = start;
  let hi = start + n;
  for (const r of attr.updateRanges) {
    lo = Math.min(lo, r.start);
    hi = Math.max(hi, r.start + r.count);
  }
  attr.clearUpdateRanges();
  attr.addUpdateRange(lo, hi - lo);
  attr.needsUpdate = true;
}
