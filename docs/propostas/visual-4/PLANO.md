# Visual 4: avaliação do plano visual e plano novo

21/12/2026. Pedido do Roger: avaliar o plano visual em andamento, com liberdade para refazer pontos e trocar de método, com dois focos: a melhor imagem possível sem pesar no computador dele (RTX 3060, monitor 4K a 150%) e um jogo mais bonito e polido.

## O que a avaliação encontrou

Os planos anteriores (direção de arte, rodadas 1 a 3, luz, vegetação, arquitetura) foram bem executados **de perto**. O que faltava estava em outro lugar: na distância em que se joga, com a ilha inteira na tela.

| # | Achado | Situação |
|---|---|---|
| 1 | De perto o jogo é rico; na vista de jogo as árvores viravam octaedros, e flores, enfeites e gente sumiam. Os limites foram medidos em 1080p e valiam também em 4K, com o dobro de pixels por copa | feito nesta leva |
| 2 | O custo da Alta em 4K é por pixel, não por triângulo: a placa tinha folga de geometria e estava presa nos passes de tela cheia | feito nesta leva |
| 3 | Nuvens com furos recortados e chuvisco, em todos os temas | feito nesta leva |
| 4 | Fachadas em contraluz quase pretas e janelas amarelas ao meio-dia | feito nesta leva |
| 5 | Serras das peças como barracas de três cones | feito nesta leva |
| 6 | Borda das peças em dentes triangulares; peças de água com a parede preta | feito nesta leva |
| 7 | Chão da vila vazio entre as casas (bege liso) na vista de jogo | leva 2 |
| 8 | Pilha de peças do canto com listras retas, sem a falésia nova | leva 2 |
| 9 | Brasil e Egito: prado, campo, mesa e entorno no mesmo amarelo; a ilha não se separa do fundo | leva 2 |
| 10 | Telhados quase pretos de longe no Oriente, no Inverno e na Nova Inglaterra | leva 2 |
| 11 | Traço grosso demais nas casas miúdas da vista de jogo | leva 2 |

## O que muda no método

1. **Julgar primeiro na vista de jogo**, depois de perto. Toda prancha desta frente é do mapa inteiro.
2. **Gastar triângulo e poupar pixel** na placa forte. O orçamento do smoke continua o mesmo para as outras placas.
3. **Uma chave de volta por mudança**, com o antes e o depois no mesmo build.

## Leva 2, na ordem

1. **Chão da vila:** calçamento por tema legível de longe, quintais e hortas entre as casas. O protótipo `?calcada` já existe e some a 18 de distância: rever o limite.
2. **Paleta de Brasil e Egito e telhados escuros:** separar ilha, mesa e entorno por valor, conferindo com `?valor`.
3. **Pilha do canto** com a falésia das peças.
4. **Traço** com a cor do objeto (`P.inkTint`) nas casas pequenas.
5. **Pessoas, marcos e segredos:** conferir tamanho e leitura na vista de jogo. O refino de forma no Blender dos três kits do pedido 4 continua com o Astra; aqui só entram luz, escala e distância.

## Depende da RTX 3060

A sessão do `docs/propostas/otimizacao/ROTEIRO-RTX.md`, com mais uma comparação em 4K na Alta: o padrão contra `#taau=0` e contra `#longe=base`. Se sobrar tempo de quadro, o orçamento da cena sobe de 1440p (`PIXELS.high`).
