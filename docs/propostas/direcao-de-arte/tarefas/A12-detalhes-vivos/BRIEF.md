# A12. Detalhes vivos que respondem ao vento e ocupam o mar (aprovada pelo Roger em 16/12)

> **Executor (divisão de 18/12):** Claude. O Astra refina (um olhar, um ajuste) só se quiser, pela `CAIXA.md`. Antes de codificar, abra o PR com um plano curto: o que fica do protótipo, o que se reescreve e por quê (os protótipos são ensaios; aproveitá-los é decisão nova).

**O Roger aprovou em 16/12: entra na fase 4**, depois da A4 (um vento só), junto da A11. As pás e o pano leem a rajada da A4.

**O que é.** Dois sinais de vida que faltam hoje, sem sistema novo:
1. **Pás, fumaça e pano seguem a rajada.** As pás dos moinhos giram com velocidade fixa sorteada; as bandeiras dos Centros, a do barco e o varal são geometria parada; a fumaça lê o vento só ao nascer. Proposta: pás com `base × (0,55 + 0,9 × rajada)`, fumaça que deita com a rajada, um lote pequeno `flag` para o pano.
2. **Veleiros ao largo.** Nos temas com mar (Holanda, Inverno, Oriente) o entorno ocupa ~40% da tela e não tem nada que se mova além da água. Proposta: um a três veleiros cruzando longe da costa, devagar, com `Life.passage` e o barco que já existe.

**Tudo o mais** (contagem de vida de hoje, cuidados com as invariantes 3 e 13, `tests/vbuf.ts`, movimento reduzido, foto e vídeo, lacunas e critério de pronto: no máximo 2 chamadas a mais, menos de 1% de triângulos, `__sceneSig()` igual, pás 40% mais rápidas no vento forte, veleiro visível metade do tempo sem cruzar a ilha nem o relevo, pano a menos de 15° do vento) em `BRIEF-estudo-1612.md`. Não há protótipo.

**Arquivos:** `src/render/life.ts`, `world.ts`, `materials.ts`, `lib.ts`.
