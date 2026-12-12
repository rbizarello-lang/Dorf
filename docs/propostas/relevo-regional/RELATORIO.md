# Atlas de encostas

Em Relevo e Terra contínua, `?magra=regional` acrescenta escarpas, lavouras em curva de nível e vilas em duas cotas à peça rasa do PR #236.
A semente orienta a variação de cada peça. As encostas externas desaparecem quando chega a vizinha.
A espessura, as regras de encaixe, a pontuação e os dados da partida continuam iguais.
O perfil é opcional. Para comparar, troque `regional` por `rasa` e mantenha o restante do endereço.

## O que observar

| Prancha | Leitura da cena |
|---|---|
| [Escarpas](escarpas.jpg) | Na Capadócia, veja o corte claro sob as casas com cúpula. No Egito, observe a face à esquerda das palmeiras. Em Chamonix, as fraturas são mais discretas na sombra dos pinheiros. |
| [Terraços agrícolas](cultivos.jpg) | As fileiras de lavanda e de vinha em taça acompanham a inclinação da parcela. A cor das pedras varia ao longo das muretas. O broto de lavanda cresce no mesmo chão. |
| [Vilas](vilas.jpg) | As casas de Chamonix e da Provença se repartem em faixas de lotes, com a cota interna mais alta. Observe as fundações e os caminhos entre as casas. |

As pranchas mostram a peça rasa à esquerda e a variação regional à direita. São capturas de partidas em qualidade Alta, com a mesma semente e câmera. O corte de rocha é parte do próprio terreno, com variação de posição, tom e inclinação nas linhas da malha existente. Os diques da Holanda conservam o perfil baixo. As peças com rio ou ferrovia conservam a geometria anterior.

Para abrir os mesmos exemplos, acrescente ao endereço do jogo uma das consultas abaixo.

- **Capadócia** `?mode=terra&theme=capadocia&seed=4&auto=36&at=1,4&zoom=4.3&yaw=0.25&quality=high&viva=1&segue=0&magra=regional`
- **Provença** `?mode=terra&theme=provenca&seed=17&auto=39&at=-1,5&zoom=4&yaw=0.4&quality=high&viva=1&segue=0&magra=regional`
- **Chamonix** `?mode=terra&theme=chamonix&seed=11&auto=38&at=2,-1&zoom=4.5&yaw=0.3&quality=high&viva=1&segue=0&magra=regional`

## Custo no mapa de 300 jogadas

A comparação usa `RUNS=300:high` e `EXTRA=&mode=terra&theme=...&magra=...&viva=1&segue=0` no teste de carga, com a semente 42. A peça inicial leva a contagem a 301. O navegador usou renderização por software. A tabela compara volume de desenho.

| Tema | Triângulos, rasa → regional | Variação | Chamadas de desenho | Instâncias |
|---|---:|---:|---:|---:|
| Provença | 1.412.000 → 1.523.000 | +7,9% | 118 → 118 | 39.951 → 40.475 |
| Chamonix | 1.308.000 → 1.369.000 | +4,7% | 118 → 115 | 59.819 → 59.739 |

O primeiro ensaio da Provença chegou a 1.577.000 triângulos, +11,7%. As touceiras sobrepostas desperdiçavam geometria. O espaçamento mínimo ao longo da curva passou a 0,071 unidade. O sorteio permite terraços em 40% das peças candidatas antes dos filtros de cultura e área. Isso preserva mais campos corridos e mantém o custo abaixo do limite de 10% nas duas amostras.

## Conferência e limites

Em 12/12/2026, o teste local usou uma RTX 3060 e Chrome em perfil isolado. A inspeção cobriu os nove temas de dia, Chamonix na hora dourada e Provença à noite em qualidade Média. Nas capturas WebGPU de perto, o campo de lavanda passou de 429.659 para 432.077 triângulos, com 117 chamadas nas duas vistas. O enquadramento dos chalés passou de 314.048 para 314.753 triângulos e de 102 para 101 chamadas. São amostras por vista, sem conclusão sobre FPS.

- O teste de terreno verifica determinismo da vila, cotas nas divisas, retirada da escarpa, ausência de alteração na água e na ferrovia, campo comum e brotos que florescem.
- `npm run scene -- regional` compara construção incremental, reconstrução e recarga em três mapas. Na Provença, o roteiro de 26 jogadas também aceita a primeira carta da era e confere que desfazer retirou exatamente uma peça antes de jogá-la de novo.
- A leitura mais clara é a dos patamares da lavanda e dos cortes de tufo. Na vista afastada, as duas cotas das casas ficam menos perceptíveis, especialmente sob telhados contíguos. A câmera baixa e a luz lateral ajudam.
- A avaliação visual é interna. Ainda falta testar com jogadores se as diferenças ajudam a reconhecer o tema e se preservam a leitura dos encaixes. A versão para celular segue pausada.
