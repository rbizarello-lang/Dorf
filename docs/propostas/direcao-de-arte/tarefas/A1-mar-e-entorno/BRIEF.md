# A1. Mar fundo, sombra de nuvem, lagoa no poço e entorno seco (propostas 1 e 6)

> **Executor (divisão de 18/12):** Claude. O Astra refina (um olhar, um ajuste) só se quiser, pela `CAIXA.md`. Antes de codificar, abra o PR com um plano curto: o que fica do protótipo, o que se reescreve e por quê (os protótipos são ensaios; aproveitá-los é decisão nova).

**Objetivo.** Hoje o mar é mais claro que a ilha e o olho vai para o entorno. Fazer a ilha ser o ponto mais claro e mais detalhado da tela: mar que escurece longe da costa, nuvem que faz sombra e reflexo no mar, poço que vira lagoa rasa e tabela de cor por tema. Nos temas de entorno seco, receita própria que não lave a imagem. É o maior ganho visual da proposta.

**Depende de:** A0 (o `boardClarity` do #241 já escurece e esfria o entorno seco; a receita seca é refeita em cima dele).

**Arquivos:** `src/render/materials.ts` (`makeVoidMaterial`, `slotFoot`, `sandLook`, `capimLook`, `shadowWithClouds`), `seaMap.ts`, `post.ts` (tabela de cor depois do `renderOutput`), `world.ts` (`setSurround`, `updateFrontier`), arquivo novo para o gerador da tabela e para o mapa dos poços, `src/themes/types.ts` e os temas.

**Hoje no código (main 49e1ccd).** Degradê do mar em `materials.ts:1743` (`smoothstep(0.1, 2.6, dd)`); névoa de longe `far` em `:1711` mistura o mar com o fundo a 85%; `makeVoidMaterial` não usa `cloudLight`; o `seaMap` é R8 de um canal (`seaMap.ts:46`); o poço só é detectado no modo fluido (`bayMouth`, `world.ts:2013`); só Egito (areia), Brasil e Provença (chapada) têm `surround` seco, a Capadócia cai no pergaminho; não há campo de tema para escurecer o entorno.

**Protótipo de referência (`prototipo/`).** O conjunto (`rodada-3_prototipo-junto.diff`, chave `?arte=`) tem tudo isto.
- **Aproveitar quase inteiro:** `render/lut.ts` (função pura, tabela 33³); a rampa do mar até 5,6 e a névoa de r+6 a r+20 (sem isso o degradê não aparece); o `WellMap` (R8 à parte, inundação a partir da borda do tabuleiro, só do tabuleiro final) para a lagoa; a sombra e o reflexo de nuvem no mar; a intensidade da tabela caindo à metade à noite.
- **Reescrever:** `themes/arte.ts` com `arteDoTema(theme.id)` é tabela por id (invariante 8): vira campo opcional de `Theme`; o gate `ARTE_URL` lido na carga de `materials.ts` e `post.ts` (invariante 12): a chave vem do `main.ts`; `shadowWithClouds` passou a devolver `vec3` para todos os materiais: confira tipo e custo em todos os que o usam.
- **Descartar:** a chave `duna`, global, que clareia a areia e piora Egito e Brasil (o júri preferiu o jogo atual nos quatro temas secos com o pacote).

**Lacunas a fechar.**
1. Piso da lagoa por tema; no Inverno o júri ainda viu "poço escuro no buraco central".
2. Qualidade Baixa sem pós: diga o que ela recebe (mar novo no material, sem tabela de cor) e meça a separação nela.
3. Noite medida em Oriente e Inverno, não só na Holanda.
4. Se a tabela soma ou substitui `Theme.grade` e `atmos.filter`; decida e documente no campo.
5. Receita seca (proposta 6) como dado por tema, refeita sobre o `boardClarity`: escurecer o entorno ~25%, sem tabela de cor, sem duna. Ponto de partida medido: Egito −11,1; Capadócia −17,5; Provença −12,0; Brasil −9,9 (separação ilha × entorno). Brasil pede ajuste de cor (o entorno ficou oliva). Alpes e Nova Inglaterra ficam com o pacote do mar (o júri preferiu).

**Critério de pronto.**
- Separação ilha × entorno (L* médio da ilha menos o do entorno, receita do relatório: semente 11, 45 peças, Alta, 1440×860): ≥ 0 na Holanda e no Oriente e ≥ +8 no Inverno, de dia, na hora dourada e à noite. Nos secos, melhor que hoje em todos.
- Smoke verde; programas de shader dentro de `[59, 68]`; draw calls iguais.
- Teste do gerador da tabela (determinismo, sem NaN), teste da detecção do poço (no molde de `tests/inner-bays.ts`), campo novo em `tests/themes.ts`.
- Espuma da costa conferida com minutos de mundo: tem de ser lenta.
- Atrás de uma chave até o Roger ver na placa dele; capturas antes e depois em todos os nove temas.

**Medir na RTX 3060:** `#bench` com e sem a chave, Alta, 1080p e 1440p, 61 e 301 peças; o relatório estimou menos de 0,1 ms.

## Atualização de 16/12 (estudo da rodada 3): Baixa e 4K

- **A Baixa não tem pós.** Tudo o que separa a ilha do entorno (degradê do mar, mar mais escuro longe da costa, escurecimento do entorno seco) vai no material ou no dado do tema; no pós fica só o acabamento (tabela de cor). Medido no protótipo de 15/12: só a parte do material leva a Holanda na Baixa de −3,6 para +0,1. **Decidido pelo Roger em 16/12: "Sim, no material".** Detalhes e medidas em `qualidade-baixa/`.
- **Base nova:** na fila do Astra (`a68b592` + `d209473`) a separação da Holanda é −15,2 na Alta e −10,8 na Baixa. Brasil e Provença já têm entorno próprio (`chapada`); Capadócia, Alpes e Nova Inglaterra usam o padrão (pergaminho). Meça a receita seca de novo em Brasil e Provença (`referencias/estudo-1612/CORRECOES-numeros.md`, item 3).
- **Critério a somar:** na Baixa, Holanda, Oriente e Inverno sobem pelo menos 3 pontos de separação; os outros seis não caem; chamadas e triângulos da Baixa iguais aos da base (Holanda: 69 e 147.803).
- **4K:** confira também em 3840×2160 de buffer (`referencias/estudo-1612/monitor-4k/NOTA.md`).
