# A6. Plano curto (18/12/2026)

Base: `main` `f84f8e9`, com a fila do Astra integrada. Chave para o antes: `?miolo=base`.

## O que fica do protótipo `?vila2=`, o que se reescreve e por quê

| Parte do protótipo | Decisão | Por quê |
|---|---|---|
| `World.vila2CoreOf` (marco pela ordem das jogadas, cache `{n, set}`) | **Sai.** Entra a regra pura de C3 (`villageCores`, `previewVillageCore`), com o cache por tabuleiro e tamanho da lista zerado nos mesmos pontos do `stageCache` | Invariante 3: o fantasma não mostrava o marco que a peça pousada mostrava |
| `computeMarkBoost` em `setTheme` | **Reescrito** em `Lib.applyTheme`, medido contra a casa mais alta **de todas as eras** | Com a escala constante no tema o marco passa de 1,6× em toda era sem refazer peças na virada de era (a era só troca a geometria das casas, `Pool.retarget`) |
| Marco do miolo = o kit esculpido mais alto do tema | **Fica** | É o dominante; os outros marcos sorteados seguem como estão (marcos menores, do tamanho de hoje) |
| Reserva de chão `clear(0,0) > 0,2 × markRoom` | **Reescrita**: a reserva e a fogueira acompanham a escala do marco do miolo; a pegada vai até raio 0,42 (`MARK_FOOT`) e o que passar vai só para a altura (`lift`) | Medido: acima de ~0,45 a casa dominante não cabe e a peça do miolo fica sem casas |
| Ritmo de alturas (`RITMO_COUNT`, radial) | **Fica, só para baixo**: miolo = altura de hoje, borda mais baixa | Nenhuma casa passa da altura de hoje, então a conta do marco não muda e o piso de porta do #241 continua valendo (o ritmo entra antes do piso) |
| Acento de cor (moinho verde-azulado, capela amarela) | **Sai** | Pedido da tarefa: sem cor de acento |
| Clareamento forte do chão (L* ≥ 88) | **Sai.** Fica uma dose leve: a terra sob as casas menos escura | L* 88 estoura de perto; as cores do tema não mudam, então `tests/legibility.ts` segue igual |
| Estados globais e 7 exports sem uso | **Saem** | knip |

## Peça que leva o marco (`canHost`)

Função só da peça: sem borda de rio nem de trilho, sem peça especial, não é o Centro, nem marco de era, sítio ou maravilha. O fantasma usa o mesmo predicado.

## Como o mundo refaz

O tamanho da vila do marco entra na assinatura de decoração da peça (`vsig`), ao lado do estágio da Paisagem viva. Quando muda (o marco trocou de peça ou a vila cresceu), a peça é refeita com o chão. A fila confere todas as peças de vila assentadas, não só as vizinhas: a que perdeu o marco pode estar do outro lado da vila.

## Paisagem viva

Com ela ligada, as casas sobem até +40% no estágio 3. O marco do miolo sobe pela mesma conta, só na altura (crescer na largura também tirava as casas da peça), para seguir acima de 1,6×.

## O que ficou para a A7

Onde a escala na largura não basta (Inverno, Egito, Provença, Nova Inglaterra), o marco ganha altura (`lift`, no máximo 1,26). É provisório: os marcos modelados no Blender (A7, com o Astra) já nascem na proporção certa e trocam a geometria pela mesma chave do kit, sem mexer na regra. No Brasil a peça do miolo fica só com a matriz e o adro, como já fica hoje quando a matriz sai no sorteio.

## Critério de pronto

- Teste novo (`tests/village-mark.ts`): monta peças de verdade de todos os temas em todas as eras e confere marco do miolo ≥ 1,6 × a casa mais alta medida; o fantasma e a peça pousada iguais.
- `tests/legibility.ts` e `tests/village-core.ts` verdes; triângulos dentro de +3%.
- Capturas 4K (3840×2160) antes e depois dos 9 temas, de dia, com uma vista de perto e a Baixa.
