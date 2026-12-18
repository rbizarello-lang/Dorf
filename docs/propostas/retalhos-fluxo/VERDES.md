# Retalhos Verdes · 15 de dezembro de 2026

> Registro histórico. Comandos de ateliê, capturas avulsas e builds locais ficaram arquivados fora do Git. Veja [como testar no jogo](RELATORIO.md#como-experimentar).

A edição opcional de computador `lotes=verdes` estende o recorte de [Campos](CAMPOS.md). O plantio continua no gerador original. As divisões só determinam quais grupos a câmera precisa desenhar.

- Tulipas adultas e monoculturas usam os talhões de Campos, com faixa central de 14 casas e faixas externas de dez nos dois eixos.
- Cultivos mistos, brotos, capim, flores e juncos usam uma faixa central de 18 casas no eixo q e faixas externas de 22. Nas pontas já separadas pelo eixo r permanece o super-bloco. Essa divisão evita abrir vários lotes com meia dúzia de plantas de cada espécie.
- Arbustos e a metade fina das plantas conservam seus lotes e índices. O recorte usa uma caixa que ignora vagas livres, com margem para vento, onda e transição de detalhe. Isso preserva a pintura dos arbustos e a ordem de desaparecimento das plantas no zoom. Árvores e gelo continuam no caminho anterior.

## O que foi descartado

No Brasil com 1.001 peças, a grade dupla para todas as culturas levou a vista aberta de 190 a 242 chamadas em 1280 × 800, acima dos 10% de tolerância. Faixas externas de 14 casas baixaram o total para 205, mas em 1920 × 1080 a mesma solução passou de 137 para 156 chamadas. Com as faixas mais largas, a vista aberta em 1280 × 800 ficou em 201 chamadas. O custo dessa escolha foi perder parte do ganho na extremidade, de 22,1% para 20,4% menos triângulos.

## Conferência visual

Alta, WebGPU, semente 42, Zen, dia, 1.001 peças, 1280 × 800. Cada par mostra Campos → Verdes. Os contadores são do quadro inteiro, sem atualização de sombras durante a leitura.

| Tema | Vista | Triângulos | Variação | Chamadas |
|---|---|---:|---:|---:|
| Brasil | Aberta | 3.888.899 → 3.913.275 | +0,63% | 190 → 201 |
| Brasil | Vila | 6.305.524 → 5.437.844 | −13,8% | 152 → 161 |
| Brasil | Extremidade | 6.022.630 → 4.792.549 | −20,4% | 167 → 158 |
| Brasil | Retorno | 6.375.729 → 6.399.385 | +0,37% | 156 → 165 |
| Chamonix | Aberta | 3.463.069 → 3.431.785 | −0,9% | 163 → 176 |
| Chamonix | Vila | 4.548.450 → 3.957.300 | −13,0% | 126 → 132 |
| Chamonix | Extremidade | 4.294.039 → 3.282.421 | −23,6% | 134 → 131 |
| Holanda Dourada | Aberta | 3.078.229 → 3.078.253 | +24 triângulos | 178 → 183 |
| Holanda Dourada | Vila | 4.600.273 → 4.503.305 | −2,1% | 136 → 140 |
| Holanda Dourada | Extremidade | 4.054.566 → 3.782.788 | −6,7% | 138 → 134 |

![Brasil, lavouras na extremidade do tabuleiro](verdes.jpg)

A verificação inclui também a vista do rio, o retorno à vila e uma posição intermediária do zoom. O SHA-256 das matrizes e cores de cada conjunto de plantas coincidiu nas seis vistas. O teste preserva duplicatas e inclui os índices de arbustos e plantas finas. Foram 127.674 instâncias no Brasil, 167.703 em Chamonix e 77.160 na Holanda Dourada. A comparação de pixels registra separadamente qualquer variação acima de 12 em pelo menos um canal RGB de 8 bits. O limite é 0,5% da imagem e erro médio de até 0,5 nível.

No Brasil com 301 peças, os dois caminhos gráficos (WebGPU e WebGL2) mantiveram as 39.901 instâncias e as mesmas contagens de triângulos por vista. Na vila o quadro passou de 2.452.073 para 2.203.140 triângulos. Na vista aberta continuou em 1.347.655, com 135 → 147 chamadas. Somando as duas escalas foram 30 pares de imagens. O maior desvio foi de 395 pixels em 1.024.000 (0,039% arredondado para cima), com erro médio máximo de 0,116 nível entre todas as vistas. Os 18 pares dos mapas maiores são de WebGPU. As imagens fixas não cobrem cintilação em movimento contínuo.

## Repouso da câmera na encosta

O primeiro ensaio parou no rio do Brasil e de Chamonix. A câmera já tinha atingido a altura do terreno (0,3), mas a verificação de repouso ainda comparava o foco com a meta de navegação (zero). O jogo podia continuar em taxa cheia mesmo com a câmera parada. A verificação agora usa a altura que a própria câmera está seguindo. No plano, sem ajuste do relevo, permanece a meta de navegação. A interpolação e o enquadramento permanecem iguais.

Essa correção vale também no build comum. As duas variantes do comparativo usam a mesma correção. A opção `stress` desativa a economia de quadros, portanto os testes medem a estabilização e o custo de desenho. A economia de energia em uma partida normal precisa de medição própria.

## Medição na RTX 3060

Em dois ensaios independentes, a bancada alternou as edições na ordem A, B, B, A. Cada execução abriu um Chrome isolado, confirmou a placa, a resolução interna de 1920 × 1080, o WebGPU, a qualidade Alta e o mesmo tabuleiro de 1.001 peças. São duas execuções por edição, com cerca de 2,6 s de observação por vista estabilizada. Os tempos são as medianas por execução, agregadas pela mediana. A GPU inclui as atualizações de sombra. Para as contagens geométricas o resumo separa os quadros sem redesenho de sombras, pois os contadores publicados pelo jogo podem incluir esse passe.

No ensaio anterior, Holanda Dourada no Chrome 158.0.8127.108, Extenso → Campos manteve cerca de 60 FPS. O tempo de GPU passou de 7,654 para 7,553 ms na vista aberta, de 9,466 para 8,859 ms no centro e de 8,665 para 7,756 ms na extremidade. Os resultados abaixo comparam somente Campos e Verdes no Brasil.

Chrome 159.0.8154.59, RTX 3060, Brasil. O arquivo de jogo tinha SHA-256 iniciado por `e9c0fb0fcc`. A utilização da placa antes de cada abertura foi de 6%, 44%, 4% e 4% segundo o nvidia-smi. Parte da suíte de CPU ainda rodava no início. A diferença de versão do Chrome entre os ensaios impede usar os números da Holanda como referência direta para o Brasil.

| Vista | FPS | GPU por quadro | Variação do tempo | Cena principal | Chamadas |
|---|---:|---:|---:|---:|---:|
| Aberta | 60 → 60 | 8,498 → 8,716 ms | +2,6% | 6,766 → 6,980 ms | 137,5 → 155 |
| Vila | 60 → 60 | 11,261 → 9,900 ms | −12,1% | 9,133 → 8,088 ms | 157,5 → 166 |
| Extremidade | 60 → 60 | 10,567 → 8,632 ms | −18,3% | 8,422 → 6,833 ms | 176,5 → 166,5 |

A maior espera entre dois callbacks de animação foi de 16,9 ms em Campos e de 18,8 ms em Verdes. Com apenas 156 a 157 intervalos por vista e execução, o 1% mais lento reúne apenas dois intervalos. É cedo para concluir algo sobre travadas. Os FPS observados ficaram no teto de 60. Na vila e na extremidade houve mais folga na GPU nas duas passagens. Na vista aberta a variação entre as duas passagens de Campos foi maior que a diferença entre as edições.

**Limite para adoção.** Em 1080p a vista aberta ainda exige 12,7% mais chamadas que Campos. O quadro passou de 3.552.959 para 3.648.837 triângulos (+2,7%). Mais grupos entram parcialmente na vista e o recorte tem menos como compensar o custo extra. Manter o experimento separado permite usar o ganho ao aproximar e investigar a vista ampla sem impor o custo a todas as partidas. A correção de repouso é independente. Antes de ativar a divisão por padrão, reduzir a fragmentação no mapa aberto, repetir em outras sementes e conferir as transições em movimento.

Passaram os 44 testes do check, os 31 cenários de smoke em três grupos e o ensaio de abertura, encaixe, desfazer, duas aproximações e repouso na cota 0,3 nos atalhos de Brasil e Chamonix.

## Como reproduzir

Use o ambiente da [bancada Extenso](EXTENSO.md) com Chrome isolado e GPU física. No PowerShell, execute os comandos separadamente.

```powershell
$env:DORF_FUNDO='1'
$env:DORF_INICIO='1'
$env:DORF_FLUXO='1'
node scripts/terracos/feno/luz.mjs
node scripts/terracos/jardins/fluxo-build.mjs --verdes
node scripts/terracos/jardins/validar-fps.mjs --verdes
$env:DORF_SMOKE_VERDES='1'
npm.cmd run smoke
$env:TEMA='brasil'
node scripts/terracos/jardins/custo.mjs --verdes
$env:GL='1'
node scripts/terracos/jardins/custo.mjs --verdes
$env:GL='0'
node scripts/terracos/jardins/custo.mjs --verdes --mil
node scripts/terracos/jardins/extenso-prancha.mjs --verdes
node scripts/terracos/jardins/extenso.mjs 1000 ABBA --verdes
```

A pasta `.cache/verdes/Retalhos-Verdes` contém o jogo, três tamanhos de mapa e dois atalhos para as encostas. O armazenamento usa um prefixo separado. Troque o tema por `chamonix` ou `holanda` para repetir as seis capturas e gerar a prancha local de cada paisagem.
