import type * as THREE from 'three/webgpu';
import type { EpochKit, EpochPiece } from '../../../themes/types';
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
/** As torres com fogo ou lanterna: abrem a poça de luz do farol, sem o facho. */
export const TOWER_LIT: ReadonlySet<EpochKit> = new Set<EpochKit>(['torre-arenito', 'lanterna-edo', 'pira', 'torre-sinal', 'torre-bizantina']);
