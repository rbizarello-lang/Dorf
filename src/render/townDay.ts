// O dia da vila (tabuleiro vivo, leva 2): o que se faz em cada hora, estação e tempo. Só tabelas e sorteio, sem cena nem relógio: quem
// decide a hora é o jogo (`World.hour`: o botão escolhe dia ou noite e a passagem entre os dois traz as outras); o `Town` lê daqui para onde a gente vai, quanto fica em casa e em quanto tempo se recolhe.
export type Job = 'visita' | 'campo' | 'feira' | 'cais' | 'mata' | 'prado';
type Hour = 'manha' | 'dia' | 'tarde' | 'entardecer' | 'noite';

interface HourPlan {
  /** Peso de cada destino para quem sai de casa. */
  jobs: Record<Job, number>;
  /** Chance de ficar em casa a cada vez que poderia sair. */
  stay: number;
  /** Quem ficou só pensa em sair de novo daqui a uns tantos segundos (média). */
  pause: number;
  /** Quem está fora volta para casa em até tantos segundos do mundo depois de a hora chegar (0 = segue o que fazia). */
  recall: number;
  /** Só quem trabalha é chamado de volta (o fim da lida); quem passeia fica. */
  work?: boolean;
}

export const DAY: Record<Hour, HourPlan> = {
  manha: { jobs: { campo: 5, cais: 2, mata: 2, feira: 0.6, visita: 0.7, prado: 0.5 }, stay: 0, pause: 8, recall: 0 },
  dia: { jobs: { campo: 3, feira: 2.4, visita: 2, cais: 1, mata: 1, prado: 0.5 }, stay: 0.08, pause: 8, recall: 0 },
  tarde: { jobs: { visita: 3, feira: 1.8, prado: 1.4, cais: 0.8, campo: 0.7, mata: 0.3 }, stay: 0.2, pause: 8, recall: 45, work: true },
  entardecer: { jobs: { visita: 4, feira: 0.6, prado: 0, cais: 0.2, campo: 0, mata: 0 }, stay: 0.9, pause: 40, recall: 60 },
  noite: { jobs: { visita: 1, feira: 0, prado: 0, cais: 0, campo: 0, mata: 0 }, stay: 1, pause: 8, recall: 12 },
};

/** A hora do jogo (`TimeOfDay`) na rotina da vila. */
export const hourOf = (tod: string): Hour => (tod === 'dawn' || tod === 'aurora' ? 'manha' : tod === 'golden' ? 'tarde' : tod === 'dusk' ? 'entardecer' : tod === 'night' ? 'noite' : 'dia');

/** Primavera, verão, outono e inverno: o que muda no peso dos destinos. No inverno a lavoura descansa e a lenha chama. */
const SEASON: readonly Partial<Record<Job, number>>[] = [{ prado: 2, campo: 1.2 }, { cais: 1.8 }, { campo: 1.6, feira: 1.3 }, { campo: 0.2, mata: 2.6, cais: 0.6, prado: 0.4 }];
/** Chance a mais de ficar em casa no inverno. */
export const WINTER_STAY = 0.2;

/** Os destinos na ordem do sorteio desta saída: o primeiro é o preferido, os outros valem se não houver lugar para ele. */
export function pickJobs(hour: Hour, season: number, rand: () => number): Job[] {
  const left = Object.entries(DAY[hour].jobs).map(([job, k]) => [job as Job, k * (SEASON[season]?.[job as Job] ?? 1)] as const).filter(([, k]) => k > 0);
  // Sorteio com peso, sem repor: a chave de cada um é um expoente do sorteio pelo peso dele.
  return left.map(([job, k]) => [job, rand() ** (1 / k)] as const).sort((a, b) => b[1] - a[1]).map(([job]) => job);
}

/** Feira do meio-dia: quanto dura e o intervalo até a próxima, em segundos do mundo. */
export const FAIR = { lasts: 150, rest: 80, reach: 4.2, places: 24 };
