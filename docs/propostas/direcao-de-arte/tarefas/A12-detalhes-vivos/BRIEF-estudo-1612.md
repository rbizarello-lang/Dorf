# A12 (sugestão) · Detalhes vivos que respondem ao vento e ocupam o mar

Tarefa nova, fora do plano de 16/12. Roger decide se entra e em que fase. Depende de A4 (um vento só).

Base lida: `codex/retalhos-fluxo` a68b592 com a main d209473 por cima (merge local f591a93).

**Objetivo.** Dar ao jogador dois sinais de vida que hoje faltam: o que é de pano ou gira acompanha o vento, e o mar em volta da ilha deixa de ser vazio. Nenhum sistema novo: os dois usam o que `Life` e os materiais já têm.

**Arquivos:** `src/render/life.ts`, `src/render/world.ts`, `src/render/materials.ts`, `src/render/lib.ts`.

**Hoje no código.**

Contagem medida na Holanda, semente 11, 45 peças (`window.__stats.life`):

| Item | Alta | Baixa |
|---|---|---|
| Gente a pé (`folk`) | 47 | 45 |
| Moradores de vila (`villagers`) | 32 | 32 |
| Bichos (`animals`) | 54 | 42 |
| Fauna de pasto (`fauna`: 12 ovelhas, 7 cavalos, 4 patos) | 23 | 23 |
| Aves (`birds`) | 24 | 23 |
| Barcos (`boats`) | 3 | 3 |
| Veículos (`vehicles`) | 1 | 1 |
| Pás e rodas (`spinners`) | 10 | 10 |
| Travessias (`passages`) | 0 | 0 |

A Baixa mantém quase toda a vida. O que existe se concentra na ilha.

O que falta, conferido na fonte:

1. Pano parado. As bandeiras dos Centros (`flagpole` em `lib.ts`, nos nove temas), a bandeira do barco e o varal (`varal` em `kits/vila.ts`) são geometria fixa dentro da malha da construção. Nenhuma se mexe.
2. Pás sem vento. `Life.spin` dá às pás de moinho uma velocidade sorteada entre 0,9 e 1,3 rad/s, fixa. A rajada não muda nada.
3. Fumaça lê o vento só ao nascer. `life.onSmoke` passa `U.wind.value` na criação do floco; depois o floco segue reto.
4. Mar vazio. Os barcos só existem em rede de rio ou canal. Nos temas com mar em volta (Holanda, Inverno, Oriente), o entorno ocupa perto de 40% da tela na vista de jogo e não tem nenhum elemento móvel além da água.
5. `Life.passage` (fila de instâncias que vai de um ponto a outro, com balanço e fumaça opcionais) existe e hoje só serve aos segredos (`egg:trem`, `egg:balao`, `egg:sled`, `egg:folk`).

**Proposta 1: pás, fumaça e pano seguem a rajada.**

- Pás: a velocidade de cada `Spinner` do lote `sails` passa a ser `base × (0,55 + 0,9 × rajada)`, com a rajada lida no ponto do moinho. A rajada vem do mesmo campo de A4. No CPU, basta uma amostra da textura de ruído (já carregada) por moinho a cada 0,5 s, com interpolação. A festa dos moinhos (`celebrate`) continua mandando enquanto dura.
- Fumaça: o floco recebe a direção do vento a cada passo, e a rajada inclina mais.
- Pano: um lote pequeno `flag` com material de `sway` próprio, que dobra o pano a favor de `U.wind` com a amplitude da rajada. As bandeiras saem da malha da construção e viram instâncias desse lote (uma por mastro). O varal fica para depois.

**Proposta 2: veleiros ao largo.**

Nos temas com mar em volta, um a três veleiros cruzam o entorno, longe da costa, devagar, usando `Life.passage` com a malha do barco que já existe. Rota: uma corda do anel entre o raio da ilha mais 4 unidades e o raio da ilha mais 12, escolhida a favor do vento. Ao sair de quadro, o veleiro some e outro entra depois de uma espera. É vida de ambiente (efeito passageiro, `Math.random` permitido pela invariante 3), fora da assinatura de cena.

**Cuidados.**

- Invariante 13: tudo anda pelo `dt` de `World.tick`. Vídeo e jogo mostram o mesmo.
- Invariante 3: a posição dos mastros continua vindo de `(edges, seed, theme, opts)`. Só o movimento é novo.
- Lote `flag`: conferir `tests/vbuf.ts` (limite de 8 buffers de vértice).
- Movimento reduzido: pano e pás ficam na pose média; veleiros continuam, por serem lentos.
- Foto e vídeo: veleiro dentro do quadro de captura pode atrapalhar a composição. Decidir se a foto os esconde.

**Lacunas a fechar.**

- Não há protótipo. As duas propostas saem da leitura do código.
- O custo do lote `flag` (uma chamada de desenho a mais) e o dos veleiros (um lote, até três instâncias) não foi medido.
- A rota dos veleiros precisa evitar o relevo regional do #237 nos temas em que ele avança sobre o mar.

**Critério de pronto.**

- Chamadas de desenho sobem no máximo 2 na Alta e na Baixa; triângulos sobem menos de 1% (Holanda, semente 11, 45 peças: 91 chamadas e 153.646 triângulos na Alta, 69 e 147.803 na Baixa).
- `__sceneSig()` igual com e sem a tarefa, nos nove temas.
- Com `__weather` de vento forte e de calmaria, a velocidade média das pás em 60 s de mundo difere pelo menos 40%.
- Em 10 minutos de mundo na Holanda, pelo menos um veleiro visível em 50% do tempo na vista de jogo, e nenhum cruza a ilha nem o relevo.
- Ângulo entre o pano e `U.wind` menor que 15° em t = 0, 300 e 1200 s.
- Roger aprova o ritmo em máquina com placa de vídeo.

## Conferência em 4K (acrescentado em 16/12)

O monitor do Roger é 4K. Somar ao critério de pronto: conferir a mudança também em 3840x2160 de buffer (janela 2560x1440 com deviceScaleFactor 1,5, `quality=high&nativa=1`); todo efeito com medida em pixel fixo declara como se comporta de 1080 a 2160 linhas; custo novo de pós é dado por megapixel. Detalhes e modo de captura em `monitor-4k/NOTA.md`.
