// Textos curtos das missões (o estandarte no mapa e o cartão fechado), o aviso da última peça, a etiqueta
// do fantasma e a seta da sugestão que ficou fora da janela. Puro, testado em tests/hud-text.ts.
import type { Quest } from '../core/board';
import type { Theme } from '../themes/types';

/** Quanto falta para a missão terminar, na unidade dela: peças do grupo, bordas abertas ou vezes. */
export function questLeft(q: Quest) {
  if (q.kind === 'close') return q.open ?? 0;
  return Math.max(0, q.target - q.progress);
}

/** `5/7` (ou `5/=7` na missão de tamanho exato, em que passar do alvo perde a missão). */
function groupCount(q: Quest) {
  return q.exact ? `${q.progress}/=${q.target}` : `${Math.min(q.progress, q.target)}/${q.target}`;
}

/**
 * Texto curto do estandarte da missão no mapa. A missão de grupo mostra o progresso (`5/7`), não só o
 * alvo (`7+`): era preciso abrir a lista para saber quanto faltava.
 */
export function questMarker(q: Quest) {
  if (q.kind === 'close') return `○${q.open ?? 0}`;
  if (q.kind === 'perfect') return `★${q.target - q.progress}`;
  if (q.kind === 'synergy') return `✦${q.target - q.progress}`;
  return groupCount(q);
}

/** A missão ativa mais perto de terminar (empate: a que rende mais peças, depois a mais antiga). */
export function nearestQuest(quests: readonly Quest[]): Quest | null {
  let best: Quest | null = null;
  for (const q of quests) {
    if (q.state !== 'active') continue;
    if (!best) {
      best = q;
      continue;
    }
    const d = questLeft(q) - questLeft(best);
    if (d < 0 || (d === 0 && (q.reward > best.reward || (q.reward === best.reward && q.id < best.id)))) best = q;
  }
  return best;
}

/** A missão numa linha, para o cartão fechado: "Alameda 5/7", "Fechar Aldeia: faltam 2". */
export function questShort(q: Quest, theme: Pick<Theme, 'terrainNames' | 'synergy'>) {
  const name = theme.terrainNames[q.terrain];
  if (q.kind === 'close') return `Fechar ${name}: ${q.open === 1 ? 'falta 1' : `faltam ${q.open ?? 0}`}`;
  const count = `${Math.min(q.progress, q.target)}/${q.target}`;
  if (q.kind === 'perfect') return `${q.min ? `Perfeitos com ${q.min}+ vizinhas` : 'Encaixes perfeitos'} ${count}`;
  if (q.kind === 'synergy') return `${theme.synergy[q.syn!]} ${count}`;
  return `${name} ${groupCount(q)}`;
}

/**
 * O cartão das missões. Fechado, mostra a missão mais perto de terminar e, em `more`, quantas outras
 * há; aberto, é o título da lista ("3 missões").
 */
export function foldParts(quests: readonly Quest[], theme: Pick<Theme, 'terrainNames' | 'synergy'>, open: boolean) {
  const n = quests.filter((q) => q.state === 'active').length;
  const near = nearestQuest(quests);
  if (open || !near) return { text: n === 1 ? '1 missão' : `${n} missões`, more: 0 };
  return { text: questShort(near, theme), more: n - 1 };
}

/** O aviso de quando a peça na mão é a última da pilha: lembra de onde vêm mais peças (na pilha fixa, de lugar nenhum). */
export function lastPieceNote(activeQuest: boolean, fixedStack: boolean) {
  if (fixedStack) return 'Última peça da pilha.';
  return activeQuest ? 'Última peça. Cumprir uma missão devolve peças à pilha.' : 'Última peça. Cercar uma peça com 6 vizinhas encaixadas devolve uma à pilha.';
}

interface PeekParts {
  points: number;
  /** Bordas que encaixam e se o encaixe é perfeito; 0 e false onde a regra não conta bordas (Terra contínua). */
  matches: number;
  perfect: boolean;
  /** Interações entre bordas diferentes. */
  synergies: number;
  /** O que mais muda o placar ou a pilha, já escrito: "cumpre missão", "+6 peças", "chega ao mar +60"... */
  extras: readonly string[];
  /** O que só muda a paisagem: "2 sobem", "1 cresce". */
  scenery: readonly string[];
}

/** Peças que mudam a paisagem. Cada casa entra uma vez, mesmo quando sobe e cresce. */
export function sceneryLabels({ rise, grow, both }: { rise: number; grow: number; both: number }): string[] {
  const up = rise - both, growth = grow - both;
  const parts: string[] = [];
  if (up) parts.push(up === 1 ? '1 sobe' : `${up} sobem`);
  if (growth) parts.push(growth === 1 ? '1 cresce' : `${growth} crescem`);
  if (both) parts.push(both === 1 ? '1 sobe e cresce' : `${both} sobem e crescem`);
  return parts;
}

/**
 * A etiqueta do fantasma, em duas linhas no máximo: em cima, os pontos e de onde vêm (bordas, perfeito,
 * interação, missão, peças); embaixo, em tom menor, o que só muda a paisagem. Sem paisagem, uma linha só.
 */
export function peekLines(p: PeekParts) {
  const parts = [`+${p.points}`];
  // "Perfeito" já diz que todas as bordas vizinhas encaixaram: a contagem só aparece sem ele (a etiqueta cobre o mapa).
  if (p.perfect) parts.push('perfeito');
  else if (p.matches > 0) parts.push(p.matches === 1 ? '1 borda' : `${p.matches} bordas`);
  if (p.synergies > 0) parts.push(p.synergies === 1 ? '1 interação' : `${p.synergies} interações`);
  parts.push(...p.extras.filter(Boolean));
  return { text: parts.join(' · '), sub: p.scenery.filter(Boolean).join(' · ') };
}

interface Inset { l: number; t: number; r: number; b: number }
interface Box { left: number; top: number; right: number; bottom: number }

interface EdgeArrow {
  x: number;
  y: number;
  /** Para onde a seta aponta, em radianos (0 = direita, π/2 = para baixo, como na tela). */
  angle: number;
}

/**
 * Um ponto da tela fora da área livre (a janela menos `free`) vira uma seta perto da borda, na direção
 * dele a partir do centro; dentro da área, null. A seta fica dentro de `pad` (margens maiores que as de
 * `free`: a etiqueta dela tem largura) e fora dos cartões do HUD (`boxes`): se cair sob um, recua para o
 * centro até sair. `behind` = o ponto está atrás da câmera (a projeção sai espelhada).
 */
export function edgeArrow(x: number, y: number, w: number, h: number, free: Inset, pad: Inset = free, behind = false, boxes: readonly Box[] = []): EdgeArrow | null {
  const cx = w / 2, cy = h / 2;
  let dx = x - cx, dy = y - cy;
  if (behind) {
    dx = -dx;
    dy = -dy;
  }
  const inside = !behind && x >= free.l && x <= w - free.r && y >= free.t && y <= h - free.b;
  if (inside || !Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) return null;
  // Escala o vetor até a primeira borda da área da seta (nunca além do próprio ponto, se ele estiver à vista).
  const kx = dx > 0 ? (w - pad.r - cx) / dx : dx < 0 ? (pad.l - cx) / dx : Infinity;
  const ky = dy > 0 ? (h - pad.b - cy) / dy : dy < 0 ? (pad.t - cy) / dy : Infinity;
  let k = Math.max(0, Math.min(kx, ky, behind ? Infinity : 1));
  const covered = (px: number, py: number) => boxes.some((b) => px >= b.left && px <= b.right && py >= b.top && py <= b.bottom);
  for (let i = 0; i < 24 && covered(cx + dx * k, cy + dy * k); i++) k *= 0.94;
  return { x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx) };
}

/**
 * O número que sobe de 0 a `to` em `ms` (placar final), depressa no começo e devagar no fim. `t` pode vir negativo: a hora que o
 * navegador entrega ao quadro é a do começo dele, às vezes anterior ao clique que abriu o painel, e o placar saía abaixo de zero.
 */
export function countValue(to: number, t: number, ms: number): number {
  const k = Math.max(0, Math.min(1, t / ms));
  return Math.round(to * (1 - Math.pow(1 - k, 3)));
}
