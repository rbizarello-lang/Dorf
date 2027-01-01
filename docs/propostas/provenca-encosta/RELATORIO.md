# Provença: rua de meia encosta e contenção de pedra

Proposta do Astra (alternativa B como padrão, C ocasional), portada por intenção para a `main` b8bd4ca (#430): o protótipo é de antes da vila com centro (#389) e o trecho do `tileBuilder.ts` mudou. É só aparência: pontuação e save não mudam.

![Antes e depois: a chegada da igreja, o muro de arrimo e a lavanda](antes-depois.jpg)

## Como conferir

`#webgl&theme=provenca&quality=high&time=day&segue=0&auto=70` mais:

- `&seed=48&at=1,-3&yaw=-0.3&zoom=4`: a casa sai da frente e a rua chega à porta da igreja;
- `&seed=27&at=2,-3&yaw=2.4&zoom=4`: o muro de pedra seca ao pé do degrau (caso natural da alternativa C);
- `&seed=5&focus=2&zoom=7&yaw=-0.5`: a lavanda, igual.

## Regra

`Theme.hillsideStreet` vale no miolo da vila com as seis bordas de vila. A rua de chegada ao marco faz a curva, presa nos dois extremos, e as casas da beira recuam para ela passar; as de fileira andam juntas. Quem atravessa a própria rua dá meia-volta com a porta e a chaminé e continua de frente para ela. Sem lugar, a curva diminui, troca de lado ou não sai. Onde a encosta faz um degrau de 0,09 ou mais, um muro curto de pedra seca, de até quatro fiadas, acompanha o pé dele.

## O que mudou em relação ao protótipo (para a auditoria do Astra)

1. **Nenhuma casa se perde.** No protótipo a curva entrava no sorteio dos lotes, e 12 de 55 miolos perdiam casa (até 5 para 3). Agora as casas nascem como sempre e só depois recuam.
2. **A contenção lê a encosta de verdade.** O protótipo media só os níveis do modo Relevo, que são zero no jogo comum: por isso a C só apareceu no ensaio dirigido. Lendo a encosta com as vizinhas ela nasce sozinha, 21 vezes em 60 partidas. Rente à rua ela lia como pedra perdida; ao pé do degrau lê como arrimo.
3. **A fumaça acompanha a casa que recua** também em peça plana.
4. **Defeito corrigido:** o tom do muro alterava a cor de rocha guardada para o tema inteiro, um pouco a cada peça montada.

## Conferido

`tests/hillside-street.ts`, em 10 partidas de 70 peças: 431 peças fora da aldeia inteira saem idênticas, 308 delas com lavoura; mesmas casas, cores e telhados; nenhuma casa recuada por cima de outra; fileira inteira junta; nenhuma planta sob as paredes; nenhuma rua por dentro de casa que recuou, e toda casa que olhava para a rua continua de frente para ela; a fumaça no mesmo ponto da casa; a rua sai do meio da borda; nenhum muro na rua; remontar dá a mesma peça. Nos catorze miolos das dez partidas a rua fez a curva, e em oito saiu muro.

Custo na semente 27 (WebGL2 por software, Alta, 1000 × 600): 156 chamadas nas duas, 1.545.197 para 1.548.344 triângulos. Pacote sozinho: 3.429.031 bytes, 1.189.425 comprimidos (tetos de 3.430 e 1.190 KB); para caber, saiu o CSS de três molduras que nenhum tema usa, corte idêntico ao do #432. Junto com a Capadócia, precisa da limpeza do pacote (#432).

`tests/lavender-seams.ts` (01/01/2027, sementes 5, 13, 27 e 44, Alta e Baixa): nas emendas entre peças de lavanda a cultura é a mesma, as fileiras seguem um rumo e uma fase só, há planta perto da divisa dos dois lados, o chão tem a mesma cor e pintura, e a rua de meia encosta não muda a lavoura.

## De fora

Medida na RTX 3060. Mais degraus e muros em peças que não são miolo da aldeia.
