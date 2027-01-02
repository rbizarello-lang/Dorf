# Amostragem de quadros, transferências e picos de sombra (etapa 1, 01/01/2027)

## O que estava errado

1. **O pico não via a maior parte dos quadros.** `peak()` lia 10 vezes, a cada 200 ms, `window.__stats`, que o `main.ts` publica a cada meio segundo. Na mesma página (61 e 301 peças, Alta, WebGL2, três rodadas cada), as 10 leituras viram de 2 a 5 retratos diferentes, e o primeiro deles podia ser anterior ao intervalo. Sem retrato com sombra em 30 s, só saía um aviso e a medida baixa passava. Um quadro que refaz a sombra tem 190 a 193 chamadas e 425 mil triângulos com 61 peças; sem a sombra são 119 a 121 e 295 mil (−37% e −31%). Com 301 peças: 193 e 1,64 milhão contra 127 e 1,14 milhão. Numa placa a 60 qps, um retrato a cada 0,5 s vê 1 quadro em 30.
2. **A vida dividia duas coisas diferentes.** O numerador saía de dois retratos de `__stats` (cada um até meio segundo atrasado) e o divisor eram 40 `requestAnimationFrame`. No caso de 61 peças, uma rodada antiga deu 16,3 KB por quadro e a nova 18,4 (a antiga, 11% abaixo, provavelmente por esse atraso); na mesma página, em seis rodadas, as duas formas diferiram de 0 a 2%.
3. **Sombra por quadro.** `shadowDraws` já é zerado a cada `tick` (`world.ts`); acumulado é só `shadowPasses`. O defeito era a amostra, não o contador.
4. **Transferências.** Os lotes da vida não são recortados pela câmera (`frustumCulled = false`), e o que o jogo conta bate com o que chega à placa nos mesmos vetores (`bufferSubData` e `writeBuffer`). O que o jogo não conta é a matriz do quadro anterior (TRAA, Alta): mais 15 KB por quadro com 61 peças e 22 KB com 301. O envio real da vida na Alta é de uns 34 KB por quadro com 61 peças e 48 KB com 301. Isso pesa na meta de 26 KB da etapa 2.

## Como é agora

`World.tick` entrega o `World` a `window.__quadro` no fim de cada quadro, se alguém o definiu (19 bytes a mais no pacote comprimido: 1.189.565 de 1.190.000). `scripts/quadros.mjs` registra cada quadro e, sem usar código do jogo, conta os desenhos no canvas do mapa: textura nova do `getCurrentTexture` no WebGPU; chamada da página que desenha no framebuffer padrão no WebGL2. O canvas da pilha fica de fora. O caso falha se algum quadro não tiver exatamente um desenho, se faltar um `tick` na sequência ou se, fora da Baixa, nenhum quadro refizer a sombra.

`renderer.info.render` é zerado a cada `tick` (`autoReset = false`) e inclui os passes de sombra e de pós do renderizador do mapa; a pilha tem renderizador próprio.

## Os oito casos

Holanda, semente 42, Zen com a Paisagem viva, `?stress` (60 e 300 jogadas), 960×600, SwiftShader; 12 quadros por intervalo. Pico e mediana coincidiram (diferença de até 2%, salvo 61 Baixa, 2,3%), então vai um número só.

| Caso | Contados | Desenhados | Diverg. | Com sombra | Chamadas com / sem sombra | Triângulos com / sem sombra | Vida contada (KB/quadro) | Enviada (+ anterior) | Tempo |
|---|---|---|---|---|---|---|---|---|---|
| 61 Alta WebGPU | 12 | 12 | 0 | 3 | 192 / 119 | 424.685 / 292.308 | 18,0 | 18,0 (+15,0) | 235 s |
| 61 Alta WebGL2 | 12 | 12 | 0 | 2 | 194 / 120 | 427.307 / 293.382 | 18,3 | 18,3 (+15,2) | 60 s |
| 61 Baixa WebGPU | 12 | 12 | 0 | 0 | — / 90 | — / 250.242 | 10,6 | 10,6 (+0) | 42 s |
| 61 Baixa WebGL2 | 12 | 12 | 0 | 0 | — / 90 | — / 250.884 | 11,1 | 11,1 (+0) | 21 s |
| 301 Alta WebGPU | 12 | 12 | 0 | 2 | 193 / 127 | 1.636.333 / 1.144.039 | 26,1 | 26,1 (+21,8) | 365 s |
| 301 Alta WebGL2 | 12 | 12 | 0 | 2 | 193 / 127 | 1.636.491 / 1.144.197 | 26,0 | 26,0 (+21,7) | 105 s |
| 301 Baixa WebGPU | 12 | 12 | 0 | 0 | — / 101 | — / 1.060.647 | 22,0 | 22,0 (+0) | 109 s |
| 301 Baixa WebGL2 | 12 | 12 | 0 | 0 | — / 101 | — / 1.059.383 | 22,3 | 22,3 (+0) | 34 s |

No 301 Alta WebGPU o preparo dos materiais não terminou em 300 s por software (aviso do smoke); a contagem bateu assim mesmo.

## Orçamentos: medida velha × nova, no mesmo jogo

Uma rodada de cada, no contêiner. Nenhum teto mudou e nenhum estoura.

| Medida | Velha | Nova | Teto |
|---|---|---|---|
| 61: chamadas | 193 | 193 | 198 |
| 61: triângulos | 392.917 | 399.301 | 432.000 |
| 61: vida (KB/quadro) | 16,3 | 18,4 | 26 |
| 300 Alta: chamadas | 193 | 193 | 213 |
| 300 Alta: triângulos | 1.636.175 | 1.636.491 | 1.690.000 |
| 300 Alta de perto: chamadas | 280 | 281 | 308 |
| 300 Alta de perto: triângulos | 3.782.703 | 3.801.600 | 4.410.000 |
| 300 Baixa: chamadas | 101 | 105 | 118 |
| 300 Baixa: triângulos | 1.059.225 | 1.066.291 | 1.143.000 |

Programas, instâncias, chão e memória saíram iguais.

## Prova de que pega erro

`SIMULA=... node scripts/smoke.mjs quadros-61-alta-webgl2`, os três terminam em `FALHOU`:

- `quadro` (o 3º quadro não é contado): "quadros contados 12, desenhados 13: 1 quadro(s) sem exatamente um desenho, 1 fora da sequência";
- `sombra` (o primeiro quadro com sombra não é contado): a mesma falha, com um quadro de sombra a menos no resumo;
- `cega` (a sombra refeita não é vista; com `SOMBRA_TIMEOUT=60000`): "nenhum quadro refez a sombra em 60 s; o pico não foi visto".

## Como repetir

```bash
npm run build
node scripts/smoke.mjs quadros-                  # os oito casos (~16 min nesta máquina)
SMOKE_GROUP=orcamento node scripts/smoke.mjs     # os orçamentos (~8 min)
```

Na CI os oito são dois grupos, `medicao-61` e `medicao-301`. Juntos num job só levaram de 15 a 30 min conforme o runner, e em 02/01/2027 um runner lento foi cortado aos 30 com os oito casos já aprovados; nesse runner, os de 61 levaram 11 min e os de 301, 16. Nada foi medido em placa de vídeo real.
