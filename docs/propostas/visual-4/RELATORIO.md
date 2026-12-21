# Visual 4, leva 1: relatório

Quatro agentes Sonnet fizeram nuvens, luz das fachadas, serras e falésias; o Opus juntou, refez as serras e as falésias e escreveu a reconstrução da imagem e as distâncias de detalhe. Só aparência: nenhuma regra, save ou pontuação muda.

| Mudança | Onde | Volta com |
|---|---|---|
| **Reconstrução temporal (TAAU) na Alta em tela grande:** cena, oclusão e traço em até 1440p, imagem final nos pixels da tela. No Auto, a resolução dinâmica tira da cena (até metade do lado) antes de encolher o quadro | `taau.ts`, `post.ts`, `upscale.ts` | `#taau=0` |
| **Detalhe cheio até 1,6× mais longe** (árvores, enfeites, flores, gente), só na placa que aguenta o Ultra | `World.farDetail` | `#longe=base` |
| **Nuvens** em geometria esculpida | `clouds.ts`, `cloudLayout.ts` | `#nuvens=base` |
| **Contraluz das fachadas** e **vidro escuro de dia** | `materials.ts` | `#fachada=base`, `#vidro=base` |
| **Serras** esculpidas, com neve em língua e mata na chapada | `relief.ts` | `#serra=base` |
| **Falésia** com relva que pende, terra e estratos, por pixel | `materials.ts`, `tileBuilder.ts` | `#falesia=base` |

Pranchas (antes e depois, vista de jogo, semente 11, 45 peças): `temas-1.jpg`, `temas-2.jpg`, `temas-3.jpg`. Reconstrução: `reconstrucao.jpg`.

## Medidas (por software, WebGL2)

- **Nitidez da reconstrução** (variância do laplaciano na ilha, Holanda, 800×480): cena cheia 1.058; a 2/3 do lado, ou 44% dos pixels, com o TAAU 836 (79%); a mesma cena esticada pelo navegador 303 (29%). O `TAAUNode` do three dava 21% do TRAA na escala 1, por isso a conta é própria. Com a câmera andando não vi rastro.
- **Triângulos com o detalhe cheio** (45 peças, vista de jogo): Holanda 205 → 446 mil, Nova Inglaterra 268 → 616 mil, Egito 197 → 287 mil; +8 a +17 draw calls. Só na placa forte.
- **Programas:** trocar a escala não compila nenhum (caso `taau-webgl` do smoke).

## O que ainda não foi medido

Nenhum tempo de quadro em GPU real. O ganho em 4K é esperado pela conta de pixels, não medido. Falta a sessão na RTX 3060.

## Limites conhecidos

- Só uma ou duas nuvens entram na vista de jogo, a sombra no chão não coincide com elas e elas quase somem à noite.
- As paredes da falésia no lado sem sol continuam escuras na Nova Inglaterra e nos Alpes, cuja rocha é azulada.
