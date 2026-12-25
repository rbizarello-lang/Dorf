// Peso de tremular do pano das bandeiras (A12 da direção de arte, padrão; `?brisa=0` desliga), codificado no `tint` que os kits já têm: 1 + peso nos
// vértices do pano, 1 no mastro e na base do pano, 0 ou 1 no resto. O material tira a cor de `min(tint, 1)` e o peso de
// `max(tint - 1, 0)` (`decoMaterial({ flap })`); no pano de cor própria (a cruz, a listra) o `tint` é o peso com sinal trocado, que não tinge. Então nenhum atributo de vértice novo entra (limite de 8 buffers do WebGPU, `tests/vbuf.ts`).

/** Altura de pano de referência (a maior das bandeiras é a da coroa, 0,055): o peso 1 seria um pano dessa altura, inteiro, na ponta. */
export const FLAP_H0 = 0.06;

/**
 * O `tint` de um vértice do pano: `u` é a posição ao longo do pano (0 no mastro, 1 na ponta) e `h` a altura dele. O peso é `u × h / FLAP_H0`:
 * o mesmo número diz até onde o vértice já está do mastro (a onda corre e a amplitude cresce com ele) e, na ponta, o tamanho do pano
 * (a amplitude de 15% da altura da bandeira pequena do barco é menor que a da coroa).
 */
export const flapTint = (u: number, h: number) => 1 + Math.min(Math.max(u, 0), 1) * Math.min(h / FLAP_H0, 0.999);
