# Cinco etapas no computador e variações de relevo

A peça assimétrica de Relevo e Terra contínua ficou mais fina. O formato da costa varia com a semente e o terreno.
A prévia da Paisagem viva separa crescimento e elevação. A prática Floração deixa experimentar a primeira combinação sem gravar.
O Zen reconhece uma partida retomada e evita duplicar os totais. A troca do tamanho da letra preserva a preferência de paisagem.
O desfazer reaproveita a cena onde é seguro. A latência continua acima da meta de 100 ms em parte das jogadas.

## Como ver a mudança

No computador com mouse, abra Terra contínua. Para uma partida isolada, use `?mode=terra&theme=brasil&seed=4&auto=9&zoom=8&quality=high&viva=1`. Acrescente `&magra=base` para voltar ao perfil anterior ou `&magra=rasa` para forçar o novo. O gesto de arrastar e a rotação da peça continuam iguais.

| Comparação | O que observar |
|---|---|
| [Formas da costa](formas.jpg) | À esquerda, a peça já afinada com a descida uniforme. À direita, o corte sob as árvores no Brasil Dourado, o patamar da lavoura na Holanda e a crista sob a mata na Nova Inglaterra. |
| [Egito do Nilo](egito-nilo.jpg) | A praça e a primeira vizinha. No novo perfil à direita, o corte começa depois do terreno plano em torno da casa. |
| [Espessura](espessura.jpg) | À esquerda, a peça anterior. À direita, a nova. Holanda com cinco jogadas, Chamonix visto de longe e uma ligação de rio na Holanda. |
| [Prática Floração](floracao.jpg) | Da esquerda para a direita, abertura e prévia. Abaixo, efeito do primeiro encaixe e final da oitava jogada. |
| [Paisagens no Zen](temas.jpg) | Brasil, Nova Inglaterra e Egito. Antes à esquerda e depois à direita. |
| [Margens no Zen](costa-zen.jpg) | Holanda de dia, Chamonix na hora dourada e Oriente à noite. Antes à esquerda e depois à direita. |

A praça do Egito serviu de referência para o topo habitável. O perfil novo reduz a espessura da base de 0,28 para 0,16 e a distância de desenho entre níveis de 0,30 para 0,25. Essas medidas não são a altura total das montanhas. Os níveis lógicos, o deslocamento do contorno e as regras de encaixe permanecem iguais.

O sorteio visual é independente do baralho. A mata pode receber uma crista fora do centro que se anula antes da divisa. Vilas favorecem um corte curto. Algumas lavouras e matas recebem dois patamares. Outras peças conservam a descida suave. Os cantos livres partilham o corte. Na vizinhança de uma baía ou de outra peça o desenho volta gradualmente ao perfil comum. Ao ocupar a casa, a faixa externa desaparece. O novo desenho reutiliza as linhas da malha. Ficam de fora o leito de água, as peças com ferrovia e a praça central no cálculo da crista.

## Cinco etapas

1. **Partida e preferências.** Um identificador opcional acompanha a partida salva. Ao encerrar de novo, só a diferença para a contribuição anterior entra nos totais. Os dados antigos são aceitos. Não há informação suficiente para desfazer possíveis duplicações históricas. Em Zen, encerrar com 3, 5 e 6 jogadas, incluindo desfazer e recarregar, resultou em uma partida de 6 jogadas. O tamanho da letra preservou a configuração da Paisagem viva e o botão de restaurar recuperou o padrão por modo.
2. **Desfazer.** A lógica refaz e valida as jogadas. A cena conserva o que ainda pertence ao mapa e refaz as vizinhas afetadas. Em Relevo, Terra, encaixe fluido, várzeas e maravilhas com vão, o jogo reconstrói a cena por segurança. Os tempos abaixo valem para o caminho incremental no Zen.
3. **Antecipação.** Ao estabilizar o cursor, a prévia completa calcula o efeito na peça e na vizinhança. O texto separa quem sobe, quem cresce e quem faz os dois. Em uma jogada de Terra, a previsão foi “1 sobe · 5 crescem · 2 sobem e crescem”. O teste de lógica conferiu 3.977 prévias em 48 partidas.
4. **Arte.** Além dos perfis acima, as bordas secas expostas do relevo suave no Zen e no Clássico receberam uma faixa curta, retirada quando a vizinha chega. No Brasil, as capelas pequenas ganharam mais espaço. No Egito, o cultivo se destaca do entorno. Na Nova Inglaterra, clareiras interrompem a copa contínua.
5. **Primeira experiência.** Em **Nova → Floração** ou `?floracao=1`, oito jogadas na Holanda começam com duas lavouras vizinhas. A primeira peça pode elevar as duas lavouras e a si mesma ao estágio 2. No navegador, a prática terminou e a partida de quatro jogadas reapareceu com os mesmos dados de progresso.

## Verificação

Base de integração `49e1ccd`. Capturas locais de 1440 × 900, qualidade Alta. O cenário do Zen usa a semente 11 e 45 jogadas. A referência de código anterior, `a4b8627`, difere da base de integração apenas nas instruções e documentação de agentes.

- `npm run check` inclui compilação, 600 partidas simuladas, testes sintéticos e geração do HTML. Os dois perfis foram verificados em 6.175 pontos de encosta cada. O teste de terreno também conferiu 1.725.040 pontos em casas vazias sem encontrar buracos. O teste de água registrou 3 de 6.264 decorações na água, dentro da tolerância existente de 0,1%.
- `DORF_GPU_REAL=1` permite executar o teste do navegador no dispositivo físico quando o Chromium local só oferece WebGL2 por software. A configuração padrão da CI permanece igual. Os 31 itens do teste de abertura e orçamento passaram com WebGPU e WebGL2. A comparação da cena incremental com a reconstrução passou em 23 cenários. Depois de suavizar os cantos, os sete cenários de Terra e Relevo passaram de novo no HTML da entrega. A conferência do jogo e da interface usa `node scripts/conferir-desktop.mjs`.
- Nas amostras de `scripts/river-seams.mjs`, a largura na divisa foi de 0,6146 nas duas ordens e chegou a 0,6696 dos dois lados após a extensão. A variante `--tulipas` conferiu a pilha, o fantasma e a queda no estágio 2, além do replay e do desfazer.
- O orçamento de Alta para 300 jogadas no teste do navegador ficou em 124 chamadas, 1.048.812 triângulos e 31.973 instâncias. Em uma comparação separada com `RUNS=300:high` em software, foram 120 → 117 chamadas, 982 → 978 mil triângulos e 29.156 instâncias em ambos os casos. Esses números descrevem o mapa padrão do teste. Os recortes de Terra estão documentados nas imagens.

## Tempo para desfazer

Em 12/12/2026, RTX 3060, Chrome 158.0.8127.108 em perfil descartável, WebGPU, 1920 × 1080, Holanda Dourada no Zen, semente 42, Alta e Paisagem viva ligada. O roteiro `DORF_GPU_REAL=1 node scripts/conferir-desktop.mjs --medir` envia U e conta até a primeira e a segunda chamadas de animação. Cada comando deve retirar exatamente uma peça. A primeira chamada aproxima o tempo de resposta. Ela não mede o instante de apresentação no monitor.

A referência anterior tem três comandos por mapa. A mediana até a primeira chamada foi de 3.019 ms começando com 301 peças e de 1.717 ms começando com 61. A série nova tem 30 comandos consecutivos por mapa, portanto os mapas vão diminuindo.

| Peças no início | Mediana das 3 primeiras | Mediana das 30 | P95 até a primeira chamada | P95 até a segunda chamada |
|---|---:|---:|---:|---:|
| 301 | 267,0 ms | 185,8 ms | 317,7 ms | 327,6 ms |
| 61 | 132,4 ms | 141,7 ms | 302,2 ms | 308,5 ms |

A comparação dos três primeiros comandos indica uma melhora grande, com amostra curta na base. A meta de 100 ms até a primeira resposta continua em aberto. A segunda chamada ficou abaixo de 500 ms no P95, com um pico de 502,8 ms na série menor. O teste confere a contagem de peças e não certifica que todas as atualizações visuais já terminaram nesse instante.

## Limites

O teste da primeira experiência foi automatizado. Falta observar pessoas jogando sem instrução externa. A frente de celular continua pausada. A publicação e a medição no endereço público dependem da revisão e da integração na main.
