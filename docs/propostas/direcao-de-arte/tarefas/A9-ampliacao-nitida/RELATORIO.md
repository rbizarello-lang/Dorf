# A9 · Ampliação nítida na Média (21/12/2026)

Chave `?amplia=fsr` / `#amplia=fsr`, desligada por padrão.

## O que foi feito

- **Só a Média.** Ela não tem TRAA nem passes depois da cena que dependam do tamanho do quadro: a cena (com MSAA) e as nuvens descem para a escala, a composição vai para um alvo nesse tamanho e o FSR 1 do three (`FSR1Node`, EASU + RCAS) leva ao quadro inteiro (`post.ts`).
- **A densidade se divide entre o quadro e a cena** (`src/render/upscale.ts`, testado em `tests/upscale.ts`): o quadro fica na densidade da tela (até 2× a do nível, o limite do EASU), e a cena na do nível. Na tela 4K a 150% do Roger, a Média sai com o quadro em 3840×2160 e a cena em 1920×1080.
- **A resolução dinâmica não recompila.** O degrau do Auto muda só a escala do passe da cena, do alvo e das nuvens (`Post.setScale`). Medido: +4 programas de shader na montagem e nenhum nas trocas 100% → 60% → 80% → 100%.
- **Escala 1** (tela 1080p com a Média cheia): o EASU amostra no centro dos texels e o RCAS fica desligado (nitidez 2), e a imagem sai como sem a chave.
- **Foto e vídeo** desenham no tamanho fixo deles, sem ampliação.

## O que ficou de fora

- **A Alta sob a resolução dinâmica.** O TRAA, o GTAO, o brilho e o desfoque de miniatura medem o tamanho do quadro, e não o da cena. Levá-los para a escala é outra etapa. O TAAU (`?altamais`) do protótipo também ficou de fora, como pedia o brief.
- **O custo em placa integrada.** Esse é o critério de pronto do brief, e sem essa medida a chave não liga por padrão.

## Medida por software

Chromium do contêiner, WebGL2 por software, tela de 960×540 CSS com densidade 2, Holanda, semente 11, 30 peças, Média. Variância do laplaciano no miolo da tela, que mede quanto detalhe fino há na imagem:

| | Hoje (o navegador estica) | Com `?amplia=fsr` |
|---|---:|---:|
| Média cheia (cena em 1200×675, quadro em 1920×1080) | 136,5 | 575,9 (4,2×) |
| Degrau de 60% (cena em 720×405, quadro em 1440×810) | 49,2 | 107,1 (2,2×) |

Parte do ganho vem do RCAS, que realça as bordas. Prancha: `prancha-media-fsr.jpg`. Em cima, a Média cheia; embaixo, o degrau de 60%. À esquerda, hoje; à direita, com a chave.

## Falta

- Na RTX 3060, em 4K: o tempo de GPU da Média com e sem a chave (`#gpu&quality=medium&amplia=fsr`).
- Numa placa integrada ou num celular: se o FSR a 60% custa menos que desenhar a tela cheia.
