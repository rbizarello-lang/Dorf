# Nova Inglaterra: rodada própria de arquitetura (21/12/2026)

Pedido do Roger (21/12): cada tema ainda sem rodada própria de arquitetura ganha a sua, como a Holanda, os Alpes, o Egito, o
Brasil e o Oriente tiveram em dezembro (`ESTUDO.md`, `RELATORIO.md`). Esta é a da Nova Inglaterra no outono (Vermont e New
Hampshire, 1820 a 1860). Mesma regra das outras: a forma correta para a época (D1), tudo atrás de `?arquitetura=base`, até ~10%
de triângulos e de draw calls em 300 peças, kit de destaque esculpido. Os dois marcos (a casa de reunião e a escola de uma
sala) vieram do Blender na A7 e ficam com o Astra; o Centro da vila e a maravilha (o celeiro redondo dos Shakers) já são do
tema e não mudam aqui.

## O que estava

- **Casas:** três tipos genéricos de todos os temas: a casa térrea de duas águas, o celeiro comprido vermelho e o sobrado estreito
  de três andares com telhado em pirâmide (lia como torre). Sem tábuas à vista, sem persianas, chaminé de pedra cinza no canto.
- **Eras:** desligadas (`eraHouses: false`): a vila só crescia em número.
- **Primeira era:** casa de tábua sem pintura com telhado de junco "como em Plymouth, 1620": dois séculos antes do tema.

## O que muda

- **N1, a casa de tábuas (`trimStyle: 'ianque'`):** tábuas sobrepostas (*clapboard*) marcadas na parede, cunhais e cimalha brancos,
  persianas verde-escuras dos dois lados de cada janela da frente e dos fundos, porta verde-escura com bandeira de vidro (a casa
  térrea) ou a bandeira em leque (o sobrado Federal), e o alicerce baixo de granito no lugar do soco alto de pedra.
- **N2, a casa Cape Cod (`roof: 'cape'`):** um andar e meio, duas águas íngremes com a cumeeira paralela à rua, beiral curto e a
  chaminé grande de tijolo no meio da cumeeira (a lareira central). Algumas de telha de madeira sem pintura, cinza do tempo.
- **N3, o Revival Grego (`roof: 'grega'`):** a casa de 1830 a 1860, a mais comum nas vilas de Vermont: a empena virada para a
  rua como o frontão de um templo, com a cornija horizontal fechando o triângulo, o friso largo sob o beiral e as pilastras
  nos cantos. É o tipo que vira sobrado na terceira era (a casa de dois andares de frontão).
- **N4, a saltbox (`roof: 'saltbox'`):** dois andares na frente e a água de trás comprida, a casa colonial que a vila herdou do
  século XVIII; chaminé central.
- **N5, o sobrado Federal (`roof: 'federal'`):** cinco vãos simétricos, quatro águas baixas com cumeeira (não a pirâmide de antes),
  cimalha branca e as chaminés de tijolo nas duas pontas; branco, amarelo-Federal ou tijolo.
- **N6, a cabana de troncos na primeira era (`Theme.early`, `trimStyle: 'troncos'`):** a casa da fronteira de Vermont nas décadas de
  1760 a 1790, de troncos deitados com os cantos de toras cruzadas, no lugar da casa de Plymouth.
- **N7, eras ligadas:** a Clareira é de cabanas de troncos; o Povoado, de casas Cape, saltbox e Federal; na Vila da praça a casa
  Cape de frontão vira Revival Grego e uma delas sobe para o sobrado de frontão; na Cidade do moinho as janelas acendem mais.
  Sem a flâmula da última era nos sobrados (`Theme.pennants: false`): bandeira no telhado de casa não é do lugar.
- **Celeiro:** o celeiro comprido de tábuas vermelhas fica, com os cunhais brancos; não sobe para sobrado (`minor`).

## Ficou de fora

- Os marcos (A7, Astra), o Centro da vila (já vai da cabana à fiação de tijolo com o coreto) e a maravilha.
- A fazenda emendada (*big house, little house, back house, barn*) do Maine e de New Hampshire: pede um corpo novo em L.
- O celeiro de mansarda (`gambrel`) da lavoura é mais do fim do século XIX; o celeiro inglês de portão na lateral seria o da época.
  Fica anotado para a rodada do celeiro.
