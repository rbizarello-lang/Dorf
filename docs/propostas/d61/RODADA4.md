# D61, rodada 4: a qualidade das montanhas do horizonte

04/12/2026. Pedido do Roger depois das rodadas 2 e 3: "Acho que vale um aprofundamento de qualidade nas montanhas, aprimorar os contornos, os limites das cores, as marcações de neve e vegetação. Não está ruim, pelo contrário; mas acho que há espaço de melhora." Mexe só na cordilheira do entorno (`relief.range`); a serra de dentro das peças não muda.

## 1. O que se via

Capturas de semente 7, 60 peças, Alta, `zoom=22&pitch=20` (o horizonte à vista), em todos os temas com cordilheira.

- **Contorno.** O molde tinha 11 divisões por lado (170 a 225 triângulos). Cada face era tão grande que a montanha lia como pirâmide de papel: a crista era uma reta de um cume ao outro, e o traço de tinta riscava cada aresta.
- **Divisas de cor.** Mata, pasto, rocha e neve saíam só da cota do mundo, com um ruído largo. As divisas viravam faixas quase retas na horizontal, iguais em toda a serra.
- **Neve.** Com a normal da faceta, a face inteira virava branca ou não. A neve aparecia em triângulos chapados, sem corredores nem escorridos.
- **Mata.** Era uma faixa verde lisa até a linha das árvores, sem copa nem clareira.

## 2. O que mudou

**Molde (`core/massif.ts`).**
- O molde passa a ter 17 divisões (cheio, Alta e acima) e 10 (leve, Baixa e Média), no lugar de 11 e 7.
- O campo dos cumes ganha um relevo miúdo por forma (`detail`), com um ruído de valor determinístico (`vnoise`, sem `Math.random`):
  - `serra`: ruído em crista, mais forte no alto. As cristas ficam recortadas e a encosta ganha costelas;
  - `domo`: só ondula;
  - `mesa`: guarda o topo chato e recorta o paredão e o talude;
  - `vulcao`: ganha sulcos rasos.
- Depois do recorte, o ponto mais alto volta à altura 1, que é a medida que `ranges.ts` usa. A pegada não muda: o recorte nunca leva ao chão um ponto que estava acima dele.
- O molde entrega, além dos triângulos, a normal suave do campo (`nrm`) e a forma do lugar no canal verde da cor do vértice: a curvatura, isto é, o nó contra a média em volta (`MOULD_CURV`). Acima de 0,5 é crista, abaixo é grota.
- As duas leis do tabuleiro (pé fora das casas, nenhum ponto tapando casa) leem o molde novo de verdade. `tests/ranges.ts` e `tests/range-layer.ts` as conferem sem mudança nenhuma.

**Material (`makeRangeMaterial`).**
- A normal é 60% a do campo e 40% a da faceta (`RANGE_SMOOTH`). Os planos da escultura ainda aparecem, mas a encosta não quebra em pirâmide. O traço de tinta passa a ficar na silhueta e nas cristas fortes, não em cada aresta. Os andares leem só a normal do campo, que é contínua.
- As divisas seguem a forma do lugar, como na montanha de verdade:
  - a mata sobe pelas grotas e desce pelas costelas;
  - a neve escorre pelos corredores e o vento a tira das cristas;
  - o pasto cede à rocha primeiro nas costelas.
- Um ruído miúdo (`fine`) recorta toda divisa.
- **Mata:** a densidade cai até a linha e as copas viram tufos soltos, com claro e escuro miúdos de copa e vão. A divisa lê como árvores rareando, não como faixa.
- **Neve:**
  - borda mais firme, com escorridos verticais;
  - face muito em pé segura pouca neve;
  - restos de neve nos patamares deitados até quase um andar abaixo da linha;
  - sombra fria (azulada) na neve da grota e da face virada para baixo.
- **Rocha:** a grota fica mais escura (a sombra da ravina) e a crista só um pouco mais clara. Assim o calcário claro da Provença não lê como neve.

Nenhum campo de tema mudou e nenhum tema precisou de ajuste: as cores, as linhas e as formas são as das rodadas 1 a 3. A Holanda segue sem cordilheira. Com a Maquete ligada, a cordilheira continua desligada (decisão do Roger, 04/12).

## 3. Pranchas (antes em cima, depois embaixo)

- [Alpes de perto](24-alpes-perto.jpg), o dobro da resolução: a crista recortada, a neve pelos corredores, a mata em tufos.
- [Alpes e Inverno](25-alpes-inverno.jpg).
- [Oriente e Brasil](26-oriente-brasil.jpg): os morros de mata e o mar de morros ficam redondos de verdade.
- [Egito e Capadócia](27-mesas.jpg): o paredão das mesas ganha reentrâncias e o topo segue chato.
- [Nova Inglaterra e Provença](28-ni-provenca.jpg).
- [Alpes à noite e na Média](29-noite-media.jpg): na Média, sem traço de tinta, vale o molde leve de 10 divisões.

## 4. Custo

| | antes | depois |
|---|---|---|
| triângulos de um maciço, molde cheio | 170 a 225 | 366 a 493 |
| triângulos de um maciço, molde leve | 73 a 96 | 135 a 188 |
| cordilheira à vista, 60 peças, Alpes na Alta | 15,7 mil | 35,3 mil |
| cordilheira à vista, 60 peças, Alpes na Média | 7,3 mil | 13,4 mil |
| cena inteira, 300 peças, Alta, `zoom=30`, Alpes | 1180 mil | 1209 mil (+2,5%) |
| cena inteira, 300 peças, Alta, `zoom=30`, Oriente | 1281 mil | 1307 mil (+2,0%) |

Draw calls não mudam: são os mesmos 3 lotes e o mesmo material. A cordilheira não faz sombra. Com 60 peças, a cena dos Alpes sobe ~8% em triângulos, porque a cordilheira pesa mais num tabuleiro pequeno. Fica abaixo da regra dos 10% e cai para 2% a 2,5% com o tabuleiro cheio. O orçamento do smoke é medido na Holanda, que não tem cordilheira.

Nada disto entra em regra, pontos, save ou replay. É só aparência, sem `SAVE_VERSION`.

## 5. O que fica para depois

- Conferir em GPU real o custo com o zoom aberto (pendente desde a rodada 1).
- À noite, o traço de tinta dos maciços do fundo atravessa a névoa e aparece solto. Isso já acontecia antes desta rodada (prancha 29) e é do pós (`ink` em `post.ts`), não do molde.

## 6. Revisão independente

Um revisor de fora leu o diff e conferiu os 24 moldes em Node (4 formas, 3 moldes, cheio e leve). O resultado foi **aprovado com ressalvas**, todas atendidas:

- **Normal dos andares.** Os andares liam `normalWorld`, que no r186 já é a normal misturada do material, e não a do campo como dizia o comentário. Agora leem `normalWorldGeometry`, a normal contínua de verdade. A neve e o pasto perderam o resto de faceta (prancha 24, refeita).
- **Altura 1.** Nenhum vértice passa de 1. No domo, o máximo entre as amostras deixa o molde até ~3% mais baixo, o que só folga as leis. O comentário agora diz isso.
- **Teste.** `tests/ranges.ts` passa a conferir o que o material lê de cada molde: a normal é unitária e aponta para cima, e a curvatura fica entre 0 e 1.

O revisor também conferiu, sem achar defeito:
- determinismo;
- pegada preservada;
- orientação das faces (nenhuma virada para baixo);
- sinal da curvatura;
- inversa transposta da escala da instância na normal;
- temas sem neve (`snowline: 99`) sem neve perdida;
- números de triângulos da seção 4.
