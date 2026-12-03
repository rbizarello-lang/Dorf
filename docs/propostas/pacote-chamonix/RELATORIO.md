# Pacote de lugar: Chamonix (piloto, 03/12/2026)

Pedido do Roger (02/12/2026): usar elementos tirados de lugares reais como material do Retalhos. Linha escolhida por ele
em 03/12/2026: **fontes limpas no jogo público e uma versão privada, só no PC dele, com as pinturas do Minimus**
(que são derivadas do Google e não podem ir para este repositório, que é público e tem o Pages ligado).

## O que mudou no jogo público

As três casas de Chamonix (chalé, hospedaria e anexo) passaram a ter peso, proporção e altura medidos no lugar real.
As cores não mudaram.

- **Fonte:** 2.245 pegadas de prédios do centro de Chamonix (caixa 6,855 a 6,885 E, 45,915 a 45,932 N) na Overture
  Maps, release 2026-11-18.0; 98% delas vêm do OpenStreetMap. Licença ODbL: o crédito
  "© OpenStreetMap contributors, Overture Maps Foundation" aparece na ajuda do jogo (aba Básico) quando o tema é
  Chamonix (`Theme.credit`). Só entram no repositório os números agregados (`medidas.json`), não o banco.
- **Tipos:** chalé = casa, casa isolada e pegada sem classe de 45 a 260 m²; hospedaria = hotel, apartamentos, comércio,
  escola e pegada sem classe de 260 m² ou mais; anexo = garagem, abrigo, telheiro e pegada sem classe abaixo de 45 m².

| Tipo | Participação | Área (mediana) | Comprido/largo (quartis) | Altura (quartis) |
|---|---|---|---|---|
| Chalé | 57% (era 51%) | 102 m² | 1,18 a 1,76 | 4,1 a 5,5 m |
| Hospedaria | 14% (era 32%) | 401 m² | 1,25 a 2,08 | 5,5 a 8,9 m |
| Anexo | 29% (era 17%) | 26 m² | 1,20 a 2,17 | 2,2 a 3,4 m |

- **No código:** `HouseKind.kx`, `kz` e `sy` (faixas de largura, profundidade e altura da casa; `types.ts`) trocam as faixas
  fixas de `addHouse` (`tileBuilder.ts`). O sorteio gasta o mesmo número do gerador, então o resto da peça não muda e o
  tema sem esses campos sai igual (os 27 testes passam). As faixas saem da razão medida dividida pela razão do corpo do
  kit (chalé 0,14 × 0,12; sobrado 0,17 × 0,12; anexo 0,12 × 0,12) com `kz` de 0,85 a 1.
- **Concessões:** o anexo para em `kx` 1,6 (a medida pedia 2,0) para não invadir o lote vizinho, que é medido por um raio
  só (`houseR`). A hospedaria real tem quatro vezes a área do chalé; no jogo ela segue só um pouco maior, como sempre
  (encher a vila de blocos grandes apagaria a leitura das casas). A altura relativa da hospedaria já batia (1,4× o chalé);
  a do anexo caiu para ~0,56× com `sy` de 0,53 a 0,83. O telhado do chalé e do anexo já era de duas águas, como 46 dos
  58 prédios com forma de telhado anotada no vale; a hospedaria segue de quatro águas (só 6 anotadas, pouco para mudar).
- **Antes e depois no mesmo build:** `?casas=base` (ou `#casas=base`) volta às casas escolhidas à mão
  (`Theme.housesBefore`). Pranchas: `antes-depois-perto.jpg` e `antes-depois-medio.jpg` (semente 7, 40 peças, Alta, WebGL2).

## O que faltou nas fontes limpas

- **Cores:** o OpenStreetMap quase não anota cor de telhado nem de fachada em Chamonix (1 telhado e 3 fachadas no vale
  inteiro). Fotos livres (Wikimedia Commons) não abrem a partir da nuvem: o proxy recusa. A medida de paleta em foto livre
  fica para uma rodada no PC do Roger (o Dorf/Grok pode baixar as fotos e medir), com licença e autor de cada foto anotados.

## A versão privada

`node scripts/privado.mjs <pacote.json>` (ou `npm run privado -- <pacote.json>`) monta o jogo em `dist-privado/`
(ignorada pelo git) com as cores de parede e telhado de um pacote que mora **fora** deste repositório, e põe um selo
vermelho na tela com a atribuição ao Google.

- O pacote de Chamonix é gerado no Minimus (repositório privado) por `ia/retalhos/cores_chamonix.py`, a partir das 15 casas
  pintadas do lote 27, e fica em `Minimus-mundus/acervo/retalhos/chamonix-privado.json`. Só traz cores em hexadecimal.
- Travas: o script recusa um pacote de dentro do repositório, recusa campo que não seja cor e exige o selo com "Google";
  no build de sempre `__PRIVADO__` é `null` (`vite.config.ts`), e `scripts/sem-privado.mjs` (no `npm run check`, na CI e
  no Pages) falha se o `dist/` levar o selo. Nada da versão privada pode ir para a `main` nem para uma prévia publicada.
- Para jogar no PC: no Retalhos, `npm install`, `node scripts/privado.mjs ../Minimus-mundus/acervo/retalhos/chamonix-privado.json`,
  `(cd dist-privado && python3 -m http.server 4174)` e abrir `http://127.0.0.1:4174/?theme=chamonix`.

## Próximos passos possíveis

1. Medir a paleta em fotos livres no PC do Roger e trocar as cores públicas.
2. Formas além da proporção: telhado de meia-água e sacadas de madeira dos chalés, se as fotos confirmarem.
3. Colmar como oitavo tema, com o mesmo método.
