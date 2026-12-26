import type { BufferGeometry } from 'three/webgpu';
import type { HouseKind, StreetHousesStyle } from '../../themes/types';
import { alpineHouse } from './casasAlpes';
import { mineiraHouse } from './casasBrasil';
import { caveHouse } from './casasCapadocia';
import { nileHouse } from './casasEgito';
import { dutchHouse } from './casasHolanda';
import { nordicHouse } from './casasInverno';
import { yankeeHouse } from './casasNovaInglaterra';
import { edoHouse } from './casasOriente';
import { provencalHouse } from './casasProvenca';

/** As casas de perto do passeio, por família (`Theme.streetHouses`): a obra dos dois lotes da casa (`slices.ts`), ou nada se a família não a desenha. */
export const STREET_HOUSES: Record<StreetHousesStyle, (k: HouseKind, win: string) => Generator<void, { wall: BufferGeometry; roof: BufferGeometry; ridge: number }> | null> = {
  holandesas: dutchHouse,
  egipcias: nileHouse,
  japonesas: edoHouse,
  mineiras: mineiraHouse,
  nordicas: nordicHouse,
  alpinas: alpineHouse,
  provencais: provencalHouse,
  ianques: yankeeHouse,
  escavadas: caveHouse,
};
