import type * as THREE from 'three/webgpu';
import type { GardenKit } from '../../../themes/types';
import type { Lod } from '../arvore';
import type { Prims } from '../inverno';
import { alpes } from './alpes';
import { brasil } from './brasil';
import { capadocia } from './capadocia';
import { egito } from './egito';
import { holanda } from './holanda';
import { inverno } from './inverno';
import { novainglaterra } from './novainglaterra';
import { montar, montarVerde, RAIO, type Jardim } from './oficina';
import { oriente } from './oriente';
import { provenca } from './provenca';

// Os jardins das casas especiais (`Theme.jardim`), um desenho por paisagem.
export const JARDINS: Record<GardenKit, Jardim> = { oriente, holanda, egito, brasil, inverno, alpes, provenca, novainglaterra, capadocia };
export const jardimGeometry = (P: Prims, kit: GardenKit, far = false): THREE.BufferGeometry => montar(P, JARDINS[kit], far);
/** As plantas do jardim, em três níveis como as árvores de miniatura. */
export const jardimVerde = (P: Prims, kit: GardenKit, lod: Lod): THREE.BufferGeometry => montarVerde(P, JARDINS[kit], lod);
/** Escala do kit na peça: a casa do jardim é a maior dela, com as outras em volta. */
export const jardimEscala = (j: Jardim) => j.escala ?? 1.1;
/** Raio de chão que ele toma na peça. */
export const jardimRaio = (j: Jardim) => RAIO * jardimEscala(j);
/** Lote do kit do jardim. */
export const JARDIM_KEY = 'jardim';
/** Lote das plantas dele, no mesmo lugar: material das copas e troca por distância (`CloseTrees`). */
export const VERDE_KEY = 'verde:jardim';

let ligado = true;
/** `?jardim=base` volta à vila sem as casas de jardim. */
export const setJardins = (on: boolean) => void (ligado = on);
export const jardinsLigados = () => ligado;
