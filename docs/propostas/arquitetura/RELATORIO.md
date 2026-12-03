# Arquitetura dos temas: relatório

Thread "arquitetura" (03/12/2026), a pedido do Roger: estudar a arquitetura de cada tema e propor os ajustes para que corresponda à real.

- **Entrega:** [ESTUDO.md](ESTUDO.md), com 15 pranchas em `pranchas/` (as quatro eras, a vila de perto, a maravilha e o Centro de cada tema, e os marcos na galeria). Nenhum código do jogo mudou.
- **Achados principais:** a Holanda fica de enxaimel alemão da Era II em diante; a Era I e o Centro da vila são os mesmos em todos os temas (cabana de meio cilindro, castelo de torreões); os marcos são pilhas de caixas do tamanho de uma casa (a stavkirke e o pagode têm a mesma forma); o telhado de quatro águas é uma pirâmide; Chamonix usa os silos do Egito e o celeiro da Holanda.
- **Propostas:** 51 itens em quatro ondas (A, dado; B, acabamentos e telhados; C, marcos esculpidos e centros; D, implantação), todas atrás de `?arquitetura=base`.
- **Decisões do Roger:** D1 (rigor ou enfeite), D2 (parede do Brasil), D3 (Oriente: Japão ou China), D4 (eras em Chamonix), D5 (por onde começar).
- **Limites:** capturas por software (forma e cor, não desempenho); custos são estimativas; os fatos marcados [C] no estudo não foram conferidos numa fonte e precisam ser antes de virar geometria. A Guanabara espera a thread que estuda a saída dela.
- **Suposição:** sem resposta sobre o alcance, tratei "arquitetura" como casas, eras, marcos, portais, pontes, celeiros, Centro da vila e maravilha; vegetação, lavoura e bichos ficaram de fora.

## Primeira onda (03/12/2026): correções de dado e o tijolo da Holanda

Feita enquanto as decisões D1 a D5 esperam o Roger, só com o que não depende delas. `?arquitetura=base` (ou `#arquitetura=base`) volta ao desenho de antes no mesmo build (`Theme.archBefore`).

- **Holanda (H1):** o enxaimel sai. `trimStyle: 'tijolo'` (`tijoloTrim` em `lib.ts`) desenha a fachada de tijolo: cordões de arenito entre os andares e sob a empena, janela de cruzeta na frente e nos fundos, degrau de pedra, porta verde-escura. As paredes das casas de canal passam a tons de tijolo, com uma fachada de arenito de vez em quando; o celeiro (anexo) vira casa de tábua preta ou verde, como no Zaan (`tabuado`).
- **Chamonix (C1, C2):** a hospedaria troca o enxaimel por cunhais e cimalha (`caiado`), e a construção da lavoura deixa de ser o celeiro de silos redondos do Egito (`mill: 'stilt'`).
- **Brasil (B1):** saem as duas telhas verde-azuladas; a telha é só de barro.
- **Inverno (I5):** sai a parede azul-escura; entra o amarelo (o branco sumiria na neve).

![Holanda, antes e depois](pranchas/onda1-holanda.jpg)
![Chamonix, Brasil e Inverno, antes e depois](pranchas/onda1-outros.jpg)

**Custo** (mesma partida de 90 peças e mesma câmera, Alta, com e sem a chave): Holanda 587.988 → 585.492 triângulos (−0,4%), Chamonix 482.560 → 486.676 (+0,9%), Brasil e Inverno iguais; draw calls iguais nos quatro. Não rodei o `stress.mjs` de 300 peças: a mudança não cria lote nem kit novo.

**Testes:** `npm run check` passou (27 testes e build). Legibilidade: as paredes da Holanda abaixo de ΔE 12 contra o chão da vila caíram de 24% para 15%. O `npm run smoke` ficou para a CI do PR.

**Ficou de fora, de propósito:** o Oriente (depende da D3), as cores do Egito (D1) e as paredes do Brasil (D2). A cor da porta e a janela de cruzeta da Holanda são [C] no estudo: se a fonte disser outra coisa, é uma linha em `holanda.ts`.

**O que ainda incomoda na Holanda:** as casas altas continuam soltas, e a lateral cega de tijolo aparece (na casa de canal real ela encosta na vizinha). Isso é a proposta H2 (casas em fileira), da onda D.
