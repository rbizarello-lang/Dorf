# O cachorro

Pedido do Roger em 31/12/2026, com uma captura do passeio na Provença: "cachorro? não esta bom, nem a aparência, nem os movimentos". Vale no tabuleiro e no passeio, nos nove temas, para o cão de quintal e o do rebanho.

## O que se via antes

- Ele não andava: girava no lugar, o corpo inteiro, até uns 60 graus para cada lado, com as quatro pernas duras. Nunca sentava nem abanava o rabo.
- Corpo de barril, focinho de bezerro, orelha chapada, faixa branca reta no meio do corpo.
- As patas brancas terminavam em bolinhas da cor do pelo.
- Era grande demais para a porta ao lado dele.

## O que mudou

- **Movimento** (`src/render/paws.ts`). Esqueleto próprio: a pata que apoia fica parada no chão e o resto da perna dobra para acompanhar o corpo. Devagar ele anda uma pata por vez; depressa, trota em diagonal. Senta, levanta, baixa o focinho para farejar, vira a cabeça e abana o rabo.
- **O dia dele** (`src/render/kennel.ts`). Fica sentado à porta, levanta, dá uma volta curta por chão livre, fareja, volta e senta. Olha e abana o rabo para quem passa e para quem joga no passeio. Se a linha reta até a porta não é livre, volta pelos pontos por onde veio. O do rebanho senta quando o rebanho para e já está de pé quando a marcha recomeça.
- **Forma** (`src/render/kits/cao.ts`). Peito fundo, ventre recolhido, coxa, jarrete, dedos e unhas, focinho com trufa e boca, coleira. Uma receita só dá seis raças: pastor (Holanda, Provença, Nova Inglaterra), boiadeiro (Alpes), mastim de máscara escura (Capadócia), spitz de rabo enrolado (Inverno, Oriente), galgo de orelha em pé (Egito) e caramelo (Brasil).

Nada disso entra no save nem muda regra ou quantos cães há.

## Como foi conferido

- `tests/cachorro.ts`, nas seis raças e nos quatro níveis: nenhuma pata afunda mais que 0,4 milésimo (o cão tem 45), no andar há sempre duas firmes no chão, sentado a garupa desce e as patas ficam, o focinho chega ao chão, a pele da rua não rasga, e em 5 minutos de vida de doze cães nenhum pisa onde não pode.
- Smoke: `buffers-de-vertice`, `passeio` (WebGPU) e `passeio-webgl` passam, com 0 programas novos na descida.
- Capturas no jogo e bancada lado a lado com a `main` (653d1df), em `pranchas/`.
- Custo: 16,4 KB crus e 6,7 comprimidos; o teto do pacote subiu para 3.413 e 1.183. Na rua o cão tem até 15 mil triângulos (12 mil antes); no mapa, dentro dos tetos de sempre.

## O que ficou de fora

- Os outros quadrúpedes (vaca, ovelha, cabra, cavalo, jumento, mula, búfalo, camelo, lhama, cervo, rena, raposa e lobo-guará) ainda andam com a perna dura, que gira inteira. O esqueleto do cachorro serve de base para eles.
- Nada foi medido em placa de vídeo.
