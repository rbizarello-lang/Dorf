// Paisagem viva (desenho): aplica os estágios de `core/living.ts` à decoração de UMA peça já montada. Só muda escala e acrescenta
// instâncias dos kits que já existem (árvore, plantação, flor), mais um único kit novo, o celeiro `barn`: nenhum pool por estágio.
// A posição-base de tudo continua saindo da semente da peça (invariante 3); aqui não há sorteio novo (as cópias saem da ordem das
// decorações, que é determinística). A era das casas segue valendo: a geometria troca em `Lib.setEra` e a escala por instância
// daqui se compõe com ela (a casa da terceira era também sobe com o estágio).
import { gardenStudy } from './boardClarity';
import { edgeMid } from '../core/hex';
import { T } from '../core/tiles';
import type { Stages } from '../core/living';
import { CHIM } from './chimneys';
import { JARDIM_KEY } from './kits/jardins';
import { RAIO } from './kits/jardins/oficina';
import type { Deco, TileBuild } from './tileBuilder';
import { trackDist } from './towTrack';

/**
 * Quanto cada estágio soma (por estágio): altura e largura das casas (a altura = `house` + até `houseTall` por casa; a largura
 * chega a `houseWide` e NUNCA passa dele: a fundação da D47 supõe no máximo +15% no estágio 3, `FOOT_HALF`), das copas e altura das plantas; tamanho do celeiro
 * no estágio 2 (`barn`) e o que ele ganha no 3 (`barnUp`).
 * Antes (D53) a casa subia 0,22 por estágio (+66% no 3) e alargava 5%: virava torre estreita, todas iguais. O celeiro saía a 0,55 a 0,75
 * do kit (o paiol ficava com 5 cm de largura, menor que um pé de café e um terço de uma casa); depois, a 1,7 a 1,9, ainda era menor que a
 * casa mediana da vila e metade de um celeiro de verdade. Agora fica do porte de uma casa grande (`BARN_SIZE`); `barn` é o tamanho de reserva,
 * para a peça em que o grande não cabe. */
export const GROW = { house: 0.075, houseTall: 0.06, houseWide: 0.05, treeH: 0.18, treeW: 0.08, cropH: 0.12, barn: 1.7, barnUp: 0.2 } as const;

/** Tamanho do celeiro no estágio 2, pelo desenho: os kits não têm a mesma planta. Também é a escala da forma detalhada dele. */
const BARN_SIZE: Record<string, number> = { stolp: 2.4, silos: 2.3, kura: 2.5, paiol: 2.5, stabbur: 2.4, fenil: 2.5, bergerie: 2.4, gambrel: 2.1, ahir: 2.4 };
/** Escala média das construções do sítio de lavoura (`farm:*`, postas pelo `buildTile`), para a forma detalhada. */
export const FARM_SIZE = 2.3;
export const barnSize = (style?: string) => BARN_SIZE[style ?? ''] ?? GROW.barn;

/** Onde o celeiro fica: no eixo de um setor de plantação, a esta fração do meio da borda (longe das vias e da água dos outros setores). */
const BARN_AT = 0.58;
/** Raio do que impede o celeiro (casa, árvore, enfeite alto, caminho de sirga), no tamanho de reserva do estágio 3 (1,9); cresce com ele. O stolp, o celeiro vermelho e os silos são maiores. */
const barnClear = (style?: string) => (style === 'stolp' ? 0.165 : style === 'gambrel' || style === 'silos' ? 0.15 : gardenStudy ? 0.16 : 0.13);
/** Raio em que as plantas somem: até o canto mais longe da parede de cada celeiro (`tests/celeiro-fruta.ts`). */
const BARN_ROOM: Record<string, number> = { stolp: 0.176, fenil: 0.166, bergerie: 0.181, ahir: 0.183, gambrel: 0.178, silos: 0.166 };
/** O que o celeiro pode cobrir: plantas, capim, flores, pedras e arbustos somem debaixo dele. */
const BARN_OVER = /^(crop:|row:|grass|flower|rock|bush|stump)/;
/** O que anda e não impede o celeiro (o bicho passeia em volta). */
const BARN_PASS = /^(animal|fauna:|folk:)/;

const MIDS = [0, 1, 2, 3, 4, 5].map((i) => edgeMid(i));

/** Setor (borda de origem) mais próximo do ponto local da peça. */
function sectorAt(x: number, z: number) {
  let best = 0, bd = -Infinity;
  for (let i = 0; i < 6; i++) {
    const d = x * MIDS[i][0] + z * MIDS[i][1];
    if (d > bd) (bd = d), (best = i);
  }
  return best;
}

/** Hash determinístico de 0 a 1 da posição da casa (a parede e o telhado da mesma casa caem na mesma conta). */
function houseHash(x: number, z: number, salt: number) {
  let h = (Math.round(x * 1000) * 73856093) ^ (Math.round(z * 1000) * 19349663) ^ (salt * 83492791);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Fatores (altura, largura x, largura z) de estágio 1 de uma casa: cada uma ganha uma proporção própria, só da posição. */
function houseGrowth(x: number, z: number, town: number): [number, number, number] {
  const tall = 1 + (GROW.house + GROW.houseTall * houseHash(x, z, 1)) * town;
  const wx = 1 + GROW.houseWide * (0.55 + 0.45 * houseHash(x, z, 2)) * town;
  const wz = 1 + GROW.houseWide * (0.55 + 0.45 * houseHash(x, z, 3)) * town;
  return [tall, wx, wz];
}

const copy = (d: Deco, over: Partial<Deco>): Deco => ({ ...d, color: d.color.clone(), ...over });

/**
 * Desenvolve a peça no lugar. `edges` são as bordas de ORIGEM (a orientação em que a peça é montada), porque as decorações estão
 * nessa orientação; `stages` é por terreno e não depende do giro. Estágios todos 0 não mexem em nada.
 */
export function developBuild(tile: TileBuild, edges: readonly T[], stages: Stages, barn?: string) {
  const town = stages[T.Village], forest = stages[T.Forest], field = stages[T.Field], grass = stages[T.Grass];
  if (!town && !forest && !field && !grass) return;
  const add: Deco[] = [];
  let tree = 0, crop = 0, flower = 0;
  // O marco do miolo (A6) sobe com a casa mais alta, para seguir acima de 1,6 vez as casas crescidas. Só na altura: a pegada dele
  // já é a maior que deixa chão para as casas da peça. As pás dele (`coreHub`) sobem junto, medidas do pé do marco.
  const coreGrow = 1 + (GROW.house + GROW.houseTall) * town;
  const coreBase = town ? tile.decos.find((d) => d.core) : undefined;
  for (const d of tile.decos) {
    // As plantas do jardim são podadas: não crescem nem se multiplicam com a mata.
    if (d.garden) continue;
    const k = d.key;
    if (coreBase && d.core) {
      d.sy *= coreGrow;
    } else if (coreBase && d.coreHub) {
      d.y = coreBase.y + (d.y - coreBase.y) * coreGrow;
    } else if (town && (k.startsWith('wall:') || k.startsWith('roof:'))) {
      const [gy, gx, gz] = houseGrowth(d.x, d.z, town);
      d.sy *= gy;
      d.sx *= gx;
      d.sz *= gz;
    } else if (forest && k.startsWith('tree:') && edges[sectorAt(d.x, d.z)] === T.Forest) {
      d.sy *= 1 + GROW.treeH * forest;
      d.sx *= 1 + GROW.treeW * forest;
      d.sz *= 1 + GROW.treeW * forest;
      // Mais copas: uma árvore em cada seis ganha uma vizinha menor (1, 2 ou 3 em cada 6 conforme o estágio).
      if (tree++ % 6 < forest) add.push(copy(d, { x: d.x * 0.93, z: d.z * 0.93, sx: d.sx * 0.72, sy: d.sy * 0.8, sz: d.sz * 0.72, ry: d.ry + 0.8 }));
    } else if (field && k.startsWith('crop:') && edges[sectorAt(d.x, d.z)] === T.Field) {
      d.sy *= 1 + GROW.cropH * field;
      // O campo em faixas (tulipa, lavanda) amadurece na mesma fileira: duplicar desloca as flores para fora dos sulcos.
      if ((tile.tulipStage === undefined || tile.tulipStage < 0) && crop++ % 8 < field) add.push(copy(d, { x: d.x * 0.985, z: d.z * 0.985, sx: d.sx * 0.8, sz: d.sz * 0.8, ry: d.ry + 0.1 }));
    } else if (field && k.startsWith('row:') && edges[sectorAt(d.x, d.z)] === T.Field) {
      // Sebe contínua (o chá do Oriente): só cresce na altura e na largura; uma cópia se sobreporia ao trecho vizinho.
      d.sy *= 1 + GROW.cropH * field;
      d.sz *= 1 + GROW.cropH * 0.5 * field;
    } else if (grass && k === 'flower' && edges[sectorAt(d.x, d.z)] === T.Grass && flower++ % 3 < grass) {
      add.push(copy(d, { x: d.x + 0.012, z: d.z - 0.01, sx: d.sx * 0.9, sz: d.sz * 0.9 }));
    }
  }
  // A chaminé sobe com a casa dela (a parede mais próxima), com a mesma altura da parede.
  if (town) {
    const walls = tile.decos.filter((d) => d.key.startsWith('wall:'));
    for (let i = 0; i + CHIM <= tile.chimneys.length; i += CHIM) {
      // Fumaça e vapor do jardim não têm casa embaixo: ficam onde estão.
      if (!tile.chimneys[i + 4]) continue;
      let near: Deco | null = null, nd = Infinity;
      for (const w of walls) {
        const dd = Math.hypot(w.x - tile.chimneys[i], w.z - tile.chimneys[i + 2]);
        if (dd < nd) (nd = dd), (near = w);
      }
      // A cota da chaminé é absoluta (piso da casa + altura própria): só a parte acima do piso cresce, senão a fumaça sai solta em patamar.
      if (!near) continue;
      const grown = houseGrowth(near.x, near.z, town)[0];
      tile.chimneys[i + 1] = near.y + (tile.chimneys[i + 1] - near.y) * grown;
      tile.chimneys[i + 4] *= grown;
    }
  }
  // Celeiro (estágios 2 e 3) no eixo do primeiro setor de plantação com o chão livre: as plantas sob ele cedem lugar, e ele olha
  // para o centro da peça. A cota é a da planta mais próxima (já assentada na encosta). Sem setor livre, a peça fica sem celeiro.
  if (field >= 2) {
    const up = GROW.barnUp * (field - 2), most = GROW.barn + GROW.barnUp;
    // Primeiro o tamanho dele em todos os setores; só depois o de reserva.
    for (let n = 0; n < 12; n++) {
      const i = n % 6, size = n < 6 ? barnSize(barn) : GROW.barn, grown = (size + GROW.barnUp) / most;
      const barnR = barnClear(barn) * grown, room = Math.max(barnR, (BARN_ROOM[barn ?? ''] ?? 0) * grown);
      if (edges[i] !== T.Field) continue;
      const bx = MIDS[i][0] * BARN_AT, bz = MIDS[i][1] * BARN_AT;
      if (tile.towpath && trackDist(tile.towpath.pts, bx, bz) < barnR + 0.05) continue;
      const under = (d: Deco, r = room) => Math.hypot(d.x - bx, d.z - bz) < r;
      if (tile.decos.some((d) => under(d, barnR) && !BARN_OVER.test(d.key) && !BARN_PASS.test(d.key))) continue;
      let base: Deco | null = null, bd = 0.08;
      for (const d of tile.decos) {
        const dd = Math.hypot(d.x - bx, d.z - bz);
        if ((d.key.startsWith('crop:') || d.key.startsWith('row:')) && dd < bd) (bd = dd), (base = d);
      }
      if (!base) continue;
      const b = base as Deco;
      tile.decos = tile.decos.filter((d) => !(under(d) && BARN_OVER.test(d.key)));
      for (let j = add.length - 1; j >= 0; j--) if (under(add[j]) && BARN_OVER.test(add[j].key)) add.splice(j, 1);
      const s = size + up;
      // A planta fornece a cota de referência. Desconta o desnível até o centro real do celeiro.
      const y = gardenStudy && tile.hill ? b.y + tile.hill.at(bx, bz) - tile.hill.at(b.x, b.z) : b.y;
      add.push({ ...b, key: 'barn', x: bx, y, z: bz, color: b.color.clone().set('#ffffff'), ry: Math.atan2(bx, bz) + Math.PI, sx: s, sy: s, sz: s });
      break;
    }
  }
  // A planta a mais não nasce dentro do jardim nem em cima do caminho de sirga, que o `buildTile` já abriu.
  const track = tile.towpath?.pts, plot = tile.decos.find((d) => d.key === JARDIM_KEY);
  if (plot) for (let j = add.length - 1; j >= 0; j--) if (Math.hypot(add[j].x, add[j].z) < RAIO * plot.sx) add.splice(j, 1);
  tile.decos.push(...(track ? add.filter((d) => trackDist(track, d.x, d.z) > (d.key.startsWith('tree:') ? 0.1 : 0.04)) : add));
}
