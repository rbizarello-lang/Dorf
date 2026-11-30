# A água encontra o arrozal (Terraços do Oriente)

![Comporta e fio de água entre dois arrozais](comporta.jpg)

Onde um arrozal encaixa noutro e as duas casas estão em platôs de alturas diferentes, a taipa do arrozal de cima ganha uma comporta aberta e um fio de água desce o paredão até o arrozal de baixo. As duas abas da emenda alagam: a lâmina é plana, represada pela taipa, e o chão que sobe a esconde, então a margem do espelho segue a curva de nível. Ao pousar a peça, a comporta brilha e, um segundo depois, a onda do chão se abre na aba de baixo, como a água chegando. Na primeira vez da partida o tema mostra o aviso "A comporta se abre" e toca o brilho (ovo `agua-no-arrozal`, gatilho novo `degrau`).

- **Ordem das jogadas:** cada lado sai só dos dois níveis da semente (`levelAt`). A comporta é desenhada pela peça de cima e a espuma pela de baixo; a peça mais velha é refeita quando a vizinha chega, porque o valor entra na assinatura das Encostas. `npm run scene -- comporta` (dois casos novos, 30 e 22 jogadas) confere a cena incremental contra a reconstrução integral.
- **Frequência:** em 60 partidas simuladas do Oriente, 59 têm pelo menos um encontro assim, com média de 10,6 por partida, e o primeiro chega por volta da 12ª peça. Por isso o desenho vale para todo encontro, e só o aviso é único.
- **Custo:** Oriente com 301 peças em Alta e zoom aberto, de 1.060 mil para 1.065 mil triângulos (+0,5%), mesmas 27.190 instâncias, sem pool novo (a geometria vai para o chão, a água e a cachoeira que a peça já tem).
- **Outros temas:** só o Oriente tem `Theme.sluice`. As 6 vistas fixas do `npm run compare` (WebGL2) ficaram dentro do ruído do SwiftShader (no máximo 0,26% dos pixels, média 0,10).
- **Fica para depois:** o Relevo e a Terra desenham o chão no nível 0, então lá não há comporta; uma entrada no Almanaque para os segredos descobertos; o reflexo que se espalha de verdade pela lâmina (hoje é a onda do chão) pediria um atributo de tempo na água.
