# A8. Casas com acabamento de perto e casa leve de longe (proposta 9)

> **Executor (divisão de 18/12):** Claude. O Astra refina (um olhar, um ajuste) só se quiser, pela `CAIXA.md`. Antes de codificar, abra o PR com um plano curto: o que fica do protótipo, o que se reescreve e por quê (os protótipos são ensaios; aproveitá-los é decisão nova).

**Objetivo.** De perto, janela com vão e peitoril, porta recuada e telhado com relevo por material. De longe, uma casa leve de verdade: num mapa de 300 peças as casas somam ~21% dos triângulos do quadro. A parte de desempenho é a mais sólida; o acabamento de perto é bônus.

**Depende de:** o #241 na `main` (ele reescreve `wallGeometry`, `houseRoof`, `roofGeometry` e `applyTheme`, exatamente onde esta tarefa mexe).

**Arquivos:** `src/render/lib.ts` (`wallGeometry` em `:753`, `windowsFor` em `:340-410`, `roofGeometry`, `applyTheme`, `setEra` em `:3477-3490`), kits de casas em `src/render/kits/`, `src/render/world.ts` (`setFarTrees`, `:3186-3197`, faria a troca), `src/render/materials.ts` (se o relevo vier do material), `tests/vbuf.ts`, `scripts/smoke.mjs`.

**Hoje no código.** `Lib.farGeo` existe para árvores, arbustos, pedras, serras, culturas e marcos esculpidos, não para casas. As janelas acendem pelo atributo `glow` (`lib.ts:160-177`) e pelo recorte de altura em `decoMaterial` (`materials.ts:744-756`); `Lib.lit` detecta janela por `glow > 0,9` na geometria cheia.

**Protótipo de referência (`prototipo/`; vale o `rodada-2_r2-perto`).**
- **Aproveitar:** o peitoril (4 triângulos), a sombra de vão pintada no vidro, a faixa sob a verga, a troca da casa leve por era (`eraGeos[].far` entra em `farGeos`), o atributo `mat` dentro do buffer intercalado.
- **Reescrever:** a "casa leve" do protótipo é a casa de hoje (`farHouse` só pula o que o próprio acabamento acrescenta): **o ganho de −5,7% citado no relatório não sai deste diff.** A casa leve de verdade corta `trimParts`, a cruzeta e os detalhes, e mantém `glow = 1` nas janelas (na rodada 1 ela perdeu o amarelo das janelas, que dá vida à vila à noite). `surfaceRelief` varia o tom e o musgo por `instanceIndex`: fantasma e peça pousada divergem (invariante 3); use a semente da peça. `setPerto`, `setAcabamento`, `setLaneCode` e `farHouse` são estados globais de módulo.
- **Fora desta tarefa:** o material por face, o calçamento e o musgo do diff viram proposta à parte, depois.

**Critério de pronto.** Mapa de 300 peças na Alta com menos triângulos que hoje (meta do relatório: −5,7%); de perto, no máximo +3%; janelas acesas iguais à noite, de longe e de perto; `tests/vbuf.ts` cobrindo a geometria nova; sem estalo visível na troca de perto para longe (confira na RTX 3060, com zoom lento); tetos do smoke atualizados com o porquê.

## Atualização de 16/12

A casa leve de longe é a que mais ajuda a Baixa (sem pós e sem sombra): meça a Baixa também. Confira de perto em 3840×2160 (`../../referencias/estudo-1612/monitor-4k/NOTA.md`).
