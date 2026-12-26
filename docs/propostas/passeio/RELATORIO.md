# Passeio na rua

Pedido do Roger em 26/12/2026: avaliar a possibilidade e o custo de um modo "street view", com limites, para entrar no mundo do Retalhos, com o visual ganhando realismo na entrada. Avaliação completa: https://claude.ai/artifact/SrZcjBH2YMGx3jjXaU1T7P. No mesmo dia ele escolheu fazer as etapas 1 (o passeio pronto) e 2 (o realismo comum aos nove temas); as etapas 3 (vida de perto) e 4 (fachadas por tema) ele decide depois de andar no resultado.

## Etapa 1: o passeio

- **Entrar:** botão ao lado dos outros da partida, tecla G ou dois cliques numa peça. **Andar:** W A S D ou setas, ou um clique no chão; arrastar olha; Shift corre. **Sair:** Esc ou "Voltar ao tabuleiro", e a câmera volta à distância e ao ângulo de antes.
- **Limites:** só passeio (nada vai no save nem mexe na partida), só peças já postas, sem interiores, da Alta para cima, só no computador (no toque o botão não aparece). `?passeio=0` tira o modo.
- `src/render/street.ts`: descida de 2,6 s (`STREET.mix`), giro e inclinação em separado (a rotação direta deitava o horizonte), passos pela grade dos moradores (`Town.footing`), deslizando nas paredes.
- `src/render/streetGrass.ts`: 130 mil lâminas num ladrilho em volta da câmera; lugar, cota e cor saem do mapa do chão, sem trabalho na CPU.
- `src/ui/passeio.ts`: entradas e barra; durante o passeio o jogo fica no estágio `walk` da captura.
- Som: passo na pedra, na terra e na neve; o ambiente da vista de perto; a água do lado em que ela está.

## Etapa 2: o realismo

Tudo atrás de `STREET_REAL` (`src/render/streetDetail.ts`), que vai de 0 a 1 no fim da descida. No mapa o ramo do shader não roda.

- **Tamanhos:** tulipa, flor, capim e cereais encolhem em volta do pé (`NEAR_PLANT`); floco, pétala, folha e vaga-lume caem no tamanho deles, numa caixa em volta de quem anda.
- **Chão:** grão de terra com o lado do sol mais claro, torrões, pedrinhas e folhas caídas, conforme o terreno do vértice. Sem textura nova.
- **Paredes:** tijolo, reboco, tábua, ripa ou cantaria, pelo acabamento da casa (`trimStyle` e `architecture`, nunca pelo tema), no tamanho de verdade em casa pequena ou grande.
- **Céu:** alto do céu pela hora, horizonte aceso com o sol baixo, estrelas, Via Láctea e a lua no lado de onde vem o luar.

## Amostra do Blender

`amostra/casa.py` modela no Blender (bpy) uma casa de canal com empena de pescoço: vãos recortados, caixilhos, vergas de tijolo com chave de arenito, garras com volutas, portal, telhas onduladas e a oclusão cozida nas cores. São 32,5 mil triângulos contra algumas centenas da casa de hoje. Ela está só na prévia, no lugar das casas de pescoço da Holanda, para o Roger comparar com as vizinhas antes de decidir a etapa 4. Não entra no jogo deste PR: na versão final a forma seria portada para código, como os marcos (A7), com menos triângulos e versão leve de longe.

