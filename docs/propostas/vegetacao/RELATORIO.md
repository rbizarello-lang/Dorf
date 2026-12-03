# Vegetação por tema: relatório

Dezembro de 2026. Pedido do Roger: estudar a vegetação de cada tema, como foi feito com a arquitetura, para distinguir os temas. O estudo completo, com as propostas em ondas e as cinco decisões, está em [ESTUDO.md](ESTUDO.md); as notas da pesquisa, em `pesquisa/`.

- **O que o estudo achou:** as matas saíam de formas genéricas divididas entre os temas (o Inverno e Chamonix tinham 67% da mata igual e nenhuma árvore própria), o sub-bosque tem uma forma só para todos, toda árvore tem o mesmo tamanho e as estações são as mesmas em todo lugar (neva no Brasil Dourado).
- **O que este PR faz (onda 1):** onze formas novas de árvore em `src/render/kits/flora.ts`, uma ou duas por tema, com a versão leve de longe; árvores de beira d'água que só aparecem perto da água (`forest[].near`); flores e arbusto dos Alpes; o teste `tests/flora.ts`, que recusa dois temas com mais de 40% da mata nas mesmas formas.
- **Resultado:** o par mais parecido caiu de 67% para 32% e todo tema tem ao menos 20% da mata em formas só dele. Custo no ESTUDO.md ("Custo da primeira onda"): abaixo de +10% em todos os temas.
- **Como ver:** `?vegetacao=base` volta à mata de antes, no mesmo build. `?estacao=1` tira a Holanda e o Brasil da primavera (que clareia as copas); `?theme=brasil&estacao=3` mostra a neve no Brasil. Para ver as formas, `&viva=0&zoom=3.6&focus=1`; com a Paisagem viva a mata fecha e só se vê o dossel.
- **Suposições feitas sem perguntar** (sessão sem ninguém para responder): o álamo colunar e o salgueiro-chorão saíram da Holanda por serem posteriores à época (decisão D1 do estudo, reversível no dado do tema); o bordo vermelho entrou no Oriente como enfeite, fora da tinta da estação; a Guanabara, que está saindo do jogo, não foi mexida; os três temas novos do PR #176 foram estudados, mas não editados.

Pranchas (`pranchas/`): `onda1-<tema>.jpg` (antes e depois, de perto, na mata fechada e de longe), `onda1-arvores.jpg` (as árvores de cada tema na galeria), `antes-matas.jpg` (as nove matas de antes, lado a lado), `antes-<tema>.jpg` (os três temas novos como estão no PR #176) e `brasil-neve.jpg`.
