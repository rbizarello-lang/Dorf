import { setCrowns } from './render/crowns';
import * as THREE from 'three/webgpu';
import { Sfx } from './audio';
import { SEASON_KIND, SEASON_NAME, seasonAt } from './core/seasons';
import { type PlaceResult, type Rules } from './core/board';
import { clockEggs } from './core/eggs';
import { Game } from './core/game';
import { rivalFits, rivalJob } from './core/rival';
import { MODES, dailyRule, dailySeed, modeById, type Mode, type ModeId } from './core/modes';
import { replayGame, type MoveRec } from './core/replay';
import { CHARTS, FREIGHT_CONTRACTS, HARBORS } from './core/ports';
import { gameUrl, shareText, shareUrl, terrainPoints } from './core/share';
import { MARK_IDS, MARK_MIN, beaten, cleanMarks, headline, markText, marksOf, mergeMarks, type MarkId, type Marks } from './ui/marks';
import { cleanDaily, dailyCalendar, dayStreak, noteDaily } from './ui/daily';
import { VOLUME_STEP, parseVolumes, volumeText, type Volumes } from './ui/volume';
import { LOOKOUT_MOVES, SITE_REWARD, type SiteKind } from './core/sites';
import { SPECIALS, SPECIAL_KINDS, type SpecialKind } from './core/specials';
import { mulberry32 } from './core/rng';
import { T, rotateEdges } from './core/tiles';
import { SYN_KINDS } from './core/synergy';
import { DIRS, hexDistance, HEX_R, hexToWorld, hkey, unkey, worldToHex } from './core/hex';
import { routeMarks, type RouteHit, type RouteMark } from './core/routes';
import type { PassingWeather, Quality, TimeOfDay } from './render/world';
import { PITCH_MAX, PITCH_MIN, START_YAW } from './render/cameraRig';
import { DynRes } from './render/dynres';
import { RefreshMeter, capFor, dtCap, isEconomy, shouldRender, targetFps } from './render/framePacing';
import { onGraphicsLost, readGpuInfo } from './render/gpu';
import { autoStartTier, gpuName, tierForGpu } from './render/gpuTier';
import { A as FOG } from './render/atmosphere';
import { MINI_DEFAULT, MINI_SETS, type MiniPart } from './render/maquete';
import { boardClarity } from './render/boardClarity';
import { ARTE_PADRAO, enableArte, parseArte } from './render/arte';
import { FX_FLAGS, P, SHARP_BASE, postOptions } from './render/post';
import { U } from './render/materials';
import { LUZ, setLanding, setSeamOff, WEATHER_SECONDS, World, type Luz } from './render/world';
import { setArrozalBase, setForestBase, setRowBase, setStreetBase, setYardBase } from './render/tileBuilder';
import { setCloudsBase } from './render/clouds';
import { setCoreBase } from './render/villageMark';
import { setMarkLightsBase } from './render/kits/luzes';
import { setBushBase } from './render/kits/flora';
import { setPeakBase } from './render/relief';
import { setLanternBase, setTreeBase, setTurfStudy } from './render/lib';
import { brasil, BRASIL_LANDMARK_BASE } from './themes/brasil';
import { egito, EGITO_GROUND_BASE } from './themes/egito';
import { novainglaterra } from './themes/novainglaterra';
import { migrateBests } from './themes/legacy';
import { PERIOD_LABEL, THEMES, themeById, type Theme } from './themes/themes';
import { vivaPreference, withSafeColors } from './ui/a11y';
import { bannerSvg, dress, validBanner, validHouse, type Banner, type Unlocked } from './ui/banner';
import { REWARD_IDS, REWARD_NAME, cleanFieldbook, marcoText, marcosGot, marcosOf, noteMarcos, rewardNeed, rewardsFor, type FieldFacts, type Fieldbook, type RewardId } from './ui/fieldbook';
import { EMBLEM_NAME, EMBLEM_SVG, FRAME_PALETTE, frameColors } from './ui/frames';
import type { PhotoFrameSpec } from './ui/photoFrame';
import { Capture, download } from './ui/capture';
import { quadroFinish, quadroForTheme, quadroOn, quadroPng } from './ui/quadroFim';
import { plural, pluralWord } from './ui/plural';
import { Hud, TIME_ICON, TIME_LABEL, TIME_ORDER, glyph, questLabel } from './ui/hud';
import { edgeArrow, lastPieceNote, peekLines, questMarker, sceneryLabels } from './ui/questText';
import { bindInput } from './ui/input';
import type { ScreenCell } from './ui/keyCells';
import { persist as requestPersistence, exportKeys, importKeys, safeWrite, once, SAVE_FAIL_NOTICE } from './ui/storage';
import { MONUMENT_KINDS, MONUMENT_NAME, Progress, cleanProgress, SPECIAL_NAME, UNLOCKS, type MonumentKind } from './ui/progress';
import { bestAfterUndo, ownBest, parseBest, perPiece, rivalLine } from './ui/record';
import { tipText, type TipEvent } from './ui/tipText';
import { modeTip, tipSpot, Tutorial, type TipAnchor, type TipId } from './ui/tutorial';
import { BLOOM, Guide, GUIDE_BYE_MS, guideWanted } from './ui/guide';
import { blessingName, blessingRule, choiceHtml } from './ui/eraChoice';
import { Minimap, timelineSvg, type TurnNote } from './ui/minimap';
import { SAVE_VERSION, gameRules, newSessionId, parseSave, validSave, type Save } from './ui/save';
import { dbg, installDebugHooks } from './debugHooks';
import { DEFAULT_VOYAGE, VoyagePanel, chartId, freightDialog, freightId, voyageHelp, type Voyage } from './ui/voyage';
import { frameVoyage } from './ui/voyageCamera';
import { followNow, followWanted } from './ui/follow';
import { cleanSecrets, secretCount, secretKey, secretRows, validSecret } from './ui/secrets';
import { frameBoard, hudBoxes } from './ui/frameBoard';
import './ui/style.css';
import './ui/voyage.css';
import { UI_MODES, posterBits, posterMoreBtn, retalhoOn, setRetalho } from './ui/retalho';
import { CLIFF, LAVOURAS, setLavoura, type Lavoura } from './render/tileBuilder';

// ------------------------------------------------------------------ estado

type QualityMode = 'auto' | Quality;
/** A jogada da partida aberta: a mesma de `MoveRec` (src/core/replay.ts), mutável, porque as cartas da era entram depois dela (`choose`). */
type LiveMove = number[];
interface Hot {
  snapshot?: (fn: () => unknown) => void;
  ready?: (fn: (data: unknown) => void) => void;
  data?: unknown;
}

const params = new URLSearchParams(location.search);
setCrowns(params.get('copas'));
const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
const bloomLink = !coarsePointer && params.get('floracao') !== '0';
const bloomTour = !coarsePointer && params.get('floracao') === '1' && !['stress', 'auto', 'bench', 'demo'].some((k) => params.has(k));
if (bloomTour) {
  for (const [key, value] of Object.entries({ mode: 'terra', theme: 'holanda', viva: '1', seed: String(BLOOM.seed), estacao: '0', time: 'day' })) params.set(key, value);
}
function visitBloom(enter: boolean) {
  const url = new URL(location.href);
  if (enter) {
    // Uma partida iniciada pelo menu pode já não ter a semente do link de entrada.
    // A volta deve retomar o save atual, inclusive quando ele tem menos de três jogadas.
    for (const key of ['seed', 'mode', 'theme', 'layout', 'freight']) url.searchParams.delete(key);
    url.searchParams.set('theme', theme.id);
    url.hash = '';
    url.searchParams.set('floracao', '1');
  } else url.searchParams.delete('floracao');
  location.replace(url.href);
}
// A prévia publicada não recebe parâmetros de URL, só o #hash: `#bench`, `#bench=relevo`, `#bench=grande`, `#benchlevel=ultra`, `#gpu` e `#debug` valem como o `?` deles.
// Só nomes e valores conhecidos (invariante 12); a query, quando existe, vence o hash.
{
  const HASH_FLAGS: Record<string, readonly string[] | undefined> = { bench: ['', 'tudo', 'classico', 'relevo', 'grande'], benchlevel: ['low', 'medium', 'high', 'ultra'], gpu: [''], debug: [''], encostas: ['0', '1'], viva: ['0', '1'], luz: ['base', 'diorama'], luzes: ['base'], relevo: ['base', 'suave'], talude: ['base'], chao: ['egito-base'], marco: ['brasil-base'], clareira: ['base'], valor: [''], calcada: [''], nitidez: ['base', 'meia'], lajes: ['base'], nevoa: ['base'], brilho: ['base'], camadas: ['0', '1', '2', '3'], lavoura: ['base'], quadra: ['base'], miolo: ['base'], realce: ['0'], pouso: ['base', 'curto'], fachada: ['base'], vidro: ['base'], serra: ['base'], falesia: ['base'], miniatura: ['0', ...MINI_SETS], nativa: ['0', '1'], lente: ['base'], arquitetura: ['base'], maravilha: ['base'], vegetacao: ['base'], arvores: ['base'], arrozal: ['base', 'patamar'], gelo: ['base'], arbustos: ['base'], aves: ['base'], estacao: ['0', '1', '2', '3'], serras: ['0'], tulipas: ['base'], fusao: ['0', '1'], vento: ['0', '1'], arte: ['', 'base', '1', 'tudo', 'pintor', 'traco', '1,pintor', '1,traco', 'pintor,traco', '1,pintor,traco'], foco: ['base'], brisa: ['0', '1'], cresce: ['0', '1'], ui: [...UI_MODES], quadro: ['', 'pintura'], amplia: ['fsr'] };
  for (const part of location.hash.slice(1).split('&')) {
    const [k, v = ''] = part.split('=');
    if (Object.hasOwn(HASH_FLAGS, k) && HASH_FLAGS[k]!.includes(v) && !params.has(k)) params.set(k, v);
  }
}
// Ampliação nítida (A9, `?amplia=fsr` ou `#amplia=fsr`): a Média desenha a cena no tamanho de sempre e o FSR 1 a leva à densidade
// da tela, em vez de o navegador esticar o quadro. Vale na montagem do pós, então é lida antes de o mundo nascer.
postOptions.upscale = params.get('amplia') === 'fsr';
// Interface costurada (src/ui/retalho.ts), padrão desde 21/12/2026 (escolha do Roger): `?ui=base` (ou `#ui=base`) volta à de antes;
// qualquer outro valor de `?ui=` fica no padrão.
if (params.get('ui') !== 'base') setRetalho(true);
// `?tulipas=base` (ou `#tulipas=base`): o campo em faixas de antes (terra com tufos na vista de jogo, a cor cheia só bem de longe,
// e as flores sob a neve no inverno), para capturas antes e depois com o mesmo build.
if (params.get('tulipas') === 'base') {
  U.tulipCarpet.value = 0;
  for (const th of THEMES) for (const look of Object.values(th.seasonLook ?? {})) if (look) delete look.fieldRest;
}
// Lavoura (docs/propostas/lavoura/): o campo grande é o padrão; `?lavoura=base` volta às parcelas soltas de antes (capturas antes e depois).
{
  const lav = params.get('lavoura');
  if (lav && (LAVOURAS as readonly string[]).includes(lav)) setLavoura(lav as Lavoura);
}
// `hud` nasce logo abaixo; o aviso só roda numa gravação, bem depois.
const warnSaveFailed = once(() => hud.toast(SAVE_FAIL_NOTICE, 'bad'));
const store = {
  get(k: string) {
    try {
      return localStorage.getItem(`retalhos.${k}`);
    } catch {
      return null;
    }
  },
  set(k: string, v: string | null) {
    if (bloomTour) return;
    // Armazenamento indisponível: o jogo segue sem salvar e avisa uma vez por sessão.
    safeWrite(() => localStorage, `retalhos.${k}`, v, warnSaveFailed);
  },
};

const canvas = document.getElementById('scene') as HTMLCanvasElement;
const hud = new Hud();
const sfx = new Sfx();
/** Volumes de Aa (música, efeitos, ambiente; 0 a 100), por cima do botão de som (que liga e desliga). */
let volumes: Volumes = parseVolumes(store.get('volume'));
sfx.setVolumes(volumes);
// Tela de abertura (O2): sai quando o mapa já desenhou (`step`), ou na hora se o renderizador não subir (o aviso de erro fica à vista).
let bootEl = document.getElementById('boot');
function bootDone(now = false) {
  const el = bootEl;
  if (!el) return;
  bootEl = null;
  if (now) return void el.remove();
  el.classList.add('done');
  setTimeout(() => el.remove(), 400);
}
// Um erro antes do primeiro quadro não pode deixar a tela de abertura parada para sempre por cima do jogo.
for (const ev of ['error', 'unhandledrejection']) window.addEventListener(ev, () => bootDone(true), { once: true });
// Pacote de arte da direção de arte (A1 e A2, `src/render/arte.ts`): os nós entram nos shaders e no pós antes de o mundo nascer. As
// partes ligadas vêm da lista fixa (`parseArte`, invariante 12); sem `?arte`, as do padrão (`ARTE_PADRAO`). `?arte=base` (ou
// `#arte=base`) não compila o pacote: o jogo de antes dele, para comparar.
const arteBase = params.get('arte') === 'base';
if (!arteBase) enableArte();
async function createWorld(): Promise<World> {
  try {
    // ?webgl força o backend WebGL2 (para comparar com o WebGPU).
    return await World.create(canvas, params.has('webgl'), params.has('bench') || params.has('gpu'));
  } catch (err) {
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div class="modal"><div class="sheet" role="alertdialog" aria-labelledby="no-gl"><h2 id="no-gl">Sem gráficos 3D</h2><p>O navegador não conseguiu iniciar o WebGPU nem o WebGL2, que o jogo usa para desenhar o mapa. Atualize o navegador ou ative a aceleração por hardware nas configurações e recarregue a página.</p></div></div>`,
    );
    bootDone(true);
    throw err;
  }
}
const world = await createWorld();
/**
 * Parada sem volta: a placa de vídeo caiu, ou o quadro falha sem parar. O jogo congelava em silêncio (o three só escreve no
 * console e deixa de desenhar); agora um cartão só, por cima de tudo, diz o que houve e oferece recarregar. A partida é gravada
 * a cada jogada, então quem recarrega continua de onde parou.
 */
let halted = false;
function halt(title: string, text: string) {
  if (halted) return;
  halted = true;
  bootDone(true);
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div class="modal halt"><div class="sheet" role="alertdialog" aria-labelledby="halt-t"><h2 id="halt-t">${title}</h2><p>${text}</p><div class="row"><button class="primary" type="button" id="halt-reload">Recarregar</button></div></div></div>`,
  );
  const btn = document.getElementById('halt-reload');
  btn?.addEventListener('click', () => location.reload());
  btn?.focus();
}
const HALT_SAVED = 'A partida é guardada a cada jogada: recarregue a página para continuar de onde parou.';
onGraphicsLost(() => halt('A placa de vídeo parou de responder', `O navegador ou o sistema reiniciou a placa de vídeo e o mapa não pode mais ser desenhado. ${HALT_SAVED}`));
// Encaixe fluido: ligado por padrão no modo Relevo (`World.setPieceRelief`); `?fluido=0` desliga e `?fluido` liga em qualquer modo.
// Vem antes de qualquer peça, para o desenho de todas já nascer deslocado.
{
  const fl = params.get('fluido');
  world.fluidPref = fl === null ? 'auto' : fl === '0' ? 'off' : 'on';
  // `?fantasma=0`: o fantasma e a queda voltam ao desenho de antes do pouso e os barcos e trens ao hexágono (comparar capturas).
  world.ghostTrue = params.get('fantasma') !== '0';
}
// `?encostas=0` (ou `#encostas=0`) desliga as Encostas (relevo de toda peça, em todos os modos) e volta ao desenho de antes (comparar capturas).
world.hillsOn = params.get('encostas') !== '0';
// `?relevo=base` (ou `#relevo=base`) volta às Encostas de antes da D59 (almofada por peça, platôs com paredão): capturas antes e depois.
world.reliefSoft = params.get('relevo') !== 'base';
// Mantém a borda seca anterior sem desligar as Encostas nem mexer nas quedas de água.
world.shoreBanks = params.get('talude') !== 'base';
// `?falesia=base` (ou `#falesia=base`) volta à parede da beira em faixas de cor de vértice (capturas antes e depois).
CLIFF.on = params.get('falesia') !== 'base';
// `?camadas=0|1|2|3` (ou `#camadas=`): detalhes vivos com todas as peças na mesma camada, em vez de a camada crescer com o mapa
// (0 = só o que a peça da fronteira tem; 3 = o miolo). Para capturas da mesma ilha em cada camada, com o mesmo build.
{
  const t = params.get('camadas');
  if (t === '0' || t === '1' || t === '2' || t === '3') world.tierForce = Number(t);
}
// Campos que as ondas 3 e 4 do estudo da vegetação acrescentaram aos temas: a chave de volta os tira.
const FLORA_OFF = { undergrowth: undefined, seasonLook: undefined, forestOpen: undefined, hedgerows: undefined, squareTree: undefined, orchard: undefined } satisfies Partial<Theme>;
// `?vegetacao=base` (ou `#vegetacao=base`): a mata, o capim, as flores e a lavoura de antes do estudo da vegetação (`Theme.floraBefore`,
// docs/propostas/vegetacao/), para capturas antes e depois com o mesmo build.
if (params.get('vegetacao') === 'base') {
  for (const th of THEMES) {
    if (!th.floraBefore) continue;
    const { slopeTrees, ...before } = th.floraBefore;
    Object.assign(th, FLORA_OFF, before);
    if (slopeTrees && th.relief) th.relief = { ...th.relief, slopeTrees };
  }
}
// `?estacao=0|1|2|3` (ou `#estacao=`): a paisagem numa estação só (primavera, verão, outono, inverno), por cima do tema e das
// jogadas. Só a aparência: os pontos da estação seguem a partida. Para capturas da mesma ilha em cada estação.
{
  const e = params.get('estacao');
  if (e === '0' || e === '1' || e === '2' || e === '3') world.seasonForce = Number(e) as 0 | 1 | 2 | 3;
}
// Ritmo do mundo (A4 da direção de arte, `core/worldRhythm.ts`), padrão desde 21/12/2026 (escolha do Roger): a estação caminha em
// ~5 s do mundo e a hora em ~8 s, com entrada e saída suaves; e um vento só: copas e plantações dobram com a rajada que corre no chão,
// e nuvens e névoa andam no rumo dela. `?fusao=0` e `?vento=0` (ou no hash) voltam à troca e ao vento de antes, para comparar.
world.fade = params.get('fusao') !== '0';
U.oneWind.value = params.get('vento') === '0' ? 0 : 1;
// Brisa (A12), padrão desde 21/12/2026 (escolha do Roger): as pás dos moinhos e a fumaça das chaminés na rajada, o pano das bandeiras
// tremulando e veleiros ao largo no mar aberto. `?brisa=0` (ou `#brisa=0`) volta ao de antes, para comparar.
world.brisa = params.get('brisa') !== '0';
// Tabuleiro que cresce (A11), padrão desde 21/12/2026 (escolha do Roger): o que a jogada muda nas peças cresce em onda a partir do
// contato. `?cresce=0` (ou `#cresce=0`) volta à troca no mesmo quadro, para comparar.
world.cresce = params.get('cresce') !== '0';
// `?mata=base`: a mata de antes do item 2.3 da rodada 2 (chão claro, copas menores), para capturas antes e depois.
setForestBase(params.get('mata') === 'base');
// `?nuvens=base`: as nuvens volumétricas de antes das esculpidas (clouds.ts), para capturas antes e depois.
setCloudsBase(params.get('nuvens') === 'base');
// `?vila=base`: a vila sem os quintais e as muretas do item 3.1 da rodada 2, para capturas antes e depois.
setYardBase(params.get('vila') === 'base');
// `?arrozal=base` (ou `#arrozal=base`): o arrozal em patamares de antes do polimento de 04/12/2026; `?arrozal=patamar`, os patamares
// polidos (rentes ao chão, lâmina drapeada, sebe do chá, colheita). Sem a chave, o campo grande alagado (`Theme.paddyFields`).
{
  const a = params.get('arrozal');
  if (a === 'base' || a === 'patamar') for (const th of THEMES) if (th.arrozalBefore) Object.assign(th, th.arrozalBefore);
  setArrozalBase(a === 'base');
}
// `?gelo=base` (ou `#gelo=base`): o lago congelado de lâmina (com o buraco em cada planta) e a moita achatada do Inverno de antes de
// 05/12/2026, para capturas antes e depois com o mesmo build. Sem a chave, o gelo no chão (`Theme.iceFields`).
if (params.get('gelo') === 'base') for (const th of THEMES) if (th.iceBefore) Object.assign(th, th.iceBefore);
// `?arbustos=base` (ou `#arbustos=base`): as moitas de antes dos tufos (a gema facetada, a almofada achatada), em todos os temas.
setBushBase(params.get('arbustos') === 'base');
// `?serra=base` (ou `#serra=base`): a serra de rocha em cones de antes do maciço esculpido.
setPeakBase(params.get('serra') === 'base');
// `?arvores=base` (ou `#arvores=base`): as árvores de antes das de miniatura, para capturas antes e depois com o mesmo build.
setTreeBase(params.get('arvores') === 'base');
setRowBase(params.get('quadra') === 'base');
// Vila com centro (A6): `?miolo=base` volta à vila sem o marco do miolo, sem o ritmo de alturas e com a terra escura sob as casas.
setCoreBase(params.get('miolo') === 'base');
setSeamOff(params.get('realce') === '0');
// `?pouso=curto` (sem a antecipação) e `?pouso=base` (o pouso de antes, efeitos no clique): o ritmo do pouso lado a lado (landing.ts).
{
  const p = params.get('pouso');
  if (p === 'curto' || p === 'base') setLanding(p);
}
world.onContact = placeSounds;
// `?fachada=base`: sem o preenchimento das fachadas em contraluz; `?vidro=base`: as janelas amarelas de dia, como antes.
if (params.get('fachada') === 'base') U.facadeFill.value = 0;
if (params.get('vidro') === 'base') U.dayGlass.value = 0;
// `?chao=base`: o chão dos temas de antes da onda 2 (vila como foco de valor, `Theme.groundBefore`); os telhados ficam os novos.
if (params.get('chao') === 'base') {
  for (const th of THEMES) if (th.groundBefore) th.ground = th.groundBefore;
} else if (params.get('chao') === 'egito-base') {
  egito.ground = EGITO_GROUND_BASE;
}
// `?marco=brasil-base`: o Brasil com as ermidas e a chance de marco de antes (ermida 0,35, chance 0,13), para capturas antes e depois.
if (params.get('marco') === 'brasil-base') Object.assign(brasil, BRASIL_LANDMARK_BASE);
// `?clareira=base`: a mata de outono da Nova Inglaterra sem as clareiras em terra seca (`forestOpen`), como era antes.
if (params.get('clareira') === 'base') novainglaterra.forestOpen = undefined;
// `?arquitetura=base` (ou `#arquitetura=base`): as casas e as construções de antes do estudo da arquitetura (`Theme.archBefore`,
// docs/propostas/arquitetura/), para capturas antes e depois com o mesmo build.
if (params.get('arquitetura') === 'base') {
  for (const th of THEMES) if (th.archBefore) Object.assign(th, th.archBefore);
  // O telhado de turfa de antes (faixa verde na cumeeira, chaminé): o de agora é do estudo do Inverno.
  setTurfStudy(false);
}
// `?aves=base` (ou `#aves=base`): as aves do céu de antes do estudo das aves (os pássaros escuros de sempre e o bando em V só nos
// três temas que o tinham), para capturas antes e depois com o mesmo build.
if (params.get('aves') === 'base') for (const th of THEMES) for (const k of th.birdsAdded ?? []) th[k] = undefined;
// `?maravilha=base` (ou `#maravilha=base`): a maravilha de paisagem (`wonder.span`, o viaduto dos Alpes pelo vale) volta ao kit numa
// peça só, no canteiro, para capturas antes e depois com o mesmo build.
if (params.get('maravilha') === 'base') for (const th of THEMES) if (th.wonder?.span) th.wonder = { ...th.wonder, span: undefined };
{
  const luz = params.get('luz');
  if (luz && Object.hasOwn(LUZ, luz)) world.luzPreset = luz as Luz;
  // As lanternas de barcos, cais e carroças vieram com o estudo da luz: as chaves de antes dele as tiram.
  setLanternBase(luz === 'base' || luz === 'diorama');
  // As luzes de cada lugar (onda 2 do estudo): `?luzes=base` tira só elas, com a luz do estudo; as chaves de antes do estudo também.
  setStreetBase(luz === 'base' || luz === 'diorama' || params.get('luzes') === 'base');
  setMarkLightsBase(luz === 'base' || luz === 'diorama' || params.get('luzes') === 'base');
  world.luzesBase = params.get('luzes') === 'base';
}
// Paisagem viva (`core/living.ts`, `render/livingBuild.ts`): casas que sobem, mata que adensa, cultivo com celeiro, conforme os encaixes
// (e, na Terra, as manchas). Só aparência. `?viva=0|1` (ou `#viva=0|1`) força; sem isso vale a preferência gravada em Aa (`retalhos.viva`,
// '0' ou '1'); sem preferência, liga no Zen e na Terra contínua e, na prévia publicada, em todos os modos.
const vivaForce = params.get('viva') === '1' ? true : params.get('viva') === '0' ? false : null;
const vivaDefault = (m: { id: string }) => import.meta.env?.VITE_PREVIEW === 'relevo' || m.id === 'zen' || m.id === 'terra';
function vivaWanted(m: { id: string }): boolean {
  if (vivaForce !== null) return vivaForce;
  const v = store.get('viva');
  return v === '1' ? true : v === '0' ? false : vivaDefault(m);
}
// Maquete (opção de Aa, `retalhos.maquete`: só '1' liga, vem desligada): a ilha sobre a bancada, com o foco macro e a tinta (`MINI_DEFAULT`).
// `?miniatura` (ou `#miniatura`) vence a opção: sem valor liga as mesmas três partes, `=base.foco.lente` só as da lista e `=0` desliga.
const miniForce: readonly MiniPart[] | null = (() => {
  const m = params.get('miniatura');
  if (m === null || !(m === '0' || MINI_SETS.includes(m))) return null;
  return m === '0' ? [] : m ? (m.split('.') as MiniPart[]) : MINI_DEFAULT;
})();
let maqueteOn = store.get('maquete') === '1';
const miniParts = (): readonly MiniPart[] => miniForce ?? (maqueteOn ? MINI_DEFAULT : []);
// `?levels=0` desliga o relevo (platôs): o tabuleiro sai plano, como antes (comparar capturas).
world.levelsEnabled = params.get('levels') !== '0';
// `?serras=0` (ou `#serras=0`) tira a cordilheira do entorno e o fundo de vale (`Theme.relief.range`): capturas antes e depois.
world.rangeEnabled = params.get('serras') !== '0';
{
  // ?fx=ao.traa.bloom.dof.tilt.ink liga os efeitos um a um (medir custo); só nomes conhecidos.
  const fx = params.get('fx');
  if (fx !== null) world.fx = fx.split('.').filter((f) => (FX_FLAGS as readonly string[]).includes(f));
}
hud.preview.appendChild(world.preview.canvas);
// Easter eggs do tema (src/core/eggs.ts): o World os dispara; o jogo mostra o aviso e toca o som.
world.onEgg = (egg, sounds, announce) => {
  for (const s of sounds) sfx.egg(s);
  if (announce && egg.note) hud.toast(egg.note, 'good');
  // Partida de teste (?auto, ?stress, ?demo, ?bench) não conta como descoberta.
  if (announce && !special) noteSecret(theme.id, egg.id);
};

/**
 * Segredos já encontrados (`retalhos.segredos`): lista de "tema:ovo", lida com validação (formato e tamanho) e mostrada no
 * Almanaque. Só cosmético: não entra no save nem no replay.
 */
const foundSecrets = () => cleanSecrets(store.get('segredos'));
function noteSecret(themeId: string, eggId: string) {
  const all = foundSecrets(), k = secretKey(themeId, eggId);
  if (all.has(k) || !validSecret(k)) return;
  all.add(k);
  store.set('segredos', JSON.stringify([...all]));
  // O segredo é anotado no pouso, depois da jogada: o marco do caderno não espera a próxima.
  if (themeId === rulesTheme.id) noteFieldbook();
}

// Minimapa (proposta 16): o clique leva a câmera; M abre e fecha.
const minimap = new Minimap(document.getElementById('minimap')!, store, (x, z) => {
  world.rig.goal.set(x, 0, z);
  world.rig.manual++;
}, store.get('minimal') !== '0');
const voyagePanel = new VoyagePanel(focusHarbor, () => frameCamera(false), () => showFreight(true));

/**
 * Caderno de campo (J4.1, `src/ui/fieldbook.ts`): os marcos de cada paisagem ficam em `retalhos.caderno` e liberam
 * enfeites dela: o emblema como móvel do brasão, a moldura da foto e a cor da casa. Só cosmético, fora do save.
 */
const THEME_IDS = THEMES.map((t) => t.id);
const hasSecrets = (t: Theme) => !!t.eggs?.length;
const readBook = () => cleanFieldbook(store.get('caderno'), THEME_IDS);
const bookRewards = (book: Fieldbook, t: Theme) => rewardsFor(marcosGot(book, t.id, hasSecrets(t)).length, marcosOf(hasSecrets(t)).length);
/** Os enfeites já liberados, de todas as paisagens: cores da casa, móveis do brasão e as paisagens com moldura. */
function earned(book = readBook()) {
  const colors: Unlocked[] = [], charges: Unlocked[] = [], frames = new Set<string>();
  for (const t of THEMES) {
    const r = bookRewards(book, t);
    if (r.includes('movel')) charges.push({ id: `emblema:${t.ui.emblem}`, name: EMBLEM_NAME[t.ui.emblem] });
    if (r.includes('moldura')) frames.add(t.id);
    if (r.includes('cor')) colors.push({ id: `tema:${t.id}`, name: t.name, hex: t.ui.accent });
  }
  return { colors, charges, frames };
}

// Cor da casa e brasão (proposta 15): a cor troca o destaque do tema no HUD e no mundo.
// A cor e o móvel de paisagem só valem enquanto o caderno os tiver liberado (um backup de outro navegador pode trazê-los sem ele).
let house = validHouse(store.get('house'), earned().colors);
let banner = (() => {
  try {
    return validBanner(JSON.parse(store.get('banner') ?? 'null'), earned().charges);
  } catch {
    return validBanner(null);
  }
})();
/** O tema com a cor da casa (a de paisagem inclusive). */
const dressed = (t: Theme) => dress(t, house, earned().colors);
// Os 14 temas viraram 5: o recorde de cada tema fundido passa para o novo (o maior vale). `?theme=` e o tema
// escolhido de antes passam por `themeById`, que leva o id antigo ao novo ou ao padrão.
migrateBests(store, MODES.map((m) => m.id));
let theme: Theme = dressed(themeById(params.get('theme') ?? store.get('theme')));
const a11yText = store.get('a11y-text');
const a11yCalm = store.get('a11y-calm');
const a11y = {
  text: a11yText === 's' || a11yText === 'l' ? a11yText : 'm',
  safe: store.get('a11y-safe') === '1',
  /** Interface mínima: ligada por padrão; só o valor '0' guardado a desliga. */
  minimal: store.get('minimal') !== '0',
  /** Contorno da missão no chão ao escolhê-la na lista: desligado por padrão; só o valor '1' guardado o liga. */
  questTrace: store.get('quest-trace') === '1',
  calm: a11yCalm === '1' || (a11yCalm !== '0' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)),
};

/** Tema como a tela mostra: com as cores seguras, quando a opção está ligada. */
function shownTheme(): Theme {
  return a11y.safe ? withSafeColors(theme) : theme;
}

function applyA11y() {
  if (a11y.text === 'm') delete document.documentElement.dataset.text;
  else document.documentElement.dataset.text = a11y.text;
  document.documentElement.classList.toggle('calm', a11y.calm);
  document.documentElement.classList.toggle('min-ui', a11y.minimal);
  world.reducedMotion = a11y.calm;
  world.rig.snap = a11y.calm;
}

/** Vibração curta. Só chama se o navegador oferece (o iPhone não oferece). */
function buzz(ms: number) {
  const nav = navigator as Navigator & { vibrate?: (pattern: number) => boolean };
  if (typeof nav.vibrate !== 'function') return;
  try {
    nav.vibrate(ms);
  } catch {
    /* a função existe e a chamada é recusada */
  }
}

/** A faixa de dicas do rodapé some depois de tantas jogadas (na interface mínima, logo na primeira). */
const hintMoves = () => (a11y.minimal ? 1 : 6);

const VOLUME_ROWS: [keyof Volumes, string][] = [['music', 'Música'], ['sfx', 'Efeitos'], ['amb', 'Ambiente']];

function showA11y() {
  hud.showModal(`<h2 id="modal-title">Acessibilidade</h2>
    <form class="a11y">
      <fieldset>
        <legend>Tamanho do texto</legend>
        <label><input type="radio" name="text" value="s"${a11y.text === 's' ? ' checked' : ''}> Menor</label>
        <label><input type="radio" name="text" value="m"${a11y.text === 'm' ? ' checked' : ''}> Normal</label>
        <label><input type="radio" name="text" value="l"${a11y.text === 'l' ? ' checked' : ''}> Maior</label>
      </fieldset>
      <label><input type="checkbox" name="safe"${a11y.safe ? ' checked' : ''}> Cores seguras para daltônicos</label>
      <p>As bordas passam a amarelo, verde-azulado, laranja, roxo, azul e cinza, no chão e nos ícones.</p>
      <label><input type="checkbox" name="calm"${a11y.calm ? ' checked' : ''}> Menos movimento</label>
      <p>A onda dourada, os voos da câmera, o bando de pássaros e o quique da peça param. O vento e a água continuam.</p>
      <label><input type="checkbox" name="minimal"${a11y.minimal ? ' checked' : ''}> Interface mínima</label>
      <p>Esconde o brasão do placar e começa com o minimapa fechado. O Almanaque fica na tecla <kbd>I</kbd> (e no menu ⋯), o brasão no menu de temas, e o minimapa na tecla <kbd>M</kbd>.</p>
      <label><input type="checkbox" name="follow"${followOn ? ' checked' : ''}> Câmera acompanha a ilha</label>
      <p>Depois de cada jogada, a câmera desliza o mínimo para a peça e as casas vazias em volta dela ficarem à vista, sem mudar o zoom. Ela espera alguns segundos depois de você mexer na câmera.</p>
      <label><input type="checkbox" name="viva"${vivaWanted(mode) ? ' checked' : ''}> Paisagem viva</label>
      ${coarsePointer || vivaForce !== null ? '' : '<button type="button" class="secondary" data-viva-default>Usar o padrão de cada modo</button>'}
      <p>As casas sobem, a mata adensa e o cultivo ganha celeiro conforme as bordas iguais se encaixam (na Terra contínua, também com as manchas grandes e fechadas). É só a aparência: os pontos não mudam. Vem ligada no Zen e na Terra contínua.</p>
      <label><input type="checkbox" name="maquete"${maqueteOn ? ' checked' : ''}> Maquete</label>
      <p>A ilha fica numa moldura de madeira sobre a bancada, com pincel, potes de tinta e uma joaninha; o foco vira o de uma lente de perto e as cores ficam mais cheias. É só a aparência. Vem desligada.</p>
      <label><input type="checkbox" name="questtrace"${a11y.questTrace ? ' checked' : ''}> Mostrar a missão no chão</label>
      <p>Ao escolher uma missão de grupo na lista, o chão desenha o contorno do grupo e pulsa as bordas que ainda dão para o vazio (o que falta para fechar).</p>
      <fieldset class="volumes">
        <legend>Volume</legend>
        ${VOLUME_ROWS.map(([k, name]) => `<label>${name}<input type="range" name="vol-${k}" min="0" max="100" step="${VOLUME_STEP}" value="${volumes[k]}" aria-valuetext="${volumes[k]}%"><output>${volumes[k]}%</output></label>`).join('')}
      </fieldset>
      <p>O botão de som segue ligando e desligando a música e os efeitos; estes controles dosam cada parte.</p>
      <button type="button" class="secondary">Fechar</button>
    </form>`);
  const form = hud.modalBody.querySelector('form')!;
  // Volume: o som acompanha o arrasto (`input`) e só grava quando o controle é solto (`change`).
  form.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    const k = VOLUME_ROWS.find(([id]) => el.name === `vol-${id}`)?.[0];
    if (!k) return;
    volumes = { ...volumes, [k]: Number(el.value) };
    el.setAttribute('aria-valuetext', `${volumes[k]}%`);
    el.parentElement!.querySelector('output')!.textContent = `${volumes[k]}%`;
    sfx.unlock();
    sfx.setVolumes(volumes);
  });
  form.addEventListener('change', (e) => {
    const control = e.target as HTMLInputElement;
    if (control.type === 'range') {
      store.set('volume', volumeText(volumes));
      // Um toque curto no volume novo dos efeitos, para ouvir onde ficou.
      if (control.name === 'vol-sfx') sfx.rotate();
      return;
    }
    const safeWas = a11y.safe;
    const text = (form.querySelector('input[name="text"]:checked') as HTMLInputElement | null)?.value;
    a11y.text = text === 's' || text === 'l' ? text : 'm';
    a11y.safe = (form.querySelector('input[name="safe"]') as HTMLInputElement).checked;
    a11y.calm = (form.querySelector('input[name="calm"]') as HTMLInputElement).checked;
    store.set('a11y-text', a11y.text);
    store.set('a11y-safe', a11y.safe ? '1' : '0');
    store.set('a11y-calm', a11y.calm ? '1' : '0');
    a11y.minimal = (form.querySelector('input[name="minimal"]') as HTMLInputElement).checked;
    store.set('minimal', a11y.minimal ? '1' : '0');
    a11y.questTrace = (form.querySelector('input[name="questtrace"]') as HTMLInputElement).checked;
    store.set('quest-trace', a11y.questTrace ? '1' : '0');
    followOn = (form.querySelector('input[name="follow"]') as HTMLInputElement).checked;
    store.set('follow', followOn ? '1' : '0');
    const viva = vivaPreference(control);
    if (viva !== null) store.set('viva', viva);
    const maquete = (form.querySelector('input[name="maquete"]') as HTMLInputElement).checked;
    if (maquete !== maqueteOn) {
      const hadBase = miniParts().includes('base');
      maqueteOn = maquete;
      store.set('maquete', maquete ? '1' : '0');
      world.setMiniatura(miniParts());
      if (!hadBase && miniParts().includes('base')) frameMaquete(false);
      else if (hadBase && !miniParts().includes('base')) unframeMaquete();
    }
    applyA11y();
    // Só duas opções mudam o que o mapa desenha: as cores seguras (o tema) e a Paisagem viva (os estágios). As outras são da
    // interface e da câmera; refazer o tema e o tabuleiro a cada caixa marcada parava o jogo meio segundo com 60 peças.
    if (a11y.safe !== safeWas) {
      world.vivaOn = vivaWanted(mode);
      const s = shownTheme();
      world.setTheme(s, game.board);
      hud.applyTheme(s);
      hud.renderQuests(game.board.quests, s);
      minimap.rebuild(game.board.list, s.terrainColors, game.board.ports);
    } else world.setViva(vivaWanted(mode), game.board);
  });
  form.querySelector('[data-viva-default]')?.addEventListener('click', () => {
    store.set('viva', null);
    const active = vivaWanted(mode);
    form.querySelector<HTMLInputElement>('input[name="viva"]')!.checked = active;
    world.setViva(active, game.board);
    hud.say('Paisagem viva segue o padrão de cada modo.');
  });
  form.querySelector('button:not([data-viva-default])')!.addEventListener('click', () => hud.hideModal());
}
let rulesTheme: Theme = theme;
let game: Game;
let moves: LiveMove[] = [];
/** Pontuação, grupos e marcas de cada jogada, para o gráfico do fim da partida. */
let turns: TurnNote[] = [];
/** Mercados e portos já colocados (Estrada Real). Recalcula na jogada, não a cada quadro. */
let tradeMarks: RouteMark[] = [];
/** Rota que a peça da vez renderia na casa do fantasma. */
let routePeek: RouteHit[] = [];
let freightPeek = '';
let scorePeek: number | null = null;
/** De onde vêm os pontos da jogada do fantasma: bordas que encaixam, encaixe perfeito e interações (zerado na Terra contínua, que não conta bordas). */
let sourcePeek = { matches: 0, perfect: false, synergies: 0 };
/** O que a jogada do fantasma faz à pilha e às missões (" · cumpre missão · +6 peças", " · perde missão"); vazio sem nada disso. */
let gainPeek = '';
/** Águas que descem: o que a água da peça do fantasma rende ("água +8", "chega ao mar", "água parada"); vazio sem água. */
let waterPeek = '';
/** Terra contínua: a etiqueta do fantasma leva só o total da jogada e, se ela fecha uma mancha, " · fecha" (o resto o fantasma mostra na paisagem); vazio nos outros modos. */
let terraPeek = '';
/** "Onde encaixa": as melhores casas da peça atual. Valem só para a jogada e o giro em que foram pedidas. */
let hints: { q: number; r: number; rot: number; points: number; tiles: number }[] | null = null;
/** A conta do "Onde encaixa" em andamento (O9): anda alguns ms por quadro em `stepHints`, para não travar o quadro com o mapa grande. */
let hintJob: ReturnType<Game['rankMovesJob']> | null = null;
const HINT_BUDGET_MS = 8;
let hintsKey = '';
/** O "Onde encaixa" foi usado nesta partida do Desafio do dia: o texto de compartilhar avisa (J4.3). A chave `hinted` guarda a semente, para valer depois de recarregar. */
let hinted = false;
/** O histórico de marcas do modo antes desta partida (J4.2, ver `settleEnd`); null enquanto ela não acabou. */
let marksBefore: { prev: Marks | undefined } | null = null;
const hintsKeyNow = () => `${moves.length}:${game.board.list.length}:${game.rot}:${game.stack}:${game.seed}`;
/** As peças que a sugestão devolve (R6: a ordem as conta, então a etiqueta as mostra). */
const hintTiles = (n: number) => n > 0 ? ` · +${n} peça${n > 1 ? 's' : ''}` : '';
function clearHints() {
  if (!hints && !hintJob) return;
  hints = null;
  hintJob = null;
  document.getElementById('btn-hints')!.setAttribute('aria-pressed', 'false');
}
/** Anda a conta por até `HINT_BUDGET_MS`. Mapa pequeno acaba na primeira chamada, a do próprio clique. */
function stepHints() {
  if (!hintJob) return;
  const t0 = performance.now();
  while (!hintJob.step(2)) if (performance.now() - t0 >= HINT_BUDGET_MS) return;
  hints = hintJob.moves;
  hintJob = null;
  if (!hints.length) {
    clearHints();
    return;
  }
  if (mode.daily && !hinted && !special) {
    hinted = true;
    store.set('hinted', String(game.seed));
  }
  // Sugestão fora da janela ou debaixo de um cartão não aparecia (a etiqueta some): a câmera se ajeita para mostrar as três.
  revealCells(hints);
}
/**
 * A partida da IA na mesma semente (R12): começa quando o placar final abre e anda alguns ms por quadro, como o "Onde
 * encaixa". `rivalKey` diz de qual partida ela é: reabrir o placar não refaz a conta.
 */
let rival: ReturnType<typeof rivalJob> | null = null;
let rivalKey = '';
let rivalDone = false;
function startRival() {
  const key = `${game.seed}:${JSON.stringify(game.rules)}:${game.specials.join(',')}`;
  if (key === rivalKey) return;
  rivalKey = key;
  rivalDone = false;
  rival = special || !rivalFits(game.rules) ? null : rivalJob(game.seed, game.rules, game.specials);
}
const rivalText = () => rival && rivalDone ? rivalLine(rival, { score: game.board.score, tiles: game.placedCount }) : '';
function stepRival() {
  if (!rival || rivalDone) return;
  const t0 = performance.now();
  while (!rival.step(4)) if (performance.now() - t0 >= HINT_BUDGET_MS) return;
  rivalDone = true;
  const el = hud.modalBody.querySelector<HTMLElement>('[data-rival]');
  if (el) {
    el.textContent = rivalText();
    el.hidden = false;
  }
}
function toggleHints() {
  const btn = document.getElementById('btn-hints')!;
  if (hints || hintJob || !game.current || isOver() || hud.modalOpen || capture.stage !== 'play') {
    hints = null;
    hintJob = null;
  } else {
    hintJob = game.rankMovesJob(3);
    hintsKey = hintsKeyNow();
    stepHints();
  }
  btn.setAttribute('aria-pressed', String(!!(hints || hintJob)));
}
/**
 * Traz casas para a parte livre da tela: o menor deslocamento da vista e, só se faltar, um pouco de
 * afastamento (o mesmo `frameBoard` do enquadramento, a partir de onde a câmera está). Com tudo à vista, nada muda.
 */
function revealCells(cells: readonly { q: number; r: number }[], maxGrow?: number, around: readonly { q: number; r: number }[] = []) {
  const pts: THREE.Vector3[] = [];
  // `around`: casas de que basta ver o miolo.
  for (const { q, r } of around) {
    const c = hexToWorld(q, r);
    pts.push(new THREE.Vector3(c.x, world.heightOf(q, r) + 0.4, c.z));
  }
  for (const { q, r } of cells) {
    const c = hexToWorld(q, r), y = world.heightOf(q, r);
    // O miolo da casa e um ponto acima dela, onde fica a etiqueta.
    pts.push(new THREE.Vector3(c.x, y + 0.4, c.z), new THREE.Vector3(c.x, y + 1.3, c.z));
    for (let i = 0; i < 6; i++) pts.push(new THREE.Vector3(c.x + HEX_R * 0.7 * Math.cos(i * Math.PI / 3), y + 0.4, c.z + HEX_R * 0.7 * Math.sin(i * Math.PI / 3)));
  }
  return frameBoard(world.rig, world.camera, pts, undefined, maxGrow);
}
/** A câmera acompanha a ilha (opção em Aa, ligada por padrão; `?segue=0` ou `?segue=1` força). */
let followOn = params.has('segue') ? params.get('segue') !== '0' : followWanted(store.get('follow'));
/** Quando quem joga mexeu na câmera pela última vez (`rig.manual` mudou): a trégua conta daqui. */
let manualAt = -Infinity;
let manualSeen = 0;
/** Anota a hora do último gesto de câmera. A cada quadro e antes de decidir se a câmera acompanha (o clique pode chegar antes do quadro seguinte ao gesto). */
function noteManual(now: number) {
  if (world.rig.manual === manualSeen) return;
  manualSeen = world.rig.manual;
  manualAt = now;
}
/**
 * Depois da jogada, a câmera desliza o mínimo (sem afastar) para a peça que assentou e as casas vazias
 * em volta dela ficarem na parte livre da tela. Com tudo à vista, nada muda.
 */
function followPlaced(p: { q: number; r: number }) {
  noteManual(performance.now());
  if (!followNow(followOn, performance.now(), manualAt, capture.stage !== 'play' || capture.take !== null || params.has('demo'))) {
    followLast = 'tregua';
    return;
  }
  const open = DIRS.map(([dq, dr]) => ({ q: p.q + dq, r: p.r + dr })).filter((c) => game.board.frontier.has(hkey(c.q, c.r)));
  const before = world.rig.goal.clone();
  // De perto a peça e as vizinhas não cabem todas: aí vale só a peça (as vizinhas não podem tirá-la da vista).
  if (revealCells([p], 1, open) > 0) {
    world.rig.goal.copy(before);
    revealCells([p], 1);
  }
  followLast = before.distanceToSquared(world.rig.goal) > 1e-8 ? 'moveu' : 'parada';
}
// Depuração (J2.4): avisos pedidos, mostrados, à vista e na fila, as linhas do cartão que espera o clique e os textos na ordem.
dbg.__toasts = (text, kind) => {
  // Com um texto, pede um aviso de teste (`kind` 'notice' = o cartão que espera o clique).
  if (text) kind === 'notice' ? hud.notice(text) : hud.toast(text, kind === 'good' || kind === 'bad' ? kind : '');
  return hud.toastStats();
};
// Depuração: a opção, os gestos contados e há quanto tempo foi o último (ms; Infinity = nenhum), e se a última jogada moveu a câmera.
let followLast: 'moveu' | 'parada' | 'tregua' | null = null;
dbg.__follow = () => ({ on: followOn, manual: world.rig.manual, since: performance.now() - manualAt, last: followLast });
/** Área em que a etiqueta de uma sugestão aparece inteira (px a tirar de cada lado da janela) e a área, mais para dentro, em que a seta dela fica. */
const HINT_FREE = { l: 8, t: 64, r: 96, b: 8 };
const HINT_PAD = { l: 64, t: 92, r: 64, b: 30 };
const HINT_EDGE_ID = 310000;
let routePeekAt = '';
let rotSteps = 0;
let hover: { q: number; r: number } | null = null;
let scoutPending = false;
/** Recorde por modo e tema, com a semente. Entrepostos separa também carta e frete. */
let best = 0;
let bestSeed = 0;
/** O recorde que valia antes da partida que bateu o atual (guardado junto dele): é o que uma partida retomada precisa para não competir consigo mesma. */
let bestPrev = 0;
let bestPrevSeed = 0;
function bestKey(id: ModeId = mode.id, themeId = rulesTheme.id, voyage: Voyage = voyageSettings) {
  const base = `best.${id}.${themeId}`;
  return id === 'entrepostos' ? `${base}.${voyage.layout}.${voyage.freight}` : base;
}
function loadBest() {
  // Valor salvo corrompido: começa sem recorde.
  const rec = parseBest(store.get(bestKey()));
  best = rec?.score ?? 0;
  bestSeed = rec?.seed ?? 0;
  bestPrev = rec?.prev ?? 0;
  bestPrevSeed = rec?.prevSeed ?? 0;
}
/** Guarda o recorde se a partida passou dele (partidas de teste, `special`, não gravam). Também roda no fim, para o preenchimento automático. */
function noteBest() {
  if (game.board.score <= best) return;
  best = game.board.score;
  bestSeed = game.seed;
  if (!special) store.set(bestKey(), JSON.stringify({ score: best, seed: bestSeed, prev: bestAtStart, prevSeed: bestSeedAtStart }));
}
/** `?bench`: tabuleiro fixo (semente e peças) e tempo por nível, para as medições serem comparáveis. */
const BENCH_SEED = 7;
const BENCH_TILES = 60;
/** `?bench=grande`: o mapa grande (1.000 peças) na Alta e no Ultra, o caso que a matriz de 61 peças não mede. */
const BENCH_BIG_TILES = 1000;
const BENCH_SECONDS = 15;
/**
 * O que o `?bench` mede, passo a passo: `?bench` (ou `tudo`) = o Clássico na Alta de referência e depois o Relevo em Baixa, Média, Alta e
 * Ultra; `?bench=classico` e `?bench=relevo` = os quatro níveis de um modo só. A prévia publicada usa `#bench`.
 */
const BENCH_LEVELS: Quality[] = ['low', 'medium', 'high', 'ultra'];
const benchPlan = (what: string | null): { mode: string; level: Quality; tiles: number }[] =>
  what === 'grande'
    ? (['high', 'ultra'] as const).map((level) => ({ mode: 'classico', level, tiles: BENCH_BIG_TILES }))
    : (what === 'classico' || what === 'relevo' ? BENCH_LEVELS.map((level) => ({ mode: what, level })) : [{ mode: 'classico', level: 'high' as Quality }, ...BENCH_LEVELS.map((level) => ({ mode: 'relevo', level }))]).map((p) => ({ ...p, tiles: BENCH_TILES }));
// O seletor em tempo real vai até o Ultra. O Cinema só existe na foto e no vídeo; para medir o Cinema ao
// vivo, `?quality=cinema` vale junto de um gancho de depuração (debug, perf, stress, auto ou demo).
const QUALITIES: QualityMode[] = ['auto', 'ultra', 'high', 'medium', 'low'];
/** Parâmetro numérico da URL: o número dentro da faixa (cortado nas pontas), ou nada se não for um número. */
function numQ(name: string, min: number, max: number): number | undefined {
  const raw = params.get(name);
  if (raw === null || raw.trim() === '') return undefined;
  const v = Number(raw);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : undefined;
}
const pickQ = (v: string | null) => (v && (QUALITIES as string[]).includes(v) ? (v as QualityMode) : v === 'cinema' ? 'ultra' : null);
const urlQuality = params.get('quality');
const debugCinema = urlQuality === 'cinema' && ['debug', 'perf', 'stress', 'auto', 'demo'].some((k) => params.has(k));
let qualityMode: QualityMode = debugCinema ? 'cinema' : pickQ(urlQuality) ?? pickQ(store.get('quality')) ?? 'auto';
let gameOverShown = false;
/** Partida sem fim (Zen) encerrada por quem joga (J4.4): vale como acabada até a próxima partida ou o desfazer. */
let ended = false;
const isOver = () => game.over || ended;
/** O placar final já abriu nesta partida (o botão "Placar final" só aparece depois dele). */
let overSeen = false;
let overTimer = 0;
let bestAtStart = 0;
let bestSeedAtStart = 0;
let recordCheered = false;
const special = bloomTour || params.has('stress') || params.has('auto') || params.has('demo') || params.has('bench');
const tutorial = new Tutorial(store);
tutorial.enabled = !special;
/** Pede a dica com o texto do tema e das regras da partida (`tipText`); `ev` é o que a jogada trouxe. */
function offerTip(id: TipId, ev?: TipEvent, sticky = false) {
  const t = tipText(id, theme, game.rules, ev);
  tutorial.offer(id, t.title, t.html, sticky);
}
/**
 * A dica que fala de um cartão do HUD (pilha, missões, placar) aparece ao lado dele, com uma ponta
 * (J3.2). Em tela estreita, ou se não couber, fica no lugar de sempre: embaixo no meio.
 */
function placeTip(anchor: TipAnchor | null) {
  const el = document.getElementById('tip')!;
  el.classList.remove('anchored');
  delete el.dataset.side;
  if (!anchor || innerWidth <= 720) return;
  const target = anchor === 'pilha' ? document.querySelector('.stack-count') : anchor === 'missao' ? document.getElementById('quests') : document.querySelector('.score-block');
  const b = target?.getBoundingClientRect();
  if (!b) return;
  // Na pilha, a dica fica à esquerda da pilha inteira (a "próxima" fica à esquerda do contador).
  const left = anchor === 'pilha' ? document.querySelector('.stack')?.getBoundingClientRect().left ?? b.left : b.left;
  const spot = tipSpot(anchor, { l: left, t: b.top, r: b.right, b: b.bottom }, innerWidth, innerHeight, el.offsetWidth, el.offsetHeight);
  if (!spot) return;
  el.style.setProperty('--tx', `${Math.round(spot.x)}px`);
  el.style.setProperty('--ty', `${Math.round(spot.y)}px`);
  el.style.setProperty('--tc', `${Math.round(spot.caret)}px`);
  el.dataset.side = spot.side;
  el.classList.add('anchored');
}
tutorial.onShow = placeTip;
/**
 * As três jogadas guiadas da primeira partida (J3.1, `src/ui/guide.ts`): um cartão por jogada, no
 * lugar da dica `inicio`. null fora dela. Enquanto o cartão está na tela, as dicas esperam.
 */
let guide: Guide | null = null;
let guideTimer = 0;
const guideEl = document.getElementById('guide')!;
const visitBtn = document.createElement('button');
visitBtn.className = 'bloom-link';
visitBtn.textContent = 'Experimentar a floração';
visitBtn.addEventListener('click', () => visitBloom(true));
guideEl.append(visitBtn);
function renderGuide() {
  const card = guide?.card ?? null;
  guideEl.hidden = !card;
  const mark = guide?.mark ?? null;
  for (const id of ['rot-left', 'rot-right']) document.getElementById(id)!.classList.toggle('nudge', mark === 'giro');
  if (!guide || !card) return;
  visitBtn.hidden = special || !bloomLink || guide.step !== 0;
  guideEl.classList.toggle('bloom', guide.bloom);
  guideEl.querySelector('small')!.textContent = (guide.bloom ? 'Floração · prática sem salvar · ' : '') + (guide.active ? `${guide.step + 1} de ${guide.length}` : guide.bloom ? 'Concluída' : '');
  guideEl.querySelector('b')!.textContent = card.title;
  guideEl.querySelector('p')!.innerHTML = card.html;
  guideEl.querySelector('button')!.textContent = guide.bloom ? 'Voltar ao jogo' : guide.active ? 'Pular' : 'Entendi';
}
function endGuide() {
  clearTimeout(guideTimer);
  guide = null;
  renderGuide();
}
/** A guia já foi vista (uma jogada basta): não volta, e a dica `inicio`, que diz o mesmo, conta como vista. */
function guideSeen() {
  store.set('guide', '1');
  tutorial.markSeen('inicio');
}
guideEl.querySelector('button')!.addEventListener('click', () => {
  if (bloomTour) return visitBloom(false);
  if (guide?.active) {
    guide.skip();
    guideSeen();
  }
  endGuide();
});
/** A casa do anel da primeira jogada guiada: a que mais rende com a peça como está (sem pedir giro). */
let guideCell: { q: number; r: number } | null = null;
let guideCellKey = '';
function guideTarget() {
  if (guide?.bloom && guide.step === 0) return BLOOM;
  const key = `${game.seed}:${game.board.list.length}:${game.rot}`;
  if (key === guideCellKey) return guideCell;
  guideCellKey = key;
  let best: { q: number; r: number; points: number } | null = null;
  for (const k of game.board.frontier) {
    const [q, r] = unkey(k);
    const res = game.preview(q, r);
    if (res && (!best || res.points > best.points || (res.points === best.points && (q < best.q || (q === best.q && r < best.r))))) best = { q, r, points: res.points };
  }
  // Nenhuma casa serve sem girar: fica a melhor de todas (a etiqueta dela pede o giro).
  return (guideCell = best ?? game.rankMoves(1)[0] ?? null);
}
addEventListener('resize', () => placeTip(tutorial.anchor));
dbg.__tips = () => ({ ...tutorial.state, seen: tutorial.seenIds, log: tutorial.log });
const progress = new Progress(store, THEMES.map((t) => t.id));
/** Continua a mesma no desfazer e no replay do save. */
let sessionId: string;
// ?specials=station.watermill.lighthouse (ou all) põe peças especiais na partida sem liberá-las (capturas).
const forcedSpecials: SpecialKind[] | null = params.has('specials') ? (params.get('specials') === 'all' ? [...SPECIAL_KINDS] : SPECIAL_KINDS.filter((k) => params.get('specials')!.split('.').includes(k))) : null;

// Regras: padrão ← tema ← modo (`gameRules`, src/ui/save.ts: o mesmo que o teste dos saves usa).
const rulesFor = (t: Theme, seed: number, m: Mode = mode, voyage: Voyage = voyageSettings): Rules => gameRules(t, seed, m, voyage);
/** Nome do modo no HUD; no desafio do dia, com a regra do dia. */
const modeLabel = () => (mode.daily ? `${mode.name} · ${dailyRule(game.seed).name}` : mode.name);
// A prévia publicada (`VITE_PREVIEW=relevo npm run build`) não recebe parâmetros de URL: abre no Clássico (as Encostas valem em todos os modos).
// A prévia recebe o modo por #hash; a query, quando existe, vence o hash.
const hashParams = new URLSearchParams(location.hash.slice(1));
const hashMode = MODES.find((m) => m.id === hashParams.get('mode'));
const linkedMode = params.get('mode') ?? hashMode?.id;
const linkedChart = chartId(params.get('layout') ?? hashParams.get('layout'));
const linkedFreight = freightId(params.get('freight') ?? hashParams.get('freight'));
let mode: Mode = modeById(linkedMode ?? store.get('mode'));
let voyageSettings: Voyage = DEFAULT_VOYAGE;
let undone = 0;
const ERA_NAMES = ['Aldeia', 'Vila', 'Burgo', 'Cidade'];
const eraName = (i: number) => (theme.eras ?? ERA_NAMES)[i] ?? ERA_NAMES[ERA_NAMES.length - 1];
const SITE_LABEL: Record<SiteKind, { name: string; icon: string }> = {
  ruin: { name: 'Ruína', icon: '⌂' },
  treasure: { name: 'Tesouro', icon: '◆' },
  relic: { name: 'Relíquia', icon: '✦' },
  lookout: { name: 'Mirante', icon: '◉' },
};

const siteReward = (kind: SiteKind) => {
  const r = SITE_REWARD[kind];
  return [r.points ? `+${r.points} pontos` : '', r.tiles ? `+${r.tiles} peça${r.tiles > 1 ? 's' : ''}` : '', kind === 'lookout' ? `próximas peças à vista por ${LOOKOUT_MOVES} jogadas` : ''].filter(Boolean).join(' · ');
};

// ------------------------------------------------------------------ partida

/**
 * Começa uma partida; com `replay`, refaz as jogadas salvas. Devolve false (sem mexer
 * na tela) se o replay não reproduz a partida salva, por exemplo depois de uma
 * atualização do gerador de peças.
 */
const synTimers: number[] = [];

function newGame(seed = mode.daily ? dailySeed() : 1 + Math.floor(Math.random() * 1e9), replay: readonly MoveRec[] = [], expectScore?: number, undos = 0, specials?: readonly SpecialKind[], resumeId?: string, undoing = false): boolean {
  // Peças especiais: as liberadas entram em toda partida nova, menos no Desafio do dia (igual para todos).
  const g = new Game(seed, rulesFor(rulesTheme, seed), specials ?? forcedSpecials ?? (mode.daily ? [] : progress.unlocked));
  // O replay corre numa partida à parte e só vira a partida do jogo se bater inteiro: um save que não entra (ou um desfazer
  // que não fecha) deixa a partida de antes como estava, sem trocar `game` pela metade de outra.
  const notes: TurnNote[] = [];
  if (replayGame(g, replay, (res, at) => notes.push(turnNote(res, at.board.score, at.board.largestGroups()))) !== replay.length) return false;
  if (expectScore !== undefined && g.board.score !== expectScore) return false;
  // A gravação vale para uma partida só (desfazer refaz a partida pelo replay).
  if (capture.take) capture.stopTake('A gravação terminou aqui: o vídeo não acompanha o desfazer nem uma partida nova.');
  clearTimeout(overTimer);
  for (const t of synTimers.splice(0)) clearTimeout(t);
  game = g;
  sessionId = resumeId ?? newSessionId();
  // Os níveis de altura (relevo) saem só da semente: o mundo os lê daqui até a próxima partida.
  world.reliefSeed = seed;
  // Modo Relevo: a altura é da peça (perfil sorteado com ela), não da casa.
  world.setPieceRelief(game.rules.relief);
  world.vivaOn = vivaWanted(mode);
  undone = undos;
  moves = replay.map((m) => [...m]);
  clearHints();
  turns = notes;
  rotSteps = 0;
  hover = null;
  gameOverShown = false;
  overSeen = false;
  ended = false;
  loadBest();
  // Partida retomada do save: se o recorde guardado é desta mesma partida (mesma semente, e ela já chegou a ele),
  // o que vale para a linha do placar e para o "Novo recorde!" é o recorde de antes dela.
  const own = ownBest(parseBest(store.get(bestKey())), seed, replay.length > 0, turns.reduce((m, t) => Math.max(m, t.score), 0));
  bestAtStart = own ? bestPrev : best;
  bestSeedAtStart = own ? bestPrevSeed : bestSeed;
  recordCheered = bestAtStart > 0 && game.board.score > bestAtStart;
  hud.hint.style.opacity = moves.length >= hintMoves() ? '0' : '';
  world.dropGhost();
  if (undoing) world.undoTo(game.board);
  else world.setTheme(shownTheme(), game.board);
  world.setMonuments(progress.monuments);
  sfx.setStyle(theme.music, game.board.era);
  sfx.setThemeAmbience(theme.ambience);
  sfx.setFlockKit(theme.migration?.kit);
  hud.applyTheme(shownTheme());
  showCrest();
  hud.renderQuests(game.board.quests, shownTheme());
  refreshTradeMarks();
  minimap.rebuild(game.board.list, shownTheme().terrainColors, game.board.ports);
  // Partida nova: o batedor mostra para onde fica o sítio mais perto (quando a ajuda fechar).
  scoutPending = !replay.length && !game.rules.riverTrade;
  // Partida nova de verdade (não o replay do desfazer ou do save): as dicas recomeçam, e na primeira
  // de todas as três jogadas guiadas tomam o lugar da dica do primeiro lance.
  if (!replay.length && !undos) {
    hinted = false;
    store.set('hinted', null);
    marksBefore = null;
    tutorial.fresh();
    clearTimeout(guideTimer);
    guide = !game.rules.riverTrade && guideWanted(store.get('guide'), tutorial.has('inicio'), tutorial.enabled) ? new Guide(game.rules.matchPoints, coarsePointer, mode.id) : null;
    renderGuide();
    if (!guide && !game.rules.riverTrade) offerTip('inicio', undefined, true);
    // O cartão do modo, na primeira vez que ele abre (J3.4).
    const card = modeTip(mode.id);
    if (card) offerTip(card, mode.daily ? { daily: dailyRule(game.seed) } : undefined, true);
  }
  // Partida retomada (save ou desfazer): a marca do "Onde encaixa" volta do que foi guardado.
  else hinted ||= store.get('hinted') === String(seed);
  refreshHud(true);
  frameCamera(true);
  persist();
  if (game.over) scheduleGameOver();
  return true;
}

/**
 * Partida guardada que um link de outra partida deixou de lado ao abrir (`start`). Enquanto ela está aqui o `persist` não grava
 * por cima: ela só sai do armazenamento quando quem joga escolhe a partida do link, no cartão (`askLinked`) ou pondo a primeira
 * peça nela. Antes, abrir um link compartilhado apagava a partida em andamento sem perguntar.
 */
let heldSave: Save | null = null;
let heldHinted: string | null = null;
/** Com menos peças que isto a partida em andamento não merece pergunta nem aviso ao ser trocada. */
const KEEP_MOVES = 3;

function persist() {
  if (special) return;
  if (heldSave) {
    if (!moves.length) return;
    heldSave = null;
  }
  if (isOver()) store.set('save', null);
  else store.set('save', JSON.stringify(snapshot()));
}

function snapshot(): Save {
  return { v: SAVE_VERSION, sessionId, seed: game.seed, rulesId: rulesTheme.id, mode: mode.id, moves, undone, score: game.board.score, specials: [...game.specials], ...(game.rules.riverTrade ? { voyage: voyageSettings } : {}) };
}

function readSave(): Save | null {
  const { save, old } = parseSave(store.get('save'));
  if (!save) store.set('save', null);
  if (old) hud.toast('A partida salva vem de uma versão anterior do jogo e foi descartada.');
  return save;
}

/** Nova partida pedida pelo jogador: confirma se há uma partida em andamento. */
function newGameWarning() {
  return !isOver() && moves.length >= KEEP_MOVES ? `<p class="muted">A partida atual (${moves.length} peças, ${game.board.score.toLocaleString('pt-BR')} pontos) será descartada.</p>` : '';
}

function requestNewGame() {
  if (bloomTour) {
    hud.showModal(`<h2 id="modal-title">Floração</h2><p>Esta paisagem é para praticar. Sua partida continua guardada.</p><div class="row"><button data-act="bloom-back">Voltar ao jogo</button><button data-act="bloom-reset">Recomeçar a prática</button><button class="secondary" data-act="close">Continuar aqui</button></div>`);
    return;
  }
  const card = (m: Mode) =>
    `<button class="mode-card" type="button" data-act="mode" data-mode="${m.id}" aria-current="${m.id === mode.id}"><strong>${m.name}</strong><span>${m.tagline}</span>${m.daily && !special ? dailyNote() : ''}</button>`;
  // D4: na frente, só o Clássico, o Zen e o Desafio do dia; os outros abrem em "Variações" (aberta quando a partida é de uma delas).
  const variations = MODES.filter((m) => m.variation);
  const cards =
    MODES.filter((m) => !m.variation).map(card).join('') +
    (variations.length ? `<details class="mode-variations"${mode.variation ? ' open' : ''}><summary>Variações <span>${variations.length} modos com outras regras</span></summary>${variations.map(card).join('')}</details>` : '');
  hud.showModal(`
    <h2 id="modal-title">Nova partida</h2>
    <p>Escolha o modo. O tema continua: ${theme.name}.</p>
    <div class="modes">${cards}</div>
    ${special || !bloomLink ? '' : '<button class="secondary" data-act="bloom">Floração · 8 jogadas sem alterar sua partida</button>'}
    ${newGameWarning()}
    <div class="row">
      <button class="secondary" type="button" data-act="close">Continuar jogando</button>
      ${special ? '' : '<button class="secondary" type="button" data-act="link" data-close="1">Copiar o link desta partida</button>'}
      ${canEnd() ? '<button class="secondary" type="button" data-act="end">Encerrar e ver o resumo</button>' : ''}
    </div>`);
}

function showFreight(editing: boolean) {
  if (editing && (!game.rules.riverTrade || moves.length || game.over)) return;
  hud.showModal(freightDialog(mode.id === 'entrepostos' ? voyageSettings : DEFAULT_VOYAGE, editing, editing ? '' : newGameWarning()));
}

function startFresh(m: Mode = mode, voyage: Voyage = DEFAULT_VOYAGE) {
  commitProgress();
  mode = m;
  voyageSettings = voyage;
  store.set('mode', m.id);
  rulesTheme = theme;
  newGame();
  if (m.daily) announceDaily();
  else if (m.id !== 'entrepostos') hud.toast(`Nova partida · ${m.name} · ${theme.name}`);
}

/** A regra do dia, no começo do Desafio do dia. */
function announceDaily() {
  const r = dailyRule(game.seed);
  hud.toast(`Desafio do dia ${game.seed} · ${r.name}: ${r.desc}`, 'good');
}

/** Desfaz a última jogada: refaz a partida pelo replay sem ela (o mesmo caminho do save). */
function undo() {
  if (bloomTour && moves.length <= BLOOM.start.length) return;
  const left = mode.undos - undone;
  if (left <= 0 || !moves.length || hud.modalOpen) return;
  const keep = moves.slice(0, -1);
  // A partida é refeita pelo replay, e o `newGame` reenquadra a ilha: quem desfaz continua olhando para onde estava.
  const rig = world.rig;
  const cam = { goal: rig.goal.clone(), dist: rig.goalDist };
  // O recorde de antes da partida também é o mesmo: a jogada desfeita pode ter sido a que o bateu.
  const before = bestAtStart, beforeSeed = bestSeedAtStart;
  if (!newGame(game.seed, keep, undefined, undone + 1, game.specials, sessionId, true)) return;
  if (bloomTour) {
    guide = new Guide(game.rules.matchPoints, false, mode.id, true);
    guide.step = moves.length - BLOOM.start.length;
    renderGuide();
  } else if (guide?.active) {
    guide.undone();
    renderGuide();
  } else if (guide) endGuide();
  rig.goal.copy(cam.goal);
  rig.target.copy(cam.goal);
  rig.dist = rig.goalDist = cam.dist;
  bestAtStart = before;
  bestSeedAtStart = beforeSeed;
  // Se o recorde guardado veio da jogada desfeita, ele volta ao que a partida ainda sustenta (ou ao de antes dela):
  // sem isto, pôr uma peça, bater o recorde e desfazer deixava o recorde num placar que não existe mais.
  const back = special ? undefined : bestAfterUndo(parseBest(store.get(bestKey())), game.seed, game.board.score, before, beforeSeed);
  if (back !== undefined) {
    store.set(bestKey(), back && JSON.stringify(back));
    loadBest();
  }
  recordCheered = bestAtStart > 0 && game.board.score > bestAtStart;
  refreshHud(true);
  sfx.undo();
  hud.toast(left - 1 > 0 && left - 1 < 99 ? `Jogada desfeita · restam ${left - 1}` : 'Jogada desfeita');
}

/** Até onde o enquadramento afasta a câmera em retrato: a ilha larga não cabia na largura com o teto de 46. */
const NARROW_MAX_DIST = 64;

/** Até quanto o enquadramento em retrato gira a câmera a partir do giro inicial: a luz de diorama fica a 105° dele, e até 60° o sol segue de lado. */
const NARROW_TURN = Math.PI / 3;

/**
 * Em retrato, a ilha comprida deitada na largura ficava pequena e com a tela vazia em cima e embaixo:
 * gira a câmera (até `NARROW_TURN` do giro inicial) para o lado comprido ficar na altura da tela. Só
 * gira se a ilha couber pelo menos 12% maior; quem já girou para longe do início fica com o seu giro.
 */
function turnLongAxis(tiles: readonly { q: number; r: number }[], aspect: number) {
  const rig = world.rig;
  const off = Math.atan2(Math.sin(rig.goalYaw - START_YAW), Math.cos(rig.goalYaw - START_YAW));
  if (Math.abs(off) > NARROW_TURN + 1e-3 || tiles.length < 4) return;
  const pts = tiles.map(({ q, r }) => hexToWorld(q, r));
  // Largura e fundo da ilha vistos de um giro; o fundo encolhe pela inclinação da câmera de longe.
  const need = (yaw: number) => {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let w0 = Infinity, w1 = -Infinity, d0 = Infinity, d1 = -Infinity;
    for (const p of pts) {
      const across = p.x * fz - p.z * fx, along = p.x * fx + p.z * fz;
      w0 = Math.min(w0, across); w1 = Math.max(w1, across); d0 = Math.min(d0, along); d1 = Math.max(d1, along);
    }
    return Math.max(w1 - w0 + 2 * HEX_R, (d1 - d0 + 2 * HEX_R) * Math.sin(rig.basePitch(rig.maxDist)) * aspect * 1.25);
  };
  const now = need(rig.goalYaw);
  let best = rig.goalYaw, bestNeed = now;
  for (let d = -NARROW_TURN; d <= NARROW_TURN + 1e-6; d += Math.PI / 36) {
    const n = need(START_YAW + d);
    if (n < bestNeed) { best = START_YAW + d; bestNeed = n; }
  }
  if (bestNeed < now * 0.88) rig.goalYaw = rig.goalYaw + Math.atan2(Math.sin(best - rig.goalYaw), Math.cos(best - rig.goalYaw));
}

function frameCamera(instant: boolean) {
  const b = game.board;
  const landmarks = b.ports.length ? [...b.list, ...b.ports] : b.list;
  let cx = 0, cz = 0, maxR = 2;
  for (const p of landmarks) {
    const { x, z } = hexToWorld(p.q, p.r);
    cx += x;
    cz += z;
  }
  cx /= landmarks.length;
  cz /= landmarks.length;
  for (const p of landmarks) {
    const { x, z } = hexToWorld(p.q, p.r);
    maxR = Math.max(maxR, Math.hypot(x - cx, z - cz));
  }
  world.rig.goal.set(cx, 0, cz);
  // Em retrato (celular) a largura é o limite: afasta a câmera proporcionalmente.
  const aspect = Math.min(1.4, Math.max(0.45, window.innerWidth / Math.max(1, window.innerHeight)));
  const narrow = Math.max(1, 1.25 / aspect);
  world.rig.goalDist = THREE.MathUtils.clamp((maxR * (b.ports.length ? 2.5 : 2.1) + 5) * narrow, 7, 46);
  // `?enquadra=0` volta à fórmula de antes (capturas antes e depois com o mesmo build).
  const fit = !b.ports.length && params.get('enquadra') !== '0';
  // Em retrato o `frameBoard` acha a distância: parte da fórmula da tela larga e se afasta só até a ilha
  // caber entre os cartões (a fórmula multiplicada pela proporção deixava a ilha pequena e, além do teto
  // de 46, sem caber: o enquadramento a empurrava para o alto da tela).
  if (fit && narrow > 1) {
    world.rig.goalDist = THREE.MathUtils.clamp(maxR * 2.1 + 5, 7, 46);
    turnLongAxis(landmarks, aspect);
  }
  if (fit) {
    // O HUD cobre cantos da tela (pilha, placar, barra): o centro da vista e, se preciso, a distância
    // saem do que está de fato à vista, sem mexer em inclinação, giro nem no zoom de quem joga.
    const seen = new Set<string>();
    const pts: THREE.Vector3[] = [];
    for (const { q, r } of b.list) {
      const c = hexToWorld(q, r), y = world.heightOf(q, r) + 0.4;
      for (let i = 0; i < 6; i++) {
        const x = c.x + HEX_R * Math.cos(i * Math.PI / 3), z = c.z + HEX_R * Math.sin(i * Math.PI / 3);
        const k = `${Math.round(x * 20)},${Math.round(z * 20)}`;
        if (seen.has(k)) continue;
        seen.add(k);
        pts.push(new THREE.Vector3(x, y, z));
      }
    }
    // Na primeira jogada guiada a casa do anel também entra (fica na fronteira, fora das peças, e o
    // cartão da guia, que está na lista do HUD, podia cobri-la na tela baixa).
    const ring = guide?.mark === 'anel' ? guideTarget() : null;
    if (ring) {
      const c = hexToWorld(ring.q, ring.r), y = world.heightOf(ring.q, ring.r) + 0.4;
      for (let i = 0; i < 6; i++) pts.push(new THREE.Vector3(c.x + HEX_R * 0.7 * Math.cos(i * Math.PI / 3), y, c.z + HEX_R * 0.7 * Math.sin(i * Math.PI / 3)));
    }
    if (narrow > 1) {
      frameBoard(world.rig, world.camera, pts, undefined, 1.6 * narrow, NARROW_MAX_DIST, true);
      // Um respiro de 4% além do justo (o `frameBoard` para no primeiro passo em que tudo cabe).
      if (world.rig.goalDist > maxR * 2.1 + 5) world.rig.goalDist = Math.min(NARROW_MAX_DIST, world.rig.goalDist * 1.04);
    } else frameBoard(world.rig, world.camera, pts);
  }
  if (b.ports.length) {
    const marks = landmarks.map(({ q, r }) => {
      const { x, z } = hexToWorld(q, r);
      return new THREE.Vector3(x, world.heightOf(q, r) + 0.25, z);
    });
    frameVoyage(world.rig, world.camera, marks);
  }
  if (instant) {
    world.rig.target.copy(world.rig.goal);
    world.rig.dist = world.rig.goalDist;
    world.rig.yaw = world.rig.goalYaw;
  }
}

// A câmera recuou até a moldura da Maquete (`?mesa=clara`): ao desligar a Maquete ela volta ao enquadramento do tabuleiro. Sem
// isso ficava longe, mostrando o entorno sem a moldura de um ponto que o jogo nunca tinha desenhado (e compilando programa na troca).
let framedForMaquete = false;

/** Abre espaço para a moldura ao entrar na Maquete, com um teto para preservar a escala das peças. */
function frameMaquete(instant: boolean) {
  if (!boardClarity || params.get('enquadra') === '0') return;
  const rig = world.rig;
  // Os ganchos de captura têm prioridade sobre o enquadramento inicial.
  if (numQ('zoom', rig.minDist, rig.maxDist) !== undefined ||
      ['focus', 'coast', 'spring', 'step', 'cordada', 'at', 'fall', 'gallery'].some((key) => params.has(key))) return;
  const base = world.maqueteBounds();
  if (!base) return;
  const rim: THREE.Vector3[] = [];
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    rim.push(new THREE.Vector3(base.x + base.radius * Math.cos(a), base.y, base.z + base.radius * Math.sin(a)));
  }
  framedForMaquete = true;
  frameBoard(rig, world.camera, rim, undefined, 1.45, rig.maxDist, true);
  if (instant) {
    rig.target.copy(rig.goal);
    rig.dist = rig.goalDist;
  }
}

/** Ao desligar a Maquete, devolve a câmera ao enquadramento do tabuleiro como ele está agora (não a uma vista guardada, que ficaria velha). */
function unframeMaquete() {
  if (!framedForMaquete) return;
  framedForMaquete = false;
  frameCamera(false);
}

function focusHarbor(id: number) {
  const port = game.board.ports[id];
  if (!port) return;
  const { x, z } = hexToWorld(port.q, port.r);
  world.rig.goal.set(x, 0, z);
  world.rig.goalDist = Math.max(9, Math.min(15, world.rig.goalDist));
}

function refreshHud(instant = false) {
  voyagePanel.render(game.board.ports, voyageSettings, !moves.length && !game.over, (p) => !!game.board.get(p.q, p.r));
  hud.setScore(game.board.score, bestAtStart, instant);
  hud.setStack(game.stack, game.rules.infinite);
  const b = game.board, es = game.rules.eraScores;
  const nextAt = es[b.era + 1];
  const seasonNow = seasonAt(Math.max(0, b.list.length - 2), game.rules.seasonLock);
  const season = theme.seasonLook?.[seasonNow]?.name ?? SEASON_NAME[seasonNow];
  const showsEra = es.length > 1 && !game.rules.riverTrade;
  // A linha diz só a era (J3.5); a estação e o modo ficam na dica de contexto dela. Sem eras, a linha é o modo.
  const eraLeft = showsEra && nextAt !== undefined ? ` Faltam ${(nextAt - b.score).toLocaleString('pt-BR')} pontos para a próxima era, que traz peças.` : '';
  hud.setEra(
    showsEra ? `Era ${['I', 'II', 'III', 'IV', 'V', 'VI'][b.era] ?? b.era + 1} · ${eraName(b.era)}` : modeLabel(),
    !showsEra || nextAt === undefined ? null : Math.min(1, (b.score - es[b.era]) / (nextAt - es[b.era])),
    `${modeLabel()} · ${season}.${eraLeft}`,
    modeLabel(),
  );
  hud.setUndo(Math.min(mode.undos - undone, moves.length > (bloomTour ? BLOOM.start.length : 0) ? 99 : 0));
  // Com 1 peça na pilha, a "próxima" só entraria se a jogada render peças: não mostra.
  hud.renderNext(game.stack <= 1 && !game.rules.infinite ? null : game.next, theme, game.board.lookout > 0 ? game.upcoming(3) : []);
  world.setPreview(game.current, rotSteps * (Math.PI / 3), game.stack);
  showInfluence();
  updateGhost();
  if (!game.rules.riverTrade && game.current?.edges.some((e) => e === T.Water || e === T.Rail))
    offerTip('estrito');
}

/** Casas da fronteira onde a peça da vez aproveita a influência de construções (não depende do giro). */
function showInfluence() {
  const cur = game.current;
  const cells: [number, number][] = [];
  if (cur && game.rules.influence) for (const k of game.board.frontier) {
    const [q, r] = unkey(k);
    if (game.board.influenceAt(q, r, cur.edges).points > 0) cells.push([q, r]);
  }
  world.setInfluence(cells);
  if (cells.length) offerTip('influencia');
}

function updateGhost() {
  if (!game.current || ended || !hover || !game.board.frontier.has(hkey(hover.q, hover.r)) || hud.modalOpen || capture.stage !== 'play') {
    world.clearGhost();
    routePeek = [];
    scorePeek = null;
    routePeekAt = '';
    hud.confirm.hidden = true;
    capture.take?.event({ kind: 'noghost' });
    return;
  }
  const check = game.check(hover.q, hover.r)!;
  world.setGhost(game.current, game.rot, rotSteps * (Math.PI / 3), hover.q, hover.r, check);
  capture.take?.event({ kind: 'ghost', q: hover.q, r: hover.r, rot: game.rot, angle: rotSteps * (Math.PI / 3) });
  refreshRoutePeek();
}

function rotate(dir: 1 | -1) {
  if (!game.current) return;
  game.rotate(dir);
  clearHints();
  if (guide?.active) {
    guide.rotated();
    renderGuide();
  }
  rotSteps += dir;
  sfx.rotate(dir);
  world.setPreview(game.current, rotSteps * (Math.PI / 3), game.stack);
  updateGhost();
}

/** Estandarte de missão: zoom mais fechado que isto e peça a até REACH do centro da câmera. */
const QUEST_FLAG_DIST = 14;
const QUEST_FLAG_REACH = 9;

function screenOf(q: number, r: number, y = 0.4) {
  const { x, z } = hexToWorld(q, r);
  return world.project(x, y + world.heightOf(q, r), z);
}

function place(q: number, r: number) {
  lastInput = performance.now();
  if (!game.current || ended || hud.modalOpen) return;
  // A escolha de era fica na mesa até a vila escolher: a próxima peça espera.
  if (game.offers.length) {
    showChoice();
    return;
  }
  clearHints();
  const check = game.check(q, r);
  if (!check?.valid) {
    if (check && !check.occupied && check.neighbors > 0) {
      sfx.invalid();
      const harbor = game.board.ports.find((p) => p.q === q && p.r === r);
      if (harbor && !game.current.edges.includes(T.Water)) {
        hud.toast(`O cais da carta exige uma peça com rio · ${HARBORS[harbor.id].name}.`, 'bad');
        return;
      }
      if (check.heightState.includes(3)) {
        hud.toast('Altura demais: a borda só encaixa com no máximo 1 degrau de diferença.', 'bad');
        return;
      }
      const [water, rail] = [theme.terrainNames[4], theme.terrainNames[5]];
      hud.toast(`${water} só encosta em ${water.toLowerCase()}, e ${rail.toLowerCase()} só em ${rail.toLowerCase()}.`, 'bad');
    }
    return;
  }
  const rot = game.rot;
  const fairConnected = game.board.ports[0]?.connectedAt !== undefined;
  const res = game.place(q, r)!;
  tutorial.moved();
  if (guide) {
    if (!guide.active) endGuide();
    else {
      guide.placed();
      guideSeen();
      if (guide.finished && !guide.bloom) guideTimer = window.setTimeout(endGuide, GUIDE_BYE_MS);
      renderGuide();
    }
  }
  moves.push([q, r, rot]);
  noteTurn(res);
  refreshTradeMarks();
  minimap.add(res.placed);
  capture.take?.event({ kind: 'place', q, r, rot });
  world.placeAnimated(res.placed);
  world.updateFrontier(game.board);
  followPlaced(res.placed);
  rotSteps = 0;
  hud.confirm.hidden = true;
  announce(res, fairConnected);
  if (!special) {
    for (const k of progress.unlockLive(game.board, sessionId)) unlockedToast(k);
    const wonder = game.board.wonder;
    const fresh = progress.unlockMonuments(game.board, !!wonder && wonder.stage >= game.rules.wonderStages, sessionId);
    if (fresh.length) {
      world.setMonuments(progress.monuments);
      for (const k of fresh) monumentToast(k);
    }
    noteFieldbook();
  }
  let discarded = 0;
  while (game.discardIfStuck()) discarded++;
  if (discarded) hud.toast(discarded === 1 ? 'Uma peça não cabia em lugar nenhum e foi descartada.' : `${discarded} peças sem encaixe foram descartadas.`, 'bad');
  const sp = game.current?.special;
  if (sp) {
    hud.toast(`Peça especial: ${SPECIAL_NAME[sp]}. ${specialRule(sp)}`, 'good');
    offerTip('especial', { special: { name: SPECIAL_NAME[sp], rule: specialRule(sp) } });
  }
  noteBest();
  // Passar do recorde é um momento: comemora uma vez por partida (não na primeira partida).
  if (!recordCheered && bestAtStart > 0 && game.board.score > bestAtStart && !special) {
    recordCheered = true;
    sfx.record();
    hud.bumpScore('record');
    const w = hexToWorld(res.placed.q, res.placed.r);
    world.flushBirds(w.x, w.z);
    hud.notice(`Novo recorde! Passou de ${bestAtStart.toLocaleString('pt-BR')} pontos.`);
  }
  if (moves.length >= hintMoves()) hud.hint.style.opacity = '0';
  // A peça na mão conta na pilha: com 1, é a última. O aviso lembra de onde vêm mais peças.
  if (!game.rules.infinite && game.current && game.stack === 1) hud.toast(lastPieceNote(game.board.quests.some((q) => q.state === 'active'), game.rules.fixedStack));
  refreshHud();
  const deliveries = res.deliveries.map((p) => `${HARBORS[p.id].name}: entrega concluída, mais ${p.reward} peças. `).join('');
  hud.say(`${deliveries}${res.points > 0 ? `Mais ${res.points} pontos. ` : ''}Total ${game.board.score.toLocaleString('pt-BR')}. ${game.rules.infinite ? '' : game.stack === 1 ? 'Última peça da pilha.' : `${game.stack} peças na pilha.`}`);
  persist();
  if (res.eraUp !== null && game.offers.length && !game.over) {
    clearTimeout(choiceTimer);
    // Primeiro a onda dourada e a fanfarra, depois as cartas.
    choiceTimer = window.setTimeout(() => !hud.modalOpen && showChoice(), 1500);
  }
  scheduleGameOver();
}

let choiceTimer = 0;

/** As duas cartas da escolha de era mais antiga ainda na mesa. */
function showChoice() {
  const offer = game.offers[0];
  if (!offer || game.over) return;
  clearTimeout(choiceTimer);
  // A era da carta: a atual menos as escolhas que ainda vêm depois desta.
  hud.showModal(choiceHtml(offer, `Era ${eraName(game.board.era - game.offers.length + 1)}`, theme));
}

/** Escolhe a carta 0 ou 1; a escolha fica gravada junto da última jogada (replay e desfazer). */
function chooseBlessing(pick: number) {
  if (!game.offers.length || !moves.length) return false;
  const id = game.choose(pick)!;
  moves[moves.length - 1].push(pick);
  capture.take?.event({ kind: 'choose', pick });
  hud.hideModal();
  sfx.quest();
  hud.toast(`${blessingName(id, theme)}: ${blessingRule(id, theme)}`, 'good');
  refreshHud();
  persist();
  if (game.offers.length) showChoice();
  return true;
}

/** Dicas das primeiras partidas, conforme o que a jogada fez acontecer. */
function offerTips(res: PlaceResult) {
  const R = game.rules;
  if (R.riverTrade) return;
  if (res.perfect) offerTip('perfeito');
  if (res.newQuest) offerTip('missao', { quest: { label: questLabel(res.newQuest, theme), reward: res.newQuest.reward } });
  if (res.synergies.length) offerTip('interacao');
  if (res.terra?.closedPatches) offerTip('mancha', { backTile: !!res.terra.backTiles });
  if (res.site) offerTip('sitio');
  if (res.eraUp !== null) offerTip('era');
  if (res.wonder?.started) offerTip('maravilha');
  // Na pilha fixa (Partida rápida) nada devolve peça: a dica ali mentia.
  if (!R.infinite && !R.fixedStack && game.stack > 0 && game.stack <= 10) offerTip('pilha');
}

/** O que a peça especial rende, em uma frase (os nomes dos terrenos vêm do tema). */
function specialRule(k: SpecialKind) {
  const s = SPECIALS[k];
  const near = s.radius === 1 ? 'vizinha' : `a até ${s.radius} casas`;
  return `Vale +${s.per} por peça ${near} com ${theme.terrainNames[s.terrain].toLowerCase()}${s.tiles ? ` e +${s.tiles} peça${s.tiles > 1 ? 's' : ''}` : ''}${s.lookout ? ` e mostra as próximas peças por ${s.lookout} jogadas` : ''}.`;
}

function unlockedToast(k: SpecialKind) {
  hud.notice(`Peça especial liberada: ${SPECIAL_NAME[k]}! Entra na pilha a partir da próxima partida.`);
  sfx.quest();
}

function monumentToast(k: MonumentKind) {
  hud.notice(`Monumento na praça do Centro: ${MONUMENT_NAME[k]}.`);
  sfx.quest();
}

/** Registra o tabuleiro ao acabar ou ao ser trocado, atualizando a mesma contribuição se já havia encerrado. */
function commitProgress() {
  if (special || (!isOver() && moves.length < 5 && !progress.hasContribution(sessionId))) return;
  const w = game.board.wonder;
  for (const k of progress.commit(game.board, rulesTheme.id, !!w && w.stage >= game.rules.wonderStages, sessionId)) unlockedToast(k);
  // Depois da primeira partida acabada já há o que perder: pede ao navegador que não apague.
  if (isOver()) void requestPersistence();
}

/** Baixa um .json com tudo o que o jogo guarda no navegador (partida, progresso, preferências). */
function exportProgress() {
  const blob = new Blob([JSON.stringify(exportKeys('retalhos.'), null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `retalhos-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  hud.toast('Progresso exportado.');
}

let pendingImport: (() => void) | null = null;
function safeParse(v: string): unknown {
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
}

/** Lê o arquivo escolhido, confere campo a campo e, se tudo estiver certo, pergunta, grava e recarrega. */
function importProgress(file: File) {
  if (file.size > 3_000_000) return hud.toast('O arquivo é grande demais para ser um backup.');
  void file.text().then((text) => {
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      return hud.toast('O arquivo não é um JSON válido.');
    }
    const themeIds = THEMES.map((t) => t.id);
    // Confere sem gravar (armazenamento falso) para só então perguntar; a gravação real repete a mesma conferência.
    const mem = new Map<string, string>();
    const fake = { get length() { return mem.size; }, key: (i: number) => [...mem.keys()][i] ?? null, getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const modeIds = MODES.map((m) => m.id);
    // Marcas e dias do desafio: o que não tiver o formato sai, e o resto é gravado limpo.
    const check = (k: string, v: string) =>
      k === 'save' ? (validSave(safeParse(v), true) ? v : null)
      : k === 'progress' ? cleanProgress(v, themeIds)
      : k === 'marks' ? JSON.stringify(cleanMarks(v, modeIds))
      : k === 'daily' ? JSON.stringify(cleanDaily(v))
      : k === 'caderno' ? JSON.stringify(cleanFieldbook(v, themeIds))
      : k === 'volume' ? volumeText(parseVolumes(v))
      : v;
    const dry = importKeys(json, 'retalhos.', check, fake);
    if (!dry.ok) return hud.toast(dry.error);
    hud.showModal(`
      <h2 id="modal-title">Importar progresso</h2>
      <p>O arquivo tem ${dry.count} itens. Importar <b>substitui</b> a partida salva e o progresso deste navegador por eles. Não dá para desfazer.</p>
      <div class="row"><button class="primary" type="button" data-act="import-go">Importar e recarregar</button><button class="secondary" type="button" data-act="close">Cancelar</button></div>`);
    pendingImport = () => {
      const r = importKeys(json, 'retalhos.', check);
      if (!r.ok) return hud.toast(r.error);
      location.reload();
    };
  });
}
const importInput = document.createElement('input');
importInput.type = 'file';
importInput.accept = 'application/json,.json';
importInput.hidden = true;
importInput.addEventListener('change', () => {
  const f = importInput.files?.[0];
  importInput.value = '';
  if (f) importProgress(f);
});
document.body.appendChild(importInput);

/** Fim de partida: as peças especiais que faltam liberar e quanto falta para cada uma. */
function specialsLine() {
  const left = progress.pending(null);
  if (!left.length) return `<p class="muted">Todas as peças especiais liberadas: ${progress.unlocked.map((k) => SPECIAL_NAME[k]).join(', ')}.</p>`;
  return `<p class="muted">Peças especiais a liberar: ${left.map((n) => `<b>${SPECIAL_NAME[n.kind]}</b> ${n.have} de ${n.need} ${n.label}`).join(' · ')}.</p>`;
}

/** A jogada para o gráfico do fim: pontos, maior grupo e o que aconteceu. */
function turnNote(res: PlaceResult, score: number, groups: TurnNote['groups']): TurnNote {
  const w = res.wonder;
  return {
    score,
    groups,
    era: res.eraUp,
    quests: res.questsDone.length,
    wonder: w?.done ? 'done' : w?.started ? 'start' : null,
  };
}

/** Anota a jogada que acabou de entrar na partida do jogo. */
function noteTurn(res: PlaceResult) {
  turns.push(turnNote(res, game.board.score, game.board.largestGroups()));
}

/** Se alguma jogada não foi anotada, refaz o gráfico pelo replay antes de abrir o placar. */
function ensureTurns() {
  if (turns.length || !moves.length) return;
  replayGame(new Game(game.seed, game.rules, game.specials), moves, (res, g) => turns.push(turnNote(res, g.board.score, g.board.largestGroups())));
}

/**
 * Marcas pessoais (J4.2) e o dia do desafio (J4.3), anotados quando a partida acaba. `marksBefore` é o
 * histórico do modo antes desta partida: fica o mesmo se ela for retomada pelo desfazer e acabar de novo,
 * para o placar final comparar com as outras partidas e não com ela mesma.
 */
/** O que a partida mostra ao caderno de campo: tudo do tabuleiro, menos o segredo (que é da paisagem, de qualquer partida). */
function fieldFacts(): FieldFacts {
  const b = game.board, R = game.rules;
  return {
    groups: b.largestGroups(),
    lastEra: R.eraScores.length > 1 && b.era >= R.eraScores.length - 1,
    wonder: !!b.wonder && b.wonder.stage >= R.wonderStages,
    synergies: Object.values(b.synergyCount).filter((c) => c > 0).length,
    synergyKinds: SYN_KINDS.length,
    sitesFound: b.sites.filter((x) => x.found).length,
    sitesTotal: b.sites.length,
    secret: secretCount(rulesTheme.id, rulesTheme.eggs, foundSecrets()).got > 0,
  };
}
const fieldNames = (t: Theme) => ({ terrainNames: t.terrainNames, lastEra: (t.eras ?? ERA_NAMES)[ERA_NAMES.length - 1], wonder: t.wonder?.name });

/**
 * Anota no caderno os marcos que a partida alcançou (na paisagem das regras dela) e avisa: o marco num aviso comum,
 * o enfeite liberado num cartão que espera o clique. A partida de teste não conta; o desfazer não tira o marco.
 */
function noteFieldbook() {
  if (special) return;
  const t = rulesTheme, has = hasSecrets(t);
  const r = noteMarcos(readBook(), t.id, fieldFacts(), has);
  if (!r.fresh.length) return;
  store.set('caderno', JSON.stringify(r.book));
  const total = marcosOf(has).length, got = marcosGot(r.book, t.id, has).length;
  r.fresh.forEach((id, i) => hud.toast(`Marco do caderno (${got - r.fresh.length + i + 1} de ${total}): ${marcoText(id, fieldNames(t))}`, 'good'));
  for (const rw of r.rewards) hud.notice(rewardNotice(rw, t));
}
function rewardNotice(r: RewardId, t: Theme) {
  // O nome do tema vai entre parênteses: "de Egito" e "de Holanda" não concordam com todo nome.
  return r === 'movel' ? `Caderno de campo (${t.name}): o brasão ganhou o móvel ${EMBLEM_NAME[t.ui.emblem]}. Escolha no menu de temas.`
    : r === 'moldura' ? `Caderno de campo (${t.name}): as fotos desta paisagem ganharam moldura. Ligue no modo foto (tecla P).`
    : `Caderno de campo (${t.name}) completo: a cor da casa desta paisagem está no menu de temas.`;
}

const marksNow = () => marksOf(game.board.largestGroups(), game.board.perfects, Object.values(game.board.synergyCount).reduce((a, c) => a + c, 0), game.board.questsCompleted, game.placedCount);
/** O Entrepostos tem placar próprio (entregas), e a partida de teste não entra no histórico. */
const marksOn = () => !special && !game.rules.riverTrade;
function settleEnd() {
  if (special) return;
  noteFieldbook();
  if (marksOn()) {
    const all = cleanMarks(store.get('marks'), MODES.map((m) => m.id));
    marksBefore ??= { prev: all[mode.id] };
    all[mode.id] = mergeMarks(all[mode.id], marksNow());
    store.set('marks', JSON.stringify(all));
  }
  if (mode.daily) store.set('daily', JSON.stringify(noteDaily(cleanDaily(store.get('daily')), game.seed, game.board.score, dailySeed())));
}

/** A linha das marcas no placar final: as batidas (com o valor de antes), ou as do modo quando nenhuma caiu. */
function marksLine() {
  if (!marksOn() || !marksBefore) return '';
  const names = theme.terrainNames, prev = marksBefore.prev, now = marksNow();
  // Pilha fixa (Partida rápida): toda partida tem as mesmas peças, então o número delas não é marca.
  const skip: MarkId[] = game.rules.fixedStack ? ['tiles'] : [];
  const hit = beaten(prev, now, skip).slice(0, 3);
  if (hit.length) return `<p class="marks"><b>${hit.length > 1 ? 'Marcas pessoais batidas' : 'Marca pessoal batida'}:</b> ${hit.map((l) => `${markText(l.id, l.value, names)} <small>(antes ${l.prev.toLocaleString('pt-BR')})</small>`).join(' · ')}.</p>`;
  const show = prev ?? now;
  const ids = headline(show, skip);
  if (!ids.length) return '';
  return `<p class="muted">${prev ? `Suas marcas em ${mode.name}` : `Primeiras marcas em ${mode.name}`}: ${ids.map((id) => markText(id, show[id], names)).join(' · ')}.</p>`;
}

/** Os dias seguidos e os últimos 14 dias do Desafio do dia (placar final e Almanaque). Quebrar a sequência não tira nada, e o texto só conta. */
function dailyLogHtml(extra = '') {
  const today = dailySeed(), log = cleanDaily(store.get('daily'));
  const streak = dayStreak(log, today);
  const days = dailyCalendar(log, today);
  const cal = days.map((c) => {
    const day = `${String(c.d).padStart(2, '0')}/${String(c.m).padStart(2, '0')}`;
    return `<span class="${c.score !== null ? 'on' : ''}${c.today ? ' today' : ''}" title="${day}${c.score !== null ? ` · ${c.score.toLocaleString('pt-BR')} ${pluralWord(c.score, 'ponto', 'pontos')}` : ' · sem partida'}">${c.d}</span>`;
  }).join('');
  const played = Object.keys(log).length;
  return `<div class="daily-log">
      <p class="muted">${streak > 1 ? `<b>${streak} dias seguidos</b> de desafio. ` : ''}${plural(played, 'dia jogado', 'dias jogados')} ao todo.${extra}</p>
      <div class="cal" role="img" aria-label="Últimos 14 dias: ${days.filter((c) => c.score !== null).length} com partida">${cal}</div>
    </div>`;
}

/** Desafio do dia no placar final. */
function dailyBlock() {
  if (!mode.daily || special) return '';
  return dailyLogHtml(hinted ? ' Esta partida usou o "Onde encaixa": o texto de compartilhar avisa.' : '');
}

/** O que o cartão do Desafio do dia diz em "Nova partida": o placar de hoje e os dias seguidos. */
function dailyNote() {
  const today = dailySeed(), log = cleanDaily(store.get('daily'));
  const streak = dayStreak(log, today), done = log[today];
  const parts = [...(done !== undefined ? [`Hoje: ${done.toLocaleString('pt-BR')} ${pluralWord(done, 'ponto', 'pontos')}`] : []), ...(streak > 1 ? [`${streak} dias seguidos`] : [])];
  return parts.length ? `<small>${parts.join(' · ')}</small>` : '';
}

/** Placar final em qualquer fim: peça à mão, descarte da última ou preenchimento automático. */
function scheduleGameOver() {
  if (!game.over || gameOverShown) return;
  gameOverShown = true;
  commitProgress();
  settleEnd();
  overTimer = window.setTimeout(() => {
    if (!game.over) return;
    // A câmera recua devagar até mostrar o mapa inteiro antes do placar final.
    frameCamera(false);
    overTimer = window.setTimeout(() => {
      if (game.over) showGameOver();
    }, 900);
  }, 1100);
}

/** Só a partida sem fim (Zen) pode ser encerrada por quem joga, e com ao menos uma peça posta. */
const canEnd = () => game.rules.infinite && !isOver() && moves.length > 0 && !special;

/**
 * "Encerrar e ver o resumo" (J4.4): o Zen não acaba sozinho, então nunca tinha placar final. A partida
 * passa a valer como acabada (entra no progresso, o save sai, nenhuma peça entra mais), a câmera mostra
 * a ilha e o placar final abre. O desfazer a retoma.
 */
function endGame() {
  if (!canEnd()) return;
  ended = true;
  gameOverShown = true;
  hud.hideModal();
  clearHints();
  hover = null;
  updateGhost();
  commitProgress();
  settleEnd();
  persist();
  frameCamera(false);
  clearTimeout(overTimer);
  overTimer = window.setTimeout(() => {
    if (ended) showGameOver();
  }, 900);
}

/** Copia o link que abre esta mesma partida: modo, tema das regras e semente (J4.5). */
async function copyGameLink(btn?: HTMLElement | null) {
  const url = gameUrl(location.href.split(/[?#]/)[0], { mode: mode.id, theme: rulesTheme.id, seed: game.seed, ...(game.rules.riverTrade ? voyageSettings : {}) });
  try {
    await navigator.clipboard.writeText(url);
    // No placar final o diálogo continua aberto: o próprio botão confirma.
    if (btn?.isConnected) btn.textContent = 'Link copiado';
    hud.toast('Link copiado: abre esta partida, com o mesmo modo, tema e semente.', 'good');
  } catch {
    // Sem área de transferência (permissão negada, página sem https): o link fica à vista, para copiar à mão.
    hud.showModal(`
      <h2 id="modal-title">Link da partida</h2>
      <p>O navegador não deixou copiar. Selecione o link e copie:</p>
      <p><input class="link-field" type="text" readonly value="${url.replace(/"/g, '&quot;')}" aria-label="Link da partida"></p>
      <div class="row"><button class="primary" type="button" data-act="close">Fechar</button></div>`);
    const field = hud.modalBody.querySelector<HTMLInputElement>('.link-field');
    field?.addEventListener('focus', () => field.select());
    field?.select();
  }
}

function routeLabel(h: RouteHit) {
  const name = h.kind === 'market' ? 'Mercado' : 'Porto';
  return `${name}: ${h.d} casas, +${h.points}${h.tiles ? ' e +1 peça' : ''}`;
}

function refreshTradeMarks() {
  tradeMarks = routeMarks(game.board);
}

/** Prévia dos pontos na casa do fantasma. Só recalcula quando a casa ou o giro mudam. */
function refreshRoutePeek() {
  if (!hover || !game.current) {
    routePeek = [];
    freightPeek = '';
    scorePeek = null;
    gainPeek = '';
    terraPeek = '';
    routePeekAt = '';
    world.setTerraView(null);
    return;
  }
  const key = `${hover.q}:${hover.r}:${game.rot}`;
  if (key === routePeekAt) return;
  routePeekAt = key;
  const peek = game.preview(hover.q, hover.r);
  scorePeek = peek ? peek.points : null;
  sourcePeek = peek && !game.rules.terra ? { matches: peek.matches, perfect: peek.perfect, synergies: peek.synergies.length } : { matches: 0, perfect: false, synergies: 0 };
  // Depois dos pontos, o que decide a jogada é a pilha: as peças que ela devolve e a missão que cumpre. E a missão
  // "exatamente N" estourava sem aviso. Fora dos modos em que a pilha não cresce (Zen, Partida rápida) e dos que já
  // têm a própria etiqueta de peças (Entrepostos, Terra contínua).
  const R = game.rules;
  const back = peek && !R.infinite && !R.fixedStack && !R.riverTrade && !R.terra ? peek.tilesGained : 0;
  gainPeek = !peek ? '' : `${peek.questsDone.length ? ' · cumpre missão' : ''}${back > 0 ? ` · +${back} peça${back > 1 ? 's' : ''}` : ''}${peek.questsFailed.length ? ' · perde missão' : ''}`;
  const cw = peek ? game.check(hover.q, hover.r)?.water : undefined;
  waterPeek = !cw ? '' : cw.sea ? ` · chega ao mar +${cw.gain}` : cw.flows ? (cw.hidden ? ` · nascente escondida +${cw.gain}` : cw.spring ? ` · nascente +${cw.gain}` : ` · água +${cw.gain}`) : ' · água parada';
  routePeek = peek?.routes ?? [];
  freightPeek = '';
  if (peek && game.rules.riverTrade) {
    const voyage = game.board.voyageAt(hover.q, hover.r, rotateEdges(game.current.edges, game.rot));
    const results = voyage.shipments.map(({ port, tiles }) => `${HARBORS[port.id].name} +${tiles} peças`);
    for (const p of voyage.connected) {
      if (!p.delivered && p.connectedAt === undefined && !voyage.shipments.some((s) => s.port.id === p.id)) results.push(`${HARBORS[p.id].name} espera`);
    }
    freightPeek = results.length ? ` · ${results.join(' · ')}` : '';
  }
  // Terra contínua: o fantasma mostra a paisagem (contorno da mancha, bordas abertas, laço que fecha, umidade que sobe); a etiqueta só leva o total e "fecha".
  if (game.rules.terra) {
    const view = peek ? game.terraView(hover.q, hover.r) : null;
    world.setTerraView(view, hover.q, hover.r, game.rot);
    terraPeek = view?.patches.some((v) => v.closes) ? ' · fecha' : '';
    waterPeek = '';
  } else {
    world.setTerraView(null);
    terraPeek = '';
  }
}

/**
 * Os sons e a vibração de uma jogada, no instante em que a peça toca o chão (`World.onContact`, A3 da direção de arte): o "toc", o
 * terreno, o perfeito, a obra, a era e as descobertas batem com a poeira e as faíscas, e não 0,27 s antes, no clique. A jogada
 * desfeita antes do contato não soa. O texto e os números do HUD seguem no clique (`announce`).
 */
function placeSounds(res: PlaceResult) {
  buzz(res.perfect ? 12 + 4 * Math.min(6, res.neighbors) : 12);
  sfx.place(res.matches);
  const e = res.placed.edges;
  sfx.land({ water: e.includes(T.Water), forest: e.includes(T.Forest), rail: e.includes(T.Rail) });
  if (res.perfect) sfx.perfect(res.neighbors);
  if (res.deliveries.length) sfx.quest();
  if (res.synergies.length || res.placed.eraMark !== undefined) sfx.hammer(0.3);
  // Peça ganha (produção e cercos): o som de peças empilhando, uma batida por peça. Na pilha fixa (Partida rápida) e na
  // sem fim (Zen) a pilha não muda: o `Board` ainda conta o que o cerco devolveria, mas o `Game` não o põe na pilha.
  const every = game.rules.fixedStack || game.rules.infinite ? 0 : game.rules.synergyTilesEvery;
  const grows = !game.rules.fixedStack && !game.rules.infinite;
  const gained = grows ? (every > 0 ? res.produced : 0) + res.closedBack.reduce((a, n) => a + n, 0) : 0;
  if (gained > 0) sfx.tileGain(gained);
  for (let i = 0; i < res.questsDone.length; i++) sfx.quest();
  for (let i = 0; i < res.questsFailed.length; i++) sfx.fail();
  if (res.terra?.closedPatches) sfx.discover();
  if (res.water && res.water.seas > 0) sfx.discover();
  if (res.site) sfx.discover();
  if (res.eraUp !== null) {
    sfx.eraFanfare(res.eraUp);
    sfx.hammer(0.45);
  }
  if (res.wonder?.started) sfx.hammer(0.2);
  else if (res.wonder?.done) sfx.eraFanfare(game.board.era);
  else if (res.wonder) sfx.hammer(0.4);
  if (res.special) sfx.special(res.special.kind);
}

function announce(res: PlaceResult, fairConnected: boolean) {
  const s = screenOf(res.placed.q, res.placed.r);
  world.placeFx(res);
  offerTips(res);
  if (res.points > 0) {
    hud.floater(s.x, s.y - 10, `+${res.points}`, res.perfect ? 'big' : '');
    hud.bumpScore(res.perfect || res.synergies.length ? 'big' : '');
  }
  if (res.perfect) {
    // R11: a comemoração cresce com as vizinhas (som, brilho e o texto a partir de 4).
    hud.floater(s.x, s.y - 46, res.neighbors >= 4 ? `Perfeito · ${res.neighbors} vizinhas!` : 'Perfeito!', 'big');
  }
  const notes: { text: string; kind?: '' | 'good' | 'bad' }[] = [];
  for (const p of res.deliveries) {
    const text = `${HARBORS[p.id].name}: frete pago · +${p.reward} peças`;
    notes.push({ text, kind: 'good' });
    const at = screenOf(p.q, p.r, 0.55);
    if (at.visible) hud.floater(at.x, at.y - 46, `+${p.reward} peças`, 'tiles');
  }
  const fair = game.board.ports[0];
  if (fair && !fairConnected && fair.connectedAt !== undefined && !fair.delivered) {
    notes.push({ text: 'A Feira está ligada e espera a madeira da Serraria.' });
  }
  if (game.rules.riverTrade && res.leftoverBonus) {
    notes.push({ text: `Três entregas · +${res.leftoverBonus} pontos pelas peças da pilha`, kind: 'good' });
  }
  res.routes.forEach((rt, i) => {
    notes.push({ text: routeLabel(rt), kind: 'good' });
    hud.floater(s.x, s.y - (res.perfect ? 78 : 46) - i * 28, routeLabel(rt), 'route');
  });
  // Interações: um aviso por borda, perto dela. A última leva a produção das construções (quanto falta para a próxima peça).
  const every = game.rules.fixedStack || game.rules.infinite ? 0 : game.rules.synergyTilesEvery;
  const made = every > 0 && res.synergies.length ? ` · produção ${game.board.production % every}/${every}` : '';
  res.synergies.forEach((h, k) => {
    const [dq, dr] = DIRS[h.edge];
    const a = hexToWorld(res.placed.q, res.placed.r);
    const b = hexToWorld(res.placed.q + dq, res.placed.r + dr);
    const p = world.project((a.x + b.x) / 2, 0.35 + world.heightOf(res.placed.q, res.placed.r), (a.z + b.z) / 2);
    synTimers.push(window.setTimeout(() => {
      hud.floater(p.x, p.y, `${theme.synergy[h.kind]} +${game.rules.synergyPoints}${k === res.synergies.length - 1 ? made : ''}`, 'syn');
      sfx.note(7 + k * 2, 0, 0.5, 0.08);
    }, 250 + k * 160));
  });
  const grows = !game.rules.fixedStack && !game.rules.infinite;
  if (res.produced > 0 && every > 0) {
    notes.push({ text: `As construções produziram · +${res.produced} peça${res.produced > 1 ? 's' : ''}`, kind: 'good' });
    hud.floater(s.x, s.y - (res.perfect ? 78 : 46), `Produção +${res.produced} peça${res.produced > 1 ? 's' : ''}`, 'tiles');
  }
  if (res.placed.eraMark !== undefined) notes.push({ text: `Marco da era: ${eraName(res.placed.eraMark)}`, kind: 'good' });
  res.closed.forEach((t, k) => {
    const p = screenOf(t.q, t.r);
    const n = grows ? res.closedBack[k] ?? 0 : 0;
    hud.floater(p.x, p.y - 20, n > 0 ? `+${n} peça${n > 1 ? 's' : ''}` : `Cercada +${game.rules.closedBonus}`, n > 0 ? 'tiles' : '');
  });
  // O teto de peças dos cercos acabou de ser alcançado: avisa uma vez, para a falta da peça não parecer erro.
  const cap = game.rules.closedCap;
  if (cap > 0 && res.closedBack.some((n) => n > 0) && game.board.closedBack >= cap && !game.rules.fixedStack && !game.rules.infinite) {
    notes.push({ text: `Os cercos já devolveram ${cap} peças nesta partida: daqui em diante rendem só os pontos` });
  }
  for (const q of res.questsDone) {
    notes.push({ text: `Missão cumprida: ${questLabel(q, theme)} · +${q.reward} peças`, kind: 'good' });
  }
  for (const q of res.questsFailed) {
    notes.push({ text: `Missão perdida: ${questLabel(q, theme)} (passou de ${q.target})`, kind: 'bad' });
  }
  if (res.newQuest) notes.push({ text: `Nova missão: ${questLabel(res.newQuest, theme)}` });
  // Terra contínua: fechar a mancha (cercada, sem borda aberta) paga de uma vez e devolve peça.
  if (res.terra?.closedPatches) {
    const t = res.terra;
    const back = t.backTiles ? ` · +${t.backTiles} peça${t.backTiles > 1 ? 's' : ''}` : '';
    notes.push({ text: `Mancha fechada${t.closedPatches > 1 ? `s (${t.closedPatches})` : ''} +${t.closePoints}${back}`, kind: 'good' });
    hud.floater(s.x, s.y - (res.perfect ? 78 : 46), `Mancha fechada +${t.closePoints}${back}`, 'tiles');
  }
  if (res.water?.hidden) notes.push({ text: `Nascente escondida achada · +${game.rules.hiddenSpringPoints}`, kind: 'good' });
  else if (res.water?.spring) notes.push({ text: 'Nascente: a água começa a correr', kind: 'good' });
  if (res.water && res.water.seas > 0) {
    notes.push({ text: `A água chegou ao mar · +${game.rules.seaPoints} · +${game.rules.seaTiles * res.water.seas} peças`, kind: 'good' });
  }
  if (res.site) notes.push({ text: `${SITE_LABEL[res.site.kind].name}: ${siteReward(res.site.kind)}`, kind: 'good' });
  if (res.eraUp !== null) {
    notes.push({ text: `Nova era: ${eraName(res.eraUp)} · +${game.rules.eraTiles} peças`, kind: 'good' });
    const el = document.getElementById('era')!;
    el.classList.remove('up');
    void el.offsetWidth;
    el.classList.add('up');
  }
  if (res.wonder?.started) notes.push({ text: `Canteiro: ${theme.wonder?.name ?? 'Maravilha'} (${game.rules.wonderStages} etapas)`, kind: 'good' });
  else if (res.wonder?.done) notes.push({ text: `${theme.wonder?.name ?? 'Maravilha'} pronta: +${game.rules.wonderPoints} · +${game.rules.wonderTiles} peças`, kind: 'good' });
  if (res.special) {
    const sp = res.special;
    notes.push({ text: `${SPECIAL_NAME[sp.kind]}: +${sp.points}${sp.tiles ? ` · +${sp.tiles} peça${sp.tiles > 1 ? 's' : ''}` : ''}`, kind: 'good' });
  }
  if (res.leftoverBonus && !game.rules.riverTrade) notes.push({ text: `Sítios completos: +${res.leftoverBonus} pelas peças que sobraram`, kind: 'good' });
  if (game.rules.seasonBonus && theme.season === undefined && game.rules.seasonLock === undefined && res.placed.index > 1 && (res.placed.index - 1) % 20 === 0) {
    const s = seasonAt(res.placed.index - 1);
    notes.push({ text: `${theme.seasonLook?.[s]?.name ?? SEASON_NAME[s]}: ${theme.synergy[SEASON_KIND[s]]} rende +3`, kind: 'good' });
  }
  if (notes.length) {
    if (res.points > 0) notes.unshift({ text: `+${res.points}`, kind: 'good' });
    hud.summary(notes);
  }
  hud.renderQuests(game.board.quests, shownTheme());
}

// ------------------------------------------------------------------ telas

/** Ajuda em abas: o básico primeiro, o resto por assunto. */
function showHelp(tab = 'basico') {
  // O Almanaque saiu da ajuda (J4.6): tem diálogo e abas próprios; o atalho antigo leva até ele.
  if (tab === 'almanaque') return showAlmanac();
  const R = game.rules;
  const legend = theme.terrainNames.map((n, i) => `<span><i style="background:${shownTheme().terrainColors[i]}">${glyph(`t${i}`, shownTheme().terrainColors[i])}</i>${n}</span>`).join('');
  const wonder = R.wonderStages > 0 && R.eraScores.length > 1;
  const tabs: [string, string, string][] = [
    [
      'basico',
      'Básico',
      `${R.terra ? `<p>Monte uma paisagem peça por peça. Aqui ela é um campo só: o terreno de cada borda se mistura com o das vizinhas dentro da peça, e a emenda paga pela <b>continuidade</b> (até ${R.matchPoints} pontos quando casa de verdade, quase nada quando mal casa).</p>` : `<p>Monte uma paisagem peça por peça. Cada borda que combina com a vizinha vale ${R.matchPoints} pontos.</p>`}
      <div class="legend">${legend}</div>
      ${R.terra ? terraHelp(R) : ''}
      <ul>
        <li><b>${theme.terrainNames[4]}</b> e <b>${theme.terrainNames[5]}</b> precisam continuar: só encostam neles mesmos.</li>
        <li><b>Encaixe perfeito</b>: a peça encosta em 2 ou mais vizinhas e todas as bordas combinam (+${R.perfectBonus}).</li>
        <li>Cercar uma peça com 6 vizinhas encaixadas rende <b>+${R.closedTiles} peça</b>${R.closedCap > 0 ? `, até ${R.closedCap} peças por partida (depois, só os pontos)` : ''}.</li>
        <li>A cada 20 jogadas a estação muda (primavera, verão, outono, inverno) e uma interação rende +3: colmeias, moinho, serraria e pasto, nessa ordem.</li>
        <li>Com o fantasma sobre a casa, a etiqueta mostra os pontos da jogada antes de colocar.</li>
        ${R.routes ? `<li><b>Estrada Real</b>: mercados e portos da mesma rede rendem pela distância, uma vez. 2 casas valem 22, 4 valem 54 e 6 valem 96 e devolvem uma peça. A etiqueta marca cada um no mapa, e a prévia soma a rota no total.</li>` : ''}
        <li>${R.riverTrade ? 'A viagem termina quando os três fretes forem pagos ou a pilha esvaziar.' : 'A partida acaba quando a pilha esvazia.'} <kbd>U</kbd> desfaz a última jogada (o número de vezes depende do modo).</li>
      </ul>`,
    ],
    [
      'missoes',
      'Missões',
      `<p>Peças marcadas com "!" trazem uma missão. Cumprida, ela devolve peças à pilha.</p>
      <ul>
        <li><b>Grupo</b>: o terreno chegar a N peças. "Exatamente N" falha se passar.</li>
        <li><b>Fechar</b>: nenhuma borda do grupo virada para o vazio.</li>
        <li><b>Encaixes perfeitos</b>: N encaixes perfeitos${R.perfectQuestMin > 2 ? ` com ${R.perfectQuestMin} ou mais vizinhas` : ''} a partir dali.</li>
        <li><b>Interação</b>: N interações daquele tipo a partir dali.</li>
      </ul>
      ${R.questTilesPer > 0 ? `<p>A missão de grupo paga pelo que pede: ${R.questTilesBase} peças mais 1 a cada ${R.questTilesPer} peças pedidas além do tamanho do grupo.${R.questGrowth > 0 ? ` A cada ${R.questGrowth} missões cumpridas, as novas pedem 1 a mais.` : ''}</p>` : ''}
      <p><b>Interações</b>: bordas diferentes que se encostam também contam (+${R.synergyPoints}) e erguem construções. A borda acende em dourado.${R.synergyTilesEvery > 0 && !R.fixedStack && !R.infinite ? ` <b>As construções produzem</b>: a cada ${R.synergyTilesEvery} interações da partida, 1 peça entra na pilha.` : ''}</p>
      <div class="synergies">${synergyLegend()}</div>`,
    ],
    [
      'eras',
      'Eras',
      `<ul>
        <li>Com ${R.eraScores.slice(1).map((v) => v.toLocaleString('pt-BR')).join(', ')} pontos a vila muda de era e ganha +${R.eraTiles} peças. O Centro, no meio da primeira peça, muda de forma, as casas mudam de estilo, e a próxima peça com vila ergue o marco da era.</li>
        ${R.influence ? `<li><b>Influência</b>: cada interação marca as casas em volta da peça dela, com contorno dourado. Uma peça colocada ali ganha pontos por setor do terreno que a construção trabalha (até +8), e o valor cresce com a era.</li>` : ''}
        ${R.blessings ? `<li><b>Escolha da era</b>: a cada era nova a vila escolhe 1 de 2 cartas (teclas <kbd>1</kbd> e <kbd>2</kbd>), como ${blessingName('mill', theme)} ou ${blessingName('surveyors', theme)}. A carta vale até o fim da partida.</li>` : ''}
        ${wonder ? `<li><b>Maravilha</b>: na última era, a próxima peça com 2 ou mais bordas de vila vira o canteiro da maravilha do tema. Cada peça colocada depois avança uma etapa, e as ${R.wonderStages} etapas rendem +${R.wonderPoints} pontos e +${R.wonderTiles} peças.</li>` : ''}
        <li><b>Peças especiais</b>: ${SPECIAL_KINDS.map((k) => `${SPECIAL_NAME[k]} (${specialRule(k).toLowerCase().replace(/\.$/, '')}; libera com ${UNLOCKS[k].need} ${UNLOCKS[k].label})`).join('; ')}. Liberadas, entram duas vezes em cada partida, menos no Desafio do dia.</li>
        <li><b>Sítios</b>: carimbos no mapa marcam ruínas (pontos), tesouros (peças), relíquias (os dois) e mirantes (mostram as próximas peças). Coloque uma peça em cima para descobrir.</li>
      </ul>`,
    ],
    [
      'controles',
      'Controles',
      `<ul>
        <li>Mouse: clique coloca, botão direito ou <kbd>R</kbd> gira a peça, arrastar move, roda dá zoom, <kbd>Q</kbd>/<kbd>E</kbd> giram a câmera, <kbd>C</kbd> enquadra a ilha inteira.</li>
        <li>Só o teclado: as setas levam a peça de casa em casa, <kbd>Enter</kbd> a coloca e <kbd>R</kbd> ou <kbd>Espaço</kbd> giram; <kbd>WASD</kbd> (ou <kbd>Shift</kbd> com as setas) move a câmera. Com <kbd>Tab</kbd> o foco passa pelos botões, e aí <kbd>Espaço</kbd> e <kbd>Enter</kbd> os apertam; <kbd>Esc</kbd> devolve o teclado ao tabuleiro.</li>
        <li>Inclinar a câmera: arrastar com o botão direito para cima ou para baixo, ou <kbd>PgUp</kbd>/<kbd>PgDn</kbd>; <kbd>Home</kbd> volta ao ângulo padrão. No toque, dois dedos para cima ou para baixo. Torcer os dois dedos gira a câmera.</li>
        <li>Toque: toque num espaço para ver a peça, toque de novo (ou ✓) para colocar. No celular o topo fica com o tema, o desfazer e o menu ⋯, e as missões cabem num botão.</li>
        <li>O botão Aa (no ⋯, no celular) abre o tamanho do texto, as cores para daltônicos e o menos movimento.</li>
        <li>O botão de som alterna entre música e efeitos, só efeitos e mudo.</li>
        <li><kbd>I</kbd> abre o Almanaque. A "Interface mínima" (Acessibilidade, Aa) esconde o brasão do placar e começa com o minimapa fechado.</li>
        <li><kbd>M</kbd> abre ou fecha o minimapa. Um clique ou toque nele leva a câmera até ali. No celular ele começa fechado.</li>
        <li>O botão Câmera tira fotos sem a interface (<kbd>P</kbd>) e grava vídeos de até 2 minutos (<kbd>V</kbd>), salvos em MP4 de até 4K.</li>
      </ul>`,
    ],
    ['dicas', 'Dicas', tipsHelp()],
  ];
  if (R.riverTrade) {
    tabs.splice(1, 2);
    tabs.unshift(['entrepostos', 'Entrepostos', voyageHelp(voyageSettings, R.leftoverPoints)]);
    if (tab === 'basico') tab = 'entrepostos';
  }
  const pick = tabs.some(([id]) => id === tab) ? tab : 'basico';
  hud.showModal(`
    <h2 id="modal-title">Retalhos</h2>
    ${tabsHtml(tabs, pick)}
    <div class="row"><button class="primary" type="button" data-act="close">Jogar</button><button class="secondary" type="button" data-act="tips">Rever as dicas</button><button class="secondary" type="button" data-act="almanac">Almanaque</button></div>`);
}

/** A aba "Dicas" da ajuda (J3.3): as dicas que já apareceram, para reler, com o texto do tema e do modo de agora. */
function tipsHelp() {
  const ids = tutorial.seenIds;
  if (!ids.length) return '<p>As dicas aparecem enquanto você joga, uma de cada vez, quando o assunto acontece. As que você já viu ficam guardadas aqui.</p>';
  const items = ids.map((id) => {
    const t = tipText(id, theme, game.rules);
    return `<li><b>${t.title}</b><span>${t.html}</span></li>`;
  });
  return `<p>As dicas que já apareceram, para reler. As outras chegam quando o assunto acontecer; "Rever as dicas" faz todas voltarem a aparecer no jogo.</p><ul class="tip-list">${items.join('')}</ul>`;
}

/** Terra contínua: o que o modo muda, no "Como jogar". */
function terraHelp(R: Rules) {
  const back = R.terraBackTiles > 0 ? ` Cada mancha fechada${R.terraBackMin > 1 ? ` de ${R.terraBackMin} peças ou mais` : ''} devolve ${R.terraBackTiles} peça${R.terraBackCap > 0 ? ` (no máximo ${R.terraBackCap} por partida)` : ''}.` : '';
  return `<ul class="terra-help">
        <li><b>Manchas</b>: terrenos iguais que se encostam formam uma mancha. Ela paga ao crescer, mais se for gorda e redonda do que se for um fio, e paga <b>de uma vez</b> quando é fechada, isto é, cercada, sem nenhuma borda virada para o vazio. Fechar é o contrário de casar: cerque a mancha com outros terrenos.${back} O fantasma desenha no chão o contorno da mancha a que a peça se junta; as bordas dela que ainda dão para o vazio pulsam devagar (é o que falta para fechar); se a jogada fecha, o contorno vira um laço dourado e a etiqueta diz "fecha".</li>
        <li><b>Perfeito e cerco</b>: valem quando todas as emendas têm continuidade alta (${R.perfectBonus} e ${R.closedBonus} pontos, o cerco devolve ${R.closedTiles} peça).</li>
        <li><b>Água</b>: o rio nasce numa nascente acima do nível do mar e só desce. Cada peça de água corrente rende ${R.flowPoints}, e o curso que chega ao mar rende ${R.seaPoints} e ${R.seaTiles} peças. A altura é a do terreno do mapa, não da peça.</li>
        <li><b>Umidade</b>: a água (e a mata) que chega faz render as terras que já estavam lá e gostam dela: prado, mata, plantação e vila têm cada um a sua faixa. A peça nova não recebe a própria umidade: quem a recebe é a vizinha, quando a água chega.</li>
        <li>As interações entre terrenos diferentes (${R.synergyPoints} pontos) só contam onde a emenda não paga.</li>
      </ul>`;
}

/** O maior recorde de um modo num tema (o Entrepostos guarda um por carta e frete: vale o maior). */
function modeBest(id: ModeId, themeId: string) {
  const keys: string[] = [];
  if (id !== 'entrepostos') keys.push(bestKey(id, themeId));
  else {
    for (const layout of Object.keys(CHARTS) as Voyage['layout'][]) {
      for (const freight of Object.keys(FREIGHT_CONTRACTS) as Voyage['freight'][]) keys.push(bestKey(id, themeId, { layout, freight }));
    }
  }
  return keys.reduce((top, key) => Math.max(top, parseBest(store.get(key))?.score ?? 0), 0);
}

/** Maior recorde do tema entre os modos (cada modo guarda o seu). */
const themeBest = (id: string) => MODES.reduce((top, m) => Math.max(top, modeBest(m.id, id)), 0);

/** As abas do Almanaque (J4.6), na ordem em que aparecem. */
const ALMANAC_TABS = [
  ['paisagens', 'Paisagens'],
  ['caderno', 'Caderno'],
  ['segredos', 'Segredos'],
  ['recordes', 'Recordes'],
  ['copia', 'Cópia'],
] as const;
type AlmanacTab = (typeof ALMANAC_TABS)[number][0];

/**
 * Almanaque (tecla `I`, menu ⋯, fim da partida): o que já se fez em todas as partidas, lido do que o navegador guarda.
 * Cinco abas no lugar da lista comprida: as paisagens jogadas, o caderno do que já se liberou, os segredos (com pista
 * para os que faltam), os recordes e marcas por modo e a cópia de segurança.
 */
function showAlmanac(tab: string = 'paisagens') {
  const html: Record<AlmanacTab, string> = {
    paisagens: almanacThemes(),
    caderno: almanacNotebook(),
    segredos: almanacSecrets(),
    recordes: almanacRecords(),
    copia: `<p class="muted">O progresso fica só neste navegador. Exporte para um arquivo como cópia de segurança ou para levar a outro aparelho.</p>
    <div class="row"><button class="secondary" type="button" data-act="export">Exportar progresso</button><button class="secondary" type="button" data-act="import">Importar progresso</button></div>`,
  };
  const pick = ALMANAC_TABS.some(([id]) => id === tab) ? tab : 'paisagens';
  hud.showModal(`
    <h2 id="modal-title">Almanaque</h2>
    ${tabsHtml(ALMANAC_TABS.map(([id, name]) => [id, name, html[id]]), pick)}
    <div class="row"><button class="primary" type="button" data-act="close">Jogar</button><button class="secondary" type="button" data-act="help">Como jogar</button></div>`);
}

/**
 * Abas da ajuda e do Almanaque no padrão de abas do ARIA: a aba escolhida é a única no Tab (as outras
 * com `tabindex` -1, as setas andam entre elas; `hud.modal`, abaixo) e cada seção é o painel da sua aba.
 */
function tabsHtml(list: readonly (readonly [string, string, string])[], pick: string) {
  const tabs = list.map(([id, name]) => `<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" data-tab="${id}" aria-selected="${id === pick}" tabindex="${id === pick ? 0 : -1}">${name}</button>`).join('');
  const panels = list.map(([id, , html]) => `<section class="tab" role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}" data-tab="${id}"${id === pick ? '' : ' hidden'}>${html}</section>`).join('');
  return `<div class="tabs" role="tablist">${tabs}</div>\n    ${panels}`;
}

const fmt = (v: number) => v.toLocaleString('pt-BR');

/** Aba "Paisagens": os totais e, por tema, as partidas, a maior era e o recorde. */
function almanacThemes() {
  const d = progress.data;
  const t = d.totals;
  const cell = (v: number, label: string) => `<div><b>${fmt(v)}</b><span>${label}</span></div>`;
  const rows = THEMES.map((th) => {
    const r = d.themes[th.id];
    const top = themeBest(th.id);
    if (!r && !top) return `<tr class="locked"><td>${th.name}</td><td colspan="3" class="none">ainda não jogado</td></tr>`;
    const era = (th.eras ?? ERA_NAMES)[r?.era ?? 0] ?? ERA_NAMES[0];
    const wonder = r?.wonder ? ` · ${th.wonder?.name ?? 'maravilha'}` : '';
    return `<tr><td>${th.name}</td><td>${fmt(r?.games ?? 0)}</td><td>${era}${wonder}</td><td>${top ? fmt(top) : '–'}</td></tr>`;
  }).join('');
  return `<p class="muted">Tudo o que você já fez, somado entre as partidas (a atual entra quando acaba).</p>
    <div class="final small">${cell(t.games, 'partidas')}${cell(t.tiles, 'peças')}${cell(t.quests, 'missões')}${cell(t.synergies, 'interações')}${cell(t.perfects, 'perfeitos')}${cell(t.wonders, 'maravilhas')}</div>
    <h3>Temas</h3>
    <table class="almanac"><thead><tr><th>Tema</th><th>Partidas</th><th>Maior era</th><th>Recorde</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/** Aba "Caderno": o que as partidas já liberaram (peças especiais, monumentos) e os sítios achados, por tipo. */
/** O caderno de campo no Almanaque: um bloco por paisagem (a da partida primeiro e aberta), com os marcos e os enfeites. */
function fieldbookHtml() {
  const book = readBook();
  const cur = themeById(rulesTheme.id);
  const blocks = [cur, ...THEMES.filter((t) => t.id !== cur.id)].map((t) => {
    const has = hasSecrets(t), all = marcosOf(has), got = marcosGot(book, t.id, has), names = fieldNames(t);
    const marcos = all.map((id) => `<li class="${got.includes(id) ? 'done' : 'locked'}"><b>${got.includes(id) ? '✓' : '○'}</b> ${marcoText(id, names)}</li>`).join('');
    const rewards = REWARD_IDS.map((r) => {
      const need = rewardNeed(r, all.length), on = got.length >= need;
      const what = r === 'movel' ? `${REWARD_NAME[r]} ${EMBLEM_NAME[t.ui.emblem]}` : REWARD_NAME[r];
      return `<span class="${on ? 'done' : 'locked'}">${on ? '✓' : `${need === all.length ? 'todos os' : need} ${need === 1 ? 'marco' : 'marcos'}:`} ${what}</span>`;
    }).join(' · ');
    return `<details class="almanac-theme"${t.id === cur.id ? ' open' : ''}><summary><b>${t.name}</b> <span class="muted">${got.length} de ${all.length}</span></summary><ul class="almanac-specials">${marcos}</ul><p class="fieldbook-rewards">${rewards}</p></details>`;
  });
  return `<div class="almanac-secrets fieldbook">${blocks.join('')}</div>`;
}

function almanacNotebook() {
  const d = progress.data;
  const left = new Map(progress.pending(special ? null : game.board, sessionId).map((p) => [p.kind, p]));
  const specials = SPECIAL_KINDS.map((k) => {
    const p = left.get(k);
    return p
      ? `<li class="locked"><b>${SPECIAL_NAME[k]}</b>: presa, ${p.have} de ${p.need} ${p.label}.</li>`
      : `<li><b>${SPECIAL_NAME[k]}</b>: liberada, colocada ${fmt(d.specialsPlaced[k])} ${d.specialsPlaced[k] === 1 ? 'vez' : 'vezes'}. ${specialRule(k)}</li>`;
  }).join('');
  const sites = (Object.keys(SITE_LABEL) as SiteKind[]).map((k) => `<span><i>${SITE_LABEL[k].icon}</i>${SITE_LABEL[k].name} <b>${fmt(d.siteKinds[k])}</b></span>`).join('');
  return `<p class="muted">O que as suas partidas já liberaram. O que está preso diz quanto falta.</p>
    <h3>Caderno de campo</h3>
    <p class="muted">Marcos de cada paisagem, alcançados numa partida só. Eles liberam enfeites dela: um móvel para o brasão, a moldura da foto e uma cor da casa.</p>
    ${fieldbookHtml()}
    <h3>Peças especiais</h3>
    <ul class="almanac-specials">${specials}</ul>
    <h3>Monumentos da praça</h3>
    <ul class="almanac-specials">${MONUMENT_KINDS.map((k) => {
      const on = d.monuments.includes(k);
      const how = k === 'log' ? '10 serrarias numa partida' : k === 'statue' ? 'a primeira maravilha' : '20 relíquias no total';
      return on ? `<li><b>${MONUMENT_NAME[k]}</b>: na praça do Centro.</li>` : `<li class="locked"><b>${MONUMENT_NAME[k]}</b>: preso, ${how}.</li>`;
    }).join('')}</ul>
    <h3>Sítios descobertos</h3>
    <div class="legend sites">${sites}</div>`;
}

/**
 * Aba "Segredos" (J5.1): por tema, o achado com o contexto e o que falta como "?" com uma pista (`secretHint`).
 * O tema da partida vem primeiro, e o segredo que está no mapa desta partida ganha "ver no mapa".
 */
function almanacSecrets() {
  const found = foundSecrets();
  const items = [theme, ...THEMES.filter((th) => th.id !== theme.id)].flatMap((th) => {
    const eggs = th.eggs ?? [];
    if (!eggs.length) return [];
    const { got, total } = secretCount(th.id, eggs, found);
    const list = secretRows(th.id, eggs, found, th.terrainNames).map((row) => {
      if (!row.found) return `<li class="locked"><b>?</b> ${row.text}</li>`;
      const at = th.id === theme.id ? world.eggSpot(row.id) : null;
      const go = at ? ` <button class="inline" type="button" data-act="secret-go" data-q="${at.q}" data-r="${at.r}">ver no mapa</button>` : '';
      return `<li><b>${row.name}</b>: ${row.text}${go}</li>`;
    }).join('');
    // Só o tema da partida abre: os outros mostram a conta e abrem com um clique, para a aba não virar outra lista comprida.
    return [`<details class="almanac-theme"${th.id === theme.id ? ' open' : ''}><summary><b>${th.name}</b> <span class="muted">${got} de ${total}</span></summary><ul class="almanac-specials">${list}</ul></details>`];
  });
  return `<p class="muted">Cada paisagem guarda alguns segredos, que aparecem enquanto você joga. O que ainda falta fica com uma pista.</p>
    <div class="almanac-secrets">${items.join('')}</div>`;
}

/** Aba "Recordes": por modo, o recorde em cada paisagem e as marcas pessoais (J4.2); embaixo, os dias do Desafio do dia (J4.3). */
function almanacRecords() {
  const marks = cleanMarks(store.get('marks'), MODES.map((m) => m.id));
  const rows = MODES.flatMap((m) => {
    const bests = THEMES.map((th) => ({ name: th.name, score: modeBest(m.id, th.id) })).filter((b) => b.score > 0).sort((a, b) => b.score - a.score);
    const mk = marks[m.id];
    const ids = mk ? MARK_IDS.filter((id) => mk[id] >= (id[0] === 'g' ? MARK_MIN : 1) && id !== 'g4' && id !== 'g5' && !(id === 'tiles' && m.rules.fixedStack)) : [];
    if (!bests.length && !ids.length) return [];
    const top = bests[0];
    const others = bests.slice(1).map((b) => `${b.name} ${fmt(b.score)}`).join(' · ');
    return [`<li><b>${m.name}</b>${top ? `<span>Recorde: <b>${fmt(top.score)}</b> em ${top.name}${others ? ` <small>(${others})</small>` : ''}</span>` : ''}${ids.length ? `<span class="muted">Marcas: ${ids.map((id) => markText(id, mk[id], theme.terrainNames)).join(' · ')}</span>` : ''}</li>`];
  });
  const log = cleanDaily(store.get('daily'));
  const daily = Object.keys(log).length ? `<h3>Desafio do dia</h3>${dailyLogHtml()}` : '';
  if (!rows.length && !daily) return '<p class="muted">Os recordes e as marcas de cada modo aparecem aqui depois da primeira partida acabada.</p>';
  return `<p class="muted">O melhor de cada modo. As marcas contam a maior de todas as partidas do modo, em qualquer paisagem.</p>
    <ul class="almanac-records">${rows.join('')}</ul>${daily}`;
}

function synergyLegend() {
  const T4 = theme.terrainNames;
  const C = shownTheme().terrainColors;
  const row = (a: number, b: number, name: string) => `<span><i style="background:${C[a]}"></i><i style="background:${C[b]}"></i>${T4[a]} + ${T4[b]} = <b>${name}</b></span>`;
  return [row(3, 1, theme.synergy.lumber), row(3, 2, theme.synergy.mill), row(3, 0, theme.synergy.pasture), row(2, 0, theme.synergy.apiary)].join('');
}

/** Compartilhar o resultado do desafio: `navigator.share` quando há, área de transferência como reserva. */
async function shareResult() {
  const top = terrainPoints(game.board, game.rules).slice(0, 3).map(([t]) => t);
  const base = location.href.split(/[?#]/)[0];
  const text = shareText(game.seed, game.board.score, top, dailyRule(game.seed).name, hinted);
  const url = shareUrl(base, game.seed);
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({ text, url });
      return;
    }
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') return; // a pessoa fechou a folha de compartilhar
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    hud.toast('Resultado copiado. É só colar.', 'good');
  } catch {
    hud.toast('Não deu para copiar: o navegador bloqueou a área de transferência.', 'bad');
  }
}

function showGameOver(again = false) {
  overSeen = true;
  ensureTurns();
  const b = game.board;
  noteBest();
  // Partida de teste (?auto, ?stress, ?demo) não grava recorde, então não o comemora.
  const record = !special && b.score > bestAtStart && b.score > 0;
  const hasQuests = (game.rules.maxQuests > 0 && game.rules.questChance > 0) || b.questsCompleted > 0;
  const nSites = b.sites.length;
  startRival();
  const nSyn = Object.values(b.synergyCount).reduce((a, c) => a + c, 0);
  const details = [
    `Era ${eraName(b.era)}`,
    ...(nSites ? [`${b.sites.filter((x) => x.found).length} de ${nSites} ${pluralWord(nSites, 'sítio', 'sítios')}`] : []),
    plural(b.perfects, 'encaixe perfeito', 'encaixes perfeitos'),
    plural(nSyn, 'interação', 'interações'),
    // Com a linha da IA, os pontos por peça vão nela, ao lado dos da IA.
    ...(rival ? [] : [`${perPiece(b.score, game.placedCount)} pontos por peça`]),
  ].join(', ');
  // Recorde: o anterior quando esta partida o bateu, o vigente quando não; nada sem recorde nem em partida de teste.
  const bestLine = special ? '' :
    record ? bestAtStart > 0 ? `Recorde anterior em ${mode.name} · ${rulesTheme.name}: ${bestAtStart.toLocaleString('pt-BR')} ${pluralWord(bestAtStart, 'ponto', 'pontos')}.` : `Primeiro recorde em ${mode.name} · ${rulesTheme.name}.` :
    best > 0 ? `Recorde em ${mode.name} · ${rulesTheme.name}: ${best.toLocaleString('pt-BR')} ${pluralWord(best, 'ponto', 'pontos')} (semente ${bestSeed}).` : '';
  const harborCount = b.ports.filter((p) => p.delivered).length;
  const voyageWon = b.ports.length > 0 && harborCount === b.ports.length;
  const title = game.rules.riverTrade ? voyageWon ? 'Viagem concluída!' : 'A pilha acabou' :
    record ? 'Novo recorde!' : ended ? 'Partida encerrada' : b.sites.length && !b.sitesLeft() && game.rules.endOnSites ? 'Todos os sítios achados!' : 'Pilha vazia';
  const head = `<h2 id="modal-title">${title}</h2>
    <p class="muted">${modeLabel()} · ${theme.name} · semente ${game.seed}</p>
    <div class="final">
      <div><b data-count="${b.score}">${b.score.toLocaleString('pt-BR')}</b><span>${pluralWord(b.score, 'ponto', 'pontos')}</span></div>
      <div><b>${game.placedCount}</b><span>${pluralWord(game.placedCount, 'peça', 'peças')}</span></div>
      ${game.rules.riverTrade ? `<div><b>${harborCount}/${b.ports.length}</b><span>${pluralWord(harborCount, 'entrega', 'entregas')}</span></div>` : hasQuests ? `<div><b>${b.questsCompleted}</b><span>${pluralWord(b.questsCompleted, 'missão', 'missões')}</span></div>` : ''}
    </div>`;
  const body = `${game.rules.riverTrade ? `<p><b>${CHARTS[voyageSettings.layout]} · ${FREIGHT_CONTRACTS[voyageSettings.freight]}</b></p>
      <ul>${b.ports.map((p) => `<li>${HARBORS[p.id].name} · ${p.delivered ? `entrega concluída, +${p.reward} peças` : p.connectedAt !== undefined ? 'em espera' : 'sem ligação à vila'}</li>`).join('')}</ul>
      ${voyageWon ? `<p>Bônus da pilha: +${game.finalSupplyBonus.toLocaleString('pt-BR')} pontos.</p>` : ''}` : ''}
    ${timelineSvg(turns, shownTheme().terrainColors, theme.ui.accent, theme.terrainNames, theme.ui.panel)}
    ${game.rules.riverTrade ? '' : `<p class="muted">${details}.</p>`}
    ${b.blessings.length ? `<p class="muted">Cartas da vila: ${b.blessings.map((id) => blessingName(id, theme)).join(', ')}.</p>` : ''}
    ${bestLine ? `<p class="muted">${bestLine}</p>` : ''}
    ${rival ? `<p class="muted" data-rival${rivalDone ? '' : ' hidden'}>${rivalText()}</p>` : ''}
    ${marksLine()}
    ${dailyBlock()}
    ${ended ? `<p class="muted">Você encerrou esta partida. ${mode.undos - undone > 0 ? 'O desfazer (<kbd>U</kbd>) a retoma.' : ''}</p>` : ''}
    ${special ? '' : specialsLine()}`;
  const main = `<button class="primary" type="button" data-act="new">Jogar de novo</button>
      <button class="secondary" type="button" data-act="close">Ver a paisagem</button>`;
  const rest = `${mode.daily ? `<button class="secondary" type="button" data-act="share">Compartilhar</button>` : `<button class="secondary" type="button" data-act="replay-seed">Repetir a semente</button>`}
      <button class="secondary" type="button" data-act="theme">Trocar tema</button>
      ${special ? '' : `<button class="secondary" type="button" data-act="almanac">Almanaque</button>`}`;
  const extra = `${moves.length ? '<button class="secondary" type="button" data-act="film">Gravar o filme da partida</button>' : ''}
      ${special ? '' : '<button class="secondary" type="button" data-act="link">Copiar o link</button>'}
      ${quadroOn(params) && quadroForTheme(theme) ? '<button class="secondary" type="button" data-act="quadro">Guardar o quadro</button>' : ''}`;
  if (retalhoOn()) {
    // Cartaz (interface costurada): o mapa à vista, o cartão à direita com o essencial e duas ações; o gráfico, as linhas de
    // detalhe e as outras ações abrem no ⋯ ali mesmo. Nada sai do placar de sempre, só muda de lugar.
    const bits = posterBits({ emblem: EMBLEM_SVG[shownTheme().ui.emblem], seal: record ? 'Novo recorde' : `Era ${['I', 'II', 'III', 'IV', 'V', 'VI'][b.era] ?? b.era + 1}`, over: `${PERIOD_LABEL[theme.period]} · ${eraName(b.era)}`, name: theme.name });
    hud.showModal(`${bits.seal}${head}
    <div class="row">${main}${posterMoreBtn()}</div>
    <div id="rt-more" class="rt-more" hidden>
      <div class="row">${rest}${extra}</div>
      ${body}
    </div>`, { outside: bits.caption });
  } else {
    hud.showModal(`
    ${head}
    ${body}
    <div class="row">
      ${main}
      ${rest}
    </div>
    <div class="row">
      ${extra}
    </div>`);
  }
  if (record) hud.modalBody.querySelector('h2')!.classList.add('record');
  // Reaberto pelo botão "Placar final": sem a fanfarra nem a contagem de novo.
  if (again) return;
  sfx.gameOver(record);
  hud.countUp(hud.modalBody.querySelector<HTMLElement>('[data-count]')!, b.score);
}

/** Depois do placar final fechado (para ver a paisagem), um botão o traz de volta: antes ele não reabria. */
const overBtn = document.getElementById('btn-over')!;
overBtn.addEventListener('click', () => {
  if (isOver()) showGameOver(true);
});

// Setas, Home e End numa aba andam até a vizinha e a abrem (padrão de abas do ARIA).
hud.modal.addEventListener('keydown', (e) => {
  const tab = (e.target as HTMLElement).closest<HTMLElement>('[role="tab"]');
  const list = tab?.parentElement;
  if (!tab || !list || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  const all = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
  const i = all.indexOf(tab);
  const next = e.key === 'Home' ? all[0] : e.key === 'End' ? all[all.length - 1] : all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length];
  e.preventDefault();
  e.stopPropagation();
  next.focus();
  next.click();
});

hud.modal.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button');
  const act = btn?.dataset.act;
  if (act === 'poster-more') {
    const more = document.getElementById('rt-more');
    if (more) more.hidden = !more.hidden;
    btn!.setAttribute('aria-expanded', String(!more?.hidden));
    return;
  }
  if (act === 'bloom') return visitBloom(true);
  if (act === 'bloom-back') return visitBloom(false);
  if (act === 'bloom-reset') return location.reload();
  if (btn?.dataset.tab) {
    // Abas da ajuda: troca a seção visível sem refazer o modal.
    for (const el of hud.modalBody.querySelectorAll<HTMLElement>('[data-tab]')) {
      const on = el.dataset.tab === btn.dataset.tab;
      if (el.tagName === 'SECTION') el.hidden = !on;
      else {
        el.setAttribute('aria-selected', String(on));
        el.tabIndex = on ? 0 : -1;
      }
    }
    return;
  }
  if (act === 'bless') {
    chooseBlessing(Number(btn?.dataset.pick));
    return;
  }
  if (act === 'freight') {
    const layout = chartId(hud.modalBody.querySelector<HTMLSelectElement>('#voyage-layout')?.value);
    const freight = freightId(btn?.dataset.freight);
    if (!layout || !freight) return;
    if (btn?.dataset.edit === 'true') {
      if (!game.rules.riverTrade || moves.length || game.over) return;
      hud.hideModal();
      const { seed, specials } = game;
      voyageSettings = { layout, freight };
      newGame(seed, [], undefined, undone, specials);
    } else {
      hud.hideModal();
      startFresh(modeById('entrepostos'), { layout, freight });
    }
    hud.toast(`${CHARTS[layout]} · ${FREIGHT_CONTRACTS[freight]}`);
    return;
  }
  if (act === 'modes') {
    requestNewGame();
    return;
  }
  if (act === 'link-keep' || act === 'link-go') {
    answerLinked(act === 'link-keep');
    return;
  }
  if (act === 'quadro') {
    void saveQuadro();
    return;
  }
  if (act === 'film') {
    // O diálogo de exportação toma o lugar do placar final.
    capture.showExportDialog('film');
    return;
  }
  if (act === 'share') {
    void shareResult();
    return;
  }
  if (act === 'almanac') {
    showAlmanac();
    return;
  }
  if (act === 'help') {
    showHelp();
    return;
  }
  if (act === 'secret-go') {
    // "Ver no mapa": fecha o Almanaque e leva a câmera à peça do segredo. Conta como gesto, para a câmera que acompanha dar trégua.
    const q = Number(btn?.dataset.q), r = Number(btn?.dataset.r);
    if (!Number.isInteger(q) || !Number.isInteger(r) || !game.board.get(q, r)) return;
    hud.hideModal();
    const { x, z } = hexToWorld(q, r);
    world.rig.goal.set(x, 0, z);
    world.rig.goalDist = Math.min(world.rig.goalDist, 9);
    world.rig.manual++;
    return;
  }
  if (act === 'export') {
    exportProgress();
    return;
  }
  if (act === 'import') {
    importInput.click();
    return;
  }
  if (act === 'import-go') {
    pendingImport?.();
    return;
  }
  if (act === 'link') {
    if (btn?.dataset.close) hud.hideModal();
    void copyGameLink(btn);
    return;
  }
  if (act === 'end') {
    endGame();
    return;
  }
  if (act === 'tips') {
    tutorial.reset();
    hud.hideModal();
    hud.toast('As dicas voltam a aparecer conforme você joga.');
    return;
  }
  // A escolha de era não fecha clicando fora: fica para a próxima peça.
  if (e.target === hud.modal && game.offers.length && hud.modalBody.querySelector('.blessings')) return;
  if (e.target === hud.modal || act === 'close') {
    hud.hideModal();
  } else if (act === 'new') {
    if (mode.id === 'entrepostos') {
      showFreight(false);
      return;
    }
    hud.hideModal();
    startFresh();
  } else if (act === 'replay-seed') {
    // A mesma sequência de peças, para tentar de novo com o que se aprendeu.
    hud.hideModal();
    commitProgress();
    const seed = game.seed;
    rulesTheme = theme;
    newGame(seed);
    hud.toast(`Mesma semente (${seed}) · ${mode.name} · ${theme.name}`);
  } else if (act === 'mode') {
    const next = modeById(btn?.dataset.mode);
    if (next.id === 'entrepostos') {
      showFreight(false);
      return;
    }
    hud.hideModal();
    startFresh(next);
  } else if (act === 'theme') {
    hud.hideModal();
    hud.openThemeMenu(theme, pickTheme);
  } else if (act === 'export') {
    capture.submitExport();
  }
});

/** Troca a cor da casa ou o brasão: o tema é "vestido" de novo e o mundo refeito. */
function setHouse(color: string | null, b: Banner) {
  const recolor = color !== house;
  house = color;
  banner = b;
  store.set('house', color);
  store.set('banner', JSON.stringify(b));
  if (recolor) {
    theme = dressed(themeById(theme.id));
    hud.applyTheme(shownTheme());
    world.setTheme(shownTheme(), game.board);
    hud.renderQuests(game.board.quests, shownTheme());
    minimap.rebuild(game.board.list, shownTheme().terrainColors, game.board.ports);
    refreshHud(true);
  }
  showCrest();
}

function showCrest() {
  hud.setCrest(bannerSvg(theme.ui.accent, banner, 34));
}

function pickTheme(t: Theme) {
  if (bloomTour) return hud.toast('Volte ao jogo para trocar de paisagem.');
  if (capture.take) capture.stopTake('A gravação terminou aqui: o vídeo fica no tema em que começou.');
  theme = dressed(t);
  store.set('theme', t.id);
  // Partida acabada: a partida nova já veste o tema no mapa, no HUD e no som. Fazer as duas coisas montava o mundo duas vezes.
  if (isOver()) {
    rulesTheme = t;
    newGame();
    return;
  }
  hud.applyTheme(shownTheme());
  showCrest();
  world.setTheme(shownTheme(), game.board);
  sfx.setStyle(t.music, game.board.era);
  sfx.setThemeAmbience(t.ambience);
  sfx.setFlockKit(t.migration?.kit);
  hud.renderQuests(game.board.quests, shownTheme());
  minimap.rebuild(game.board.list, shownTheme().terrainColors, game.board.ports);
  refreshHud(true);
  if (!mode.daily && JSON.stringify(rulesFor(t, game.seed)) !== JSON.stringify(game.rules)) {
    hud.toast(`${t.ruleNote ?? 'Regras padrão.'} Vale a partir da próxima partida.`);
  }
}

// ------------------------------------------------------------------ qualidade

const qualityLabel: Record<QualityMode, string> = { auto: 'Auto', cinema: 'Cinema', ultra: 'Ultra', high: 'Alta', medium: 'Média', low: 'Baixa' };
const QUALITY_NOTE: Record<Quality, string> = {
  cinema: 'Desenha 1,5× acima da tela, com mais luz, sombra e vegetação, grão e lente. Só na foto e no vídeo',
  ultra: 'Oclusão reforçada, desfoque de miniatura, grão de filme e lente. Só à mão (o Auto não o escolhe): para placas bem acima da RTX 3060',
  high: 'Oclusão, bloom, desfoque de miniatura, grão de filme e lente',
  medium: 'Leve, para notebooks e celulares',
  low: 'Sem sombras nem pós-processamento',
};
const qualityBtn = document.getElementById('btn-quality')!;

// O modo Auto começa pelo nome da placa de vídeo (gpuTier.ts). Sem um nome conhecido, começa em
// Média nas telas de toque (celular, tablet) e em Alta no computador.
const gpu = readGpuInfo(world.renderer);
const gpuLabel = gpuName(gpu);
const autoStart: Quality = autoStartTier(gpu, coarsePointer);
const LOWER: Record<Quality, Quality> = { cinema: 'ultra', ultra: 'high', high: 'medium', medium: 'low', low: 'low' };
let autoLevel: Quality = autoStart;
// Placa que aguenta o Ultra: a Alta (do Auto, que nunca escolhe o Ultra, ou escolhida à mão) desenha os pixels da tela (até 4K)
// em vez de parar em 1440p e deixar o navegador ampliar; no Auto, se o quadro ficar lento, a resolução dinâmica cede.
// `?nativa=1` força em qualquer placa e `?nativa=0` volta aos tetos de antes (densidade 1,25 e 1440p), para capturas antes e depois.
const nativeRes = params.get('nativa') === '1' || (params.get('nativa') !== '0' && tierForGpu(gpu) === 'ultra');
world.resBase = params.get('nativa') === '0';
world.setNativeRes(nativeRes);
/** Resolução dinâmica do Auto: cede antes de o nível descer. */
const dynres = new DynRes();

function autoNote() {
  return `${qualityLabel[autoLevel]}${dynres.step ? `, resolução ${Math.round(dynres.scale * 100)}%` : ''}`;
}

function updateQualityTitle() {
  qualityBtn.title = `Qualidade gráfica: ${qualityLabel[qualityMode]}${qualityMode === 'auto' ? ` (${autoNote()})` : ''}${gpuLabel ? ` · ${gpuLabel}` : ''}`;
}

function applyQuality(mode: QualityMode) {
  qualityMode = mode;
  if (mode === 'auto') autoLevel = autoStart;
  dynres.reset();
  world.setResolutionScale(1);
  world.setQuality(mode === 'auto' ? autoLevel : mode);
  qualityBtn.textContent = qualityLabel[mode];
  updateQualityTitle();
}

/** Modo Auto: com o quadro lento, a resolução cede um degrau por vez; no menor degrau, o nível desce. */
function adaptQuality(dt: number, now: number) {
  if (qualityMode !== 'auto' || document.hidden || capture.stage !== 'play') return;
  const ev = dynres.push(dt, now / 1000);
  if (ev === 'up' || ev === 'down') world.setResolutionScale(dynres.scale);
  else if (ev === 'floor' && autoLevel !== 'low') {
    autoLevel = LOWER[autoLevel];
    dynres.reset();
    world.setResolutionScale(1);
    world.setQuality(autoLevel);
    hud.toast(`Qualidade ajustada para ${qualityLabel[autoLevel]} para manter a fluidez.`);
  }
  if (ev) updateQualityTitle();
}

// ------------------------------------------------------------------ entrada

/** Foto, gravação e vídeo (src/ui/capture.ts): o estado da tela e a gravação em andamento. */
/** A moldura da foto do tema à vista (painel e tinta do material dele), se o caderno já a liberou. */
function photoFrame(): PhotoFrameSpec | null {
  if (!earned().frames.has(theme.id)) return null;
  const ui = shownTheme().ui, c = frameColors(ui);
  const score = game.board.score.toLocaleString('pt-BR');
  return { panel: c.panel, ink: c.ink, accent: FRAME_PALETTE[ui.frame]?.accent ?? ui.accent, title: theme.name, sub: `${mode.name} · ${score} ${pluralWord(game.board.score, 'ponto', 'pontos')}`, emblem: EMBLEM_SVG[ui.emblem], font: getComputedStyle(document.body).fontFamily || 'sans-serif' };
}

let paintingQuadro = false;
/**
 * O quadro de fim de partida (C5, atrás de `?quadro`): a foto da ilha em 4K, sem moldura, pintada no estilo do tema
 * e posta na folha dele. A pintura leva alguns segundos na CPU; o aviso sai antes, enquanto a foto assenta.
 */
async function saveQuadro() {
  const look = quadroForTheme(theme);
  if (!look || paintingQuadro) return;
  paintingQuadro = true;
  // O placar fica clicável durante a foto: o que vai escrito sai já, antes de qualquer espera, para uma partida nova
  // ou outro tema aberto nesse meio-tempo não pôr a pontuação de uma na foto da outra.
  const b = game.board;
  const info = { score: b.score, line: `${mode.name} · Era ${eraName(b.era)} · ${plural(game.placedCount, 'peça', 'peças')}` };
  const name = `retalhos-quadro-${theme.id}-${game.seed}.png`;
  hud.toast('Pintando o quadro…');
  let photo: ImageBitmap | null = null;
  try {
    // A grade das casas vazias e o fantasma saem da foto, como no modo foto: na pintura viravam traço grosso.
    const slots = world.showSlots;
    world.showSlots = false;
    world.clearGhost();
    const shot = await capture.renderPhoto('4k', false).finally(() => (world.showSlots = slots));
    photo = await createImageBitmap(shot.blob);
    download(await quadroPng(photo, info, look, quadroFinish(params)), name);
    hud.toast('Quadro salvo', 'good');
  } catch (err) {
    console.error(err);
    hud.toast('O quadro não pôde ser feito. Tente de novo.', 'bad');
  } finally {
    photo?.close();
    world.timeScale = 1;
    paintingQuadro = false;
  }
}

const capture = new Capture({
  canvas,
  world,
  hud,
  store,
  theme: () => theme,
  game: () => game,
  moves: () => moves,
  liveQuality: () => (qualityMode === 'auto' ? autoLevel : qualityMode),
  qualityLabel: (q) => qualityLabel[q],
  cycleTime,
  clearHover: () => (hover = null),
  updateGhost,
  resetDynres: () => dynres.reset(),
  refreshHud,
  photoFrame,
});

function setHover(h: { q: number; r: number } | null) {
  const same = h && hover && h.q === hover.q && h.r === hover.r;
  hover = h;
  if (!same) updateGhost();
}

/**
 * Jogar pelo teclado (ponto 8 da auditoria): a seta põe o fantasma na casa, a câmera desliza o mínimo para ela ficar na
 * parte livre da tela (sem afastar) e o leitor de tela ouve o que a jogada rende.
 */
function focusCell(c: { q: number; r: number }) {
  if (ended) return;
  setHover(c);
  revealCells([c], 1);
  if (!hover || hover.q !== c.q || hover.r !== c.r) return;
  hud.say(scorePeek !== null ? `Encaixa: mais ${scorePeek} pontos${gainPeek}. Enter põe a peça.` : 'Não encaixa nesta casa. Gire a peça com R ou procure outra casa com as setas.');
}

/** As casas vazias da fronteira na tela, para as setas (as que ficam atrás da câmera não contam). */
function frontierCells(): ScreenCell[] {
  const out: ScreenCell[] = [];
  for (const k of game.board.frontier) {
    const [q, r] = unkey(k);
    const s = screenOf(q, r, 0.02);
    if (!s.behind) out.push({ q, r, x: s.x, y: s.y });
  }
  return out;
}

const input = bindInput({
  canvas,
  world,
  hud,
  sfx,
  store,
  capture,
  hover: () => hover,
  setHover,
  open: (q, r) => game.board.frontier.has(hkey(q, r)),
  hasPiece: () => !!game.current,
  place,
  frontierCells,
  focusCell,
  rotate,
  cycleTime,
  skyTap: () => cycleWeather(),
  showHelp: () => showHelp(),
  requestNewGame,
  undo,
  toggleMap: () => minimap.toggle(),
  frameAll: () => frameCamera(false),
  showAlmanac: () => showAlmanac(),
  toggleHints,
  choose: (pick) => !!hud.modalBody.querySelector('.blessings') && chooseBlessing(pick),
});

// Seta de uma sugestão fora da janela: a câmera vai até a casa (o menor deslocamento que a mostra).
hud.onEdgeClick = (id) => {
  const m = hints?.[id - HINT_EDGE_ID];
  if (m) revealCells([m]);
};
hud.onQuestGoto = (q, r, quest) => {
  const w = hexToWorld(q, r);
  world.rig.goal.set(w.x, 0, w.z);
  // Opção (desligada por padrão): o contorno do grupo da missão e as bordas que faltam, no chão, com a mesma camada do fantasma da Terra.
  if (a11y.questTrace && (quest.kind === 'group' || quest.kind === 'close') && quest.state === 'active') world.showQuestTrace(game.board.groupView(quest.anchor, quest.sector));
};

document.getElementById('rot-left')!.addEventListener('click', () => {
  sfx.unlock();
  rotate(-1);
});
document.getElementById('rot-right')!.addEventListener('click', () => {
  sfx.unlock();
  rotate(1);
});
hud.confirm.addEventListener('click', () => {
  if (hover) place(hover.q, hover.r);
});
document.getElementById('btn-help')!.addEventListener('click', () => showHelp());
document.getElementById('btn-a11y')!.addEventListener('click', () => showA11y());
document.getElementById('btn-new')!.addEventListener('click', requestNewGame);
document.getElementById('btn-undo')!.addEventListener('click', undo);
document.getElementById('btn-hints')!.addEventListener('click', toggleHints);
hud.themeBtn.addEventListener('click', () => {
  if (hud.themeMenu.hidden) {
    // Cada tema diz quantos segredos dele já foram achados (J5.1); tema sem segredos não diz nada.
    const found = foundSecrets();
    const note = (t: Theme) => {
      const { got, total } = secretCount(t.id, t.eggs, found);
      return total ? `${got} de ${total} ${total === 1 ? 'segredo' : 'segredos'}` : '';
    };
    const e = earned();
    // O rodapé só aparece enquanto o caderno ainda tem cor ou móvel a liberar.
    const more = e.colors.length < THEMES.length || e.charges.length < THEMES.length ? 'O caderno de campo, no Almanaque, libera mais cores e móveis.' : '';
    hud.openThemeMenu(theme, pickTheme, { color: house, banner, themeAccent: themeById(theme.id).ui.accent, colors: e.colors, charges: e.charges, more, onChange: setHouse }, note);
  }
  else hud.closeThemeMenu();
});
qualityBtn.addEventListener('click', () => {
  if (capture.stage !== 'play') return;
  const items = QUALITIES.map((q) => ({
    id: q,
    label: q === 'auto' ? `Auto · ${autoNote()}` : qualityLabel[q],
    note: q === 'auto' ? `Escolhe pela placa de vídeo${gpuLabel ? ` (${gpuLabel})` : ''} e baixa a resolução antes de tirar efeitos` : QUALITY_NOTE[q],
    current: q === qualityMode,
  }));
  hud.toggleMenu(qualityBtn, items, (id) => {
    const next = pickQ(id);
    if (!next) return;
    applyQuality(next);
    store.set('quality', next);
    hud.toast(`Qualidade: ${qualityLabel[next]}`);
  });
});
const setTimeLabel = (t: TimeOfDay) => {
  timeBtn.querySelector('.long')!.textContent = TIME_LABEL[t];
  timeBtn.querySelector('.short')!.textContent = TIME_ICON[t];
};
const timeBtn = document.getElementById('btn-time')!;
function cycleTime() {
  const next = TIME_ORDER[(TIME_ORDER.indexOf(world.timeOfDay) + 1) % TIME_ORDER.length];
  world.setTimeOfDay(next);
  setTimeLabel(next);
  sfx.setMood(next === 'aurora' ? 'dawn' : next);
  store.set('time', next);
  capture.take?.event({ kind: 'time', tod: next });
  capture.timeChanged();
}
timeBtn.addEventListener('click', cycleTime);
{
  const saved = (params.get('time') ?? store.get('time')) as TimeOfDay | null;
  if (saved && Object.hasOwn(TIME_LABEL, saved)) {
    world.setTimeOfDay(saved);
    setTimeLabel(saved);
    sfx.setMood(saved === 'aurora' ? 'dawn' : saved);
  }
}

// Clima tocável: cada toque faz passar o próximo (chuva, neve, sol) por 30 s; efeito passageiro, fora do save.
const WEATHER_ORDER: PassingWeather[] = ['rain', 'snow', 'sun'];
const WEATHER_LABEL: Record<PassingWeather | 'none', string> = { none: '', rain: 'Chuva', snow: 'Neve', sun: 'Sol' };
const WEATHER_ICON: Record<PassingWeather | 'none', string> = { none: '☂', rain: '☂', snow: '❄', sun: '☀' };
const weatherBtn = document.getElementById('btn-weather')!;
let weatherShown: PassingWeather | null = null;
function setWeather(kind: PassingWeather | null, age = 0) {
  world.setWeather(kind, age);
  sfx.weather(kind, WEATHER_SECONDS);
  syncWeatherBtn();
}
function syncWeatherBtn() {
  const k = world.passingWeather;
  weatherShown = k;
  weatherBtn.setAttribute('aria-pressed', String(!!k));
  weatherBtn.querySelector('.long')!.textContent = k ? WEATHER_LABEL[k] : 'Clima';
  weatherBtn.querySelector('.short')!.textContent = WEATHER_ICON[k ?? 'none'];
}
function cycleWeather() {
  sfx.unlock();
  const k = world.passingWeather;
  setWeather(WEATHER_ORDER[(k ? WEATHER_ORDER.indexOf(k) + 1 : 0) % WEATHER_ORDER.length]);
}
weatherBtn.addEventListener('click', cycleWeather);

// Som em três estados: música e efeitos ('1'), só efeitos ('sfx'), mudo ('0').
type SoundMode = '1' | 'sfx' | '0';
/** `note`: a linha de apoio do item "Som" no menu ⋯ (o `long` do primeiro estado é "Som", e o menu dizia "Som · Som"). */
const SOUND: Record<SoundMode, { long: string; short: string; title: string; note: string }> = {
  '1': { long: 'Som', short: '♫', title: 'Som: música e efeitos (clique alterna)', note: 'Música e efeitos' },
  sfx: { long: 'Efeitos', short: '♪', title: 'Som: só efeitos (clique alterna)', note: 'Só efeitos' },
  '0': { long: 'Mudo', short: '✕', title: 'Som desligado (clique alterna)', note: 'Mudo' },
};
const soundBtn = document.getElementById('btn-sound')!;
let soundMode: SoundMode = 'sfx';
function setSound(m: SoundMode, save = true) {
  soundMode = m;
  sfx.setOutput(m !== '0', m === '1');
  soundBtn.setAttribute('aria-pressed', String(m !== '0'));
  soundBtn.title = SOUND[m].title;
  soundBtn.querySelector('.long')!.textContent = SOUND[m].long;
  soundBtn.querySelector('.short')!.textContent = SOUND[m].short;
  if (save) store.set('sound', m);
}
soundBtn.addEventListener('click', () => {
  sfx.unlock();
  setSound(({ '1': 'sfx', sfx: '0', '0': '1' } as const)[soundMode]);
});
{
  const saved = store.get('sound');
  setSound(saved === '0' || saved === 'sfx' ? saved : '1', false);
}
document.getElementById('btn-more')!.addEventListener('click', () => {
  const btn = document.getElementById('btn-more')!;
  hud.toggleMenu(
    btn,
    [
      { id: 'time', label: 'Hora do dia', note: TIME_LABEL[world.timeOfDay] },
      { id: 'quality', label: 'Qualidade', note: qualityLabel[qualityMode] },
      { id: 'camera', label: 'Foto e vídeo' },
      { id: 'weather', label: 'Clima', note: WEATHER_LABEL[world.passingWeather ?? 'none'] },
      { id: 'sound', label: 'Som', note: SOUND[soundMode].note },
      { id: 'hints', label: 'Onde encaixa' },
      { id: 'help', label: 'Como jogar' },
      { id: 'almanac', label: 'Almanaque' },
      { id: 'new', label: 'Nova partida' },
      ...(special ? [] : [{ id: 'link', label: 'Copiar o link da partida' }]),
      ...(canEnd() ? [{ id: 'end', label: 'Encerrar e ver o resumo' }] : []),
      { id: 'a11y', label: 'Acessibilidade' },
    ],
    (id) => {
      if (id === 'a11y') showA11y();
      else if (id === 'link') void copyGameLink();
      else if (id === 'end') endGame();
      else if (id === 'almanac') showAlmanac();
      else document.getElementById(`btn-${id}`)?.click();
    },
  );
});
document.addEventListener('visibilitychange', () => sfx.pause(document.hidden));

window.addEventListener('resize', () => {
  world.resize();
  minimap.layout();
});

// ------------------------------------------------------------------ modos especiais

/** Joga N peças instantaneamente com a IA gulosa (captura de tela e teste de carga). */
function autoPlace(n: number, infinite: boolean) {
  if (infinite) game.stack = n + 10;
  const t0 = performance.now();
  const placed = [];
  // Gerador próprio: com ?seed, o tabuleiro de exemplo sai igual a cada carga (capturas comparáveis).
  const rand = mulberry32(game.seed ^ 0x5eed);
  for (let i = 0; i < n && game.current; i++) {
    const m = game.bestMove(rand);
    if (!m) break;
    game.rot = m.rot;
    const res = game.place(m.q, m.r);
    if (!res) break;
    placed.push(res.placed);
    // As jogadas entram na lista: o filme e a gravação refazem o mapa por elas.
    moves.push([m.q, m.r, m.rot]);
    noteTurn(res);
    while (game.discardIfStuck());
  }
  if (moves.length >= hintMoves()) hud.hint.style.opacity = '0';
  const logic = performance.now() - t0;
  const t1 = performance.now();
  world.placeInstant(placed, game.board);
  const bake = performance.now() - t1;
  hud.renderQuests(game.board.quests, shownTheme());
  refreshTradeMarks();
  minimap.rebuild(game.board.list, shownTheme().terrainColors, game.board.ports);
  frameCamera(true);
  refreshHud(true);
  scheduleGameOver();
  return { logic, bake, tiles: game.board.list.length };
}

let demoClock = 0;
function demoStep(dt: number) {
  demoClock += dt;
  if (demoClock < 0.9 || !game.current) return;
  demoClock = 0;
  const m = game.bestMove();
  if (!m) return;
  hover = { q: m.q, r: m.r };
  while (game.rot !== m.rot) rotate(1);
  updateGhost();
  setTimeout(() => place(m.q, m.r), 380);
}

// ------------------------------------------------------------------ laço

const statsText = { fps: 0, ms: 0, cpu: 0 };
/** Linha da medição de `window.__perf` (FPS mediano), quando alguém pediu. */
let perfNote = '';
let statsClock = 0;
let frames = 0;
let cpuAcc = 0;
/** Soma do JS por passo desde o início (o `?bench` tira a média por nível). */
const benchCpu = { ms: 0, n: 0 };
let last = performance.now();
let ambienceAt = 0;

interface BenchRow {
  mode: string;
  quality: string;
  /** Resolução interna desenhada (pixels) e a densidade usada. */
  res: string;
  ratio: number;
  fps: number;
  /** FPS pela média dos intervalos e pelo 1% de quadros mais lentos (não o percentil isolado). */
  meanFps: number;
  low1Fps: number;
  frameSamples: number[];
  p95Ms: number;
  /** Tempo de JS por quadro (lógica do jogo e envio dos comandos à GPU), em ms. */
  cpuMs: number;
  /** Tempo de GPU por quadro (timestamp query): mediana e p95, ou null quando o navegador não oferece. */
  gpuMs: number | null;
  gpuP95Ms: number | null;
  gpuMeanMs: number | null;
  gpuSamples: number[];
  gpuPasses: { label: string; ms: number[] }[];
  calls: number;
  triangles: number;
  /** Quanto sobra do orçamento de 16,7 ms (60 qps). */
  slack: string;
  /** Pior quadro da janela de medição (soluço), em ms. */
  worstMs: number;
  /** Tempo de JS para trocar o fantasma de casa (média de 3 casas novas), para pôr a peça (`place`) e o pior quadro nos 3 s seguintes (a queda e a montagem), em ms. */
  ghostMs: number;
  placeMs: number;
  landMs: number;
  /** Pior quadro ao aproximar e afastar a câmera (programas de shader compilados no meio da partida apareciam aqui), em ms. */
  zoomWorstMs: number;
}

const pct = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
const round1 = (v: number) => Math.round(v * 10) / 10;
/** Taxas de atualização comuns de monitor: a do `?bench` é a mais próxima do melhor FPS visto. */
const REFRESH_RATES = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240];

/**
 * `?bench`: passa por Baixa, Média, Alta e Ultra no mesmo tabuleiro (semente 7, 60 peças), com a
 * câmera girando devagar, e mostra a tabela num painel com botão de copiar. O resultado também
 * fica em `window.__bench` (`rows` e `done`). O nível é fixo (sem o Auto), para medir o nível puro.
 *
 * O FPS num monitor com v-sync para no refresh (60, 144…) e não diz quanto sobra; por isso a tabela
 * traz também o tempo de CPU e, onde o navegador oferece (timestamp query), o de GPU por quadro.
 * Folga: GPU e CPU dentro de 10 ms; no limite até 16,7 ms; pesado acima disso.
 */
async function runBench() {
  const rows: BenchRow[] = [];
  const out: { done: boolean; seconds: number; rows: BenchRow[]; info: string[]; summary: string } = { done: false, seconds: BENCH_SECONDS, rows, info: [], summary: '' };
  dbg.__bench = out;
  const panel = document.createElement('div');
  panel.className = 'bench';
  document.body.appendChild(panel);
  const info = () => {
    const d = world.drawInfo();
    return [
      `Placa: ${gpuLabel || '?'} (${world.backend === 'webgpu' ? 'WebGPU' : 'WebGL2'}${gpu.vendor ? `, ${gpu.vendor}${gpu.architecture ? ' ' + gpu.architecture : ''}` : ''})`,
      `Navegador: ${navigator.userAgent.replace(/^Mozilla\/5\.0 /, '')}`,
      `Tela: ${screen.width}x${screen.height} (CSS), janela ${d.cssW}x${d.cssH}, densidade do navegador ${d.dpr} (escala do Windows ~${Math.round(d.dpr * 100)}%; tela física ~${Math.round(screen.width * d.dpr)}x${Math.round(screen.height * d.dpr)})`,
      `Medidor de GPU: ${world.gpuOn ? 'sim (timestamp query)' : 'não (o navegador não oferece; só FPS e CPU)'}`,
      `Auto começaria em: ${qualityLabel[autoStart]}`,
    ];
  };
  const head = ['Modo', 'Nível', 'Resolução interna', 'FPS (mediana)', 'FPS (média)', '1% low', 'p95 (ms)', 'Pior quadro (ms)', 'CPU (ms)', 'GPU (ms)', 'GPU média (ms)', 'GPU p95 (ms)', 'Draw calls', 'Triângulos (mil)', 'Fantasma (ms)', 'Jogada (ms)', 'Pico da queda (ms)', 'Pior no zoom (ms)', 'Folga'];
  const cells = (r: BenchRow) => [r.mode, r.quality, `${r.res} (x${round1(r.ratio)})`, String(r.fps), String(r.meanFps), String(r.low1Fps), String(r.p95Ms), String(r.worstMs), String(r.cpuMs), r.gpuMs === null ? 'n/d' : String(r.gpuMs), r.gpuMeanMs === null ? 'n/d' : String(r.gpuMeanMs), r.gpuP95Ms === null ? 'n/d' : String(r.gpuP95Ms), String(r.calls), String(Math.round(r.triangles / 1000)), String(r.ghostMs), String(r.placeMs), String(r.landMs), String(r.zoomWorstMs), r.slack];
  const render = (status: string) => {
    out.info = info();
    const body = rows.map(cells);
    panel.innerHTML = `<h3>Medição (bench)</h3><p></p><ul></ul><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table><p class="sum"></p><button type="button" disabled>Copiar</button>`;
    panel.querySelector('p')!.textContent = status;
    panel.querySelector('p.sum')!.textContent = out.summary;
    const ul = panel.querySelector('ul')!;
    for (const l of out.info) ul.appendChild(Object.assign(document.createElement('li'), { textContent: l }));
    panel.querySelectorAll('tbody tr').forEach((tr, i) => tr.querySelectorAll('td').forEach((td, j) => (td.textContent = body[i][j])));
    const btn = panel.querySelector('button')!;
    btn.disabled = !rows.length;
    btn.onclick = () => {
      const md = [...out.info.map((l) => `- ${l}`), '', `| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...body.map((r) => `| ${r.join(' | ')} |`), '', out.summary].join('\n');
      void navigator.clipboard?.writeText(md).then(() => hud.toast('Tabela copiada.', 'good'), () => hud.toast('Não foi possível copiar.', 'bad'));
    };
  };
  render('Preparando…');
  const rig = world.rig;
  const yaw0 = rig.goalYaw;
  let bestFps = 0;
  // Uma etapa por página facilita medir em lote sem misturar custo de troca de nível com o de desenho.
  const onlyLevel = params.get('benchlevel');
  const plan = benchPlan(params.get('bench')).filter(({ level }) => !BENCH_LEVELS.includes(onlyLevel as Quality) || level === onlyLevel);
  for (const { mode: modeId, level, tiles } of plan) {
    applyQuality(level);
    const label = `${modeById(modeId).name} · ${qualityLabel[level]}`;
    render(`Medindo ${label}… (${BENCH_SECONDS} s)`);
    // Mesmo tabuleiro (semente e peças) em todos os passos: o modo troca a partida, e os testes de jogada do passo anterior não sobram.
    mode = modeById(modeId);
    rulesTheme = theme;
    newGame(BENCH_SEED);
    autoPlace(tiles, true);
    // A virada de era abre a escolha de carta (modal) e trava a jogada: o bench escolhe a primeira e segue.
    while (game.offers.length) game.choose(0);
    hud.hideModal();
    // Um instante para os pipelines do nível compilarem fora da medição.
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    await new Promise((r) => setTimeout(r, 1500));
    const samples: number[] = [];
    world.gpuTake();
    const cpu0 = { ms: benchCpu.ms, n: benchCpu.n };
    const t0 = performance.now();
    let prev = t0;
    await new Promise<void>((resolve) => {
      const step = (now: number) => {
        samples.push(now - prev);
        prev = now;
        rig.goalYaw = yaw0 + ((now - t0) / 1000) * 0.2;
        if (now - t0 < BENCH_SECONDS * 1000) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    samples.shift();
    samples.sort((a, b) => a - b);
    const mid = samples[Math.floor(samples.length / 2)] ?? 0;
    const p95 = pct(samples, 0.95);
    const gpuSample = world.gpuTake();
    const gpuT = gpuSample.frames.sort((a, b) => a - b);
    const average = (a: number[]) => a.length ? a.reduce((s, n) => s + n, 0) / a.length : 0;
    const meanMs = average(samples);
    const low1Ms = average(samples.slice(-Math.max(1, Math.ceil(samples.length * 0.01))));
    const meanFps = meanMs > 0 ? round1(1000 / meanMs) : 0;
    const low1Fps = low1Ms > 0 ? round1(1000 / low1Ms) : 0;
    const gpuMeanMs = gpuT.length >= 5 ? round1(average(gpuT)) : null;
    const cpuMs = benchCpu.n > cpu0.n ? (benchCpu.ms - cpu0.ms) / (benchCpu.n - cpu0.n) : 0;
    const d = world.drawInfo();
    const s = world.stats();
    const gpuMs = gpuT.length >= 5 ? round1(pct(gpuT, 0.5)) : null;
    const gpuP95Ms = gpuT.length >= 5 ? round1(pct(gpuT, 0.95)) : null;
    const fps = mid > 0 ? round1(1000 / mid) : 0;
    const worstMs = round1(samples[samples.length - 1] ?? 0);
    bestFps = Math.max(bestFps, fps);
    // Aproxima e afasta a câmera: o que só aparece de perto (metade fina das plantas, enfeites, casas de perto) e a troca das formas
    // de longe não podem compilar nada no meio da partida (no Ultra as cascatas de sombra compilavam 40 programas no primeiro zoom).
    const dist0 = rig.goalDist;
    let zoomWorst = 0;
    await new Promise<void>((resolve) => {
      const t1 = performance.now();
      let p = t1;
      const f = (now: number) => {
        zoomWorst = Math.max(zoomWorst, now - p);
        p = now;
        rig.goalDist = now - t1 < 2000 ? 5 : now - t1 < 4000 ? 30 : dist0;
        // Espera a câmera voltar à distância de antes: o fantasma, a jogada e a queda são medidos com ela parada.
        if (now - t1 < 5500 || (Math.abs(rig.dist - dist0) > 0.05 && now - t1 < 9000)) requestAnimationFrame(f);
        else resolve();
      };
      requestAnimationFrame(f);
    });
    // Soluços de jogada: trocar o fantasma de casa (no Relevo cada casa é uma peça nova), pôr a peça e o pior quadro da queda e da montagem.
    const front = [...game.board.frontier];
    const picks = [front[0], front[Math.floor(front.length / 2)], front[front.length - 1]].filter((k) => k !== undefined);
    let ghostTotal = 0;
    for (const k of picks) {
      const [q, r] = unkey(k);
      hover = { q, r };
      const t = performance.now();
      updateGhost();
      ghostTotal += performance.now() - t;
      await new Promise<void>((r2) => requestAnimationFrame(() => r2()));
    }
    let placeMs = 0;
    let landMs = 0;
    const best = game.bestMove();
    if (best) {
      hover = { q: best.q, r: best.r };
      while (game.rot !== best.rot) rotate(1);
      updateGhost();
      await new Promise<void>((r2) => requestAnimationFrame(() => r2()));
      const t = performance.now();
      place(best.q, best.r);
      placeMs = performance.now() - t;
      await new Promise<void>((resolve) => {
        const t1 = performance.now();
        let p = t1;
        const f = (now: number) => {
          landMs = Math.max(landMs, now - p);
          p = now;
          if (now - t1 < 3000) requestAnimationFrame(f);
          else resolve();
        };
        requestAnimationFrame(f);
      });
    }
    // Folga: sem o medidor de GPU, só dá para dizer que o quadro cabe quando o FPS encosta no refresh.
    const busy = Math.max(cpuMs, gpuP95Ms ?? 0);
    const slack = gpuP95Ms === null ? (fps < 55 ? 'pesado' : 'cabe (sem medidor de GPU)') : busy <= 10 ? 'folga' : busy <= 1000 / 60 ? 'no limite' : 'pesado';
    rows.push({ mode: modeById(modeId).name, quality: qualityLabel[level], res: `${d.w}x${d.h}`, ratio: d.ratio, fps, meanFps, low1Fps, frameSamples: samples, p95Ms: round1(p95), cpuMs: round1(cpuMs), gpuMs, gpuMeanMs, gpuP95Ms, gpuSamples: gpuT, gpuPasses: gpuSample.passes, calls: s.calls, triangles: s.triangles, slack, worstMs, ghostMs: round1(picks.length ? ghostTotal / picks.length : 0), placeMs: round1(placeMs), landMs: round1(landMs), zoomWorstMs: round1(zoomWorst) });
  }
  rig.goalYaw = yaw0;
  // Sem pelo menos ~24 qps em algum nível não há como adivinhar a taxa do monitor (placa lenta demais, ou software).
  const hz = bestFps >= 24 ? REFRESH_RATES.reduce((a, b) => (Math.abs(b - bestFps) < Math.abs(a - bestFps) ? b : a)) : 0;
  const fits = rows.filter((r) => r.slack === 'folga' || r.slack === 'no limite' || r.slack.startsWith('cabe')).map((r) => `${r.mode} ${r.quality}`);
  out.summary = `${hz ? `Monitor: o melhor FPS parou em ~${hz} Hz.` : 'Monitor: poucos quadros para estimar a taxa.'} Cabem em 16,7 ms (60 qps): ${fits.length ? fits.join(', ') : 'nenhum nível'}. Folga = GPU e CPU até 10 ms.`;
  out.done = true;
  render('Pronto. A câmera girou devagar sobre o mesmo tabuleiro em cada passo.');
}

/** Quão perto do foco da câmera passa o bando de arribação (`Theme.migration`): 0 sem bando, 1 em cima dele. */
function flockNear() {
  const b = world.life.migrantPos();
  if (!b) return 0;
  return THREE.MathUtils.clamp(1 - (Math.hypot(b.x - world.rig.target.x, b.z - world.rig.target.z) - 3) / 12, 0, 1);
}

/**
 * Som de ambiente: a paisagem num raio de 3 casas em volta do foco da câmera. Cada terreno
 * pesa pela fração das bordas, vezes o quanto do raio já tem peça (o vazio é só vento).
 */
function updateAmbience(now: number) {
  if (now - ambienceAt < 500) return;
  ambienceAt = now;
  const [fq, fr] = worldToHex(world.rig.target.x, world.rig.target.z);
  const n = [0, 0, 0, 0, 0, 0];
  let tiles = 0;
  for (const p of game.board.list) {
    if (hexDistance(p.q, p.r, fq, fr) > 3) continue;
    tiles++;
    for (const t of p.edges) n[t]++;
  }
  const area = 37 * 6;
  const share = (t: T, k: number) => Math.min(1, (n[t] / area) * k);
  sfx.setAmbience({
    open: Math.min(1, share(T.Grass, 1.2) + share(T.Field, 1.2)),
    forest: share(T.Forest, 2),
    water: share(T.Water, 4),
    village: share(T.Village, 2.5),
    rail: share(T.Rail, 4),
    near: tiles ? THREE.MathUtils.clamp(1 - (world.rig.dist - world.rig.minDist) / 20, 0, 1) : 0,
    // Cachoeira: 1 a menos de uma casa do foco, cai até 0 a seis casas (a distância no plano até a queda mais próxima).
    fall: THREE.MathUtils.clamp(1 - (world.nearestFall(world.rig.target.x, world.rig.target.z) - 1.5) / 9, 0, 1),
    // Bando de arribação: 1 a menos de 3 unidades do foco (casa e meia), cai até 0 a 15 (umas sete casas e meia), no plano até a ave da frente.
    flock: flockNear(),
  });
}

// Economia de quadros (src/render/framePacing.ts): com o jogo parado (sem entrada e sem nada se
// movendo), desenha a 30 quadros e, depois de 15 s, a 20; sem foco na janela, 20. O mundo continua
// animado, só em menos quadros, e o `dt` do tick é o tempo real decorrido. Qualquer entrada volta
// à taxa cheia na hora. Gravação, foto, ?perf/?bench/?stress e `__perf` desligam a economia.
let lastInput = performance.now();
let winFocused = document.hasFocus();
let measuring = 0;
let lastStep = 0;
let paceFps = 0;
/** Teto do Auto em monitor de alta taxa (framePacing.ts `capFor`), reavaliado uma vez por segundo. */
const refresh = new RefreshMeter();
let capFps = 0;
let capAt = 0;
let prevRaf = 0;
let wasPaced = false;
let stepCount = 0;
const noPacing = params.has('stress') || params.has('perf') || params.has('bench') || params.has('auto') || params.has('demo') || params.get('economia') === '0';
for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart'])
  window.addEventListener(ev, () => (lastInput = performance.now()), { capture: true, passive: true });
window.addEventListener('focus', () => ((winFocused = true), (lastInput = performance.now())));
window.addEventListener('blur', () => (winFocused = false));

/** Peças já estão no canvas; aqui só o que muda sem jogada: missões, sítios e a câmera. */
function mapFrame() {
  const quests = [];
  for (const q of game.board.quests) {
    if (q.state !== 'active') continue;
    quests.push({ q: q.anchor.q, r: q.anchor.r, color: q.kind === 'perfect' ? theme.ui.accent : shownTheme().terrainColors[q.terrain] });
  }
  minimap.frame({
    quests,
    sites: game.board.sites.filter((s) => s.found).map((s) => ({ q: s.q, r: s.r, kind: s.kind })),
    nodes: tradeMarks,
    harbors: game.board.ports.map((p) => ({ ...p, color: HARBORS[p.id].color })),
    corners: world.viewOnGround(),
  });
}

/** Quadros seguidos com erro até o jogo parar e avisar (`halt`): meio segundo a 60 qps. Um quadro que passa zera a conta. */
const FRAME_FAILS = 30;
let frameFails = 0;

function frame(now: number) {
  if (halted) return;
  try {
    if (prevRaf) refresh.push(now - prevRaf);
    prevRaf = now;
    if (now - capAt > 1000) {
      capAt = now;
      capFps = qualityMode === 'auto' ? capFor(refresh.hz) : 0;
    }
    paceFps = targetFps({
      cap: capFps,
      enabled: !noPacing && !measuring && capture.stage === 'play' && !capture.take && !capture.shooting,
      idleMs: now - lastInput,
      focused: winFocused,
      busy: world.isSettling(),
    });
    if (shouldRender(now, lastStep, paceFps)) {
      lastStep = now;
      step(now);
      frameFails = 0;
    }
  } catch (err) {
    // Um quadro que falha não derruba o jogo, o seguinte pode passar. O mesmo erro em todo quadro é outra coisa: a tela ficava
    // parada, o console enchia e ninguém avisava quem joga. O erro segue adiante como sempre (console, smoke).
    if (++frameFails >= FRAME_FAILS) halt('O jogo parou de desenhar', `Um erro se repete a cada quadro e o mapa não pode mais ser atualizado. ${HALT_SAVED}`);
    throw err;
  } finally {
    if (!halted) requestAnimationFrame(frame);
  }
}

// Easter eggs de relógio (hora e data): só cosméticos, fora do save e do replay. Reavalia a cada 5 s;
// ao entrar em vigor o ovo dispara com aviso, e enquanto vale repete o efeito a cada 2 minutos.
const clockOn = new Map<string, number>();
let eggClockAt = 0;
function eggClock(now: number) {
  if (now - eggClockAt < 5000) return;
  eggClockAt = now;
  const eggs = shownTheme().eggs;
  if (!eggs?.length || params.has('stress') || params.has('bench') || params.has('perf')) return;
  const active = new Set(clockEggs(eggs, new Date(), game.board.list.length).map((e) => e.id));
  for (const e of eggs) {
    const since = clockOn.get(e.id);
    if (active.has(e.id)) {
      if (since !== undefined && now - since < 120000) continue;
      world.playEgg(e, world.rig.target.x, world.rig.target.z, since === undefined);
      clockOn.set(e.id, now);
    } else if (since !== undefined) {
      clockOn.delete(e.id);
      if (e.effect.some((f) => f.kind === 'ceu')) world.clearEggSky();
    }
  }
}

// ?timescale=0.05 desacelera o mundo (depuração de animações nas capturas por software).
const timeScale = THREE.MathUtils.clamp(Number(params.get('timescale')) || 1, 0.01, 4);

function step(now: number) {
  const realDt = (now - last) / 1000;
  const dt = Math.min(dtCap(paceFps), realDt) * timeScale;
  last = now;
  // A foto e o vídeo desenham por conta própria.
  if (capture.stage === 'export' || capture.shooting) return;
  tutorial.tick(hud.modalOpen || capture.stage !== 'play' || capture.take !== null || guide !== null);
  const c0 = performance.now();
  input.keyboardCamera(dt);
  noteManual(now);
  if (params.has('demo')) demoStep(dt);
  if (scoutPending && !hud.modalOpen) {
    scoutPending = false;
    world.scout(game.board);
  }
  world.tick(dt);
  eggClock(now);
  if (world.passingWeather !== weatherShown) syncWeatherBtn();
  mapFrame();
  updateAmbience(now);
  if (capture.take && !capture.take.frame(realDt, { x: world.rig.target.x, z: world.rig.target.z, dist: world.rig.dist, yaw: world.rig.yaw, tilt: world.rig.tilt })) capture.stopTake('A gravação chegou a 2 minutos.');
  hud.tick(dt);
  const markers = [];
  for (const q of game.board.quests) {
    if (q.state !== 'active') continue;
    const s = screenOf(q.anchor.q, q.anchor.r, 0.55);
    // O estandarte não tapa a jogada: apaga quando o fantasma passa na peça dele ou numa vizinha.
    const dim = !!hover && hexDistance(hover.q, hover.r, q.anchor.q, q.anchor.r) <= 1;
    // Só aparece com a câmera perto (zoom fechado e peça perto do centro) ou com a lista de missões aberta.
    const w = hexToWorld(q.anchor.q, q.anchor.r);
    const far = !hud.questsOpen && !(world.rig.dist <= QUEST_FLAG_DIST && Math.hypot(w.x - world.rig.target.x, w.z - world.rig.target.z) <= QUEST_FLAG_REACH);
    markers.push({ id: q.id, x: s.x, y: s.y, visible: s.visible, text: questMarker(q), color: q.kind === 'perfect' ? theme.ui.accent : shownTheme().terrainColors[q.terrain], dim, far });
  }
  // Maravilha em obra: etiqueta com a etapa sobre o canteiro.
  const wd = game.board.wonder;
  if (wd && wd.stage < game.rules.wonderStages) {
    const s = screenOf(wd.tile.q, wd.tile.r, 0.9);
    markers.push({ id: 900000, x: s.x, y: s.y, visible: s.visible, text: `⛫ ${wd.stage}/${game.rules.wonderStages}`, color: '#8a6a3a', kind: 'wonder' });
  }
  // Os sítios são carimbos no mapa (World); a etiqueta com a recompensa só aparece com o fantasma em cima.
  const st = hover && game.current ? game.board.siteAt(hover.q, hover.r) : null;
  if (st) {
    const s = screenOf(st.q, st.r, 0.05);
    markers.push({ id: 100000 + st.q * 1000 + st.r, x: s.x, y: s.y + 30, visible: s.visible, text: `${SITE_LABEL[st.kind].icon} ${SITE_LABEL[st.kind].name}: ${siteReward(st.kind)}`, color: '#8a6a3a', kind: st.kind });
  }
  // Nascente escondida já revelada por uma peça de água: a etiqueta aparece com o fantasma em cima (ou a um passo dela).
  if (hover && game.current && game.rules.springs) {
    const sp = game.board.revealedSprings().find((x) => hexDistance(hover!.q, hover!.r, x.q, x.r) <= 1);
    if (sp) {
      const s = screenOf(sp.q, sp.r, 0.05);
      markers.push({ id: 110000 + sp.q * 1000 + sp.r, x: s.x, y: s.y + 30, visible: s.visible, text: `💧 Nascente escondida: rio no nível 1+ aqui rende +${game.rules.hiddenSpringPoints}`, color: '#2f6f8f', kind: 'spring' });
    }
  }
  for (const m of tradeMarks) {
    const s = screenOf(m.q, m.r, 0.2);
    const dim = !!hover && hexDistance(hover.q, hover.r, m.q, m.r) <= 1;
    const text = m.kind === 'both' ? 'mercado · porto' : m.kind === 'market' ? 'mercado' : 'porto';
    markers.push({ id: 500000 + hkey(m.q, m.r), x: s.x, y: s.y, visible: s.visible, text, color: m.kind === 'port' ? '#2f6f8f' : '#6b5344', dim, kind: m.kind });
  }
  for (const p of game.board.ports) {
    const s = screenOf(p.q, p.r, 0.25);
    const harbor = HARBORS[p.id];
    const flag = p.delivered ? '✓' : p.connectedAt !== undefined ? '⌛' : String(p.id + 1);
    const dim = hover?.q === p.q && hover?.r === p.r;
    markers.push({ id: -100 - p.id, x: s.x + 4, y: s.y + 13, visible: s.visible, text: `${flag} ${harbor.name}`, color: harbor.color, dim, kind: 'harbor' });
  }
  // Onde encaixa: some ao colocar a peça ou girar (a chave muda).
  if ((hints || hintJob) && hintsKey !== hintsKeyNow()) clearHints();
  stepHints();
  stepRival();
  if (hints) {
    let boxes: ReturnType<typeof hudBoxes> | null = null;
    hints.forEach((m, i) => {
      const s = screenOf(m.q, m.r, 0.5);
      const turn = (m.rot - game.rot + 6) % 6;
      const girar = turn ? ` · girar ${turn}×` : '';
      // Sugestão fora da janela (a câmera andou depois de pedir): uma seta na borda aponta para ela, e o clique leva a câmera até lá.
      const arrow = edgeArrow(s.x, s.y, innerWidth, innerHeight, HINT_FREE, HINT_PAD, s.behind, (boxes ??= hudBoxes()));
      if (arrow) markers.push({ id: HINT_EDGE_ID + i, x: arrow.x, y: arrow.y, visible: true, text: `${i + 1}º · +${m.points}${hintTiles(m.tiles)}`, color: theme.ui.accent, kind: 'edge', angle: arrow.angle });
      else markers.push({ id: 300000 + i, x: s.x, y: s.y, visible: s.visible, text: `${i + 1}º · +${m.points}${hintTiles(m.tiles)}${girar}`, color: theme.ui.accent, kind: 'score' });
    });
  }
  // Prévia: o total da jogada, e a rota quando ela entra na conta.
  if (scorePeek !== null && hover) {
    const s = screenOf(hover.q, hover.r, 0.55);
    // Em cima, os pontos e de onde vêm; embaixo, as mudanças da paisagem depois que o fantasma para.
    const bits = (t: string) => t.split(' · ').filter(Boolean);
    const { text, sub } = peekLines({ points: scorePeek, ...sourcePeek, extras: [...bits(gainPeek), ...bits(terraPeek), ...bits(waterPeek), ...routePeek.map(routeLabel), ...bits(freightPeek)], scenery: sceneryLabels(world.nbInfo) });
    markers.push({ id: 210000, x: s.x, y: s.y, visible: s.visible, text, sub, color: theme.ui.accent, kind: 'score', pulse: guide?.mark === 'etiqueta' });
  }
  // Primeira jogada guiada: um anel na casa que mais rende com a peça como está.
  if (guide?.mark === 'anel' && game.current && !hud.modalOpen) {
    const cell = guideTarget();
    if (cell) {
      const c = hexToWorld(cell.q, cell.r), y = world.heightOf(cell.q, cell.r) + 0.05;
      const mid = world.project(c.x, y, c.z);
      let w = 0, h = 0;
      for (let i = 0; i < 6; i++) {
        const p = world.project(c.x + HEX_R * 0.62 * Math.cos(i * Math.PI / 3), y, c.z + HEX_R * 0.62 * Math.sin(i * Math.PI / 3));
        w = Math.max(w, 2 * Math.abs(p.x - mid.x));
        h = Math.max(h, 2 * Math.abs(p.y - mid.y));
      }
      markers.push({ id: 320000, x: mid.x, y: mid.y, visible: mid.visible, text: '', color: theme.ui.accent, kind: 'ring', w, h });
    }
  }
  // Influência das construções: o ganho aparece com o fantasma numa casa contornada.
  const inf = hover && game.current && !st ? game.board.influenceAt(hover.q, hover.r, game.current.edges) : null;
  if (inf?.points) {
    const s = screenOf(hover!.q, hover!.r, 0.05);
    const y = s.y + 30 + (st ? 32 : 0);
    markers.push({ id: 200000, x: s.x, y, visible: s.visible, text: `✦ +${inf.points} · ${inf.kinds.map((k) => theme.synergy[k.kind]).join(', ')}`, color: theme.ui.accent, kind: 'influence' });
  }
  hud.updateMarkers(markers);
  const overChip = !(overSeen && isOver() && !hud.modalOpen && capture.stage === 'play');
  if (overBtn.hidden !== overChip) overBtn.hidden = overChip;
  const cpuStep = performance.now() - c0;
  cpuAcc += cpuStep;
  benchCpu.ms += cpuStep;
  benchCpu.n++;
  frames++;
  statsClock += realDt;
  if (statsClock >= 0.5) {
    statsText.fps = frames / statsClock;
    statsText.ms = (statsClock / frames) * 1000;
    statsText.cpu = cpuAcc / frames;
    frames = 0;
    statsClock = 0;
    cpuAcc = 0;
    if (!hud.stats.hidden) {
      const s = world.stats();
      hud.stats.textContent = [
        `FPS ${statsText.fps.toFixed(0)}  (${statsText.ms.toFixed(1)} ms)`,
        `CPU/quadro ${statsText.cpu.toFixed(2)} ms`,
        ...(world.gpuOn ? [`GPU/quadro ${world.gpuAvg.toFixed(1)} ms`] : []),
        `draw calls ${s.calls}`,
        `triângulos ${(s.triangles / 1000).toFixed(0)} mil`,
        `peças ${game.board.list.length} · blocos ${s.chunks}`,
        `instâncias ${s.instances.toLocaleString('pt-BR')}`,
        `qualidade ${qualityLabel[qualityMode]}${qualityMode === 'auto' ? ` (${autoNote()})` : ''}`,
        `placa ${gpuLabel || '?'}`,
        `taxa-alvo ${paceFps ? `${paceFps} qps (${isEconomy(paceFps) ? 'economia' : 'teto do Auto'})` : `cheia${world.settlingWhy() ? ` (${world.settlingWhy()})` : ''}`}`,
        `monitor ${refresh.hz ? `~${refresh.hz} Hz` : '?'}`,
        ...(perfNote ? [perfNote] : []),
      ].join('\n');
    }
    dbg.__stats = { ...statsText, ...world.stats(), tiles: game.board.list.length, quality: world.quality, res: dynres.scale, pace: paceFps, steps: stepCount, settling: world.settlingWhy(), gpu: gpuLabel, gpuMs: world.gpuAvg };
    if (capture.take) capture.updateCameraBtn();
  }
  stepCount++;
  // Tela de abertura: sai no 2º quadro (o primeiro compila os shaders da cena e pode sair incompleto).
  if (stepCount === 2) bootDone();
  // Quadros espaçados pela economia não dizem nada sobre a velocidade da placa.
  if (!isEconomy(paceFps) && !wasPaced) adaptQuality(realDt, now);
  wasPaced = isEconomy(paceFps);
}

// ------------------------------------------------------------------ início

/** Retoma a partida guardada pelo replay; devolve false se ela não bate com as regras de agora (e avisa). */
function resume(s: Save): boolean {
  rulesTheme = themeById(s.rulesId);
  mode = modeById(s.mode);
  voyageSettings = s.voyage ?? DEFAULT_VOYAGE;
  const ok = newGame(s.seed, s.moves, s.score, s.undone, s.specials, s.sessionId);
  if (ok && s.moves.length) hud.toast(`Partida retomada · ${s.moves.length} peças`);
  else if (!ok) hud.toast('A partida salva é de uma versão anterior e não pôde ser retomada. Começando outra.');
  return ok;
}

/** O cartão que pergunta, quando um link abre outra partida por cima de uma em andamento (`heldSave`). */
function askLinked(s: Save) {
  hud.showModal(`<h2>Abrir a partida do link?</h2>
    <p>Este link abre outra partida (${mode.name} · ${theme.name}). Você tem uma partida em andamento: ${s.moves.length} peças, ${s.score.toLocaleString('pt-BR')} pontos (${modeById(s.mode).name} · ${themeById(s.rulesId).name}).</p>
    <p class="muted">Só uma partida fica guardada por vez. A sua continua guardada até você escolher aqui ou pôr a primeira peça na partida do link.</p>
    <div class="row"><button class="primary" type="button" data-act="link-keep">Continuar a minha partida</button><button class="secondary" type="button" data-act="link-go">Abrir a partida do link</button></div>`);
}

/** A resposta do cartão do link: `keep` volta à partida guardada, senão a do link passa a ser a guardada. */
function answerLinked(keep: boolean) {
  const s = heldSave;
  heldSave = null;
  hud.hideModal();
  if (!s) return;
  if (!keep) {
    persist();
    if (mode.id === 'entrepostos' && !linkedFreight) showFreight(true);
    return;
  }
  // A paisagem volta a ser a de quem joga (o link pode ter trazido outra), e o endereço perde o link: recarregar não pergunta de novo.
  theme = dressed(themeById(store.get('theme')));
  store.set('hinted', heldHinted);
  if (!resume(s)) {
    rulesTheme = theme;
    newGame();
  }
  try {
    history.replaceState(null, '', location.pathname);
  } catch {
    /* página sem endereço próprio (prévia embutida): fica como está */
  }
}

function start(data: unknown) {
  const hotData = data as (Partial<Save> & { theme?: string }) | undefined;
  if (hotData?.theme) theme = dressed(themeById(hotData.theme));
  applyQuality(qualityMode);
  let saved = special ? null : (validSave(hotData) ?? readSave());
  const mine = saved;
  // Um link com ?seed= (desafio) vence a partida salva de outra semente.
  const wantSeed = params.has('bench') ? BENCH_SEED : Math.floor(Number(params.get('seed'))) || 0;
  if (saved && wantSeed > 0 && saved.seed !== wantSeed) saved = null;
  // O link da partida (J4.5) traz semente, modo e tema: um save da mesma semente em outro modo ou tema é outra partida.
  if (saved && wantSeed > 0 && ((params.has('mode') && saved.mode !== mode.id) || (params.has('theme') && saved.rulesId !== theme.id))) saved = null;
  // O modo, a carta e o frete do link têm precedência sobre um save diferente.
  const modeOverride = linkedMode === 'entrepostos' ? linkedMode : hashMode?.id;
  if (saved && modeOverride && saved.mode !== modeOverride) saved = null;
  if (saved?.mode === 'entrepostos' && ((linkedChart && saved.voyage?.layout !== linkedChart) || (linkedFreight && saved.voyage?.freight !== linkedFreight))) saved = null;
  // O link venceu uma partida em andamento: ela fica guardada (`heldSave`) até quem joga dizer qual das duas quer.
  if (!saved && mine && mine.moves.length >= KEEP_MOVES) {
    heldSave = mine;
    heldHinted = store.get('hinted');
  }
  const resumed = saved ? resume(saved) : false;
  if (!resumed) {
    rulesTheme = theme;
    if (mode.id === 'entrepostos') voyageSettings = { layout: linkedChart ?? DEFAULT_VOYAGE.layout, freight: linkedFreight ?? DEFAULT_VOYAGE.freight };
    if (bloomTour) {
      guide = new Guide(mode.rules.matchPoints ?? 12, false, mode.id, true);
      renderGuide();
      newGame(BLOOM.seed, BLOOM.start, undefined, 0, []);
      const back = document.getElementById('btn-new')!;
      back.textContent = 'Prática';
      back.title = 'Voltar ao jogo ou recomeçar a prática';
    } else newGame(wantSeed > 0 ? wantSeed : undefined);
    if (mode.daily && !special) announceDaily();
  }
  // `?vbuf`: liga a contagem de buffers de vértice por malha antes de qualquer quadro (ver render/vbuf.ts).
  if (params.has('vbuf')) {
    world.watchVbuf();
    dbg.__vbuf = (n?: number) => world.vbufReport(n);
  }
  if (params.has('stress')) {
    const r = autoPlace(Number(params.get('stress')) || 1000, true);
    hud.stats.hidden = false;
    hud.toast(`Teste de carga: ${r.tiles} peças · lógica ${r.logic.toFixed(0)} ms · montagem ${r.bake.toFixed(0)} ms`);
    dbg.__load = r;
  } else if (params.has('bench')) autoPlace(BENCH_TILES, true);
  else if (params.has('auto')) autoPlace(Number(params.get('auto')) || 40, false);
  if (params.has('debug')) hud.stats.hidden = false;
  applyA11y();
  // Legibilidade: decorações pretas sobre chão branco (vilas, construções e marcos precisam ler de longe).
  if (params.has('silhueta')) U.silhouette.value = 1;
  if (params.has('valor')) P.valor.value = 1;
  // `?nitidez=base` (ou `#nitidez=base`): a nitidez e o desfoque de miniatura de antes, para capturas antes e depois com o mesmo build.
  if (params.get('nitidez') === 'base') {
    P.sharpness.value = SHARP_BASE;
    P.crisp.value = 0;
  }
  // `?nitidez=meia` (e `base`): o desfoque de miniatura troca pela cópia em meia resolução logo que a máscara sai do zero, como
  // antes de 05/12/2026 (o alto e o pé da tela saíam moles no zoom de jogo).
  if (params.get('nitidez') === 'base' || params.get('nitidez') === 'meia') P.blurPx.value = 0;
  // `?lente=base` (ou `#lente=base`): a franja colorida da lente de antes (em fração da largura, sem teto), para capturas antes e depois.
  if (params.get('lente') === 'base') P.lensBase.value = 1;
  // `?foco=base` (ou `#foco=base`): o foco de antes da A5 (a faixa nítida que não olha a ilha e o pé da tela que amolece em 4K).
  if (params.get('foco') === 'base') {
    world.isleFocus = false;
    P.blurRows.value = 0;
  }
  // `?lajes=base` (ou `#lajes=base`): as casas vazias com a laje cheia de antes, em vez do contorno em repouso (antes e depois com o mesmo build).
  if (params.get('lajes') === 'base') world.slotsRest = false;
  // `?nevoa=base` (ou `#nevoa=base`): a névoa rasteira de antes, que cobria o mar e a ilha no amanhecer e no entardecer.
  if (params.get('nevoa') === 'base') FOG.mistBanks.value = 0;
  // `?brilho=base` (ou `#brilho=base`): o brilho do sol no mar sem o teto pela variação da normal no pixel.
  if (params.get('brilho') === 'base') world.seaGlintCap = false;
  if (params.has('calcada')) U.pave.value = 1;
  // Pacote de arte (A1 e A2): sem a chave, o padrão (a A1 e a luz de pintor); `?arte=1` só o mar, o entorno, a tabela e a sombra;
  // `?arte=1,pintor,traco` também o traço fino; `?arte` sem valor compila com tudo desligado, para `__arte` ligar e desligar na mesma
  // carga. `?traco=240..1080`: divisor da largura do traço.
  if (!arteBase) world.setArte(parseArte(params.get('arte') ?? ARTE_PADRAO));
  {
    const td = numQ('traco', 240, 1080);
    if (td !== undefined) P.inkDiv.value = td;
  }
  // Mundo em miniatura (docs/propostas/miniatura/): a opção "Maquete" de Aa ou `?miniatura` (`miniParts`, acima). `__mini()` devolve o centro
  // e o raio da base e onde anda a joaninha (só os números do foco com a base desligada), e deixa mexer no foco sem recompilar.
  if (miniParts().length) world.setMiniatura(miniParts());
  dbg.__mini = (o) => {
    if (o?.dead !== undefined) P.macroDead.value = o.dead;
    if (o?.near !== undefined) P.macroNear.value = o.near;
    if (o?.span !== undefined) P.macroSpan.value = o.span;
    if (o?.radius !== undefined) P.macroRadius.value = o.radius;
    return { ...world.miniInfo(), dead: P.macroDead.value, span: P.macroSpan.value, radius: P.macroRadius.value };
  };
  dbg.__pools = () => world.poolReport();
  dbg.__ground = () => world.groundMemory();
  // Tempo de GPU por quadro e por passe (`?gpu` ou `?bench`): `__gpu()` devolve o acumulado desde a última chamada.
  dbg.__gpu = () => ({ on: world.gpuOn, ...world.gpuTake(), draw: world.drawInfo() });
  // Medição para o PC de quem joga: `window.__perf(5)` ou `?perf`. A mediana ignora um quadro lento.
  dbg.__perf = (seconds = 5) =>
    new Promise((resolve) => {
      const n = Math.min(30, Math.max(1, Number(seconds) || 5));
      measuring++;
      const cpu0 = { ...benchCpu };
      const samples: number[] = [];
      let prev = performance.now();
      const stop = prev + n * 1000;
      const sample = (now: number) => {
        samples.push(now - prev);
        prev = now;
        if (now < stop) requestAnimationFrame(sample);
        else {
          const stable = samples.slice(1).sort((a, b) => a - b);
          const mean = (a: number[]) => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
          const meanMs = mean(stable);
          const low1Ms = mean(stable.slice(-Math.max(1, Math.ceil(stable.length * 0.01))));
          samples.sort((a, b) => a - b);
          const mid = samples[Math.floor(samples.length / 2)] ?? 0;
          const p95 = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.95))] ?? 0;
          const result = {
            fps: mid > 0 ? Math.round(1000 / mid) : 0,
            frameMs: Math.round(mid * 10) / 10,
            p95Ms: Math.round(p95 * 10) / 10,
            frames: samples.length,
            ...dbg.__stats,
            meanFps: meanMs > 0 ? round1(1000 / meanMs) : 0,
            low1Fps: low1Ms > 0 ? round1(1000 / low1Ms) : 0,
            cpuMeanMs: benchCpu.n > cpu0.n ? (benchCpu.ms - cpu0.ms) / (benchCpu.n - cpu0.n) : 0,
            frameSamples: stable,
          };
          measuring--;
          perfNote = `medição ${result.fps} FPS (mediana) · p95 ${result.p95Ms} ms`;
          dbg.__perfResult = result;
          hud.stats.hidden = false;
          resolve(result);
        }
      };
      requestAnimationFrame(sample);
    });
  if (params.has('bench')) void runBench();
  if (params.has('perf')) void dbg.__perf!(5);
  if (params.has('gallery')) dbg.__gallery = world.showGallery(params.get('gallery') ?? undefined, ['0', '1', '2', '3'].includes(params.get('era') ?? '') ? Number(params.get('era')) : undefined, (['0', '1', '2'].includes(params.get('lod') ?? '') ? Number(params.get('lod')) : 0) as 0 | 1 | 2);
  // `?yaw=` (radianos) e `?zoom=` (distância da câmera) só valem como número de verdade (invariante 12): com `Number()` direto,
  // um valor torto deixava a câmera em NaN e a tela vazia, sem erro nenhum. O zoom fica nos limites da própria câmera.
  const yawQ = numQ('yaw', -1e6, 1e6);
  const zoomQ = numQ('zoom', world.rig.minDist, world.rig.maxDist);
  if (yawQ !== undefined) world.rig.yaw = world.rig.goalYaw = yawQ % (Math.PI * 2);
  if (zoomQ !== undefined) world.rig.dist = world.rig.goalDist = zoomQ;
  // Inclinação guardada (ajuste em radianos) ou pedida pela URL (graus acima do chão, para capturas).
  const savedTilt = Number(store.get('tilt'));
  if (store.get('tilt') !== null && Number.isFinite(savedTilt) && Math.abs(savedTilt) <= 1) world.rig.tilt = world.rig.goalTilt = world.rig.clampTilt(savedTilt);
  frameMaquete(true);
  const pitchDeg = Number(params.get('pitch'));
  if (params.has('pitch') && Number.isFinite(pitchDeg) && pitchDeg >= PITCH_MIN * THREE.MathUtils.RAD2DEG - 1e-6 && pitchDeg <= PITCH_MAX * THREE.MathUtils.RAD2DEG + 1e-6) {
    world.rig.tilt = world.rig.goalTilt = pitchDeg * THREE.MathUtils.DEG2RAD - world.rig.basePitch(world.rig.goalDist);
  }
  if (params.has('focus')) dbg.__focus!(Number(params.get('focus')));
  if (params.has('coast')) dbg.__coast!(Number(params.get('coast')) || 0);
  // ?spring=i centraliza na i-ésima nascente (modo Relevo); ?spring=mar.i, no i-ésimo lago que a água alcançou.
  if (params.has('spring')) {
    const [a, b] = (params.get('spring') ?? '').split('.');
    dbg.__water!(Number(a === 'mar' ? b : a) || 0, zoomQ, a === 'mar');
  }
  // ?step=rail ou ?step=water.1 (a i-ésima borda entre níveis): centraliza na rampa ou na cachoeira.
  if (params.has('step')) {
    const [k, i] = (params.get('step') ?? '').split('.');
    dbg.__step!(k === 'water' || k === 'field' ? k : 'rail', Number(i) || 0);
  }
  // ?cordada=i: centraliza na i-ésima trilha de cordada e solta a subida (capturas; inteiro de 0 a 99, o resto é ignorado).
  if (params.has('cordada')) {
    const i = Number(params.get('cordada'));
    if (Number.isInteger(i) && i >= 0 && i < 100) dbg.__cordada!(i);
  }
  // ?at=3,-3: centraliza na casa (q, r) (capturas de uma peça específica; combine com ?zoom=).
  if (params.has('at')) {
    const [q, r] = (params.get('at') ?? '').split(',').map(Number);
    if (Number.isInteger(q) && Number.isInteger(r)) dbg.__goto!(q, r);
  }
  // ?fall=1: centraliza na i-ésima cachoeira assentada (de frente, vista da casa mais baixa).
  if (params.has('fall')) dbg.__fall!(Number(params.get('fall')) || 0);
  if (heldSave) askLinked(heldSave);
  else if (!special && !resumed && mode.id === 'entrepostos' && !linkedFreight) showFreight(true);
  // A primeira visita começa jogando: a dica "Monte a paisagem" e a faixa de controles ensinam o primeiro lance,
  // e as outras dicas chegam quando o assunto acontece. A ajuda inteira fica no "?" (antes abria sozinha, com cinco abas).
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
}

// Ganchos de depuração e de captura (`window.__*`): src/debugHooks.ts. O estado que muda chega por getter, na hora.
installDebugHooks({
  world,
  hud,
  capture,
  weatherOrder: WEATHER_ORDER,
  autoPlace,
  chooseBlessing,
  newGame,
  place,
  rotate,
  screenOf,
  setWeather,
  showGameOver,
  shownTheme,
  undo,
  updateGhost,
  get game() {
    return game;
  },
  get moves() {
    return moves;
  },
  get undone() {
    return undone;
  },
  get hover() {
    return hover;
  },
  set hover(v) {
    hover = v;
  },
  get rotSteps() {
    return rotSteps;
  },
  set rotSteps(v) {
    rotSteps = v;
  },
});

// Mesa de ajuste (src/ferramentas/): só no build de ferramentas. No build do jogo o modo é outro, a condição vira falsa e o
// import sai do pacote inteiro (`node scripts/ferramentas.mjs` confere que o jogo não leva a mesa).
// O `ajuste=` (valores que o botão "copiar" escreve) é lido aqui, como todo parâmetro, e limpo pela lista fixa de src/ferramentas/valores.ts.
// Não é `mesa=`: esse é o ensaio `?mesa=clara` (boardClarity.ts), que a mesa de ajuste também pode abrir.
if (import.meta.env.MODE === 'ferramentas') void import('./ferramentas/mesa').then((m) => m.instalaMesa(world, params.get('ajuste') ?? hashParams.get('ajuste')));

const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;
hot?.snapshot?.(() => ({ ...snapshot(), theme: theme.id }));
if (hot?.ready) hot.ready(start);
else start(hot?.data);

// Service worker: jogar sem internet e instalar no celular. Só em https/localhost, nunca nos modos
// de medida e de captura, e em silêncio quando a página roda sem os arquivos vizinhos (artifact).
if ('serviceWorker' in navigator && isSecureContext && /^https?:$/.test(location.protocol) && !special && !params.has('bench')) {
  // O `await createWorld()` do topo faz este trecho rodar depois do `load`: sem a checagem o callback nunca dispara.
  const registerSw = () => void navigator.serviceWorker.register('./sw.js').catch(() => {});
  if (document.readyState === 'complete') registerSw();
  else window.addEventListener('load', registerSw, { once: true });
}
