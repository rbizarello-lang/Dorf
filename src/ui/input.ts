import type * as THREE from 'three/webgpu';
import type { Sfx } from '../audio';
import type { World } from '../render/world';
import type { Capture } from './capture';
import type { Hud } from './hud';
import { TwoFingers, type GestureStep } from './gesture';
import { stepCell, type ScreenCell } from './keyCells';
import { SideWheel } from './sideWheel';

// Entrada no tabuleiro: mouse, toque (um dedo; dois dedos em `gesture.ts`) e teclado.
// Os botões da interface ficam no main.ts; aqui só o canvas e as teclas.

type Hex = { q: number; r: number };

interface InputHost {
  canvas: HTMLCanvasElement;
  world: World;
  hud: Hud;
  sfx: Sfx;
  store: { set(k: string, v: string | null): void };
  capture: Capture;
  hover(): Hex | null;
  setHover(h: Hex | null): void;
  /** O espaço está na fronteira (dá para pôr peça ali). */
  open(q: number, r: number): boolean;
  /** Há uma figura (gente, rebanho, barco, carroça) a até `reach` pixels do ponto? A câmera passa a segui-la; com `peek`, só responde. */
  ride(x: number, y: number, reach: number, peek?: boolean): boolean;
  hasPiece(): boolean;
  place(q: number, r: number): void;
  /** As casas vazias da fronteira e onde estão na tela (jogar pelo teclado). */
  frontierCells(): ScreenCell[];
  /** Põe o fantasma na casa escolhida pelas setas e a traz para a parte livre da tela. */
  focusCell(c: Hex): void;
  rotate(dir: 1 | -1): void;
  cycleTime(): void;
  /** Toque no céu (fora do chão): faz passar o próximo clima. */
  skyTap(): void;
  showHelp(): void;
  requestNewGame(): void;
  undo(): void;
  toggleMap(): void;
  /** Enquadra a ilha inteira (a câmera não acompanha o mapa que cresce). */
  frameAll(): void;
  showAlmanac(): void;
  /** "Onde encaixa": liga ou desliga as 3 melhores casas da peça atual. */
  toggleHints(): void;
  /** Escolhe a carta 0 ou 1 quando a escolha de era está aberta; devolve se escolheu. */
  choose(pick: number): boolean;
}

interface Input {
  /** Câmera pelos dois dedos e pelas teclas seguradas (WASD, Shift+setas ou as setas sem peça na mão, Q/E, PgUp/PgDn), a cada quadro. */
  moveCamera(dt: number): void;
  tiltBy(d: number): void;
}

/** As teclas que valem com o cartaz do fim aberto: câmera (WASD, setas, Q/E, PageUp/PageDown, zoom, Home), hora, mapa, enquadrar e o FPS.
 *  A foto (`P`) fica de fora: o modo foto não abre com um diálogo à vista (`Capture.enterPhoto`). */
export const POSTER_KEYS = new Set(['w', 'a', 's', 'd', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'q', 'e', 'pageup', 'pagedown', '+', '=', '-', 'home', 'l', 'm', 'c', 'f']);
/** Direção de cada seta na tela (y para baixo). */
const ARROWS: Record<string, readonly [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
/** Com a seta segurada, o fantasma anda uma casa a cada tanto (a repetição do teclado chega a 30 por segundo). */
const STEP_REPEAT_MS = 140;
/** O que conta como controle da interface para Espaço, Enter e setas. */
const CONTROL = 'button, a[href], summary, select, [role="button"], [role="menuitem"], [role="tab"], [tabindex]:not([tabindex="-1"])';

export function bindInput(h: InputHost): Input {
  const { canvas, world, hud, sfx, capture } = h;
  const pointers = new Map<number, { x: number; y: number }>();
  let drag: { button: number; x: number; y: number; moved: boolean; rolled?: boolean; ground: THREE.Vector3 | null; touch: boolean } | null = null;
  /** Dois dedos no mapa: o que eles pedem sai de `gesture.ts`. */
  let two: TwoFingers | null = null;

  /** Inclina a câmera e guarda o ajuste para a próxima partida (gravado quando o gesto para). */
  let tiltSave = 0;
  function tiltBy(d: number) {
    world.rig.incline(d);
    clearTimeout(tiltSave);
    tiltSave = window.setTimeout(() => h.store.set('tilt', world.rig.goalTilt.toFixed(3)), 400);
  }

  /** Aplica um passo do gesto. Com o mapa preso aos dedos tudo é na hora: o chão que estava sob o meio deles continua sob o meio deles. */
  function twoFingers({ turn, tilt, zoom, from, to }: GestureStep) {
    if (tilt) tiltBy(tilt);
    if (!from || !to) {
      if (turn) world.rig.rotate(turn);
      return;
    }
    const before = world.groundPoint(from.x, from.y);
    world.rig.hold(turn, zoom);
    const see = () => {
      world.rig.apply(world.camera);
      world.camera.updateMatrixWorld();
    };
    see();
    const after = world.groundPoint(to.x, to.y);
    if (before && after) world.rig.panWorld(before.x - after.x, before.z - after.z, true);
    see();
  }

  /** O gesto recomeça a cada dedo que entra ou sai: o terceiro (ou a palma) o suspende, e os dois que ficam partem de onde estão. */
  function pairFingers() {
    const [a, b] = [...pointers.values()];
    two = pointers.size === 2 ? new TwoFingers(a, b) : null;
  }

  function hoverAt(clientX: number, clientY: number) {
    const h = world.pickHex(clientX, clientY);
    return h ? { q: h[0], r: h[1] } : null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    sfx.unlock();
    hud.closeThemeMenu();
    if (e.pointerType === 'mouse' && (e.button === 1 || (e.button === 0 && e.ctrlKey))) {
      // Apertar a roda gira para a esquerda, o par do botão direito. Gira ao apertar: a roda não arrasta nada. O Ctrl+clique vai
      // junto: programa de mouse que troca a roda apertada por "abrir em nova guia" pode mandá-lo, e ele poria a peça.
      if (capture.stage === 'play' && !hud.modalOpen) h.rotate(-1);
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    // Um evento sintético não tem ponteiro ativo; no dedo de verdade a captura funciona.
    try { canvas.setPointerCapture(e.pointerId); } catch { /* segue o gesto mesmo assim */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pairFingers();
    if (pointers.size > 1) {
      drag = null;
      return;
    }
    drag = { button: e.button, x: e.clientX, y: e.clientY, moved: false, ground: world.groundPoint(e.clientX, e.clientY), touch: e.pointerType !== 'mouse' };
  });

  canvas.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (two && pointers.size === 2) return; // `moveCamera`, uma vez por quadro
    if (drag?.rolled) return; // o botão direito está girando a peça com a roda: a câmera fica
    if (drag) {
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > (drag.touch ? 10 : 5)) drag.moved = true;
      if (drag.moved) {
        if (drag.button === 2 || (drag.button === 0 && e.shiftKey)) {
          // Na horizontal gira; na vertical inclina (arrastar para cima abaixa a câmera rumo ao horizonte, como nos mapas).
          world.rig.rotate(-(e.movementX || 0) * 0.006);
          if (e.movementY) tiltBy(e.movementY * 0.004);
        } else if (drag.ground) {
          const now = world.groundPoint(e.clientX, e.clientY);
          if (now) {
            world.rig.panWorld(drag.ground.x - now.x, drag.ground.z - now.z, true);
            world.rig.apply(world.camera);
            world.camera.updateMatrixWorld();
          }
        }
        canvas.style.cursor = 'grabbing';
        return;
      }
    }
    if (e.pointerType === 'mouse' && capture.stage === 'play') {
      const at = hoverAt(e.clientX, e.clientY);
      h.setHover(at);
      canvas.style.cursor = at && !h.open(at.q, at.r) && h.ride(e.clientX, e.clientY, 14, true) ? 'pointer' : '';
    }
  });

  function endPointer(e: PointerEvent) {
    sfx.unlock(); // iOS libera áudio no fim do toque
    pointers.delete(e.pointerId);
    pairFingers();
    canvas.style.cursor = '';
    const d = drag;
    drag = null;
    if (!d || d.moved || e.type === 'pointercancel' || capture.stage !== 'play') return;
    if (d.button === 2) {
      h.rotate(1);
      return;
    }
    const t = hoverAt(e.clientX, e.clientY);
    if (!t) {
      // O raio não cruza o chão: é céu, não uma jogada.
      h.skyTap();
      return;
    }
    // Em cima de uma peça posta o toque não joga nada: numa figura, a câmera a acompanha.
    if (!h.open(t.q, t.r) && h.ride(e.clientX, e.clientY, d.touch ? 26 : 14)) return;
    if (d.touch) {
      // Toque: primeiro mostra a peça no espaço, o segundo toque confirma.
      const hover = h.hover();
      if (hover && hover.q === t.q && hover.r === t.r && h.open(t.q, t.r)) h.place(t.q, t.r);
      else {
        h.setHover(t);
        hud.confirm.hidden = !(h.hasPiece() && h.open(t.q, t.r));
      }
      return;
    }
    h.setHover(t);
    h.place(t.q, t.r);
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && !drag) h.setHover(null);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // Sem isto o navegador pode abrir a rolagem automática ao apertar a roda.
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 1) e.preventDefault();
  });
  /** A roda lateral gira a peça; a de cima fica com o zoom, e com o botão direito seguro também gira. */
  const side = new SideWheel();
  const top = new SideWheel(90, 30);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (capture.stage === 'export') return;
      // Com o botão direito seguro a roda gira a peça; quem já arrastava a câmera com ele segue com o zoom.
      const grip = capture.stage === 'play' && drag?.button === 2 && (drag.rolled || !drag.moved) ? drag : null;
      const rolling = !!grip && !!e.deltaY;
      // O zoom também passa por `top`: a roda que ainda corre solta dele não gira a peça de quem aperta o botão direito.
      const way = top.read(rolling ? e.deltaY : 0, rolling ? 0 : e.deltaY, e.deltaMode, e.timeStamp);
      const turn = rolling ? way : side.read(e.deltaX, e.deltaY, e.deltaMode, e.timeStamp);
      if (turn && capture.stage === 'play' && !hud.modalOpen) {
        h.rotate(turn);
        if (grip) grip.moved = grip.rolled = true; // ao soltar, o clique do botão direito não gira de novo
      }
      if (rolling) return;
      if (e.deltaY) world.rig.zoom(Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)));
    },
    { passive: false },
  );

  const held = new Set<string>();
  // Foco posto pelo teclado (Tab): Espaço, Enter e as setas ficam com o botão ou o menu em foco, como o navegador faria.
  // Depois de um clique o botão também fica com o foco, mas aí as teclas seguem sendo do jogo (o R depois de clicar em
  // "Desfazer" gira a peça, e o Espaço e o Enter não apertam o botão de novo). As setas só ficam com o controle dentro de
  // um menu aberto (num botão solto elas não fazem nada); o Esc, sem nada aberto, devolve o teclado ao tabuleiro.
  let keyFocus = false;
  window.addEventListener('pointerdown', () => (keyFocus = false), true);
  /** A última seta que andou com o fantasma: com a tecla segurada, uma casa a cada `STEP_REPEAT_MS`. */
  let stepAt = -Infinity;
  window.addEventListener('keydown', (e) => {
    // Atalhos do navegador (Ctrl/Cmd+R, Cmd+D...) ficam com o navegador.
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'tab') {
      keyFocus = true;
      return;
    }
    if (keyFocus && (k === ' ' || k === 'enter') && onControl()) return;
    if (keyFocus && k.startsWith('arrow') && onControl() && document.activeElement!.closest('.popover, [role="tablist"]')) return;
    if (capture.stage === 'export') {
      if (k === 'escape') capture.cancelExport();
      return;
    }
    if (capture.stage === 'photo') {
      // No modo foto só a câmera, a hora, a pausa e a foto.
      if (k === 'escape' || k === 'p') capture.exitPhoto();
      else if (k === ' ') {
        e.preventDefault();
        // Com a foto saindo o mundo fica parado de propósito, como na barra: nem pausa nem hora.
        if (!capture.shooting) capture.togglePhotoFreeze();
      } else if (k === 'l') {
        if (!capture.shooting) h.cycleTime();
      } else if (k === 'enter') void capture.shootPhoto();
      else if (k === '+' || k === '=') world.rig.zoom(0.85);
      else if (k === '-') world.rig.zoom(1.18);
      else if (k === 'home') tiltBy(-world.rig.goalTilt);
      else held.add(k);
      return;
    }
    if (k === 'escape') {
      if (!hud.modalOpen) world.follow(null);
      const open = hud.modalOpen || !hud.menu.hidden || !hud.themeMenu.hidden;
      hud.hideModal();
      hud.closeThemeMenu();
      // Nada aberto e o foco num botão: o Esc devolve o teclado ao tabuleiro (Espaço gira, Enter coloca).
      if (!open && onControl()) (document.activeElement as HTMLElement).blur();
      return;
    }
    if (hud.modalOpen && !hud.posterOpen) {
      if (k === '1' || k === '2') h.choose(Number(k) - 1);
      return;
    }
    // Cartaz do fim (interface costurada, não modal): a câmera, a hora e o mapa seguem; o que joga, não.
    if (hud.posterOpen && !POSTER_KEYS.has(k)) return;
    sfx.unlock();
    if (k === 'r' || k === ' ') {
      e.preventDefault();
      h.rotate(e.shiftKey ? -1 : 1);
    } else if (k === 't') h.rotate(-1);
    else if (k === 'f') hud.stats.hidden = !hud.stats.hidden;
    else if (k === 'l') h.cycleTime();
    else if (k === 'h' || k === '?') h.showHelp();
    else if (k === 'n') h.requestNewGame();
    else if (k === 'u') h.undo();
    else if (k === 'm') h.toggleMap();
    else if (k === 'c') h.frameAll();
    else if (k === 'i') h.showAlmanac();
    else if (k === 'o') h.toggleHints();
    else if (k === 'p') capture.enterPhoto();
    else if (k === 'v') {
      if (capture.take) capture.stopTake();
      else capture.startTake();
    } else if (k === '+' || k === '=') world.rig.zoom(0.85);
    else if (k === '-') world.rig.zoom(1.18);
    else if (k === 'home') tiltBy(-world.rig.goalTilt);
    else if (k === 'enter') {
      // Sem o preventDefault o navegador ainda "clicaria" o botão que o mouse deixou com o foco (Desfazer, Nova partida).
      e.preventDefault();
      const at = h.hover();
      if (at && h.open(at.q, at.r)) h.place(at.q, at.r);
    } else if (k in ARROWS && !e.shiftKey && h.hasPiece() && !hud.posterOpen) {
      // Com peça na mão as setas levam o fantasma de casa em casa; a câmera fica no WASD e no Shift+setas.
      e.preventDefault();
      // A seta que começou com o Shift (câmera) e segue segurada sem ele não move as duas coisas.
      held.delete(k);
      const now = performance.now();
      if (e.repeat && now - stepAt < STEP_REPEAT_MS) return;
      stepAt = now;
      stepGhost(ARROWS[k]);
    } else {
      if (k === 'pageup' || k === 'pagedown') e.preventDefault();
      held.add(k);
    }
  });
  window.addEventListener('keyup', (e) => {
    // Com Cmd pressionado o macOS não envia keyup das outras teclas: evita câmera "presa".
    if (e.key === 'Meta' || e.key === 'Control' || e.key === 'Alt') held.clear();
    else held.delete(e.key.toLowerCase());
  });
  window.addEventListener('blur', () => held.clear());

  /** O foco está num controle da interface (botão, aba, item de menu), não no tabuleiro. */
  function onControl() {
    const el = document.activeElement;
    return el instanceof HTMLElement && el !== document.body && el !== canvas && el.matches(CONTROL);
  }

  /** Leva o fantasma para a casa vazia na direção da seta, na tela; sem fantasma, para a casa mais perto do meio. */
  function stepGhost([dx, dy]: readonly [number, number]) {
    const cells = h.frontierCells();
    const at = h.hover();
    const from = (at && cells.find((c) => c.q === at.q && c.r === at.r)) || null;
    const next = stepCell(cells, from, dx, dy, { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 });
    if (next) h.focusCell({ q: next.q, r: next.r });
  }

  function moveCamera(dt: number) {
    // O navegador entrega um dedo por evento: lido no quadro, com os dois no lugar, o gesto de lado não parece um dedo parado.
    if (two && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const step = two.move(a, b);
      if (step) twoFingers(step);
    }
    let dx = 0, dy = 0;
    if (held.has('a') || held.has('arrowleft')) dx -= 1;
    if (held.has('d') || held.has('arrowright')) dx += 1;
    if (held.has('w') || held.has('arrowup')) dy += 1;
    if (held.has('s') || held.has('arrowdown')) dy -= 1;
    if (dx || dy) world.rig.panScreen(dx * dt * 12, dy * dt * 12);
    if (held.has('q')) world.rig.rotate(dt * 1.6);
    if (held.has('e')) world.rig.rotate(-dt * 1.6);
    if (held.has('pageup')) tiltBy(dt * 0.9);
    if (held.has('pagedown')) tiltBy(-dt * 0.9);
  }

  return { moveCamera, tiltBy };
}
