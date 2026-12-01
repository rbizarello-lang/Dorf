// Detalhes vivos, rodada 2: a terra amadurece conforme o mapa cresce em volta dela. A "camada" de uma casa (0 a 3) sai de quantas
// das 18 casas a até 2 passos dela estão ocupadas: a peça da fronteira é terra recém-ocupada (0), e a que tem a vizinhança quase
// toda tomada é o miolo assentado (3). É função só do CONJUNTO de casas ocupadas, nunca da ordem das jogadas, só sobe quando o
// mapa cresce, e a casa em si não conta: o fantasma, a queda e a peça assentada leem o mesmo valor. Só aparência (`BuildOpts.tier`).
// A primeira versão media a distância até a casa vazia mais próxima; no mapa que a IA e quem joga de fato montam (braços e baías,
// não um disco) quase nenhuma peça saía da camada 0: com 300 peças, nenhuma chegava à 3.

/** A camada mais alta: o miolo do mapa. */
export const TIER_MAX = 3;

/** Até quantos passos a vizinhança conta. */
export const TIER_RADIUS = 2;

/** Vizinhas ocupadas (das 18 a até `TIER_RADIUS` passos) a partir das quais a casa entra nas camadas 1, 2 e 3. */
export const TIER_AT = [9, 13, 16];

/** Camada da casa (q, r): 0 na fronteira, até `TIER_MAX` no miolo. `has` diz se uma casa está ocupada. */
export function settledTier(has: (q: number, r: number) => boolean, q: number, r: number): number {
  let n = 0;
  for (let dq = -TIER_RADIUS; dq <= TIER_RADIUS; dq++)
    for (let dr = Math.max(-TIER_RADIUS, -dq - TIER_RADIUS); dr <= Math.min(TIER_RADIUS, -dq + TIER_RADIUS); dr++)
      if ((dq || dr) && has(q + dq, r + dr)) n++;
  let tier = 0;
  while (tier < TIER_MAX && n >= TIER_AT[tier]) tier++;
  return tier;
}

/** As casas a até `TIER_RADIUS` passos de (q, r), a própria inclusive: as únicas cuja camada pode mudar quando (q, r) é ocupada. */
export function tierReach(q: number, r: number): [number, number][] {
  const out: [number, number][] = [];
  for (let dq = -TIER_RADIUS; dq <= TIER_RADIUS; dq++)
    for (let dr = Math.max(-TIER_RADIUS, -dq - TIER_RADIUS); dr <= Math.min(TIER_RADIUS, -dq + TIER_RADIUS); dr++) out.push([q + dq, r + dr]);
  return out;
}
