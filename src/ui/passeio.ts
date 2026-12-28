import type { Sfx } from '../audio';
import { hexDistance, worldToHex } from '../core/hex';
import { T } from '../core/tiles';
import type { World } from '../render/world';
import type { Capture } from './capture';
import type { Hud } from './hud';

// Passeio na rua: o botão, as teclas e o arraste. A câmera e os passos ficam em `render/street.ts`. Durante o passeio `capture.stage`
// vale 'walk', então nada do que joga (peça, dica, câmera que acompanha) anda, e a interface some como no modo foto.

interface PasseioHost {
  world: World;
  canvas: HTMLElement;
  hud: Hud;
  sfx: Sfx;
  capture: Capture;
  cycleTime(): void;
  /** A câmera do mapa que ainda volta da cena da virada de nível chega já: a vista guardada para a saída é a de quem joga. */
  settle(): void;
  /** Desceu à rua ou saiu dela: a qualidade do Auto trata os dois lugares à parte. */
  onWalk(on: boolean): void;
}

/** Arrasto até este tanto de pixels ainda é um clique (ir até ali). */
const CLICK = 6;
/** Teclas do passeio; as outras do jogo ficam sem efeito na rua, e as do navegador (F5, F11) seguem com ele. */
const MOVES = new Set(['w', 'a', 's', 'd', 'q', 'e', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);
/** As teclas da barra da foto. As outras mexeriam na câmera do mapa, que espera como ficou. */
const PHOTO_KEYS = new Set(['escape', 'p', 'l', ' ', 'enter', 'tab']);

export function bindPasseio(h: PasseioHost) {
  const { world, canvas, hud, sfx, capture } = h;
  const held = new Set<string>();
  const btn = document.getElementById('btn-walk')!;
  btn.hidden = false;
  const bar = document.createElement('div');
  bar.className = 'capture-bar walk';
  bar.hidden = true;
  bar.innerHTML = `<span class="label"><kbd>WASD</kbd> ou clique anda · arraste olha · <kbd>Shift</kbd> corre</span>
    <button type="button" data-walk="time" title="Dia ou noite (L)">Dia ou noite</button>
    <button type="button" data-walk="photo" title="Foto daqui (P)">Foto</button>
    <button type="button" class="primary" data-walk="exit" title="Voltar ao tabuleiro (Esc)">Voltar ao tabuleiro</button>`;
  document.body.append(bar);

  const walking = () => capture.stage === 'walk';
  // Na foto tirada da rua fica só a barra da foto.
  // Quem estava andando para: a foto sai do lugar em que foi pedida.
  capture.onStage = () => {
    bar.hidden = !walking();
    if (walking()) return;
    held.clear();
    world.street?.halt();
  };
  const sync = () => {
    const down = (...k: string[]) => (k.some((x) => held.has(x)) ? 1 : 0);
    const i = world.street?.input;
    if (!i) return;
    i.ahead = down('w', 'arrowup') - down('s', 'arrowdown');
    i.side = down('d') - down('a');
    i.turn = down('arrowright', 'e') - down('arrowleft', 'q');
    i.run = held.has('shift');
  };

  /** Desce no ponto pedido ou, se ali não se pisa (água, telhado, fora da ilha), no chão livre mais perto. */
  function enter(x = world.rig.target.x, z = world.rig.target.z) {
    if (capture.stage !== 'play' || hud.modalOpen) return;
    if (capture.take) return void hud.toast('Pare a gravação antes (V).');
    if (world.quality === 'low' || world.quality === 'medium') return void hud.toast('O passeio pede a qualidade Alta: troque no menu ⋯, em Qualidade.');
    sfx.unlock();
    h.settle();
    for (let r = 0; r < 12; r += 0.5) for (let k = 0; k < (r ? 12 : 1); k++) {
      const a = (k * Math.PI) / 6;
      if (!world.enterStreet(x + Math.cos(a) * r, z + Math.sin(a) * r)) continue;
      if (!capture.walk(true)) return world.leaveStreet();
      h.onWalk(true);
      world.street!.onStep = (run) => sfx.footstep(footing(), run);
      return;
    }
    hud.toast('Não há chão firme para pisar aqui.');
  }
  function leave() {
    if (!walking()) return;
    world.leaveStreet();
    capture.walk(false);
    h.onWalk(false);
  }

  /** O piso sob os pés, para o som do passo: neve, calçamento (setor de vila ou de estrada) ou terra. */
  function footing() {
    const { x, z } = world.street!;
    if (world.snowy) return 'neve' as const;
    const t = world.terrainAt(x, z);
    return t === T.Village || t === T.Rail ? ('pedra' as const) : ('terra' as const);
  }

  btn.addEventListener('click', () => {
    btn.blur();
    enter();
  });
  bar.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    b?.blur();
    if (b?.dataset.walk === 'time') h.cycleTime();
    else if (b?.dataset.walk === 'photo') capture.enterPhoto();
    else if (b?.dataset.walk === 'exit') leave();
  });

  // Dois cliques numa peça já posta: desce ali. O primeiro clique decide, porque numa casa vazia ele põe a peça e o segundo já a acharia.
  let first: string | null = null;
  const tileAt = (e: MouseEvent) => {
    const c = world.pickHex(e.clientX, e.clientY);
    return c && world.hasTile(c[0], c[1]) ? `${c[0]},${c[1]}` : null;
  };
  canvas.addEventListener('mousedown', (e) => { if (e.detail === 1) first = e.button === 0 && !e.ctrlKey && capture.stage === 'play' ? tileAt(e) : null; });
  canvas.addEventListener('dblclick', (e) => {
    if (!first || tileAt(e) !== first || capture.stage !== 'play') return;
    const [q, r] = first.split(',').map(Number), p = world.groundPoint(e.clientX, e.clientY);
    // O plano do chão engana em cima de um platô: fora da peça vale o meio dela.
    if (p && hexDistance(...worldToHex(p.x, p.z), q, r) === 0) enter(p.x, p.z);
    else enter(...world.tileCenter(q, r));
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
    // A tecla que pula a cena da virada de nível (`levelMoment.ts`, escuta antes desta) só pula: um G ali não desce à rua.
    if (e.defaultPrevented) return;
    const k = e.key.toLowerCase();
    // As cartas da era podem abrir com a descida já começada: as teclas ficam com elas.
    if (hud.modalOpen) return;
    if (!walking()) {
      if (k === 'g' && !e.repeat) enter();
      else if (capture.stage === 'photo' && world.street?.on && !PHOTO_KEYS.has(k)) e.stopImmediatePropagation();
      return;
    }
    // O FPS e o Tab (que leva aos botões da barra) seguem com o jogo; o resto é do passeio.
    if (k === 'f' || k === 'tab' || ((k === ' ' || k === 'enter') && document.activeElement?.closest('.capture-bar'))) return;
    e.stopImmediatePropagation();
    if (MOVES.has(k)) e.preventDefault();
    if (k === 'escape' || k === 'g') { if (!e.repeat) leave(); }
    else if (k === 'l') { if (!e.repeat) h.cycleTime(); }
    else if (k === 'p') capture.enterPhoto();
    else if (MOVES.has(k)) {
      held.add(k);
      sync();
    }
  }, true);
  window.addEventListener('keyup', (e) => {
    if (e.key === 'Meta' || e.key === 'Control' || e.key === 'Alt') held.clear();
    else held.delete(e.key.toLowerCase());
    sync();
  }, true);
  window.addEventListener('blur', () => { held.clear(); sync(); });

  // No passeio e na foto tirada dele o arraste olha em volta. A escuta vem antes da do tabuleiro (fase de captura) e a detém.
  let drag: { id: number; x: number; y: number; far: boolean } | null = null;
  // Vale também na subida: um clique ali poria uma peça vista do chão.
  const mine = () => !!world.street?.active;
  canvas.addEventListener('pointerdown', (e) => {
    if (!mine()) return;
    e.stopImmediatePropagation();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* evento sintético */ }
  }, true);
  canvas.addEventListener('pointermove', (e) => {
    if (!mine()) return;
    e.stopImmediatePropagation();
    if (drag?.id !== e.pointerId) return;
    if (!drag.far && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= CLICK) return;
    drag.far = true;
    canvas.style.cursor = 'grabbing';
    world.street!.turn(-e.movementX * 0.0032, -e.movementY * 0.0026);
  }, true);
  for (const t of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(t, (e) => {
    // O arraste começado no mapa termina nele, senão o mapa voltaria preso ao mouse.
    if (!drag) return;
    e.stopImmediatePropagation();
    if (drag && !drag.far && t === 'pointerup' && walking()) world.walkTo(e.clientX, e.clientY);
    drag = null;
    canvas.style.cursor = '';
  }, true);
  canvas.addEventListener('wheel', (e) => {
    if (!mine()) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, { capture: true, passive: false });
  return {
    /** Sai já da rua, também da foto tirada dela (partida nova). */
    quit() {
      if (capture.stage === 'photo' && world.street?.on) capture.exitPhoto();
      leave();
    },
  };
}
