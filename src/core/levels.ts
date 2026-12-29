// Os dez níveis da vila (pedido do Roger, 28/12/2026: "mais níveis: sugiro 10"). As quatro eras seguem nas pontuações de sempre
// (`Rules.eraScores`: Centro novo, carta e 3 peças), e os outros seis níveis, que dão 1 peça cada (`Rules.levelTiles`), caem entre elas e depois da última, que antes chegava na metade da
// partida. O nível sai só da pontuação: nada vai no save. Curva e medidas em docs/propostas/niveis/PROPOSTA.md.
import type { Rules } from './board';

type LevelRules = Pick<Rules, 'eraScores' | 'levelScores'>;

/** O modo tem níveis: sem eras (`eraScores` de uma entrada só), a vila não sobe. */
export const hasLevels = (R: LevelRules) => R.eraScores.length > 1;

/** A era em que a vila está no nível `level` (os dois começam em 0). */
export function eraOfLevel(R: LevelRules, level: number) {
  const at = R.levelScores[Math.max(0, Math.min(level, R.levelScores.length - 1))];
  return R.eraScores.filter((s) => s <= at).length - 1;
}

/** O nível que abre a era `era`. */
export const levelOfEra = (R: LevelRules, era: number) => Math.max(0, R.levelScores.findIndex((s) => s >= R.eraScores[era]));

/** Este nível abre uma era nova? */
export const opensEra = (R: LevelRules, level: number) => level > 0 && eraOfLevel(R, level) > eraOfLevel(R, level - 1);

/** O nível `level` é o último? */
export const isTopLevel = (R: LevelRules, level: number) => level >= R.levelScores.length - 1;

/**
 * A era das casas no nível `level`, com meio passo: 0,5 = entre a primeira e a segunda era, até metade dos tipos de casa que mudam já trocou de forma
 * (`housesAtEra`). A vila se renova por etapas até a era seguinte; depois da última não há mais o que trocar.
 */
export function houseStage(R: LevelRules, level: number) {
  const era = eraOfLevel(R, level);
  return era + (era < R.eraScores.length - 1 && level > levelOfEra(R, era) ? 0.5 : 0);
}

/** O nível em que cada coisa chega à praça do Centro (`render/plaza.ts`), contado de 0. Dali em diante ela fica. */
export const PLAZA_AT = { fair: 3, trees: 5, lamps: 7, market: 8, flags: 9 } as const;
