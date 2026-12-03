import type { Theme } from './types';

/**
 * Versão privada (piloto de Chamonix, `docs/propostas/pacote-chamonix/`): cores tiradas de material que não pode ser
 * publicado (as pinturas do Minimus, derivadas do Google). O pacote só entra pelo `scripts/privado.mjs`, que o lê de
 * fora do repositório e monta em `dist-privado/`; no build de sempre `__PRIVADO__` vale `null` e nada muda.
 */
interface PrivadoTema {
  /** Por tipo de casa (mesma ordem de `Theme.houses`): as cores de parede e de telhado que substituem as do tema. */
  houses: { walls?: string[]; roofs?: string[] }[];
}
export interface Privado {
  /** O selo que fica na tela enquanto a versão privada está aberta. */
  selo: string;
  temas: Record<string, PrivadoTema>;
}

declare const __PRIVADO__: Privado | null | undefined;
// Nos testes (Node, sem o Vite) a constante não existe.
export const PRIVADO: Privado | null = typeof __PRIVADO__ === 'undefined' ? null : __PRIVADO__;

const HEX = /^#[0-9a-f]{6}$/i;
const cores = (xs: unknown) => (Array.isArray(xs) && xs.length > 0 && xs.every((c) => typeof c === 'string' && HEX.test(c)) ? (xs as string[]) : undefined);

/** Troca as cores das casas dos temas que o pacote traz. Só cores: forma, sorteio e regra ficam como estão. */
export function applyPrivado(themes: Theme[], p: Privado) {
  for (const th of themes) {
    const t = p.temas[th.id];
    if (!t) continue;
    t.houses.forEach((h, i) => {
      const kind = th.houses[i];
      if (!kind) return;
      const walls = cores(h.walls), roofs = cores(h.roofs);
      if (walls) kind.walls = walls;
      if (roofs) kind.roofs = roofs;
    });
  }
}
