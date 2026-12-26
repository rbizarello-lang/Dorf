---
name: novo-tema
description: Use ao acrescentar um tema, refazer a identidade de um tema inteiro ou ligar um mecanismo de `Theme` num tema, mesmo sem a palavra "tema" no pedido. Passos, campos que todo tema precisa ter, testes que cobram todo tema e capturas.
---

# Tema novo ou tema refeito

O renderizador desenha os kits e o tema escolhe e colore (invariante 8). O que nenhum kit faz vira kit novo (skill `novo-kit`) ou campo opcional de `Theme` que outro tema também possa usar.

## Antes de começar

- Tema que entra ou sai fica com o Roger (`AGENTS.md`, "Merge e PR"): PR pronto, com capturas e revisão, sem merge.
- Leia `src/themes/types.ts` (o esquema comentado de tudo que um tema escolhe) e, para os mecanismos opcionais, `docs/MECANISMOS.md`. Campo ausente = o tema sai exatamente como saía: é assim que se liga uma coisa num tema sem mexer nos outros.
- Para pesquisa histórica e a lista de kits que faltam, `docs/TEMAS.md`; para o estudo de cada frente (arquitetura, vegetação, luz, aves), `docs/propostas/<frente>/`.

## Passos

1. Copie o tema mais parecido de `src/themes/` para `src/themes/<id>.ts` e acrescente-o a `THEMES` em `src/themes/themes.ts` (a Holanda fica primeiro: é o padrão). O menu agrupa pelo campo `period` sozinho.
2. Troque `id`, nomes, cores, kits e a gradação (`grade`: tom das sombras, dos realces e saturação).
3. Dê ao tema o que todo tema tem hoje, para ele não ler como cópia: casas por era (`houses`, `early`, `roofAt`, `trimAt`), marco e Centro (`landmark`, `center`), mata própria (`forest`, com formas que só ele usa), as duas aves (`migration` e `skyBirds`), a luz de rua (`streetLight`), os detalhes vivos (`details`), a fauna e, se couber, relevo e cordilheira (`relief`, `relief.range`).
4. Kit novo que o tema pede: skill `novo-kit`. Destaque (marco, maravilha, segredo) é esculpido com `kits/escultura.ts` e tem tamanho de jogo; nada de elemento montado de caixas.
5. `rules` próprias só se o tema mudar a regra: aí rode `npm test` (o `tests/logic.ts` joga todos os `THEMES`) e leia a skill `mudar-regra` (mudar as `rules` de um tema que já existe altera o replay e pede `SAVE_VERSION`).
6. Acrescente o tema em `scripts/screenshots.mjs` e `scripts/weather.mjs`.

## Ao refazer um tema que já existe

Guarde o de antes no campo de volta, para a chave de URL mostrar antes e depois com o mesmo build: `archBefore` (`?arquitetura=base`), `floraBefore` (`?vegetacao=base`), `groundBefore` (`?chao=base`), `birdsAdded` (`?aves=base`), `iceBefore` (`?gelo=base`). Nos temas claros (neve) a poça das luzes estoura: use `Theme.diorama.lamps` menor (o Inverno usa 0,5).

## Os testes que cobram todo tema

| Teste | O que acusa |
|---|---|
| `tests/legibility.ts` | telhados e paredes contra o chão da vila (ΔE), vila como foco de valor, terrenos legíveis à noite; tema fora da regra vai para `VILLA_PENDING` com o motivo |
| `tests/flora.ts` | cada árvore monta e cabe no orçamento; nenhum par de temas com mais de 40% da mata nas mesmas formas (`MAX_SHARED`); todo tema com 15% de formas próprias (`MIN_OWN`, ou `OWN_PENDING` com o motivo) |
| `tests/aves.ts` | todo tema tem o bando de arribação e as aves do lugar, sem dois temas com o mesmo par |
| `tests/luzes.ts` | a luz de rua monta, fica de pé, acende e cabe em 180 triângulos |
| `tests/street-things.ts` | a feira do passeio na rua: ao menos quatro mercadorias do lugar em `details.wares`, e cada enfeite com forma de perto no lugar e no teto |
| `tests/details.ts` | os detalhes vivos crescem por camada sem mexer no que já estava |
| `tests/themes.ts`, `tests/eggs.ts`, `tests/hud-text.ts` | catálogo, ids antigos, gatilhos dos segredos e a pista de cada um no Almanaque |

Rode `npm test` e depois `npm run check`.

## Conferir

- `?gallery&theme=<id>` mostra todos os kits lado a lado; `?gallery=casas&theme=<id>&era=0..3` as casas de cada era.
- Capturas de dia, hora dourada e noite, de perto e com o zoom aberto, com `?silhueta` e `?valor`: skill `conferir-visual`.
- Cada espécie de `fauna` e cada estilo de portal é um lote, um draw call a mais onde aparece: meça com a skill `medir-desempenho` (regra dos ~10%).
- Nenhum mecanismo de tema mexe em regra, pontuação ou replay: sem `SAVE_VERSION`. Um segredo que mude pontos ou peças já não é segredo, é regra.

## Documentar

`README.md` (lista de temas), `docs/TEMAS.md`, a contagem de temas no `AGENTS.md` e, para a frente, um `RELATORIO.md` curto em `docs/propostas/<frente>/` com as pranchas.
