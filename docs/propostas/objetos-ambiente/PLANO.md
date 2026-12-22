> **Origem.** Estudo do Astra feito no computador do Roger em 20 e 21/12/2026, sobre a `e9bda82`, sem commit nem PR. O Claude trouxe o código para a main atual em 22/12/2026. O que mudou na vinda:
>
> - Tudo fica atrás de chave, desligado por padrão: `?figuras=novo` (ovelha, cabra, apoio das patas, folga no curral e penumbra, também para a vaca), `?folhagem=nova` (árvores e arbustos) e `?ambiente=novo` (rastro da chuva). Sem as chaves a vaca da Holanda sai como na main.
> - A fumaça translúcida do estudo já tinha entrado na main (#266). As nuvens foram redesenhadas depois (#286 e #289), e o ajuste do estudo saiu.
> - **Atualização (22/12/2026).** A frente `docs/propostas/figuras/` refez as figuras e a vegetação por cima deste estudo e as ligou por padrão. A chave das figuras agora é `?figuras=base` (volta às de antes) e `?folhagem` saiu. Só `?ambiente=novo` continua como está escrito acima.
> - O caderno 03 (ramos, folhas e copas) veio junto, mas o Astra não chegou a escrever o plano dele. O texto abaixo cobre os cadernos 01 e 02, com as medidas dele na RTX 3060, anteriores à vinda.

# Retalhos · Objetos vivos e ambiente

Caderno 02 · Base e9bda82 (#263) · Estudo local para computador em `codex/objetos-ambiente`

O critério principal é reconhecer a espécie, o ofício ou a embarcação à distância de uma partida. Ao aproximar a câmera, a forma deve ganhar volume e revelar como o objeto se apoia e se move. A atmosfera pode mudar com o tempo sem encobrir as bordas jogáveis.

## Caderno 02 · Apoio no terreno e vegetação

Abra **Abrir.html** na pasta Retalhos-02. Arraste a divisória nas nove cenas. **Jogar antes** abre a primeira versão local e **Jogar agora** abre a revisão. Os dois lados ligam `figuras=novo` e `folhagem=nova` e usam o mesmo mapa. As capturas têm a mesma lente e pose em cada par, em 3840 × 2160, com qualidade Alta e WebGPU na RTX 3060. O jogo volta à área com os animais em movimento livre. A galeria congela poses de inspeção.

### O que mudou

- **Animais.** A superfície de apoio é extraída da malha já deformada e guardada só na área de passeio. Quatro amostras orientam o corpo e cada pata absorve a diferença até a superfície. Caminhos de até seis milésimos acima do piso podem servir de apoio. A passada não levanta o corpo inteiro. Uma penumbra sob o ventre complementa a sombra direcional, que pode continuar separada dos cascos sob luz inclinada.
- **Vizinhança.** A posição do trio se ajusta dentro do curral. A busca no pasto inclui o primeiro animal. Se uma fundação estiver perto, uma faixa de giro leva em conta o focinho, a garupa e o deslocamento. Nenhuma casa foi deslocada. A busca é local à peça e não garante folga contra todo objeto decorativo de uma peça vizinha.
- **Árvores.** O tronco se prolonga até o chão. De longe há reforço das bifurcações e dos galhos de sustentação, com limite de faces. O bordo conserva o ramo central e o salgueiro mantém tufos separados. A diferença de perto é deliberadamente discreta.
- **Arbustos.** A massa se distribui em volumes de alturas e larguras diferentes. O sumagre ganhou três ramos com cachos inclinados, e as moitas baixas têm sombra na base. Na neve alguns tufos externos ainda parecem altos. Manter a vegetação experimental até revisar o custo e o apoio desses tufos.

### Ensaios de contato

WebGL2, Alta, 61 peças, semente 11. Para cada animal, 12 orientações solicitadas durante o passo, respeitando os limites de giro. O ensaio confronta os centros dos quatro cascos transformados com os triângulos da cena. Conta como desvio uma folga acima de 0,002 ou uma penetração maior que 0,004 unidade do jogo. A animação livre pode variar entre execuções.

| Paisagem | Animais | Amostras | Suspensas antes → agora | Fundas antes → agora |
|---|---:|---:|---:|---:|
| Holanda | 22 vacas | 1.056 | 625 → 0 | 26 → 0 |
| Provença | 48 ovelhas | 2.304 | 1.379 → 0 | 31 → 0 |
| Capadócia | 36 cabras | 1.728 | 1.011 → 0 | 42 → 0 |

No curral holandês do caderno, o teste solicitou 36 direções a cada uma das três vacas com a cabeça erguida. Comparou os vértices da malha próxima com a projeção das fundações. A versão anterior invadiu a área reservada em 55 de 108 poses. Na revisão foram zero. A menor folga medida foi 0,0086 unidade. A prova cobre o curral inspecionado, sem extrapolar para todas as sementes ou fases de pastejo.

### Custo comparado com o Caderno 01

RTX 3060, WebGL2, Alta, Zen, 1280 × 800, `timescale=0.01`, 61 peças com semente 11 e carga de 300 com semente 42. O nono de 18 quadros ordenados por triângulos representa cada cena. Não houve medição de FPS.

| Paisagem | Peças | Triângulos antes → agora | Variação | Chamadas antes → agora |
|---|---:|---:|---:|---:|
| Holanda | 61 | 204.274 → 211.742 | +3,66% | 96 → 97 |
| Holanda | 300 | 1.001.255 → 1.051.701 | +5,04% | 117 → 118 |
| Provença | 61 | 284.887 → 292.063 | +2,52% | 93 → 94 |
| Provença | 300 | 1.302.976 → 1.335.000 | +2,46% | 117 → 118 |
| Capadócia | 61 | 239.974 → 242.270 | +0,96% | 90 → 91 |
| Capadócia | 300 | 1.124.810 → 1.142.086 | +1,54% | 111 → 112 |
| Nova Inglaterra | 300 | 1.228.653 → 1.320.833 | +7,50% | 113 → 113 |
| Inverno | 300 | 1.172.822 → 1.206.085 | +2,84% | 120 → 120 |

As cenas com a penumbra usam uma chamada adicional para o rebanho inteiro. A Holanda passou da meta interna de 3% em 61 peças. A maior alta em 300 peças ocorreu na Nova Inglaterra. Antes de ativar a vegetação por padrão, revisar o custo de galhos e moitas na distância e repetir o teste no movimento de câmera. Manter as formas aprovadas na aproximação.

O conjunto local passou nos 58 testes, inclusive rotação do terreno, apoio em plano inclinado e uma dobra sob uma só pata. O teste de aproximação não registrou novos programas gráficos. A versão principal, a de celular, as ruas e os projetos de arquitetura permanecem fora desta rodada.

---

## Histórico do Caderno 01

As instruções e medições abaixo dizem respeito à primeira versão e ficam para comparação.

### Como comparar a primeira rodada

Na pasta do caderno, abra **Abrir.html**. Arraste a divisão ou use as setas com o controle selecionado. **Vista inteira** mostra a captura sem o recorte de inspeção. Os botões de jogo abrem a mesma área do mapa com movimento livre. A cópia local de Retalhos.html inclui um atalho de câmera e chuva para as cenas do caderno. O jogo compilado normal dispensa esse atalho.

As duas colunas usam a mesma compilação. **Base** desativa a frísia com `?rebanho=base` e deixa os demais estudos desligados. No computador, a frísia aprovada entra por padrão apenas na Holanda. Os testes independentes são `?figuras=novo` para ovelhas e cabras, `?ambiente=novo` para fumaça, chuva e nuvens e `?folhagem=nova` para árvores e arbustos. Para combiná-los, use & entre parâmetros. A versão para celular permanece em pausa.

As imagens usam WebGPU na RTX 3060, 3840 × 2160, qualidade Alta, semente 11, 60 jogadas automáticas, dia. Os 12 pares têm a mesma posição, rotação e lente em cada lado. A inspeção congela a cena, controla as orientações dos animais e avança a simulação em alguns quadros para mostrar o pastejo ou a fumaça. No jogo, a altura do foco e o instante das animações podem diferir da foto.

## Decisões desta rodada

| Cena | Avaliação | Condição para avançar |
|---|---|---|
| Capadócia | O dorso estreito, a barba e os chifres dão identidade às cabras. O contraste com os animais de carga ainda geométricos é grande. | Manter a cabra em teste e priorizar o jumento na próxima família. Conferir chifres contra capim e rocha. |
| Provença | O focinho e o volume da lã distinguem a ovelha. A sombra separada ainda sugere flutuação nas duas versões. | Medir cada casco em encostas, em repouso e no passo. Inspecionar a sombra ao girar a luz e a câmera antes de deslocar o corpo. |
| Holanda | As três vacas ficam separadas no curral. Uma ainda aproxima o focinho da fundação. | Conferir a área ocupada por cabeça e corpo durante o giro, sem mover casas ou eliminar animais. |
| Chamonix | A coluna de fumaça se desfaz no vento. A chuva varia de comprimento e as nuvens abrem mais espaço sobre o tabuleiro. | Comparar à noite e ao entardecer, girando a câmera. Verificar o contorno das chaminés e o contraste das casas vazias. |
| Inverno | O reforço dos troncos e a sombra na base dos arbustos são discretos. A vista distante ainda não justifica mudar o padrão. | Isolar arbustos em primeiro plano e comparar árvores contra fundos claros em três distâncias. |

A medição vertical no centro de 48 ovelhas, 36 cabras e 22 vacas não detectou desvios acima de quatro milésimos da unidade do jogo, com o desvio arredondado ao milésimo. Isso só verifica a origem do modelo sobre a malha. Uma pata em terreno mais baixo pode continuar suspensa.

## Ordem de trabalho

| Etapa | Estado e entrega | Verificação visual |
|---|---|---|
| 1. Frísia e galeria | Desenho aprovado, caderno local com 12 comparações. Rever a folga no curral. | Mancha acompanhando o volume, quatro cascos, focinho e chifres visíveis. |
| 2. Distância da câmera | Três níveis por rebanho em uma geometria. A troca usa limiares distintos na ida e na volta. | Aproximar e afastar sem piscar, trocar material ou recompilar. |
| 3. Quadrúpedes | Cabra e ovelha em avaliação. Fechar apoio e espaço primeiro. Depois jumento e cavalo, búfalo e zebu, vacas castanhas, rena e cervo, lhama e camelo conforme os temas. | Comparar de perfil e em três quartos. Distinguir espécie pela silhueta mesmo sem cor. Preservar a pelagem regional. |
| 4. Pessoas | Ensaiar ombros, cabeça e mãos. Diferenciar os 11 ofícios por postura, ferramenta e cinco famílias de chapéus. | Reconhecer o gesto sem acessórios finos que desapareçam ou brilhem. |
| 5. Barcos | Começar por bote, tjalk e veleiro. Estender os cascos curvos e as velas com volume às 12 variações do estudo. | Linha d’água contínua, esteira atrás da popa, passagem livre nas curvas e sob pontes. |
| 6. Fauna regional | Revisar os animais secundários por paisagem, inclusive os de carga que aparecem ao lado das cabras. | Coerência de tamanho, cor e apoio sem duplicar modelos entre funções. |
| 7. Veículos e aves terrestres | Corrigir rodas, eixos, bicos e caudas onde influem na silhueta. | Rodas no piso e aves reconhecíveis entre as plantas. |
| 8. Movimento | Pastejo articulado em teste. Em seguida passo, pausa e balanço dos barcos no relógio do mundo. | Congelar em foto, gravar e reproduzir sem saltos nem rastros. |
| 9. Passos na placa de vídeo | Piloto restrito à frísia, se a medição de movimento justificar. | Conferir sombras e posição no quadro anterior, comparar tempo de quadro na mesma placa. |
| 10. Integração | Adotar cada família separadamente após avaliação. Remover a variante antiga só depois de aprovada a substituição. | Repetir as vistas de perto e de jogo, conferir os nove temas e manter salvamentos e regras. |

### Ambiente e vegetação em paralelo

1. **Fumaça e vapor.** Manter a saída na chaminé de cada era. Testar rajadas, sobreposição em vilas densas, contraste noturno e dissipação. A fumaça deve perder opacidade antes de formar uma cadeia de círculos.
2. **Nuvens e névoa.** Manter o volume na periferia e a leitura no centro. Conferir sombra e nuvem juntas no giro, especialmente sobre neve, areia e água. Evitar um véu sobre a ilha.
3. **Chuva, neve e vento.** Conferir direção, velocidade, tamanho aparente, transição para tempo seco e pausas. Respingos só onde a superfície permitir e o custo couber.
4. **Arbustos.** Comparar isoladamente touceiras, moitas floridas e folhagem baixa contra terra e neve. Variar volumes da base ao topo, preservar contato e evitar flores luminosas à noite.
5. **Árvores.** Conferir bifurcação, copa e tronco em coníferas, caducifólias e formas altas. Observar a passagem entre níveis na Nova Inglaterra, Holanda e Inverno. Preservar a forma aprovada de cada espécie.
6. **Outros efeitos.** Revisar poeira, pólen, folhas, fagulhas, vaga-lumes e ondulações em cenas separadas. Reduzir ruído junto aos indicadores de jogada. Evitar novos efeitos antes de validar os atuais.

## Orçamento e verificação

Contagem em WebGL2 na RTX 3060, 1280 × 800, qualidade Alta, Zen. Base contra os três estudos ligados em conjunto. A coluna de chamadas vale para ambos. A contagem de animais inclui a fauna que não pertence ao rebanho principal.

| Tema | Peças | Triângulos da base → estudo | Variação | Chamadas | Animais / barcos / pessoas |
|---|---:|---:|---:|---:|---:|
| Provença | 61 | 288.043 → 284.563 | −1,21% | 93 | 79 / 4 / 65 |
| Provença | 300 | 1.315.980 → 1.302.652 | −1,01% | 117 | 284 / 19 / 120 |
| Capadócia | 61 | 239.236 → 238.576 | −0,28% | 90 | 63 / 4 / 60 |
| Capadócia | 300 | 1.125.244 → 1.126.020 | +0,07% | 111 | 267 / 19 / 120 |
| Holanda | 61 | 203.906 → 203.958 | +0,03% | 96 | 73 / 4 / 64 |
| Holanda | 300 | 1.002.869 → 1.001.097 | −0,18% | 117 | 255 / 19 / 120 |

Para reproduzir, usar `?webgl&quality=high&mode=zen&timescale=0.01&theme=provenca&auto=60&seed=11`. Alternar provenca, capadocia e holanda. Para 300 peças substituir os dois últimos campos por `stress=300&seed=42`. Esperar a cena estabilizar e ordenar 18 quadros pelos triângulos, tomando o nono. A simulação desacelerada serve para contar geometria. Não houve comparação de FPS.

- Rodada local concluída com `npm run check` (58 testes), grupos de verificação WebGPU, WebGL2 e orçamento. Nenhum programa adicional na primeira aproximação nem após três reconstruções do mapa.
- Para a próxima família, comparar silhuetas de 16, 32 e 64 pixels, jogo normal e aproximação 4K. Buscar até 320 triângulos de perto, cerca de 180 na partida e até 100 na vista ampla. Manter chamadas e vigiar crescimento acima de 3% no mapa de 61 peças.
- Manter as formas procedurais, o relevo, a continuidade das plantações e as paletas dos temas. As ruas, a implantação urbana e os marcos seguem na frente separada. Nenhum recurso externo ou alteração das regras é necessário.
