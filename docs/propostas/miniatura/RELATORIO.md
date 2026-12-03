# Mundo em miniatura: estudo (02/12/2026)

Pedido do Roger: estudar elementos gráficos e efeitos que deem ao cenário o aspecto de mundo em miniatura, mantendo os ganhos das rodadas anteriores, e mostrar em prints. Capturas e medidas sobre a `main` em `1152bd9` (com a D60); o PR sai sobre a `a3d6bf2` (#159, os segredos esculpidos), com o `check` e o smoke refeitos nela. Tudo fica atrás de `?miniatura` (ou `#miniatura`): sem a chave o jogo sai como sai hoje. Capturas no Chromium sem GPU (SwiftShader, WebGL2, 1440×860, Alta, semente 11 com 45 peças).

## 1. Conclusão

O jogo já tinha quase todos os **efeitos de lente** de uma foto de maquete (luz de diorama, desfoque de miniatura, vinheta, saturação, oclusão de contato). O que faltava era o **contexto físico**: nada na imagem dizia ao olho de que tamanho a ilha é. O mar ia até o horizonte, como numa paisagem de verdade.

A parte que mais muda a leitura é, de longe, a **base de maquete**: o mar (ou a areia) vira um disco preso numa moldura de madeira, pousada numa bancada, com um pincel, potes de tinta e um lápis ao lado. Um pincel do comprimento de três peças resolve a escala num relance. O resto (foco, tinta, lente) reforça.

## 2. O que o estudo acrescenta

Cada parte liga sozinha: `?miniatura=base.foco` liga só as duas. `?miniatura` sem valor liga `base`, `foco` e `tinta`.

| Parte | O que é | Por que dá miniatura | Custo | Recomendação |
|---|---|---|---|---|
| `base` | Moldura de madeira em volta do entorno, bancada de tábuas, pincel com a ponta na cor da lavoura do tema, três potes de tinta nas cores do tema, lápis, plaqueta de latão com o nome da paisagem e uma joaninha do tamanho de uma casa que anda pela mesa. A moldura envolve as casas vazias da fronteira e cresce com a ilha. Sem nuvens (a ilha está sobre uma mesa). | Objetos de tamanho conhecido ao lado da ilha; a borda cortada do mar; a sombra da moldura na mesa. | +5 draw calls, +5 mil triângulos (2,3% a 3,6% por tema) | **Adotar**, como opção de Aa ("Maquete") ou como padrão do zoom aberto e do modo foto |
| `foco` | O desfoque de miniatura passa a medir a **profundidade**: nítido no plano para onde a câmera olha, borrado para a frente e para o fundo. Hoje é uma faixa fixa da tela. A Média ganha a faixa de sempre, com metade das amostras. | É o que uma lente macro faz: de perto o fundo derrete. A casa alta no plano do foco fica nítida inteira; a mesa, lá atrás, borra. | o mesmo passe de hoje (1 leitura de profundidade a mais); na Média, um passe de meia resolução com 8 amostras | **Adotar na Alta e no Ultra**; a Média, só depois de medir em GPU real |
| `tinta` | Saturação ×1,1, vinheta de 0,22 para 0,32, bruma a 35% e a pincelada das copas, paredes e lavouras 1,9× mais marcada. | Maquete pintada tem cor mais cheia que a paisagem; entre o olho e a maquete não há quilômetros de ar. | zero | **Adotar junto com a base** (sem a mesa, a bruma menor muda pouco) |
| `lente` | Lente de 30° no lugar da de 40°; a câmera recua para enquadrar o mesmo chão. | Foto de maquete é tirada de longe com lente fechada: a perspectiva achata. | zero | **Opção, não padrão**: tira um pouco da profundidade que a lente de 40° deu na D58 |
| `inclinado` | Plano de foco inclinado na diagonal (lente basculada). Na Alta e no Ultra entra pelo foco macro; no Cinema, pela profundidade de campo. | É o tilt-shift de verdade: a faixa nítida corre em diagonal. | zero | **Só no modo foto e no Cinema**: jogando, metade da ilha fica fora de foco |

## 3. Os cinco itens da pesquisa do Astra

| Item da pesquisa | Onde ficou |
|---|---|
| Base ou borda de diorama desenhada por código | `base` |
| Lente de maquete entre 28° e 32°, padrão em 40° | `lente` (30°) |
| Desfoque de bordas mais leve para a Média | dentro de `foco` (`postOptions.mediumTilt`, 8 amostras) |
| Textura leve de feito à mão | já existia (a pincelada de `brushTex` nas copas, paredes e lavouras); `tinta` a aumenta por um uniforme novo, `U.handmade` |
| Foco inclinado na diagonal, só no Cinema | `inclinado` (vale também na Alta e no Ultra, para dar para ver sem o Cinema) |

A pesquisa pedia um PR por item. Como é um estudo, ficou um PR só em rascunho, com uma parte por valor da chave: as partes não dependem umas das outras, então separar em PRs depois da escolha do Roger é mecânico. Nenhuma biblioteca nem skill nova entrou.

## 4. Pranchas

- `01-holanda.jpg` a `07-chamonix.jpg`: por tema, antes e depois no enquadramento de jogo e, embaixo, a vista de maquete (zoom aberto, câmera baixa).
- `08-mesa.jpg`: de perto, os potes, o pincel, o lápis, a joaninha e a plaqueta.
- `09-partes.jpg`: cada parte sozinha na Holanda (base, foco, tinta) e as duas opcionais (lente, inclinado).
- `10-perto.jpg`: a vila de perto, antes e depois (o foco macro).
- `11-horas.jpg`: hora dourada no Brasil e noite no Oriente, antes e depois, e a maquete do Inverno à noite.
- `12-media-cinema.jpg`: a Média antes e depois e o foco inclinado no Cinema.

## 5. Custo e o que não muda

- Com a chave, no enquadramento de jogo: +5 draw calls e +5 mil triângulos em todos os temas, 2,3% a 3,6% (Oriente, o mais pesado, 216,2 → 221,2 mil; Holanda 170,4 → 175,4 mil; Chamonix, o mais leve, 140,6 → 145,6 mil). O teto combinado é 10%. Na Média a faixa leve soma 2 passes (67 → 74 draw calls com a base).
- Sem a chave: ver a seção 7 (comparação pixel a pixel com a `main`).
- A base não cria malha nem material quando a chave não está na URL.

## 6. Arquivos de outras frentes

O Astra está em `materials.ts`, `atmosphere.ts`, `nightLight.ts`, `post.ts` e `holanda.ts`. O estudo tocou dois deles, o mínimo:

- `post.ts`: os uniformes `P.macro*` e `P.slant`, um bloco dentro de `tiltShift` (o foco pela profundidade), o número de amostras como parâmetro e a distância do foco do Cinema passando por `slanted()`. Os três entram por `postOptions`, que vale na montagem do pós: sem a chave o grafo de nós é o mesmo da `main`, sem leitura de profundidade nem conta a mais.
- `materials.ts`: o uniforme `U.handmade` multiplicando a pincelada em três linhas. Sem a chave vale 1: a conta dá o mesmo número, com um uniforme a mais no shader.

O resto está em `src/render/maquete.ts` (novo), `world.ts`, `cameraRig.ts` e `main.ts`. Se o Astra mexer em `tiltShift` ou na pincelada, o conflito é de poucas linhas.

## 7. Conferências

- `npm run check`: typecheck, knip, 27 testes e build, tudo passou.
- **Sem a chave, contra a `main`** (`QUALITY=high npm run compare`, referência gravada num build da `main` em `1152bd9`): 0,000% de pixels diferentes e média 0,000 nas seis vistas (vale de dia, Egito ao entardecer, noite, zoom aberto, rio de perto, vila de perto).
- `node scripts/smoke.mjs miniatura`: os dois casos WebGL2 passam (`miniatura-webgl`, com as cinco partes na Alta, e `miniatura-media-webgl`). O caso WebGPU (`miniatura`, pelo `#hash`) cai neste contêiner com `Instance dropped in popErrorScope`, como os casos WebGPU da própria `main` (`guanabara` cai igual): quem o confere é a CI.
- `node scripts/smoke.mjs buffers-de-vertice` (os orçamentos, sem a chave): passou, 53 programas de shader (teto 61), 150 draw calls (teto 160).
- As duas capturas do Cinema saíram em 960×574 (em 1440×860 o SwiftShader não termina de abrir o Cinema em 30 s).

## 8. O que conferir em GPU real

1. **Vetor de movimento da moldura** enquanto a base cresce (pôr uma peça na fronteira com o TRAA ligado): o raio de agora e o do quadro anterior vão para o shader, como o #163 pede, mas só a GPU real mostra se sobra rastro.
2. **O desfoque do primeiro plano de perto** (`zoom` menor que 8): são 16 amostras em meia resolução com raio maior que o de hoje; em 4K pode aparecer o padrão das amostras.
3. **A Média com a faixa**: o custo do passe a mais numa placa integrada.
4. **A profundidade de campo do Cinema com o foco inclinado**: no SwiftShader a diferença é pequena; a distância do foco passa a variar pela tela dentro do nó do three.
5. **O brilho do verniz** na moldura e na mesa com o sol baixo.

## 9. Ideias que ficaram no papel

- **Cadência de stop-motion**: gente, bichos, barcos e trens andando a 12 passos por segundo, como brinquedo de corda. Não aparece em print; é uma tarde de trabalho em `life.ts`.
- **Luminária de bancada à noite**: uma poça de luz morna sobre a mesa no lugar do luar.
- **A pilha de peças sobre a bancada**, no lugar do cartão do HUD.
- **Mar de resina**: brilho de verniz e ondas mais paradas com a base ligada.
- **Poeira no ar** em bolas de desfoque perto da lente (precisa do mesmo cuidado com o vetor de movimento).
- **Câmera que enquadra a base inteira** na tecla `C` com a maquete ligada (hoje ela mira a ilha).

## 10. A opção "Maquete" em Aa (02/12/2026)

O Roger aprovou o estudo (PR #164, na `main`) e escolheu como a base entra no jogo: uma opção **"Maquete" em Aa, desligada por padrão**. Quem liga joga sobre a bancada, com a base, o foco e a tinta; quem não liga não vê diferença nenhuma. A lente de 30° e o foco inclinado seguem só na chave.

![A opção em Aa: desligada, ligada na Alta, na Média, na Baixa, no Egito e o diálogo](13-opcao-aa.jpg)

- **Guardada** em `retalhos.maquete` (só `'1'` liga), junto das outras opções de Aa; entra sozinha no backup do Almanaque.
- **A chave vence a opção:** `?miniatura` liga, `?miniatura=base.foco.lente` escolhe as partes e `?miniatura=0` desliga (para capturas com a opção gravada).
- **Liga e desliga com a partida aberta.** `World.setMiniatura` passou a aceitar qualquer lista, inclusive a vazia: a base desligada fica guardada e escondida, o entorno volta ao plano sem fim, a vinheta, a pincelada, a lente e o plano de foco voltam aos valores de sempre, e o pós só é refeito quando o foco muda (uma troca custa o mesmo que trocar de qualidade).
- **Baixa:** sem pós não há foco nem cor de maquete; ficam a base e a pincelada.

Conferências desta etapa:

- Roteiro com a partida aberta (Holanda, 45 peças, WebGL2): ligar na Alta, descer para a Média e a Baixa, voltar, desligar, recarregar com a opção gravada nos dois estados. Nenhum erro no console.
- **Desligar devolve a imagem de antes.** Na Média, a captura depois de ligar e desligar difere 0,21% da captura de controle (outra opção de Aa mexida duas vezes, que refaz o mapa do mesmo jeito): só as pás dos moinhos, que andam. Na Alta, recarregar com a opção gravada como desligada dá 0,20% contra a captura de antes, o mesmo ruído de duas rodadas iguais (grão e moinhos). Logo depois de desligar ao vivo na Alta a diferença é maior (0,7% a 2%) e some com o tempo: é o TRAA recomeçando com o pós novo e as transições que, nas capturas, andam mil vezes mais devagar (`timescale=0.001`).
- **Com a opção desligada, contra a `main`** (`QUALITY=high npm run compare`, a mesma referência do estudo): 0,000% e média 0,000 nas seis vistas.
- `npm run check` passou.
- Smoke: caso novo `maquete-ao-vivo-webgl` (liga pela opção na Alta, confere a base e a chave gravada, desce para a Média e desliga).

