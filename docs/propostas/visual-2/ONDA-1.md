# Visual, rodada 2, onda 1: imagem limpa

01/12/2026 · base `main` em `bf016ae` · itens 1.2, 1.3 e 1.4 do [plano](PLANO.md) (o 1.1, a nitidez da Alta, já está na `main`).

Três limpezas pequenas, sem efeito novo, sem malha nem draw call a mais. Cada uma tem um parâmetro que volta ao desenho de antes no mesmo build, para comparar.

- **1.2 Casas vazias só com contorno em repouso (`?lajes=base` volta).** A laje cheia era o elemento mais claro da tela à noite e sobre o papel. Agora cada casa vazia é um contorno fino com um resto de preenchimento (22%), e a laje cheia aparece em volta do fantasma, onde quem joga está olhando (`slotHex`, `slotFocus` e `slotRest` em `materials.ts`). Na mancha do encaixe fluido (Relevo e Terra) não há contorno: o véu cai a 40% em repouso. Em Chamonix à noite a luminância média da faixa de casas vazias cai de 96 para 86, e a ilha (88) passa a ser a parte mais clara; na Holanda à noite, de 93 para 84. Prancha `08-onda1-lajes.jpg`.
- **1.3 Névoa rasteira em bancos e fora da ilha (`?nevoa=base` volta).** O que cobria o mar no amanhecer e no entardecer não eram as nuvens, era a névoa rasteira (`mist` 0,8 e 0,5 nessas horas), que também punha um véu cinza sobre a ilha. Agora ela fica só nas manchas mais densas do ruído, sem o véu de fundo, e com 22% da densidade acima do pé das peças (`A.mistBanks` e `MIST_LAND` em `atmosphere.ts`). A saturação média da ilha sobe de 38 para 47 na Holanda ao amanhecer e de 33 para 40 na Guanabara ao entardecer. Prancha `09-onda1-nevoa.jpg`.
- **1.4 Teto no brilho do sol no mar (`?brilho=base` volta).** Com a câmera no zoom de jogo o reflexo do sol virava um granulado branco em meio mar no Inverno. A variação da normal da onda dentro do pixel agora entra na rugosidade do mar (`SEA_GLINT_K` e `SEA_GLINT_MAX` em `makeVoidMaterial`): de longe o reflexo se espalha e baixa, de perto quase não muda. Na faixa de mar atrás da ilha, os pixels estourados (235 ou mais) caem de 9,9% para 1,7% de dia e de 12,3% para 1,5% na hora dourada. Prancha `10-onda1-brilho.jpg`.

**Como conferi.** Alta, WebGL2 por software, `seed=11&auto=45&timescale=0.001`, a `main` contra este build: Chamonix, Holanda e Egito à noite, Holanda ao amanhecer e de dia, Guanabara ao entardecer, Inverno de dia, na hora dourada e de perto, Brasil de dia, o modo Terra (mancha) e Chamonix em `?valor`. Draw calls e triângulos iguais aos da `main`, com a variação de sempre entre duas capturas (um draw call e 0,1% dos triângulos, na Holanda). `npm run check` passa. No `npm run smoke` os casos WebGL2 passam (inclusive Alta e Ultra no `ao-vivo`); os casos WebGPU caem neste contêiner com `WebGPU Device Lost`, como na `main`, e ficam para a CI.

**Ressalvas.**
- Tudo em renderização por software. O brilho do mar é o item que mais depende de GPU de verdade: vale olhar o Inverno de dia na Alta e girar a câmera. Se ficar fosco demais, baixar `SEA_GLINT_K` (12); se ainda granular, subir o `SEA_GLINT_K` ou o teto `SEA_GLINT_MAX` (0,14).
- No toque não há ponteiro parado: a laje cheia aparece em volta da casa tocada (onde o fantasma está) e some quando a peça cai.
- De dia, sobre a areia e a chapada, o contorno é a mesma sombra da D57, só que em fio. Se parecer fraco no Egito ou no Brasil, o piso do fio é `SLOT_LINE_MIN` (0,3) e o ganho é `SLOT_LINE_GAIN` (1,25).
- A névoa do amanhecer segue com a mesma força (`mist` 0,8); só mudou onde ela fica. A cor do amanhecer é o item 4.2.

**Próximo.** Onda 2: o item 2.1 (chão de vila mais claro e telhados com uma cor dominante nos dados dos temas, menos a Holanda) e o 2.3 (mata como mancha escura). O 2.2 (lavoura em retalhos) espera o PR #140.
