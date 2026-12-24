// O julgamento do `?bench`: a coluna Folga e a linha de resumo. Só contas, sem DOM (tests/bench-veredito.ts).

/** O que uma linha da bancada traz para o julgamento (ms e quadros por segundo; GPU `null` sem medidor). */
interface BenchTimes {
  fps: number;
  cpuMs: number;
  gpuMs: number | null;
  gpuP95Ms: number | null;
}

/** Taxas de atualização comuns de monitor: a do `?bench` é a mais próxima do melhor FPS visto. */
const REFRESH_RATES = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240];

/**
 * O tempo de GPU é a soma dos passes, e só vale quando eles rodam um depois do outro: aí a soma não passa do intervalo entre os quadros.
 * Na placa do iPhone (medida de 24/12/2026: 130,8 ms de GPU a 50 qps) a soma passa muito dele, então os passes se sobrepõem no tempo e
 * ela não diz quanto o quadro custa. A folga de 50% cobre o ruído do medidor.
 */
export const gpuClockOk = (t: BenchTimes) => t.gpuMs === null || t.gpuMs * t.fps <= 1500;

/** Folga: GPU e CPU dentro de 10 ms; no limite até 16,7 ms; pesado acima disso. Sem tempo de GPU que valha, só o FPS julga. */
export function slackOf(t: BenchTimes): string {
  if (t.gpuP95Ms === null || !gpuClockOk(t)) {
    const why = t.gpuP95Ms === null ? 'sem medidor de GPU' : 'pelo FPS; os tempos de GPU se sobrepõem';
    return `${t.fps >= 55 ? 'cabe' : t.fps >= 45 ? 'quase' : 'pesado'} (${why})`;
  }
  const busy = Math.max(t.cpuMs, t.gpuP95Ms);
  return busy <= 10 ? 'folga' : busy <= 1000 / 60 ? 'no limite' : 'pesado';
}

/** O quadro cabe em 16,7 ms? */
const fitsFrame = (slack: string) => slack === 'folga' || slack === 'no limite' || slack.startsWith('cabe');

/** A linha de resumo. A taxa do monitor só se adivinha com um nível que caiba: sem folga, quem segura o FPS é o aparelho. */
export function benchSummary(rows: readonly { name: string; fps: number; slack: string }[]): string {
  const best = rows.reduce((m, r) => Math.max(m, r.fps), 0);
  const fits = rows.filter((r) => fitsFrame(r.slack));
  const hz = REFRESH_RATES.reduce((a, b) => (Math.abs(b - best) < Math.abs(a - best) ? b : a));
  const screen = fits.length && best >= 24 ? `Monitor: o melhor FPS parou em ~${hz} Hz.` : `Melhor FPS: ${best} (sem folga, não dá para estimar a taxa do monitor).`;
  return `${screen} Cabem em 16,7 ms (60 qps): ${fits.length ? fits.map((r) => r.name).join(', ') : 'nenhum nível'}. Folga = GPU e CPU até 10 ms; sem tempo de GPU que valha, o FPS julga: cabe a partir de 55, quase a partir de 45.`;
}
