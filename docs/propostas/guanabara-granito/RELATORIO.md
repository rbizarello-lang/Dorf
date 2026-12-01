# G2 · Granito e Mata Atlântica na Guanabara

Base `2a0dded`, branch `astra/guanabara-granito`.

O cume ganhou o perfil de um domo costeiro. Dois tons de granito modelam a face e o topo descoberto. A vegetação se concentra no pé, com a linha da mata subindo em alturas diferentes ao redor do rochedo.
A copa atlântica forma três lóbulos de tons distintos, mais baixos e assimétricos que a antiga copa redonda. A versão leve conserva os três volumes ao abrir o zoom.
O dado `relief.granite` seleciona a malha dentro de `style: 'serra'`, preservando o sorteio, a reserva de espaço e o posicionamento do relevo. Os dois kits usam o caminho existente de instanciamento e não acrescentam atributos.

| Kit | Triângulos de perto | Triângulos de longe |
|---|---:|---:|
| Domo de granito | 121 | 54 |
| Árvores da Mata Atlântica | 38 | 16 |

Build da validação visual (SHA-256) `e8d8eacb55ab94f0cc265fadb1443b9a64c02a390084bbf96a17e3de1def105f`.

## Validação

O stress em 300 peças adicionais na Alta usou Guanabara, Terra contínua, semente 42 e WebGL2 na RTX 3060. A base e a G2 chegaram às mesmas 301 peças.

| Métrica | Base | G2 | Diferença |
|---|---:|---:|---:|
| Chamadas de desenho | 102 | 100 | −1,96% |
| Triângulos | 1.741.507 | 1.757.393 | +0,91% |
| Instâncias | 42.636 | 42.636 | 0% |

A comparação de geometria nos outros seis temas conferiu 738 registros idênticos, incluindo os níveis de detalhe e as casas nas quatro eras. O `vbuf` conferiu 639 kits em sete temas, com máximo de quatro buffers de vértice por kit instanciado, diante do limite de oito.

O smoke focal na RTX 3060 abriu Guanabara na Alta com 25 peças, em WebGPU e WebGL2, sem erro de console ou alerta de buffers. O smoke padrão local com SwiftShader no Windows recorreu ao WebGL2 nas rotas configuradas para WebGPU. A CI executa o smoke padrão em Linux.

`npm run check` passou com 600 partidas, testes de cena e build. A [prancha comparativa](guanabara-g2.jpg) registra dia, entardecer, noite, silhueta e copas com semente 7, 30 jogadas automáticas e câmera pareada. As capturas usam WebGL2 por software e qualidade Alta, com o HUD oculto e os efeitos de pós-processamento desativados nos dois builds.
