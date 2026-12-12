---
name: medir-desempenho
description: Receita do Retalhos para medir o custo de uma mudança: orçamentos do smoke, contagem de draw calls, triângulos, instâncias, memória e programas de shader por software (stress.mjs, memoria.mjs, shaders.mjs), CPU de montar a peça, e a medida em GPU real com o #bench na RTX 3060 pelo navegador isolado do app do Claude. Use ao mexer em render, kits, vegetação, vida, pós ou qualidade, quando o smoke acusar orçamento estourado, ao subir um teto e ao investigar soluço, pausa ou memória que cresce.
---

# Medir desempenho

Sem GPU (o contêiner desenha por software) **o tempo e o FPS não valem nada**; contagens valem em qualquer máquina: draw calls, triângulos, instâncias, memória JS depois da coleta, programas de shader, bytes enviados à GPU. Tempo de quadro só em GPU real.

## O teto que vale

Os orçamentos do smoke (`BUDGET` em `scripts/smoke.mjs`, grupo `orcamento`) são a régua: 61 peças na Alta, 300 peças na Alta (mapa inteiro e de perto, `zoom` 7 no miolo) e na Baixa, memória depois de 3 reconstruções (`REBUILD`), bytes da vida por quadro e o tamanho do pacote.

```bash
npm run build
SMOKE_GROUP=orcamento node scripts/smoke.mjs     # ~10 min por software; imprime cada medida e a % do teto
node scripts/smoke.mjs buffers-de-vertice        # um caso só, pelo trecho do nome
```

Estourou? Se a mudança justifica o custo, suba o teto **no mesmo commit**, com a medida e o porquê na mensagem. **Regra prática:** mudança visual não sobe triângulos ou draw calls em mais de ~10% sem justificativa escrita. Antes de culpar a mudança, meça a `main` na mesma máquina.

## Outras medidas por software

Com o `dist` servido (`(cd dist && python3 -m http.server 4173) &`; `BASE` muda a porta):

| Comando | O que mede |
|---|---|
| `RUNS=300:high node scripts/stress.mjs` | carga: N peças pela IA, draw calls, triângulos, CPU por quadro (`EXTRA='&webgl'` no contêiner) |
| `node scripts/memoria.mjs "stress=300&quality=high&seed=42"` | memória JS depois da coleta e a origem dos vetores vivos (legível num build sem minificar; ver o cabeçalho) |
| `node scripts/shaders.mjs` | programas de shader compilados até poder jogar, por nível (o que segura a abertura e dá soluço) |
| `npm run cpu -- 120 classico` | CPU de montar uma peça (`buildTile`), com soma de verificação da geometria |
| `npm run terra:perf` | a regra da Terra contínua com 300 peças |

Na página, com `?debug` ou pelo console: `__stats` (último quadro), `__pools()` (lotes instanciados), `__ground()` (chão compacto), `__tiers().props` (malha de enfeites), `__arvores()` (árvores emprestadas), `__vbuf(n)` (buffers por malha), `__living()` e `__hills()` (filas de refazer), `__perf(s)`. Lista completa em `docs/GANCHOS.md`.

Armadilhas:
- Use a câmera fixa (`zoom=` e `segue=0`): o número oscila com o enquadramento e com o quadro da sombra.
- Em 1440×860 por software a câmera às vezes não assenta (`settling: "câmera"`): meça em 960×600 com `WAIT=30000`. `settling: "vazio"` é só o raio do entorno andando e não muda contagens.
- `?auto`, `?stress`, `?demo` e `?bench` marcam sessão de teste (não gravam save nem progresso).
- O WebGPU por software perde o dispositivo: meça pelo caminho WebGL2.

## GPU real

A referência é a RTX 3060 do Roger (`docs/propostas/otimizacao/BENCH.md`: 72 condições, nove temas, dia e noite, Alta e Ultra). Pela decisão D5 do `AGENTS.md`, uma thread pode abrir **o jogo publicado** (`https://rbizarello-lang.github.io/Dorf/#bench`, ou `#bench=relevo`, `#gpu`, `#debug`) no **navegador isolado do aplicativo do Claude** no computador dele, e nada além disso: nunca o Chrome dele nem site com conta logada. O `#bench` mede o Clássico e o Relevo nos níveis, com FPS mediano, p95, 1% low, JS e GPU por quadro, e tem o botão "Copiar". A medida entra em `BENCH.md` ou no relatório da frente, com a placa, o navegador e a data. Todo PR de visual ou de desempenho ganha essa medida logo depois do merge.

A bancada serial que gerou a matriz (`scripts/bench-real.mjs`, `scripts/resumir-bench.mjs`, `scripts/conferencia-real.mjs`, `scripts/pranchas-real.py`) roda no computador com GPU, não no contêiner.

## Onde está o resto

Níveis de qualidade, Auto, resolução dinâmica, economia de quadros, sombra guardada, aquecimento de shaders e a história das otimizações: `docs/DESEMPENHO.md` e `docs/propostas/otimizacao/PLANO.md`. Para investigar uma pausa ou um vazamento, a skill de terceiros `threejs-debug-profiler` e o `superpowers:systematic-debugging` ajudam; a malha que sai da cena vai para `retire` (invariante 10).
