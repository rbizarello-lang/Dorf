# Retalhos · A mesa de jogo

> Registro histórico. Comandos de ateliê, capturas avulsas e builds locais ficaram arquivados fora do Git. Veja [como testar no jogo](../RELATORIO.md#como-experimentar).

13 de dezembro de 2026 · Ensaio local para computador sobre a edição Copas, commit 22592e8.

Abra **Comparar.html** para escolher uma das 17 vistas dos nove temas e arrastar a divisória. **Jogar.html** abre a Holanda em Maquete. A roda do mouse continua livre. As partidas de exemplo usam uma semente fixa. Para iniciar uma partida comum, use **Nova partida** no comparador.

## As dez sugestões

| Sugestão | Decisão e alcance |
|---|---|
| 1. Separar ilha e entorno | Reduzi a saturação e a luminosidade da areia e da chapada perto da ilha. No pergaminho, a grade acompanha a costa, inclusive as reentrâncias. O mar conserva suas cores. Confira Egito, Brasil e Chamonix. |
| 2. Cor por hora | Mantive a lente, a redução da bruma próxima e a variação de horário aprovadas em Luz. A tabela de cor por tema continua adiada até haver referências para cada hora. |
| 3. Nuvens | Reduzi a opacidade no lado da câmera. Os bancos no horizonte e a sombra no terreno permanecem. Há uma vista em Alta e outra em Cinema. |
| 4. Tulipas | Mantive o ajuste de reflexo das plantas. Não encontrei evidência suficiente para apagar as faixas de cor à noite. Uma revisão da geometria das pétalas ainda pede estudo de perto. |
| 5. Copas | Conservei as cinco correções da edição Copas. A gradação interna dos bosques escuros do Inverno e do Oriente ainda merece uma prova de luz separada. |
| 6. Maquete | A câmera tenta acomodar a moldura ao entrar, limitada a 45% de afastamento adicional. Pode cortar parte da moldura em janelas estreitas. Zoom e foco explícitos têm prioridade. O jogador volta a controlar a vista imediatamente. |
| 7. Sombras | Mantive a oclusão já existente. Sombras adicionais e oclusão gravada em vértices continuam em avaliação. Exigem prova de custo e de contato com o solo em movimento. |
| 8. Textura do chão | Conservei o microdetalhe atual. Acrescentar grão pode piorar o aspecto áspero já observado. |
| 9. Casa vazia | A sombra larga pesa menos no fundo e a linha de contato permanece sob a peça. O filete da laje ficou mais fino. Reforcei sua cor na areia depois que o primeiro ensaio quase o apagou. A altura das peças e as regras de encaixe ficam iguais. |
| 10. Vilas | Mantive as casas aprovadas. Variações de silhueta na Capadócia e na Nova Inglaterra merecem um ensaio próprio com portas e janelas em escala consistente. |

## Desempenho

O recorte usa volumes separados para o chão e a água de cada bloco. Eles crescem ao escrever ou refazer vértices e incluem uma folga de 0,1 para a onda de encaixe. A retirada de uma peça pode deixar o limite mais largo que o necessário até a reconstrução. A esfera usada para ordenar o desenho permanece a anterior. O teste de malha inclui a crista da onda, a troca de relevo e a reutilização de faixas.

Comparação isolada com a mesma mesa revista, alternando somente `blocos=base` e `blocos=justos`. Holanda, Zen, semente 42, 300 jogadas e 301 peças, Alta, 1280 × 800, RTX 3060. WebGPU e WebGL2 deram as mesmas contagens de desenho.

| Vista | Chamadas antes → depois | Triângulos antes → depois | Redução de triângulos |
|---|---:|---:|---:|
| Mapa | 117 → 116 | 1.047.664 → 1.044.564 | 0,30% |
| Centro | 143 → 132 | 2.246.431 → 2.114.386 | 5,88% |
| Rio | 148 → 140 | 2.356.835 → 2.266.858 | 3,82% |
| Borda | 149 → 141 | 2.370.688 → 2.345.576 | 1,06% |
| Retorno | 149 → 142 | 2.378.467 → 2.341.215 | 1,57% |

A diferença de imagem ficou abaixo dos limites do projeto nas cinco posições em cada backend. Com limite de 12 por canal, o pior par em WebGPU teve 0,0751% dos pixels acima dele e erro médio de 0,100 em 255. Em WebGL2, no máximo um pixel passou do limite. Isso não prova identidade em toda animação.

A bancada de custo congela a simulação por `__drop(0)`, espera o raio do entorno, fixa a aleatoriedade transitória somente no navegador de teste e compara o mesmo número de quadro, sem redesenho da sombra. O parâmetro `timescale=0` sozinho usa velocidade normal. As fotos do atlas são qualitativas, com a mesma semente e pose verificadas, exceto pelo enquadramento da Maquete. Efeitos passageiros podem variar entre elas.

Em uma contraprova separada, as edições Feno e Copas, em Nova Inglaterra com 301 peças, registraram respectivamente 1.230.153 e 1.267.969 triângulos (+3,07%), 113 chamadas e 40.140 instâncias em ambas. A medição anterior de +3,04% foi feita com as animações em andamento. Esta usa o mundo congelado e a sombra em cache.

A contagem diminui principalmente de perto. Não há ganho demonstrado de FPS, tempo de abertura, memória ou montagem. O tempo de montagem de blocos variou entre repetições e o cálculo dos limites tem custo de CPU. A próxima hipótese é indexar a água após testar profundidade, rotas, ondas e emendas. Esse ensaio não altera a malha da água.

## Verificação e reprodução

- 43 testes em `npm run check` e 31 verificações de `npm run smoke` passaram. O smoke usa os padrões do projeto. Os scripts desta pasta exercitam as opções da edição separada.
- Chrome isolado. Jogo aberto a partir do arquivo local, troca de zoom, colocação, desfazer, reconstrução e imagens do comparador. O celular continua em pausa.
- Skills usadas nesta rodada de análise e medição incluem conferir-visual, medir-desempenho e threejs-performance. O Playwright e o comparador por pixel em canvas bastaram. Sem dependências novas nem geradores de arte.
- Os parâmetros de ensaio são `mesa=clara` e `blocos=justos`. O comparador acrescenta `` à edição de Luz. A chave separada de armazenamento é `mesavale.`.

Na raiz do clone, em PowerShell com o navegador de teste configurado, execute:

```powershell
node scripts/terracos/feno/luz.mjs
New-Item -ItemType Directory -Force .cache/mesa
Copy-Item .cache/feno/Retalhos-Feno/luz-jogo.html .cache/mesa/jogo.html
node scripts/terracos/mesa/cenas.mjs
node scripts/terracos/mesa/custo.mjs
node scripts/terracos/mesa/entrega.mjs
node scripts/terracos/mesa/jogar.mjs
$env:GL='1'
node scripts/terracos/mesa/custo.mjs
```
