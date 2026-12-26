# Passeio na rua

Pedido do Roger em 26/12/2026: avaliar a possibilidade e o custo de um modo "street view", com limites, para entrar no mundo do Retalhos, com o visual ganhando realismo na entrada. Avaliação completa: https://claude.ai/artifact/SrZcjBH2YMGx3jjXaU1T7P. No mesmo dia ele escolheu fazer as etapas 1 (o passeio pronto) e 2 (o realismo comum aos nove temas); as etapas 3 (vida de perto) e 4 (fachadas por tema) ele decide depois de andar no resultado.

## Etapa 1: o passeio

- **Entrar:** botão ao lado dos outros da partida, tecla G ou dois cliques numa peça. **Andar:** W A S D ou setas, ou um clique no chão; arrastar olha; Shift corre. **Sair:** Esc ou "Voltar ao tabuleiro", e a câmera volta à distância e ao ângulo de antes.
- **Limites:** só passeio (nada vai no save nem mexe na partida), só peças já postas, sem interiores, da Alta para cima, só no computador (no toque o botão não aparece). `?passeio=0` tira o modo.
- `src/render/street.ts`: descida de 2,6 s (`STREET.mix`), giro e inclinação em separado (a rotação direta deitava o horizonte), passos pela grade dos moradores (`Town.stroll`), deslizando nas paredes.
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

## Etapa 4: as casas de cada tema

Escolha do Roger em 26/12/2026, depois de andar na prévia: publicar as etapas 1 e 2 e refazer as casas, a começar pela Holanda.

- **O que muda:** na rua, as nove formas da Holanda (empena em degraus, de bico, de pescoço e de sino, a casa baixa, o sobrado, o celeiro de tábua com anexo e as duas casas de junco da primeira era) ganham porta com soleira, caixilhos recuados, vergas com chave de pedra, cordões, cunhais, portas de carga, viga de içar, telha por telha e janelas nos quatro lados. A flâmula e o cata-vento da última era continuam. O tijolo pintado ficou um quarto menor, também nos outros temas.
- **Como:** a casa da amostra tinha 836 KB gravada. Aqui a forma é receita em código, desenhada e conferida no Blender (`scripts/casas.mjs`), e a oficina (`kits/fachada.ts`) serve aos próximos temas. O jogo monta cada forma na primeira vez que alguém chega perto, uma por quadro durante a descida.
- **O mapa não muda:** as casas de perto são emprestadas do lote do mapa e voltam ao subir (`tests/street-houses.ts` compara os lotes byte a byte).
- **Custo na rua** (Holanda, 60 peças, Alta, por software): 34 casas emprestadas, de 1,06 para 1,43 milhão de triângulos, de 123 para 135 draw calls, nenhum programa novo. Montar uma forma leva de 40 a 120 ms neste contêiner com três páginas abertas, e de 24 a 73 ms com uma só. No pacote, 24 KB crus e 10 comprimidos.
- **Pranchas:** `pranchas/casas-holanda.jpg` (antes e depois do mesmo ponto) e `pranchas/casas-blender.jpg`.
- **Antes dos Alpes:** a cordada (`ascentLayer.ts`) lê a matriz da casa direto do lote do mapa, que fica zerada enquanto a casa está emprestada; tratar isso quando os Alpes ganharem as casas deles.
- **Falta:** os outros oito temas; igreja, moinho e Centro, que agora parecem lisos ao lado das casas; a medida na RTX 3060.

## Conferência (26/12/2026)

- **Mapa:** sete vistas contra a `main`. Quatro saem idênticas pixel por pixel; holanda, noite e vila-perto mudam só no enquadramento automático, que desvia da barra (um botão a mais, 46 px), e com `?passeio=0` saem idênticas também.
- **Andar:** `tests/street.ts` passeia por peças de verdade nos nove temas sem encostar o olho em parede, e cruza as divisas em linha reta, com e sem o encaixe fluido do Relevo e da Terra contínua.
- **Navegador:** smoke do passeio em WebGPU e WebGL2 (desce, anda, volta com a lente e a altura de antes, desce de novo sem programa novo) e os três casos de orçamento dentro dos tetos.
- **Imagem:** `pranchas/temas.jpg` (nove temas, a Capadócia de noite), `pranchas/amostra.jpg` (a casa do Blender ao lado da de hoje, dia e noite).
- **Falta:** a RTX 3060 (depois do merge, D5), ouvir o som e o celular, onde o modo ainda não existe.

Quatro revisões por agentes de contexto limpo pediram mudanças antes desta forma. As lições: a célula livre da grade dos moradores só garante folga no meio dela; na divisa ela cai fora do hexágono e vira parede (`Town.stroll` usa o ponto um pouco para dentro, como `openAt`); no Relevo e na Terra a casa é deslocada inteira, e a folga se mede onde ela está desenhada; a lente trocada pede as cascatas do Ultra de novo; e o plano próximo da rua (0,011) tem de caber na folga do olho (0,02).
