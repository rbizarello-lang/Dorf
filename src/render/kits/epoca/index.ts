import type * as THREE from 'three/webgpu';
import type { EpochKit, EpochPiece, Theme } from '../../../themes/types';
import type { Prims } from '../inverno';
import type { OficioColors } from '../oficios';
import { PARADAS } from './paradas';
import { POCOS } from './pocos';
import { RUINAS } from './ruinas';
import { TORRES } from './torres';

// As peças de época (`Theme.epoch`): o desenho do lugar para o que era igual nos nove temas (poço, parada, ruína, baú, moeda, moinho, farol).
const KITS: Record<EpochKit, (P: Prims, c: OficioColors) => THREE.BufferGeometry> = { ...POCOS, ...PARADAS, ...RUINAS, ...TORRES };
export const epochGeometry = (P: Prims, kit: EpochKit, c: OficioColors) => KITS[kit](P, c);

/** Lote de cada peça de hoje. A nova que a troca usa o mesmo; a que convive, ou que só vale fora do trilho, tem o seu (`EPOCH_ALT`). */
export const EPOCH_KEY: Record<EpochPiece, string> = {
  well: 'well', station: 'station', terminus: 'terminus', ruin: 'site:ruin', treasure: 'site:treasure', coin: 'coin', watermill: 'special:watermill', lighthouse: 'special:lighthouse',
};
export const EPOCH_ALT = ':epoca';
/** Os que ficam no lugar do moinho de água sem usar a roda que o jogo põe no rio. */
export const NO_WHEEL: ReadonlySet<EpochKit> = new Set<EpochKit>(['wipmolen', 'shaduf-duplo', 'naust']);
/** Torres com fogo no alto: a altura do pé da chama e o tamanho dela no kit. A chama é um lote à parte (`flame`), que se mexe. */
const FLAMES: Partial<Record<EpochKit, readonly [y: number, size: number]>> = {
  'mirante-alpino': [0.366, 0.78], 'torre-sinal': [0.413, 0.92], 'torre-bizantina': [0.41, 1.05], 'torre-arenito': [0.413, 1.15], pira: [0.378, 1.15],
};
export const epochFlame = (theme: Pick<Theme, 'epoch'>) => (theme.epoch?.lighthouse ? FLAMES[theme.epoch.lighthouse.kit] : undefined);
