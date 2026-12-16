// Mesa de ajuste (build de ferramentas, src/ferramentas/): a lista fixa de valores, a ida e volta pela URL e as recusas,
// e o nome isolado das chaves do localStorage. A parte do navegador fica em scripts/ferramentas.mjs.
import { ATM, GRUPOS, MAT, POS, TRIOS, codifica, conta, decodifica, limpa, prende, trecho } from '../src/ferramentas/valores';
import { isolaChave } from '../src/ferramentas/isola';
import { A } from '../src/render/atmosphere';
import { U } from '../src/render/materials';
import { P } from '../src/render/post';

// Comparação sem depender da ordem das chaves.
const canon = (x: unknown): string => JSON.stringify(x, (_k, val) => (val && typeof val === 'object' && !Array.isArray(val) ? Object.fromEntries(Object.entries(val).sort()) : val));
let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

// Todo controle da mesa aponta para um uniforme que existe, do tipo certo: renomear um uniforme sem mexer na mesa falha aqui.
const tipo = (src: unknown, k: string) => typeof ((src as Record<string, { value?: unknown } | undefined>)[k]?.value);
for (const [g, src, faixas] of [['P', P, POS], ['U', U, MAT], ['A', A, ATM]] as const) {
  for (const k of Object.keys(faixas)) ok(tipo(src, k) === 'number', `${g}.${k} existe e é número`);
}
for (const k of Object.keys(TRIOS)) {
  const v = (P as unknown as Record<string, { value?: { toArray?: () => number[] } }>)[k]?.value;
  ok(typeof v?.toArray === 'function' && v.toArray().length === 3, `P.${k} existe e é um trio`);
}
for (const [g, faixas] of Object.entries(GRUPOS)) for (const [k, [lo, hi, passo]] of Object.entries(faixas)) ok(lo < hi && passo > 0 && passo <= hi - lo, `faixa de ${g}.${k}`);

// Ida e volta.
const v = { P: { saturation: 1.23, vignette: 0.3 }, U: { lamps: 1.5 }, A: { mist: 0.5 }, trios: { shade: [0.9, 1, 1.1] as [number, number, number] }, sol: { turn: 30 }, estudo: { az: 90 }, dourada: { elev: 20 }, hora: 'golden' as const };
const s = codifica(v);
ok(/^[A-Za-z0-9_-]+$/.test(s), 'o texto da URL só tem letras, números, - e _');
ok(canon(decodifica(s)) === canon(v), 'ida e volta mantém tudo');
ok(conta(v) === 9, `conta os valores (${conta(v)})`);

// Recusas: nome desconhecido, protótipo, fora da faixa, tipo errado, texto ilegível.
// O JSON.parse cria `__proto__` como chave própria, como faria um endereço forjado.
const sujo = limpa({ ...JSON.parse('{"P":{"saturation":99,"inventado":1,"__proto__":{"x":1},"vignette":"muito"},"__proto__":{"P":{"ink":1}}}'), U: { lamps: Infinity }, Z: { a: 1 }, trios: { shade: [1, 2], light: [5, -1, 0.5], hacker: [1, 1, 1] }, hora: 'meia-noite' });
ok(canon(sujo) === canon({ P: { saturation: 1.6 }, trios: { light: [2, 0, 0.5] } }), `limpa o que não é da mesa (${JSON.stringify(sujo)})`);
ok(decodifica('não é base64!') === null, 'texto com caractere fora da lista é recusado');
ok(decodifica('e30') !== null && conta(decodifica('e30')!) === 0, '{} vazio é aceito e não muda nada');
ok(decodifica('bm9wZQ') === null, 'base64 que não é JSON é recusado');
ok(decodifica('A'.repeat(9000)) === null, 'texto longo demais é recusado');
ok(limpa(null) && conta(limpa('x')) === 0, 'entrada que não é objeto vira vazio');

// Arredondamento ao passo e trava na faixa.
ok(prende(0.123456789, [0, 1, 0.01]) === 0.123, 'arredonda uma casa abaixo do passo');
ok(prende(-5, [0, 1, 0.01]) === 0 && prende(5, [0, 1, 0.01]) === 1, 'prende à faixa');

// O trecho de código diz onde cada número mora.
const t = trecho(v, { az: 105 }).join('\n');
ok(t.includes('P.saturation.value = 1.23; // post.ts') && t.includes('U.lamps.value = 1.5; // materials.ts') && t.includes('A.mist.value = 0.5; // atmosphere.ts'), 'trecho dos uniformes');
ok(t.includes('P.shade.value.fromArray([0.9, 1, 1.1]);') && t.includes('Object.assign(LUZ.estudo, {"az":90});') && t.includes('Object.assign(LUZ.estudo.gold, {"elev":20});'), 'trecho dos trios e da luz');

// Chaves do localStorage: a mesa nunca escreve nas do jogo.
ok(isolaChave('retalhos.save') === 'retalhos-mesa.save', 'save do jogo vira save da mesa');
ok(isolaChave('retalhos-mesa.save') === 'retalhos-mesa.save' && isolaChave('outra.coisa') === 'outra.coisa', 'chaves de fora passam como estão');

if (fails) {
  console.error(`mesa: ${fails} falha(s)`);
  process.exit(1);
}
console.log('mesa: ok (controles ligados a uniformes que existem, ida e volta pela URL, recusas, chaves isoladas)');
