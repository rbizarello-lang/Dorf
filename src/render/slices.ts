// Obra em fatias: o que leva mais que um quadro para montar (as formas do passeio na rua) é escrito como gerador, que para entre um pedaço e
// outro. Quem anda pela rua não pode parar por uma casa ou por um vizinho que chega perto.

/** Leva a obra até o fim de uma vez (testes, prévias do Blender). */
export function finish<T>(job: Generator<void, T>): T {
  for (;;) {
    const r = job.next();
    if (r.done) return r.value;
  }
}

/**
 * Milissegundos por quadro para todas as obras juntas: o piso, e a parte de um quadro numa máquina lenta. O ritmo da máquina é o do quadro mais
 * curto dos últimos `RECENT`: um soluço sozinho não pode dar a si mesmo mais obra no quadro seguinte (na RTX 3060 um engasgo puxava outro).
 */
const SLICE = 5, SHARE = 0.3, MOST = 100, RECENT = 8;

/** O tempo de obra de um quadro, dividido por todos que têm obra: a primeira que chega usa, e a próxima fica com o resto. */
export class Slices {
  private until = 0;
  private was = 0;
  private readonly gaps: number[] = [];

  /** Quadro novo. */
  frame(now = performance.now()) {
    if (this.gaps.push(now - this.was) > RECENT) this.gaps.shift();
    this.was = now;
    this.until = now + (this.gaps.length < RECENT ? SLICE : Math.max(SLICE, Math.min(MOST, Math.min(...this.gaps) * SHARE)));
  }
  get left() { return performance.now() < this.until; }

  /** Avança a obra enquanto há tempo; devolve o resultado quando ela acaba. */
  run<T>(job: Generator<void, T>): T | undefined {
    while (this.left) {
      const r = job.next();
      if (r.done) return r.value;
    }
    return undefined;
  }
}
