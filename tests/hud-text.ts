// Textos curtos do HUD (src/ui/questText.ts): o estandarte e o cartão fechado das missões, o aviso da
// última peça, a etiqueta do fantasma e a seta de borda da sugestão que ficou fora da janela. E a opção e
// a trégua da câmera que acompanha a ilha (src/ui/follow.ts) e a fila dos avisos (src/ui/toasts.ts).
// E o texto de cada dica (src/ui/tipText.ts) e o lugar da dica ancorada num cartão (`tipSpot`).
import { DEFAULT_RULES } from '../src/core/board';
import { THEMES } from '../src/themes/themes';
import { tipText } from '../src/ui/tipText';
import { Guide, GUIDE_STEPS, guideWanted } from '../src/ui/guide';
import { MODE_TIPS, TIP_IDS, TIP_META, modeTip, tipSpot } from '../src/ui/tutorial';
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

// --- dicas: o texto (um por assunto, com e sem o que a jogada trouxe) e o lugar da dica ancorada
for (const th of THEMES) {
  const R = { ...DEFAULT_RULES, ...th.rules };
  for (const id of TIP_IDS) {
    const t = tipText(id, th, R);
    ok(t.title.length > 2 && t.html.length > 20 && !/undefined|NaN|\[object/.test(t.title + t.html), `dica ${id} (${th.id}): texto inteiro, sem valor faltando`);
  }
}
const R0 = { ...DEFAULT_RULES, ...THEMES[0].rules };
ok(tipText('missao', THEMES[0], R0, { quest: { label: 'Alameda 7', reward: 3 } }).html.startsWith('Alameda 7: cumprida, rende +3 peças.'), 'a dica da missão nova fala da missão');
ok(tipText('missao', THEMES[0], R0).title === 'Missões', 'relida na ajuda, a dica da missão fala do assunto em geral');
ok(tipText('especial', THEMES[0], R0, { special: { name: 'Farol', rule: 'Rende pelo rio.' } }).html.startsWith('Farol: rende pelo rio. As peças especiais'), 'a dica da peça especial diz qual é');
ok(tipText('mancha', THEMES[0], R0, { backTile: true }).html.includes('devolve uma peça') && !tipText('mancha', THEMES[0], { ...R0, terraBackTiles: 0 }, { backTile: false }).html.includes('devolve'), 'mancha fechada: só promete a peça de volta quando ela vem');
ok(TIP_IDS.every((id) => TIP_META[id].prio >= 1) && TIP_META.pilha.prio === 3 && TIP_META.estrito.prio === 3, 'toda dica tem prioridade, e as de perigo têm a mais alta');
{
  const VW = 1440, VH = 860, TW = 440, TH = 120;
  const pilha = tipSpot('pilha', { l: 1240, t: 730, r: 1420, b: 790 }, VW, VH, TW, TH)!;
  ok(pilha.side === 'left' && near(pilha.x, 1240 - 14 - TW) && near(pilha.y + pilha.caret, 760), 'dica da pilha: à esquerda dela, com a ponta na altura do contador');
  ok(pilha.y + TH <= VH - 8, 'dica da pilha não sai por baixo da janela');
  const missao = tipSpot('missao', { l: 16, t: 762, r: 276, b: 798 }, VW, VH, TW, TH)!;
  ok(missao.side === 'above' && near(missao.x, 16) && near(missao.y, 762 - 14 - TH) && near(missao.x + missao.caret, 146), 'dica da missão: acima do cartão, com a ponta no meio dele');
  const era = tipSpot('era', { l: 16, t: 14, r: 296, b: 114 }, VW, VH, TW, TH)!;
  ok(era.side === 'below' && near(era.y, 128) && near(era.x + era.caret, 156), 'dica da era: abaixo do placar');
  ok(tipSpot('missao', { l: 0, t: 0, r: 0, b: 0 }, VW, VH, TW, TH) === null, 'cartão fora da tela: a dica fica no lugar de sempre');
  ok(tipSpot('pilha', { l: 300, t: 700, r: 400, b: 760 }, VW, VH, TW, TH) === null, 'sem espaço à esquerda da pilha: lugar de sempre');
  ok(tipSpot('missao', { l: 16, t: 90, r: 276, b: 130 }, VW, VH, TW, TH) === null && tipSpot('era', { l: 16, t: 14, r: 296, b: 780 }, VW, VH, TW, TH) === null, 'sem espaço acima ou abaixo: lugar de sempre');
  ok(tipSpot('era', { l: 16, t: 14, r: 296, b: 114 }, 400, VH, TW, TH) === null, 'janela mais estreita que a dica: lugar de sempre');
}

// --- cartões de modo (J3.4): três linhas, com os números do modo e não os da partida aberta
for (const id of MODE_TIPS) {
  const t = tipText(id, THEMES[0], R0);
  ok(t.html.split('<br>').length === 3, `cartão do modo ${id}: três linhas`);
  ok(modeTip(id) === id, `o modo ${id} tem cartão`);
}
ok(modeTip('classico') === null && modeTip('entrepostos') === null && modeTip('inventado') === null, 'Clássico (dica do primeiro lance), Entrepostos (diálogo da carta) e modo que não existe: sem cartão');
ok(tipText('rapida', THEMES[0], R0).html.startsWith('30 peças') && tipText('exploradores', THEMES[0], R0).html.startsWith('10 sítios'), 'o cartão usa as regras do modo dele, mesmo com outro modo em jogo');
ok(tipText('rapida', THEMES[0], R0).title === 'Partida rápida' && tipText('rotas', THEMES[0], R0).title === 'Estrada Real', 'o título do cartão é o nome do modo');
ok(tipText('diario', THEMES[0], R0, { daily: { name: 'Pilha farta', desc: 'A pilha começa com 70 peças em vez de 50.' } }).html.includes('Regra de hoje: a pilha começa com 70'), 'o cartão do Desafio do dia diz a regra de hoje');
for (const id of MODE_TIPS) ok(tipText(id, THEMES[0], R0).html.split('<br>').every((l) => l.length <= 62), `cartão do modo ${id}: linhas curtas`);
ok(MODE_TIPS.every((id) => TIP_META[id].prio === 3), 'cartão de modo não espera o ritmo das dicas comuns');

// --- as três jogadas guiadas (J3.1)
ok(guideWanted(null, false, true) && !guideWanted('1', false, true) && !guideWanted(null, true, true) && !guideWanted(null, false, false), 'a guia vale só para quem nunca a viu nem viu a dica do primeiro lance, fora dos modos de teste');
{
  const g = new Guide(10);
  ok(g.active && g.step === 0 && g.mark === 'anel' && g.card!.html.includes('anel') && g.card!.html.includes('10 pontos'), 'primeira jogada: o anel mostra onde encaixar');
  g.rotated();
  ok(g.mark === 'anel', 'girar na primeira jogada não tira o anel');
  g.placed();
  ok(g.step === 1 && g.mark === 'giro' && g.card!.title === 'Gire a peça' && !g.turned, 'segunda jogada: pede um giro');
  const antes = g.card!.html;
  g.rotated();
  ok(g.mark === null && g.card!.html !== antes, 'girou: o realce dos botões sai e o cartão muda');
  g.undone();
  ok(g.step === 0 && g.mark === 'anel', 'o desfazer volta um passo');
  g.undone();
  ok(g.step === 0, 'e não passa do primeiro');
  g.placed();
  g.placed();
  ok(g.step === 2 && g.mark === 'etiqueta' && g.card!.title === 'Leia a etiqueta', 'terceira jogada: aponta a etiqueta (qualquer jogada avança, com ou sem giro)');
  g.placed();
  ok(!g.active && g.finished && g.step === GUIDE_STEPS && g.mark === null && g.card!.title === 'Pronto', 'depois da terceira: a despedida, sem realce');
  g.placed();
  g.undone();
  ok(g.step === GUIDE_STEPS && g.finished, 'acabada, a guia não anda mais');
  const s = new Guide(10);
  s.placed();
  s.skip();
  ok(!s.active && !s.finished && s.card === null && s.mark === null, 'pulada: some na hora, sem despedida');
  s.placed();
  ok(s.step === 1, 'e não volta');
}

if (fails) {
  console.error(`${fails} falha(s) em hud-text`);
  process.exit(1);
}
console.log('hud-text ok');
