import type { Theme } from '../themes/types';
import { applyFrame } from './frames';
import { retalhoInks } from './inks';
import './retalho.css';

// Interface "retalho costurado" (rodada 2 da direção de arte, padrão desde 21/12/2026; `?ui=base` volta à de antes): painéis de tecido com pesponto na cor de
// linha do tema (`ui.thread`, ou o acento), barra do topo com 7 alvos de 44 px em grupos e ícones de traço, palco da próxima
// peça fora da prévia 3D e o fim de partida como cartaz. Tudo o que muda a aparência está em retalho.css, escopado por
// `html.ui-retalho`; com `?ui=base` nada daqui roda além de guardar o tema. Nada some: o que sai da barra está no menu ⋯
// (e nas teclas de sempre).

/** Valores aceitos de `?ui=`: a costurada é o padrão desde 21/12/2026 (escolha do Roger); `base` volta à interface de antes. */
export const UI_MODES = ['retalho', 'base'] as const;

const root = document.documentElement;
export const retalhoOn = () => root.classList.contains('ui-retalho');

// Ícones de traço, 24×24, desenhados aqui (sem arquivo, sem fonte de ícones).
const P: Record<string, string> = {
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  alvo: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/>',
  baixo: '<path d="M3 17h18M7 21h10"/><path d="M7 17a5 5 0 0 1 10 0"/><path d="M12 5.5v2.5M4.6 9.6l1.8 1.4M19.4 9.6l-1.8 1.4"/>',
  nasce: '<path d="M3 18h18"/><path d="M7 18a5 5 0 0 1 10 0"/><path d="M12 3v6M9.5 5.5 12 3l2.5 2.5"/>',
  poe: '<path d="M3 18h18"/><path d="M7 18a5 5 0 0 1 10 0"/><path d="M12 3v6M9.5 6.5 12 9l2.5-2.5"/>',
  passa: '<circle cx="12" cy="12" r="3.2"/><path d="M4 12a8 8 0 0 1 13.6-5.7M18 2.8v3.8h-3.8M20 12a8 8 0 0 1-13.6 5.7M6 21.2v-3.8h3.8"/>',
  lua: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  aurora: '<path d="M3 16c3-6 5-6 6-2s3 4 6-2 4-5 6-3"/><path d="M3 20c3-4 5-4 6-1.5s3 2.5 6-1.5 4-3 6-1.5"/>',
  nuvem: '<path d="M7 18h10a4 4 0 0 0 .4-8 6 6 0 0 0-11.6 1.6A3.3 3.3 0 0 0 7 18z"/>',
  chuva: '<path d="M7 14h10a3.6 3.6 0 0 0 .4-7.2 5.4 5.4 0 0 0-10.5 1.4A2.9 2.9 0 0 0 7 14z"/><path d="M8 17.5 7 20M12 17.5 11 20M16 17.5 15 20"/>',
  raio: '<path d="M7 13h10a3.6 3.6 0 0 0 .4-7.2 5.4 5.4 0 0 0-10.5 1.4A2.9 2.9 0 0 0 7 13z"/><path d="M12.5 13 10 17h3.5L11 21.5"/>',
  neve: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5 12 6l2.5-1.5M9.5 19.5 12 18l2.5 1.5"/>',
  solnuvem: '<path d="M9 4v1.5M3.5 9.5H5M5.1 5.6l1 1M12.9 5.6l-1 1"/><path d="M6.3 12a3 3 0 1 1 5.6-2"/><path d="M9 20h8.5a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.6 1.4A2.8 2.8 0 0 0 9 20z"/>',
  cam: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><circle cx="12" cy="13.5" r="3.5"/><path d="M9 7l1.5-3h3L15 7"/>',
  anda: '<circle cx="13" cy="4.5" r="2"/><path d="M12.5 9 9.5 14l3.5 2.5V21M9.5 14 7 20.5M12.5 9l3 3.5h3M12.5 9l-4 1.5L7 13.5"/>',
  rec: '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>',
  mais: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
  esq: '<path d="M4.5 13a7.5 7.5 0 1 0 2.6-6.4"/><path d="M4 3.5v5h5"/>',
  dir: '<path d="M19.5 13a7.5 7.5 0 1 1-2.6-6.4"/><path d="M20 3.5v5h-5"/>',
  ok: '<path d="M5 12.5 10 17.5 19 7"/>',
};
const ico = (k: string) =>
  `<svg class="rt-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k] ?? ''}</svg>`;

// Glifo de texto que o jogo já escreve no `.short` do botão → ícone. Assim o estado (hora, clima, gravação) continua vindo
// do código de sempre e o ícone acompanha.
const GLYPH: Record<string, string> = { '◒': 'nasce', '✺': 'aurora', '☀': 'sol', '☼': 'baixo', '◐': 'poe', '↻': 'passa', '☾': 'lua', '☂': 'nuvem', '☈': 'raio', '❄': 'neve', '◉': 'cam', '●': 'rec' };
const BTN: Record<string, (b: HTMLElement) => string> = {
  'btn-undo': () => 'undo',
  'btn-hints': () => 'alvo',
  'btn-time': (b) => GLYPH[b.querySelector('.short')?.textContent ?? ''] ?? 'sol',
  'btn-weather': (b) => {
    const t = b.querySelector('.long')?.textContent;
    return t === 'Chuva' ? 'chuva' : t === 'Sol' ? 'solnuvem' : GLYPH[b.querySelector('.short')?.textContent ?? ''] ?? 'nuvem';
  },
  'btn-camera': (b) => GLYPH[b.querySelector('.short')?.textContent ?? ''] ?? 'cam',
  'btn-walk': () => 'anda',
  'btn-more': () => 'mais',
  'rot-left': () => 'esq',
  'rot-right': () => 'dir',
  confirm: () => 'ok',
};
/** Rótulo do botão (dica ao passar o mouse e nome para leitor de tela); hora e clima levam o estado. */
const TIP: Record<string, string> = { 'btn-theme': 'Paisagem e casa', 'btn-more': 'Mais opções' };

const saved = new Map<HTMLElement, { title: string | null; aria: string | null }>();
let observer: MutationObserver | null = null;

function syncBtn(b: HTMLElement) {
  const k = BTN[b.id]?.(b);
  if (k) {
    const old = b.querySelector(':scope > .rt-ico');
    if (old?.getAttribute('data-k') !== k) {
      old?.remove();
      b.insertAdjacentHTML('afterbegin', ico(k));
      b.querySelector(':scope > .rt-ico')!.setAttribute('data-k', k);
    }
  }
  const title = b.getAttribute('title');
  if (title) {
    b.dataset.rtTitle = title;
    b.removeAttribute('title');
  }
  const base = b.dataset.rtTitle ?? TIP[b.id] ?? saved.get(b)?.aria ?? '';
  const state = b.id === 'btn-time' || b.id === 'btn-weather' ? b.querySelector('.long')?.textContent : '';
  const tip = state && state !== 'Clima' && state !== 'Auto' ? `${base.replace(/:.*/, '')} · ${state}` : base;
  if (tip && b.dataset.tip !== tip) b.dataset.tip = tip;
  // O nome acessível: o aria-label que o botão já tinha (mais completo, como o do clima) ou o rótulo.
  const aria = saved.get(b)?.aria ?? tip;
  if (aria && b.getAttribute('aria-label') !== aria) b.setAttribute('aria-label', aria);
}

const targets = () => [...document.querySelectorAll<HTMLElement>('.tools > button, .stack-actions > button')];

/** Liga ou desliga a interface nova ao vivo (o padrão na carga, desligado por `?ui=base`, e o `window.__ui` das capturas antes e depois). */
export function setRetalho(on: boolean, ui?: Theme['ui']) {
  if (on === retalhoOn()) return;
  root.classList.toggle('ui-retalho', on);
  if (on) {
    for (const b of targets()) {
      saved.set(b, { title: b.getAttribute('title'), aria: b.getAttribute('aria-label') });
      syncBtn(b);
    }
    observer = new MutationObserver((list) => {
      const seen = new Set<HTMLElement>();
      for (const m of list) {
        const b = (m.target instanceof HTMLElement ? m.target : m.target.parentElement)?.closest<HTMLElement>('button');
        if (b && saved.has(b) && !seen.has(b)) seen.add(b);
      }
      for (const b of seen) syncBtn(b);
    });
    for (const b of targets()) observer.observe(b, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title'] });
  } else {
    observer?.disconnect();
    observer = null;
    for (const [b, s] of saved) {
      b.querySelector(':scope > .rt-ico')?.remove();
      const t = b.dataset.rtTitle ?? s.title;
      if (t) b.setAttribute('title', t);
      if (s.aria === null) b.removeAttribute('aria-label');
      else b.setAttribute('aria-label', s.aria);
      delete b.dataset.tip;
      delete b.dataset.rtTitle;
    }
    saved.clear();
    // O cartaz aberto perde o feitio (a legenda sai); o cartão de sempre só volta ao reabrir (`__over()`).
    document.getElementById('modal')?.classList.remove('rt-poster');
    document.querySelector('#modal > .rt-caption')?.remove();
  }
  retalhoTheme(ui ?? lastUi);
}

// ---------------------------------------------------------------- cores

let lastUi: Theme['ui'] | undefined;
/** Se as tintas da chave estão pintadas no `:root` (só então desligar tem o que desfazer). */
let painted = false;
/** Chamado pelo `hud.applyTheme` a cada troca de tema: a linha do pesponto e as tintas que passam no painel do material. */
export function retalhoTheme(ui?: Theme['ui']) {
  if (!ui) return;
  lastUi = ui;
  const s = root.style;
  if (!retalhoOn()) {
    if (!painted) return;
    // Desligada ao vivo (`__ui('')`): as cores voltam a ser as do tema e do material, como o `applyTheme` as deixa.
    painted = false;
    for (const k of ['--thread', '--good', '--bad']) s.removeProperty(k);
    s.setProperty('--accent', ui.accent);
    applyFrame(ui);
    return;
  }
  painted = true;
  const inks = retalhoInks(ui);
  s.setProperty('--thread', inks.thread);
  s.setProperty('--accent', inks.accent);
  s.setProperty('--good', inks.good);
  s.setProperty('--bad', inks.bad);
}

// ---------------------------------------------------------------- fim de partida

/**
 * Selo e legenda do cartaz do fim de partida (o `showGameOver` de `gameOver.ts` monta o cartão já na forma de cartaz; aqui só as
 * duas peças que não existem no placar de sempre). O selo vai dentro do cartão; a legenda, no canto do mapa, fora dele.
 * Os dois são enfeite (aria-hidden): o título, o modo e o tema já estão no texto do cartão.
 */
export function posterBits(info: { emblem: string; seal: string; over: string; name: string }) {
  return {
    seal: `<div class="rt-seal" aria-hidden="true">${info.emblem}<span>${esc(info.seal)}</span></div>`,
    caption: `<p class="rt-caption" aria-hidden="true"><small>${esc(info.over)}</small>${esc(info.name)}</p>`,
  };
}

/** O ⋯ do cartaz, que abre ali mesmo o gráfico, as linhas de detalhe e as outras ações (`data-act="poster-more"`). */
export const posterMoreBtn = () =>
  `<button class="secondary rt-more-btn" type="button" data-act="poster-more" aria-expanded="false" aria-controls="rt-more" aria-label="Mais: gráfico da partida e outras ações">${ico('mais')}</button>`;

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`);
