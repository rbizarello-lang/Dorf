// O gesto de dois dedos sobre o mapa. Só contas, sem DOM nem câmera (tests/gesture.ts); quem aplica é o input.ts.
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** O que o movimento pede à câmera desde o passo anterior. */
export interface GestureStep {
  /** Giro em radianos (positivo = os dedos torcendo no sentido horário). */
  readonly turn: number;
  /** Inclinação em radianos (positivo sobe para a vista de mapa). */
  readonly tilt: number;
  /** Fator da distância (menor que 1 aproxima). */
  readonly zoom: number;
  /** O meio dos dedos antes e agora: o chão que estava sob `from` vai para `to`. Nulos quando o gesto é de órbita. */
  readonly from: Point | null;
  readonly to: Point | null;
}

/** Quanto um dedo anda (px) até o gesto dizer o que é. */
const START = 10;
/** Os dedos andam juntos quando o meio deles anda este tanto mais do que eles se afastam ou torcem. Com um dedo parado a razão é 1. */
const TOGETHER = 1.5;
/** Tremor da pinça que não gira o mapa (rad, uns 6°). Dali em diante o giro é o do dedo, sem salto. */
const TWIST_SLACK = 0.1;
const TURN_PER_PX = 0.008;
const TILT_PER_PX = 0.006;

const same = (p: Point, q: Point) => p.x === q.x && p.y === q.y;
const wrap = (d: number) => (d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d);
const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
const gap = (a: Point, b: Point) => Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));

/**
 * Os dois dedos andando juntos são o botão direito do mouse: de lado gira, para cima e para baixo inclina, um eixo por gesto. Qualquer
 * outro movimento (abrir, fechar, torcer, um dedo parado e o outro em arco) prende o mapa aos dedos: aproxima, gira e arrasta de uma vez.
 */
export class TwoFingers {
  private mode: 'pending' | 'turn' | 'tilt' | 'hold' = 'pending';
  private twisted = 0;
  /** O limiar já passou no quadro anterior: decide no seguinte, porque a tela pode ter lido um dedo e ainda não o outro. */
  private started = false;
  private a: Point;
  private b: Point;

  constructor(private readonly a0: Point, private readonly b0: Point) {
    this.a = a0;
    this.b = b0;
  }

  /** A posição dos dois dedos neste quadro; null com eles parados ou enquanto o gesto não se decide. */
  move(a: Point, b: Point): GestureStep | null {
    if (same(a, this.a) && same(b, this.b)) return null;
    const pa = this.a, pb = this.b;
    this.a = a;
    this.b = b;
    const dang = wrap(angle(a, b) - angle(pa, pb));
    const before = this.twisted;
    this.twisted += dang;
    if (this.mode === 'pending') {
      const ax = a.x - this.a0.x, ay = a.y - this.a0.y, bx = b.x - this.b0.x, by = b.y - this.b0.y;
      if (Math.max(Math.hypot(ax, ay), Math.hypot(bx, by)) < START) return null;
      if (!this.started) {
        this.started = true;
        return null;
      }
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      const apart = Math.hypot(bx - ax, by - ay) / 2;
      this.mode = Math.hypot(mx, my) <= TOGETHER * apart ? 'hold' : Math.abs(mx) > Math.abs(my) ? 'turn' : 'tilt';
      return null;
    }
    const from = mid(pa, pb), to = mid(a, b);
    if (this.mode === 'turn') return { turn: -(to.x - from.x) * TURN_PER_PX, tilt: 0, zoom: 1, from: null, to: null };
    if (this.mode === 'tilt') return { turn: 0, tilt: (to.y - from.y) * TILT_PER_PX, zoom: 1, from: null, to: null };
    return { turn: slack(this.twisted) - slack(before), tilt: 0, zoom: gap(pa, pb) / gap(a, b), from, to };
  }
}

/** O giro acumulado sem a folga do tremor. */
const slack = (t: number) => Math.sign(t) * Math.max(0, Math.abs(t) - TWIST_SLACK);
