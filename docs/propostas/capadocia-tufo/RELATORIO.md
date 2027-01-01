# Capadócia: pátios e moradias no tufo

Proposta e código do Astra, integrados sobre a `main` b8bd4ca (#430). A vila reúne as casas em torno de um pátio e liga as ruas por lajes de pedra; onde há lugar, a passagem recebe um maciço habitado, com duas, três ou quatro moradias em alturas diferentes, terraços e escadas. É só aparência: pontuação, população e save não mudam.

![A mesma partida antes e depois, nas sementes 206, 202 e 203, e a 202 de noite](antes-depois.jpg)

## Como conferir

`#webgl&theme=capadocia&quality=high&time=day&segue=0` mais:

- `&seed=206&auto=68&at=1,3&zoom=5.8&yaw=-0.827` (o caso aprovado com o Astra);
- `&seed=202&auto=70&at=-1,-3&zoom=5&yaw=-0.8` (de dia e com `time=night`);
- `&seed=203&auto=70&at=2,3&zoom=5&yaw=-0.3`.

## O que mudou em relação ao pacote do Astra (para a auditoria dele)

1. **O maciço escolhe o lugar antes das casas.** No pacote ele procurava chão depois que as casas do pátio já estavam postas, e quase nunca sobrava: 2 em 600 peças de vila sorteadas, 2 em 54 partidas de 70 peças, mesmo com a chance em 100%. Agora o volume dele é o primeiro lote e a maior moradia que couber encosta nas costas da ombreira: 40 em 600 peças, 8 em 24 partidas (cerca de uma em três). A chance do tema (36%), os pesos (40, 40 e 20), as folgas e o limite de desnível são os do Astra. Se nenhuma rua servir, a vila fica com o pátio sem maciço; se nem todos os lotes couberem, fica como era. O caso aprovado (semente 206) saiu igual.
2. **O encurtador das funções matemáticas pega também `Math.PI` e `Math.imul`** (`scripts/matematica-plugin.mjs`), com teste. Sem isso o pacote comprimido passava do teto em 0,1 KB.
3. **Conflito com o #430** resolvido na linha do `shadeFirst`: valem as duas regras, `crop:` e o mosteiro fora do corte da sombra e `tuffArch:4` com 98,5% da área.

## Conferido

- `tests/tuff-arch.ts`: portas, vão, os dois apoios e o contorno da sombra nos três modelos. `tests/tuff-courts.ts`: casas e telhados preservados, emendas de rua nos seis giros, maciço fora de todo beiral, sempre com moradia encostada, a rocha de trás fechada para quem anda, e a frequência dele.
- A rua passa livre sob o arco: a grade de circulação mede cada ombreira em separado e conhece a rocha que a liga à moradia de trás, então ninguém anda por dentro da pedra. As escadas são só desenho.
- De noite as janelas acendem; na Média, a composição das vistas conferidas é a mesma (em outras peças, a qualidade já mudava as casas de lugar, e o maciço pode mudar junto; o #392 resolve).
- Custo nas vistas de cima (WebGL2 por software, Alta, 1000 × 600): até 2 chamadas de desenho a mais, e de −1,3% a +0,4% de triângulos. Semente 206, 213 chamadas nas duas e 1.219.877 para 1.204.582 triângulos; semente 202, 230 para 232 e 1.171.056 para 1.166.424; semente 203, 234 para 236 e 1.431.317 para 1.436.302.
- Montar uma peça de vila passa de cerca de 0,8 para 3 ms, em média, no Node; só no momento em que a peça é montada.
- Medida na RTX 3060: fica para a próxima rodada da placa (`docs/propostas/otimizacao/ROTEIRO-RTX.md`). As medidas que o Astra fez lá, sobre a 192947b, foram de carga de desenho, sem conclusão sobre quadros por segundo.

| Pacote do jogo | HTML em bytes | gzip em bytes |
|---|---:|---:|
| `main` b8bd4ca | 3.426.887 | 1.188.316 |
| Com o tufo | 3.395.716 | 1.189.942 |

Os tetos (3.430 e 1.190 KB) não mudaram. A folga comprimida fica em 58 bytes; o PR da limpeza do pacote devolve 5,4 KB.

## De fora

Interior visitável, circulação nas escadas e escala nova das casas.
