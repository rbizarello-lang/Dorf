// Desafio do dia (J4.3): os dias jogados, a sequência de dias seguidos e o calendário dos últimos 14.
// Puro. A chave é `retalhos.daily`, um JSON `{ <AAAAMMDD>: pontos }`. A sequência não cobra nada:
// quebrar não tira nada, e o texto só conta os dias.
import { dailyDate } from '../core/modes';

export type DailyLog = Record<string, number>;

/** Dias guardados no máximo (os mais antigos saem). */
export const DAILY_KEEP = 400;

const seedOf = (t: number) => {
  const d = new Date(t);
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
};
const timeOf = (seed: number) => {
  const dt = dailyDate(seed);
  return dt ? Date.UTC(dt.y, dt.m - 1, dt.d) : NaN;
};
/** A semente é uma data de verdade (31/02 não é). */
export const isDay = (seed: number) => Number.isInteger(seed) && seedOf(timeOf(seed)) === seed;

/** O dia `n` dias depois (ou antes, com `n` negativo). */
export const addDays = (seed: number, n: number) => seedOf(timeOf(seed) + n * 86400000);

/** Lê o valor guardado: só datas de verdade e pontos inteiros, no máximo `DAILY_KEEP` dias. Nunca lança. */
export function cleanDaily(raw: string | null): DailyLog {
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    return {};
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  const days = Object.entries(data as Record<string, unknown>)
    .filter(([k, v]) => /^\d{8}$/.test(k) && isDay(Number(k)) && Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 1e9)
    .sort(([a], [b]) => Number(a) - Number(b))
    .slice(-DAILY_KEEP);
  return Object.fromEntries(days) as DailyLog;
}

/** Anota o dia jogado (fica o maior placar). Dia que não é data, ou depois de `today`, não entra. */
export function noteDaily(log: DailyLog, seed: number, score: number, today: number): DailyLog {
  if (!isDay(seed) || seed > today) return log;
  return cleanDaily(JSON.stringify({ ...log, [seed]: Math.max(log[seed] ?? 0, Math.max(0, Math.round(score))) }));
}

/** Dias seguidos até hoje; se hoje ainda não foi jogado, até ontem (a sequência só acaba depois de um dia inteiro sem jogar). */
export function dayStreak(log: DailyLog, today: number): number {
  let day = log[today] !== undefined ? today : addDays(today, -1);
  let n = 0;
  while (log[day] !== undefined) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export interface CalDay { seed: number; d: number; m: number; score: number | null; today: boolean }

/** Os últimos `n` dias, do mais antigo para hoje. */
export function dailyCalendar(log: DailyLog, today: number, n = 14): CalDay[] {
  const out: CalDay[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const seed = addDays(today, -i);
    const dt = dailyDate(seed)!;
    out.push({ seed, d: dt.d, m: dt.m, score: log[seed] ?? null, today: i === 0 });
  }
  return out;
}
