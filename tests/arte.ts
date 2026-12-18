// Pacote de arte da vista de jogo (A1 da direção de arte, `?arte`): a tabela de cor gerada em código e os poços do mar.
// Oráculos à parte: a identidade sai da própria definição de tabela, e os poços são contados à mão em tabuleiros desenhados aqui.
import assert from 'node:assert/strict';
import { DIRS, hexToWorld, hkey } from '../src/core/hex';
import { ART_DEFAULT, LUT_BASE, parseArte } from '../src/render/arte';
import { enclosedCells } from '../src/render/bay';
import { LUT_N, lutFn, lutTable } from '../src/render/lut';
import { WellMap } from '../src/render/seaMap';
import { THEMES } from '../src/themes/themes';

// --- tabela de cor: determinística, sem NaN, dentro de 0..255, e a gradação vazia é a identidade
{
  const a = lutTable(LUT_BASE), b = lutTable(LUT_BASE);
  assert.equal(a.length, LUT_N ** 3 * 4);
  assert.deepEqual(a, b, 'a mesma gradação dá a mesma tabela');
  for (let i = 3; i < a.length; i += 4) assert.equal(a[i], 255, 'alfa cheio');
  const f = lutFn(LUT_BASE);
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) for (let k = 0; k <= 10; k++) {
    const o = f(i / 10, j / 10, k / 10);
    for (const c of o) assert.ok(Number.isFinite(c) && c >= 0 && c <= 1, `cor fora da faixa em ${i},${j},${k}: ${o}`);
  }
  const id = lutTable({});
  const k = 255 / (LUT_N - 1);
  for (let bi = 0; bi < LUT_N; bi += 4) for (let g = 0; g < LUT_N; g += 4) for (let r = 0; r < LUT_N; r += 4) {
    const i = ((bi * LUT_N + g) * LUT_N + r) * 4;
    assert.ok(Math.abs(id[i] - r * k) <= 1 && Math.abs(id[i + 1] - g * k) <= 1 && Math.abs(id[i + 2] - bi * k) <= 1, `gradação vazia muda a cor em ${r},${g},${bi}`);
  }
  // O contraste em S escurece o escuro e clareia o claro; o cinza do pivô fica.
  const s = lutFn({ contrast: 0.3, pivot: 0.5 });
  assert.ok(s(0.25, 0.25, 0.25)[0] < 0.25 && s(0.75, 0.75, 0.75)[0] > 0.75 && Math.abs(s(0.5, 0.5, 0.5)[0] - 0.5) < 1e-9);
  // `keepBlue` 1 deixa o azul do mar como está.
  const sea: [number, number, number] = [0.1, 0.35, 0.6];
  const kept = lutFn({ ...LUT_BASE, keepBlue: 1 })(...sea);
  kept.forEach((c, i) => assert.ok(Math.abs(c - sea[i]) < 1e-9, 'o mar saiu da gradação'));
  // A tabela de cada tema também fecha (a gradação do tema é a padrão com os números dele por cima).
  for (const t of THEMES) {
    const tab = lutTable({ ...LUT_BASE, ...t.art?.lut });
    assert.ok(tab.every((v) => Number.isInteger(v)), `${t.id}: tabela com NaN`);
  }
}

// --- a chave: lista fixa, `1` = o pacote da A1 (sem luz de pintor nem traço), nomes desconhecidos ficam de fora
{
  assert.deepEqual(parseArte(null), []);
  assert.deepEqual(parseArte(''), []);
  assert.deepEqual(parseArte('constructor,__proto__,toString'), []);
  const a1 = parseArte('1');
  assert.ok(a1.includes('fundo') && a1.includes('poco') && a1.includes('lut') && !a1.includes('pintor') && !a1.includes('traco'));
  assert.deepEqual(parseArte('pintor,xx,traco').sort(), ['pintor', 'traco']);
  assert.equal(parseArte('tudo').length, 9);
  assert.ok(ART_DEFAULT.sea < 1 && ART_DEFAULT.lutK > 0);
}

// --- poços: casas vazias sem caminho por casas vazias até fora da caixa do tabuleiro
{
  const ring = (cq: number, cr: number) => DIRS.map(([q, r]) => ({ q: cq + q, r: cr + r }));
  // Um anel fechado: o meio é poço.
  assert.deepEqual(enclosedCells(ring(0, 0)), [[0, 0]]);
  // Tira uma peça do anel: o meio passa a ter saída e deixa de ser poço.
  assert.deepEqual(enclosedCells(ring(0, 0).slice(1)), []);
  // Com o meio preenchido não sobra poço.
  assert.deepEqual(enclosedCells([...ring(0, 0), { q: 0, r: 0 }]), []);
  // Dois anéis colados com um buraco de duas casas: as duas são poço.
  const two = new Map<number, { q: number; r: number }>();
  for (const p of [...ring(0, 0), ...ring(1, 0)]) two.set(hkey(p.q, p.r), p);
  two.delete(hkey(0, 0));
  two.delete(hkey(1, 0));
  const holes = enclosedCells([...two.values()]).map(([q, r]) => hkey(q, r)).sort();
  assert.deepEqual(holes, [hkey(0, 0), hkey(1, 0)].sort());
  // Uma ilha comprida sem anel: nenhum poço, e o tabuleiro vazio também não tem.
  assert.deepEqual(enclosedCells(Array.from({ length: 8 }, (_, i) => ({ q: i, r: 0 }))), []);
  assert.deepEqual(enclosedCells([]), []);
  // A ordem das peças não muda a resposta (só o tabuleiro final conta).
  const shuffled = [...two.values()].reverse();
  assert.deepEqual(enclosedCells(shuffled).map(([q, r]) => hkey(q, r)).sort(), holes);
}

// --- o mapa dos poços: cheio no meio do poço, vazio longe dele, e limpa o que pintou antes
{
  const m = new WellMap();
  const c = hexToWorld(3, -2);
  m.set([c]);
  assert.equal(m.at(c.x, c.z), 255);
  assert.ok(m.at(c.x + 0.6, c.z) > 200, 'o poço cobre o hexágono até a parede');
  assert.equal(m.at(c.x + 2, c.z), 0, 'o poço vazou para a casa vizinha da vizinha');
  m.set([]);
  assert.equal(m.at(c.x, c.z), 0, 'o poço antigo ficou no mapa');
}
console.log('arte: ok');
