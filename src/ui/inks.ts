import type { Theme } from '../themes/types';
import { FRAME_PALETTE, frameColors } from './frames';

// Tintas da interface costurada (`?ui=retalho`, src/ui/retalho.ts), sem DOM: testadas em tests/inks.ts.

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
function lum(h: string) {
  const [r, g, b] = hex(h).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Contraste WCAG entre duas cores `#rrggbb` (1 a 21). */
export function contrast(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** A cor mais perto da pedida que passa 4,5:1 (WCAG AA, texto pequeno) sobre o painel: escurece no painel claro, clareia no escuro. */
export function inkSafe(color: string, panel: string, min = 4.5) {
  if (!/^#[0-9a-f]{6}$/i.test(color) || !/^#[0-9a-f]{6}$/i.test(panel)) return color;
  const to = lum(panel) > 0.18 ? [0, 0, 0] : [255, 255, 255];
  const c = hex(color);
  for (let t = 0; t <= 1.0001; t += 0.02) {
    const m = toHex(c.map((v, i) => v + (to[i] - v) * t));
    if (contrast(m, panel) >= min) return m;
  }
  return toHex(to);
}

/** O ponto de partida do verde e do vermelho quando o material não traz os seus: já passam 4,5:1 nos painéis claros (os do
 *  style.css, `#3f8f4a` e `#c7382b`, ficam em 3,1 a 3,8:1 e 4,0 a 5,0:1; trocá-los na interface de sempre é decisão à parte). */
const GOOD = '#31703a', BAD = '#b73428';

/**
 * As cores que a interface costurada pinta por cima das do tema: a linha do pesponto (`ui.thread`, ou o acento quando o
 * tema não traz linha própria) e o acento, o verde e o vermelho já com 4,5:1 no painel do material. A linha é traço, não
 * texto: basta 3:1 (WCAG 1.4.11), cobrado em tests/inks.ts.
 */
export function retalhoInks(ui: Theme['ui']) {
  const pal = FRAME_PALETTE[ui.frame];
  const accent = pal?.accent ?? ui.accent;
  const { panel } = frameColors(ui);
  return { thread: ui.thread ?? accent, accent: inkSafe(accent, panel), good: inkSafe(pal?.good ?? GOOD, panel), bad: inkSafe(pal?.bad ?? BAD, panel) };
}
