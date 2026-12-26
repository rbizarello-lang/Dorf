// Os botões de hora, tempo e som da barra, tirados do main.ts (ponto 7 da auditoria): os rótulos, os cliques e os valores guardados,
// restaurados na montagem. O que eles usam chega por `SkyButtonsHost`; o menu ⋯, no main.ts, lê o modo do som por `soundMode()`.
import type { Sfx } from '../audio';
import { WEATHER_SECONDS, type PassingWeather, type TimeOfDay, type World } from '../render/world';
import type { Capture } from './capture';
import { WEATHER_ICON, WEATHER_LABEL, weatherOrder } from './weather';
import { DayCycle, nextHour, restHour } from '../core/worldRhythm';
import { TIME_ICON, TIME_LABEL } from './hud';

/** O que os botões de hora, tempo e som usam do main.ts. */
export interface SkyButtonsHost {
  readonly world: World;
  readonly sfx: Sfx;
  readonly params: URLSearchParams;
  readonly store: { get(k: string): string | null; set(k: string, v: string | null): void };
  readonly capture: Capture;
  /** Sessão de teste ou de medida: a hora não anda sozinha. */
  readonly fixed: boolean;
  /** `?ciclo=`: segundos de cada metade do dia; 0 para o ciclo. */
  readonly span: number | undefined;
  readonly notify: (text: string) => void;
}

// Som em três estados: música e efeitos ('1'), só efeitos ('sfx'), mudo ('0').
type SoundMode = '1' | 'sfx' | '0';
/** `note`: a linha de apoio do item "Som" no menu ⋯ (o `long` do primeiro estado é "Som", e o menu dizia "Som · Som"). */
export const SOUND: Record<SoundMode, { long: string; short: string; title: string; note: string }> = {
  '1': { long: 'Som', short: '♫', title: 'Som: música e efeitos (clique alterna)', note: 'Música e efeitos' },
  sfx: { long: 'Efeitos', short: '♪', title: 'Som: só efeitos (clique alterna)', note: 'Só efeitos' },
  '0': { long: 'Mudo', short: '✕', title: 'Som desligado (clique alterna)', note: 'Mudo' },
};

/** Monta os botões sobre o main.ts (restaura os valores guardados e liga os cliques) e devolve as funções que o resto do jogo chama. */
export function skyButtons(h: SkyButtonsHost) {
  const { world, sfx, params, store, capture } = h;

  const timeBtn = document.getElementById('btn-time')!;
  // A hora: passa sozinha (padrão) ou fica na que a pessoa escolheu (`hourMode` = 'fixed'; `time` guarda a hora em que a partida estava).
  // Fixa também em `?time=` e nas sessões de teste, onde a imagem tem de sair igual; `?ciclo=` (segundos do dia; 0 = parado) manda em tudo.
  const query = params.get('time');
  const auto = h.span !== undefined ? h.span > 0 : !query && !h.fixed && store.get('hourMode') !== 'fixed';
  const cycle = new DayCycle(auto, h.span ? { day: h.span, night: h.span } : undefined);
  let flipped = false;
  /** "Dia fixo", "Noite fixa"; as outras horas só aparecem em `?time=`. */
  const fixedLabel = () => (world.timeOfDay === 'night' ? 'Noite fixa' : world.timeOfDay === 'day' ? 'Dia fixo' : TIME_LABEL[world.timeOfDay]);
  const syncTimeBtn = () => {
    timeBtn.querySelector('.long')!.textContent = cycle.running ? 'Auto' : TIME_LABEL[world.timeOfDay];
    timeBtn.querySelector('.short')!.textContent = cycle.running ? '↻' : TIME_ICON[world.timeOfDay];
    timeBtn.title = cycle.running ? 'A hora passa sozinha; clique para fixar (L)' : 'Hora fixa (L): clique para trocar';
  };
  function setHour(next: TimeOfDay, slow = 1) {
    // Com a foto pausada a luz não anda: a troca é na hora.
    world.setTimeOfDay(next, world.timeScale === 0, slow);
    cycle.restart();
    syncTimeBtn();
    syncHour();
    store.set('time', next);
    capture.take?.event({ kind: 'time', tod: next, slow });
    capture.timeChanged();
  }
  function cycleTime() {
    // Só dia e noite (23/12/2026): amanhecer e entardecer são a passagem entre os dois (`PASSAGE_STOPS`).
    const at = restHour(world.timeOfDay);
    // Na foto o botão só escolhe a luz da imagem: o ciclo, parado ali, segue dela quando o jogo volta.
    // Nas sessões de teste ele também só alterna.
    if (capture.stage === 'photo' || h.fixed) return setHour(at === 'day' ? 'night' : 'day');
    const n = nextHour(cycle.running, flipped, at);
    cycle.running = n.auto;
    flipped = n.flipped;
    // Uma página aberta com `?time=` ou `?ciclo=` é de captura: a escolha dela não vale para as próximas partidas.
    if (!query && h.span === undefined) store.set('hourMode', n.auto ? null : 'fixed');
    if (n.hour !== at) return setHour(n.hour);
    cycle.restart();
    syncTimeBtn();
  }
  /** O passo do ciclo, no laço do jogo (só jogando: na foto e no vídeo a hora é a de quem os faz). */
  function stepCycle(dt: number) {
    // Mundo parado (a foto do quadro de fim de partida): espera junto.
    const next = world.timeScale === 0 ? null : cycle.step(dt, restHour(world.timeOfDay));
    if (!next) return;
    setHour(next, cycle.slow(next));
    if (store.get('hourTold')) return;
    store.set('hourTold', '1');
    h.notify(`A hora passa sozinha. Para fixar o dia ou a noite, use ${timeBtn.offsetWidth ? 'o botão da hora, na barra do alto' : '"Dia ou noite", no menu ⋯'}.`);
  }
  /** A música segue a hora do mundo, que na passagem muda sozinha. */
  let moodHour: TimeOfDay | null = null;
  function syncHour() {
    if (world.hour === moodHour) return;
    moodHour = world.hour;
    sfx.setMood(moodHour === 'aurora' ? 'dawn' : moodHour);
  }
  timeBtn.addEventListener('click', cycleTime);
  {
    // `?time=` aceita as seis horas (capturas). O valor guardado pode ser de antes do corte: vai para o dia ou a noite mais perto.
    const kept = store.get('time');
    const saved = (query ?? (kept && Object.hasOwn(TIME_LABEL, kept) ? restHour(kept) : null)) as TimeOfDay | null;
    if (saved && Object.hasOwn(TIME_LABEL, saved)) {
      world.setTimeOfDay(saved, true);
      syncHour();
    }
    syncTimeBtn();
  }

  const weatherBtn = document.getElementById('btn-weather')!;
  let weatherShown: PassingWeather | null = null;
  function setWeather(kind: PassingWeather | null, age = 0) {
    world.setWeather(kind, age);
    capture.take?.event({ kind: 'weather', wx: kind, age });
    sfx.weather(kind, WEATHER_SECONDS, world.weatherLevel !== null);
    syncWeatherBtn();
  }
  function syncWeatherBtn() {
    const k = world.passingWeather;
    // A frente saiu da ilha: a voz dela, que não tem hora marcada, termina aqui.
    if (!k && weatherShown) sfx.weather(null);
    weatherShown = k;
    weatherBtn.setAttribute('aria-pressed', String(!!k));
    weatherBtn.querySelector('.long')!.textContent = k ? WEATHER_LABEL[k] : 'Clima';
    weatherBtn.querySelector('.short')!.textContent = WEATHER_ICON[k ?? 'none'];
  }
  function cycleWeather() {
    sfx.unlock();
    const k = world.passingWeather, order = weatherOrder(world.theme.ownWeather);
    setWeather(order[(k ? order.indexOf(k) + 1 : 0) % order.length]);
  }
  weatherBtn.addEventListener('click', cycleWeather);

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

  return {
    cycleTime,
    stepCycle,
    /** O que o menu ⋯ diz da hora. */
    hourNote: () => (cycle.running ? `Passa sozinha · ${TIME_LABEL[world.timeOfDay]}` : fixedLabel()),
    syncHour,
    setWeather,
    cycleWeather,
    syncWeatherBtn,
    /** O tempo que o botão mostra: o laço o compara com o do mundo, que passa sozinho. */
    weatherShown: () => weatherShown,
    soundMode: () => soundMode,
  };
}
