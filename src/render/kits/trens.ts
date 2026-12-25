import type * as THREE from 'three/webgpu';
import type { TrainStyle } from '../../themes/types';
import type { Detail, Figure } from './figura';
import type { Folk } from './gente';
import type { Prims } from './inverno';
import { RAIL_GAUGE, ROLL, TRAIN_SCALE, vehicleFigure } from './veiculos';

// O trem de cada ferrovia que chega (`Theme.railway`). Mesmas convenções de `veiculos.ts`: medidas em milésimos, frente em +x, topo do trilho
// em y = 0, escala `TRAIN_SCALE` no jogo e bitola `RAIL_GAUGE`.

export type TrainPart = 'head' | 'car' | 'load';
export interface TrainLook { colors: readonly [string, string, string]; folk: Folk }
interface TrainSpec {
  /** Raio, em unidades do jogo, da roda de peso 1 da locomotiva e dos carros: quem anda `d` gira `d / raio`. */
  roll: number;
  coach: number;
  /** A que distância da origem da locomotiva vai cada carro, em unidades do jogo; o último é o de carga. */
  cars: readonly number[];
  /** Boca da chaminé (x, y), em unidades do jogo. */
  stack: readonly [number, number];
}

const u = (x: number) => (x * TRAIN_SCALE) / 1000;
export const TRAINS: Record<TrainStyle, TrainSpec> = {
  mineira: { roll: ROLL.steam, coach: ROLL.coach, cars: [u(88), u(164)], stack: [u(31), u(63)] },
  pinhas: { roll: ROLL.steam, coach: ROLL.coach, cars: [u(88), u(164)], stack: [u(31), u(63)] },
  ianque: { roll: ROLL.steam, coach: ROLL.coach, cars: [u(88), u(164)], stack: [u(31), u(63)] },
};

export function trainPart(style: TrainStyle, part: TrainPart, { colors, folk }: TrainLook, d: Detail): Figure {
  void style, RAIL_GAUGE;
  return vehicleFigure('steam', part, { colors: [colors[0], colors[1]], folk, animal: 'horse', lantern: false }, d)!;
}

/** Cores da estação: parede, madeira, telhado, pedra do pé e o vidro que acende. */
export interface DepotColors { wall: string; wood: string; roof: string; rock: string; window: string }
/** A estação da ferrovia, no lugar do fim de linha da estrada: mesmas medidas e frente (-z) de `terminus.ts`. */
export function depotGeometry(P: Prims, style: TrainStyle, c: DepotColors): THREE.BufferGeometry {
  void style;
  return P.kit([{ geo: P.box(0.2, 0.08, 0.1, 0, 0, 0.02), color: c.wall }, { geo: P.box(0.22, 0.02, 0.14, 0, 0.08, 0), color: c.roof }]);
}
