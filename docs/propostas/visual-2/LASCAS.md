# Lascas de chão na Guanabara

Relato da jogabilidade: na Guanabara (`?theme=guanabara&seed=2`, 95 peças da IA, WebGL2, Média) apareciam lascas finas e chatas de chão, cinza e verdes, nas encostas perto da borda das peças. Eram três defeitos do relevo suave (D59), todos perto da água.

1. **A margem só valia de um lado da emenda.** A cota perto da água desce com a margem, mas cada peça só olhava a própria água. Na divisa, uma peça descia e a vizinha não, e abria uma fresta de até 9 cm. No canto de três peças de lago, a borda seca subia à altura do canto enquanto o miolo ficava rente à água. Agora a peça recebe a água das vizinhas assentadas (`BuildOpts.nbWater`, de `World.nbWaterFor`, com `waterReach` em cache e na assinatura da peça). O canto com uma borda seca usa a curva da borda seca nos dois setores. Perto da divisa, a cota volta à da borda já limitada pela margem, e não à cota crua.
2. **O disco escuro da mata flutuava em encosta curva.** É a placa chapada sob a árvore: parte dela ficava no ar e parte enterrada. Agora ele encolhe até ficar a 4 mm do chão, ou sai. Isso tira uns 3% dos discos.
3. **Havia uma fresta dentro da peça.** A linha do centro a cada canto pertence a dois setores, e a função de altura olha o lado. Cada setor dava ao mesmo nó a sua cota, e pela fresta se via a parede lateral da peça. Era a lasca escura que sobrava junto ao lago. Agora a `HillSurface` dá ao nó a média dos dois setores, e ao centro a média dos seis.

A água das vizinhas pede a largura do rio de cada uma. Sem a Paisagem viva, a largura depende da ordem das jogadas, e a reconstrução (carregar o save, trocar de tema) lia a largura de uma vizinha antes de ela ter sido montada. `World.placedWidths` refaz a largura de cada peça só com as vizinhas colocadas antes dela, então a cena incremental e a reconstrução saem iguais (`npm run scene`).

## Medidas

Medidas na partida do relato, refeita em Node:

| Medida | Antes | Depois |
| --- | --- | --- |
| Pior desnível na emenda (perfil das Encostas) | 9 cm | 3 mm |
| Pontos da emenda da malha com mais de 1 cm | 598 | 60 |
| Nós com fresta acima de 2 mm dentro das peças | 78 | 11 |

Os 60 pontos da emenda que restam são todos de vila. Os 11 nós são patamares de vila, que têm degrau de propósito.

A montagem das peças custa o mesmo: 51 peças em ~200 ms, com e sem a água das vizinhas. Draw calls e triângulos não mudam.

## Capturas

`15-lascas-guanabara.jpg` mostra o antes (a `main`) e o depois, nas duas vistas do relato e de perto. O depois traz também as ondas 2 e 3.1 desta branch.

Fica uma linha escura fina dentro da lavoura (borda de parcela). Ela é igual antes e depois e não foi tratada aqui.

As capturas são por software (SwiftShader, WebGL2).
