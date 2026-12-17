# Retalhos Campos · 15 de dezembro de 2026

> Registro histórico. Comandos de ateliê, capturas avulsas e builds locais ficaram arquivados fora do Git. Veja [como testar no jogo](RELATORIO.md#como-experimentar).

O estudo parte de [Extenso](EXTENSO.md). A opção de computador `lotes=talhoes` agrupa as tulipas permanentes em lotes de 10 × 10 coordenadas axiais, com faixa central de 14 para limitar o custo inicial. As plantas continuam nas mesmas fileiras. Os limites dos lotes só servem para decidir o que desenhar. Cada câmera, inclusive a de sombra, faz seu próprio recorte com uma caixa que inclui o balanço das plantas. O build comum continua com a configuração anterior.

## Por que só uma parte das flores

A primeira tentativa dividiu os dois grupos de tulipas. A contagem de triângulos caiu 41,4% na extremidade, mas na volta à vila houve 152 chamadas contra 136, ultrapassando o orçamento de 10%. A ordem de desaparecimento da metade fina no zoom também depende de `hash(instanceIndex)`. Na segunda versão essa metade mantém seus lotes e índices originais. O grupo permanente usa caixas calculadas a partir dos pés das plantas, ignorando as vagas livres na origem. O código não altera o material, a densidade, o plantio ou as regras.

## Holanda Dourada com 1.001 peças

Chrome isolado, RTX 3060, WebGPU, Alta, Zen, dia, semente 42. Comparação de quadros estabilizados em 1280 × 800. Em cada linha, os valores à esquerda são do Extenso e os da direita são do Campos.

| Vista | Triângulos de tulipas no passe da câmera | Triângulos do quadro | Redução do quadro | Chamadas |
|---|---:|---:|---:|---:|
| Mapa aberto | 289.512 → 272.070 | 3.095.671 → 3.078.229 | 0,6% | 168 → 178 |
| Vila | 2.250.736 → 1.535.204 | 5.315.805 → 4.600.273 | 13,5% | 133 → 136 |
| Rio | 2.250.736 → 1.511.916 | 5.436.769 → 4.697.949 | 13,6% | 137 → 139 |
| Extremidade | 2.527.732 → 1.438.362 | 5.143.936 → 4.054.566 | 21,2% | 138 → 138 |
| Retorno | 2.250.736 → 1.913.224 | 5.417.202 → 5.079.690 | 6,2% | 136 → 140 |
| Transição do zoom | 2.250.736 → 1.865.500 | 5.369.124 → 4.983.888 | 7,2% | 122 → 127 |

![Campos na extremidade do mapa, nas duas variantes](campos.jpg)

No teste de 301 peças, o quadro na vila passou de 2.051.577 para 1.849.693 triângulos (−9,8%). No rio passou de 2.160.857 para 1.957.005 (−9,4%). Na vista aberta o custo passou de 117 para 122 chamadas com os mesmos 1.021.223 triângulos. No retorno e na margem a redução ficou abaixo de 0,2%. A memória JS após coleta, numa leitura por versão em WebGPU, aumentou cerca de 0,4 MB em 301 peças e 0,7 MB em 1.001. Essa medição não representa a memória de vídeo.

## O que a comparação verifica

Passaram os 44 testes do check, os três grupos do smoke e o ensaio de abertura, encaixe, desfazer e duas aproximações. As 18 comparações de imagem incluem seis vistas com 301 peças em cada backend e seis com 1.001 peças em WebGPU. Na pior delas, 721 de 1.024.000 pixels (0,071% arredondado para cima) variaram mais de 12 níveis em um canal de 8 bits, abaixo do limite de 0,5%. As contagens de chamadas e triângulos das seis vistas de 301 peças coincidiram entre WebGPU e WebGL2.

A página de teste registra os lotes realmente submetidos pela câmera principal, com as vagas livres incluídas na contagem de triângulos. Em separado, calcula o SHA-256 das matrizes e cores das plantas ativas, preservando duplicatas e os índices da metade fina. As 32.199 tulipas adultas no tabuleiro maior e as 10.659 no menor coincidiram entre as versões. O teste fixa câmera, iluminação, número de quadros e detalhe das árvores. Compara também as imagens para detectar recortes indevidos mesmo quando os dados das plantas coincidem.

A primeira tentativa de medir FPS encontrou a RTX 3060 sob carga externa. A repetição em 1.001 peças está em [Verdes](VERDES.md). O ganho de geometria depende de quanto do campo fica fora da vista. A divisão custa chamadas extras sobretudo no mapa aberto. Manter como opção até conferir o zoom em movimento. Ver [pendências](PENDENCIAS.md).

## Reprodução

No PowerShell, com o mesmo ambiente de navegador da [bancada Extenso](EXTENSO.md), execute os comandos separadamente.

```powershell
$env:DORF_FUNDO='1'
$env:DORF_INICIO='1'
$env:DORF_FLUXO='1'
node scripts/terracos/feno/luz.mjs
node scripts/terracos/jardins/fluxo-build.mjs --campos
node scripts/terracos/jardins/validar-fps.mjs --campos
$env:DORF_SMOKE_CAMPOS='1'
npm.cmd run smoke
node scripts/terracos/jardins/custo.mjs --campos
node scripts/terracos/jardins/custo.mjs --campos --mil
node scripts/terracos/jardins/extenso-prancha.mjs --campos
$env:GL='1'
node scripts/terracos/jardins/custo.mjs --campos
$env:GL='0'
```

A entrada é `.cache/campos/Retalhos-Campos/Jogar.html`. A prancha em `.cache/campos/Comparar.html` traz um divisor entre os quadros originais. Para a medição de FPS na RTX 3060 livre, use `node scripts/terracos/jardins/extenso.mjs 1000 ABBA --campos`. A sequência alterna controle, variante, variante e controle. Troque 1000 por 300 ou 600 para repetir nos outros tamanhos.
