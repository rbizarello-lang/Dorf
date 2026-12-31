// O perfil é comum à cena, à pilha e às geometrias em cache. Só é escolhido na abertura.
// `params` nulo é o toque (ou o Node): nada daqui liga. No computador, a água indexada e o recorte justo dos blocos são o padrão desde
// 21/12/2026 (escolha do Roger, docs/propostas/ensaios-tabuleiro/RELATORIO.md) e voltam ao de antes com `agua=base` e `blocos=base`.
export function readBoardClarity(params: URLSearchParams | null) {
  function pickQ<T extends string>(key: string, allowed: readonly T[]): T | undefined {
    const value = params?.get(key);
    return allowed.find(item => item === value);
  }
  const blocks = pickQ('blocos', ['base', 'faixas']);
  const lots = pickQ('lotes', ['verdes', 'talhoes']);
  return {
    boardClarity: !!pickQ('mesa', ['clara']),
    tileBounds: blocks === 'faixas',
    tightBounds: !!params && blocks !== 'base',
    gardenStudy: !!pickQ('jardins', ['vivos']),
    herdBase: !!pickQ('rebanho', ['base']),
    atmosphereStudy: !!pickQ('ambiente', ['novo']),
    efficientWater: !!params && !pickQ('agua', ['base']),
    warmZoom: !!pickQ('preparo', ['zoom']),
    greenLots: lots === 'verdes',
    fieldLots: !!lots,
  };
}

const desktop = typeof window !== 'undefined' && typeof matchMedia === 'function' && !matchMedia('(pointer:coarse)').matches;
const params = desktop ? new URLSearchParams(window.location.search) : null;
const profile = readBoardClarity(params);
export const { boardClarity, tileBounds, tightBounds, gardenStudy, efficientWater, warmZoom, greenLots, fieldLots } = profile;
// A versão anterior continua disponível para comparação. No toque nada muda.
export const dairyHerd = desktop && !profile.herdBase;
export const { atmosphereStudy } = profile;
/** Oficina de figuras (`kits/figura.ts`): gente, bichos, barcos e veículos esculpidos, em todo aparelho. `?figuras=base` volta aos de antes. */
export const figures = typeof window === 'undefined' || new URLSearchParams(window.location?.search).get('figuras') !== 'base';
/**
 * Cores de bichos e marcos da leva 4 nas partes de cor fixa dos kits (as dos temas voltam por `restoreColors`). `?bichos=base` ou
 * `#bichos=base`: as geometrias nascem antes de o `main.ts` passar o hash à query, por isso os dois são lidos aqui.
 */
export const figureColors = typeof window === 'undefined' || ![window.location?.search, window.location?.hash?.slice(1)].some((q) => new URLSearchParams(q).get('bichos') === 'base');
/** Sem a chave de volta na query nem no hash (lidos aqui: geometrias e materiais nascem antes de o `main.ts` passar o hash à query). */
const on = (key: string, off = 'base') => typeof window === 'undefined' || ![window.location?.search, window.location?.hash?.slice(1)].some((q) => new URLSearchParams(q).get(key) === off);
/** Lago congelado com cor, margem, fraturas e neve com sombra (`Theme.iceFields`). `?lago=base` volta ao gelo de antes, sob o véu de neve. */
export const lakeStudy = on('lago');
/** Serras por família (`Theme.relief.form`), com neve e mata por pixel e clareira no pé. `?macico=base` volta à serra única de antes. */
export const massifStudy = on('macico');
/**
 * Tabuleiro vivo, leva 1 (`town.ts`, `traffic.ts`): moradores, barcos e veículos com destino e rebanhos em marcha. `?vida=base` ou
 * `#vida=base` volta ao passeio sem destino de antes.
 */
export const livelyBoard = on('vida');
/** Leva 2 (`townDay.ts`): a rotina segue a hora, a estação e a chuva, e a vila responde à jogada. `?vida=leva1` fica só com a leva 1. */
export const townDay = livelyBoard && on('vida', 'leva1');
/** Leva 3 (`tow.ts`, `trade.ts`): a barca puxada a cavalo e os ofícios em cadeia dos temas que os pedem. `?vida=leva2` fica nas duas primeiras. */
export const townTrade = townDay && on('vida', 'leva2');
/** Passo natural: a gente ganha e perde velocidade, freia na curva, dá passagem e balança o corpo. `?vida=leva3` fica sem isso. */
export const easyGait = townTrade && on('vida', 'leva3');
/** Vida legível na vista de jogo: de longe, roupa mais viva, barcos e aves maiores e poeira atrás das filas. `?vida=leva4` fica sem isso. */
export const clearLife = easyGait && on('vida', 'leva4');
/** Roupa que se destaca do chão de cada tema na vista de jogo (`dyes.ts`). `?vida=leva5` fica com os pastéis de antes. */
export const dyedFolk = clearLife && on('vida', 'leva5');
/** A bandeira de cada época (`Theme.flag`). `?bandeiras=base` ou `#bandeiras=base` volta às flâmulas lisas. */
export const themeFlags = figures && on('bandeiras');
/** As peças de época (`Theme.epoch`, `Theme.platform`). `?epoca=base` ou `#epoca=base` volta às peças iguais em todos os temas. */
export const epochPieces = figures && on('epoca');
/** A ferrovia que chega nas eras avançadas (`Theme.railway`). `?trilho=base` ou `#trilho=base` deixa só as estradas. */
export const ironRoads = figures && on('trilho');
/** `?trilho=cedo`: a ferrovia chega já na primeira era, com duas peças (capturas e o teste de cena; numa partida curta ela é rara). */
export const earlyRails = typeof window !== 'undefined' && !on('trilho', 'cedo');
/**
 * O chão que reage ao tempo e à estação: folhas caídas na mata (`SeasonLook.fallen`), barro na via de terra depois da chuva e poeira na cor
 * da estrada, só no chão seco. `?solo=base` ou `#solo=base` volta ao de antes.
 */
export const livingSoil = on('solo');
/** Poeira na cor do chão de onde sai, com a luz dele, baixa e com grão (`Theme.dust`, `dustAt`). `?po=base` ou `#po=base` volta à de antes, na cor da fumaça. */
export const soilDust = on('po');
/** Rastros na neve, na areia e no barro (`trackLayer.ts`). `?rastros=base` ou `#rastros=base` os tira. */
export const tracks = on('rastros');
/** A tempestade no botão de clima, a tempestade de areia em parede baixa e a nevasca sem riscos duros. `?tempestade=base` ou `#tempestade=base` volta ao de antes. */
export const tempests = on('tempestade');
/** O passeio na rua. `?passeio=0` o tira por inteiro: também o acabamento de perto dos materiais do mapa, para medir o que ele custa ali (`streetDetail.ts`). */
export const streetShaders = on('passeio', '0');
/**
 * As casas da rua também no tabuleiro, nas mais próximas da câmera (`streetHouses.ts`), só no computador: no toque o código da troca nem
 * entra nos shaders. `?casas=base` ou `#casas=base` deixa todas na forma do mapa, e `?passeio=0` também.
 */
export const boardHouses = streetShaders && (desktop || typeof window === 'undefined') && on('casas');
/** No mapa, a sombra das casas, das construções e das figuras desenha só os triângulos que ela enxerga (`KitMesh`). `?sombra=base` desenha todos. */
export const thinShade = on('sombra');
/** Tulipa, cereais, café e lavanda só com as faces que ainda passam de um pixel (`Lib.midGeo`). `?meio=base` desenha a planta cheia até o zoom aberto. */
export const midPlants = on('meio');

/**
 * Obras no tempo (`works.ts`): o que a jogada traz é construído e plantado em até 30 s. `?obra=base` ou `#obra=base` volta à peça que
 * chega pronta.
 */
export const sites = on('obra');
/** A estrada, o trilho e a água em obra (`laying.ts`). `?obra=leva1` deixa só as casas, a lavoura e as mudas. */
export const sitesVia = sites && on('obra', 'leva1');
/** As obras em peça já pronta: a vila reformada casa a casa, a colheita e o que a paisagem ganha depois. `?obra=leva2` fica sem elas. */
export const sitesLong = sitesVia && on('obra', 'leva2');
