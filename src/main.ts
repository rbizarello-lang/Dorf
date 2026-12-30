import { setCrowns } from './render/crowns';
import * as THREE from 'three/webgpu';
import { Sfx } from './audio';
import { ambience } from './ambience';
import { SEASON_NAME, seasonAt } from './core/seasons';
import { type PlaceResult, type Rules } from './core/board';
import { hasLevels, isTopLevel } from './core/levels';
import { eraNameOf, levelNames } from './themes/progress';
import { Game } from './core/game';
import { MODES, dailyRule, dailySeed, modeById, type Mode, type ModeId } from './core/modes';
import { replayGame, type MoveRec } from './core/replay';
import { CHARTS, FREIGHT_CONTRACTS, HARBORS } from './core/ports';
import { gameUrl } from './core/share';
import { VOLUME_STEP, parseVolumes, volumeText, type Volumes } from './ui/volume';
import type { SiteKind } from './core/sites';
import { SPECIAL_KINDS, type SpecialKind } from './core/specials';
import { T, rotateEdges } from './core/tiles';
import { DIRS, hexDistance, HEX_R, hexToWorld, hkey, opposite, unkey } from './core/hex';
import { routeMarks, type RouteHit, type RouteMark } from './core/routes';
import { PITCH_MAX, PITCH_MIN } from './render/cameraRig';
import { RefreshMeter, capFor, dtCap, isEconomy, shouldRender, targetFps } from './render/framePacing';
import { onGraphicsLost } from './render/gpu';
import { A as FOG } from './render/atmosphere';
import { MINI_DEFAULT, MINI_SETS, type MiniPart } from './render/maquete';
import { boardClarity, lakeStudy, massifStudy, themeFlags } from './render/boardClarity';
import { ARTE_PADRAO, enableArte, parseArte } from './render/arte';
import { FX_FLAGS, INK_SOFT, P, SHARP_BASE, postOptions } from './render/post';
import { U } from './render/materials';
import { canReturn, needsWebGL, phoneProfile } from './render/phone';
import { PILE } from './render/preview';
import { LUZ, setLanding, World, type Luz } from './render/world';
import { LOW_SUN } from './render/skyPalette';
import { setSeamOff } from './render/placeEffects';
import { setArrozalBase, setForestBase, setRowBase, setStreetBase, setYardBase } from './render/tileBuilder';
import { setCloudsBase } from './render/clouds';
import { NIGHT_FRAME } from './render/nightLight';
import { setJardins } from './render/kits/jardins';
import { setCoreBase } from './render/villageMark';
import { setMarkLightsBase } from './render/kits/luzes';
import { setPeakBase } from './render/relief';
import { setLanternBase, setTreeBase, setTurfStudy } from './render/lib';
import { brasil, BRASIL_LANDMARK_BASE } from './themes/brasil';
import { egito, EGITO_GROUND_BASE } from './themes/egito';
import { novainglaterra } from './themes/novainglaterra';
import { migrateBests } from './themes/legacy';
import { THEMES, restoreColors, restorePalette, restoreSnow, restoreTones, themeById, type Theme } from './themes/themes';
import { vivaPreference, withSafeColors } from './ui/a11y';
import { bannerSvg, dress, validBanner, validHouse, type Banner, type Unlocked } from './ui/banner';
import { cleanFieldbook, marcosGot, marcosOf, rewardsFor, type Fieldbook } from './ui/fieldbook';
import { EMBLEM_NAME, EMBLEM_SVG, FRAME_PALETTE, frameColors } from './ui/frames';
import type { PhotoFrameSpec } from './ui/photoFrame';
import { Capture, download } from './ui/capture';
import { LevelMoment, type LevelInfo } from './ui/levelMoment';
import { quadroFinish, quadroForTheme, quadroPng } from './ui/quadroFim';
import { plural, pluralWord } from './ui/plural';
import { Hud } from './ui/hud';
import { edgeArrow, lastPieceNote, peekLines, questMarker, sceneryLabels } from './ui/questText';
import { siteText, stackGrows } from './ui/placeNotes';
import { edgeTint } from './ui/edgeTint';
import { bindPasseio } from './ui/passeio';
import { POSTER_KEYS, bindInput } from './ui/input';
import type { ScreenCell } from './ui/keyCells';
import { persist as requestPersistence, safeWrite, once, SAVE_FAIL_NOTICE } from './ui/storage';
import { Progress, specialName } from './ui/progress';
import { bestAfterUndo, ownBest, parseBest } from './ui/record';
import { modeTip } from './ui/tutorial';
import { BLOOM } from './ui/guide';
import { blessingCard } from './ui/eraChoice';
import { rewards } from './ui/rewards';
import { hintJobs } from './ui/hintJobs';
import { HintStock, hintLabel, hintsEarned, hintSource } from './ui/hintStock';
import { Milestones, levelTiles, type MilestoneState } from './ui/milestones';
import { cropName } from './ui/cropNames';
import { tileCrop } from './render/tileBuilder';
import { coach } from './ui/coach';
import { Minimap, type TurnNote } from './ui/minimap';
import { SAVE_VERSION, gameRules, newSessionId, parseSave, validSave, type Save } from './ui/save';
import { dbg, installDebugHooks } from './debugHooks';
import { almanac } from './ui/almanac';
import { announcements } from './ui/announce';
import { SOUND, skyButtons } from './ui/skyButtons';
import { WEATHER_LABEL } from './ui/weather';
import { help } from './ui/help';
import { backup } from './ui/backup';
import { autoplay } from './autoplay';
import { endNotes } from './ui/endNotes';
import { gameOver } from './ui/gameOver';
import { QUALITIES, QUALITY_NOTE, QualityControl, pickQ, qualityLabel, type QualityMode } from './quality';
import { BENCH_SEED, BENCH_TILES, benchCpu, measurePerf, perf, runBench } from './bench';
import { DEFAULT_VOYAGE, VoyagePanel, chartId, freightDialog, freightId, type Voyage } from './ui/voyage';
import { cameraFraming } from './ui/cameraFraming';
import { followNow, followWanted } from './ui/follow';
import { SceneWatch, cleanScenes, inviteText, sceneName } from './ui/scenes';
import { DROVES } from './render/kits/tropa';
import { FETES } from './render/fete';
import { cleanSecrets, secretCount, secretKey, validSecret } from './ui/secrets';
import { frameBoard, hudBoxes } from './ui/frameBoard';
import './ui/style.css';
import './ui/voyage.css';
import { UI_MODES, setRetalho } from './ui/retalho';
import { CHAO_CAMPO, CLIFF, LAVOURAS, RIO, setLavoura, type Lavoura } from './render/tileBuilder';

// ------------------------------------------------------------------ estado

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
// A prévia publicada não recebe parâmetros de URL, só o #hash: `#bench`, `#bench=relevo`, `#bench=grande`, `#benchlevel=ultra`, `#benchtiles=300`, `#gpu` e `#debug` valem como o `?` deles.
// Só nomes e valores conhecidos (invariante 12); a query, quando existe, vence o hash.
{
  const HASH_FLAGS: Record<string, readonly string[] | undefined> = { bench: ['', 'tudo', 'classico', 'relevo', 'grande'], benchlevel: ['low', 'medium', 'high', 'ultra'], benchtiles: ['45', '60', '300', '1000'], gpu: [''], debug: [''], passeio: ['0'], casas: ['base'], solo: ['base'], po: ['base'], rastros: ['base'], tempestade: ['base'], encostas: ['0', '1'], viva: ['0', '1'], luz: ['base', 'diorama'], luzes: ['base'], relevo: ['base', 'suave'], talude: ['base'], chao: ['egito-base'], vilachao: ['base'], campo: ['base'], ciclo: ['0', '20', '60'], rio: ['base'], grade: ['base'], vazio: ['base'], barranco: ['base'], luar: ['base'], cintilo: ['base'], marco: ['brasil-base'], clareira: ['base'], valor: [''], calcada: [''], nitidez: ['base', 'meia'], lajes: ['base'], nevoa: ['base'], brilho: ['base'], camadas: ['0', '1', '2', '3'], lavoura: ['base', 'sorteada'], momento: ['0'], quadra: ['base'], miolo: ['base'], jardim: ['base'], realce: ['0'], pouso: ['base', 'curto'], fachada: ['base'], vidro: ['base'], serra: ['base'], falesia: ['base'], nuvens: ['base'], noite: ['base'], poente: ['base'], paleta: ['base'], bichos: ['base'], neve: ['base'], tom: ['base'], vida: ['base', 'leva1', 'leva2', 'leva3', 'leva4', 'leva5'], pilha: ['base'], quina: ['base'], tinta: ['base'], taau: ['0'], longe: ['base'], miniatura: ['0', ...MINI_SETS], nativa: ['0', '1'], celular: ['0', '1'], lente: ['base'], arquitetura: ['base'], maravilha: ['base'], vegetacao: ['base'], arvores: ['base'], arrozal: ['base', 'patamar', 'plano'], gelo: ['base'], aves: ['base'], estacao: ['0', '1', '2', '3'], serras: ['0'], tulipas: ['base'], fusao: ['0', '1'], vento: ['0', '1'], arte: ['', 'base', '1', 'tudo', 'pintor', 'traco', '1,pintor', '1,traco', 'pintor,traco', '1,pintor,traco'], foco: ['base'], brisa: ['0', '1'], cresce: ['0', '1'], ui: [...UI_MODES], quadro: ['', 'pintura'], amplia: ['fsr'] };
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
  U.tulipMatte.value = 0;
  // Também na volta do `?tom=base`, que as duas chaves podem vir juntas.
  for (const th of THEMES) for (const look of [th.seasonLook, th.tomBefore?.seasonLook].flatMap((s) => Object.values(s ?? {}))) if (look) delete look.fieldRest;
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
hud.questTiles = (q) => (stackGrows(game.rules) ? game.board.questTiles(q) : 0);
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
// Perfil de celular (padrão nos iPhones; `?celular=1` liga e `?celular=0` desliga em qualquer aparelho, `src/render/phone.ts`): a Alta reconstruída até os pixels da tela,
// o Auto que entende o Modo Pouca Energia e as defesas do WebKit. Lida antes de o mundo nascer, porque escolhe o WebGL2 nos antigos.
const phone = phoneProfile(params.get('celular'), { vendor: navigator.vendor ?? '', coarse: coarsePointer, side: Math.min(screen.width, screen.height) });
// Pacote de arte da direção de arte (A1 e A2, `src/render/arte.ts`): os nós entram nos shaders e no pós antes de o mundo nascer. As
// partes ligadas vêm da lista fixa (`parseArte`, invariante 12); sem `?arte`, as do padrão (`ARTE_PADRAO`). `?arte=base` (ou
// `#arte=base`) não compila o pacote: o jogo de antes dele, para comparar.
const arteBase = params.get('arte') === 'base';
if (!arteBase) enableArte();
CHAO_CAMPO.continuo = !arteBase;
// `?rio=base` (ou `#rio=base`): o rio de antes, com a correnteza cortada na emenda e a ilhota no canto de três peças de rio.
RIO.continuo = params.get('rio') !== 'base';
async function createWorld(): Promise<World> {
  try {
    // ?webgl força o backend WebGL2 (para comparar com o WebGPU).
    const webgl = params.has('webgl') || (phone && needsWebGL({ vendor: navigator.vendor ?? '', webTransport: 'WebTransport' in window }));
    return await World.create(canvas, webgl, params.has('bench') || params.has('gpu'));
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
// O vídeo é desenhado fora do tempo real: o trovão dele não soa no jogo.
if (world.air) world.air.onThunder = (delay, k) => void (capture.stage !== 'export' && sfx.thunder(delay, k));
/**
 * Parada sem volta: a placa de vídeo caiu, ou o quadro falha sem parar. O jogo congelava em silêncio (o three só escreve no
 * console e deixa de desenhar); agora um cartão só, por cima de tudo, diz o que houve e oferece recarregar. A partida é gravada
 * a cada jogada, então quem recarrega continua de onde parou.
 */
let halted = false;
function halt(title: string, text: string) {
  sfx.weather(null);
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
/**
 * No celular o sistema toma a placa de volta com frequência (aba em segundo plano, memória curta): a página recarrega sozinha, já que a
 * partida está guardada, assim que estiver à vista. Se a placa cair de novo logo em seguida, ou se não der para guardar a hora, fica o cartão.
 */
function returnAlone(): boolean {
  const KEY = 'retalhos.volta';
  try {
    if (!canReturn(sessionStorage.getItem(KEY), Date.now())) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  halted = true;
  const go = () => {
    if (document.hidden) return;
    document.removeEventListener('visibilitychange', go);
    // A conta dos dois minutos vale a partir da volta: a placa pode ter caído bem antes, com a aba escondida.
    sessionStorage.setItem(KEY, String(Date.now()));
    location.reload();
  };
  document.addEventListener('visibilitychange', go);
  go();
  return true;
}
onGraphicsLost(() => (phone && returnAlone()) || halt('A placa de vídeo parou de responder', `O navegador ou o sistema reiniciou a placa de vídeo e o mapa não pode mais ser desenhado. ${HALT_SAVED}`));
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
// Acabamentos, cada um com a volta ao de antes: a pilha em placas, a face sombreada da falésia mais quente e o traço leve de longe.
PILE.on = params.get('pilha') !== 'base';
U.wallWarm.value = params.get('quina') === 'base' ? 0 : 1;
INK_SOFT.on = params.get('tinta') !== 'base';
// `?camadas=0|1|2|3` (ou `#camadas=`): detalhes vivos com todas as peças na mesma camada, em vez de a camada crescer com o mapa
// (0 = só o que a peça da fronteira tem; 3 = o miolo). Para capturas da mesma ilha em cada camada, com o mesmo build.
{
  const t = params.get('camadas');
  if (t === '0' || t === '1' || t === '2' || t === '3') world.tierForce = Number(t);
}
// `?bichos=base` (ou `#bichos=base`): as cores de antes dos bichos, marcos e soltos (`Theme.coresBefore`). Vem antes de `paleta`.
if (params.get('bichos') === 'base') restoreColors(THEMES);
// `?tom=base` (ou `#tom=base`): a cor, a luz e o material de antes do acerto de tom (`Theme.tomBefore`). Vem antes de `neve` e `paleta`.
if (params.get('tom') === 'base') {
  restoreTones(THEMES);
  U.tulipMatte.value = 0;
  U.silkKnee.value = 0;
}
// `?neve=base` (ou `#neve=base`): a luz, os telhados e o chão de vila de antes do Inverno (`Theme.neveBefore`). Vem antes de `paleta`,
// que também troca os telhados dele.
if (params.get('neve') === 'base') restoreSnow(THEMES);
// `?paleta=base` (ou `#paleta=base`): as cores de antes da separação entre ilha, entorno e telhados (`Theme.paletteBefore`). Vem antes
// das outras chaves de tema (chão, vegetação, arquitetura), que continuam valendo por cima.
if (params.get('paleta') === 'base') restorePalette(THEMES);
// Campos que as ondas 3 e 4 do estudo da vegetação acrescentaram aos temas: a chave de volta os tira.
const FLORA_OFF = { undergrowth: undefined, leafClumps: undefined, seasonLook: undefined, forestOpen: undefined, hedgerows: undefined, squareTree: undefined, orchard: undefined } satisfies Partial<Theme>;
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
// `?noite=base`: a moldura da noite de antes (cordilheira clara, halo no pé, nuvens mais claras e a pilha em luz de dia).
NIGHT_FRAME.on = params.get('noite') !== 'base';
// `?poente=base`: o amanhecer, a aurora e o pôr do sol de antes, com metade da luz direta e a bruma inteira.
LOW_SUN.on = params.get('poente') !== 'base';
// `?vila=base`: a vila sem os quintais e as muretas do item 3.1 da rodada 2, para capturas antes e depois.
setYardBase(params.get('vila') === 'base');
// `?arrozal=base` (ou `#arrozal=base`): o arrozal em patamares de antes do polimento de 04/12/2026; `?arrozal=patamar`, os patamares
// polidos (rentes ao chão, lâmina drapeada, sebe do chá, colheita). Sem a chave, o campo grande alagado (`Theme.paddyFields`).
{
  const a = params.get('arrozal');
  if (a === 'base' || a === 'patamar') for (const th of THEMES) if (th.arrozalBefore) Object.assign(th, th.arrozalBefore);
  // `?arrozal=plano`: o campo alagado sem os patamares da encosta (`Theme.paddyFields.steps`).
  if (a === 'plano') for (const th of THEMES) if (th.paddyFields) th.paddyFields = { ...th.paddyFields, steps: undefined };
  setArrozalBase(a === 'base');
}
// `?lago=base`: o gelo sob o véu de neve e de cores de antes da segunda rodada (`lakeStudy`), para capturas antes e depois.
if (!lakeStudy) for (const th of THEMES) if (th.lakeBefore) Object.assign(th, th.lakeBefore);
// `?gelo=base` (ou `#gelo=base`): o lago congelado de lâmina (com o buraco em cada planta) e a moita achatada do Inverno de antes de
// 05/12/2026, para capturas antes e depois com o mesmo build. Sem a chave, o gelo no chão (`Theme.iceFields`).
if (params.get('gelo') === 'base') for (const th of THEMES) if (th.iceBefore) Object.assign(th, th.iceBefore);
// `?longe=base` (ou `#longe=base`): numa placa forte, as formas de longe nas distâncias de antes (World.farDetail).
world.farDetail = params.get('longe') !== 'base';
// `?bandeiras=base`: as flâmulas lisas de antes das bandeiras de cada época (`Theme.flag`).
if (!themeFlags) for (const th of THEMES) th.flag = undefined;
// `?serra=base` (ou `#serra=base`): a serra de vertentes convexas e o morro pousado no chão, de antes do relevo no próprio chão (`mound.ts`).
setPeakBase(params.get('serra') === 'base');
// `?macico=base`: o maciço único de antes das famílias (`Theme.relief.form`), com a mata cheia no pé, para capturas antes e depois.
if (!massifStudy) for (const th of THEMES) if (th.relief) th.relief = { ...th.relief, ...th.relief.before, form: undefined, canopy: undefined };
// `?arvores=base` (ou `#arvores=base`): as árvores de antes das de miniatura, para capturas antes e depois com o mesmo build.
setTreeBase(params.get('arvores') === 'base');
setRowBase(params.get('quadra') === 'base');
// Vila com centro (A6): `?miolo=base` volta à vila sem o marco do miolo, sem o ritmo de alturas e com a terra escura sob as casas.
setCoreBase(params.get('miolo') === 'base');
// Casas especiais com jardim e lago (`Theme.jardim`): `?jardim=base` volta à vila sem elas.
setJardins(params.get('jardim') !== 'base');
setSeamOff(params.get('realce') === '0');
// `?pouso=curto` (sem a antecipação) e `?pouso=base` (o pouso de antes, efeitos no clique): o ritmo do pouso lado a lado (landing.ts).
{
  const p = params.get('pouso');
  if (p === 'curto' || p === 'base') setLanding(p);
}
// `?fachada=base`: sem o preenchimento das fachadas em contraluz; `?vidro=base`: as janelas amarelas de dia, como antes.
if (params.get('fachada') === 'base') U.facadeFill.value = 0;
if (params.get('vidro') === 'base') U.dayGlass.value = 0;
// `?chao=base`: o chão dos temas de antes da onda 2 (vila como foco de valor, `Theme.groundBefore`); os telhados ficam os novos.
// `?vilachao=base`: o chão da vila liso de antes, sem quintais, hortas, calçada nem caminhos.
if (params.get('vilachao') === 'base') U.vilaChao.value = 0;
// `?campo=base`: o entorno seco liso de antes, sem relevo pintado nem textura do lugar (`Theme.surroundLook`).
if (params.get('campo') === 'base') U.campo.value = 0;
if (params.get('barranco') === 'base') U.topSlope.value.set(0.55, 0.9);
// `?luar=base`: a copa à noite com o luar igual em todas as faces. `?cintilo=base`: o brilho do sol na água de antes, de longe (forte) e de perto (sem as cintilas).
if (params.get('luar') === 'base') U.leafNight.value = 0;
if (params.get('cintilo') === 'base') {
  U.farGlint.value.set(0.28, 8, 32);
  U.nearGlint.value.set(0, 0);
}
if (params.get('grade') === 'base') U.grade.value.set(90, 100);
if (params.get('vazio') === 'base') U.vazio.value = 0;
if (params.get('chao') === 'base') {
  // O chão próprio da vila (`villageGround`, nos Alpes) cobriria a cor devolvida.
  for (const th of THEMES) if (th.groundBefore) Object.assign(th, { ground: th.groundBefore, villageGround: undefined });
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
/** Conta as trocas da opção: um preparo que termina depois de outra troca não vale. */
let maqueteRequest = 0;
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
// O enquadramento automático (src/ui/cameraFraming.ts): montado antes do painel da viagem, que recebe `focusHarbor` na criação.
const { frameCamera, focusHarbor } = cameraFraming({
  world, params,
  // `coach` nasce mais abaixo; a seta só o chama no enquadramento, com o módulo já avaliado.
  guideTarget: () => guideTarget(),
  get game() { return game; },
  get guide() { return currentGuide(); },
});
const voyagePanel = new VoyagePanel(focusHarbor, () => frameCamera(false), () => showFreight(true));

/**
 * Caderno de campo (J4.1, `src/ui/fieldbook.ts`): os marcos de cada paisagem ficam em `retalhos.caderno` e liberam
 * enfeites dela: o emblema como móvel do brasão, a moldura da foto e a cor da casa. Só cosmético, fora do save.
 */
const THEME_IDS = THEMES.map((t) => t.id);
const hasSecrets = (t: Theme) => !!t.eggs?.length;
const readBook = () => cleanFieldbook(store.get('caderno'), THEME_IDS);
/** As cenas vistas de cada paisagem (`src/ui/scenes.ts`), em `retalhos.cenas`. */
const readScenes = () => cleanScenes(store.get('cenas'), THEME_IDS);
const sceneOf = (t: Theme) => sceneName(t, (k) => DROVES[k].name, (k) => FETES[k].name);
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
      const request = ++maqueteRequest;
      const entering = !hadBase && miniParts().includes('base');
      // A primeira vez compila a base com o jogo andando; ela só aparece pronta (menos na Média, que refaz o pós ao ligar).
      const pending = entering && world.prepareMiniatura();
      const apply = () => {
        if (request !== maqueteRequest) return; // desmarcada enquanto a base se preparava
        // Com uma foto ou um vídeo em curso a moldura não pode surgir no meio dele: espera a volta ao jogo.
        if (pending && (capture.stage !== 'play' || capture.take)) return void setTimeout(apply, 250);
        world.setMiniatura(miniParts());
        if (entering) frameMaquete(false);
        else if (hadBase && !miniParts().includes('base')) unframeMaquete();
      };
      if (pending) {
        hud.toast('Preparando a maquete…');
        void pending.catch((e) => console.warn('Maquete sem preparo', e)).then(apply);
      } else apply();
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
/** A jogada do fantasma cumpre ('good') ou perde ('bad') uma missão: pinta a etiqueta. */
let questPeek: 'good' | 'bad' | undefined;
/** Águas que descem: o que a água da peça do fantasma rende ("água +8", "chega ao mar", "água parada"); vazio sem água. */
let waterPeek = '';
/** Terra contínua: a etiqueta do fantasma leva só o total da jogada e, se ela fecha uma mancha, " · fecha" (o resto o fantasma mostra na paisagem); vazio nos outros modos. */
let terraPeek = '';
/** O "Onde encaixa" foi usado nesta partida do Desafio do dia: o texto de compartilhar avisa (J4.3). A chave `hinted` guarda a semente, para valer depois de recarregar. */
let hinted = false;
/** As peças que a sugestão devolve (R6: a ordem as conta, então a etiqueta as mostra). */
const hintTiles = (n: number) => n > 0 ? ` · +${n} peça${n > 1 ? 's' : ''}` : '';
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
  return frameBoard(world.rig, world.mapLens, pts, undefined, maxGrow);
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
/** Parâmetro numérico da URL: o número dentro da faixa (cortado nas pontas), ou nada se não for um número. */
function numQ(name: string, min: number, max: number): number | undefined {
  const raw = params.get(name);
  if (raw === null || raw.trim() === '') return undefined;
  const v = Number(raw);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : undefined;
}
const urlQuality = params.get('quality');
const debugCinema = urlQuality === 'cinema' && ['debug', 'perf', 'stress', 'auto', 'demo'].some((k) => params.has(k));
const startQuality: QualityMode = debugCinema ? 'cinema' : pickQ(urlQuality) ?? pickQ(store.get('quality')) ?? 'auto';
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
// As ajudas do "Onde encaixa" (src/ui/hintStock.ts). As partidas de teste não gravam o gasto.
const hintStock = new HintStock(special ? { get: () => null, set: () => {} } : store);
const hintsLeft = () => hintStock.left(hintsEarned(game.rules, game.board));
const hintNote = () => hintLabel(hintsLeft(), hintSource(game.rules, game.board.era));
function showHintStock() {
  const left = hintsLeft();
  hud.setHints(left, hintNote(), left === 0 && !hintStock.paid(moves.length));
}
// Os cartões de marco da partida (src/ui/milestones.ts).
const milestones = new Milestones();
const milestoneState = (): MilestoneState => ({
  rules: game.rules, theme, placed: game.placedCount, score: game.board.score, level: game.board.level, levelName, groups: game.board.largestGroups(), production: game.board.production,
});
// "Onde encaixa" e a partida da IA (src/ui/hintJobs.ts): as contas que andam alguns ms por quadro.
const { clearHints, clearStaleHints, stepHints, toggleHints, shownHints, startRival, rivalText, stepRival, rival, rivalDone } = hintJobs({
  hud, store, special, isOver, revealCells, stock: hintStock,
  onSpent() {
    showHintStock();
    hud.say(hintNote());
    offerTip('ajuda');
  },
  get game() { return game; },
  get moves() { return moves; },
  get mode() { return mode; },
  get capture() { return capture; },
  get hinted() { return hinted; },
  markHinted() { hinted = true; },
});
// As dicas, o lugar delas e a guia da primeira partida (src/ui/coach.ts): o cartão da guia e os ouvintes são ligados aqui.
const { tutorial, offerTip, currentGuide, guideTarget, openGuide, bloomGuide, guidePlaced, guideRotated, guideUndone } = coach({
  store, special, bloomTour, bloomLink, coarsePointer, visitBloom,
  get game() { return game; },
  get mode() { return mode; },
  get theme() { return theme; },
});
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
const levelName = (i: number) => levelNames(theme)[i];
const eraName = (i: number) => eraNameOf(theme, i);
const SITE_LABEL: Record<SiteKind, { name: string; icon: string }> = {
  ruin: { name: 'Ruína', icon: '⌂' },
  treasure: { name: 'Tesouro', icon: '◆' },
  relic: { name: 'Relíquia', icon: '✦' },
  lookout: { name: 'Mirante', icon: '◉' },
};

/** O que o sítio rende: `tiles` = as peças que entram de verdade na pilha (a carta Cartógrafos dá uma a mais; pilha fixa ou sem fim, nenhuma). */
const siteReward = (kind: SiteKind, tiles = stackGrows(game.rules) ? game.board.siteTiles(kind) : 0) => siteText(kind, tiles);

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
  // O cartaz do fim pode abrir com quem joga na rua: a partida nova começa no mapa.
  passeio?.quit();
  clearTimeout(overTimer);
  moment.cancel();
  if (!undoing) dropShot();
  for (const t of synTimers.splice(0)) clearTimeout(t);
  game = g;
  sessionId = resumeId ?? newSessionId();
  hintStock.open(sessionId);
  milestones.open(milestoneState(), undoing);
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
    resetMarks();
    tutorial.fresh();
    openGuide();
    if (!currentGuide() && !game.rules.riverTrade) offerTip('inicio', undefined, true);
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
  moment.settle(true);
  // A partida é refeita pelo replay, e o `newGame` reenquadra a ilha: quem desfaz continua olhando para onde estava.
  const rig = world.rig;
  const cam = { goal: rig.goal.clone(), dist: rig.goalDist };
  // O recorde de antes da partida também é o mesmo: a jogada desfeita pode ter sido a que o bateu.
  const before = bestAtStart, beforeSeed = bestSeedAtStart;
  if (!newGame(game.seed, keep, undefined, undone + 1, game.specials, sessionId, true)) return;
  guideUndone(moves.length);
  for (const key of tutorial.recheckMarks()) milestones.forget(key);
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
  frameBoard(rig, world.mapLens, rim, undefined, 1.45, rig.maxDist, true);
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

function refreshHud(instant = false) {
  voyagePanel.render(game.board.ports, voyageSettings, !moves.length && !game.over, (p) => !!game.board.get(p.q, p.r));
  hud.setScore(game.board.score, bestAtStart, instant);
  hud.setStack(game.stack, game.rules.infinite);
  const b = game.board, R = game.rules, at = R.levelScores[b.level], nextAt = R.levelScores[b.level + 1];
  const seasonNow = seasonAt(Math.max(0, b.list.length - 2), game.rules.seasonLock);
  const season = theme.seasonLook?.[seasonNow]?.name ?? SEASON_NAME[seasonNow];
  const showsLevel = hasLevels(R) && !R.riverTrade;
  // A linha diz só o nível da vila (J3.5); a estação e o modo ficam na dica de contexto dela. Sem níveis, a linha é o modo.
  const nextTiles = levelTiles(R, b.level + 1);
  const levelLeft = showsLevel && nextAt !== undefined ? ` Faltam ${(nextAt - b.score).toLocaleString('pt-BR')} pontos para o próximo nível da vila${nextTiles && `, que traz ${nextTiles}`}.` : '';
  hud.setEra(
    showsLevel ? `Nível ${b.level + 1} · ${levelName(b.level)}` : modeLabel(),
    !showsLevel || nextAt === undefined ? null : Math.min(1, (b.score - at) / (nextAt - at)),
    `${modeLabel()} · ${season}.${levelLeft}`,
    modeLabel(),
  );
  hud.setBlessings(game.board.blessings.map((id) => blessingCard(id, theme, game.rules)));
  showHintStock();
  hud.setUndo(Math.min(mode.undos - undone, moves.length > (bloomTour ? BLOOM.start.length : 0) ? 99 : 0));
  // Com 1 peça na pilha, a "próxima" só entraria se a jogada render peças: não mostra.
  hud.renderNext(game.stack <= 1 && !game.rules.infinite ? null : game.next, theme, game.board.lookout > 0 ? game.upcoming(3) : [], game.board.lookout);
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
  guideRotated();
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
  moment.settle();
  if (game.offers.length) {
    if (!moment.busy && !hud.modalOpen) showChoice();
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
  guidePlaced();
  moves.push([q, r, rot]);
  noteTurn(res);
  refreshTradeMarks();
  minimap.add(res.placed);
  capture.take?.event({ kind: 'place', q, r, rot });
  // O passeio da câmera é das eras e do último nível: nos outros a praça muda e o cartão conta, sem tirar a câmera de quem joga.
  const levelUp = res.levelUp, turnsEra = levelUp !== null && res.eraUp !== null;
  const tour = levelUp !== null && (turnsEra || isTopLevel(game.rules, levelUp)) && momentOn && !special && !game.over && capture.stage === 'play' && !capture.take;
  if (tour) startMoment(levelUp);
  world.placeAnimated(res.placed);
  world.updateFrontier(game.board);
  world.follow(null);
  followPlaced(res.placed);
  rotSteps = 0;
  hud.confirm.hidden = true;
  announce(res, fairConnected);
  // Na virada com cartas, o diálogo delas já conta o que mudou.
  for (const m of milestones.next(milestoneState())) if (!m.key.startsWith('nivel:') || (!tour && !(turnsEra && game.rules.blessings))) markCard(m.key);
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
    hud.toast(`Peça especial: ${specialName(sp, theme)}. ${specialRule(sp)}`, 'good');
    offerTip('especial', { special: { name: specialName(sp, theme), rule: specialRule(sp) } });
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
  if (res.eraUp !== null && game.offers.length && !game.over && !tour) scheduleChoice();
  scheduleGameOver();
}

// As cartas da era e os avisos de coisa liberada (src/ui/rewards.ts).
const { showChoice, scheduleChoice, chooseBlessing, specialRule, unlockedToast, monumentToast, specialsLine } = rewards({
  hud, sfx, progress, eraName, shownTheme, refreshHud, persist, levelPhoto,
  get game() { return game; },
  get moves() { return moves; },
  get theme() { return theme; },
  get capture() { return capture; },
});

/** Registra o tabuleiro ao acabar ou ao ser trocado, atualizando a mesma contribuição se já havia encerrado. */
function commitProgress() {
  if (special || (!isOver() && moves.length < 5 && !progress.hasContribution(sessionId))) return;
  const w = game.board.wonder;
  for (const k of progress.commit(game.board, rulesTheme.id, !!w && w.stage >= game.rules.wonderStages, sessionId)) unlockedToast(k);
  // Depois da primeira partida acabada já há o que perder: pede ao navegador que não apague.
  if (isOver()) void requestPersistence();
}

// O backup do progresso: exportar e importar o .json (src/ui/backup.ts).
const { exportProgress, pickImport, confirmImport } = backup({ hud });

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

// O caderno de campo, as marcas e o Desafio do dia do fim de partida (src/ui/endNotes.ts).
const { fieldNames, noteFieldbook, resetMarks, settleEnd, marksLine, dailyLogHtml, dailyBlock, dailyNote } = endNotes({
  store, hud, special, readBook, hasSecrets, foundSecrets,
  get game() { return game; },
  get mode() { return mode; },
  get theme() { return theme; },
  get rulesTheme() { return rulesTheme; },
  get hinted() { return hinted; },
});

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

function refreshTradeMarks() {
  tradeMarks = routeMarks(game.board);
}

/** Duas lavouras se encostam na casa do fantasma: é a hora de dizer que a peça toma a cultura do campo e que todas valem o mesmo (dica `lavoura`). */
function askCrops(q: number, r: number) {
  if (tutorial.has('lavoura') || game.rules.riverTrade) return;
  const def = game.current!, edges = rotateEdges(def.edges, game.rot);
  const joins = DIRS.some(([dq, dr], i) => edges[i] === T.Field && game.board.get(q + dq, r + dr)?.edges[opposite(i)] === T.Field);
  if (!joins) return;
  const crops = [cropName(tileCrop(theme, def.seed)), cropName(world.cropAt(def, { q, r, rot: game.rot }))] as const;
  // No tema de uma cultura só (as tulipas da Holanda), a dúvida é a das cores.
  if (crops[0] !== crops[1] || theme.crops.length === 1) offerTip('lavoura', { crops });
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
  if (peek) askCrops(hover.q, hover.r);
  sourcePeek = peek && !game.rules.terra ? { matches: peek.matches, perfect: peek.perfect, synergies: peek.synergies.length } : { matches: 0, perfect: false, synergies: 0 };
  // Depois dos pontos, o que decide a jogada é a pilha: as peças que ela devolve e a missão que cumpre. E a missão
  // "exatamente N" estourava sem aviso. Fora dos modos em que a pilha não cresce (Zen, Partida rápida) e dos que já
  // têm a própria etiqueta de peças (Entrepostos, Terra contínua).
  const R = game.rules;
  const back = peek && !R.infinite && !R.fixedStack && !R.riverTrade && !R.terra ? peek.tilesGained : 0;
  questPeek = peek?.questsFailed.length ? 'bad' : peek?.questsDone.length ? 'good' : undefined;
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

// Os avisos de uma jogada (src/ui/announce.ts): sons no pouso, textos e etiquetas, dicas e o rótulo das rotas.
const { placeSounds, announce, routeLabel } = announcements({
  hud, sfx, world, synTimers, buzz, screenOf, eraName, levelName, shownTheme, offerTip,
  siteLabel: SITE_LABEL,
  get game() { return game; },
  get theme() { return theme; },
});
world.onContact = placeSounds;
world.onWork = (kind, vol) => sfx.work(kind, vol);
world.onRailway = () => {
  sfx.special('station');
  hud.toast('A ferrovia chegou: a estrada vira trilho', 'good');
};

// ------------------------------------------------------------------ telas

// O Almanaque e as abas da ajuda (src/ui/almanac.ts).
const { showAlmanac, tabsHtml } = almanac({
  store, hud, world, progress, special,
  get theme() { return theme; },
  get rulesTheme() { return rulesTheme; },
  get game() { return game; },
  get sessionId() { return sessionId; },
  siteLabel: SITE_LABEL,
  bestKey, readBook, sceneOf, readScenes, hasSecrets, fieldNames, specialRule, foundSecrets, dailyLogHtml,
});

// A ajuda em abas e a legenda das interações (src/ui/help.ts).
const { showHelp } = help({
  hud, tutorial, specialRule, shownTheme, showAlmanac, tabsHtml,
  get game() { return game; },
  get theme() { return theme; },
  get voyageSettings() { return voyageSettings; },
});

// O placar final e o compartilhar do desafio (src/ui/gameOver.ts).
const { showGameOver, shareResult } = gameOver({
  hud, sfx, params, special, ensureTurns, noteBest, startRival, rivalText, levelName, modeLabel, shownTheme, marksLine, dailyBlock, specialsLine,
  get game() { return game; },
  get mode() { return mode; },
  get theme() { return theme; },
  get rulesTheme() { return rulesTheme; },
  get voyageSettings() { return voyageSettings; },
  get moves() { return moves; },
  get turns() { return turns; },
  get rival() { return rival(); },
  get rivalDone() { return rivalDone(); },
  get best() { return best; },
  get bestSeed() { return bestSeed; },
  get bestAtStart() { return bestAtStart; },
  get ended() { return ended; },
  get undone() { return undone; },
  get hinted() { return hinted; },
  markOverSeen() { overSeen = true; },
});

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
  if (act === 'level-photo') return saveLevelPhoto();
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
  if (act === 'export-video') {
    capture.submitExport();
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
  if (act === 'export-progress') {
    exportProgress();
    return;
  }
  if (act === 'import') {
    pickImport();
    return;
  }
  if (act === 'import-go') {
    confirmImport();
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
    openThemes();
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

const qualityBtn = document.getElementById('btn-quality')!;
const quality = new QualityControl(world, qualityBtn, hud, startQuality, coarsePointer, params.get('nativa'), params.get('taau'), phone, () => capture.stage === 'play' || capture.stage === 'walk');
const { gpuLabel, dynres } = quality;

// ------------------------------------------------------------------ entrada

/** Foto, gravação e vídeo (src/ui/capture.ts): o estado da tela e a gravação em andamento. */
/** A moldura da foto do tema à vista (painel e tinta do material dele), se o caderno já a liberou. */
const photoFrame = () => (earned().frames.has(theme.id) ? frameSpec() : null);
function frameSpec(): PhotoFrameSpec {
  const ui = shownTheme().ui, c = frameColors(ui);
  const score = game.board.score.toLocaleString('pt-BR');
  return { panel: c.panel, ink: c.ink, accent: FRAME_PALETTE[ui.frame]?.accent ?? ui.accent, title: theme.name, sub: `${mode.name} · ${score} ${pluralWord(game.board.score, 'ponto', 'pontos')}`, emblem: EMBLEM_SVG[ui.emblem], font: getComputedStyle(document.body).fontFamily || 'sans-serif' };
}

let paintingQuadro = false;
/**
 * O quadro de fim de partida (C5, atrás de `?quadro`): a foto da ilha em 4K (no perfil de celular, do tamanho da tela), sem moldura, pintada no estilo do tema
 * e posta na folha dele. A pintura leva alguns segundos na CPU; o aviso sai antes, enquanto a foto assenta.
 */
async function saveQuadro() {
  const look = quadroForTheme(theme);
  if (!look || paintingQuadro) return;
  paintingQuadro = true;
  // O placar fica clicável durante a foto: o que vai escrito sai já, antes de qualquer espera, para uma partida nova
  // ou outro tema aberto nesse meio-tempo não pôr a pontuação de uma na foto da outra.
  const b = game.board;
  const info = { score: b.score, line: `${mode.name} · ${levelName(b.level)} · ${plural(game.placedCount, 'peça', 'peças')}` };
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
  liveQuality: () => quality.live,
  qualityLabel: (q) => qualityLabel[q],
  cycleTime: () => cycleTime(),
  clearHover: () => (hover = null),
  updateGhost,
  resetDynres: () => dynres.reset(),
  refreshHud,
  photoFrame,
  phone,
});

// A virada de nível da vila (src/ui/levelMoment.ts): o passeio da câmera e a foto. `?momento=0` (ou `#momento=0`) volta à onda sozinha.
const momentOn = params.get('momento') !== '0';
/** A foto da última virada: o nível dela, o endereço da imagem e o arquivo. */
let shot: { level: number; url: string; blob: Blob; name: string } | null = null;
function startMoment(level: number) {
  dropShot();
  moment.begin(levelInfo(level));
}
function dropShot() {
  if (shot) URL.revokeObjectURL(shot.url);
  shot = null;
}
function levelInfo(level: number): LevelInfo {
  return {
    title: `Nível ${level + 1} de ${game.rules.levelScores.length} · ${levelName(level)}`,
    sub: `${plural(game.placedCount, 'peça encaixada', 'peças encaixadas')} · ${plural(game.board.score, 'ponto', 'pontos')}`,
    village: game.board.list.filter((p) => p.edges.includes(T.Village)),
  };
}
const moment = new LevelMoment({
  canvas, world, hud,
  frame: () => frameCamera(false),
  clearHover: () => (hover = null),
  updateGhost,
  spec: (info) => ({ ...frameSpec(), title: info.title, sub: info.sub }),
  blocked: () => capture.stage !== 'play' || capture.take !== null || isOver(),
  done(photo) {
    const level = game.board.level;
    if (photo) {
      shot = { level, url: URL.createObjectURL(photo), blob: photo, name: `retalhos-${theme.id}-nivel-${level + 1}-${game.seed}.jpg` };
    }
    // No modo foto, ou com um diálogo na frente, as cartas esperam a próxima jogada, que as abre.
    if (game.offers.length) {
      // Passeio pulado: as cartas esperam um instante, para o segundo toque de um duplo clique não escolher uma.
      if (!hud.modalOpen && capture.stage === 'play') scheduleChoice(photo ? 0 : 350);
    } else if (!isOver()) markCard(`nivel:${level}`);
  },
});
/**
 * O cartão-postal do nível, com o botão de guardar: entra nas cartas da era e no cartão do marco. A jogada que cruza dois níveis tira uma
 * foto só, a do maior, e as cartas da era que veio junto a aceitam (`orAbove`).
 */
function levelPhoto(level: number, orAbove = false) {
  return shot && (shot.level === level || (orAbove && shot.level > level)) ? `<span class="postcard"><img src="${shot.url}" width="16" height="9" alt="Foto da ilha neste nível"><button type="button" class="secondary" data-act="level-photo">Guardar a foto</button></span>` : '';
}
function saveLevelPhoto() {
  if (shot) download(shot.blob, shot.name);
}
/** Põe um cartão de marco na fila das dicas (`milestones.ts`); o do nível leva a foto. */
function markCard(key: string) {
  tutorial.mark(key, () => {
    const m = milestones.card(key, milestoneState());
    return m && { title: m.title, html: m.html + (key.startsWith('nivel:') ? levelPhoto(Number(key.slice(6))) : '') };
  });
}
document.getElementById('tip')!.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('[data-act="level-photo"]')) saveLevelPhoto();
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

/** A cena da paisagem na tela: na primeira vez, um aviso convida a acompanhá-la; depois, só o som dela, uma vez por partida. */
const scenes = new SceneWatch();
let sceneKey = '', sceneBeat = 0;
function watchScene(dt: number) {
  if (special || (sceneBeat += dt) < 0.5) return;
  const t = shownTheme(), key = `${t.id}:${sessionId}`, beat = sceneBeat;
  sceneBeat = 0;
  if (key !== sceneKey) (sceneKey = key), scenes.reset();
  const name = sceneOf(t);
  if (!name || ended || hud.modalOpen || capture.stage !== 'play' || capture.take || currentGuide() !== null) return;
  const who = world.life.scene(), at = who?.at(), s = at && world.project(at.x, at.y + 0.05, at.z);
  // Longe da borda da tela: um convite para o que mal aparece no canto só confunde.
  const { clientWidth: w, clientHeight: h } = canvas, shown = !!s && s.visible && s.x > w * 0.1 && s.x < w * 0.9 && s.y > h * 0.12 && s.y < h * 0.85;
  const news = scenes.tick(beat, { shown, dist: world.rig.dist, followed: !!at && world.following && Math.hypot(at.x - world.rig.target.x, at.z - world.rig.target.z) < 1.2 });
  if (!news) return;
  const seen = readScenes();
  if (news === 'convite') {
    sfx.scene(t.towboat ? 'corneta' : t.parade || t.drove?.kind === 'daimio' ? 'tambor' : 'chocalhos');
    if (!seen.includes(t.id)) hud.invite(inviteText(name), 'Acompanhar', () => {
      // O cartão pode ter ficado aberto: na foto e no vídeo a câmera é de quem os monta, e a cena pode ter saído do mapa.
      if (capture.stage !== 'play' || capture.take || hud.modalOpen) return;
      const now = `${shownTheme().id}:${sessionId}` === key ? world.life.scene() : null;
      if (now) world.follow(now);
      else hud.toast('A cena já saiu do mapa.');
    });
  } else if (!seen.includes(t.id)) {
    store.set('cenas', JSON.stringify([...seen, t.id]));
    hud.toast(`No caderno de campo: ${name}.`, 'good');
  }
}

/** A câmera acompanha quem anda: a primeira vez ensina a soltar; depois só diz quem é. */
let rideTaught = false;
function ride(x: number, y: number, reach: number, peek = false) {
  // Gravando não: o vídeo sorteia outra gente, e a câmera andaria atrás de ninguém.
  const who = capture.take ? null : world.figureAt(x, y, reach);
  if (!who || peek) return !!who;
  world.follow(who);
  hud.toast(rideTaught ? `Você acompanha ${who.name}.` : `Você acompanha ${who.name}. Arraste o mapa para soltar.`);
  rideTaught = true;
  return true;
}

// Passeio na rua (src/ui/passeio.ts): botão, tecla G ou dois cliques numa peça. No toque ainda não há como andar.
const passeio = coarsePointer || params.get('passeio') === '0' ? null : bindPasseio({ world, canvas, hud, sfx, capture, cycleTime: () => cycleTime(), settle: () => moment.settle(), onWalk: (on) => quality.walking(on) });
world.walks = !!passeio;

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
  ride,
  hasPiece: () => !!game.current,
  place,
  frontierCells,
  focusCell,
  rotate,
  cycleTime: () => cycleTime(),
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
  const m = shownHints()?.[id - HINT_EDGE_ID];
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
/** O menu de temas, com a casa e os segredos achados: o do botão do topo e o do fim da partida. */
function openThemes() {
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
hud.themeBtn.addEventListener('click', () => (hud.themeMenu.hidden ? openThemes() : hud.closeThemeMenu()));
qualityBtn.addEventListener('click', () => {
  if (capture.stage !== 'play') return;
  const items = QUALITIES.map((q) => ({
    id: q,
    label: q === 'auto' ? `Auto · ${quality.autoNote()}` : qualityLabel[q],
    note: q === 'auto' ? `Escolhe pela placa de vídeo${gpuLabel ? ` (${gpuLabel})` : ''} e baixa a resolução antes de tirar efeitos` : QUALITY_NOTE[q],
    current: q === quality.mode,
  }));
  hud.toggleMenu(qualityBtn, items, (id) => {
    const next = pickQ(id);
    if (!next) return;
    quality.apply(next);
    store.set('quality', next);
    hud.toast(`Qualidade: ${qualityLabel[next]}`);
  });
});
// Os botões de hora, tempo e som (src/ui/skyButtons.ts): restaurados e ligados aqui.
const { cycleTime, stepCycle, hourNote, syncHour, setWeather, cycleWeather, syncWeatherBtn, weatherShown, soundMode } = skyButtons({
  world, sfx, params, store, capture, fixed: special || params.has('perf') || import.meta.env.MODE === 'ferramentas', span: numQ('ciclo', 0, 3600), notify: (text) => hud.toast(text),
});
document.getElementById('btn-more')!.addEventListener('click', () => {
  const btn = document.getElementById('btn-more')!;
  // O que a barra já mostra (no computador: onde encaixa, hora, clima e câmera) não se repete aqui; no toque só há o ⋯.
  const onBar = (id: string) => !!document.getElementById(`btn-${id}`)?.offsetWidth;
  // Os atalhos só ajudam quem tem teclado à mão, e com o cartaz do fim aberto só alguns respondem.
  const key = (k: string) => (matchMedia('(pointer: coarse)').matches || (hud.posterOpen && !POSTER_KEYS.has(k.toLowerCase())) ? undefined : k);
  hud.toggleMenu(
    btn,
    [
      { id: 'time', label: 'Dia ou noite', note: hourNote(), key: key('L') },
      { id: 'quality', label: 'Qualidade', note: qualityLabel[quality.mode] },
      { id: 'camera', label: 'Foto e vídeo', key: key('P') },
      ...(passeio ? [{ id: 'walk', label: 'Passear na rua', key: key('G') }] : []),
      { id: 'weather', label: 'Clima', note: WEATHER_LABEL[world.passingWeather ?? 'none'] },
      { id: 'sound', label: 'Som', note: SOUND[soundMode()].note },
      { id: 'hints', label: 'Onde encaixa', note: plural(hintsLeft(), 'ajuda', 'ajudas'), key: key('O') },
      { id: 'frame', label: 'Enquadrar a ilha', key: key('C') },
      { id: 'help', label: 'Como jogar', key: key('H') },
      { id: 'almanac', label: 'Almanaque', key: key('I') },
      { id: 'new', label: 'Nova partida', key: key('N') },
      ...(special ? [] : [{ id: 'link', label: 'Copiar o link da partida' }]),
      ...(canEnd() ? [{ id: 'end', label: 'Encerrar e ver o resumo' }] : []),
      { id: 'a11y', label: 'Acessibilidade' },
    ].filter((it) => !onBar(it.id)),
    (id) => {
      if (id === 'a11y') showA11y();
      else if (id === 'link') void copyGameLink();
      else if (id === 'end') endGame();
      else if (id === 'frame') frameCamera(false);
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

// A jogada automática de `?auto`, `?stress`, `?demo`, da bancada e dos ganchos (src/autoplay.ts).
const { autoPlace, demoStep } = autoplay({
  hud, world, minimap, hintMoves, noteTurn, shownTheme, refreshTradeMarks, frameCamera, refreshHud, scheduleGameOver, rotate, updateGhost, place,
  get game() { return game; },
  get moves() { return moves; },
  setHover: (h) => (hover = h),
});

// ------------------------------------------------------------------ laço

const statsText = { fps: 0, ms: 0, cpu: 0 };
let statsClock = 0;
let frames = 0;
let cpuAcc = 0;
let last = performance.now();

// O som de ambiente e os easter eggs de relógio (src/ambience.ts): o laço os chama a cada passo.
const { updateAmbience, eggClock } = ambience({
  world, sfx, params, shownTheme,
  get game() { return game; },
});

// Economia de quadros (src/render/framePacing.ts): com o jogo parado (sem entrada e sem nada se
// movendo), desenha a 30 quadros e, depois de 15 s, a 20; sem foco na janela, 20. O mundo continua
// animado, só em menos quadros, e o `dt` do tick é o tempo real decorrido. Qualquer entrada volta
// à taxa cheia na hora. Gravação, foto, ?perf/?bench/?stress e `__perf` desligam a economia.
let lastInput = performance.now();
let winFocused = document.hasFocus();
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
    sites: game.board.sites,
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
    const delta = prevRaf ? now - prevRaf : 0;
    if (delta) refresh.push(delta);
    prevRaf = now;
    if (quality.probing(delta)) return;
    if (now - capAt > 1000) {
      capAt = now;
      capFps = quality.mode === 'auto' ? capFor(refresh.hz) : 0;
    }
    paceFps = targetFps({
      cap: capFps,
      enabled: !noPacing && !perf.measuring && capture.stage === 'play' && !capture.take && !capture.shooting,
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

// ?timescale=0.05 desacelera o mundo (depuração de animações nas capturas por software).
const timeScale = THREE.MathUtils.clamp(Number(params.get('timescale')) || 1, 0.01, 4);

/** As barras do navegador na cor da borda do mapa (perfil de celular). */
const tintEdges = phone ? edgeTint(canvas) : null;

function step(now: number) {
  const realDt = (now - last) / 1000;
  const dt = Math.min(dtCap(paceFps), realDt) * timeScale;
  last = now;
  // No vídeo o laço para: sem isto a chuva do jogo soaria no último volume até o fim da exportação.
  if (capture.stage === 'export') sfx.weather(null);
  // A foto e o vídeo desenham por conta própria.
  if (capture.stage === 'export' || capture.shooting) return;
  tutorial.tick(hud.modalOpen || moment.busy || capture.stage !== 'play' || capture.take !== null || currentGuide() !== null);
  const c0 = performance.now();
  input.moveCamera(dt);
  noteManual(now);
  if (params.has('demo')) demoStep(dt);
  if (scoutPending && !hud.modalOpen) {
    scoutPending = false;
    world.scout(game.board);
  }
  moment.step(realDt * timeScale);
  world.tick(dt);
  moment.shoot();
  tintEdges?.(now);
  eggClock(now);
  if (world.passingWeather !== weatherShown()) syncWeatherBtn();
  // O ciclo do dia só anda jogando: na foto e no vídeo a hora é a de quem os faz. Uma aba que dormiu não pula a tarde.
  if (capture.stage === 'play' || capture.stage === 'walk') stepCycle(Math.min(realDt, 0.25) * timeScale);
  syncHour();
  if (world.weatherLevel !== null) sfx.weatherLevel(world.weatherLevel);
  watchScene(dt);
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
    markers.push({ id: q.id, x: s.x, y: s.y, visible: s.visible, text: questMarker(q), color: q.kind === 'perfect' ? theme.ui.accent : shownTheme().terrainColors[q.terrain], glyph: q.kind === 'group' || q.kind === 'close' ? `t${q.terrain}` : undefined, dim, far });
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
  // Onde encaixa: some ao colocar a peça (a chave muda).
  clearStaleHints();
  stepHints();
  stepRival();
  const hints = shownHints();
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
    markers.push({ id: 210000, x: s.x, y: s.y, visible: s.visible, text, sub, color: theme.ui.accent, kind: 'score', tone: questPeek, pulse: currentGuide()?.mark === 'etiqueta' });
  }
  // Primeira jogada guiada: um anel na casa que mais rende com a peça como está.
  if (currentGuide()?.mark === 'anel' && game.current && !hud.modalOpen) {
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
        `qualidade ${qualityLabel[quality.mode]}${quality.mode === 'auto' ? ` (${quality.autoNote()})` : ''}`,
        `placa ${gpuLabel || '?'}`,
        `taxa-alvo ${paceFps ? `${paceFps} qps (${isEconomy(paceFps) ? 'economia' : 'teto do Auto'})` : `cheia${world.settlingWhy() ? ` (${world.settlingWhy()})` : ''}`}`,
        `monitor ${refresh.hz ? `~${refresh.hz} Hz` : '?'}`,
        ...(perf.note ? [perf.note] : []),
      ].join('\n');
    }
    dbg.__stats = { ...statsText, ...world.stats(), tiles: game.board.list.length, quality: world.quality, res: dynres.scale, pace: paceFps, steps: stepCount, settling: world.settlingWhy(), gpu: gpuLabel, gpuMs: world.gpuAvg };
    if (capture.take) capture.updateCameraBtn();
  }
  stepCount++;
  // Tela de abertura: sai no 2º quadro (o primeiro compila os shaders da cena e pode sair incompleto).
  if (stepCount === 2) bootDone();
  // Quadros espaçados pela economia não dizem nada sobre a velocidade da placa.
  if (!isEconomy(paceFps) && !wasPaced) quality.adapt(realDt, now);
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
    history.replaceState(null, '', location.pathname + (['0', '1'].includes(params.get('celular') ?? '') ? `?celular=${params.get('celular')}` : ''));
  } catch {
    /* página sem endereço próprio (prévia embutida): fica como está */
  }
}

function start(data: unknown) {
  const hotData = data as (Partial<Save> & { theme?: string }) | undefined;
  if (hotData?.theme) theme = dressed(themeById(hotData.theme));
  quality.apply(quality.mode);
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
      bloomGuide(mode.rules.matchPoints ?? 12);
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
  // Medição para o PC de quem joga: `window.__perf(5)` ou `?perf` (bench.ts).
  dbg.__perf = (seconds = 5) => measurePerf(hud, seconds);
  if (params.has('bench')) {
    void runBench({
      world, hud, gpuLabel, params,
      gpu: quality.gpu,
      autoStart: quality.autoStart,
      get game() { return game; },
      qualityLabel: (q) => qualityLabel[q],
      applyQuality: (q) => quality.apply(q),
      benchGame: (modeId, tiles) => {
        mode = modeById(modeId);
        rulesTheme = theme;
        newGame(BENCH_SEED);
        autoPlace(tiles, true);
      },
      setHover: (h) => (hover = h),
      rotate,
      updateGhost,
      place,
    });
  }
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
  moment,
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
