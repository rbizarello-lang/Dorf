# Efeitos de chão e de tempo

Pedido do Roger (28/12/2026): avaliar barro, movimento na neve, poeira de terra e de areia, tempestade de areia, tempestade e as folhas das
árvores no chão no outono. A avaliação está em https://claude.ai/artifact/3bm6mbr5KassYMdqa2WVUC. Em 29/12 ele escolheu, no cartão, "Tudo,
começando pelo chão": três PRs, na ordem folhas, barro e poeira; rastros na neve e na areia; tempestades.

## Etapa 1: o chão que reage (`?solo=base` volta)

| O que era | O que passou a ser |
|---|---|
| Mata de outono com chão pardo e liso (Nova Inglaterra) ou verde de verão (Holanda) | Folhas caídas na cor das copas (`SeasonLook.fallen`): densas na mata, ralas no prado, uma a uma de perto e em média de longe; algumas soltas correm na rajada. Entram com a estação e ficam por baixo da neve. No Brasil, ralas, na Estiagem e na Seca |
| Poça da chuva como placa clara, de beira dura, com um filete branco do sol | Barro: beira mole e marrom, água só no meio, primeiro no sulco das rodas; o brilho sai do rasante. Só nas vias de terra e de areia; na via calçada, pedra molhada sem barro |
| Poeira da roda na cor da fumaça, também no calçamento, e de volta com o chão ainda molhado | Poeira na cor da via, um pouco mais clara, levada pelo vento; nenhuma no calçamento, no trilho nem no chão molhado ou coberto pela frente. Na trilha nevada do Inverno continua a neve solta, branca, e a chuva não faz barro nela |

Sem malha, passe ou draw call novos: folhas e barro são contas do material do chão, e as das folhas só rodam no tema e na estação que as têm.

### Armadilhas

- O barro não pode ser liso no material: com a beira mole, a rugosidade intermediária pegava o sol num contorno branco em volta da poça. Ele fica
  fosco e o brilho vem do céu, somado à parte (`shine`).
- A margem da via tem peso de terreno pela metade; a poça precisa sumir antes dela, senão termina na reta do triângulo.
- Pó na cor exata da via some contra ela: ele é 30% mais claro.

### Pranchas

- `folhas.jpg`, `barro-e-poeira.jpg`: antes (`?solo=base`) e depois, mesma semente e mesma câmera, por software.
- `nove-temas-seco.jpg`: os nove temas a seco, antes e depois, para conferir que o chão dos outros não mudou.

### Falta

Medir na RTX 3060, quando o Roger quiser: o custo das folhas de perto na Nova Inglaterra, e o ritmo das folhas soltas na rajada, que por software
só se julga parado.
