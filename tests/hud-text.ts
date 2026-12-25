// Textos curtos do HUD (src/ui/questText.ts): o estandarte e o cartão fechado das missões, o aviso da
// última peça, a etiqueta do fantasma e a seta de borda da sugestão que ficou fora da janela. E a opção e
// a trégua da câmera que acompanha a ilha (src/ui/follow.ts) e a fila dos avisos (src/ui/toasts.ts).
// E o texto de cada dica (src/ui/tipText.ts) e o lugar da dica ancorada num cartão (`tipSpot`).
// E os segredos do Almanaque (src/ui/secrets.ts): a pista do que falta, a lista e a conta por tema.
// E o caderno de campo (src/ui/fieldbook.ts): os marcos, os enfeites que liberam, o brasão e a cor da casa de
// paisagem (src/ui/banner.ts) e as medidas da moldura da foto (src/ui/photoFrame.ts).
// E as setas que levam o fantasma de casa em casa (src/ui/keyCells.ts).
import { DEFAULT_RULES } from '../src/core/board';
import { THEMES } from '../src/themes/themes';
import { vivaPreference } from '../src/ui/a11y';
import { blessingRule } from '../src/ui/eraChoice';
import { MODES } from '../src/core/modes';
import { edgeSpot } from '../src/ui/minimap';
import { tipText } from '../src/ui/tipText';
import { Guide, GUIDE_STEPS, guideWanted } from '../src/ui/guide';
import { beaten, cleanMarks, headline, markText, marksOf, mergeMarks } from '../src/ui/marks';
import { DAILY_KEEP, addDays, cleanDaily, dailyCalendar, dayStreak, isDay, noteDaily, type DailyLog } from '../src/ui/daily';
import { MODE_TIPS, TIP_IDS, TIP_META, modeTip, tipSpot } from '../src/ui/tutorial';
import type { Quest } from '../src/core/board';
import { FOLLOW_TRUCE_MS, followNow, followWanted } from '../src/ui/follow';
import { cleanSecrets, secretCount, secretHint, secretKey, secretRows, validSecret } from '../src/ui/secrets';
import { MARCO_GROUP, MARCO_IDS, REWARD_IDS, cleanFieldbook, marcoText, marcosGot, marcosMet, marcosOf, noteMarcos, rewardNeed, rewardsFor, type FieldFacts } from '../src/ui/fieldbook';
import { bannerSvg, chargeEmblem, dress, houseHex, validBanner, validHouse, type Unlocked } from '../src/ui/banner';
import { EMBLEM_NAME, EMBLEM_SVG } from '../src/ui/frames';
import { frameLayout } from '../src/ui/photoFrame';
import type { EggSpec } from '../src/core/eggs';
import { RUSH, ToastQueue, toastMs } from '../src/ui/toasts';
import { STEP_CONE_DEG, stepCell, type ScreenCell } from '../src/ui/keyCells';
import { DIRS, hexToWorld, hkey, unkey } from '../src/core/hex';
import { mulberry32 } from '../src/core/rng';
import { countValue, edgeArrow, foldParts, lastPieceNote, nearestQuest, peekLines, questLeft, questMarker, questShort, sceneryLabels } from '../src/ui/questText';
import { VOLUME_FULL, VOLUME_STEP, parseVolumes, volumeGain, volumeText, volumeValue } from '../src/ui/volume';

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
ok(questMarker(quest({ kind: 'close', target: 4, progress: 2, open: 2 })) === '○2', 'fechar: bordas abertas');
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
ok(same(sceneryLabels({ rise: 2, grow: 3, both: 1 }), ['1 sobe', '2 crescem', '1 sobe e cresce']), 'uma peça que sobe e cresce aparece uma vez com os dois efeitos');
ok(same(sceneryLabels({ rise: 2, grow: 2, both: 2 }), ['2 sobem e crescem']), 'se todas fazem os dois, há uma só contagem no plural');
ok(sceneryLabels({ rise: 0, grow: 0, both: 0 }).length === 0, 'sem prévia de paisagem, a etiqueta não tem segunda linha');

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
  // Clicado antes da hora (o convite às cenas): sai já, o próximo entra, e o relógio dele não o tira outra vez.
  const h = { id: 'h', ms: 8000 };
  q.push(h);
  q.push({ id: 'i', ms: 5000 });
  q.end(h);
  ok(gone.at(-1) === 'h' && seen.at(-1) === 'i' && q.visible === 2 && q.waiting === 0, 'aviso clicado dá a vez ao próximo');
  run(120_000);
  ok(gone.filter((id) => id === 'h').length === 1 && q.visible === 0, 'o aviso clicado sai uma vez só');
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
  const zen = new Guide(10, false, 'zen');
  for (let i = 0; i < GUIDE_STEPS; i++) zen.placed();
  ok(zen.card!.html.includes('Encerrar e ver o resumo') && !zen.card!.html.includes('esvazia'), 'o Zen ensina como encerrar uma partida infinita');
  const terra = new Guide(12, false, 'terra');
  ok(terra.card!.html.includes('continuidade') && !terra.card!.html.includes('12 pontos'), 'Terra não promete o valor máximo por encaixe');
  const tour = new Guide(12, false, 'terra', true);
  ok(tour.length === 8 && tour.mark === 'anel', 'a prática começa no anel');
  for (let i = 0; i < 8; i++) {
    ok(tour.active && !!tour.card, 'uma lição por jogada');
    tour.placed();
  }
  ok(tour.finished && tour.mark === null && tour.card!.html.includes('sem salvar'), 'a prática termina explicando a volta');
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
  // Na tela de toque o cartão fala em tocar e nos botões, sem tecla nem clique.
  const t = new Guide(10, true);
  ok(t.card!.html.includes('Toque') && t.card!.html.includes('10 pontos') && !t.card!.html.includes('clique'), 'toque: a primeira jogada pede o toque');
  t.placed();
  ok(!t.card!.html.includes('<kbd>') && t.card!.html.includes('botões'), 'toque: o giro pelos botões, sem tecla');
}

// Marcas pessoais (J4.2): o que a partida bateu do histórico do modo.
{
  const names = ['Prado', 'Mata', 'Lavoura', 'Vila', 'Rio', 'Estrada'];
  const a = marksOf([4, 11, 6, 9, 3, 2], 7, 5, 4, 52);
  ok(a.g1 === 11 && a.perfects === 7 && a.tiles === 52, 'marcas da partida: grupos na ordem dos terrenos e os totais');
  ok(beaten(undefined, a).length === 0, 'sem histórico (primeira partida do modo) nenhuma marca é batida');
  const b = marksOf([4, 14, 6, 9, 3, 2], 9, 5, 3, 52);
  const hit = beaten(a, b);
  ok(hit.length === 2 && hit[0].id === 'perfects' && hit[1].id === 'g1' && hit[1].value === 14 && hit[1].prev === 11, 'batidas: só as que passaram, da maior folga para a menor (9/7 antes de 14/11)');
  ok(beaten(marksOf([0, 0, 0, 0, 0, 0], 0, 0, 0, 0), b).length === 0, 'marca que nunca existiu (zero) não conta como batida');
  ok(beaten(b, b).length === 0, 'igualar não é bater');
  ok(beaten(marksOf([1, 1, 1, 1, 1, 1], 1, 1, 1, 1), marksOf([2, 2, 2, 2, 2, 2], 2, 2, 2, 2)).length === 0, 'passar de 1 para 2 não é marca');
  ok(beaten(marksOf([5, 5, 5, 5, 1, 1], 9, 9, 9, 9), marksOf([6, 5, 5, 5, 9, 9], 9, 9, 9, 9)).map((l) => l.id).join() === 'g0,g4,g5', 'rio e estrada vêm depois dos outros, mesmo com folga maior');
  const m = mergeMarks(a, b);
  ok(m.g1 === 14 && m.perfects === 9 && m.quests === 4 && m.tiles === 52, 'o histórico guarda o maior de cada marca');
  ok(markText('g1', 14, names) === 'mata de 14 peças' && markText('g3', 1, names) === 'vila de 1 peça' && markText('perfects', 9, names) === '9 encaixes perfeitos' && markText('perfects', 1, names) === '1 encaixe perfeito' && markText('tiles', 1240, names) === '1.240 peças', 'texto das marcas: o terreno do tema, plural e milhar');
  ok(headline(m).join() === 'g1,perfects,tiles' && headline(marksOf([0, 0, 0, 0, 5, 5], 0, 0, 0, 3)).join() === 'tiles', 'o resumo: o maior grupo de terra, os perfeitos e as peças, sem marca zerada');
  ok(beaten(a, marksOf([4, 11, 6, 9, 3, 2], 7, 5, 4, 60)).length === 1 && beaten(a, marksOf([4, 11, 6, 9, 3, 2], 7, 5, 4, 60), ['tiles']).length === 0 && headline(m, ['tiles']).join() === 'g1,perfects,synergies', 'marca que o modo não disputa (peças na pilha fixa) fica de fora, e o resumo usa as interações');
  const raw = JSON.stringify({ classico: a, zen: { g1: -3, perfects: 'x', tiles: 2.5, g0: 8 }, inventado: a, rapida: [1, 2] });
  const c = cleanMarks(raw, ['classico', 'zen', 'rapida']);
  ok(Object.keys(c).join() === 'classico,zen' && c.classico.g1 === 11 && c.zen.g0 === 8 && c.zen.g1 === 0 && c.zen.perfects === 0 && c.zen.tiles === 0, 'leitura do guardado: modo desconhecido sai e número inválido vira 0');
  ok(Object.keys(cleanMarks('{nao e json', ['classico'])).length === 0 && Object.keys(cleanMarks(null, ['classico'])).length === 0 && Object.keys(cleanMarks('[1]', ['classico'])).length === 0, 'guardado estragado ou vazio: sem marcas, sem lançar');
}

// Desafio do dia (J4.3): dias jogados, dias seguidos e o calendário de 14 dias.
{
  ok(isDay(20261130) && isDay(20240229) && !isDay(20260229) && !isDay(20261131) && !isDay(42) && !isDay(20261130.5), 'data de verdade: 29/02 só em ano bissexto, 31/11 não existe');
  ok(addDays(20261130, 1) === 20261201 && addDays(20270101, -1) === 20261231 && addDays(20240228, 2) === 20240301 && addDays(20261130, -14) === 20261116, 'somar dias vira o mês e o ano');
  let log: DailyLog = {};
  log = noteDaily(log, 20261128, 900, 20261130);
  log = noteDaily(log, 20261129, 1100, 20261130);
  ok(dayStreak(log, 20261130) === 2, 'hoje ainda sem partida: a sequência vale até ontem');
  log = noteDaily(log, 20261130, 1240, 20261130);
  ok(dayStreak(log, 20261130) === 3 && log[20261130] === 1240, 'três dias seguidos');
  ok(noteDaily(log, 20261130, 800, 20261130)[20261130] === 1240 && noteDaily(log, 20261130, 1500, 20261130)[20261130] === 1500, 'jogar o dia de novo guarda o maior placar');
  ok(noteDaily(log, 20261201, 500, 20261130) === log && noteDaily(log, 123456, 500, 20261130) === log, 'dia depois de hoje ou semente que não é data não entra');
  ok(dayStreak(log, 20261201) === 3 && dayStreak(log, 20261202) === 0, 'a sequência só acaba depois de um dia inteiro sem jogar');
  ok(dayStreak({ 20261126: 5, 20261128: 7 }, 20261128) === 1 && dayStreak({}, 20261130) === 0, 'um buraco corta a contagem');
  const cal = dailyCalendar(log, 20261130);
  ok(cal.length === 14 && cal[0].seed === 20261117 && cal[13].seed === 20261130 && cal[13].today && !cal[12].today, 'calendário: 14 dias, do mais antigo para hoje');
  ok(cal.filter((c) => c.score !== null).length === 3 && cal[11].score === 900 && cal[13].score === 1240 && cal[10].score === null && cal[13].d === 30 && cal[13].m === 11, 'calendário: os dias jogados com o placar e os outros vazios');
  ok(dailyCalendar(log, 20261203).filter((c) => c.score !== null).length === 3 && dailyCalendar(log, 20261215).filter((c) => c.score !== null).length === 0, 'os dias saem do calendário depois de 14 dias');
  const dirty = cleanDaily(JSON.stringify({ 20261130: 1240, 20261131: 5, abc: 3, 20261129: -1, 20261128: 1.5, 20261127: '9', 20261126: 700 }));
  ok(Object.keys(dirty).join() === '20261126,20261130', 'leitura do guardado: só datas de verdade com pontos inteiros');
  ok(Object.keys(cleanDaily('{x')).length === 0 && Object.keys(cleanDaily(null)).length === 0 && Object.keys(cleanDaily('[3]')).length === 0, 'guardado estragado: sem dias, sem lançar');
  const many: Record<string, number> = {};
  for (let i = 0; i < DAILY_KEEP + 30; i++) many[addDays(20261130, -i)] = i;
  const kept = cleanDaily(JSON.stringify(many));
  ok(Object.keys(kept).length === DAILY_KEEP && kept[20261130] === 0 && kept[addDays(20261130, -DAILY_KEEP)] === undefined, 'guarda no máximo os dias mais recentes');
}

// Segredos no Almanaque (J5.1): a pista sai dos gatilhos, uma frase e sem números; o achado mostra o nome e o contexto.
{
  const names = ['Prado', 'Mata', 'Roça', 'Aldeia', 'Rio', 'Trilho'];
  const egg = (when: EggSpec['when'], extra: Partial<EggSpec> = {}): EggSpec => ({ id: 'x', name: 'Nome', when, effect: [], ...extra });
  const hint = (when: EggSpec['when'], extra: Partial<EggSpec> = {}) => secretHint(egg(when, extra), names);
  ok(hint([{ kind: 'grupo', terrain: 1, min: 8 }]) === 'Junte muitas peças de Mata num grupo só.', 'grupo: o terreno pelo nome do tema, sem o tamanho');
  ok(hint([{ kind: 'bordas', terrain: 0, min: 6 }, { kind: 'sorte', chance: 0.4 }]) === 'Tem a ver com uma peça quase toda de Prado, com um pouco de sorte.', 'peça quase toda de um terreno, e a sorte no fim');
  ok(hint([{ kind: 'bordas', terrain: 2, min: 3 }, { kind: 'bordas', terrain: 4, min: 1 }]) === 'Tem a ver com uma peça em que Roça e Rio se encontram.', 'dois terrenos na mesma peça');
  ok(hint([{ kind: 'bordas', terrain: 5, min: 2, max: 2 }, { kind: 'grupo', terrain: 5, min: 5 }]) === 'Junte muitas peças de Trilho num grupo só.', 'grupo vence a forma da peça');
  ok(hint([{ kind: 'degrau', terrain: 2 }]) === 'Acontece onde Roça encontra Roça em outra altura do terreno.', 'degrau');
  ok(hint([{ kind: 'pecas', n: 38 }]) === 'Chega com o tempo: é só levar a partida adiante.' && hint([{ kind: 'pecas', n: 100 }]) === 'Só chega numa partida bem comprida.' && hint([{ kind: 'pecas', n: 1000 }]) === 'Só chega numa partida que parece não ter fim.' && hint([{ kind: 'sorte', chance: 0.1 }]) === 'É questão de sorte: pode vir com qualquer peça.', 'só a contagem de peças (pelo tamanho da espera, sem o número), ou só a sorte');
  ok(hint([{ kind: 'hora', from: 11.75, to: 12.25 }]) === 'Só acontece por volta do meio-dia.' && hint([{ kind: 'hora', from: 22, to: 2 }, { kind: 'pecas', n: 30, min: true }]) === 'Só acontece tarde da noite, com a partida já adiantada.', 'hora: a parte do dia, inclusive atravessando a meia-noite');
  ok(hint([{ kind: 'data' }], { holidays: [{ month: 6, day: 13, until: { month: 6, day: 29 } }] }) === 'Só acontece em junho.' && hint([{ kind: 'data' }], { holidays: [{ month: 4, day: 27 }, { month: 12, day: 5 }] }) === 'Só acontece em certos dias do ano.', 'data: o mês quando é um só');
  ok(hint([{ kind: 'hora', from: 19, to: 23 }, { kind: 'data' }], { holidays: [{ month: 2, day: 1 }] }) === 'Só acontece à noite, em fevereiro.', 'hora e data juntas');
  ok(hint([{ kind: 'pecas', n: 5 }], { hint: 'Pista do tema.' }) === 'Pista do tema.' && hint([]) === 'Ninguém sabe ainda como acontece.', 'a pista escrita no tema vence, e ovo sem gatilho não quebra');
  // Todo segredo de todo tema: uma frase só, sem número, sem entregar o nome nem o aviso.
  let n = 0;
  for (const th of THEMES) {
    // Duas pistas iguais no mesmo tema não ajudam a achar nenhum dos dois (auditoria de 07/12/2026: duas no Brasil, duas no Inverno).
    const hints = new Map<string, string>();
    for (const e of th.eggs ?? []) {
      n++;
      const h = secretHint(e, th.terrainNames);
      ok(!hints.has(h), `${th.id}/${e.id}: a pista repete a de ${hints.get(h)} ("${h}")`);
      hints.set(h, e.id);
      ok(h.length >= 12 && h.length <= 110 && !/\d/.test(h) && h.endsWith('.') && (h.match(/[.!?]/g) ?? []).length === 1, `${th.id}/${e.id}: a pista é uma frase curta sem números ("${h}")`);
      ok(!h.toLowerCase().includes(e.name.toLowerCase()), `${th.id}/${e.id}: a pista não diz o nome`);
      // Terreno citado na pista tem de ser deste tema: o prado do Oriente é "Colina", não "Campo". Tirados os nomes do tema, não sobra maiúscula no meio da frase.
      const rest = th.terrainNames.reduce((t, name) => t.replaceAll(name, ''), h);
      const alien = rest.slice(1).match(/\p{Lu}\p{L}*/u)?.[0];
      ok(!alien, `${th.id}/${e.id}: a pista cita "${alien}", que não é terreno deste tema ("${h}")`);
    }
  }
  ok(n >= 15, 'os temas têm segredos para conferir');
  const eggs = [egg([{ kind: 'pecas', n: 3 }], { id: 'a', name: 'Alfa', note: 'aviso', lore: 'contexto' }), egg([{ kind: 'grupo', terrain: 3, min: 9 }], { id: 'b', name: 'Beta', note: 'aviso b' }), egg([{ kind: 'data' }], { id: 'c', name: 'Gama' })];
  const found = new Set([secretKey('t', 'a'), secretKey('t', 'b'), secretKey('outro', 'c')]);
  const rows = secretRows('t', eggs, found, names);
  ok(rows.map((r) => r.name).join() === 'Alfa,Beta,?' && rows[0].text === 'contexto' && rows[1].text === 'aviso b' && rows[2].text === 'Só acontece em certos dias do ano.' && !rows[2].found, 'achado: nome e contexto (ou o aviso); o que falta: "?" e a pista, na ordem do tema');
  ok(same(secretCount('t', eggs, found), { got: 2, total: 3 }) && same(secretCount('outro', eggs, found), { got: 1, total: 3 }) && same(secretCount('t', undefined, found), { got: 0, total: 0 }), 'a conta é por tema');
  const kept = cleanSecrets(JSON.stringify(['egito:esfinge', 'Egito:Esfinge', 'sem-dois-pontos', 7, 'a:b', 'a:' + 'x'.repeat(60)]));
  ok([...kept].join() === 'egito:esfinge,a:b' && validSecret('egito:esfinge') && !validSecret('egito'), 'leitura do guardado: só "tema:ovo" no formato');
  ok(cleanSecrets('{x').size === 0 && cleanSecrets(null).size === 0 && cleanSecrets('{"a":1}').size === 0, 'guardado estragado: lista vazia, sem lançar');
}

// Caderno de campo (J4.1): marcos de uma partida só, por paisagem, e os enfeites que eles liberam.
{
  const facts = (o: Partial<FieldFacts> = {}): FieldFacts => ({ groups: [0, 0, 0, 0, 0, 0], lastEra: false, wonder: false, synergies: 0, synergyKinds: 4, sitesFound: 0, sitesTotal: 6, secret: false, ...o });
  ok(marcosOf(true).length === 8 && marcosOf(false).length === 7 && !marcosOf(false).includes('segredo'), 'seis a oito marcos por paisagem; o do segredo só onde há segredos');
  ok(marcosMet(facts(), true).length === 0, 'partida vazia: nenhum marco');
  ok(same(marcosMet(facts({ groups: [40, 19, 40, 15, 7, 40] }), true), []), 'um a menos do tamanho não basta, e prado, roça e trilho não contam');
  ok(same(marcosMet(facts({ groups: [0, 20, 0, 16, 8, 0] }), true), ['vila', 'mata', 'rio']), 'grupos no tamanho exato contam');
  ok(same(marcosMet(facts({ lastEra: true, wonder: true, synergies: 4, sitesFound: 6, secret: true }), true), ['era', 'maravilha', 'interacoes', 'sitios', 'segredo']), 'era, maravilha, interações, sítios e segredo');
  ok(!marcosMet(facts({ synergies: 3, sitesFound: 5 }), true).length && !marcosMet(facts({ sitesFound: 0, sitesTotal: 0, synergies: 0, synergyKinds: 0 }), true).length, 'faltando um não conta; modo sem sítios nem interações não ganha o marco de graça');
  ok(!marcosMet(facts({ secret: true }), false).length, 'segredo achado numa paisagem sem segredos não vira marco');
  for (const id of MARCO_IDS) {
    const g = MARCO_GROUP[id];
    ok(!g || (g.terrain >= 0 && g.terrain <= 5 && g.size >= 6), `${id}: grupo de um terreno que existe`);
  }
  // O texto usa os nomes do tema e cabe numa linha, em todos os temas.
  for (const th of THEMES) {
    const names = { terrainNames: th.terrainNames, lastEra: (th.eras ?? ['Aldeia', 'Vila', 'Burgo', 'Cidade'])[3], wonder: th.wonder?.name };
    const texts = marcosOf(!!th.eggs?.length).map((id) => marcoText(id, names));
    ok(new Set(texts).size === texts.length && texts.every((x) => x.length >= 12 && x.length <= 64 && !x.includes('undefined')), `${th.id}: um texto curto por marco (${texts.find((x) => x.length > 64 || x.includes('undefined')) ?? ''})`);
    ok(texts.some((x) => x.startsWith(th.terrainNames[1])) && texts.some((x) => x.includes(names.lastEra)), `${th.id}: os marcos dizem a mata e a última era como o tema as chama`);
  }
  ok(marcoText('maravilha', { terrainNames: [], lastEra: 'Cidade' }) === 'Erguer a maravilha' && marcoText('rio', { terrainNames: ['a', 'b', 'c', 'd', 'Nilo', 'f'], lastEra: 'x' }) === 'Nilo de 8 peças num curso só', 'tema sem maravilha e o rio pelo nome');
  // Enfeites: 2 marcos, 4 marcos e o caderno inteiro.
  ok(same(REWARD_IDS.map((r) => rewardNeed(r, 8)), [2, 4, 8]) && same(REWARD_IDS.map((r) => rewardNeed(r, 7)), [2, 4, 7]), 'o que cada enfeite pede');
  ok(same(rewardsFor(1, 8), []) && same(rewardsFor(2, 8), ['movel']) && same(rewardsFor(5, 8), ['movel', 'moldura']) && same(rewardsFor(7, 8), ['movel', 'moldura']) && same(rewardsFor(8, 8), ['movel', 'moldura', 'cor']) && same(rewardsFor(0, 0), []), 'enfeites por contagem');
  // Anotar: só o que é novo entra, o caderno antigo não muda e o enfeite sai uma vez.
  const b0 = {};
  const r1 = noteMarcos(b0, 'egito', facts({ lastEra: true }), true);
  ok(same(r1.fresh, ['era']) && same(r1.rewards, []) && same(r1.book, { egito: ['era'] }) && same(b0, {}), 'primeiro marco: entra, sem enfeite');
  const r2 = noteMarcos(r1.book, 'egito', facts({ lastEra: true, wonder: true }), true);
  ok(same(r2.fresh, ['maravilha']) && same(r2.rewards, ['movel']) && same(r2.book.egito, ['era', 'maravilha']), 'segundo marco libera o móvel');
  const r3 = noteMarcos(r2.book, 'egito', facts({ lastEra: true, wonder: true }), true);
  ok(!r3.fresh.length && !r3.rewards.length && r3.book === r2.book, 'a mesma partida de novo: nada novo, o mesmo caderno');
  const r4 = noteMarcos(r2.book, 'egito', facts({ groups: [0, 20, 0, 16, 8, 0], synergies: 4, sitesFound: 6, secret: true }), true);
  ok(r4.fresh.length === 6 && same(r4.rewards, ['moldura', 'cor']) && same(r4.book.egito, [...MARCO_IDS]), 'o resto de uma vez: moldura e cor, e a ordem do caderno é a da lista');
  const r5 = noteMarcos(r2.book, 'holanda', facts({ lastEra: true }), false);
  ok(same(r5.book, { egito: ['era', 'maravilha'], holanda: ['era'] }), 'cada paisagem tem o seu caderno');
  const full7 = noteMarcos({}, 'x', facts({ lastEra: true, wonder: true, groups: [0, 20, 0, 16, 8, 0], synergies: 4, sitesFound: 6 }), false);
  ok(full7.fresh.length === 7 && same(full7.rewards, ['movel', 'moldura', 'cor']), 'paisagem sem segredos: sete marcos completam o caderno');
  // Leitura do guardado.
  const dirty = cleanFieldbook(JSON.stringify({ egito: ['era', 'era', 'voar', 7, 'rio'], sumiu: ['era'], holanda: 'era', brasil: [] }), ['egito', 'holanda', 'brasil']);
  ok(same(dirty, { egito: ['era', 'rio'] }), 'leitura do guardado: só temas e marcos conhecidos, sem repetir');
  ok(same(cleanFieldbook('{x', ['egito']), {}) && same(cleanFieldbook(null, ['egito']), {}) && same(cleanFieldbook('[1]', ['egito']), {}), 'guardado estragado: caderno vazio, sem lançar');
  ok(same(marcosGot({ x: ['era', 'segredo'] }, 'x', false), ['era']) && same(marcosGot({}, 'x', true), []), 'o segredo anotado não conta onde não há segredos');
  // Vinte partidas do guloso por tema no Clássico alcançam no máximo seis destes marcos (medido): sobra o que liberar.
  ok(rewardsFor(6, 7).length === 2 && rewardsFor(6, 8).length === 2, 'com seis marcos ainda falta a cor da casa');
}

// Brasão e cor da casa com os enfeites do caderno (src/ui/banner.ts).
{
  const colors: Unlocked[] = [{ id: 'tema:egito', name: 'Egito do Nilo', hex: '#94600f' }];
  const charges: Unlocked[] = [{ id: 'emblema:sol', name: 'Sol' }];
  ok(validHouse('anil') === 'anil' && validHouse('tema:egito') === null && validHouse('tema:egito', colors) === 'tema:egito' && validHouse('tema:brasil', colors) === null && validHouse(7, colors) === null, 'cor da casa: as oito sempre, a de paisagem só se liberada');
  ok(houseHex('anil') === '#34508f' && houseHex('tema:egito', colors) === '#94600f' && houseHex('tema:egito') === null && houseHex(null, colors) === null, 'a cor em hex');
  const t = THEMES[0];
  ok(dress(t, 'tema:egito', colors).ui.accent === '#94600f' && dress(t, 'tema:egito').ui.accent === t.ui.accent && dress(t, null, colors) === t, 'vestir o tema com a cor de paisagem');
  ok(validBanner({ metal: 'prata', ordinary: 'cruz', charge: 'emblema:sol' }, charges).charge === 'emblema:sol' && validBanner({ charge: 'emblema:sol' }).charge === 'estrela' && validBanner({ charge: 'emblema:nada' }, [{ id: 'emblema:nada', name: 'x' }]).charge === 'estrela' && validBanner({ charge: 'torre' }).charge === 'torre', 'móvel de paisagem: só o liberado, e só emblema que existe');
  ok(chargeEmblem('emblema:tulipa') === 'tulipa' && chargeEmblem('estrela') === null && chargeEmblem('emblema:') === null, 'o emblema do móvel');
  const plain = bannerSvg('#123456', { metal: 'ouro', ordinary: 'asna', charge: 'estrela' });
  const withEmblem = bannerSvg('#123456', { metal: 'ouro', ordinary: 'asna', charge: 'emblema:sol' });
  ok(plain !== withEmblem && withEmblem.includes('currentColor') && withEmblem.includes('color="#d9b44a"') && (withEmblem.match(/<svg/g) ?? []).length === 1, 'o brasão desenha o emblema no metal, sem um <svg> dentro do outro');
  // Todo tema tem emblema com nome e desenho (é o móvel que o caderno dele libera), e nenhum repete o de outro.
  const seen = new Set<string>();
  for (const th of THEMES) {
    ok(!!EMBLEM_NAME[th.ui.emblem] && EMBLEM_SVG[th.ui.emblem].startsWith('<svg '), `${th.id}: emblema com nome e desenho`);
    ok(!seen.has(th.ui.emblem), `${th.id}: o emblema não repete o de outro tema`);
    seen.add(th.ui.emblem);
  }
}

// Moldura da foto (src/ui/photoFrame.ts): medidas inteiras, janela dentro da foto e legenda dentro da faixa de baixo.
{
  for (const [w, h] of [[3840, 2160], [1440, 860], [7680, 4587], [1080, 1920], [320, 200]]) {
    const L = frameLayout(w, h), win = L.window;
    const ints = [win.x, win.y, win.w, win.h, L.line, L.baseline, L.titleSize, L.subSize, L.pad, L.emblem.x, L.emblem.y, L.emblem.size].every(Number.isInteger);
    ok(ints && win.x > 0 && win.y > 0 && win.x + win.w < w && win.y + win.h < h && win.w * win.h > 0.8 * w * h * (w * h > 1e5 ? 1 : 0.8), `${w}×${h}: a janela fica dentro da foto e guarda quase toda a imagem`);
    const band = h - win.y - win.h;
    ok(L.baseline > win.y + win.h + L.titleSize && L.baseline < h - 2 && L.emblem.y > win.y + win.h && L.emblem.y + L.emblem.size < h && Math.abs(L.emblem.x + L.emblem.size / 2 - w / 2) <= 1 && band > win.y, `${w}×${h}: a legenda e o emblema cabem na faixa de baixo, mais larga que as outras`);
  }
}

// Setas no tabuleiro (src/ui/keyCells.ts): ilhas sorteadas, vistas de cima com a câmera girada e inclinada (o eixo de
// profundidade encolhe). A casa escolhida fica no cone da seta, nenhuma casa mais perto e mais no eixo perde para ela,
// a seta sem casa naquela direção não faz nada, e de qualquer casa as quatro setas chegam a todas as outras.
{
  const ARROWS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const minCos = Math.cos((STEP_CONE_DEG * Math.PI) / 180);
  let checked = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const rng = mulberry32(seed * 7919);
    // Ilha que cresce por vizinhas, como o tabuleiro; a fronteira são as casas vazias encostadas nela.
    const land = new Set([hkey(0, 0)]);
    const size = 3 + Math.floor(rng() * 40);
    while (land.size < size) {
      const [q, r] = unkey([...land][Math.floor(rng() * land.size)]);
      const [dq, dr] = DIRS[Math.floor(rng() * 6)];
      land.add(hkey(q + dq, r + dr));
    }
    const front = new Set<number>();
    for (const k of land) {
      const [q, r] = unkey(k);
      for (const [dq, dr] of DIRS) if (!land.has(hkey(q + dq, r + dr))) front.add(hkey(q + dq, r + dr));
    }
    const yaw = rng() * Math.PI * 2, squash = 0.45 + rng() * 0.55, px = 40 + rng() * 30;
    const cells: ScreenCell[] = [...front].map((k) => {
      const [q, r] = unkey(k);
      const { x, z } = hexToWorld(q, r);
      const sx = x * Math.cos(yaw) - z * Math.sin(yaw), sz = x * Math.sin(yaw) + z * Math.cos(yaw);
      return { q, r, x: 640 + sx * px, y: 400 + sz * px * squash };
    });
    const center = { x: 640, y: 400 };
    const first = stepCell(cells, null, 1, 0, center);
    const dc = (c: ScreenCell) => Math.hypot(c.x - center.x, c.y - center.y);
    ok(!!first && cells.every((c) => dc(c) >= dc(first) - 1e-9), `semente ${seed}: sem fantasma, a primeira seta vai à casa mais perto do meio da tela`);
    for (const from of cells) {
      for (const [dx, dy] of ARROWS) {
        const to = stepCell(cells, from, dx, dy, center);
        const inCone = (c: ScreenCell) => {
          const d = Math.hypot(c.x - from.x, c.y - from.y);
          return d > 1e-6 && (c.x - from.x) * dx + (c.y - from.y) * dy >= d * minCos - 1e-9;
        };
        const any = cells.some((c) => c !== from && inCone(c));
        if (!to) {
          ok(!any, `semente ${seed}: a seta (${dx}, ${dy}) de (${from.q}, ${from.r}) não acha casa, mas havia uma no cone`);
          continue;
        }
        checked++;
        ok(inCone(to) && !(to.q === from.q && to.r === from.r), `semente ${seed}: a seta (${dx}, ${dy}) de (${from.q}, ${from.r}) vai a uma casa no cone`);
        const dTo = Math.hypot(to.x - from.x, to.y - from.y), cTo = ((to.x - from.x) * dx + (to.y - from.y) * dy) / dTo;
        const better = cells.find((c) => {
          if (c === to || c === from || !inCone(c)) return false;
          const d = Math.hypot(c.x - from.x, c.y - from.y);
          return d < dTo - 1e-9 && ((c.x - from.x) * dx + (c.y - from.y) * dy) / d >= cTo - 1e-9;
        });
        ok(!better, `semente ${seed}: de (${from.q}, ${from.r}) a seta (${dx}, ${dy}) pulou (${better?.q}, ${better?.r}), mais perto e mais no eixo`);
      }
    }
    // Todas as casas da fronteira se alcançam pelas setas, de qualquer ponto de partida.
    const reach = new Set<string>([`${first!.q},${first!.r}`]);
    const queue = [first!];
    while (queue.length) {
      const from = queue.pop()!;
      for (const [dx, dy] of ARROWS) {
        const to = stepCell(cells, from, dx, dy, center);
        if (to && !reach.has(`${to.q},${to.r}`)) reach.add(`${to.q},${to.r}`), queue.push(to);
      }
    }
    ok(reach.size === cells.length, `semente ${seed}: as setas chegam a ${reach.size} de ${cells.length} casas da fronteira`);
  }
  ok(checked > 1000, `setas: ${checked} passos conferidos`);
  ok(stepCell([], null, 1, 0, { x: 0, y: 0 }) === null, 'sem casas, a seta não faz nada');
  const one: ScreenCell = { q: 0, r: 0, x: 10, y: 10 };
  ok(stepCell([one], one, 1, 0, { x: 0, y: 0 }) === null && stepCell([one], one, 0, 0, { x: 0, y: 0 }) === null, 'a casa em que o fantasma já está não conta, e direção nula não anda');
}

// Volumes de Aa (ponto 9 da auditoria): o guardado vai e volta, o estranho cai nos três no máximo, e o ganho é o controle ao quadrado.
{
  ok(same(parseVolumes(null), VOLUME_FULL) && same(parseVolumes(''), VOLUME_FULL), 'volume: sem nada guardado, os três no máximo (o som de antes)');
  ok(same(parseVolumes('80,0,35'), { music: 80, sfx: 0, amb: 35 }), 'volume: lê música, efeitos e ambiente na ordem');
  for (const bad of ['80,100', '80,100,60,10', 'a,b,c', '80,,60', '-5,100,60', '80,100,1e2', '{"music":80}', '80;100;60']) {
    ok(same(parseVolumes(bad), VOLUME_FULL), `volume: "${bad}" cai nos três no máximo`);
  }
  ok(same(parseVolumes('999,7,12'), { music: 100, sfx: 5, amb: 10 }), 'volume: o guardado é cortado em 100 e levado ao passo');
  for (let m = 0; m <= 100; m += VOLUME_STEP) {
    const v = { music: m, sfx: 100 - m, amb: (m * 7) % 101 - ((m * 7) % 101) % VOLUME_STEP };
    ok(same(parseVolumes(volumeText(v)), v), `volume: ${volumeText(v)} vai e volta igual`);
  }
  ok(volumeValue('abc') === 100 && volumeValue(NaN, 40) === 40 && volumeValue(-3) === 0 && volumeValue(103) === 100 && volumeValue(42) === 40 && volumeValue(43) === 45, 'volume: o valor do controle é inteiro de 0 a 100, no passo');
  ok(volumeGain(0) === 0 && volumeGain(100) === 1 && near(volumeGain(50), 0.25), 'volume: 0 é silêncio, 100 é o ganho cheio e a metade do curso é um quarto (-12 dB)');
  let last = -1, mono = true;
  for (let m = 0; m <= 100; m += VOLUME_STEP) {
    const g = volumeGain(m);
    if (!(g > last)) mono = false;
    last = g;
  }
  ok(mono, 'volume: cada passo do controle sobe o ganho');
}

// A opção implícita do Clássico não pode se tornar uma escolha ao trocar apenas o tamanho do texto.
ok(vivaPreference({ name: 'text', checked: true }) === null, 'Aa: mudar o tamanho do texto preserva o padrão da Paisagem viva');
ok(vivaPreference({ name: 'viva', checked: false }) === '0', 'Aa: desligar a Paisagem viva explicitamente grava a escolha');
ok(vivaPreference({ name: 'viva', checked: true }) === '1', 'Aa: ligar a Paisagem viva explicitamente grava a escolha');

// O placar final sobe de 0 ao valor sem passar por fora da faixa, nem com o quadro anterior ao clique (tempo negativo).
{
  let last = 0, inside = true;
  for (let t = -40; t <= 1400; t += 7) {
    const v = countValue(1234, t, 1200);
    if (v < last || v > 1234) inside = false;
    last = v;
  }
  ok(inside && last === 1234, 'placar final: sobe sempre, entre 0 e o valor');
  ok(countValue(1234, -16, 1200) === 0 && countValue(1234, 0, 1200) === 0, 'placar final: antes do primeiro quadro é 0, nunca negativo');
}

// --- minimapa: o sítio que falta fica à vista, no lugar dele ou na borda, e nunca sob o botão de fechar
for (const [px, btn] of [[140, { left: 104, bottom: 36 }], [96, { left: 48, bottom: 48 }]] as const) {
  const pad = 5, c = px / 2;
  let hidden = 0, cut = 0, turned = 0;
  for (let g = 0; g < 360; g += 1) for (const far of [0.2, 0.7, 1, 1.6, 6]) {
    const a = (g * Math.PI) / 180;
    const x = c + Math.cos(a) * c * far, y = c + Math.sin(a) * c * far;
    const p = edgeSpot(x, y, px, pad, btn);
    if (p.x > btn.left - pad + 1e-6 && p.y < btn.bottom + pad - 1e-6) hidden++;
    // Canto arredondado de 18 px: o ícone inteiro cabe dentro do arco.
    const ox = Math.abs(p.x - c) - (c - 18), oy = Math.abs(p.y - c) - (c - 18);
    if (Math.max(ox, oy) > 18 - pad + 1e-6 || (ox > 0 && oy > 0 && Math.hypot(ox, oy) > 18 - pad + 1e-6)) cut++;
    // Longe do botão, a direção é a do sítio.
    const clear = p.x < btn.left - pad - 1e-6 || p.y > btn.bottom + pad + 1e-6;
    if (clear && Math.abs((p.x - c) * Math.sin(a) - (p.y - c) * Math.cos(a)) > 1e-6) turned++;
  }
  ok(!hidden && !cut && !turned, `minimapa de ${px}: ${hidden} sítios sob o botão, ${cut} cortados, ${turned} fora da direção`);
  const near = edgeSpot(c - 10, c + 12, px, pad, btn);
  ok(near.x === c - 10 && near.y === c + 12, `minimapa de ${px}: sítio dentro do mapa fica no lugar dele`);
}

// --- cartas da era: só promete a produção onde ela devolve peças
for (const m of MODES) {
  const rules = { ...DEFAULT_RULES, ...m.rules };
  if (!rules.blessings) continue;
  const makes = m.id !== 'zen' && m.id !== 'terra';
  for (const id of ['lumber', 'mill', 'pasture', 'apiary'] as const) {
    const text = blessingRule(id, THEMES[0], rules);
    ok(/vale \+5 pontos/.test(text) && text.endsWith('.') && text.includes('produção') === makes, `carta ${id} no modo ${m.id}: "${text}"`);
  }
}

if (fails) {
  console.error(`${fails} falha(s) em hud-text`);
  process.exit(1);
}
console.log('hud-text ok');
