# Ensaios do tabuleiro: teste de cada um antes de virar padrão · 21 de dezembro de 2026

Os ensaios de `src/render/boardClarity.ts` (PR #241, do Astra) estão na `main` desligados. Esta rodada pôs cada um sozinho no smoke inteiro, na cena inteira e nos orçamentos, mediu o custo com mais cuidado e tirou capturas antes e depois na mesma pose, para o Roger escolher o que promover. Nada foi ligado por padrão naquela rodada; a escolha dele veio no mesmo dia (abaixo).

## Como foi conferido

- **Fluxo `Ensaios`** (`.github/workflows/ensaios.yml`, PR #273): cada ensaio sozinho e a base passaram pelos três grupos do smoke (WebGPU, WebGL2 e orçamentos, com todos os temas e os modos Relevo, Terra e Entrepostos, a Maquete ao vivo e a vida dos buffers) e pelas três fatias da cena (32 casos: queda, Encostas, Paisagem viva, recarga e desfazer). Também as emendas de rio e de tulipas com água indexada e jardins. **55 de 55 jobs verdes** na primeira rodada, com o ensaio confirmado ligado em cada registro; na rodada final, com a correção abaixo e o conjunto candidato (`agua=indexada&blocos=justos`), **61 de 61**.
- **Medida própria** (WebGL2 por software, Holanda, semente 42, Zen com a Paisagem viva, 300 peças, 960 × 600): 24 quadros seguidos por vista, separando o quadro que refaz a sombra (sombra guardada, ~1 em 6) do que não refaz. O smoke pega o maior de 10 amostras espaçadas e às vezes cai num quadro sem sombra: é a medida "bimodal" já vista (61 peças com ~100 ou ~150 draw calls). Os números abaixo são as medianas de cada tipo de quadro.
- **Capturas** em 4K (1920 × 1080 com densidade 2), Alta, dia, `segue=0`, mesma semente e pose; as de identidade dos ensaios invisíveis em 1920 × 1080. Originais em 4K na pasta do projeto (`ensaios-tabuleiro/4k/`, fora do repositório).

## Defeito achado e corrigido

Com `?mesa=clara`, desligar a Maquete deixava a câmera no recuo do enquadramento: o entorno aparecia sem a moldura, de um ponto que o jogo nunca tinha desenhado, e religar a Maquete compilava um programa novo (o smoke `maquete-ao-vivo` acusou na segunda rodada do fluxo, e repetiu 4 de 4 vezes aqui; com `&enquadra=0` não acontecia). Agora, ao desligar a Maquete, a câmera volta ao enquadramento do tabuleiro como ele está naquela hora (`unframeMaquete` em `main.ts`, que chama o `frameCamera`): 0 programas novos, com e sem o ensaio. Sem `?mesa=clara` nada muda.

## Custo medido (Alta, 300 peças; sem sombra / com sombra)

| Ensaio | Mapa inteiro: draw calls | Triângulos (mapa) | De perto: draw calls | Triângulos de perto | Baixa: draw calls | Memória JS |
|---|---|---|---|---|---|---|
| base | 124 / 184 | 999 mil | 151 / 245 | 2,29 mi | 99 | 119,1 MB |
| `mesa=clara` | 124 / 185 | igual | 148 / 242 | igual | 102 (+3%) | igual |
| `jardins=vivos` | 125 / 187 | −0,7% | 151 / 246 | −1,1% | 100 | −0,8 MB |
| `blocos=justos` | 123 / 184 | −0,4% | **137 / 230** | **−5,8%** | 98 | igual |
| `blocos=faixas` | 120 / 181 | −0,3% | 138 / 232 | −6,9% | 98 | igual |
| `agua=indexada` | 124 / 185 | igual | 150 / 243 | igual | 99 | **−3,2 MB** |
| `preparo=zoom` | 121 / 182 | igual | 151 / 245 | igual | 99 | **+7,5 MB** |
| `lotes=talhoes` | 126 / 187 | igual | 153 / 247 | −9,0% | 104 (+5%) | +0,8 MB |
| `lotes=verdes` | **136 / 197 (+10%)** | igual | 152 / 245 | −9,9% | **111 (+12%)** | +2 MB |

Programas de shader e memória depois de refazer o mapa 3 vezes: iguais à base em todos.

## O que cada um faz e a recomendação

- **`agua=indexada`** (invisível): a água parada divide vértices. −3,2 MB de memória JS aqui; o Astra mediu −62% nos buffers da água. Nada mais muda. **Promover.**
- **`blocos=justos`** (invisível): caixa de recorte justa por bloco de chão e água. De perto, −9% de draw calls e −5,8% de triângulos; mapa inteiro igual. A cena (desfazer, eras, Encostas) passou com ele, e cada câmera, inclusive a da sombra, recorta com a própria caixa. **Promover.**
- **`blocos=faixas`** (invisível): o justos mais um teste por faixa. Sobre o justos dá só mais 1 ponto de triângulos de perto, com custo de CPU por caixa ainda não medido. **Esperar a medida na RTX 3060; tendência a arquivar.**
- **`mesa=clara`** (visível): areia e chapada em volta da ilha mais cinzas e frias (no Egito a ilha se destaca do deserto; na Holanda quase não muda, porque em volta é mar), nuvens mais ralas do lado da câmera, sombra da casa vazia mais leve. Na Maquete a câmera recua até mostrar a moldura inteira e a ilha fica bem menor. **Decisão de olho do Roger. Sugestão: separar o recuo da Maquete (não promover) das mudanças de tom (avaliar).**
- **`jardins=vivos`** (visível): casas secundárias mais altas, celeiro maior, lenha no lugar de galpões, borda irregular das tulipas; na Nova Inglaterra e na Capadócia a vila muda de silhueta (empenas, portais, cúpulas) e a distribuição das casas também. O ganho de triângulos é pequeno (−0,7% a −1,1%) e não decide nada. **Decisão de olho do Roger; olhar com cuidado o risco de casas "em caixa" na Capadócia.**
- **`preparo=zoom`** (invisível): reserva o outro nível de detalhe para a primeira aproximação não engasgar. Custa +7,5 MB certos; o ganho (maior intervalo de 33 para 17 ms) só foi medido pelo Astra junto com outros ensaios. **Medir sozinho na RTX 3060; se não repetir, arquivar.**
- **`lotes=talhoes`** (invisível): tulipas divididas em lotes que a câmera recorta. De perto −9% de triângulos, mas +5% de draw calls na Baixa. **Esperar a medida na RTX 3060.**
- **`lotes=verdes`** (invisível): estende os lotes aos cultivos, capim e flores. +9,7% de draw calls no mapa inteiro na Alta e +12% na Baixa, acima da regra dos 10%, por 1 ponto de triângulos a mais que os talhões. O Astra chegou à mesma conclusão. **Arquivar.**

Conselho à parte (Fable 5.2): concorda com a ordem; lembra que a RTX 3060 em 4K tende a ser limitada por pixel, então cortes de 6% a 10% de triângulos podem não aparecer no quadro; pede medida em GPU real uma chave por vez e depois o conjunto final, olhando o maior intervalo e o 1% pior.

## Imagens

`mesa-egito.jpg`, `mesa-holanda.jpg`, `mesa-maquete.jpg`, `jardins-holanda-perto.jpg`, `jardins-holanda-100.jpg`, `jardins-novainglaterra.jpg`, `jardins-capadocia.jpg`. `invisiveis-diferenca.jpg` marca em vermelho os pixels que mudam com `lotes=verdes` na Holanda: só o que anda (gente, barcos, aves, pás, fumaça). Os outros ensaios invisíveis dão a mesma mancha (0,5% a 0,7% dos pixels acima de 12 níveis, a mesma faixa da vida em movimento).

## Promovidos a padrão (21/12/2026)

O Roger escolheu ligar **`agua=indexada` e `blocos=justos`** por padrão. Os outros ficam desligados, à espera da medida na RTX 3060 ou do olho dele.

- **Só no computador.** No toque os dois continuam desligados: o celular está em pausa e os ensaios nunca foram conferidos nele. `?agua=base` e `?blocos=base` voltam ao de antes, sozinhos ou juntos; as chaves antigas (`agua=indexada`, `blocos=justos`) dão o padrão.
- **Medida do smoke na mesma `main` (89a4f03), novo × antigo:** 300 peças na Alta, de perto 234 × 244 draw calls e 3,09 × 3,22 milhões de triângulos; mapa inteiro 186 × 184 draw calls (oscilação da rodada) e 1,45 × 1,46 milhão; memória JS 106 × 109 MB; na Baixa 102 × 103 e 91 × 94 MB. Os tetos de perto baixaram junto (`BUDGET`).
- **O recorte não apaga nada:** a caixa cresce com cada vértice escrito no bloco e nunca encolhe, e a única onda que desloca o chão e a água (`rippleY`, até 0,092) cabe na folga dela (0,1). Na prática, com o mundo congelado, hora dourada e Média, a mesma vista desenhada com o recorte e sem recorte nenhum saiu idêntica pixel a pixel na Holanda e nos Alpes (Relevo), com 10 e 4 chamadas a menos. Numa segunda vista a câmera ainda não tinha assentado (as duas capturas de controle já diferiam entre si), então ela não prova nada.
- **Caminho antigo coberto:** o caso de cena `agua-e-blocos-base` roda na CI com as duas chaves, e o fluxo `Ensaios` roda o smoke e a cena inteiros com elas.

## O que ficou de fora

- Medida em GPU real (RTX 3060), que fica para a sessão no PC do Roger: uma chave por vez, depois o conjunto, em 4K, de perto e aberto.
- Levar os dois padrões ao toque quando o celular sair da pausa: aí o caminho antigo e as chaves `=base` podem sair do código.
