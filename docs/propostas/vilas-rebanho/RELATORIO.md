# Vilas e pastagens

O marco central se volta para uma rua da vila, com espaço reservado até a borda. A escala das casas foi preservada.
Em 720 peças sintéticas, a quantidade de peças com centro de lote na faixa de entrada caiu de 296 para zero.
A vaca frísia é um estudo opcional da Holanda Dourada, ativado no computador por `?rebanho=estudo`.
As cenas de 300 jogadas mantiveram o custo de desenho próximo ao da base `e9bda82`.

![Comparação das vilas e da vaca frísia](comparacao.jpg)

## Acesso aos marcos

O giro sorteado da peça aponta para a rua de vila mais próxima, com preferência por um trecho livre. O piso chega ao adro. Os lotes da entrada recuam e a busca por terreno plano, as casas secundárias e os anexos respeitam o acesso. A câmera não participa da escolha. A mudança vale para o marco do miolo, preservando o giro livre dos marcos comuns.

Para medir a passagem, foram montadas 80 peças por paisagem com `villageCore=5`, detalhe 1 e sementes `s × 7919`, de 1 a 80. Com o gerador de `tests/village-mark.ts`, usou-se um intervalo de 2 a 6 bordas de vila, completando com mata ou prado. A medida conta uma peça se o centro de qualquer parede estiver à frente do marco e a menos de 0,18 do eixo da fachada. O total de paredes passou de 4.635 para 4.858. As 720 fachadas novas apontaram para uma borda de vila. A medida não garante a visibilidade da porta de todos os ângulos. Em Terraços do Oriente, uma cobertura da peça da frente ainda pode esconder a escada com a câmera baixa.

## Protótipo no pasto

A pelagem vem dos dados do tema. A vaca tem tronco e pescoço modelados em seções, manchas, orelhas, focinho, cascos e cauda. Um único lote usa três faixas da mesma geometria. A troca por distância tem uma margem para evitar alternância perto do limite. O nível de detalhe é comum ao rebanho. A troca não recria vértices.

| Vista | Triângulos por animal | Base |
| --- | ---: | ---: |
| Perto | 299 | 84 |
| Intermediária | 169 | 84 |
| Distante | 72 | 84 |

A busca de espaço acontece ao montar a peça e usa até 24 candidatos por animal próximo de outro. Na captura da Holanda, 22 reses antes e depois, os pares a menos de 0,10 unidade passaram de 12 para 3. Quando a busca não encontra uma vaga segura, o animal fica no ponto original. A animação pode voltar a aproximá-los. Convém revisar esses casos e o movimento de pastar antes de adotar o modelo como padrão.

## Conferência

Execução local em 19/12/2026 no Chrome 159.0.8154.108 em perfil isolado.

- Capturas WebGPU em 3840 × 2160, GeForce RTX 3060, Alta, dia, semente 11 e 60 jogadas automáticas. Vila em `at=1,-2&zoom=3.2`. Na Capadócia, giro 1,0472. Na Holanda e no Oriente, giro −1,9344 e inclinação de 62°. No pasto, zoom de inspeção 0,58, além do limite do jogo normal. O movimento dos animais pode variar entre capturas.
- `npm run check` passou nos 58 testes, incluindo as 600 partidas. A prévia e a peça pousada coincidiram em 1.440 jogadas. `npm run smoke` passou nos três grupos, WebGPU, WebGL2 e orçamento. Em `npm run scene -- desfazer-zen-era-alta`, a cena incremental coincidiu com a reconstruída após 55 jogadas e desfazer.
- Carga em 1280 × 800 na RTX 3060, `RUNS=300:high`, tema Holanda, semente 42. Há uma peça inicial e 300 adicionais. Uma execução por variante, durante outros testes. Serve para conferir volume de desenho. Não permite concluir ganho de FPS.

| Versão | Chamadas de desenho | Triângulos aproximados | Instâncias |
| --- | ---: | ---: | ---: |
| Base | 122 | 936 mil | 28.619 |
| Vilas | 122 | 935 mil | 28.628 |
| Vilas e rebanho | 121 | 934 mil | 28.628 |

## Integração

A frente parte da versão com os 17 marcos compactados. O PR #265, da lavanda e da iluminação, segue separado. O código desse PR foi aplicado sem conflitos numa cópia temporária. Quatro capturas em 4K mostraram as fileiras e a vila da Provença de dia, a igreja da Provença e o pagode do Oriente à noite. Não houve erro de console nessas cenas. O quadro de fim de partida continua com o Claude. Não houve mudança em regras, salvamento ou controles móveis.
