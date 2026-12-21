// Interface costurada (o padrão; `?ui=base` desliga; src/ui/retalho.ts e src/ui/inks.ts): nos 9 temas, a linha do pesponto passa 3:1 e
// o acento, o verde e o vermelho passam 4,5:1 no painel do material, e a etiqueta "próxima" (`--soft` sobre `--panel`, o retalho dela) também. E o
// retalho.css só vale com a interface ligada: toda regra dele é escopada por `html.ui-retalho` (ou só esconde o selo e a legenda sem ela).
import { readFileSync } from 'node:fs';
import { THEMES } from '../src/themes/themes';
import { FRAME_PALETTE, frameColors } from '../src/ui/frames';
import { contrast, inkSafe, retalhoInks } from '../src/ui/inks';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};
const AA = 4.5;

// O contraste em si, contra valores conhecidos (preto e branco 21:1; #777 no branco ~4,48:1).
ok(Math.abs(contrast('#000000', '#ffffff') - 21) < 0.01, 'preto no branco dá 21:1');
ok(Math.abs(contrast('#777777', '#ffffff') - 4.48) < 0.01, '#777 no branco dá 4,48:1');
ok(contrast(inkSafe('#777777', '#ffffff'), '#ffffff') >= AA, 'inkSafe escurece o #777 até passar no branco');
ok(contrast(inkSafe('#777777', '#202020'), '#202020') >= AA, 'inkSafe clareia o #777 até passar no escuro');
ok(inkSafe('#123456', '#ffffff') === '#123456', 'inkSafe não mexe no que já passa');

for (const t of THEMES) {
  const { panel } = frameColors(t.ui);
  const pal = FRAME_PALETTE[t.ui.frame];
  const inks = retalhoInks(t.ui);
  // A linha do pesponto é traço, não texto: 3:1 (WCAG 1.4.11) sobre o painel do material.
  ok(contrast(inks.thread, panel) >= 3, `${t.id}: linha ${inks.thread} no painel ${panel} (${contrast(inks.thread, panel).toFixed(2)}:1)`);
  if (t.ui.thread) ok(inks.thread === t.ui.thread, `${t.id}: a linha vem de ui.thread`);
  for (const k of ['accent', 'good', 'bad'] as const) ok(contrast(inks[k], panel) >= AA, `${t.id}: ${k} ${inks[k]} no painel ${panel} (${contrast(inks[k], panel).toFixed(2)}:1)`);
  // Na interface costurada a etiqueta "próxima" fica no retalho dela, sobre o `--panel`: o texto é o `--soft`.
  const soft = pal?.soft ?? t.ui.soft;
  ok(contrast(soft, panel) >= AA, `${t.id}: etiqueta "próxima" ${soft} no painel ${panel} (${contrast(soft, panel).toFixed(2)}:1)`);
}

// O retalho.css: cada seletor de regra fica atrás da chave (`html.ui-retalho`), ou é a exceção que esconde o selo e a
// legenda sem ela. Os blocos de @media entram pelo que está dentro deles.
{
  const css = readFileSync(new URL('../src/ui/retalho.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const ALLOWED = /^(\.modal:not\(\.rt-poster\) > \.rt-caption|html:not\(\.ui-retalho\) \.rt-(caption|seal))$/;
  let n = 0;
  for (const m of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    const head = m[1].trim();
    if (!head || head.startsWith('@')) continue;
    for (const sel of head.replace(/^@[^{]*\{/, '').split(/,(?![^(]*\))/).map((x) => x.trim()).filter(Boolean)) {
      n++;
      ok(sel.startsWith('html.ui-retalho') || ALLOWED.test(sel), `retalho.css: seletor fora da chave: ${sel}`);
    }
  }
  ok(n > 50, `retalho.css tem regras (${n} seletores lidos)`);
}

if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log('ok: tintas e escopo da interface costurada');
