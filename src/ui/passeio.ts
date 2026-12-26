import type { World } from '../render/world';
import type { StreetView } from '../render/street';

/** Teclas e arraste do passeio (`?passeio=1`): enquanto ele dura, nada chega à partida. */
export function bindPasseio(world: World, canvas: HTMLElement, street: StreetView) {
  const held = new Set<string>();
  const btn = document.createElement('button');
  btn.id = 'btn-passeio';
  btn.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:60;padding:10px 18px;border:0;border-radius:999px;background:#fff8ea;color:#3a2e22;font:700 15px Nunito,sans-serif;box-shadow:0 3px 12px #0005;cursor:pointer';
  const label = () => {
    btn.textContent = street.on ? 'Voltar ao tabuleiro (Esc) · WASD anda, arraste olha, Shift corre, L dia ou noite' : 'Passear aqui';
    btn.style.opacity = street.on ? '0.75' : '1';
    document.body.classList.toggle('passeio', street.on);
  };
  const style = document.createElement('style');
  style.textContent = 'body > * { transition: opacity 0.5s } body.passeio > :not(#scene):not(#btn-passeio):not(#boot) { opacity: 0; pointer-events: none }';
  document.head.append(style);
  document.body.append(btn);
  const enter = () => {
    // O alvo da câmera; se cair no mar ou num telhado, a peça mais perto com chão livre.
    canvas.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' })); // tira o fantasma da peça
    const { x, z } = world.rig.target;
    for (let r = 0; r < 12; r += 0.5) for (let k = 0; k < (r ? 12 : 1); k++) {
      if (world.enterStreet(x + Math.cos((k * Math.PI) / 6) * r, z + Math.sin((k * Math.PI) / 6) * r)) return label();
    }
  };
  const leave = () => {
    street.leave();
    world.rig.goalDist = 8.5;
    held.clear();
    sync();
    label();
  };
  btn.addEventListener('click', () => {
    btn.blur();
    if (street.on) leave();
    else enter();
  });
  const sync = () => {
    const down = (...k: string[]) => (k.some((x) => held.has(x)) ? 1 : 0);
    street.input.ahead = down('w', 'arrowup') - down('s', 'arrowdown');
    street.input.side = down('d') - down('a');
    street.input.turn = down('arrowright', 'e') - down('arrowleft', 'q');
    street.input.run = held.has('shift');
  };
  const stop = (e: Event) => {
    e.stopImmediatePropagation();
    e.preventDefault();
  };
  window.addEventListener('keydown', (e) => {
    if (!street.on || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    // A hora e a foto continuam valendo lá embaixo.
    if (k === 'l' || k === 'f') return;
    stop(e);
    if (k === 'escape') return leave();
    held.add(k);
    sync();
  }, true);
  window.addEventListener('keyup', (e) => {
    held.delete(e.key.toLowerCase());
    sync();
  }, true);
  window.addEventListener('blur', () => { held.clear(); sync(); });
  let drag: number | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!street.on) return;
    stop(e);
    drag = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
  }, true);
  canvas.addEventListener('pointermove', (e) => {
    if (!street.on) return;
    e.stopImmediatePropagation();
    if (drag === e.pointerId) street.turn(-e.movementX * 0.0032, -e.movementY * 0.0026);
  }, true);
  for (const t of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(t, (e) => {
    if (drag === null && !street.on) return;
    e.stopImmediatePropagation();
    drag = null;
  }, true);
  canvas.addEventListener('wheel', (e) => { if (street.on) stop(e); }, { capture: true, passive: false });
  label();
}
