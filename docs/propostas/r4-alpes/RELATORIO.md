# Alpes à noite — conferência em GPU real

Na `main` `106fbca`, os telhados já se separam da mata nas vistas conferidas. A solicitação nasceu no antigo Chamonix; a arquitetura dos Alpes do #175 e a iluminação do #206 chegaram depois e atendem esse ponto. **Esta rodada não acrescenta outra mudança de paleta ou geometria.** As coberturas de madeira e de lajes preservam suas famílias de cor, e as janelas quentes continuam conduzindo a leitura da vila.

![Panorama com a luz anterior e a atual](prancha-noite-panorama.jpg)

![Vila com a luz anterior e a atual](prancha-noite-vila.jpg)

## Como foi conferido

GeForce RTX 3060 de 12 GB, Chrome 158.0.8127.89, Windows, 1920×1080 e DPR 1. Semente 11, 45 jogadas, modo Zen, Paisagem viva ligada, `timescale=0.01`. As imagens do repositório foram reduzidas para até 1600 px.

Os dois lados usam **o mesmo build**, com o mesmo SHA-256 nos JSONs. O lado esquerdo usa `luz=diorama`, a iluminação anterior ao #206; o direito usa o padrão atual. A arquitetura dos Alpes é a mesma nos dois lados: a comparação não atribui à luz o que veio da troca das casas. As queries e os contadores estão em [antes-chamonix.json](antes-chamonix.json) e [depois-chamonix.json](depois-chamonix.json).

Foram inspecionados seis pares, sem erros de console: panorama, vila e vista rasante à noite, vila de dia, noite na Ultra e noite em WebGL2. Os outros cinco pares usam WebGPU. O preset anterior já separa as coberturas da mata com a arquitetura nova; o #206 aprofunda os espaços entre as casas e concentra a luz junto às portas.

A [captura noturna da prancha final](../r4-conferencia/r3-chamonix-night.jpg), já em `5fc14ab`, confirma a separação no panorama após as mudanças posteriores de luzes e temas. Os pares acima permanecem identificados pela base `106fbca` em que foram produzidos.

- [Vista rasante](prancha-noite-rasante.jpg): coberturas e cumeeiras legíveis contra a vegetação, inclusive nas casas de madeira.
- [Dia](prancha-dia-vila.jpg): madeira, lajes e vegetação mantêm cores distintas.
- [Ultra](prancha-noite-ultra.jpg) e [WebGL2](prancha-noite-webgl.jpg): a separação permanece nos dois caminhos conferidos.

## Custo e limite da conclusão

Esta conferência acrescenta **zero custo ao jogo**: nenhuma mudança de renderização foi feita. Nos pares, as chamadas de desenho são iguais em cada vista (93 no panorama, 107 nas vistas noturnas próximas e 110 de dia); as instâncias permanecem em 7.047 na Alta e 8.506 na Ultra. A maior diferença pontual de triângulos foi +0,14%, compatível com os efeitos animados das duas capturas. Isso não substitui uma medição de tempo por quadro, que está no [benchmark de `5fc14ab`](../otimizacao/BENCH.md).

A aprovação visual se refere a estas câmeras, semente e condições. Não é uma garantia para todas as combinações possíveis de vila e floresta. Pessoas, barcos, animais, vegetação e a nova arquitetura foram preservados integralmente.
