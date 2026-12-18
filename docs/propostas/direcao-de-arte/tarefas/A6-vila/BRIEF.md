# A6. Vila como ponto focal (proposta 8)

> **Executor (divisão de 18/12):** Claude. O Astra refina (um olhar, um ajuste) só se quiser, pela `CAIXA.md`. Antes de codificar, abra o PR com um plano curto: o que fica do protótipo, o que se reescreve e por quê (os protótipos são ensaios; aproveitá-los é decisão nova).

**Objetivo.** De dia a vila é mais escura que o campo e o olho vai para as plantações. Dar a cada vila um centro: marco alto, casas mais altas no miolo e mais baixas na borda, chão da vila um pouco mais claro. Sem cor de acento.

**Depende de:** A0 e C3 (o Claude escreve a regra pura que diz qual peça de cada vila leva o marco, a partir do tabuleiro final, com teste, na `main` desde 16/12 pelo #242; a A6 a liga; a interface está em `C3-regra-do-marco.md`, nesta pasta). A7 usa a altura mínima que esta tarefa fixa.

**Arquivos:** `src/render/tileBuilder.ts` (marco em `:2946-2975`; hoje depende só das bordas da peça, `villageCount >= 2`, `LANDMARK_SCALE` 1,25 × `landmarkScale`), `src/render/lib.ts`, `src/themes/*.ts` (`landmarkScale`, `landmarkChance`, chão da vila `ground[T.Village]`), `src/themes/types.ts`, `src/render/world.ts` (assinatura de reconstrução, como a Paisagem viva).

**Números conferidos no código (marco ÷ casa mais alta, era 3).** Inverno 0,86; Holanda 1,18; Provença 1,24; Nova Inglaterra 1,42; Capadócia 1,56; Egito 1,62; Brasil 1,96; Alpes 1,97; Oriente 2,24. Cinco temas abaixo de 1,6. Para o Roger, 1,6 é o piso, não a meta: monumento em tamanho de monumento.

**Protótipo de referência (`prototipo/`, `?vila2=`).**
- **Aproveitar:** o ritmo de alturas (`RITMO_COUNT = [0, .78, .85, .93, 1, 1.05, 1.08]` pelo número de bordas de vila, mais `1 + 0,12 × (0,5 − r)`), que depende só das bordas e da posição; o marco ampliado é o kit esculpido do tema, não caixa.
- **Reescrever:** `World.vila2CoreOf` escolhe o marco **pela ordem das jogadas** (o comentário do diff diz isso): o fantasma não mostra o marco e a peça pousada mostra, o que quebra a invariante 3. Troque pela regra de C3. O cache `{n, set}` por tamanho da lista também sai. A razão de 1,6 é calculada só em `setTheme`: refaça em `setEra`, senão a era seguinte afunda o marco. A pegada do marco cresce e a reserva de chão (`clear(0,0) > 0.2 × markRoom`) não acompanha.
- **Descartar:** o acento de cor (moinho verde-azulado, capela amarela) e o clareamento forte do chão (L* ≥ 88 estoura de perto). Corte os 7 exports sem uso (o `knip` falha).

**Lacunas a fechar.** Valores por tema como campo de `Theme`; dose do chão que mantenha `tests/legibility.ts` passando (contraste de telhado e parede contra o chão da vila; a estimativa é que o pacote do protótipo estoura na Holanda); o ritmo não pode brigar com o piso de altura de porta do #241 (`sy = max(height, 1.42/s)`).

**Critério de pronto.** Marco ≥ 1,6 × a casa mais alta em toda era de todo tema; fantasma, peça pousada e mapa iguais em qualquer ordem de jogadas (teste de C3 e captura); saliência da vila de dia melhor que hoje em todos os temas (medida de C4); `tests/legibility.ts` verde; triângulos dentro de +3%.

## Atualização de 16/12

- **A regra pura da vila (C3) está na `main`** desde 16/12 (PR #242, `d209473`): use-a, não reescreva.
- O chão claro da vila e a cor de acento são material: confira a dose na Baixa, onde não há sombra para segurar o contraste.
- Alturas de marcos e casas por tema e era em `marcos-por-era.json`.
