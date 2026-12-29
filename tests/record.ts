// Recorde por modo e tema (src/ui/record.ts) e as dicas das primeiras partidas (src/ui/tutorial.ts, com um DOM falso):
// a linha do placar, a partida retomada que não compete consigo mesma, o desfazer que devolve o recorde,
// a linha da IA com os pontos por peça, a dica que espera o primeiro lance e a que sai da frente de um diálogo.
import { bestAfterUndo, ownBest, parseBest, perPiece, recordLine, rivalLine } from '../src/ui/record';
import { Tutorial } from '../src/ui/tutorial';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// --- a linha do placar
ok(recordLine(0, 0) === '' && recordLine(350, 0) === '', 'sem recorde anterior a linha fica vazia');
ok(recordLine(350, 1200) === 'recorde 1.200', 'abaixo do recorde mostra o recorde');
ok(recordLine(1200, 1200) === 'recorde 1.200', 'empatar não é recorde novo');
ok(recordLine(1201, 1200) === 'novo recorde · antes 1.200', 'acima do recorde diz que é novo e qual era o anterior');

// --- pontos por peça e a linha da IA (ponto 9 da auditoria)
ok(perPiece(4210, 96) === '43,9' && perPiece(300, 10) === '30,0' && perPiece(7, 3) === '2,3', 'pontos por peça com uma casa, vírgula decimal');
ok(perPiece(0, 0) === '0,0' && perPiece(50, 0) === '0,0', 'sem peça dá zero, não infinito nem NaN');
ok(perPiece(12345, 2) === '6.172,5', 'milhar com ponto, como o resto do placar');
const line = rivalLine({ score: 4210, tiles: 96 }, { score: 5100, tiles: 108 });
ok(line === 'Com as mesmas peças, a IA do jogo fez 4.210 pontos em 96 peças (43,9 por peça); você fez 47,2 por peça.', `linha da IA: ${line}`);
ok(rivalLine({ score: 1, tiles: 1 }, { score: 0, tiles: 1 }).includes('1 ponto em 1 peça (1,0 por peça); você fez 0,0 por peça'), 'singular de ponto e de peça');

// --- leitura do valor guardado
ok(parseBest(null) === null && parseBest('{') === null && parseBest('7') === null && parseBest('{"score":"9","seed":1}') === null, 'valor ausente ou torto não é recorde');
ok(same(parseBest('{"score":900,"seed":4}'), { score: 900, seed: 4, prev: 0, prevSeed: 0 }), 'recorde antigo (sem prev) é lido com prev 0');
ok(same(parseBest('{"score":900,"seed":4,"prev":2000,"prevSeed":3}'), { score: 900, seed: 4, prev: 900, prevSeed: 3 }), 'prev nunca passa do recorde');
ok(same(parseBest('{"score":-5,"seed":4,"prev":-1}'), { score: 0, seed: 4, prev: 0, prevSeed: 0 }), 'negativos viram zero');

// --- partida retomada
const rec = parseBest('{"score":900,"seed":4,"prev":600,"prevSeed":2}');
ok(ownBest(rec, 4, true, 900), 'mesma semente e a partida já chegou ao recorde: é dela');
ok(!ownBest(rec, 4, false, 900), 'partida nova com a mesma semente (repetir a semente) compete com o recorde');
ok(!ownBest(rec, 5, true, 2000), 'outra semente: o recorde não é dela');
ok(!ownBest(rec, 4, true, 300), 'mesma semente, mas a partida ainda não chegou lá: o recorde é de uma partida anterior');
ok(!ownBest(null, 4, true, 300) && !ownBest(parseBest('{"score":0,"seed":4}'), 4, true, 0), 'sem recorde não há o que ser dela');

// --- desfazer
ok(bestAfterUndo(rec, 4, 900, 600, 2) === undefined, 'o recorde ainda vale: nada muda');
ok(same(bestAfterUndo(rec, 4, 700, 600, 2), { score: 700, seed: 4, prev: 600, prevSeed: 2 }), 'a jogada desfeita era o recorde, mas a partida segue acima do anterior: fica o placar que sobrou');
ok(same(bestAfterUndo(rec, 4, 500, 600, 2), { score: 600, seed: 2 }), 'a partida voltou para baixo do anterior: o anterior volta, com a semente dele');
ok(bestAfterUndo(parseBest('{"score":40,"seed":4}'), 4, 30, 0, 0)?.score === 30, 'primeira partida: fica o placar que sobrou');
ok(bestAfterUndo(parseBest('{"score":40,"seed":4}'), 4, 0, 0, 0) === null, 'primeira partida de volta ao zero: sem recorde');
ok(bestAfterUndo(rec, 9, 100, 600, 2) === undefined, 'o recorde é de outra semente: não é desta partida');
ok(bestAfterUndo(rec, 4, 100, 900, 4) === undefined, 'repetindo a semente abaixo do próprio recorde antigo: nada muda');

// --- dicas (DOM falso: só o que o Tutorial usa)
const el = { hidden: true, title: '', body: '' };
const node = (k: 'title' | 'body') => ({
  set textContent(v: string) { el[k] = v; },
  set innerHTML(v: string) { el[k] = v; },
});
const g = globalThis as unknown as { document: unknown; window: unknown };
g.document = {
  getElementById: () => ({
    get hidden() { return el.hidden; },
    set hidden(v: boolean) { el.hidden = v; },
    querySelector: (sel: string) => (sel === 'button' ? { addEventListener() {} } : node(sel === 'b' ? 'title' : 'body')),
  }),
};
g.window = { setTimeout: () => 1 };
const mem = new Map<string, string>();
const tips = new Tutorial({ get: (k) => mem.get(k) ?? null, set: (k, v) => void (v === null ? mem.delete(k) : mem.set(k, v)) });
tips.offer('inicio', 'Monte a paisagem', 'a', true);
tips.offer('era', 'Nova era', 'b');
tips.tick(false);
ok(!el.hidden && el.title === 'Monte a paisagem', 'a primeira dica aparece');
tips.tick(true);
ok(el.hidden, 'um diálogo abriu: a dica sai da frente');
tips.tick(true);
tips.tick(false);
ok(!el.hidden && el.title === 'Monte a paisagem', 'o diálogo fechou: a mesma dica volta, antes da seguinte');
tips.moved();
ok(el.hidden, 'a dica que espera o lance sai com a jogada');
// Ritmo: a dica comum espera três jogadas depois da anterior.
tips.tick(false);
ok(el.hidden, 'uma jogada depois: a dica seguinte ainda espera');
tips.moved();
tips.tick(false);
ok(el.hidden, 'duas jogadas depois: ainda espera');
tips.moved();
tips.tick(false);
ok(!el.hidden && el.title === 'Nova era', 'três jogadas depois: a dica seguinte aparece');
tips.moved();
ok(!el.hidden, 'dica comum não some com a jogada (tem o tempo dela)');
tips.offer('inicio', 'Monte a paisagem', 'a', true);
tips.close();
tips.tick(false);
ok(el.hidden && mem.get('tips') === 'inicio,era', 'dica vista não volta, e fica guardada');
// Perigo fura a fila e o ritmo, mas não sai na mesma jogada de outra dica.
tips.offer('perfeito', 'Encaixe perfeito', 'c');
tips.offer('interacao', 'Interação', 'd');
tips.offer('pilha', 'Pilha acabando', 'e');
tips.offer('estrito', 'Rio e trilho', 'f');
tips.tick(false);
ok(!el.hidden && el.title === 'Pilha acabando', 'a dica de perigo passa na frente das comuns e não espera as três jogadas');
tips.close();
tips.tick(false);
ok(el.hidden, 'a segunda dica de perigo não sai na mesma jogada');
tips.moved();
tips.tick(false);
ok(!el.hidden && el.title === 'Rio e trilho', 'a segunda dica de perigo sai na jogada seguinte');
tips.close();
for (let i = 0; i < 2; i++) {
  tips.moved();
  tips.tick(false);
}
ok(el.hidden, 'as comuns seguem esperando as três jogadas');
tips.moved();
tips.tick(false);
ok(el.hidden && !(mem.get('tips') ?? '').includes('perfeito'), 'a dica comum que esperou demais desiste sem contar como vista');
tips.offer('perfeito', 'Encaixe perfeito', 'c');
tips.tick(false);
ok(!el.hidden && el.title === 'Encaixe perfeito', 'e volta quando o assunto acontece de novo');
tips.close();
ok(new Set(tips.log.map((l) => l.move)).size === tips.log.length, 'nenhuma jogada com duas dicas');
ok(tips.log.map((l) => l.id).join() === 'inicio,era,pilha,estrito,perfeito', 'registro das dicas na ordem em que saíram');
// Partida nova: a fila da partida anterior some e o ritmo recomeça.
tips.offer('sitio', 'Sítio', 'g');
tips.fresh();
tips.offer('missao', 'Nova missão', 'h');
tips.tick(false);
ok(!el.hidden && el.title === 'Nova missão', 'partida nova: a fila antiga some e a primeira dica não espera');
ok(tips.seenIds.join() === 'inicio,estrito,perfeito,missao,era,pilha' && tips.anchor === 'missao', 'dicas vistas na ordem da lista, e a âncora da que está na tela');

// Cartões de marco: escritos na hora de mostrar, fora das dicas vistas, e tirados quando a jogada é desfeita.
tips.fresh();
tips.close();
let pieces = 25;
const mark = (key: string, from: number) => tips.mark(key, () => (pieces >= from ? { title: `${pieces} peças`, html: 'm' } : null));
mark('pecas:25', 25);
pieces = 27;
tips.tick(false);
ok(!el.hidden && el.title === '27 peças', 'o marco sai com os números de quando aparece');
mark('pecas:27', 27);
pieces = 26;
ok(tips.recheckMarks().join() === 'pecas:27' && !el.hidden && !tips.state.queue.length, 'desfazer tira da fila o marco que não vale mais e diz qual foi');
pieces = 20;
ok(!tips.recheckMarks().length && el.hidden, 'o marco que estava na tela também sai, sem voltar a ser anunciado');
pieces = 30;
mark('pecas:30', 30);
pieces = 29;
for (let i = 0; i < 3; i++) tips.moved();
tips.tick(false);
ok(el.hidden && !tips.state.queue.length && !(mem.get('tips') ?? '').includes('marco'), 'marco que não vale mais na hora de aparecer não aparece');

if (fails) {
  console.error(`${fails} falha(s) em tests/record.ts`);
  process.exit(1);
}
console.log('recorde e dicas: ok');
