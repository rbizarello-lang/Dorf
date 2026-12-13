# Atlas de encostas

O perfil opcional `?magra=regional` parte da peça rasa do PR #236 em Relevo e Terra contínua. A revisão preserva os cultivos e concentra o desnível novo nas ruas de Provença e Chamonix. A espessura da base, as regras, a pontuação e o formato das partidas continuam iguais. A versão para celular segue em pausa.

## O que observar

- [Vilas](vilas.jpg). À esquerda está a peça rasa e à direita, a regional. A câmera, a semente e as jogadas são iguais em cada par. Na Provença, compare as fachadas em volta da praça. Em Chamonix, siga a subida do jardim até a igreja.
- [Lavanda contínua](cultivos.jpg). Duas vistas do mesmo campo preservado. As fileiras de lavanda usam o alinhamento do mapa. O desenho das vinhas volta ao campo que ocupa os setores disponíveis. Os terraços agrícolas do primeiro ensaio foram retirados.
- [Escarpas](escarpas.jpg). A pedra aparece nas bordas externas livres e recua quando chega a vizinha. As cenas de granito, tufo, mata e barranco do Nilo mantêm o desenho da primeira proposta.

O desnível acompanha a inclinação dos cantos da peça. Quando a peça é plana, o lado mais povoado tem preferência. As casas do lado alto ficam mais afastadas da descida junto à borda. As fachadas variam menos de escala e os lotes estreitos deixam de receber galpões em miniatura. O efeito só entra nas peças secas de vila sem plantação, rio, trilho ou núcleo reservado. A escarpa ainda pode aparecer em uma borda livre sem lavoura numa peça mista.

## Cenas reproduzíveis

Acrescente uma das consultas ao endereço do jogo. Para comparar com a peça rasa, troque o último valor por `rasa`.

| Cena | Consulta |
|---|---|
| Provença | `?mode=terra&theme=provenca&seed=17&auto=39&at=-1,-2&zoom=4.8&yaw=0.6&quality=high&viva=1&segue=0&magra=regional` |
| Chamonix | `?mode=terra&theme=chamonix&seed=11&auto=38&at=2,-1&zoom=3.75&yaw=1.65&quality=high&viva=1&segue=0&magra=regional` |
| Lavanda | `?mode=terra&theme=provenca&seed=26&auto=39&at=-1,-2&zoom=5.9&yaw=0.5&quality=high&viva=1&segue=0&magra=regional` |
| Capadócia | `?mode=terra&theme=capadocia&seed=4&auto=36&at=1,4&zoom=4.3&yaw=0.25&quality=high&viva=1&segue=0&magra=regional` |

## Custo de desenho

Comparação entre os perfis rasa e regional com `RUNS=300:high`, semente 42, `mode=terra`, `viva=1` e `segue=0`. São 301 peças contando a inicial. O teste de carga usa renderização por software. Os totais arredondados de triângulos medem a quantidade de geometria e não permitem inferir FPS.

| Tema | Triângulos | Variação | Chamadas | Instâncias |
|---|---:|---:|---:|---:|
| Provença | 1.412.000 → 1.365.000 | −3,3% | 118 → 118 | 39.951 → 39.879 |
| Chamonix | 1.308.000 → 1.298.000 | −0,8% | 118 → 115 | 59.819 → 59.789 |

## Como detectar regressões

- `npm test -- terrain` compara malha, pintura, atributos de terreno e decoração dos dois perfis em sete casos agrícolas. Inclui vinha junto à vila, diferentes culturas vizinhas e os quatro estágios da lavanda. Na vila, confere as divisas, a proporção das casas e o desnível sob os lotes.
- `node scripts/river-seams.mjs --tulipas` confere a continuidade das faixas da Holanda e a reprodução das jogadas.
- `npm run scene -- regional` compara a construção incremental, a reconstrução e a recarga em três mapas. O roteiro da Provença também desfaz e repete uma jogada.
- Na inspeção do jogo em 12/12/2026, as seis peças contíguas da lavanda da semente 26 mantiveram a mesma malha, cores e posições das plantas nos dois perfis. Nos dois locais anteriores da semente 17, as posições das 90 instâncias de lavanda e das 126 de vinha também coincidiram. A malha completa da peça mista da vinha difere na costa livre.
- A avaliação visual é interna. A leitura das vilas ainda depende do ângulo e da distância. A versão padrão continua na peça rasa até nova avaliação.
