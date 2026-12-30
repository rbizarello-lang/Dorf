// A roupa de longe: na vista de jogo a camisa é o que se vê da pessoa, e o pastel some no chão claro da vila (quarta auditoria, ponto 10).
import * as THREE from 'three/webgpu';
import { T } from '../core/tiles';
import type { Theme } from '../themes/types';
import { clearLife, dyedFolk } from './boardClarity';

/** Diferença de cor (ΔE76) que a roupa de longe guarda de cada chão onde a gente anda. */
const DYE_MIN = 45;

const curve = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
/** Distância entre duas cores em CIELAB. */
export function colorGap(a: THREE.Color, b: THREE.Color) {
  const lab = ({ r, g, b: bl }: THREE.Color) => {
    const y = curve(r * 0.2126 + g * 0.7152 + bl * 0.0722);
    return [116 * y, 500 * (curve((r * 0.4124 + g * 0.3576 + bl * 0.1805) / 0.95047) - y), 200 * (y - curve((r * 0.0193 + g * 0.1192 + bl * 0.9505) / 1.08883))];
  };
  const p = lab(a), q = lab(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** O chão por onde a gente anda: a rua, a vila e o prado. */
export const walkGround = (th: Theme) => [th.ground[T.Village], th.villageGround?.base, th.ground[T.Grass]].flatMap((c) => (c ? [new THREE.Color(c)] : []));

/** A mesma tintura, mais forte: guarda o matiz e procura a claridade que se destaca de todos os chãos (sem nenhuma, a que mais se destaca). */
function farDye(c: THREE.Color, grounds: readonly THREE.Color[]) {
  const hsl = c.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  const sat = Math.min(0.85, Math.max(0.4, hsl.s * 1.5));
  let best = c, top = 0;
  for (const l of [0.47, 0.53, 0.4, 0.34, 0.28, 0.6]) {
    const dye = new THREE.Color().setHSL(hsl.h, sat, l, THREE.SRGBColorSpace), gap = Math.min(...grounds.map((g) => colorGap(dye, g)));
    if (gap > top) (best = dye), (top = gap);
    if (gap >= DYE_MIN) break;
  }
  return best;
}

/** As camisas do elenco e, ao lado, as mesmas com a câmera longe. */
export function folkDyes(th: Theme): [near: THREE.Color[], far: THREE.Color[]] {
  // Roupa clara e viva: de longe a camisa é o que se vê da pessoa, e o pardo dos telhados some na terra batida.
  const roofs = th.houses.flatMap((h) => h.roofs), linen = new THREE.Color('#f3ead6'), accent = new THREE.Color(th.ui.accent), tint = (c: THREE.ColorRepresentation, k: number) => new THREE.Color(c).lerp(linen, k);
  const near = [accent, linen, tint(accent, 0.35), ...roofs.slice(0, 3).map((c) => tint(c, 0.3)), linen];
  // As três tinturas de todo lugar e época: garança, gauda e índigo.
  if (clearLife) near.push(...['#cf4a34', '#e6b03c', '#3d74ad'].map((c) => new THREE.Color(c)));
  // Uma só de linho: os pastéis dos telhados, quase iguais, dão lugar ao verde (gauda sobre índigo) e ao roxo (garança sobre índigo).
  if (dyedFolk) near.splice(4, near.length - 7, ...['#4f8f5c', '#80497c'].map((c) => new THREE.Color(c)));
  const ground = walkGround(th);
  return [near, near.map((c) => (c === linen ? c : dyedFolk ? farDye(c, ground) : c.clone().offsetHSL(0, 0.18, 0.09)))];
}
