# O andar e as pessoas

Pedido do Roger em 30/12/2026: "aprimorar o andar das pessoas e as pessoas em geral". Vale no tabuleiro e no passeio na rua, nos nove temas.

## O que se via antes

- Quem levava enxada, machado, cesta ou lanterna deslizava de pé, sem mexer as pernas; a enxada raspava o chão.
- As pernas de quem andava eram duas varas em tesoura: sem joelho no mapa, com o pé patinando e saindo do chão.
- A saia era um cone parado. O braço balançava inteiro, sem cotovelo.
- Na feira toda mulher era a mesma, de cesta na cabeça.
- A roda do carrinho de mão não girava, e a sola do sapato se via solta por baixo dele.
- No Brasil o chapéu de palha tinha a cor da terra da vila: de cima, a pessoa sumia.

## O que mudou

- **O passo** (`src/render/gait.ts`). O pé que apoia fica parado no chão, do calcanhar à ponta, enquanto o corpo passa por cima; o outro vem pelo ar; joelho e tornozelo dobram o que for preciso para ligar o quadril a ele. O cotovelo fecha na frente, os ombros giram contra o quadril e a cabeça olha a estrada. Quem vai devagar dá passo mais curto.
- **A roupa.** A saia acompanha as pernas e o sapato aparece na passada; a aba do casaco comprido segue a coxa, então o joelho não a fura.
- **A carga.** A enxada vai para o ombro de quem anda e volta ao chão de quem capina. Quem carrega balança só a mão livre. A roda do carrinho gira com o caminho.
- **Quem espera** olha em volta e gesticula com a mão livre, cada um na sua hora.
- **As pessoas.** Moça de cesta no braço e xale (`folk:moca`), metade de quem anda de mãos livres; a cesta da feira vai na cabeça, no braço ou fica em casa. Altura e largura variam até 5% e a cor da calça e da saia varia por pessoa. Nuca, touca e nariz redesenhados; sapato com a sola inteira.
- **Brasil:** chapéu de couro no lugar do de palha clara.

Nada disso entra no save nem muda regra, destino ou número de moradores.

## Como foi conferido

- `tests/andar.ts` mede a sola no mundo, quadro a quadro, em 213 figuras (nove temas, os dois níveis do mapa que têm pés e o da rua). Quem anda ereto na rua não patina (menos de 2% do caminho); no pior caso da rua, o carrinho de mão, 20%; no tabuleiro, de longe, até 34% (quem fecha o rebanho na Nova Inglaterra). Nenhum pé afunda mais que 0,4 milésimo (a pessoa tem 70). O teste também confere que as pernas se alternam, que o joelho dobra para a frente e que a ladeira não encurta o passo. Com cada um desses defeitos posto de propósito, ele falha.
- No passeio a pessoa é ampliada até 1,2 vez. A hora do passo desconta isso (`streetFigures.ts`), senão o pé voltaria a deslizar; `tests/street-figures.ts` confere.
- Bancada lado a lado com o build de `859bb90` e capturas no jogo, em `pranchas/`: `andar-antes-depois.jpg`, `passeio-holanda.jpg`, `mapa-brasil.jpg` e `elenco.jpg`.
- `town-fete` (Provença) e `town-gait` (Nova Inglaterra) sorteiam o elenco, e o lote novo muda o sorteio. Fila completa da Provença: medida nos mesmos nove sorteios, com o código final: de perto a média é 73% antes e 75% agora; de longe, 54% antes e 65% agora (oito sorteios, porque um parou na medida de perto). Dois dos nove ficam abaixo do piso de 40% nas duas versões, então a oscilação é do sorteio. A semente dos dois trocou; os tetos, não.

## Custo

- Pacote: 7,6 KB crus e 3,6 comprimidos. Cabe no teto de 3400 e 1177 que a retirada das chaves antigas (#419) deixou.
- 61 peças na Alta, por software: 191 draw calls e 413 mil triângulos e 69 programas de shader, dentro dos tetos de antes. Nenhuma textura e nenhum atributo de instância novo.

## O que ficou de fora

- Sem chave de volta: guardar o andar antigo levaria as duas formas de cada pessoa no pacote. A comparação é com o build de `859bb90`.
- Medida na RTX 3060, celular e WebGPU em placa de verdade.
- O tamanho e a cor da gente na vista de jogo, que são da frente do tabuleiro vivo.
- O lenço do Egito e o chapéu de palha do Oriente e da Provença contrastam menos com o chão que os outros; ficaram como estavam.
