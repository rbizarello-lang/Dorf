# Retalhos Extenso · 15 de dezembro de 2026

> Registro histórico. Comandos de ateliê, capturas avulsas e builds locais ficaram arquivados fora do Git. Veja [como testar no jogo](RELATORIO.md#como-experimentar).

O ensaio para computador compara a edição [Fluxo](RELATORIO.md) com um segundo teste de visibilidade para chão e água. O build comum mantém os padrões. Os atalhos de Extenso usam armazenamento separado.

## O que muda

A esfera de um bloco de 8 × 8 pode cruzar a câmera mesmo quando nenhuma peça aparece. Com `blocos=faixas`, se a esfera passar, o jogo testa as caixas das faixas de desenho da malha. Basta uma tocar a vista para manter o bloco inteiro. Cada passe usa a própria câmera. A ordenação e os buffers continuam iguais.

As caixas usam os vértices efetivamente gravados, com 0,1 de folga vertical para a onda. A troca de uma encosta ou canal atualiza a caixa. Soltar uma faixa a retira da consulta. O custo adicional inclui uma caixa por faixa ocupada e verificações na CPU. Esse método só descarta blocos inteiramente fora da vista. Não elimina o que está atrás de outra peça.

## Reprodução local

No PowerShell, com Chrome e GPU física. Execute uma medição de cada vez.

```powershell
$env:DORF_FUNDO='1'
$env:DORF_INICIO='1'
$env:DORF_FLUXO='1'
node scripts/terracos/feno/luz.mjs
node scripts/terracos/jardins/fluxo-build.mjs --extenso
$env:CHROMIUM_PATH="$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
$env:DORF_GPU_REAL='1'
$env:DORF_SMOKE_EXTENSO='1'
npm.cmd run smoke
node scripts/terracos/jardins/custo.mjs --extenso
node scripts/terracos/jardins/custo.mjs --extenso --mil
node scripts/terracos/jardins/extenso-prancha.mjs
$env:GL='1'
node scripts/terracos/jardins/custo.mjs --extenso
$env:GL='0'
node scripts/terracos/jardins/extenso.mjs 1000 ABBA
```

Abra `.cache/extenso/Retalhos-Extenso/Jogar.html`. Para conferir o controle, troque `blocos=faixas` por `blocos=justos` na URL de jogo. A bancada grava amostras e resumos em `.cache/extenso/`. O ensaio de tempo exige RTX 3060 e confirma o modelo, a resolução interna, a qualidade e a identidade do tabuleiro.

## Conferência visual

Holanda Dourada, semente 42, Alta, 1280 × 800. No mapa de 301 peças, cinco vistas em cada backend mantiveram câmera, iluminação, níveis das árvores e estado de renderização. Em até 0,084% dos pixels houve diferença superior a 12 níveis num canal de 8 bits. O limite do teste é 0,5%. Na margem do rio, as chamadas caíram de 142 para 133 e os triângulos de 2.303.228 para 2.147.923. No mapa aberto, as duas contagens permaneceram iguais.

Com 1.001 peças em WebGPU, o maior desvio foi de 34 pixels acima do limiar entre 1.024.000. O teste compara as duas variantes no mesmo quadro de cada vista. O retorno à vila ocorre com outra orientação da câmera.

| Vista | Chamadas antes → depois | Triângulos antes → depois | Redução de triângulos |
|---|---:|---:|---:|
| Mapa | 174 → 168 | 3.251.865 → 3.095.671 | 4,8% |
| Vila | 140 → 133 | 5.498.850 → 5.315.805 | 3,3% |
| Rio | 148 → 137 | 5.756.702 → 5.436.769 | 5,6% |
| Extremidade | 141 → 138 | 5.230.987 → 5.143.936 | 1,7% |
| Retorno | 151 → 136 | 5.839.817 → 5.417.202 | 7,2% |

![Comparação da vila após a volta da câmera](extenso.jpg)

A prancha interativa local em `.cache/extenso/Comparar.html` embute os PNGs das cinco vistas. Arraste o divisor ou use as setas do teclado.

O `npm run check` passou nos 44 testes, incluindo as 600 partidas e os casos de reescrita de encosta, canal, onda e reuso de faixa. Os três grupos do smoke passaram na edição Extenso. O orçamento de 300 jogadas em Alta registrou 183 chamadas, 1.508.502 triângulos, zero cortes e zero programas novos na primeira aproximação.

## Onde concentrar a próxima medição

Na passagem exploratória da referência em WebGPU, 1920 × 1080, Alta e 1.001 peças, a vista central teve mediana de 7,88 ms na cena principal e 1,05 ms por atualização de sombra. Houve 11 atualizações em 158 amostras. A frequência de atualização das sombras ficou intacta.

Na borda, os 25 lotes animados sem recorte reuniram cerca de 150 mil triângulos. A medição de CPU envolve o método inteiro de atualização da vida, incluindo personagens visíveis. Não permite atribuir todo o custo aos objetos fora do campo de visão. Animais, barcos e aldeões continuam a avançar fora da tela.

Os dois maiores lotes estáticos, de tulipas, somaram 2.250.736 triângulos disponíveis antes da seleção por câmera. A próxima hipótese é dividir apenas os cultivos densos em regiões menores. Medir as chamadas adicionais na vista aberta, o custo da primeira aproximação e a continuidade das fileiras nas divisas antes de adotar essa divisão.

## Limite da medição de tempo

Chrome 158.0.8127.108, RTX 3060 de 12 GB, driver 621.01, WebGPU, Alta, 1920 × 1080. A passagem exploratória da referência chegou a 60 FPS. Na comparação posterior, outra carga já ocupava a placa antes de abrir o jogo. A primeira tentativa foi descartada por amostragem insuficiente. A repetição estendeu a janela para coletar pelo menos 64 intervalos por vista, com limite de 15 segundos. Os tempos da passagem exploratória e da repetição não são diretamente comparáveis.

Antes das quatro aberturas em ordem ABBA, o uso da GPU era de 100%, 99%, 100% e 99%. O consumo variou de 10.818 a 11.416 MiB de 12.288 MiB antes do navegador da bancada. O jogo publica o contador de quadros a cada meio segundo. Os FPS abaixo usam os intervalos completos entre atualizações, calculados pelo comando `node scripts/terracos/jardins/extenso.mjs 1000 ABBA --resumir` sobre as amostras gravadas.

| FPS sob carga externa | Fluxo 1 | Extenso 1 | Extenso 2 | Fluxo 2 |
|---|---:|---:|---:|---:|
| Vista aberta | 6,9 | 8,1 | 6,7 | 6,0 |
| Centro | 15,1 | 6,8 | 7,0 | 6,7 |
| Borda | 6,7 | 6,9 | 6,8 | 6,3 |

A variação de uma rodada para outra na própria referência impede atribuir ganho ou perda de FPS ao recorte. O resultado confirmado está na contagem de geometria e na comparação de imagens. Manter o recurso opcional até repetir a série com a placa livre.
