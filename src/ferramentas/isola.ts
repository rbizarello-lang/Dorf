// Nome da chave do localStorage no build de ferramentas (ver entrada.ts). Puro, testado em tests/mesa.ts.

/** `retalhos.save` vira `retalhos-mesa.save`; chave de fora do jogo passa como está. */
export function isolaChave(k: string): string {
  return k.startsWith('retalhos.') ? `retalhos-mesa.${k.slice(9)}` : k;
}
