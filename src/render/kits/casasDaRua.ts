import type { BufferGeometry } from 'three/webgpu';
import type { HouseKind, StreetHousesStyle } from '../../themes/types';
import { dutchHouse } from './casasHolanda';

/** As casas de perto do passeio, por família (`Theme.streetHouses`): os dois lotes da casa, ou nada se a família não a desenha. */
export const STREET_HOUSES: Record<StreetHousesStyle, (k: HouseKind, win: string) => { wall: BufferGeometry; roof: BufferGeometry; ridge: number } | null> = {
  holandesas: dutchHouse,
};
