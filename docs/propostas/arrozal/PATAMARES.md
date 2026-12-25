# Arrozal em patamares nas encostas

Pedido do Roger em 25/12/2026. Ele não era contra desníveis, e sim contra a qualidade dos de antes; quer o arrozal plano e, na montanha, patamares bem feitos e detalhados, os dois convivendo.

## O que muda

- **O campo plano continua** como está desde o #207, em toda peça de arroz de encosta fraca.
- **Na encosta forte, o campo vira degraus em curva de nível.** O piso de cada degrau é plano, com a lâmina de água e as mudas (ou o arroz maduro); a beira tem taipa clara, e o barranco é de terra com capim, num tom por degrau. Tufos de capim crescem na taipa e no barranco, e a água verte de um degrau ao outro.
- **As curvas atravessam as peças.** Dois arrozais vizinhos têm os mesmos degraus na divisa, também quando um está alagado e o outro maduro.
- Os degraus somem com suavidade junto do rio, da estrada e dos outros terrenos, e nascem aos poucos da margem do campo.
- **Só em campo largo:** três ou mais bordas de arroz seguidas na peça, ou duas que continuam em duas ou mais da vizinha. Num retalho menor o barranco saía sozinho e lia como um caco no chão; ali vale o campo plano.

O que era ruim nos patamares de antes: cada parcela subia sozinha, numa laje com beiral que desenhava a forma da peça, com vão entre os talhões. Aqui não há parcela nem pedestal: é o próprio chão da encosta que se recorta.

## Como funciona

- `Theme.paddyFields.steps` é dado do tema. O recorte é o mesmo dos arrimos da vila (`villageTerraces.ts`), com outra forma (`PADDY_SHAPE`): degrau de 0,06, piso até 60% da subida, barranco e taipa no resto.
- Dentro da peça a força sai da inclinação do chão. Na divisa sai só das cotas do meio das peças que se tocam (`stepSeams`), então não depende da ordem das jogadas. O campo largo também sai só das bordas das duas peças que se tocam.
- Só aparência: regra, pontuação, sorteio e partidas salvas não mudam. Nada de draw call novo.
- `?arrozal=plano` volta ao campo sem patamares; `window.__patamar(i, zoom)` leva a câmera à i-ésima encosta de arroz.

## Conferência

- `tests/arrozal-steps.ts`: partidas de Clássico, Zen, Relevo e Terra. De 366 peças de arroz, 107 têm degraus. Em 13 mil pontos de divisa a emenda abre no máximo 0,002 (a peça tem 2 de ponta a ponta); 14 pontos em quinas do Relevo já não casavam antes e ficam de fora dessa conta. Dos 19,1 mil pés de arroz nas peças em patamares, 14 caem no barranco (0,1%). Nenhum degrau fica fora de campo largo; o arroz fica sobre o campo pintado (85 de 19,3 mil pés na margem ficam fora) e a malha não abre entre os setores da peça.
- Custo (Oriente, 70 peças, Alta, WebGL2 por software): 122 chamadas de desenho com e sem; 357 mil triângulos nos dois. Nada medido na RTX 3060: a linha `arrozal=plano` está no roteiro.
- Montar a peça com degraus leva cerca de 8 ms contra 5 ms sem eles (medida grosseira em Node, média de 106 peças).
- `?arrozal=plano` não é ponto a ponto o campo de antes: na faixa estreita da margem do talhão, a taipa do plano some um pouco mais cedo.
- Já existia e fica para depois: a faixa azul em volta do lago numa peça de arroz.
- Pranchas: [antes e depois](patamares-antes-depois.jpg) e [de perto](patamares-perto.jpg).
