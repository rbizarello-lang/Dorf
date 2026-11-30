// Dicas das primeiras partidas: um cartão curto por vez, que aparece quando o assunto acontece
// (primeiro encaixe perfeito, primeira missão, primeira interação...) e nunca volta. Substitui
// a leitura da ajuda inteira antes de jogar.

/** Assuntos das dicas, na ordem em que costumam aparecer. A lista fixa valida o que vem do armazenamento. */
export const TIP_IDS = ['inicio', 'estrito', 'perfeito', 'missao', 'interacao', 'sitio', 'era', 'pilha', 'maravilha', 'especial', 'influencia', 'rotas', 'mancha'] as const;
export type TipId = (typeof TIP_IDS)[number];

/** `sticky`: a dica fica até a próxima jogada (ou o "Entendi"), sem sumir sozinha. */
interface Tip { id: TipId; title: string; html: string; sticky: boolean }

export interface TipStore {
  get(k: string): string | null;
  set(k: string, v: string | null): void;
}

export class Tutorial {
  private seen = new Set<TipId>();
  private queue: Tip[] = [];
  private el: HTMLElement;
  private timer = 0;
  /** A dica que está na tela (para devolvê-la à fila se um diálogo a cobrir). */
  private shown: Tip | null = null;
  /** Desligado nos modos especiais (?auto, ?stress, ?demo) e na exportação de vídeo. */
  enabled = true;

  constructor(private store: TipStore) {
    for (const id of (store.get('tips') ?? '').split(',')) if ((TIP_IDS as readonly string[]).includes(id)) this.seen.add(id as TipId);
    this.el = document.getElementById('tip')!;
    this.el.querySelector('button')!.addEventListener('click', () => this.close());
  }

  /**
   * Pede uma dica; se já foi vista ou já está na fila, não faz nada. A dica do primeiro lance é `sticky`:
   * sem a ajuda aberta na primeira visita, ela é a única instrução na tela e não pode sumir em 11 s
   * enquanto a página ainda carrega ou a pessoa olha o mapa.
   */
  offer(id: TipId, title: string, html: string, sticky = false) {
    if (!this.enabled || this.seen.has(id) || this.queue.some((t) => t.id === id)) return;
    this.queue.push({ id, title, html, sticky });
  }

  /** Uma peça foi colocada: a dica que esperava por isso sai. */
  moved() {
    if (this.shown?.sticky) this.close();
  }

  /** Chamado a cada quadro: mostra a próxima dica quando a tela está livre. */
  tick(blocked: boolean) {
    // Um diálogo abriu por cima (as cartas da era chegam 1,5 s depois da dica "Nova era"): a dica
    // sai da frente e volta inteira quando a tela ficar livre, em vez de gastar os 11 s escondida.
    if (blocked && !this.el.hidden && this.shown) {
      this.queue.unshift(this.shown);
      this.close();
      return;
    }
    if (!this.el.hidden || blocked || !this.queue.length) return;
    const t = this.queue.shift()!;
    this.shown = t;
    this.seen.add(t.id);
    this.store.set('tips', [...this.seen].join(','));
    this.el.querySelector('b')!.textContent = t.title;
    this.el.querySelector('p')!.innerHTML = t.html;
    this.el.hidden = false;
    clearTimeout(this.timer);
    if (!t.sticky) this.timer = window.setTimeout(() => this.close(), 11000);
  }

  close() {
    clearTimeout(this.timer);
    this.el.hidden = true;
    this.shown = null;
  }

  /** Esquece as dicas vistas (botão na ajuda). */
  reset() {
    this.seen.clear();
    this.queue.length = 0;
    this.store.set('tips', null);
    this.close();
  }

  get done() {
    return this.seen.size === TIP_IDS.length;
  }
}
