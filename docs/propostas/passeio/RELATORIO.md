# Passeio na altura da rua (ensaio)

Pedido do Roger em 26/12/2026: avaliar a possibilidade e o custo de um modo "street view", com limites, para entrar no mundo do Retalhos, com o visual ganhando realismo na entrada. Avaliação completa: https://claude.ai/artifact/SrZcjBH2YMGx3jjXaU1T7P.

**O que há no código, atrás de `?passeio=1`:**
- `src/render/street.ts`: descida de 2,6 s (`STREET.mix`), giro e inclinação interpolados em separado (a rotação direta deitava o horizonte), céu com nuvens, passos com colisão pela grade dos moradores (`Town.footing`).
- `src/render/streetGrass.ts`: 130 mil lâminas dobradas num ladrilho em volta da câmera; lugar, cota e cor saem do mapa do chão, sem trabalho na CPU.
- `src/ui/passeio.ts`: botão e teclas; durante o passeio nada chega à partida.
- `World.tick`: com `walk` > 0, névoa, desfoque, traço e brilho vão para os valores da rua. O alvo da câmera de mapa anda à frente de quem passeia, então nível de detalhe, sombra e vida seguem sozinhos.

**Medida por software** (Holanda, 300 peças, Alta, WebGL2, 640×360): zoom 3,2 dá 3,39 milhões de triângulos e 241 draw calls; a rua, 3,44 e 243; com relva, 3,83 e 244. Pacote: 969,8 → 972,9 KB comprimido (teto 975).

**Não conferido:** RTX 3060, WebGPU, celular, noite ajustada, os modos Relevo e Terra.

**Defeitos vistos nas capturas:** plantas e partículas grandes demais ao lado da gente (foram aumentadas para ler do alto), paredes e fundos de casa lisos, chão borrado sob os pés, fundações altas em vila de encosta, relva ausente nos temas de chão seco (a regra é o verde do mapa do chão).

Pranchas: `pranchas/descida.jpg` (do mapa à rua) e `pranchas/temas.jpg` (sete temas e a noite; as capturas dos temas são de antes do ajuste do brilho, por isso o campo dos Alpes estoura).
