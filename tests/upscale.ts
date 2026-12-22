// Ampliação nítida (A9, src/render/upscale.ts): como a densidade se divide entre o quadro e a cena. As expectativas vêm do brief
// da tarefa (Média a 1080p numa tela 4K amplia 2×; o FSR 1 não passa de 2× por lado; a resolução dinâmica desce a cena e não o
// quadro), recalculadas aqui à mão, não pela própria função.
import { FSR_MAX, TAAU_MIN, taauSplit, upscaleSplit } from '../src/render/upscale';

let fails = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    fails++;
    console.error('FALHOU: ' + msg);
  }
};
const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) <= eps;

check(FSR_MAX === 2, 'o EASU do FSR 1 amplia até 2× por lado');

// Tela 4K a 150% (a do Roger: 2560×1440 CSS, densidade 1,5). A Média desenha 1080p: densidade 0,75. O quadro vai a 1,5 e a cena a 0,5.
{
  const s = upscaleSplit(0.75, 1.5);
  check(near(s.ratio, 1.5) && near(s.scale, 0.5), `Média em 4K: quadro 1,5 e cena 0,5 (veio ${s.ratio}, ${s.scale})`);
}
// O mesmo com o degrau de 60% da resolução dinâmica: 0,45 de densidade. O FSR não passa de 2×: o quadro fica em 0,9, não em 1,5.
{
  const s = upscaleSplit(0.75 * 0.6, 1.5);
  check(near(s.ratio, 0.9) && near(s.scale, 0.5), `Média em 4K a 60%: quadro 0,9 e cena 0,5 (veio ${s.ratio}, ${s.scale})`);
}
// Tela 1080p (densidade 1) com a Média cheia: nada a ampliar.
{
  const s = upscaleSplit(1, 1);
  check(near(s.ratio, 1) && s.scale === 1, 'tela 1080p, Média cheia: sem ampliação');
}
// Tela 1080p e o degrau de 70%: o quadro volta à tela e a cena fica nos 70%.
{
  const s = upscaleSplit(0.7, 1);
  check(near(s.ratio, 1) && near(s.scale, 0.7), `1080p a 70%: quadro 1 e cena 0,7 (veio ${s.ratio}, ${s.scale})`);
}
// Diferença abaixo de 1% não paga o passe.
check(upscaleSplit(0.995, 1).scale === 1, 'menos de 1% de diferença: sem ampliação');
// Densidade do nível acima da tela (supersamplagem): o quadro fica como está.
check(upscaleSplit(1.5, 1).scale === 1 && near(upscaleSplit(1.5, 1).ratio, 1.5), 'acima da tela: sem ampliação');
// Entrada inválida não quebra o quadro.
check(upscaleSplit(0, 1.5).scale === 1 && upscaleSplit(NaN, 1.5).scale === 1, 'densidade inválida: sem ampliação');
// Em toda combinação o produto devolve a densidade do nível e a escala fica entre 1/2 e 1.
for (const draw of [0.3, 0.45, 0.6, 0.75, 0.9, 1, 1.25]) {
  for (const screen of [1, 1.25, 1.5, 2, 3]) {
    const s = upscaleSplit(draw, screen);
    check(near(s.ratio * s.scale, draw), `produto = densidade do nível (${draw}, ${screen})`);
    check(s.scale >= 1 / FSR_MAX - 1e-9 && s.scale <= 1, `escala entre 1/2 e 1 (${draw}, ${screen})`);
    check(s.ratio <= Math.max(draw, screen) + 1e-9, `o quadro não passa da tela (${draw}, ${screen})`);
  }
}

// TAAU: a tela 4K com o orçamento de 1440p desenha a cena a 2/3 do lado e o quadro inteiro.
{
  const K4 = 3840 * 2160, QHD = 2560 * 1440;
  const a = taauSplit(K4, QHD);
  check(near(a.scale, 2 / 3) && a.frame === 1, `4K: cena a 2/3 (veio ${a.scale}, ${a.frame})`);
  // Degrau de 80%: a cena cede (0,533) e o quadro não.
  const b = taauSplit(K4, QHD, 0.8);
  check(near(b.scale, 1.6 / 3) && b.frame === 1, `4K a 80%: cena 0,533 (veio ${b.scale}, ${b.frame})`);
  // Degrau de 60%: 0,4 fica abaixo do piso; a cena para em metade e o quadro cobre o resto (0,8).
  const c = taauSplit(K4, QHD, 0.6);
  check(c.scale === TAAU_MIN && near(c.frame, 0.8), `4K a 60%: cena 0,5 e quadro 0,8 (veio ${c.scale}, ${c.frame})`);
  // Janela que cabe no orçamento: a cena inteira.
  const d = taauSplit(1920 * 1080, QHD);
  check(d.scale === 1 && d.frame === 1, '1080p: sem ampliar');
  check(taauSplit(0, QHD).scale === 1 && taauSplit(NaN, QHD).frame === 1, 'tamanho inválido não quebra o quadro');
}

if (fails) {
  console.error(`${fails} falha(s)`);
  process.exit(1);
}
console.log('ok: ampliação nítida (divisão da densidade)');
