# A4. Estação e hora em fusão, e um vento só: relatório (18/12/2026)

Executor: Claude (divisão de 18/12). Base: `main` em `f84f8e9`. Tudo atrás de chave até o Roger ver na RTX 3060: `?fusao=1` (ou `#fusao=1`) e `?vento=1` (ou `#vento=1`). Sem as chaves o jogo fica como estava.

## Plano: o que ficou dos protótipos e por quê

| Do protótipo | Decisão | Por quê |
|---|---|---|
| Relógio do mundo para a estação (`SEASON_TAU = 5`, rodada 1 de movimento) | **Fica a duração, muda a curva.** 5 s do mundo numa curva com entrada e saída paradas (`fadeEase`, smootherstep), não uma exponencial | A exponencial chega a 95% só em 15 s e nunca termina, então a economia de quadros não voltava a dormir; a curva fecha em 5 s, exatamente na estação nova |
| Mistura circular `min(|s|, |s−4|)` só na primavera | **Fica, e passa a valer para tudo.** O material lê a primavera dando a volta e mede o outono por `|s−2|`, com `smoothstep(0, 1)` | Com `smoothstep(0, 1)` os pesos andam juntos com a troca; nas estações inteiras o resultado é o mesmo de antes (1 na própria, 0 nas outras), então sem a chave nada muda |
| Cor da folha, do chão e `bandRest` trocando duro no meio (`k = 0,5`) | **Reescrito.** Cada traço mistura a quantidade, e a cor é a média pesada por ela (`mixLook`); a palha dos canteiros virou quantidade | Era o salto que o brief pediu para fechar |
| `seasonVals` criando `Color` e `Vector4` a cada quadro | **Reescrito.** Duas cores fixas no módulo; os uniformes só mudam quando a estação desenhada muda | Lixo por quadro |
| Regra de não animar contando peças, sem teste | **Reescrita como regra pura** (`core/worldRhythm.ts`, `stepSeason`) com teste (`tests/ritmo.ts`): anima só com uma peça a mais e a estação seguinte; a reconstrução (carregar, desfazer, outra partida, tema) chama `applySeason(true)` e põe no lugar | O brief pedia teste |
| `Math.round(U.season.value) % 4` na fumaça e nas flores | **Fica**, como `seasonIndex` | Igual |
| Hora em 8 s | **Feito** (o protótipo só tinha ganchos): troca para o céu novo numa curva de 8 s reais a partir do céu de agora; no meio de outra troca, parte de onde ela estava | Pedido de ritmo calmo; a hora segue o tempo real (invariante 13) |
| Janelas em onda, pouso com peso, poeira | **Fora.** O pouso é da A3 (thread "Pouso"); as janelas em onda foram descartadas no próprio relatório | |
| `?vento=1` da rodada de 16/12 (`gustAt`, nuvens e névoa a favor) | **Fica a ideia, com três correções**: a chave passa pela lista do `main.ts` e do hash (invariante 12); a leitura do ruído no vértice tem nível de mip explícito (`level(0)`, exigido no WebGPU); o quadro anterior lê o caminho do vento do quadro anterior (`windDrift − wind × dt`), para o vetor de movimento do TRAA (invariante 9) | Lacunas 1 e 2 do brief |
| Nuvens altas (`clouds.ts`) | **Feito.** Os calombos dos cúmulos andavam por conta própria, num rumo fixo; agora andam com as nuvens | Lacuna 7 do brief |
| `__tempo(s)` | **Fica**, com a direção do vento tirada da mesma função do `tick` (`windAngle`) | Conferir minutos de mundo |
| Fumaça que deita com a rajada, ondulação do mar | **Fora da A4.** A fumaça vai na A12 (que mexe nos detalhes vivos); o mar é da thread "Pintar a luz, o mar e o foco" | Arquivos de outras frentes |

## O que mudou

- `src/core/worldRhythm.ts` (novo, puro): `windAngle`, `WIND_SPEED` e `WIND_FREQ` (velocidade e frequência de cada camada do vento), `fadeEase`, `stepSeason`, `seasonAnimates`, `seasonFading`, `seasonIndex`, `SEASON_FADE` (5 s do mundo) e `HOUR_FADE` (8 s reais).
- `world.ts`: `applySeason` lê a estação contínua; `stepSky` com a curva de 8 s quando `fade`; `settlingWhy` conta a troca de estação (a economia de quadros desenha a taxa cheia só enquanto ela anda); `holdSky` e `skip` para os ganchos.
- `materials.ts`: `U.oneWind`; `gustAt` (a rajada larga do chão lida no vértice) dobra copas e plantações; `cloudDrift` no rumo do vento; `seasonFoliage` com a primavera dando a volta.
- `atmosphere.ts` (névoa a favor do vento) e `clouds.ts` (calombos com as nuvens), só com `U.oneWind`.
- Ganchos `__vento`, `__fusao`, `__estacaoMeio`, `__horaMeio`, `__tempo` (`docs/GANCHOS.md`).

## Conferido

- `tests/ritmo.ts`: a troca anima só na jogada que vira a estação; carregar, desfazer, pular estação e a primeira estação não animam; termina exatamente na estação nova em 5 s; inverno → primavera nunca passa pelo outono; o resultado não depende do tamanho do passo; nenhuma camada do vento mais rápida que a rajada do chão; o ângulo do vento fica na faixa de sempre também depois de 10 horas de mundo.
- `estacao-em-fusao.jpg`: Holanda (semente 11, 45 peças, Alta) com a estação congelada em 1; 1,33; 1,67; 2; 2,33; 2,67; 3; 3,5 e 0. Sem salto: a neve e a palha dos canteiros entram aos poucos; de 3 para 0 as copas passam do branco ao rosa da primavera sem passar pelo ocre do outono.
- `hora-em-fusao.jpg`: dia → entardecer em 0, 25, 50, 75 e 100% da troca, e metade do caminho para a noite.
- `vento-4k.jpg`: 3840×2160 de buffer (2560×1440 a 1,5×, `quality=high&nativa=1`), com o mundo parado: base e `?vento=1` em t = 0 e depois de 1.200 s de mundo (`__tempo(1200)`). Sem erro de shader; copas e plantações no lugar; as diferenças são as nuvens (agora em outra posição, porque seguem o caminho do vento) e o balanço.
- Velocidades (conta direta das fórmulas, como na tabela de 16/12): com `?vento=1` chão, copas e plantações a 0,5 u/s, nuvens e calombos a 0,15, névoa a 0,108, todas no rumo do vento, em qualquer ponto do mapa e em qualquer minuto (nenhum termo depende da posição nem do tempo de sessão). Antes: frente das plantações de 0,04 a 1,79 u/s conforme a distância ao centro; nuvens e névoa contra o vento.
- Custo: só uniformes e uma leitura de textura por vértice nas copas e plantações (no lugar de nada: com a chave desligada o `mix` ainda calcula os dois lados). Draw calls e triângulos iguais.

## Fica para o Roger, na placa dele (cartão único de decisões visuais)

- **Ritmo do vento:** com `#vento=1` uma copa recebe uma rajada a cada 6 a 12 s (estimativa sem movimento); hoje, a cada 7 s nas copas e a cada 2,9 s nas plantações. Mais calmo nas plantações.
- **Duração das trocas:** 5 s para a estação e 8 s para a hora são palpites; pedem calibração jogando.
- **Ligar por padrão:** as duas chaves entram desligadas. Se o Roger aprovar, um PR pequeno as liga e tira o caminho antigo.

## O que não deu para ver aqui

Movimento, cadência e rastro do TRAA em movimento (por software não se julga), e a leitura de textura no vértice em WebGPU de verdade (o WebGPU do SwiftShader perde o dispositivo neste contêiner, também na `main`): conferir na RTX 3060 com `#vento=1&fusao=1` no jogo publicado, depois do merge.
