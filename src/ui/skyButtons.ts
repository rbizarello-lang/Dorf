// Os botões de hora, tempo e som da barra, tirados do main.ts (ponto 7 da auditoria): os rótulos, os cliques e os valores guardados,
// restaurados na montagem. O que eles usam chega por `SkyButtonsHost`; o menu ⋯, no main.ts, lê o modo do som por `soundMode()`.
import type { Sfx } from '../audio';
import { WEATHER_SECONDS, type PassingWeather, type TimeOfDay, type World } from '../render/world';
import type { Capture } from './capture';
import { WEATHER_ICON, WEATHER_LABEL, weatherOrder } from './weather';
import { restHour } from '../core/worldRhythm';
import { TIME_ICON, TIME_LABEL } from './hud';

/** O que os botões de hora, tempo e som usam do main.ts. */
export interface SkyButtonsHost {
  readonly world: World;
  readonly sfx: Sfx;
  readonly params: URLSearchParams;
  readonly store: { get(k: string): string | null; set(k: string, v: string | null): void };
  readonly capture: Capture;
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

  const setTimeLabel = (t: TimeOfDay) => {
    timeBtn.querySelector('.long')!.textContent = TIME_LABEL[t];
    timeBtn.querySelector('.short')!.textContent = TIME_ICON[t];
  };
  const timeBtn = document.getElementById('btn-time')!;
  function cycleTime() {
    // Só dia e noite (23/12/2026): amanhecer e entardecer são a passagem entre os dois (`PASSAGE_STOPS`).
    const next = restHour(world.timeOfDay) === 'day' ? 'night' : 'day';
    // Com a foto pausada a luz não anda: a troca é na hora.
    world.setTimeOfDay(next, world.timeScale === 0);
    setTimeLabel(next);
    syncHour();
    store.set('time', next);
    capture.take?.event({ kind: 'time', tod: next });
    capture.timeChanged();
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
    const query = params.get('time'), kept = store.get('time');
    const saved = (query ?? (kept && Object.hasOwn(TIME_LABEL, kept) ? restHour(kept) : null)) as TimeOfDay | null;
    if (saved && Object.hasOwn(TIME_LABEL, saved)) {
      world.setTimeOfDay(saved, true);
      setTimeLabel(saved);
      syncHour();
    }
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
    syncHour,
    setWeather,
    cycleWeather,
    syncWeatherBtn,
    /** O tempo que o botão mostra: o laço o compara com o do mundo, que passa sozinho. */
    weatherShown: () => weatherShown,
    soundMode: () => soundMode,
  };
}
