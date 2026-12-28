// Os cartões de marco (pedido do Roger, 26/12/2026: "Você encaixou X peças, desbloqueando o nível Y da vila"): o que a partida alcançou
// e o que falta para o próximo passo, no mesmo cartão das dicas e no ritmo delas. Olha o estado, não a jogada: o que já valia ao abrir
// a partida (save, desfazer) não volta a ser anunciado. Puro, testado em tests/clareza.ts.
import type { Rules } from '../core/board';
import { eraOfLevel, houseStage, isTopLevel, opensEra, PLAZA_AT } from '../core/levels';
import { T } from '../core/tiles';
import { housesChange } from '../themes/progress';
import type { Theme } from '../themes/types';
import { hasEras, hasQuests } from './hintStock';
import { stackGrows } from './placeNotes';
import { plural } from './plural';

export interface Milestone {
  key: string;
  title: string;
  html: string;
}

/** O que os marcos leem da partida. */
export interface MilestoneState {
  rules: Rules;
  theme: Theme;
  placed: number;
  score: number;
  /** O nível da vila, contado de 0 (`Board.level`). */
  level: number;
  levelName(i: number): string;
  /** O maior grupo de cada terreno (`Board.largestGroups`). */
  groups: readonly number[];
  /** A produção das construções (`Board.production`): cada interação soma 1, e a carta de construção soma mais. */
  production: number;
}

/** Peças encaixadas que ganham cartão; depois da última, uma a cada `PIECES_STEP`. */
const PIECES = [25, 50, 100];
const PIECES_STEP = 100;
/** Tamanhos da maior mancha (prado, mata, lavoura ou vila) que ganham cartão. */
const PATCH = [10, 25, 50];

const num = (n: number) => n.toLocaleString('pt-BR');
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** O que cada nível põe na praça do Centro. */
const PLAZA_GAIN: Record<number, string> = {
  [PLAZA_AT.fair]: 'uma feira na praça', [PLAZA_AT.trees]: 'árvores e flores na praça', [PLAZA_AT.lamps]: 'luz de rua na praça',
  [PLAZA_AT.market]: 'uma feira maior', [PLAZA_AT.flags]: 'bandeiras na praça',
};

/** As peças que o nível `level` põe na pilha: as da era ou a do nível; nenhuma onde a pilha não cresce. */
export function levelTiles(R: Rules, level: number) {
  const n = !stackGrows(R) ? 0 : opensEra(R, level) ? R.eraTiles : R.levelTiles;
  return n > 0 ? `+${plural(n, 'peça', 'peças')}` : '';
}

/** O que a vila ganhou ao chegar ao nível `level`, com o que a trouxe: abre as cartas da era e, sem elas, é o cartão do marco. */
export function levelText(s: Pick<MilestoneState, 'rules' | 'theme' | 'placed'>, level: number) {
  const R = s.rules, era = opensEra(R, level), tiles = levelTiles(R, level);
  const houses = level > 0 && housesChange(s.theme, houseStage(R, level - 1), houseStage(R, level));
  const gains = [
    tiles && `${tiles} na pilha`, era ? '+1 ajuda no Onde encaixa' : '',
    PLAZA_GAIN[level] ?? '', era ? 'um Centro novo' : '', houses ? 'casas renovadas' : '',
  ].filter(Boolean);
  const list = gains.length > 1 ? `${gains.slice(0, -1).join(', ')} e ${gains[gains.length - 1]}` : gains[0];
  return `Você encaixou ${plural(s.placed, 'peça', 'peças')} e passou de ${num(R.levelScores[level])} pontos: a vila chegou ao <b>nível ${level + 1} de ${R.levelScores.length}</b>. Ela ganhou ${list}.`;
}

/** O que vem depois de chegar ao nível: o marco da era, a obra do próximo Centro ou o fim da escada. */
function levelAfter(R: Rules, level: number) {
  if (opensEra(R, level)) return ' A próxima peça com vila ergue o marco da era.';
  if (houseStage(R, level) > eraOfLevel(R, level)) return ' A obra do próximo Centro já começou.';
  return isTopLevel(R, level) ? ' É o último nível.' : '';
}

/** Quanto falta para o próximo nível da vila. */
function nextLevel(s: MilestoneState) {
  const R = s.rules, at = R.levelScores[s.level + 1], tiles = levelTiles(R, s.level + 1);
  if (at === undefined) return `A vila já está no último nível, <b>${esc(s.levelName(s.level))}</b>.`;
  return `A vila está no nível ${s.level + 1} de ${R.levelScores.length}. Faltam <b>${num(Math.max(0, at - s.score))} pontos</b> para o próximo, ${esc(s.levelName(s.level + 1))}${tiles && `, que traz ${tiles}`}.`;
}

/** Tudo o que a partida já alcançou, do mais importante ao menos. Só o maior de cada escada vira cartão. */
function reached(s: MilestoneState): Milestone[] {
  const R = s.rules, out: Milestone[] = [];
  // A viagem do Entrepostos é contada pelas entregas, e tem o painel dela.
  if (R.riverTrade) return out;
  const eras = hasEras(R);
  if (eras) for (let i = s.level; i > 0; i--) out.push({ key: `nivel:${i}`, title: `Nível ${i + 1} da vila: ${s.levelName(i)}`, html: levelText(s, i) + levelAfter(R, i) });
  for (let n = Math.floor(s.placed / PIECES_STEP) * PIECES_STEP; n > PIECES[PIECES.length - 1]; n -= PIECES_STEP) out.push(pieces(n));
  for (const n of [...PIECES].reverse()) if (s.placed >= n) out.push(pieces(n));
  const every = stackGrows(R) ? R.synergyTilesEvery : 0;
  if (every > 0 && s.production >= every)
    out.push({ key: 'producao', title: 'As construções produzem', html: `A produção das suas construções chegou a ${every} e pôs 1 peça na pilha. Cada interação soma à produção, e a cada ${every} vem outra peça.` });
  const land = [T.Grass, T.Forest, T.Field, T.Village].reduce((a, b) => ((s.groups[b] ?? 0) > (s.groups[a] ?? 0) ? b : a));
  for (const n of [...PATCH].reverse())
    if ((s.groups[land] ?? 0) >= n)
      out.push({ key: `mancha:${n}`, title: `${s.theme.terrainNames[land]}: ${n} peças ligadas`, html: `É a maior mancha da ilha, sem contar rios e estradas.${hasQuests(R) ? ' O tamanho do grupo é o que as missões de terreno contam: antes de fechá-lo, veja se uma delas pede mais.' : ' Emendar o mesmo terreno rende em cada borda e deixa a paisagem contínua.'}` });
  return out;

  function pieces(n: number): Milestone {
    return { key: `pecas:${n}`, title: `${n} peças encaixadas`, html: eras ? nextLevel(s) : `A ilha já soma <b>${num(s.score)} pontos</b>.` };
  }
}

export class Milestones {
  private seen = new Set<string>();

  /** Partida aberta: o que ela já alcançou conta como visto. `keep`: é a mesma partida (desfazer), e o que já saiu não volta. */
  open(s: MilestoneState, keep = false) {
    if (!keep) this.seen.clear();
    for (const m of reached(s)) this.seen.add(m.key);
  }

  /** O marco com os números de agora, ou null se a partida não está mais nele (a jogada foi desfeita): o cartão espera a vez na fila. */
  card(key: string, s: MilestoneState): Milestone | null {
    return reached(s).find((m) => m.key === key) ?? null;
  }

  /** O cartão saiu da fila sem aparecer: se a partida chegar lá de novo, ele é anunciado. */
  forget(key: string) {
    this.seen.delete(key);
  }

  /** Os marcos novos desde a última conta. De cada escada (peças, grupo) sai só o maior. */
  next(s: MilestoneState): Milestone[] {
    const fresh: Milestone[] = [], ladders = new Set<string>();
    for (const m of reached(s)) {
      if (this.seen.has(m.key)) continue;
      this.seen.add(m.key);
      const ladder = m.key.split(':')[0];
      if (ladders.has(ladder)) continue;
      ladders.add(ladder);
      fresh.push(m);
    }
    return fresh;
  }
}
