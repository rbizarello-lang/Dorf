# D61, rodada 2: a montanha própria de cada tema

Estado: feito na branch `claude/project-thread-mibbaz`, em 04/12/2026. Continua o `ESTUDO.md` desta pasta (a rodada 1, PR #179, já na main).

## 1. O que faltava

A rodada 1 pôs uma cordilheira em volta do tabuleiro de cinco temas, mas todos usavam o mesmo molde: uma serra alpina de cume e ombros em crista. Mudando só a altura, a largura e a cor, o Egito ganhou "Alpes cor de areia" e o Brasil, "Alpes verdes". A montanha de cada lugar não difere só no tamanho; difere na **forma**:

| paisagem de verdade | o que a caracteriza |
|---|---|
| Alpes, fiordes | cristas afiadas, grotas, neve |
| falésias de Tebas, tufo da Capadócia | mesa: topo chato, paredão, talude |
| Minas Gerais | "mar de morros": morros redondos encostados uns nos outros, com serras de rocha ao fundo |
| Apalaches | morros redondos cobertos de mata até o topo |
| Japão de Edo (decisão D3 da arquitetura) | morros de mata na bruma e um vulcão nevado sozinho no horizonte |
| Provença | crista baixa e comprida de calcário claro sobre a garrigue |
| Holanda | nada: pôlder |

Também entraram na main os três temas novos (PR #176), que não tinham serra nenhuma em volta.

## 2. O que foi feito

### Quatro formas de maciço (`range.form`)

O molde saiu do render para o núcleo (`src/core/massif.ts`, puro) já na correção do PR #179. Agora ele tem uma forma (`MassifForm`), três moldes por forma:

- **`serra`**: a de antes, bit a bit (cume e ombros em crista, encosta côncava).
- **`domo`**: morros redondos que se encostam, de topo largo e pé suave; os vizinhos têm quase a altura do principal.
- **`mesa`**: topo chato, paredão e talude, com a borda recortada por grotas; os ombros viram degraus e morros-testemunho mais baixos.
- **`vulcao`**: um cone só, de flancos bem côncavos e pé muito largo, com um cone parasita no flanco em dois dos três moldes.

### Gigantes (`range.giant`)

Um tema pode pedir que os maciços mais altos do sorteio troquem de forma e cresçam: `giant: { form, scale, share }`. É o que dá o vulcão solitário acima dos morros no Oriente e as serras de rocha acima do mar de morros no Brasil. Os gigantes ocupam o último dos três lotes, então o custo em draw calls não muda (3 por tema).

### As leis valem sozinhas para qualquer forma

A lei do pé e a lei da vista leem o perfil do molde de verdade (`massifProfile`: alcance do pé e coroa). Uma mesa tem o topo largo, então a mesma conta a deixa mais baixa ou mais longe que uma serra da mesma altura, sem regra nova. O teste confere as duas leis por força bruta com os vértices reais de cada forma (300 tabuleiros, 18 mil maciços, inclusive os extremos: todo maciço gigante e três vezes maior, pegada três vezes a altura, pegada de um terço dela): o ponto de maciço mais alto visto de uma casa fica a 0,574 de tangente, contra 0,627 do jogo; a folga mínima do pé é 0,37.

### Segunda cor de mata (`range.forest2`)

A mata dos maciços ganhou uma segunda cor em manchas do tamanho de um bosque. Só a Nova Inglaterra a usa (bordo vermelho e ouro); nos outros temas as duas cores são iguais e nada muda.

### Por tema

| tema | antes | agora | prancha |
|---|---|---|---|
| **Alpes**, **Inverno** | serra | serra (sem mudança) | |
| **Egito** | colinas em crista | **mesas** de arenito (`form: 'mesa'`) | `11-egito-mesas.jpg` |
| **Oriente** | picos de tinta estreitos (paisagem chinesa) | **morros de mata na bruma e um vulcão nevado** (`domo` com gigante `vulcao`): o Japão de Edo que a arquitetura adotou | `12-oriente-vulcao.jpg` |
| **Brasil** | serras | **mar de morros** de campo e mata, com **serras de rocha** vermelha ao fundo (`domo` com gigante `serra`) | `13-brasil-morros.jpg` |
| **Nova Inglaterra** | sem serra | **morros de outono** saindo da névoa (`domo`, mata em duas cores) | `14-nova-inglaterra.jpg`, `16-horas.jpg` |
| **Provença** | sem serra | **crista baixa de calcário claro** sobre a garrigue (`serra` baixa e larga) | `15-provenca-capadocia.jpg` |
| **Capadócia** | sem serra | **mesas baixas de tufo** ao longe (`mesa`); as chaminés e os mosteiros das peças não mudam | `15-provenca-capadocia.jpg` |
| **Holanda** | sem serra | sem serra, e o tabuleiro mais plano: o ondulado da semente cai de 0,45 para 0,12 (`relief.swell`) | `17-holanda.jpg` |

A thread dos temas novos concordou com a serra nos três temas dela e passou as cores do tufo.

### O que a segunda revisão do PR #179 sugeriu, feito aqui

- A folga da câmera sobre a encosta usa o teto do molde (`rangeTop`), não o cone. O teto sai exato das faces do molde (`MassifProfile.roof`), e não só dos vértices: a terceira revisão mediu que a coroa de vértices deixava a superfície passar até 0,44 da altura acima dela. O teste confere o miolo de cada face.
- O limite da câmera rasante tem oráculo no teste (os vértices do molde contra o raio da câmera).
- O teste cobre a troca de molde cheio para leve, a troca de forma e o desligar e religar da maquete.
- A folga do pé subiu de 3,0 para 3,1, por causa do encaixe fluido, que desloca o desenho das casas em até 0,3.

## 3. Custo

Captura por software (o FPS não vale; valem triângulos e chamadas), Alta, semente 7.

| tema | peças | triângulos sem a serra | com | diferença | draw calls |
|---|---|---|---|---|---|
| Nova Inglaterra | 40 | 229 mil | 245 mil | +6,9% | +3 |
| Nova Inglaterra | partida inteira, zoom aberto | 352 mil | 369 mil | +4,9% | +3 |
| Provença | 40 | 172 mil | 183 mil | +6,2% | +3 |
| Capadócia | 40 | 167 mil | 179 mil | +7,4% | +3 |
| Capadócia | partida inteira, zoom aberto | 254 mil | 268 mil | +5,4% | +3 |

Nos temas que já tinham serra a troca de forma quase não mexe: Egito -0,2%, Brasil +0,4%, Oriente +1,3% (o molde do vulcão tem ~220 triângulos, contra ~175 dos outros).

## 4. O que fica em aberto

1. **O Oriente mudou de cara** (de picos de tinta para morros e vulcão). É dado de uma linha; se o Roger preferir os picos, voltam.
2. **A Holanda ficou mais plana** dentro do tabuleiro. Também é um número só (`swell`).
3. **GPU real:** a mesma pendência da rodada 1 (custo de pixels com o zoom aberto). A segunda cor de mata soma duas leituras de textura por pixel de maciço em todos os temas (nos que não a usam as duas cores são iguais); só a GPU real diz se vale separar.
4. **Próxima rodada:** o relevo de dentro das peças por tema (a serra da peça ainda é a mesma em quase todos), e a neve do vulcão do Oriente acompanhar a estação.

## 5. Revisão independente (04/12)

Aprovada, sem defeito que bloqueie. O revisor confirmou que a serra saiu idêntica à de antes (moldes e perfil comparados bit a bit com a `main`), tentou derrubar as duas leis com 11 mil maciços nos extremos (amostrando o miolo das faces e o disco inteiro de cada casa) e não conseguiu. As sugestões dele entraram antes do merge: o teto exato da encosta para a câmera, os extremos e a troca de volta (tema com gigantes para tema sem) nos testes, e os números do molde leve (73 a 96 triângulos, não ~60).
