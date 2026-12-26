import type { Quest } from '../core/board';
import type { TimeOfDay } from '../render/world';
import { corner } from '../core/hex';
import type { TileDef } from '../core/tiles';
import { PERIOD_LABEL, PERIOD_ORDER, THEMES, type Theme } from '../themes/themes';
import { CHARGES, HOUSE_COLORS, METALS, ORDINARIES, bannerSvg, houseHex, type Banner, type Unlocked } from './banner';
import { applyFrame } from './frames';
import { retalhoTheme } from './retalho';
import { countValue, foldParts } from './questText';
import { recordLine } from './record';
import { ToastQueue, toastMs, type ToastKind, type ToastLine } from './toasts';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;

export const TIME_LABEL: Record<TimeOfDay, string> = { dawn: 'Amanhecer', aurora: 'Aurora', day: 'Dia', golden: 'Hora dourada', dusk: 'Entardecer', night: 'Noite' };
export const TIME_ICON: Record<TimeOfDay, string> = { dawn: '◒', aurora: '✺', day: '☀', golden: '☼', dusk: '◐', night: '☾' };

interface MarkerView {
  id: number;
  x: number;
  y: number;
  visible: boolean;
  text: string;
  color: string;
  /** Sítio escondido (estilo de carimbo), em vez de missão. */
  kind?: string;
  /** Estandarte apagado: a peça da vez está passando por baixo dele. */
  dim?: boolean;
  /** Estandarte de missão longe da câmera: fica invisível (some com um fade). */
  far?: boolean;
  /** Segunda linha de uma etiqueta (`kind`), em tom menor: o que a jogada muda só na paisagem. */
  sub?: string;
  /** Desenho do terreno no pano do estandarte (chave de `GLYPH`); sem ele, a bolinha. */
  glyph?: string;
  /** Etiqueta do fantasma: a jogada cumpre (verde) ou perde (vermelho) uma missão. */
  tone?: 'good' | 'bad';
  /** Etiqueta que pulsa: a guia das três jogadas aponta para ela. */
  pulse?: boolean;
  /** Anel da guia (`kind: 'ring'`): largura e altura na tela, em px. */
  w?: number;
  h?: number;
  /** `kind: 'edge'` (seta na borda para o que ficou fora da janela): para onde aponta, em radianos (0 = direita, π/2 = para baixo). */
  angle?: number;
}

function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

// Desenho de cada terreno (e das missões de contagem), em traço claro sobre a cor: a cor
// sozinha não basta (daltonismo; no Cerrado a Mata é amarela e a Roça é verde).
const GLYPH: Record<string, string> = {
  t0: '<path d="M7 19c0-4 1-7 2-10M12 19c0-5 0-9 1-12M17 19c0-4-1-6-2-9"/>',
  t1: '<path d="M12 4l6 9h-3.5l3.5 5H6l3.5-5H6z" fill="#fff"/><path d="M12 18v3"/>',
  t2: '<path d="M12 21V8M12 9l-3-3M12 9l3-3M12 13l-3-3M12 13l3-3M12 17l-3-3M12 17l3-3"/>',
  t3: '<path d="M5 12l7-6 7 6v8H5z" fill="#fff"/>',
  t4: '<path d="M4 10c3-3 5 3 8 0s5 3 8 0M4 16c3-3 5 3 8 0s5 3 8 0"/>',
  t5: '<path d="M8 3v18M16 3v18M6 7h12M6 12h12M6 17h12"/>',
  perfect: '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" fill="#fff"/>',
  synergy: '<path d="M9 7l-4 5 4 5M15 7l4 5-4 5"/>',
};

/** A cor de fundo pede tinta escura (os terrenos claros: neve, areia, trigo). */
function paleBg(bg: string) {
  const n = parseInt(bg.slice(1, 7), 16) || 0;
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 165;
}

/** Ícone do terreno (ou da missão) em SVG, claro ou escuro conforme a cor de fundo `bg` (#rrggbb). */
export function glyph(key: string, bg: string) {
  const ink = paleBg(bg) ? '#3b2a24' : '#fff';
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${(GLYPH[key] ?? '').replaceAll('#fff', ink)}</svg>`;
}

const questGlyph = (q: Quest) => (q.kind === 'perfect' || q.kind === 'synergy' ? q.kind : `t${q.terrain}`);

export function questLabel(q: Quest, theme: Theme) {
  const name = theme.terrainNames[q.terrain];
  if (q.kind === 'close') return `Fechar ${name}`;
  if (q.kind === 'perfect') return `${q.target} encaixes perfeitos${q.min ? ` com ${q.min}+ vizinhas` : ''}`;
  if (q.kind === 'synergy') return `${q.target}× ${theme.synergy[q.syn!]}`;
  return q.exact ? `${name}: exatamente ${q.target}` : `${name}: ${q.target} ou mais`;
}

/** Título, linha de baixo e cor do cartão de uma missão. */
function questCard(q: Quest, theme: Theme) {
  const count = `${Math.min(q.progress, q.target)}/${q.target}`;
  const color = theme.terrainColors[q.terrain];
  if (q.kind === 'close') {
    const open = q.open ?? 0;
    return { title: `Fechar ${theme.terrainNames[q.terrain]}`, sub: open === 1 ? 'falta 1 borda aberta' : `faltam ${open} bordas abertas`, color };
  }
  if (q.kind === 'perfect') return { title: 'Encaixes perfeitos', sub: q.min ? `com ${q.min}+ vizinhas · ${count}` : count, color: theme.ui.accent };
  if (q.kind === 'synergy') return { title: theme.synergy[q.syn!], sub: `interações · ${count}`, color };
  return { title: theme.terrainNames[q.terrain], sub: `${q.exact ? `exatamente ${q.target}` : `${q.target} ou mais`} · ${count}`, color };
}

/** Seção "Sua casa" no topo do menu de temas: cor da casa e brasão. */
interface HouseMenu {
  /** Uma das oito cores da casa, uma das liberadas (`colors`) ou null = a cor do tema. */
  color: string | null;
  banner: Banner;
  /** Destaque do próprio tema (a opção "Tema"). */
  themeAccent: string;
  /** Cores da casa e móveis do brasão que o caderno de campo já liberou (J4.1). */
  colors?: readonly Unlocked[];
  charges?: readonly Unlocked[];
  /** Linha de rodapé: o que o caderno ainda pode liberar. */
  more?: string;
  onChange: (color: string | null, banner: Banner) => void;
}

function houseSection(h: HouseMenu, open: boolean) {
  const field = houseHex(h.color, h.colors) ?? h.themeAccent;
  const pressed = (on: boolean) => `aria-pressed="${on}"`;
  const dot = (id: string, hex: string, name: string, on: boolean, extra = '') => `<button class="dot${extra}" type="button" data-k="color" data-v="${esc(id)}" style="--c:${esc(hex)}" title="${esc(name)}" ${pressed(on)}></button>`;
  const dots = [dot('tema', h.themeAccent, 'Cor do tema', !h.color)]
    .concat(Object.entries(HOUSE_COLORS).map(([id, c]) => dot(id, c.hex, c.name, h.color === id)))
    .concat((h.colors ?? []).map((c) => dot(c.id, c.hex ?? h.themeAccent, c.name, h.color === c.id, ' earned')))
    .join('');
  const row = (k: keyof Banner, list: Record<string, string>) =>
    Object.entries(list)
      .map(([id, label]) => `<button type="button" data-k="${k}" data-v="${esc(id)}" ${pressed(h.banner[k] === id)}>${k === 'metal' ? id[0].toUpperCase() + id.slice(1) : esc(label)}</button>`)
      .join('');
  const earned = Object.fromEntries((h.charges ?? []).map((c) => [c.id, c.name]));
  // Recolhida e depois dos temas (auditoria de 07/12/2026: aberta no topo, empurrava o primeiro tema uns 400 px para baixo no celular).
  return `<details class="house-box"${open ? ' open' : ''}><summary><h3>Sua casa</h3></summary><div class="house">
    <span class="crest-big">${bannerSvg(field, h.banner, 56)}</span>
    <div class="row">${dots}</div>
    <div class="row">${row('metal', METALS)}</div>
    <div class="row">${row('ordinary', ORDINARIES)}</div>
    <div class="row">${row('charge', { ...CHARGES, ...earned })}</div>
    ${h.more ? `<p class="house-more">${esc(h.more)}</p>` : ''}
  </div></details>`;
}

/** Opção de um menu do topo (qualidade, câmera). */
interface MenuItem {
  id: string;
  label: string;
  note?: string;
  /** Atalho de teclado mostrado à direita. */
  key?: string;
  current?: boolean;
}

/**
 * Setas, Home e End andam entre os botões de um menu aberto, com o foco dentro dele (o teclado não chega ao tabuleiro).
 * O resumo de um `<details>` entra na volta; os botões de dentro dele, só com ele aberto ("Sua casa", no menu de temas).
 */
function menuKeys(e: KeyboardEvent, box: HTMLElement) {
  const items = [...box.querySelectorAll<HTMLElement>('button, summary')].filter((b) => !(b instanceof HTMLButtonElement && b.disabled) && !b.closest('details:not([open]) > :not(summary)'));
  const i = items.indexOf(document.activeElement as HTMLElement);
  if (i < 0) return;
  const n = items.length;
  const j = e.key === 'ArrowDown' ? (i + 1) % n : e.key === 'ArrowUp' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
  if (j < 0) return;
  e.preventDefault();
  e.stopPropagation();
  items[j].focus();
}

export class Hud {
  readonly score = $('score');
  readonly best = $('best');
  readonly stack = $('stack');
  readonly preview = $('preview');
  readonly quests = $('quests');
  readonly toasts = $('toasts');
  readonly floaters = $('floaters');
  readonly markers = $('markers');
  readonly modal = $('modal');
  readonly modalBody = $('modal-body');
  readonly themeMenu = $('theme-menu');
  readonly themeBtn = $('btn-theme');
  readonly menu = $('menu');
  private menuBtn: HTMLElement | null = null;
  readonly stats = $<HTMLPreElement>('stats');
  readonly hint = $('hint');
  readonly confirm = $<HTMLButtonElement>('confirm');
  private questEls = new Map<number, HTMLElement>();
  private foldBtn: HTMLButtonElement | null = null;
  private markerEls = new Map<number, HTMLElement>();
  private shownScore = 0;
  private targetScore = 0;

  constructor() {
    for (const box of [this.menu, this.themeMenu]) box.addEventListener('keydown', (e) => menuKeys(e, box));
  }

  applyTheme(theme: Theme) {
    const root = document.documentElement.style;
    root.setProperty('--bg', theme.bg);
    root.setProperty('--panel', theme.ui.panel);
    root.setProperty('--ink', theme.ui.ink);
    root.setProperty('--soft', theme.ui.soft);
    root.setProperty('--accent', theme.ui.accent);
    root.setProperty('color-scheme', theme.ui.frame === 'madeira' || theme.ui.frame === 'metal' ? 'dark' : 'light');
    applyFrame(theme.ui);
    retalhoTheme(theme.ui);
    $('theme-name').textContent = theme.name;
    $('theme-swatch').innerHTML = theme.terrainColors.slice(0, 5).map((c) => `<i style="background:${c}"></i>`).join('');
    for (const el of this.questEls.values()) el.remove();
    this.questEls.clear();
    for (const el of this.markerEls.values()) el.remove();
    this.markerEls.clear();
  }

  /** `best` é o recorde que a partida encontrou ao começar (0 = ainda não há): ver `recordLine`. */
  setScore(score: number, best: number, instant = false) {
    this.targetScore = score;
    if (instant) this.shownScore = score;
    const text = recordLine(score, best);
    if (this.best.textContent !== text) this.best.textContent = text;
    this.best.hidden = !text;
  }

  /** Contador de pontos que "rola" até o valor novo. */
  tick(dt: number) {
    if (this.shownScore !== this.targetScore) {
      const diff = this.targetScore - this.shownScore;
      const step = Math.max(1, Math.ceil(Math.abs(diff) * Math.min(1, dt * 8)));
      this.shownScore += Math.sign(diff) * Math.min(step, Math.abs(diff));
    }
    const text = this.shownScore.toLocaleString('pt-BR');
    if (this.score.textContent !== text) this.score.textContent = text;
  }

  /** Pulso no placar ao ganhar pontos; 'big' para encaixes especiais, 'record' ao passar do recorde. */
  bumpScore(kind: '' | 'big' | 'record' = '') {
    const el = this.score;
    el.classList.remove('bump', 'big', 'record');
    void el.offsetWidth; // reinicia a animação mesmo com pontos em sequência
    el.classList.add('bump');
    if (kind) el.classList.add(kind);
  }

  /** Anuncia ao leitor de tela; o placar em si não é região viva porque rola número a número. */
  say(text: string) {
    const el = $('sr');
    // A região viva só fala quando o texto muda: o mesmo aviso em casas seguidas ganha um espaço a mais, e é dito de novo.
    el.textContent = el.textContent === text ? `${text}\u00a0` : text;
  }

  /** Número que sobe de 0 até o valor (placar final); sem animação se o sistema pede menos movimento. */
  countUp(el: HTMLElement, to: number, ms = 1200) {
    if (to <= 0 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t0 = performance.now();
    const frame = (now: number) => {
      el.textContent = countValue(to, now - t0, ms).toLocaleString('pt-BR');
      if (now - t0 < ms && el.isConnected) requestAnimationFrame(frame);
    };
    el.textContent = '0';
    requestAnimationFrame(frame);
  }

  setStack(n: number, infinite = false) {
    this.stack.textContent = infinite ? '∞' : String(Math.max(0, n));
    const box = this.stack.parentElement!;
    box.classList.toggle('low', !infinite && n <= 5);
    box.classList.toggle('wide', !infinite && n >= 1000);
    // A peça na mão conta na pilha: com 1, é a última (o rótulo diz, e o contador pulsa).
    const last = !infinite && n === 1;
    box.classList.toggle('last', last);
    box.querySelector('small')!.textContent = last ? 'última' : 'peças';
  }

  /**
   * Era da vila: nome e quanto falta para a próxima (0 a 1; null = última era). `tip` é a dica de
   * contexto da linha (modo, estação, pontos que faltam) e `mode` o modo, que o smoke lê.
   */
  setEra(label: string, progress: number | null, tip = '', mode = '') {
    const el = $('era');
    el.hidden = !label;
    el.title = tip;
    el.dataset.mode = mode;
    (el.querySelector('.era-name') as HTMLElement).textContent = label;
    const bar = el.querySelector('.era-bar') as HTMLElement;
    bar.hidden = progress === null;
    (bar.querySelector('i') as HTMLElement).style.width = `${Math.round((progress ?? 1) * 100)}%`;
  }

  /** As cartas escolhidas nas viradas de era: um ícone por carta ao lado do nome da era; o toque diz o que cada uma faz. */
  setBlessings(cards: { icon: string; name: string; rule: string }[]) {
    const b = $<HTMLButtonElement>('era-cards');
    // Com a regra junto: ela cita as construções do tema, que pode mudar no meio da partida.
    const key = cards.map((c) => `${c.name}: ${c.rule}`).join('\n');
    if (b.dataset.key === key) return;
    b.dataset.key = key;
    b.hidden = !cards.length;
    b.textContent = cards.map((c) => c.icon).join('');
    b.title = key;
    b.setAttribute('aria-label', `Cartas da era: ${cards.map((c) => c.name).join(', ')}`);
    b.onclick = () => this.summary(cards.map((c) => ({ text: `${c.icon} ${c.name}: ${c.rule}` })));
  }

  setUndo(left: number) {
    const b = $<HTMLButtonElement>('btn-undo');
    b.hidden = left <= 0;
    $('undo-n').textContent = left >= 99 ? '' : String(left);
  }

  /** Quantas ajudas o "Onde encaixa" ainda tem. `spent`: sem nenhuma para a peça da vez (o botão esmaece, e o clique diz de onde vem mais). */
  setHints(left: number, title: string, spent: boolean) {
    const b = $<HTMLButtonElement>('btn-hints'), n = $('hints-n');
    const text = String(left);
    if (n.textContent !== text) {
      if (left > Number(n.textContent || left)) {
        n.classList.remove('up');
        void n.offsetWidth; // reinicia o pulso de quem ganhou uma
        n.classList.add('up');
      }
      n.textContent = text;
    }
    // A interface costurada tira o `title` do botão e o guarda em `data-rt-title`.
    if ((b.dataset.rtTitle ?? b.title) !== title) b.title = title;
    b.classList.toggle('spent', spent);
  }

  private hexSvg(def: TileDef, theme: Theme) {
    let out = '';
    for (let i = 0; i < 6; i++) {
      const [ax, az] = corner(i);
      const [bx, bz] = corner((i + 1) % 6);
      out += `<polygon points="0,0 ${ax.toFixed(3)},${az.toFixed(3)} ${bx.toFixed(3)},${bz.toFixed(3)}" fill="${theme.terrainColors[def.edges[i]]}" stroke="${theme.ui.panel}" stroke-width="0.05" stroke-linejoin="round"/>`;
    }
    if (def.quest) out += `<circle r="0.28" fill="${theme.ui.panel}"/><text y="0.12" text-anchor="middle" font-size="0.36" font-weight="800" fill="${theme.ui.ink}">!</text>`;
    return out;
  }

  /** A próxima peça e, com o mirante, as seguintes (menores) e por quantas jogadas ele ainda as mostra (`lookout`). */
  renderNext(def: TileDef | null, theme: Theme, upcoming: TileDef[] = [], lookout = 0) {
    const svg = $('next');
    svg.parentElement!.hidden = !def;
    svg.innerHTML = def ? this.hexSvg(def, theme) : '';
    const up = $('upcoming');
    up.hidden = !def || !upcoming.length;
    up.innerHTML = upcoming.map((d) => `<svg viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true">${this.hexSvg(d, theme)}</svg>`).join('') + (lookout > 0 ? `<span>${lookout}</span>` : '');
    up.title = lookout > 0 ? `Mirante: as próximas peças ficam à vista por mais ${lookout} jogada${lookout > 1 ? 's' : ''}` : '';
  }

  /** Quantas peças a missão põe na pilha agora (com a carta Peregrinos; 0 onde a pilha não cresce). O main.ts liga ao tabuleiro. */
  questTiles: (q: Quest) => number = (q) => q.reward;

  renderQuests(quests: Quest[], theme: Theme) {
    const fold = this.ensureFold();
    const n = quests.filter((q) => q.state === 'active').length;
    fold.hidden = n === 0;
    this.foldData = { quests, theme };
    this.paintFold();
    for (const q of quests) {
      let el = this.questEls.get(q.id);
      if (q.state === 'active' && !el) {
        el = document.createElement('div');
        el.className = 'quest';
        el.innerHTML = `<i class="ico" style="background:${questCard(q, theme).color}">${glyph(questGlyph(q), questCard(q, theme).color)}</i><b></b><span class="reward"></span><span class="bar"><i></i></span>`;
        el.addEventListener('click', () => {
          if (this.quests.classList.contains('open')) this.onQuestGoto?.(q.anchor.q, q.anchor.r, q);
        });
        this.quests.appendChild(el);
        this.questEls.set(q.id, el);
      }
      if (!el) continue;
      // A carta escolhida no meio da missão muda o que ela paga: o texto acompanha enquanto a missão está ativa.
      if (q.state === 'active') {
        const pays = this.questTiles(q), tag = el.querySelector('.reward') as HTMLElement;
        tag.hidden = pays <= 0;
        tag.textContent = `+${pays} peças`;
      }
      const b = el.querySelector('b')!;
      const card = questCard(q, theme);
      b.textContent = card.title;
      const sub = document.createElement('small');
      sub.textContent = card.sub;
      b.appendChild(sub);
      (el.querySelector('.bar i') as HTMLElement).style.width = `${Math.min(100, (q.progress / q.target) * 100)}%`;
      if (q.state !== 'active' && !el.classList.contains('done') && !el.classList.contains('failed')) {
        el.classList.add(q.state === 'done' ? 'done' : 'failed');
        const dead = el;
        setTimeout(() => dead.remove(), 950);
        this.questEls.delete(q.id);
      }
    }
  }

  /** A lista de missões está aberta (os estandartes aparecem de longe). */
  get questsOpen() {
    return this.quests.classList.contains('open');
  }

  /** Clicar numa missão da lista leva a câmera até a peça dela. */
  onQuestGoto: ((q: number, r: number, quest: Quest) => void) | null = null;

  private foldData: { quests: Quest[]; theme: Theme } | null = null;

  /** O cartão fechado mostra a missão mais perto de terminar ("Alameda 5/7") e quantas mais há; aberto, é o título da lista. */
  private paintFold() {
    const b = this.foldBtn, d = this.foldData;
    if (!b || !d) return;
    const open = this.quests.classList.contains('open');
    const { text, more } = foldParts(d.quests, d.theme, open);
    const [label, badge] = b.children as unknown as [HTMLElement, HTMLElement];
    if (label.textContent !== text) label.textContent = text;
    badge.hidden = more === 0;
    badge.textContent = `+${more}`;
    b.title = open ? 'Esconder a lista de missões' : more ? `${text} e mais ${more}. Mostrar a lista de missões` : 'Mostrar a lista de missões';
    b.setAttribute('aria-expanded', String(open));
  }

  /** Clique numa seta de borda (`kind: 'edge'`): o id do marcador. */
  onEdgeClick: ((id: number) => void) | null = null;

  /** As missões ficam neste botão até alguém abrir a lista. */
  private ensureFold() {
    if (this.foldBtn) return this.foldBtn;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'quest-fold';
    b.hidden = true;
    const label = document.createElement('span');
    label.className = 'fold-text';
    const badge = document.createElement('span');
    badge.className = 'fold-more';
    b.append(label, badge);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      this.quests.classList.toggle('open');
      this.paintFold();
    });
    this.quests.prepend(b);
    this.foldBtn = b;
    return b;
  }

  updateMarkers(list: MarkerView[]) {
    const alive = new Set<number>();
    const narrow = window.innerWidth <= 520;
    for (const m of list) {
      alive.add(m.id);
      let el = this.markerEls.get(m.id);
      if (!el) {
        el = document.createElement('div');
        el.className = m.kind === 'edge' || m.kind === 'ring' ? `marker ${m.kind}` : m.kind ? `marker site ${m.kind}` : 'marker';
        if (m.kind === 'edge') {
          const id = m.id;
          el.addEventListener('click', () => this.onEdgeClick?.(id));
        }
        this.markers.appendChild(el);
        this.markerEls.set(m.id, el);
      }
      if (m.kind === 'ring') {
        // O anel fica centrado na casa, do tamanho dela na tela.
        el.style.setProperty('--c', m.color);
        el.style.display = m.visible ? '' : 'none';
        el.style.width = `${(m.w ?? 60).toFixed(0)}px`;
        el.style.height = `${(m.h ?? 36).toFixed(0)}px`;
        el.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px) translate(-50%, -50%)`;
        continue;
      }
      const sub = (m.kind && m.kind !== 'edge' && m.sub) || '';
      if (el.dataset.text !== m.text || (el.dataset.color ?? '') !== m.color || (el.dataset.sub ?? '') !== sub) {
        el.dataset.text = m.text;
        el.dataset.sub = sub;
        el.dataset.color = m.color;
        if (m.kind === 'edge') el.replaceChildren(document.createElement('i'), m.text);
        else if (m.kind) {
          el.classList.toggle('two', !!sub);
          if (sub) {
            const small = document.createElement('small');
            small.textContent = sub;
            el.replaceChildren(m.text, small);
          } else el.textContent = m.text;
        } else {
          // "12/15" não cabe no pano de sempre: o estandarte de texto comprido é mais largo.
          el.classList.toggle('long', m.text.length >= 5);
          // Estandarte: o pano leva o desenho do terreno (a cor sozinha não basta) e o número.
          const span = document.createElement('span'), pic = document.createElement('i');
          if (m.glyph) pic.innerHTML = glyph(m.glyph, m.color);
          el.classList.toggle('pic', !!m.glyph);
          el.classList.toggle('pale', paleBg(m.color));
          span.append(pic, m.text);
          el.replaceChildren(span);
        }
      }
      el.style.setProperty('--c', m.color);
      el.style.display = m.visible ? '' : 'none';
      el.classList.toggle('dim', !!m.dim);
      el.classList.toggle('far', !!m.far);
      el.classList.toggle('pulse', !!m.pulse);
      el.classList.toggle('good', m.tone === 'good');
      el.classList.toggle('bad', m.tone === 'bad');
      // O pé do mastro (ou a ponta da etiqueta do sítio) fica no ponto da peça.
      // No celular o estandarte encolhe em volta do pé do mastro, para tapar menos peças.
      if (m.kind === 'edge') {
        // A seta fica centrada no ponto da borda e aponta para a casa.
        el.style.setProperty('--a', `${(m.angle ?? 0).toFixed(3)}rad`);
        el.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px) translate(-50%, -50%)`;
        continue;
      }
      // A etiqueta de duas linhas cresce para cima: a ponta de baixo continua no mesmo lugar.
      el.style.transform = m.kind ? `translate(${(m.x - 4).toFixed(1)}px, ${(m.y - (sub ? 59 : 44)).toFixed(1)}px)` : `translate(${(m.x - 1).toFixed(1)}px, ${(m.y - 64).toFixed(1)}px)${narrow ? ' scale(0.5)' : ' scale(0.62)'}`;
    }
    for (const [id, el] of this.markerEls) {
      if (!alive.has(id)) {
        el.remove();
        this.markerEls.delete(id);
      }
    }
  }

  /** Avisos pedidos neste mesmo passo (uma jogada pede vários): viram um cartão só no fim dele. */
  private toastBatch: ToastLine[] = [];
  /** Os textos mostrados, na ordem (depuração: nenhum aviso se perde); guarda os últimos 200. */
  private toastLog: string[] = [];
  private toastQueue = new ToastQueue<{ el: HTMLElement; ms: number; text: string }>(2, {
    show: (t) => {
      this.toasts.appendChild(t.el);
      this.toastLog.push(t.text);
      if (this.toastLog.length > 200) this.toastLog.shift();
    },
    hide: (t) => {
      // Some com um fade curto; com "menos movimento", na hora.
      t.el.classList.add('leaving');
      window.setTimeout(() => t.el.remove(), 320);
    },
    later: (fn, ms) => window.setTimeout(fn, ms),
  });

  /** Um cartão só com o que a jogada causou. Aviso ruim fica mais tempo. */
  summary(lines: ToastLine[]) {
    for (const l of lines) this.toastLine(l);
  }

  toast(text: string, kind: ToastKind = '') {
    this.toastLine({ text, kind });
  }

  private toastLine(line: ToastLine) {
    this.toastBatch.push(line);
    if (this.toastBatch.length === 1) queueMicrotask(() => this.flushToasts());
  }

  private flushToasts() {
    const lines = this.toastBatch;
    this.toastBatch = [];
    if (!lines.length) return;
    const el = document.createElement('div');
    if (lines.length === 1) {
      el.className = `toast ${lines[0].kind ?? ''}`;
      el.textContent = lines[0].text;
    } else {
      // Sem a classe `bad` no cartão: ela pintava de vermelho também as linhas neutras.
      el.className = 'toast summary';
      for (const l of lines) {
        const p = document.createElement('p');
        if (l.kind) p.className = l.kind;
        p.textContent = l.text;
        el.appendChild(p);
      }
    }
    this.toastQueue.push({ el, ms: toastMs(lines), text: lines.map((l) => l.text).join(' | ') });
  }

  /** Aviso comum com um botão (o convite às cenas): entra na fila, fica mais tempo e sai no clique. */
  invite(text: string, label: string, act: () => void) {
    const el = document.createElement('div'), p = document.createElement('p'), go = document.createElement('button');
    el.className = 'toast summary notice';
    p.textContent = text;
    go.type = 'button';
    go.textContent = label;
    // O cartão inteiro responde, como o do `notice` (e o clique do botão chega aqui).
    const item = { el, ms: 8000, text };
    el.addEventListener('click', () => {
      this.toastQueue.end(item);
      act();
    }, { once: true });
    el.append(p, go);
    this.toastQueue.push(item);
  }

  private noticeEl: HTMLElement | null = null;

  /**
   * Aviso que espera o clique (peça especial liberada, monumento, recorde): não some sozinho. É um cartão
   * só, que junta as linhas enquanto estiver aberto, e não ocupa a vez dos avisos comuns.
   */
  notice(text: string) {
    let card = this.noticeEl;
    if (!card) {
      card = document.createElement('div');
      card.className = 'toast summary notice';
      const ok = document.createElement('button');
      ok.type = 'button';
      ok.textContent = 'Entendi';
      card.append(document.createElement('div'), ok);
      const mine = card;
      card.addEventListener('click', () => {
        mine.remove();
        if (this.noticeEl === mine) this.noticeEl = null;
      });
      this.toasts.prepend(card);
      this.noticeEl = card;
    }
    const p = document.createElement('p');
    p.className = 'good';
    p.textContent = text;
    card.firstElementChild!.appendChild(p);
    this.toastLog.push(text);
    if (this.toastLog.length > 200) this.toastLog.shift();
  }

  /** Depuração (`window.__toasts`): avisos pedidos, mostrados, à vista e esperando, e os textos na ordem. */
  toastStats() {
    return { pushed: this.toastQueue.pushed, shown: this.toastQueue.shown, visible: this.toastQueue.visible, waiting: this.toastQueue.waiting, notice: this.noticeEl?.querySelectorAll('p').length ?? 0, log: [...this.toastLog] };
  }

  floater(x: number, y: number, text: string, cls = '') {
    const el = document.createElement('div');
    el.className = `floater ${cls}`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.floaters.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  }

  /** Quem tinha o foco quando o diálogo abriu: o foco volta para ele ao fechar (um diálogo que troca por outro guarda o primeiro). */
  private opener: HTMLElement | null = null;

  /**
   * `poster`: o cartaz do fim de partida da interface costurada (padrão; `?ui=base` volta à de antes). Não é modal: o véu não pega o ponteiro (a câmera
   * segue no mapa), o cartão vira uma região comum (sem `aria-modal`) e o teclado mantém a câmera, a hora, o mapa e a
   * foto (`posterOpen`, src/ui/input.ts). `html` vai no cartão; `outside`, fora dele (a legenda no canto do mapa).
   */
  showModal(html: string, poster?: { outside: string }) {
    if (this.modal.hidden) {
      const el = document.activeElement;
      this.opener = el instanceof HTMLElement && el !== document.body ? el : null;
    }
    this.modal.querySelector(':scope > .rt-caption')?.remove();
    this.modal.classList.toggle('rt-poster', !!poster);
    const sheet = this.modalBody.parentElement!;
    sheet.setAttribute('role', poster ? 'region' : 'dialog');
    // O título do cartão (`#modal-title`) segue dando nome à região.
    if (poster) {
      sheet.removeAttribute('aria-modal');
      this.modal.insertAdjacentHTML('beforeend', poster.outside);
    } else sheet.setAttribute('aria-modal', 'true');
    this.modalBody.innerHTML = html;
    this.modal.hidden = false;
    // O cartaz abre pelo título: o foco no primeiro botão rolava o que não cabe e cortava o começo. Nas outras telas o botão com foco fica à vista.
    if (poster) sheet.scrollTop = 0;
    (this.modalBody.querySelector('button') as HTMLButtonElement | null)?.focus({ preventScroll: !!poster });
  }

  hideModal() {
    if (this.modal.hidden) return;
    this.modal.hidden = true;
    this.modal.classList.remove('rt-poster');
    this.modal.querySelector(':scope > .rt-caption')?.remove();
    const back = this.opener;
    this.opener = null;
    // Só se o foco ficou no diálogo (ou caiu no corpo da página): quem já mandou o foco para outro lugar ganha.
    const el = document.activeElement;
    if (back?.isConnected && !back.closest('[hidden]') && (!el || el === document.body || this.modal.contains(el))) back.focus({ preventScroll: true });
    else if (this.modal.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  }

  get modalOpen() {
    return !this.modal.hidden;
  }

  /** O que está aberto é o cartaz do fim (não modal): `modalOpen` segue verdadeiro, mas a câmera e as vistas continuam. */
  get posterOpen() {
    return !this.modal.hidden && this.modal.classList.contains('rt-poster');
  }

  /** Brasão no placar. */
  setCrest(svg: string) {
    $('crest').innerHTML = svg;
  }

  /** "Sua casa" fica aberta quando o menu é refeito por uma escolha dentro dela (cor, metal, peça, móvel). */
  private houseOpen = false;

  /** `note(t)`: um trecho curto ao lado da época de cada tema (os segredos achados); vazio = nada. */
  openThemeMenu(current: Theme, onPick: (t: Theme) => void, house?: HouseMenu, note?: (t: Theme) => string) {
    this.closeMenu();
    const houseOpen = this.houseOpen;
    this.houseOpen = false;
    const opt = (t: Theme) => `<button class="theme-opt" type="button" data-id="${t.id}" aria-current="${t.id === current.id}" title="${esc(t.tagline)}">
        <span class="swatch">${t.terrainColors.slice(0, 5).map((c) => `<i style="background:${c}"></i>`).join('')}</span>
        <strong>${esc(t.name)}</strong>
        <span>${esc(t.era)}${note?.(t) ? ` · ${esc(note(t))}` : ''}</span>
        ${t.ruleNote ? `<em>${esc(t.ruleNote)}</em>` : ''}
      </button>`;
    this.themeMenu.innerHTML =
      PERIOD_ORDER.map((p) => {
        const list = THEMES.filter((t) => t.period === p);
        return list.length ? `<h3>${PERIOD_LABEL[p]}</h3>${list.map(opt).join('')}` : '';
      }).join('') + (house ? houseSection(house, houseOpen) : '');
    if (house) {
      this.themeMenu.querySelectorAll<HTMLButtonElement>('.house button').forEach((b) =>
        b.addEventListener('click', () => {
          const { k, v } = b.dataset as { k: string; v: string };
          // O menu é refeito: o foco do teclado volta ao mesmo botão no menu novo.
          const refocus = document.activeElement === b;
          const banner = { ...house.banner };
          let color = house.color;
          if (k === 'color') color = v === 'tema' ? null : v;
          else (banner as Record<string, string>)[k] = v;
          house.onChange(color, banner);
          const top = this.themeMenu.scrollTop;
          this.houseOpen = true;
          this.openThemeMenu(current, onPick, { ...house, color, banner }, note);
          this.themeMenu.scrollTop = top;
          if (refocus) this.themeMenu.querySelector<HTMLElement>(`.house button[data-k="${CSS.escape(k)}"][data-v="${CSS.escape(v)}"]`)?.focus({ preventScroll: true });
        }),
      );
    }
    this.themeMenu.hidden = false;
    this.themeBtn.setAttribute('aria-expanded', 'true');
    const cur = this.themeMenu.querySelector<HTMLElement>('[aria-current="true"]');
    cur?.scrollIntoView({ block: 'nearest' });
    // Aberto pelo teclado, o foco vai para o tema atual (pelo mouse fica onde está).
    if (this.themeBtn.matches(':focus-visible')) cur?.focus({ preventScroll: true });
    this.themeMenu.querySelectorAll<HTMLButtonElement>('.theme-opt').forEach((b) =>
      b.addEventListener('click', () => {
        this.closeThemeMenu();
        onPick(THEMES.find((t) => t.id === b.dataset.id)!);
      }),
    );
  }

  closeThemeMenu() {
    const had = !this.themeMenu.hidden && this.themeMenu.contains(document.activeElement);
    this.themeMenu.hidden = true;
    this.themeBtn.setAttribute('aria-expanded', 'false');
    if (had) this.themeBtn.focus({ preventScroll: true });
    this.closeMenu();
  }

  /** Menu preso a um botão do topo; clicar de novo no mesmo botão fecha. */
  toggleMenu(btn: HTMLElement, items: MenuItem[], onPick: (id: string) => void) {
    const same = this.menuBtn === btn && !this.menu.hidden;
    this.closeThemeMenu();
    if (same) return;
    this.menu.innerHTML = items
      .map(
        (it) => `<button class="menu-opt" type="button" role="menuitem" data-id="${esc(it.id)}" aria-current="${!!it.current}">
        <strong>${esc(it.label)}</strong>${it.key ? `<kbd>${esc(it.key)}</kbd>` : ''}
        ${it.note ? `<span>${esc(it.note)}</span>` : ''}
      </button>`,
      )
      .join('');
    this.menu.hidden = false;
    this.menuBtn = btn;
    btn.setAttribute('aria-expanded', 'true');
    // Aberto pelo teclado, o foco vai para o primeiro item; as setas andam entre eles (`menuKeys`).
    if (btn.matches(':focus-visible')) this.menu.querySelector<HTMLElement>('.menu-opt')?.focus({ preventScroll: true });
    this.menu.querySelectorAll<HTMLButtonElement>('.menu-opt').forEach((b) =>
      b.addEventListener('click', () => {
        this.closeMenu();
        onPick(b.dataset.id!);
      }),
    );
  }

  closeMenu() {
    const had = !this.menu.hidden && this.menu.contains(document.activeElement);
    this.menu.hidden = true;
    this.menuBtn?.setAttribute('aria-expanded', 'false');
    if (had) this.menuBtn?.focus({ preventScroll: true });
    this.menuBtn = null;
  }
}
