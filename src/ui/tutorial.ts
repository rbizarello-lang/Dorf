// Dicas das primeiras partidas: um cartão curto por vez, que aparece quando o assunto acontece
// (primeiro encaixe perfeito, primeira missão, primeira interação...) e nunca volta. Substitui
// a leitura da ajuda inteira antes de jogar.
//
// Ritmo (J3.2): no máximo uma dica a cada `TIP_GAP` jogadas. Quando várias pedem a vez, sai a de
// maior prioridade; a que esperar mais de `TIP_KEEP` jogadas desiste sem contar como vista e volta
// na próxima vez que o assunto acontecer (uma dica sobre a jogada de cinco lances atrás não ensina).
// As de perigo (peça que não encaixa, pilha acabando) furam a fila e o ritmo, mas nunca saem duas
// dicas na mesma jogada.

/** Assuntos das dicas, na ordem em que costumam aparecer. A lista fixa valida o que vem do armazenamento. */
/** Cartões de modo (J3.4): o id é o do modo, e o cartão aparece na primeira vez que o modo abre. O Clássico tem a dica `inicio`, e o Entrepostos, o diálogo da carta. */
export const MODE_TIPS = ['zen', 'diario', 'exploradores', 'rotas', 'rapida', 'relevo', 'terra'] as const;
export const TIP_IDS = ['inicio', 'estrito', 'perfeito', 'missao', 'interacao', 'sitio', 'era', 'pilha', 'maravilha', 'especial', 'influencia', 'mancha', 'lavoura', 'ajuda', ...MODE_TIPS] as const;
export type TipId = (typeof TIP_IDS)[number];
/** O cartão do modo, se ele tiver um. */
export const modeTip = (mode: string): TipId | null => ((MODE_TIPS as readonly string[]).includes(mode) ? (mode as TipId) : null);

/** O cartão do HUD de que a dica fala: ela aparece ao lado dele, com uma ponta. Sem âncora, embaixo no meio. */
export type TipAnchor = 'missao' | 'pilha' | 'era';

/**
 * Prioridade e âncora de cada dica. 3 = perigo, primeira instrução ou cartão de modo (fura a fila e o ritmo);
 * 2 = assunto que acontece poucas vezes na partida; 1 = assunto que volta logo (pode esperar a próxima vez).
 */
export const TIP_META: Record<TipId, { prio: 1 | 2 | 3; anchor?: TipAnchor }> = {
  inicio: { prio: 3 },
  estrito: { prio: 3, anchor: 'pilha' },
  pilha: { prio: 3, anchor: 'pilha' },
  especial: { prio: 2, anchor: 'pilha' },
  missao: { prio: 2, anchor: 'missao' },
  era: { prio: 2, anchor: 'era' },
  maravilha: { prio: 2 },
  sitio: { prio: 2 },
  mancha: { prio: 2 },
  lavoura: { prio: 2 },
  ajuda: { prio: 2 },
  zen: { prio: 3 },
  diario: { prio: 3 },
  exploradores: { prio: 3 },
  rotas: { prio: 3 },
  rapida: { prio: 3 },
  relevo: { prio: 3 },
  terra: { prio: 3 },
  perfeito: { prio: 1 },
  interacao: { prio: 1 },
  influencia: { prio: 1 },
};

/** Jogadas entre duas dicas comuns. */
const TIP_GAP = 3;
/** Jogadas entre uma dica e uma de perigo (nunca duas na mesma jogada). */
const TIP_GAP_URGENT = 1;
/** Jogadas que uma dica comum espera na fila antes de desistir. */
const TIP_KEEP = 3;
/** O cartão de marco (`milestones.ts`) espera mais: ele não volta a acontecer. */
const MARK_KEEP = 8;

/** Um cartão de marco: usa a fila e o ritmo das dicas, mas não entra nas vistas (cada partida tem os seus). */
type MarkId = `marco:${string}`;
const isMark = (id: TipId | MarkId): id is MarkId => id.startsWith('marco:');
/** O texto do marco na hora de mostrar, ou null se a partida não está mais nele. */
type MarkText = () => { title: string; html: string } | null;

/** `sticky`: a dica fica até a próxima jogada (ou o "Entendi"), sem sumir sozinha. */
interface Tip { id: TipId | MarkId; title: string; html: string; sticky: boolean; prio: number; anchor: TipAnchor | null; at: number; resume: boolean; live?: MarkText }

interface TipStore {
  get(k: string): string | null;
  set(k: string, v: string | null): void;
}

interface TipBox { l: number; t: number; r: number; b: number }
/** Onde o cartão da dica fica em relação ao cartão do HUD, e a que distância do canto vai a ponta. */
interface TipSpot { x: number; y: number; side: 'left' | 'above' | 'below'; caret: number }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * Lugar da dica ancorada: à esquerda da pilha, acima das missões, abaixo do placar. `box` é o cartão
 * do HUD, `tw`×`th` o tamanho da dica, `vw`×`vh` a janela. Devolve null quando o cartão não está na
 * tela ou a dica não cabe ao lado dele: aí ela fica no lugar de sempre, embaixo no meio.
 */
export function tipSpot(anchor: TipAnchor, box: TipBox, vw: number, vh: number, tw: number, th: number, gap = 14, pad = 8): TipSpot | null {
  if (box.r - box.l <= 0 || box.b - box.t <= 0 || tw + 2 * pad > vw || th + 2 * pad > vh) return null;
  const cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2;
  if (anchor === 'pilha') {
    const x = box.l - gap - tw;
    if (x < pad) return null;
    const y = clamp(cy - th / 2, pad, vh - pad - th);
    return { x, y, side: 'left', caret: clamp(cy - y, 16, th - 16) };
  }
  const x = clamp(box.l, pad, vw - pad - tw);
  const caret = clamp(cx - x, 20, tw - 20);
  if (anchor === 'missao') {
    const y = box.t - gap - th;
    return y < pad ? null : { x, y, side: 'above', caret };
  }
  const y = box.b + gap;
  return y + th > vh - pad ? null : { x, y, side: 'below', caret };
}

export class Tutorial {
  private seen = new Set<TipId>();
  private queue: Tip[] = [];
  private el: HTMLElement;
  private timer = 0;
  /** A dica que está na tela (para devolvê-la à fila se um diálogo a cobrir). */
  private shown: Tip | null = null;
  /** Jogadas contadas desde que a página abriu, e a jogada em que saiu a última dica. */
  private moves = 0;
  private lastAt = -Infinity;
  /** Registro do que saiu e em que jogada (gancho `__tips`): confere o ritmo numa partida de verdade. */
  readonly log: { id: TipId | MarkId; move: number }[] = [];
  /** Desligado nos modos especiais (?auto, ?stress, ?demo) e na exportação de vídeo. */
  enabled = true;
  /** Chamado quando uma dica aparece, com a âncora dela (ou null): quem tem o DOM põe o cartão no lugar. */
  onShow: ((anchor: TipAnchor | null) => void) | null = null;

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
    if (!this.enabled || this.seen.has(id) || this.shown?.id === id || this.queue.some((t) => t.id === id)) return;
    const meta = TIP_META[id];
    this.queue.push({ id, title, html, sticky, prio: meta.prio, anchor: meta.anchor ?? null, at: this.moves, resume: false });
  }

  /** Pede um cartão de marco (peças encaixadas, nível da vila): a mesma fila e o mesmo lugar das dicas. O texto sai na hora de mostrar, com os números de então. */
  mark(key: string, live: MarkText) {
    if (!this.enabled || this.queue.some((t) => t.id === `marco:${key}`)) return;
<<<<<<< origin/main
    this.queue.push({ id: `marco:${key}`, title: '', html: '', live, sticky: false, prio: 2, anchor: key.startsWith('nivel:') ? 'era' : null, at: this.moves, resume: false });
=======
    // O nível da vila sai logo (o passeio da virada acabou de mostrá-la) e fica até a próxima jogada: ele traz a foto.
    const level = key.startsWith('nivel:');
    this.queue.push({ id: `marco:${key}`, title: '', html: '', live, sticky: level, prio: level ? 3 : 2, anchor: level ? 'era' : null, at: this.moves, resume: false });
>>>>>>> HEAD
  }

  /** A jogada foi desfeita: tira os marcos em que a partida não está mais e devolve as chaves dos que nem chegaram a aparecer. */
  recheckMarks(): string[] {
    const gone = this.queue.filter((t) => t.live && !t.live());
    this.queue = this.queue.filter((t) => !gone.includes(t));
    if (this.shown?.live && !this.shown.live()) this.close();
    return gone.filter((t) => !t.resume).map((t) => t.id.slice('marco:'.length));
  }

  /** Uma peça foi colocada: conta para o ritmo, e a dica que esperava por isso sai. */
  moved() {
    this.moves++;
    if (this.shown?.sticky) this.close();
  }

  /** Partida nova: as dicas pedidas na partida anterior não valem mais, e o ritmo recomeça. */
  fresh() {
    this.queue.length = 0;
    this.lastAt = -Infinity;
  }

  /** Chamado a cada quadro: mostra a próxima dica quando a tela está livre e o ritmo deixa. */
  tick(blocked: boolean) {
    // Um diálogo abriu por cima (as cartas da era chegam 1,5 s depois da dica "Nova era"): a dica
    // sai da frente e volta inteira quando a tela ficar livre, em vez de gastar os 11 s escondida.
    if (blocked && !this.el.hidden && this.shown) {
      this.queue.unshift({ ...this.shown, resume: true });
      this.close();
      return;
    }
    if (!this.el.hidden || blocked || !this.queue.length) return;
    // Dica comum que esperou demais desiste (não conta como vista: o assunto volta a acontecer).
    this.queue = this.queue.filter((t) => t.resume || t.prio >= 3 || this.moves - t.at <= (isMark(t.id) ? MARK_KEEP : TIP_KEEP));
    let t: Tip | null = null;
    for (const c of this.queue) if (!t || (c.resume && !t.resume) || (c.resume === t.resume && c.prio > t.prio)) t = c;
    if (!t) return;
    if (!t.resume && this.moves - this.lastAt < (t.prio >= 3 ? TIP_GAP_URGENT : TIP_GAP)) return;
    this.queue.splice(this.queue.indexOf(t), 1);
    const text = t.live ? t.live() : t;
    if (!text) return;
    this.shown = t;
    if (!t.resume) {
      this.lastAt = this.moves;
      this.log.push({ id: t.id, move: this.moves });
    }
    if (!isMark(t.id)) {
      this.seen.add(t.id);
      this.store.set('tips', [...this.seen].join(','));
    }
    this.el.querySelector('b')!.textContent = text.title;
    this.el.querySelector('p')!.innerHTML = text.html;
    this.el.hidden = false;
    this.onShow?.(t.anchor);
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
    this.lastAt = -Infinity;
    this.store.set('tips', null);
    this.close();
  }

  has(id: TipId) {
    return this.seen.has(id);
  }

  /** Conta a dica como vista sem mostrá-la (a guia das três jogadas diz o mesmo que a `inicio`). */
  markSeen(id: TipId) {
    if (this.seen.has(id)) return;
    this.seen.add(id);
    this.queue = this.queue.filter((t) => t.id !== id);
    this.store.set('tips', [...this.seen].join(','));
  }

  /** Âncora da dica que está na tela (null sem dica ou sem âncora): para reposicionar se a janela mudar. */
  get anchor(): TipAnchor | null {
    return this.shown?.anchor ?? null;
  }

  /** As dicas já mostradas, na ordem da lista (a ajuda as relê). */
  get seenIds(): TipId[] {
    return TIP_IDS.filter((id) => this.seen.has(id));
  }

  /** Quem espera a vez e há quantas jogadas saiu a última dica (gancho `__tips`). */
  get state() {
    return { moves: this.moves, last: this.lastAt, queue: this.queue.map((t) => t.id), shown: this.shown?.id ?? null };
  }

  get done() {
    return this.seen.size === TIP_IDS.length;
  }
}
