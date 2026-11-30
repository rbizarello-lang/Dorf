// Textos curtos do HUD (src/ui/questText.ts): o estandarte e o cartão fechado das missões, o aviso da
// última peça, a etiqueta do fantasma e a seta de borda da sugestão que ficou fora da janela. E a opção e
// a trégua da câmera que acompanha a ilha (src/ui/follow.ts) e a fila dos avisos (src/ui/toasts.ts).
import type { Quest } from '../src/core/board';
import { FOLLOW_TRUCE_MS, followNow, followWanted } from '../src/ui/follow';
import { RUSH, ToastQueue, toastMs } from '../src/ui/toasts';
import { edgeArrow, foldParts, lastPieceNote, nearestQuest, peekLines, questLeft, questMarker, questShort } from '../src/ui/questText';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

const theme = {
  terrainNames: ['Prado', 'Mata', 'Roça', 'Aldeia', 'Rio', 'Trilho'],
  synergy: { mill: 'Moinho', lumber: 'Serraria', pasture: 'Curral', market: 'Feira' },
} as unknown as Parameters<typeof questShort>[1];
let seq = 0;
const quest = (p: Partial<Quest>): Quest => ({ id: ++seq, kind: 'group', terrain: 1, target: 7, exact: false, anchor: null as never, sector: 0, progress: 5, state: 'active', reward: 4, ...p });

// --- estandarte
ok(questMarker(quest({})) === '5/7', 'missão de grupo mostra o progresso, não só o alvo');
ok(questMarker(quest({ exact: true })) === '5/=7', 'tamanho exato leva o sinal de igual no alvo');
ok(questMarker(quest({ progress: 9 })) === '7/7', 'grupo que já passou do alvo não mostra mais que o alvo');
ok(questMarker(quest({ progress: 12, target: 15 })) === '12/15', 'dois algarismos');
ok(questMarker(quest({ kind: 'close', target: 4, progress: 2, open: 2 })) === '◯2', 'fechar: bordas abertas');
ok(questMarker(quest({ kind: 'perfect', target: 3, progress: 1 })) === '★2' && questMarker(quest({ kind: 'synergy', target: 2, progress: 0 })) === '✦2', 'contagem: quantas faltam');

// --- quanto falta e a mais perto de terminar
ok(questLeft(quest({})) === 2 && questLeft(quest({ progress: 9 })) === 0, 'grupo: peças que faltam, nunca negativo');
ok(questLeft(quest({ kind: 'close', target: 4, progress: 1, open: 3 })) === 3, 'fechar: bordas abertas');
const a = quest({ progress: 3 }), b = quest({ kind: 'close', terrain: 3, target: 4, progress: 3, open: 1, reward: 3 }), c = quest({ kind: 'perfect', target: 3, progress: 2, reward: 5 });
ok(nearestQuest([a, b, c]) === c, 'empate em quanto falta: vence a que rende mais peças');
ok(nearestQuest([a, b]) === b, 'a que falta menos');
ok(nearestQuest([b, quest({ kind: 'close', terrain: 0, target: 2, progress: 1, open: 1, reward: 3 })]) === b, 'empate em tudo: a mais antiga');
ok(nearestQuest([quest({ state: 'done' }), quest({ state: 'failed' })]) === null && nearestQuest([]) === null, 'sem missão ativa não há a mais perto');
ok(nearestQuest([quest({ state: 'done', progress: 7 }), a]) === a, 'missão cumprida ou perdida não entra');

// --- cartão fechado e aberto
ok(questShort(a, theme) === 'Mata 3/7' && questShort(quest({ exact: true }), theme) === 'Mata 5/=7', 'grupo numa linha');
ok(questShort(b, theme) === 'Fechar Aldeia: falta 1' && questShort(quest({ kind: 'close', terrain: 3, target: 4, progress: 1, open: 3 }), theme) === 'Fechar Aldeia: faltam 3', 'fechar numa linha, singular e plural');
ok(questShort(c, theme) === 'Encaixes perfeitos 2/3', 'encaixes perfeitos numa linha');
ok(questShort(quest({ kind: 'synergy', syn: 'mill', target: 2, progress: 1 }), theme) === 'Moinho 1/2', 'interação numa linha, com o nome do tema');
ok(same(foldParts([a, b, c], theme, false), { text: 'Encaixes perfeitos 2/3', more: 2 }), 'fechado: a mais perto de terminar e quantas mais há');
ok(same(foldParts([a], theme, false), { text: 'Mata 3/7', more: 0 }), 'fechado com uma missão só');
ok(same(foldParts([a, b, c], theme, true), { text: '3 missões', more: 0 }) && same(foldParts([a], theme, true), { text: '1 missão', more: 0 }), 'aberto: o título da lista');
ok(same(foldParts([quest({ state: 'done' })], theme, false), { text: '0 missões', more: 0 }), 'sem missão ativa (o cartão fica escondido)');

// --- última peça
ok(lastPieceNote(true, false).includes('missão') && lastPieceNote(false, false).includes('6 vizinhas'), 'o aviso lembra de onde vêm mais peças');
ok(lastPieceNote(true, true) === 'Última peça da pilha.' && lastPieceNote(false, true) === 'Última peça da pilha.', 'na pilha fixa nenhuma peça volta: o aviso não promete');

// --- etiqueta do fantasma
const peek = { points: 110, matches: 5, perfect: true, synergies: 0, extras: ['cumpre missão', '+6 peças'], scenery: ['2 sobem'] };
ok(same(peekLines(peek), { text: '+110 · perfeito · cumpre missão · +6 peças', sub: '2 sobem' }), 'em cima, os pontos e de onde vêm; embaixo, a paisagem (o perfeito dispensa a contagem das bordas)');
ok(peekLines({ ...peek, perfect: false }).text === '+110 · 5 bordas · cumpre missão · +6 peças', 'sem o perfeito, a contagem das bordas');
ok(same(peekLines({ ...peek, points: 10, matches: 1, perfect: false, extras: [], scenery: [] }), { text: '+10 · 1 borda', sub: '' }), 'uma borda, no singular, e sem segunda linha');
ok(same(peekLines({ ...peek, points: 0, matches: 0, perfect: false, extras: [], scenery: [] }), { text: '+0', sub: '' }), 'jogada que não rende nada: só o total');
ok(peekLines({ ...peek, synergies: 1 }).text.includes(' · 1 interação · ') && peekLines({ ...peek, synergies: 2 }).text.includes(' · 2 interações · '), 'interações, singular e plural');
ok(same(peekLines({ points: 42, matches: 0, perfect: false, synergies: 0, extras: ['fecha', ''], scenery: ['1 sobe', '', '2 crescem'] }), { text: '+42 · fecha', sub: '1 sobe · 2 crescem' }), 'onde a regra não conta bordas (Terra) a linha de cima fica só com o total e os extras; trechos vazios somem');
ok(!peekLines(peek).text.includes('sobem') && !peekLines(peek).sub.includes('+'), 'paisagem nunca sobe para a linha dos pontos, e ponto nunca desce');

// --- câmera que acompanha a ilha: a opção e a trégua
ok(followWanted(null) && followWanted('1') && followWanted('x') && !followWanted('0'), 'ligada por padrão: só o valor 0 guardado desliga');
ok(followNow(true, 10_000, -Infinity), 'ninguém mexeu na câmera: acompanha');
ok(!followNow(true, 10_000, 10_000 - FOLLOW_TRUCE_MS + 1) && followNow(true, 10_000, 10_000 - FOLLOW_TRUCE_MS), 'trégua: espera o tempo inteiro depois do último gesto');
ok(!followNow(false, 10_000, -Infinity) && !followNow(true, 10_000, -Infinity, true), 'opção desligada ou jogo ocupado (gravação, foto, IA): não acompanha');

// --- avisos em fila: nenhum se perde, no máximo dois à vista, em ordem
{
  // Relógio falso: `later` guarda o que vence e `run(t)` avança o tempo.
  let clock = 0;
  const due: { at: number; fn: () => void }[] = [];
  const seen: string[] = [], gone: string[] = [], lasted = new Map<string, number>();
  let peak = 0;
  const q: ToastQueue<{ id: string; ms: number }> = new ToastQueue(2, {
    show: (t, ms) => { seen.push(t.id); lasted.set(t.id, ms); peak = Math.max(peak, q.visible); },
    hide: (t) => gone.push(t.id),
    later: (fn, ms) => due.push({ at: clock + ms, fn }),
  });
  const run = (until: number) => {
    for (;;) {
      due.sort((a, b) => a.at - b.at);
      if (!due.length || due[0].at > until) break;
      const d = due.shift()!;
      clock = d.at;
      d.fn();
    }
    clock = until;
  };
  for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) q.push({ id, ms: 1000 });
  ok(same(seen, ['a', 'b']) && q.visible === 2 && q.waiting === 4, 'dois entram na hora, os outros esperam (antes o quarto derrubava o primeiro)');
  run(999);
  ok(same(seen, ['a', 'b']) && gone.length === 0, 'ninguém sai antes do tempo');
  run(1000);
  ok(same(gone, ['a', 'b']) && same(seen, ['a', 'b', 'c', 'd']) && q.waiting === 2, 'quando um sai, o próximo da fila entra, em ordem');
  ok(lasted.get('c') === 1000 * RUSH && lasted.get('d') === 1000 * RUSH, 'com dois ou mais esperando, o que entra fica menos tempo');
  run(1000 + 1000 * RUSH);
  ok(same(seen, ['a', 'b', 'c', 'd', 'e', 'f']) && lasted.get('e') === 1000 && lasted.get('f') === 1000, 'fila curta de novo: tempo cheio');
  run(60_000);
  ok(same(gone, ['a', 'b', 'c', 'd', 'e', 'f']) && q.visible === 0 && q.waiting === 0, 'todos saem, na ordem em que entraram');
  ok(q.pushed === 6 && q.shown === 6 && peak === 2, 'nenhum aviso perdido e nunca mais de dois à vista');
  q.push({ id: 'g', ms: 500 });
  ok(seen.at(-1) === 'g' && q.visible === 1, 'fila vazia: o aviso novo entra na hora');
}
ok(toastMs([{ text: 'a' }]) === 3300 && toastMs([{ text: 'a' }, { text: 'b' }, { text: 'c' }]) === 5100, 'cada linha a mais soma tempo de leitura');
ok(toastMs([{ text: 'a', kind: 'bad' }]) === 5300 && toastMs(Array.from({ length: 12 }, () => ({ text: 'x' }))) === 8000, 'aviso ruim fica mais; teto de 8 s');

// --- seta de borda
const W = 1000, H = 600, free = { l: 10, t: 60, r: 90, b: 10 }, pad = { l: 60, t: 90, r: 60, b: 30 };
ok(edgeArrow(500, 300, W, H, free, pad) === null && edgeArrow(11, 61, W, H, free, pad) === null && edgeArrow(909, 589, W, H, free, pad) === null, 'ponto dentro da área livre não tem seta');
const right = edgeArrow(1400, 300, W, H, free, pad)!;
ok(near(right.x, W - pad.r) && near(right.y, 300) && near(right.angle, 0), 'fora à direita: seta na margem direita, apontando para a direita');
const up = edgeArrow(500, -200, W, H, free, pad)!;
ok(near(up.x, 500) && near(up.y, pad.t) && near(up.angle, -Math.PI / 2), 'fora acima: seta sob a barra, apontando para cima');
const diag = edgeArrow(-500, 900, W, H, free, pad)!;
ok(diag.x >= pad.l - 1e-6 && diag.y <= H - pad.b + 1e-6 && (near(diag.x, pad.l) || near(diag.y, H - pad.b)), 'na diagonal: encosta na primeira margem que encontra');
ok(near(Math.tan(diag.angle), (900 - 300) / (-500 - 500)) && diag.angle > Math.PI / 2, 'e aponta na direção do ponto');
const strip = edgeArrow(950, 300, W, H, free, pad)!;
ok(near(strip.x, W - pad.r) && near(strip.angle, 0), 'ponto à vista, mas na faixa em que a etiqueta não cabe: a seta fica para dentro');
const close = edgeArrow(40, 30, W, H, { l: 10, t: 60, r: 90, b: 10 }, { l: 20, t: 20, r: 20, b: 20 })!;
ok(near(close.x, 40) && near(close.y, 30), 'a seta nunca passa do próprio ponto quando ele está à vista');
const back = edgeArrow(300, 300, W, H, free, pad, true)!;
ok(near(back.x, W - pad.r) && near(back.angle, 0), 'ponto atrás da câmera: a projeção sai espelhada, a seta aponta para o lado certo');
const box = { left: 880, top: 200, right: 1000, bottom: 400 };
const dodge = edgeArrow(1400, 300, W, H, free, pad, false, [box])!;
ok(dodge.x < box.left && near(dodge.y, 300) && near(dodge.angle, 0), 'seta que cairia sob um cartão recua para o centro até sair');
ok(edgeArrow(NaN, 300, W, H, free, pad) === null && edgeArrow(Infinity, 300, W, H, free, pad) === null, 'ponto sem projeção não tem seta');

if (fails) {
  console.error(`${fails} falha(s) em hud-text`);
  process.exit(1);
}
console.log('hud-text ok');
