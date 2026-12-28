// O giro da peça pelo mouse, do evento ao pedido (src/ui/input.ts), com um tabuleiro de mentira: botão direito, roda apertada, botão direito com a roda e roda lateral.
import { bindInput } from '../src/ui/input';

let fails = 0;
const ok = (v: boolean, msg: string) => {
  if (!v) fails++;
  console.log(`${v ? '  ok' : 'FALHOU'}  ${msg}`);
};

const canvas = Object.assign(new EventTarget(), { style: { cursor: '' }, setPointerCapture() {}, clientWidth: 800, clientHeight: 600 });
Object.assign(globalThis, { window: new EventTarget() });
const seen: string[] = [];
const capture = { stage: 'play' };
const hud = { modalOpen: false, closeThemeMenu() {}, confirm: { hidden: true } };
const rig = { zoom: () => seen.push('zoom'), rotate: () => seen.push('câmera'), incline: () => {}, goalTilt: 0 };
bindInput({
  canvas, hud, capture,
  world: { rig, groundPoint: () => null, pickHex: () => [0, 0] },
  sfx: { unlock() {} },
  store: { set() {} },
  hover: () => null, setHover() {}, open: () => true, ride: () => false, hasPiece: () => true,
  place: () => seen.push('coloca'),
  rotate: (d: number) => seen.push(d > 0 ? 'direita' : 'esquerda'),
} as unknown as Parameters<typeof bindInput>[0]);

let now = 1000;
/** Manda um evento ao tabuleiro e devolve se o jogo segurou o gesto do navegador. */
function send(type: string, o: Record<string, unknown> = {}) {
  const e = Object.assign(new Event(type, { cancelable: true }), { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 100, clientY: 100, deltaX: 0, deltaY: 0, deltaMode: 0, ...o });
  Object.defineProperty(e, 'timeStamp', { value: now });
  canvas.dispatchEvent(e);
  return e.defaultPrevented;
}
function click(button: number, slip = 0) {
  send('pointerdown', { button });
  if (slip) send('pointermove', { button: -1, clientX: 100 + slip, movementX: slip, movementY: 0 });
  send('pointerup', { button, clientX: 100 + slip });
}
/** O que o jogo pediu desde a última pergunta. */
const got = () => seen.splice(0).join(' ');
const is = (want: string, msg: string) => {
  const g = got();
  ok(g === want, `${msg}${g === want ? '' : ` (veio "${g}")`}`);
};

console.log('Girar a peça pelo mouse');
click(2);
is('direita', 'botão direito: um giro para a direita');
click(1);
is('esquerda', 'apertar a roda: um giro para a esquerda, sem pôr a peça');
click(1, 40);
is('esquerda', 'a mão que escorrega com a roda apertada não move a câmera nem gira de novo');
send('pointerdown', { button: 0, ctrlKey: true });
send('pointerup', { button: 0, ctrlKey: true });
is('esquerda', 'Ctrl+clique vale como a roda apertada e não põe a peça');
ok(send('mousedown', { button: 1 }), 'a roda apertada não abre a rolagem automática do navegador');
ok(!send('mousedown', { button: 0 }), 'o botão esquerdo segue com o navegador');
send('wheel', { deltaX: 100 });
is('direita', 'roda lateral: um giro, sem zoom');
send('wheel', { deltaY: 100 });
is('zoom', 'rolar a roda: só zoom');

now += 1000;
send('pointerdown', { button: 2 });
send('wheel', { deltaY: 100 });
is('direita', 'botão direito seguro e roda para baixo: gira para a direita, sem zoom');
send('wheel', { deltaY: -100 });
is('esquerda', 'e para cima: gira para a esquerda');
for (let i = 0; i < 4; i++) {
  now += 100;
  send('wheel', { deltaY: -67 });
}
is('esquerda esquerda esquerda esquerda', 'dentes seguidos, um a cada 0,1 s (tela em 150%): um giro por dente');
send('pointermove', { button: -1, clientX: 160, movementX: 60, movementY: 0 });
send('pointerup', { button: 2 });
is('', 'depois de rolar, o mouse que anda não gira a câmera e soltar o botão não gira de novo');
send('wheel', { deltaY: 100 });
is('zoom', 'botão solto: a roda volta ao zoom');
now += 50;
send('pointerdown', { button: 2 });
send('wheel', { deltaY: 100 });
is('', 'a roda que ainda corre do zoom não gira a peça');
send('pointerup', { button: 2 });
is('direita', 'e o clique do botão direito continua valendo');
now += 1000;
send('pointerdown', { button: 2 });
send('wheel', { deltaY: 4 });
send('pointerup', { button: 2 });
is('direita', 'um esbarrão na roda não engole o clique');
now += 1000;
send('pointerdown', { button: 2 });
send('wheel', { deltaX: -100 });
send('pointerup', { button: 2 });
is('esquerda', 'roda lateral com o botão direito seguro: soltar não gira de novo');
now += 1000;
send('pointerdown', { button: 2 });
send('pointermove', { button: -1, clientX: 160, movementX: 60, movementY: 0 });
send('wheel', { deltaY: 100 });
send('pointerup', { button: 2 });
is('câmera zoom', 'quem já girava a câmera com o botão direito segue com o zoom na roda');

console.log('O que já valia');
click(0);
is('coloca', 'botão esquerdo coloca');
click(2, 40);
is('câmera', 'arrastar com o botão direito gira a câmera, não a peça');
click(3);
click(4);
is('', 'os botões laterais ficam com o navegador');

console.log('Fora da partida');
capture.stage = 'photo';
click(1);
is('', 'no modo foto a roda apertada não gira');
capture.stage = 'play';
hud.modalOpen = true;
click(1);
is('', 'com um diálogo aberto também não');

console.log(fails ? `\n${fails} falha(s)` : '\ntudo certo');
process.exit(fails ? 1 : 0);
