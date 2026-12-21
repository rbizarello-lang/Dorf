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
  térrea; mais larga no sobrado, onde a real era em leque: o leque acendia aos gomos à noite), e o alicerce baixo de granito no lugar do soco alto de pedra.
- **N2, a casa Cape Cod (`roof: 'cape'`):** um andar e meio, duas águas íngremes com a cumeeira paralela à rua, beiral curto e a
  chaminé grande de tijolo no meio da cumeeira (a lareira central). Algumas de telha de madeira sem pintura, cinza do tempo.
- **N3, o Revival Grego (`roof: 'grega'`):** a casa de 1830 a 1860, a mais comum nas vilas de Vermont: a empena virada para a
  rua como o frontão de um templo, com a cornija horizontal fechando o triângulo, o friso largo sob o beiral e as pilastras
  nos cantos. No Povoado ainda é Cape; da Vila da praça em diante é o sobrado de dois andares de frontão (o tipo que sobe).
- **N4, a saltbox (`roof: 'saltbox'`):** dois andares na frente e a água de trás comprida, a casa colonial que a vila herdou do
  século XVIII; chaminé central.
- **N5, o sobrado Federal (`roof: 'federal'`):** fachada simétrica (o sobrado do jogo tem três vãos por andar; o real tinha cinco),
  quatro águas baixas com cumeeira (não a pirâmide de antes), cimalha branca e o par de chaminés internas de tijolo perto das
  empenas; branco, amarelo-Federal ou tijolo.
- **N6, a cabana de troncos na primeira era (`Theme.early`, `trimStyle: 'troncos'`):** a casa da fronteira de Vermont nas décadas de
  1760 a 1790, de troncos deitados com os cantos de toras cruzadas, no lugar da casa de Plymouth.
- **N7, eras ligadas:** a Clareira é de cabanas de troncos; o Povoado, de casas Cape, saltbox e Federal; na Vila da praça um dos
  tipos de Cape vira o sobrado de frontão do Revival Grego; na Cidade do moinho as janelas acendem mais.
  Sem a flâmula da última era nos sobrados (`Theme.pennants: false`): bandeira no telhado de casa não é do lugar.
- **Celeiro:** o celeiro comprido de tábuas vermelhas fica, com os cunhais brancos; não sobe para sobrado (`minor`).

## Conferência das fontes

Um agente conferiu as afirmações acima com busca na web (21/12; só títulos e endereços, as páginas não foram abertas, então tudo
aqui é [C] no sentido do `ESTUDO.md`). Confirmados: a Cape, a saltbox, o Federal, o Revival Grego dominante de 1830 a 1860
([UVM, Greek Revival](https://landscape.uvm.edu/landscape_new/dating/residential_architecture/greek_revival.php)) e a cabana de
troncos da fronteira (a Hyde Log Cabin, c. 1783). Com ressalva, e o que mudou por isso:

- **A casa branca** só se firma com o Revival Grego; antes muita casa ficava sem pintura ou em cor de terra. Por isso a Cape e a
  saltbox sorteiam também o cinza da tábua sem pintura, o vermelho-terra e o amarelo, e o frontão é só branco.
- **As persianas verde-escuras e pretas** são mais da segunda metade do século XIX; as da época eram mais de almofada que de
  venezianas. Ficaram (é o que faz a casa ler como da Nova Inglaterra de longe), desenhadas lisas, sem venezianas.
- **A telha de madeira sem pintura nas paredes** é de Cape Cod, não de Vermont: a parede é sempre de tábua sobreposta.
- **O alicerce** de granito ou de pedra do campo: o alicerce baixo, cinza, vale para os dois.

## Custo e testes

Ver o `RELATORIO.md`, seção "Nova Inglaterra (21/12/2026)".

## Ficou de fora

- Os marcos (A7, Astra), o Centro da vila (já vai da cabana à fiação de tijolo com o coreto) e a maravilha.
- A fazenda emendada (*big house, little house, back house, barn*) do Maine e de New Hampshire: pede um corpo novo em L.
- O celeiro de mansarda (`gambrel`) da lavoura é mais do fim do século XIX; o celeiro inglês de portão na lateral seria o da época.
  Fica anotado para a rodada do celeiro.
