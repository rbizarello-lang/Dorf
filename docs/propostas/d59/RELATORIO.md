# D59: relevo suave, com planícies e transições entre peças

Pedido do Roger: avaliar o relevo, que começou plano e mudou várias vezes, e torná-lo mais fluido e sutil entre as peças, com planícies. Branch `claude/project-thread-mibbaz`, a partir da `main` em `eff5f64` (D58).

## 1. Como o relevo chegou até aqui
| Quando | Etapa | O que trouxe |
|---|---|---|
| 22/10 | R1 | serras e morros como kits de decoração (`Theme.relief`), sem mexer no chão |
| 23/10 | R2, R3 | platôs por casa sorteados pela semente (`levelAt`, níveis 0 a 2, 0,3 por nível) com paredão de rocha, rampas e cachoeiras entre níveis |
| 23/10 a 05/11 | E3, E4, R5, R7 | modo Relevo: altura por peça como regra, campo contínuo por peça, saias, ondulado do mundo, terra contínua |
| 19 a 21/11 | E5, D46, D47 | Encostas (modelo do Astra) em todos os modos: ombros pela massa do terreno, divisa só no encaixe igual, bancadas, patamares de vila, fundações |

## 2. Diagnóstico do relevo de hoje
Capturas `antes` nas pranchas abaixo. Quatro causas, todas no modelo e não na luz:
1. **Cada peça é uma almofada.** Em `hillHeight`, toda borda sem encaixe igual desce ao nível 0 e **todo canto do hexágono** vai a 0 (o perfil da divisa some nas quinas). O desenho do hexágono aparece no chão em cada peça, com arestas de pirâmide do centro aos cantos.
2. **Bancadas em toda peça.** A curva de nível em faixas de 0,075 vale para prado e mata também, não só para a vila: o chão vira escada.
3. **Platôs com paredão.** Nos 4 temas com `relief.levels` (Brasil, Egito, Inverno, Oriental) a peça inteira sobe 0,3 ou 0,6 com uma parede de rocha marrom. De longe é o traço mais forte da ilha e lê como degraus de caixa, não como paisagem.
4. **Não existe planície.** Prado e cultivo têm alturas diferentes (0,16 e 0,22) e ainda sobem com os encaixes, então nem um campo grande fica plano.

## 3. O que mudou: relevo suave (`softHill`)
Um campo só por cima do tabuleiro, no lugar das almofadas:
- **Altura por borda** (`softEdge`): metade a média da peça, metade o terreno da borda. Prado e cultivo têm a mesma altura (0,05), então um campo de prado e lavoura é **planície** de verdade. A mata sobe (0,24), a vila fica um pouco acima (0,12), o rio fica no fundo.
- **Emenda pela média:** o meio de cada borda é a média dos dois lados, e cada canto é a média das peças que se tocam ali (até 3). A emenda casa ponto a ponto e o canto é o mesmo nas três peças: a transição atravessa a divisa em vez de afundar nela.
- **Miolo por r²:** do meio da peça ao perfil da borda, com r = distância hexagonal ao centro. Com o meio da borda na média dos dois meios, a inclinação também casa na emenda (sem vinco). A mata ganha um morro no miolo, que cresce com os encaixes de mata e some antes da borda: o mundo ainda responde ao encaixe, sem mexer na emenda.
- **Sem bancadas** fora da vila. Os patamares de vila (arrimos) continuam onde a encosta da vila pede.
- **Platôs com escarpa só no rio** (escolha do Roger depois da primeira versão, que tirava o degrau de todo lugar e com ele as cachoeiras): o nível da semente entra no campo como altura (0,3 por nível) e a peça continua levantada pelo nível, então a água, o leito e a via ficam na altura do platô. O perfil da peça sai em cota local (o campo menos o levantamento dela) e pode ser negativo. Resultado: entre dois platôs a terra atravessa a divisa em encosta, e só o rio, preso ao platô, mostra o degrau, com a cachoeira de sempre. Perto da água e da via a terra abaixo do platô desce no máximo com o declive do teto de sempre (o espelho dele), para o rio não correr num aqueduto.

A altura de uma borda depende só da própria peça. Por isso o protocolo de sempre (refazer a peça nova e as 6 vizinhas) chega ao mesmo estado da reconstrução, em qualquer ordem, no replay e no desfazer. Só aparência: sem `SAVE_VERSION`, sem pontos. `?relevo=base` (ou `#relevo=base`) volta ao modelo de antes, para comparar.

## 4. Pranchas (antes | D59), semente 4, 40 peças, Alta, WebGL2
- Brasil de longe ([bra.jpg](bra.jpg)) e de perto ([bra-perto.jpg](bra-perto.jpg)): os paredões marrons entre peças somem; a ilha lê como uma terra só.
- Cachoeiras do Brasil ([cachoeira-1.jpg](cachoeira-1.jpg), [cachoeira-2.jpg](cachoeira-2.jpg)): a queda e a escarpa ficam no rio; a mata e o prado ao lado descem em encosta.
- Oriental ([ori.jpg](ori.jpg)), Inverno ([inv.jpg](inv.jpg)), Egito ([egi.jpg](egi.jpg)), Guanabara ([gua.jpg](gua.jpg)).
- Chamonix no modo Relevo ([chx-relevo.jpg](chx-relevo.jpg)): a altura lógica continua visível, mais suave.
- Holanda ([hol.jpg](hol.jpg)): quase igual (o tema não tem platôs).

## 5. Números
| Verificação | Resultado |
|---|---|
| `npm run check` (typecheck, 600 partidas, build) | verde |
| `tests/soft-hills.ts` (no `npm run hills`) | 36 partidas: ~171 mil amostras de emenda dos dois lados em cota de mundo (o único degrau é rio ou trilho entre níveis), 35 mil cantos, 15 mil meios de borda, 70 mil nós da malha, planície plana, 108 ordens de jogada |
| `tests/foundations.ts` nos dois modelos | 8990 casas, o chão nunca passa do piso |
| `npm run scene` (cena incremental × reconstrução, na versão com escarpa no rio) | igual em todos os 17 casos (Clássico, Terra e Relevo, com e sem Paisagem viva, rápidas e desfazer) |

Stress `300:high`, WebGL2, semente 42 (301 peças):

| Tema | Build | Draw calls | Triângulos | Instâncias | Montagem |
|---|---|---|---|---|---|
| Brasil | `main` | 118 | 1417 mil | 33807 | 1966 ms |
| Brasil | D59 | 118 | 1405 mil (−1%) | 39478 | 1534 ms |
| Oriental | `main` | 119 | 1060 mil | 27190 | 2089 ms |
| Oriental | D59 | 119 | 1015 mil (−4%) | 32930 | 1553 ms |
| Holanda | `main` | 117 | 1241 mil | 71434 | 2102 ms |
| Holanda | D59 | 117 | 1219 mil (−2%) | 79696 | 2039 ms |

Os triângulos do chão caem (menos paredões; nas capturas de 40 peças, de 74 mil para 59 mil no Brasil). As instâncias sobem 12 a 21%: com menos encosta íngreme, mais árvores e capim cabem no chão.

## 6. O que vem depois
- De longe a ilha fica mais baixa e calma. Se faltar drama, os botões são `SOFT_LEVEL` (colinas), `SOFT_MASS[mata]` e `SOFT_BUMP`.
- **Próximo passo natural:** normal suave no chão de todos os modos. O chão é sombreado por triângulo (`flatShading`), então as facetas da malha ainda aparecem nas encostas; o modo Relevo já tira a normal do mapa de alturas, e o mesmo pode valer para o resto.
- Possível: um paredão raro e de propósito (falésia do Egito, escarpa no salto de 2 níveis), como marco da paisagem e não como regra de toda peça.
