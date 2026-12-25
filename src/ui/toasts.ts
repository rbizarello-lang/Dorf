// Avisos em fila (J2.4). Antes o quarto aviso derrubava o mais antigo; agora no máximo dois ficam à
// vista e os outros esperam a vez, em ordem: nenhum se perde. Os avisos da mesma jogada viram um
// cartão só. Puro (o relógio e a tela são de quem usa), testado em tests/hud-text.ts.

export type ToastKind = '' | 'good' | 'bad';
export interface ToastLine { text: string; kind?: ToastKind }

/** Quanto tempo um aviso fica: o de uma linha, 3,3 s; cada linha a mais soma tempo de leitura, e o ruim fica mais. */
export function toastMs(lines: readonly ToastLine[]) {
  const base = 3300 + Math.max(0, lines.length - 1) * 900 + (lines.some((l) => l.kind === 'bad') ? 2000 : 0);
  return Math.min(8000, base);
}

/** Com tantos avisos esperando, cada um que entra fica menos tempo (a fila comprida atrasaria o aviso). */
const RUSH_AT = 2;
export const RUSH = 0.6;

interface QueueHost<T> {
  show(item: T, ms: number): void;
  hide(item: T): void;
  /** `setTimeout`, ou o relógio falso do teste. */
  later(fn: () => void, ms: number): void;
}

export class ToastQueue<T extends { ms: number }> {
  private open: T[] = [];
  private wait: T[] = [];
  /** Quantos entraram e quantos já foram mostrados: no fim os dois números são iguais. */
  pushed = 0;
  shown = 0;

  constructor(private readonly max: number, private readonly host: QueueHost<T>) {}

  push(item: T) {
    this.pushed++;
    if (this.open.length < this.max) this.start(item);
    else this.wait.push(item);
  }

  get visible() {
    return this.open.length;
  }

  get waiting() {
    return this.wait.length;
  }

  private start(item: T) {
    this.open.push(item);
    this.shown++;
    const ms = Math.round(item.ms * (this.wait.length >= RUSH_AT ? RUSH : 1));
    this.host.show(item, ms);
    this.host.later(() => this.end(item), ms);
  }

  /** Tira o aviso da tela (o tempo dele acabou, ou quem joga clicou) e chama o próximo. */
  end(item: T) {
    const i = this.open.indexOf(item);
    if (i < 0) return;
    this.open.splice(i, 1);
    this.host.hide(item);
    const next = this.wait.shift();
    if (next) this.start(next);
  }
}
