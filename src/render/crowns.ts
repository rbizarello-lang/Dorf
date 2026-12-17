// Selecionado uma vez, antes de criar as geometrias compartilhadas da partida e da pilha.
export let baseCrowns = false;
export function setCrowns(profile: string | null) {
  baseCrowns = profile === 'base';
}
