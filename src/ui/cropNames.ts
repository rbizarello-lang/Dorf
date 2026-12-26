// O nome de cada cultura e a dúvida que ela traz (Roger, 26/12/2026: "plantação de espécie A e B pontua igual?"). Toda cultura é o mesmo
// terreno: a espécie sai da semente da peça e é só aparência. Puro, testado em tests/clareza.ts.
import type { CropKind, CropStyle } from '../themes/types';

const CROP_NAME: Record<CropStyle, string> = {
  wheat: 'trigo',
  barley: 'cevada',
  spelt: 'espelta',
  corn: 'milho',
  rice: 'arroz',
  tulip: 'tulipas',
  lavender: 'lavanda',
  sunflower: 'girassol',
  vineyard: 'vinha',
  gobelet: 'vinha',
  cassava: 'mandioca',
  sugarcane: 'cana',
  papyrus: 'papiro',
  tea: 'chá',
  coffee: 'café',
  cotton: 'algodão',
  quinoa: 'quinoa',
  potato: 'batata',
  flax: 'linho',
  mulberry: 'amoreira',
  coffeebloom: 'café em flor',
  icefield: 'lago gelado',
  hydro: 'hidroponia',
  bulb: 'jacintos',
  shock: 'milho em medas',
  pumpkin: 'abóbora',
};

export const cropName = (c: CropKind) => (c.style === 'rice' && c.dry ? 'arroz maduro' : CROP_NAME[c.style]);
