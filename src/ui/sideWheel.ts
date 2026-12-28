// A roda lateral do mouse (a do polegar) gira a peça. Só contas, sem DOM (tests/side-wheel.ts); quem aplica é o input.ts.

/** Quanto a roda anda (px) até o primeiro giro: menos que isto é esbarrão. */
const START = 30;
/** Roda parada por este tempo (ms): o próximo evento é outro movimento. Folgado porque, num quadro lento, o navegador junta o resto do empurrão num evento só. */
const PAUSE_MS = 250;
/** Pixels de uma unidade de `deltaMode` (pixel, linha, página). A linha é a mesma do zoom, em `input.ts`. */
const UNIT = [1, 33, 400];

/**
 * A roda manda dezenas de eventos por movimento. Um empurrão vale um giro; com a roda sempre andando, um giro a cada `rest`
 * e pouco. O deslize no touchpad chega pelo mesmo evento: movimento com algo na vertical é zoom e não gira a peça até parar.
 */
export class SideWheel {
  private last = -Infinity;
  private zooming = false;
  /** O último giro deste movimento (0 = ainda nenhum) e quando foi. */
  private dir: 1 | 0 | -1 = 0;
  private turnedAt = 0;
  /** Quanto a roda andou desde o último giro, e quanto voltou, sem parar, contra ele (px). */
  private sum = 0;
  private back = 0;

  /**
   * Sem parar a roda, `rest` é o descanso depois de cada giro (ms) e `next` quanto ela ainda anda (px) até o próximo. O padrão é o da
   * roda do polegar, que corre solta; na de cima, de dentes, cada dente pede um giro.
   */
  constructor(private readonly rest = 300, private readonly next = 100) {}

  /** Lê um evento `wheel` (`now` em ms) e devolve o giro que ele pede: 1 = para a direita, como o `R`; -1 = para a esquerda. */
  read(dx: number, dy: number, mode: number, now: number): 1 | 0 | -1 {
    if (now - this.last > PAUSE_MS) {
      this.zooming = false;
      this.dir = 0;
      this.sum = this.back = 0;
    }
    this.last = now;
    if (dy) this.zooming = true;
    if (this.zooming || !dx) return 0;
    const px = dx * (UNIT[mode] ?? 1);
    if (!this.dir) {
      this.sum += px;
      return Math.abs(this.sum) < START ? 0 : this.turn(px, now);
    }
    if (px * this.dir < 0) {
      // A volta de verdade gira na hora, sem descanso a cumprir; o tremor de um ou outro pixel, não.
      this.back += Math.abs(px);
      return this.back < START ? 0 : this.turn(px, now);
    }
    this.back = 0;
    // O que anda durante o descanso é do empurrão que já girou.
    if (now - this.turnedAt < this.rest) return 0;
    this.sum += Math.abs(px);
    return this.sum < this.next ? 0 : this.turn(px, now);
  }

  private turn(px: number, now: number): 1 | -1 {
    this.turnedAt = now;
    this.sum = this.back = 0;
    return (this.dir = px > 0 ? 1 : -1);
  }
}
