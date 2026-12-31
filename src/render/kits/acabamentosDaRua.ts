import type { StreetHousesStyle } from '../../themes/types';
import { looksCode } from '../streetDetail';
import type { Acabamento, Pele } from './acabamento';
import { CANAL, KAWARA, TABUINHA, type Telha, dado } from './esquadrias';

// Do que cada parte de igreja, moinho e Centro é feita, por família de casas (`Theme.streetHouses`), pela cor que ela tem no mapa:
// as cores fixas dos marcos do ateliê (`C`, em marcos-oficina.ts) e as que os Centros tiram do tema.
const BRANCO = { color: '#ffffff' };
// No alto, a onda da telha se lê com dois panos por peça em vez dos três das casas.
const canal: Pele = { telha: { ...CANAL, cols: 2, wave: (i) => (i % 2 ? 0.26 : -0.06) } }, kawara: Pele = { telha: { ...KAWARA, cols: 2, wave: (i) => (i % 2 ? -0.06 : 0.2) } }, tabuinha: Pele = { telha: TABUINHA };
const ARDOSIA: Telha = { row: 1.05, pitch: 0.95, cols: 1, lip: 0.11, wave: (i, r) => dado(i, r) * 0.07, skin: BRANCO };
const ardosia: Pele = { telha: ARDOSIA };
const laje: Pele = { telha: { row: 1.7, pitch: 1.55, cols: 1, lip: 0.28, wave: (i, r) => dado(i, r) * 0.18, skin: BRANCO } };
const colmo: Pele = { telha: { row: 1.3, pitch: 1, cols: 1, lip: 0.1, wave: (i, r) => dado(i, r) * 0.2, skin: BRANCO, thick: 0.12 }, steep: true };
const chumbo: Pele = { telha: { row: 3.4, pitch: 1.5, cols: 3, lip: 0.05, wave: (i) => (i % 3 ? 0 : 0.16), skin: BRANCO } };
const porta: Pele = { door: true };
const a: Pele = { wall: 0 }, b: Pele = { wall: 1 }, copa: Pele = { leaf: true };
/** Parede que também dá água de telhado da mesma cor. */
const e = (x: Pele, y: Pele): Pele => ({ ...x, ...y });

export const ACABAMENTOS: Record<StreetHousesStyle, Acabamento> = {
  holandesas: {
    near: looksCode('tijolo', 'tabua'), frame: '#f3ead6',
    peles: [
      ['ae563b ae492b 824232 994e36 a6553c 9a5236 a85a3c 9b5337 a64e33 9d5437', e(a, canal)],
      ['3c4857 4a525c', ardosia],
      ['bb8b52 8e603b 6e5b45 afa177 9b8e69 a2956e', colmo],
      ['346389 44746f', chumbo],
      ['734332 4a3326 263a2e 2f4a38', porta],
      ['451b0b 3d1709 a56137 5a4030 3a302a', b],
    ],
  },
  egipcias: {
    near: looksCode('cantaria', 'reboco'), frame: '#7a5a36',
    peles: [
      ['d6ba8e d7c394 e4d09d dac696 cbb88b efdab8 fff3d7', a],
      ['fffaee f9efda e4dfd3 faf5e8 e8e4d7 fcf7ea c0ad9a ccb8a4 d3bfaa c3b09d dac5af c2a979', b],
      ['ac9056 a48951 bd9e5f a68b53 b8a072 c3a979', colmo],
      ['734332 4a3326', porta],
    ],
  },
  japonesas: {
    near: looksCode('reboco', 'tabua'), frame: '#4a3428',
    peles: [
      ['677689 3c4857 3a4850 39445a 8592a4 657283 748396 677485 6e7c8e 687586', kawara],
      ['a49160 a89463 b49f6a 988659', colmo],
      ['ffedcc f9efda f3ead6 dbd3c0 f8f2e2 e2dccd ddd5c2 cfbb97 bcaa89', a],
      ['513637', e(b, tabuinha)],
      ['765a44 795c46 6e543f 785c45 6d533e 2a2420 5f4e3f a56137', b],
      ['4a3326 734332', porta],
    ],
  },
  mineiras: {
    near: looksCode('reboco', 'cantaria'), frame: '#f6f0e2',
    peles: [
      ['b8472c b5542f a94e2b bd5831 db7244', canal],
      ['f9efda fefaf1 f0ece3 fffbf2 ebe7df fbf7ee cda77e bc9974', a],
      ['64606a d6ba8e c9bfa6 bcb39b bfb59e aea58f', b],
      ['b0985e c9ae6c caaf6c b79f62', colmo],
      ['734332 2f6fa8 4a3326', porta],
    ],
  },
  nordicas: {
    near: looksCode('tabua', 'ripa'), frame: '#f4f7fb',
    peles: [
      ['272737 554333 564434 634f3c 392d27 3d312a 3c3029', tabuinha],
      ['743929 402a26', e(b, tabuinha)],
      ['b9873b ae7e36 9b3c2e 91372b 9c3c2f 7b2f25 732b21 f4f0e7 e4e0d7 9d3d2f 9a3b2e 936f47 84643f 95744f 866847', a],
      ['5e4b3a 4e3a2a', b],
      ['9c6448', tabuinha],
      ['734332 4a3326', porta],
    ],
  },
  alpinas: {
    near: looksCode('reboco', 'cantaria'), frame: '#f3eadb',
    peles: [
      ['3c4857 555e67 5d6771', ardosia],
      ['81898a 868a8b 94989a', laje],
      ['5e3a27 896240 986c47 83563b 905f41 8f5e40 4a392d', e({ wall: 1 }, tabuinha)],
      ['41827c', chumbo],
      ['f7e5bd f8f3e9 e6e1d7 e3dfd5 f7f2e8 e8e3da ece7db', a],
      ['c8af92 988574 d6ba8e 64606a a3a095 cfc6b4 b9ad9a', b],
      ['734332 4a3326 3f5a40', porta],
    ],
  },
  provencais: {
    near: looksCode('cantaria', 'reboco'), frame: '#efe4c8',
    peles: [
      ['ca6037 b8472c b5643c ab5e38 bb683e ce6336', canal],
      ['f0e3c6 eac18a d6ba8e ccc0a5 e2d4b7 a8946e f5dba4', a],
      ['edd4aa dbc39c dac39c cdc1a6 e0d3b5 d3c6aa', b],
      ['617c3e 5d783c', copa],
      ['285048 345e37 273f31 38553a', copa],
      ['734332 4a3326', porta],
    ],
  },
  ianques: {
    near: looksCode('tabua', 'tijolo'), frame: '#fbf7ef',
    peles: [
      ['3c4857 536777 5e5852 5a5048', ardosia],
      ['906d4a 896847 9a7550 926f4b 9f7953 97734e 916e4b 9e7852', tabuinha],
      ['7a5e44 fcf5de e6dbc6 fff1d4 fbf7ef e7e3db f0e8d6 e1d9c8 f4efe4 ece4d2', a],
      ['ae492b 93301f', a],
      ['dca846 ae492b 93301f d9721f', {}],
      ['9d4b35 8e442f 9a4a34 a3432f', b],
      ['8c929b 8a9199 87857d', laje],
      ['285048 734332 4a3326 1f3a2c', porta],
      ['c8862a d99a2e b5532a a8321f', copa],
    ],
  },
  escavadas: {
    near: looksCode('reboco', 'cantaria'), frame: '#efdcb6',
    peles: [
      ['ae492b db7545', canal],
      ['d6a77b d6ba8e e1caa3 f2dab0 f4dcb0 ae563b', b],
      ['f0d6b0 d4aa82 e1ab73 f4dcb8 fae4be fdeac8 e6c7a5 eacba8 dfc1a0 e9caa7 d1b596 e5c7a4 e0c2a0', a],
      ['734332 4a3326 a83a24', porta],
    ],
  },
};
