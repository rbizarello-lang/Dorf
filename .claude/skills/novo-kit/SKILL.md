---
name: novo-kit
description: Use ao criar ou mudar a geometria de qualquer coisa que aparece no tabuleiro (casa, árvore, cultura, bicho, barco, marco, maravilha, enfeite, luz de rua, segredo). Onde o kit entra, tetos de triângulos, versão de longe e como conferir.
---

# Kit novo

O jogo não tem arquivos de arte: todo kit é geometria gerada em código, com cor por vértice. Kit novo tem de caber no orçamento, ler na distância em que se joga e não mexer no sorteio do resto da peça.

## Onde ele entra

1. **O tipo:** acrescente o valor à união em `src/themes/types.ts` (`TreeGeo`, `RoofStyle`, `Landmark`, `CropStyle`, `AnimalKind`, `PropKit`, `StreetLight`, `EggKit`...), com um comentário de uma linha.
2. **A geometria:** o `case` no `switch` de `src/render/lib.ts` (`treeGeometry`, `roofGeometry`, `landmarkGeometry`, `cropGeometry`, `animalGeometry`, `boatGeometry`, `vehicleGeometry`, `propGeometry`, `eggGeometry`...). Kit de um tema só ou de uma família vai no arquivo dele em `src/render/kits/` (`kits/holanda.ts`, `kits/flora.ts`, `kits/arvores-*.ts`, `kits/vila.ts`, `kits/luzes.ts`, `kits/segredos.ts`), chamado pelo `case`. O mapa de `kits/` está em `docs/MAPA.md`.
3. **O tema que usa:** o kit só aparece quando algum tema o escolhe (skill `novo-tema`, `docs/MECANISMOS.md`).

`BODY` e `CROP_LAYOUT` são `Record`: o compilador cobra a entrada. Uma cultura nova (`CropStyle`) só pede o valor, a entrada em `CROP_LAYOUT` e o `case` em `cropGeometry`; `tintAmt` e `hedge` no `tileBuilder` são opcionais.

## Como desenhar

- Use `kit()` com cores por vértice. Os atributos do kit são `color`, `tint` (quanto a cor da instância tinge: só nas partes que devem levar a cor do tema, em décimos inteiros, porque o centésimo abaixo é a marca da massa de copa, `LEAF_MARK`) e `glow` (janela, chama ou vidro que acende à noite).
- **Poucos triângulos.** A mediana dos kits comuns é ~100 e o máximo ~770. Árvore de miniatura: três níveis da MESMA árvore (`miniTree`, até 900, 260 e 110 triângulos, as massas grandes no mesmo lugar). Luz de rua: até 180. Kit esculpido de segredo ou marco: 1,3 a 6 mil, só para o que aparece uma vez por partida.
- **Versão leve de longe** para árvore, arbusto, pedra, serra, morro, cultura e marco esculpido (`Lib.farGeo`, `cropFarGeometry`): mesmos atributos, a mesma altura, o mesmo pé e a mesma cobertura (`tests/crop-far.ts` confere as culturas com um rasterizador). Sem ela, 300 peças pagam a forma cheia no zoom aberto.
- **Destaque esculpido, nunca de caixas:** marco, maravilha, segredo e monumento saem das ferramentas de `kits/escultura.ts` (`loft`, `ring`, `sweep`, `tube`, `lathe`, `block`, `sculpt`) e a chave entra na lista de esculpidos (`SCULPTED`) para ir ao material de normais suaves. Os 17 marcos de vila são a exceção: vêm do Blender (`scripts/blender/marcos.py`, `paisagens.py`), portados para `kits/marcos*.ts` e conferidos com `node scripts/marcos.mjs confere` (`docs/SISTEMAS.md`, marco da vila); marco novo ou mudado segue o mesmo caminho. Parte com `soft` não usa `bands`. Copa de folha num kit esculpido (árvore milenar) usa `tuft` e vai ao material das copas (`ANCIA_LEAF`), não ao `SCULPTED`. Árvore de miniatura é copa em tufos, tronco que alarga no pé e galho à vista, nunca esfera ou cone liso. Árvore dentro do desenho de uma construção sai de `plantada` (`kits/arvore.ts`) e lavoura junto de um segredo, de `bed`: planta desenhada à parte fica para trás quando a mata melhora (o cipreste do aprisco e a lavanda da abadia, 31/12/2026).
- **Enfeite parado** (`PropKit`, luz de rua) vai para a malha de enfeites da região (`PropLayer`): tipo novo não custa draw call. Bicho, gente e coisa que anda é lote do `Life`: cada espécie nova é um draw call onde aparece.
- **Buffers de vértice:** atributo novo de kit é de graça; atributo de instância novo pede conta (invariante 9).
- **Sorteio:** gerador à parte, depois dos que já existem (invariante 3).

## Tamanho e lugar na partida

A galeria engana: a peça tem 2 de ponta a ponta e a casa ~0,3 de largura. Um kit de 0,1 some entre as casas. Dê `scale` para o conjunto ficar do tamanho de uma casa ou maior; monumento de segredo usa `size` (o raio de chão que ele procura) e tem de sair maior que as casas. Branco na neve e bicho pequeno na lama somem: confira com o zoom aberto, não só de perto.

## Conferir

- `?gallery&theme=<id>` (todos os kits), `?gallery=tree:&lod=0|1|2` (os níveis das árvores).
- Na partida: `window.__deco('<prefixo>', i, zoom)` leva a câmera à i-ésima instância; `__fauna`, `__egg(id)`, `__relief`, `__mark` e os outros ganchos estão em `docs/GANCHOS.md`.
- `?silhueta` (decoração preta sobre chão branco) mostra se vila, marco e kit leem de longe.
- Capturas antes e depois e pranchas: skill `conferir-visual`. Custo: skill `medir-desempenho` (triângulos e draw calls, regra dos ~10%).
- `npm test` (`flora`, `crop-far`, `vbuf`, `luzes`, `details`, `eggs`, conforme o kit) e `npm run check`.

Variantes de casa, portal e ponte: `docs/MECANISMOS.md`. Sem modelos de acervo: o piloto `?modelos` saiu em 21/12/2026 (`docs/propostas/modelos/RELATORIO.md`); tudo é desenhado em código.
