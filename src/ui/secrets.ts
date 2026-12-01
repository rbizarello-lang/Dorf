// Segredos das paisagens no Almanaque (J5.1): o que já foi achado, a pista do que falta e a conta por tema.
// Puro: quem tem o armazenamento lê e grava. A chave é `retalhos.segredos`, uma lista de "tema:ovo".
import type { EggSpec, EggTrigger } from '../core/eggs';

const SECRET_RE = /^[a-z0-9-]{1,32}:[a-z0-9-]{1,48}$/;
export const secretKey = (themeId: string, eggId: string) => `${themeId}:${eggId}`;
export const validSecret = (k: string) => SECRET_RE.test(k);

/** Lê a lista guardada com validação (formato e tamanho). Nunca lança. */
export function cleanSecrets(raw: string | null): Set<string> {
  try {
    const v = JSON.parse(raw ?? '[]') as unknown;
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && SECRET_RE.test(x)).slice(0, 400) : []);
  } catch {
    return new Set();
  }
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** A parte do dia de um gatilho de hora, sem números (o meio do período; `from` > `to` atravessa a meia-noite). */
function dayPart(from: number, to: number): string {
  const mid = from <= to ? (from + to) / 2 : ((from + to + 24) / 2) % 24;
  return mid >= 22 || mid < 3 ? 'tarde da noite' : mid < 5 ? 'de madrugada' : mid < 11 ? 'de manhã' : mid < 13 ? 'por volta do meio-dia' : mid < 18 ? 'à tarde' : 'à noite';
}

/**
 * A pista de um segredo ainda não achado: uma frase, sem números, que aponta o assunto sem entregar a conta
 * (quantas peças, que hora, que chance). Sai dos gatilhos do ovo, então todo tema tem pista sem escrever nada;
 * `EggSpec.hint`, quando o tema quiser, vence. O relógio vem primeiro: sem ele o resto não basta.
 */
export function secretHint(egg: EggSpec, terrainNames: readonly string[]): string {
  if (egg.hint) return egg.hint;
  const of = <K extends EggTrigger['kind']>(kind: K) => egg.when.filter((t): t is Extract<EggTrigger, { kind: K }> => t.kind === kind);
  // "peças de Tulipas", "peças de Aldeia": o nome depois de "de" concorda com qualquer terreno de qualquer tema, e
  // fica como o tema o escreve (em minúsculas, "Nilo" viraria "nilo").
  const name = (t: number) => terrainNames[t] ?? 'terreno';
  const hora = of('hora')[0];
  const data = of('data').length > 0;
  const count = of('pecas')[0];
  const pecas = !!count;
  if (hora || data) {
    const months = [...new Set((egg.holidays ?? []).map((h) => MONTHS[h.month - 1]).filter(Boolean))];
    const parts = [
      ...(hora ? [dayPart(hora.from, hora.to)] : []),
      ...(data ? [months.length === 1 ? `em ${months[0]}` : 'em certos dias do ano'] : []),
      ...(pecas ? ['com a partida já adiantada'] : []),
    ];
    return `Só acontece ${parts.join(', ')}.`;
  }
  const tail = of('sorte').length ? ', com um pouco de sorte' : '';
  const degrau = of('degrau')[0];
  if (degrau) return `Acontece onde ${name(degrau.terrain)} encontra ${name(degrau.terrain)} em outra altura do terreno${tail}.`;
  const grupo = of('grupo')[0];
  if (grupo) return `Junte muitas peças de ${name(grupo.terrain)} num grupo só${tail}.`;
  const bordas = of('bordas');
  if (bordas.length) {
    const names = [...new Set(bordas.map((b) => name(b.terrain)))];
    if (names.length === 1) return `Tem a ver com uma peça ${bordas[0].min >= 4 ? 'quase toda ' : ''}de ${names[0]}${tail}.`;
    return `Tem a ver com uma peça em que ${names.slice(0, -1).join(', ')} e ${names[names.length - 1]} se encontram${tail}.`;
  }
  // A contagem não aparece, só o tamanho da espera (dois segredos de contagem no mesmo tema não ficam com a mesma pista).
  if (count) return count.n <= 60 ? 'Chega com o tempo: é só levar a partida adiante.' : count.n <= 300 ? 'Só chega numa partida bem comprida.' : 'Só chega numa partida que parece não ter fim.';
  if (tail) return 'É questão de sorte: pode vir com qualquer peça.';
  return 'Ninguém sabe ainda como acontece.';
}

/** Uma linha da lista de segredos: o achado diz o nome e o contexto; o que falta é "?" com a pista. */
export interface SecretRow {
  id: string;
  found: boolean;
  name: string;
  text: string;
}

export function secretRows(themeId: string, eggs: readonly EggSpec[], found: ReadonlySet<string>, terrainNames: readonly string[]): SecretRow[] {
  return eggs.map((e) => {
    const got = found.has(secretKey(themeId, e.id));
    return { id: e.id, found: got, name: got ? e.name : '?', text: got ? (e.lore ?? e.note ?? '') : secretHint(e, terrainNames) };
  });
}

/** Quantos segredos do tema já foram achados, e quantos ele tem ("2 de 5" no menu de temas). */
export function secretCount(themeId: string, eggs: readonly EggSpec[] | undefined, found: ReadonlySet<string>): { got: number; total: number } {
  const list = eggs ?? [];
  return { got: list.filter((e) => found.has(secretKey(themeId, e.id))).length, total: list.length };
}
