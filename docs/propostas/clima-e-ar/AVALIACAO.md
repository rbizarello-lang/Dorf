# Clima e ar: chuva, neve, vento, fumaça e luz

22 de dezembro de 2026. O Roger pediu uma avaliação do aprimoramento de chuva, vento, fumaça, luz e afins, explorando ferramentas diferentes (three.js, Blender, Unreal e outras). Este documento diz o que o jogo mostra hoje, o que foi testado em protótipo, quanto custa e o que recomendo. Os protótipos ficavam desligados, atrás de `?ar=`. **O que o Roger escolheu e entrou no jogo está em `EXECUCAO.md`;** daqui para baixo, o texto é o da avaliação, com as chaves daquele dia.

## Resumo

1. **A maior falha é a chuva na vista de jogo.** Com a ilha inteira na tela, a chuva de hoje se lê como um filtro azul: os riscos só aparecem de perto, nada molha e a neve não assenta.
2. **O protótipo resolve isso com uma frente de chuva** que atravessa a ilha no rumo do vento, molha chão e telhados, deixa poças e termina em arco-íris. A neve vem do mesmo jeito e assenta.
3. **A fumaça de hoje são bolinhas brancas soltas.** O protótipo troca por uma coluna por chaminé, que recebe a luz do sol e se dobra com a rajada.
4. **Recomendo fazer as duas, nesta ordem.** Fitas de vento e fachos de sol foram testados e não convenceram.
5. **Continuar no three.js.** O Unreal serve de referência; Blender e EmberGen só valeriam para fumaça assada em arquivo, e o jogo não tem arquivos de arte.

![Hoje e proposta](pranchas/antes-depois.jpg)

## O que foi testado

| Protótipo | Chave | O que faz | Veredito |
|---|---|---|---|
| Frente de chuva e neve | `?ar=frente` | véus visíveis de longe, sombra da nuvem, chão e telhado molhados, poças, anéis das gotas, neve que assenta e derrete | fazer |
| Arco-íris | `?ar=sol` | aparece quando a frente sai da ilha | fazer junto |
| Coluna de fumaça | `?ar=fumaca` | uma por chaminé acesa, com luz por três lados e rajada; metade acesa de dia, mais no frio e à noite | fazer |
| Rajada no mar | `?ar=vento` | manchas arrepiadas que andam com o vento | boa e discreta; pode entrar com a frente |
| Fitas de vento | `?ar=vento` | traços claros que correm com a rajada | não fazer: na vista de jogo parecem riscos e anzóis sobre o mar |
| Fachos de sol | `?ar=sol` | feixes onde a nuvem abre | não fazer assim: ou somem, ou aparecem soltos sobre o mar |

A frente inteira sai de **um número**, a posição da beira dela ao longo do vento. Cada ponto do mundo calcula se está chovendo, se está molhado e há quanto tempo parou. Não há textura de molhado para guardar nem passe extra. Uma travessia leva cerca de um minuto numa ilha de 40 peças, e o chão seca nos 45 segundos seguintes, no ritmo calmo pedido em 05/12.

A folha de fumaça é calculada em código na abertura (cerca de 80 ms em Node; não medido no navegador). A iluminação usa a ideia de "seis vias" do Unity, reduzida às três direções que a câmera do jogo vê.

## Custo medido

Por software (WebGL2, Holanda, semente 7, 61 peças, Alta, Zen), com a chuva em curso. Serve para contagens; **o tempo na RTX 3060 não foi medido**.

| Cena | Draw calls | Triângulos | Programas |
|---|---|---|---|
| Mapa inteiro, chuva de hoje | 162 | 331 mil | 62 |
| Mapa inteiro, frente | 164 | 332 mil | 64 |
| De perto, chuva de hoje | 219 | 1.042 mil | 61 |
| De perto, frente | 222 | 1.044 mil | 63 |
| Mapa inteiro, tempo seco, fumaça de hoje | 175 | 331 mil | 62 |
| Mapa inteiro, tempo seco, fumaça nova | 175 | 335 mil | 63 |

O pacote cresce cerca de 5 KB comprimidos com tudo (910,5 para 915,4 KB). O tempo por quadro sem placa ficou dentro da variação entre rodadas. O risco está no chão molhado visto de perto em 4K, que lê ruído e calcula anéis em cada pixel: está no `ROTEIRO-RTX.md`.

## O que falta para virar jogo

- **Poças:** ainda leem como placas cinza na grama. Devem ficar em caminhos, praças e baixadas, com borda mais mole.
- **Véus sobre o mar:** deixam vãos e aparecem mais no mar do que na ilha.
- **Temas secos:** a ilha molha e o entorno continua seco (`pranchas/temas.jpg`). Egito e Capadócia pedem outro fenômeno.
- **Média, Baixa e celular:** decidir o que cada nível mostra. A proposta é véu e molhado simples, sem anéis nem poças.
- **Som e vídeo:** o som da chuva precisa seguir a frente, e o filme da partida precisa ser conferido.
- **WebGPU:** os shaders compilam e uma cena de 9 peças abriu sem erro, por software; as outras capturas são em WebGL2.

![Sete temas e a noite](pranchas/temas.jpg)

## Próximas ideias, sem protótipo

- **Um fenômeno por tema:** areia no Egito e na Capadócia, nevasca no Inverno, neblina na Nova Inglaterra, mistral na Provença. Usa a mesma frente, com cor e efeito como dado do tema.
- **Clima que vem sozinho:** hoje só o botão chama a chuva. Uma travessia de vez em quando, só na aparência, daria vida às partidas longas. É decisão do Roger, porque muda o que se vê sem pedir.
- **Luz:** a terceira onda de `docs/propostas/luz/ESTUDO.md` continua em aberto (entardecer e amanhecer, luar no mar, sombra das nuvens). É da frente visual, que está mexendo em luz agora.
- **Relâmpago:** só distante e sem piscar a tela, por causa de quem tem fotossensibilidade.

## Ferramentas

| Ferramenta | O que oferece | Para o Retalhos |
|---|---|---|
| three.js (TSL) | tudo o que está nos protótipos, em WebGPU e WebGL2 | **ficar aqui** |
| Unreal 5.9 | exportação web experimental em WebGPU, sem Nanite, sombras virtuais nem ray tracing ([notas da Epic](https://dev.epicgames.com/documentation/unreal-engine/unreal-engine-5-9-release-notes?lang=en-US)); um teste publicado mediu [84 MB na primeira visita](https://vbgnt.com/blog/unreal-engine-5-9-web-builds/) | o jogo inteiro tem menos de 1 MB comprimido; migrar seria refazê-lo e perder o WebGL2. Só referência |
| Blender (Mantaflow) | fumaça simulada, exportada em folha de quadros | gera arquivo de arte. No contêiner a simulação falhou nas versões 5.3 e 4.5 do pacote Python, então não há comparação lado a lado; no computador do Roger não foi testada |
| EmberGen | fumaça em tempo real, com folhas e luz em seis vias ([página](https://jangafx.com/software/embergen)) | licença [Indie de US$ 300 no primeiro ano](https://jangafx.com/software/pricing) e arquivo de arte. Só se a fumaça em código não agradar |
| Unity | não usamos; a técnica de [luz em seis vias](https://unity.com/blog/engine-platform/realistic-smoke-with-6-way-lighting-in-vfx-graph) foi adaptada | referência |
| Skills de clima para three.js | [uma encontrada](https://www.ui-skills.com/skills/mengto/threejs-weather), sem licença declarada na página, ensina o que o jogo já faz | não instalar |

Outras referências que guiaram o desenho: [superfícies molhadas](https://www.fxguide.com/?p=43362) (o material poroso escurece, e o brilho some antes da cor ao secar), [vento em Ghost of Tsushima](https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i-) (o vento se vê nas coisas que ele move) e [clima em Slime Rancher 2](https://www.gamedeveloper.com/programming/the-art-and-science-of-creating-weather-in-slime-rancher-2) (clima que não esconde o jogo).

## Como conferir (protótipo de 22/12; hoje, `EXECUCAO.md` e `docs/GANCHOS.md`)

`?ar=frente,sol,fumaca&theme=holanda&seed=11&auto=40`, botão de clima ou `__weather('rain')`. Com `__weather('rain', 34)` a frente já entra no meio da ilha. `tests/clima-ar.ts` confere a travessia, o ciclo da fumaça e que sem a chave nada liga. Os vídeos estão na página da avaliação.
