// A roda lateral do mouse (a do polegar) gira a peça. Só contas, sem DOM (tests/side-wheel.ts); quem aplica é o input.ts.

/** Quanto a roda anda (px) até o primeiro giro: menos que isto é esbarrão. */
const START = 30;
/** Dali em diante, sem parar a roda: o descanso depois de cada giro (ms) e quanto ela ainda anda (px) até o próximo. */
const REST_MS = 300;
const NEXT = 100;
/** Roda parada por este tempo (ms): o próximo evento é outro movimento. Folgado porque, num quadro lento, o navegador junta o resto do empurrão num evento só. */
const PAUSE_MS = 250;
/** Pixels de uma unidade de `deltaMode` (pixel, linha, página). A linha é a mesma do zoom, em `input.ts`. */
const UNIT = [1, 33, 400];

/**
 * A roda manda dezenas de eventos por movimento. Um empurrão vale um giro; com a roda sempre andando, um giro a cada `REST_MS`
 * e pouco. O deslize no touchpad chega pelo mesmo evento: movimento com algo na vertical é zoom e não gira a peça até parar.
 */
export class SideWheel {
  private last = -Infinity;
  private turnedAt = -Infinity;
  private sum = 0;
  private zooming = false;

  /** Lê um evento `wheel` (`now` em ms) e devolve o giro que ele pede: 1 = para a direita, como o `R`; -1 = para a esquerda. */
  read(dx: number, dy: number, mode: number, now: number): 1 | 0 | -1 {
    if (now - this.last > PAUSE_MS) {
      this.restart();
      this.zooming = false;
    }
    this.last = now;
    if (dy) this.zooming = true;
    if (this.zooming || !dx) return 0;
    // Voltou para o outro lado: é outro movimento, sem descanso a cumprir.
    if (this.sum * dx < 0) this.restart();
    const going = this.turnedAt > -Infinity;
    // O que anda durante o descanso é do empurrão que já girou; fica só o sinal, para notar a volta.
    if (going && now - this.turnedAt < REST_MS) {
      this.sum = Math.sign(dx);
      return 0;
    }
    this.sum += dx * (UNIT[mode] ?? 1);
    if (Math.abs(this.sum) < (going ? NEXT : START)) return 0;
    this.turnedAt = now;
    this.sum = Math.sign(dx);
    return dx > 0 ? 1 : -1;
  }

  private restart() {
    this.sum = 0;
    this.turnedAt = -Infinity;
  }
}
