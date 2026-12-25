# Uma bandeira para cada época

Pedido do Roger em 25/12/2026: melhorar a qualidade visual das bandeiras. Até aqui o jogo inteiro usava o mesmo triângulo liso de cor, com outra tinta em cada tema.

## O que cada tema hasteia

| Tema | Pano | De onde vem |
|---|---|---|
| Holanda | três faixas, laranja, branca e azul | a Prinsenvlag do século XVII |
| Egito | duas fitas compridas por mastro | os mastros com fitas à frente dos pilonos |
| Oriente | nobori, pano em pé preso no alto e no lado, com disco e barras | os estandartes de loja e de santuário do Edo |
| Brasil | a bandeira do Divino, pomba branca sobre vermelho e fitas | a festa do Divino |
| Inverno | cruz nórdica branca com a ponta em rabo de andorinha | os estandartes nórdicos |
| Alpes | quadrada, cruz branca | a bandeira suíça |
| Provença | palas de ouro e vermelho | as armas da Provença |
| Nova Inglaterra | listras com o canto azul e uma estrela grande | a bandeira do começo da república, simplificada para ler de longe |
| Capadócia | lábaro com cruz e três línguas na ponta | os estandartes bizantinos |

O pano tem dobras e onda própria, com sombra de verdade nelas, e aparece no Centro, no telhado alto dos Alpes na última era, na maravilha (também no viaduto dos Alpes e na Muralha do Oriente, com o pano parado), nos barcos e nas festas. Na Holanda, no Inverno e na Provença, os telhados levam grimpa (o cata-vento de ferro) em vez de flâmula; no Egito, no Oriente, no Brasil, na Nova Inglaterra e na Capadócia, casa comum não leva nada, porque ali a flâmula no telhado seria de outro lugar. Só os Alpes mantêm o pano na cumeeira.

Os **marcadores de missão** da tela (os galhardetes com ícone e contagem) ganharam o mesmo desenho: ponteira dourada, mastro de madeira, pano com dobras e filete claro. Tamanho, cor por terreno e texto são os de antes.

## Como funciona

- `Theme.flag` (corte, cores e o que vai no telhado) é dado do tema; os cortes estão em `src/render/kits/bandeiras.ts`.
- **A cor da casa de quem joga** continua a tomar o campo da bandeira. Se ela esconderia o desenho (carmim nas palas da Provença, açafrão na cruz da Capadócia), o desenho passa para a cor do campo de antes, linho, ouro ou azul escuro, a que melhor se separa do campo e do resto do desenho (`dress`, em `src/ui/banner.ts`).
- O campo e o desenho são cortados nas mesmas linhas de dobra: o desenho nunca afunda no pano, de nenhum lado, também ao tremular.
- Só aparência: pontuação, sorteio, replay e partidas salvas não mudam. A regra das bandeiras (`Rules.flags`) é outro assunto e segue desligada.
- `?bandeiras=base` volta ao triângulo liso no tabuleiro.

## Conferência

- `tests/bandeiras.ts`: todo tema tem um pano só seu, os nove são diferentes, o pano não abre buraco ao tremular, o desenho fica à frente do campo nas duas faces (nas medidas e dobras do mastro, do telhado de perto e de longe e do barco) e nenhuma cor da casa o apaga, nem as oito do menu nem as que o caderno de campo libera.
- Pranchas: [os nove temas](pranchas/nove-temas.jpg), [antes e depois](pranchas/antes-depois.jpg) e [os marcadores](pranchas/marcadores.jpg).
- Custo (Holanda, 61 peças, Alta, WebGL2 por software): 104 chamadas de desenho com e sem a mudança, 210 mil triângulos contra 211 mil (a diferença é a gente que anda). As casas passam de 288,1 para 289,4 triângulos em média, dentro do teto de 289,7 de `tests/house-lod.ts`. Nada medido na RTX 3060: a linha `bandeiras=base` está no roteiro.
