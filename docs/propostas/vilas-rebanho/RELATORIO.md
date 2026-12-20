# Vilas e pastagens

As ruas internas procuram passagem entre os lotes, com margens suaves, e chegam à divisa das peças.
As casas preservam a escala e deixam espaço para os marcos e os cercados, mesmo depois de crescer.
Em Chamonix, o telhado da igreja libera a janela da torre. A fumaça das chaminés perde densidade ao subir.
Na Holanda Dourada, a vaca frísia é o padrão no computador e baixa a cabeça durante o pastejo.

![Ruas, igreja de Chamonix, cercado e pastejo](chamonix.jpg)

## Revisão de 20/12/2026

O traçado da vila parte das saídas e das portas. Onde a peça tem duas saídas de vila sem canal em fileira, marco, Centro, rio ou estrada, o caminho arredonda o encontro em uma passagem única. Nas outras, os caminhos podem chegar ao adro, ao poço ou a um largo. O deslocamento lateral considera o relevo da peça na mão, as construções e as reservas. A mistura de cor que disfarça a divisa recebe peso menor apenas na trilha. O chão pisado se desfaz nas laterais. Em terreno livre, um trecho pode permanecer reto.

O histórico conserva as curvas dos trilhos de `42c607a` e a exceção da estação de `78590e3`. Não encontrei evidência de que uma mesclagem tenha removido essas curvas. A revisão altera só a circulação interna das vilas. Uma rua pode terminar junto ao limite de um terreno diferente.

### Implantação

A reserva compara o raio do marco ou da cerca com a caixa orientada da casa. A caixa reúne as dimensões máximas das paredes e dos telhados nas quatro eras, de perto e de longe, e inclui os 15% de crescimento. Se o lote não couber, a casa procura espaço ou cede o lugar. A igreja de Chamonix tem a mesma correção na malha do jogo e no gerador dos modelos.

Na amostra de 720 peças descrita abaixo, com a última era e o estágio 3 de vila, medi as caixas de parede e telhado contra o raio do marco mais 0,011 de folga. Os números indicam invasão dessa reserva conservadora. Uma casa pode ultrapassar esse limite sem tocar a superfície do marco.

| Medida | Primeiro estudo, `992a213` | Revisão |
| --- | ---: | ---: |
| Peças com invasão do recuo | 688 | 0 |
| Peças sem casas | 0 | 0 |
| Paredes de casas, incluindo anexos | 4.858 | 4.193 |
| Paredes em Chamonix | 510 | 376 |

A queda de densidade é maior em Chamonix. Vale conferir a vista aérea e a rua na altura das portas antes de aprovar. A reserva não garante a visibilidade das janelas de qualquer ângulo, nem resolve todas as sobreposições entre peças diferentes.

### Rebanho e custo

O modelo anterior pode ser comparado com `?rebanho=base`. A geometria do pescoço e da cabeça acompanha a pausa para pastar. As patas ficam apoiadas. A reserva da cerca impede que beirais invadam o cercado. Na Holanda, semente 11 com 60 jogadas, a distância mínima inicial entre os 22 animais subiu de 0,015 para 0,161. Os pares abaixo de 0,10 passaram de três para zero. É uma medida do início dessa cena. A movimentação durante a partida continua livre dentro de um raio pequeno.

Com Chrome 159.0.8154.108 em perfil isolado e RTX 3060, o teste de carga em 1280 × 800, Alta, Holanda, semente 42 e 300 jogadas deu 117 chamadas e 933 mil triângulos no protótipo de `992a213`, contra 119 chamadas e 930 mil triângulos na revisão. São execuções únicas em paralelo com outros testes. O resultado permite comparar volume de desenho. Não mede ganho de FPS.

O material de pastejo agora permanece disponível enquanto a malha sucessora assume o rebanho. O teste WebGL2 registrou zero programas novos em três reconstruções, contra seis na primeira tentativa com o material novo. A primeira aproximação também registrou zero. Os três grupos de `npm run smoke` passaram, assim como os 58 testes de `npm run check`. Em `npm run scene -- desfazer-zen-era-alta`, 55 jogadas e o desfazer resultaram na mesma cena da reconstrução integral.

As capturas da prancha usam WebGPU em 3840 × 2160, Alta, dia, semente 11 e 60 jogadas. À esquerda está o primeiro estudo com o rebanho ativado. À direita está a revisão. As cenas usam a mesma câmera por par. A captura do pasto força uma pausa para comparar o gesto. A fumaça e a posição dos animais variam durante o jogo.

## Primeiro estudo em 19/12/2026

Os dados abaixo registram a comparação entre a base `e9bda82` e a primeira proposta `992a213`. Nessa etapa o rebanho era opcional e, nas 720 peças, o número de acessos com centro de lote na faixa de entrada caiu de 296 para zero.

![Comparação das vilas e da vaca frísia](comparacao.jpg)

### Acesso aos marcos

O giro sorteado da peça aponta para a rua de vila mais próxima, com preferência por um trecho livre. O piso chega ao adro. Os lotes da entrada recuam e a busca por terreno plano, as casas secundárias e os anexos respeitam o acesso. A câmera não participa da escolha. A mudança vale para o marco do miolo, preservando o giro livre dos marcos comuns.

Para medir a passagem, foram montadas 80 peças por paisagem com `villageCore=5`, detalhe 1 e sementes `s × 7919`, de 1 a 80. Com o gerador de `tests/village-mark.ts`, usou-se um intervalo de 2 a 6 bordas de vila, completando com mata ou prado. A medida conta uma peça se o centro de qualquer parede estiver à frente do marco e a menos de 0,18 do eixo da fachada. O total de paredes passou de 4.635 para 4.858. As 720 fachadas novas apontaram para uma borda de vila. A medida não garante a visibilidade da porta de todos os ângulos. Em Terraços do Oriente, uma cobertura da peça da frente ainda pode esconder a escada com a câmera baixa.

### Protótipo no pasto

A pelagem vem dos dados do tema. A vaca tem tronco e pescoço modelados em seções, manchas, orelhas, focinho, cascos e cauda. Um único lote usa três faixas da mesma geometria. A troca por distância tem uma margem para evitar alternância perto do limite. O nível de detalhe é comum ao rebanho. A troca não recria vértices.

| Vista | Triângulos por animal | Base |
| --- | ---: | ---: |
| Perto | 299 | 84 |
| Intermediária | 169 | 84 |
| Distante | 72 | 84 |

A busca de espaço acontece ao montar a peça e usa até 24 candidatos por animal próximo de outro. Na captura da Holanda, 22 reses antes e depois, os pares a menos de 0,10 unidade passaram de 12 para 3. Quando a busca não encontra uma vaga segura, o animal fica no ponto original. A animação pode voltar a aproximá-los. Convém revisar esses casos e o movimento de pastar antes de adotar o modelo como padrão.

### Conferência

Execução local em 19/12/2026 no Chrome 159.0.8154.108 em perfil isolado.

- Capturas WebGPU em 3840 × 2160, GeForce RTX 3060, Alta, dia, semente 11 e 60 jogadas automáticas. Vila em `at=1,-2&zoom=3.2`. Na Capadócia, giro 1,0472. Na Holanda e no Oriente, giro −1,9344 e inclinação de 62°. No pasto, zoom de inspeção 0,58, além do limite do jogo normal. O movimento dos animais pode variar entre capturas.
- `npm run check` passou nos 58 testes, incluindo as 600 partidas. A prévia e a peça pousada coincidiram em 1.440 jogadas. `npm run smoke` passou nos três grupos, WebGPU, WebGL2 e orçamento. Em `npm run scene -- desfazer-zen-era-alta`, a cena incremental coincidiu com a reconstruída após 55 jogadas e desfazer.
- Carga em 1280 × 800 na RTX 3060, `RUNS=300:high`, tema Holanda, semente 42. Há uma peça inicial e 300 adicionais. Uma execução por variante, durante outros testes. Serve para conferir volume de desenho. Não permite concluir ganho de FPS.

| Versão | Chamadas de desenho | Triângulos aproximados | Instâncias |
| --- | ---: | ---: | ---: |
| Base | 122 | 936 mil | 28.619 |
| Vilas | 122 | 935 mil | 28.628 |
| Vilas e rebanho | 121 | 934 mil | 28.628 |

### Integração

A frente parte da versão com os 17 marcos compactados. O PR #265, da lavanda e da iluminação, segue separado. O código desse PR foi aplicado sem conflitos numa cópia temporária. Quatro capturas em 4K mostraram as fileiras e a vila da Provença de dia, a igreja da Provença e o pagode do Oriente à noite. Não houve erro de console nessas cenas. O quadro de fim de partida continua com o Claude. Não houve mudança em regras, salvamento ou controles móveis.
