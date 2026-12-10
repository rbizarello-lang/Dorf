# Rodada 4 — conferência em GPU real

> **Dados brutos fora do repositório.** Os JSON de cada medição (~52 MB) e as capturas avulsas ficaram no commit [`68da790`](https://github.com/rbizarello-lang/Dorf/tree/68da7905480369a5bfe981e1d5a2834c78d5d455/docs/propostas) do PR #217, que o GitHub guarda; aqui entram os relatórios, os resumos pequenos e as pranchas que eles citam (recomprimidas). Para refazer as contas, baixe a pasta daquele commit e rode `node scripts/resumir-bench.mjs`.

A troca da **Maquete preserva a partida, mas reprova em fluidez**: a opção introduz uma pausa perceptível nos dois backends, especialmente longa no WebGL2/Ultra desta máquina. O problema dos telhados do antigo Chamonix já foi atendido pela arquitetura dos Alpes e pela iluminação que chegaram à `main`; a [conferência dos seis pares](../r4-alpes/RELATORIO.md) documenta o resultado sem acrescentar outra alteração de paleta.

## Aparelho, versões e limites

GeForce RTX 3060 de 12 GB, Ryzen 7 5700X, Windows, Chrome 158.0.8127.89 e driver 621.01. Capturas de 1920×1080, DPR 1, reduzidas para até 1600 px no repositório; os recortes de chuva mantêm a escala de 100% do original. Todos os casos exigem uma GPU física e conferem o backend efetivamente usado.

| Conferência | Base | Condição |
|---|---|---|
| Troca da Maquete pelo menu Aa | `106fbca` | Holanda, semente 11, 45 jogadas, Paisagem viva ligada; Alta/Ultra, WebGPU/WebGL2 |
| Controle da troca em janela visível | `106fbca` | WebGL2/Ultra, mesmas opções |
| Controle da troca sem medidor de GPU | `106fbca` | WebGL2/Ultra, mesmas opções, sem `?gpu` |
| Alpes: seis pares de iluminação | `106fbca` | Mesma arquitetura e build; `luz=diorama` × padrão do #206 |
| Benchmark completo | `5fc14ab` | [72 condições e dados individuais](../otimizacao/BENCH.md) |
| Custo da Maquete, encaixe, chuva e prancha | `5fc14ab` | Mesmo build do benchmark; protocolos abaixo |

As quatro mudanças entre `106fbca` e `5fc14ab` não alteraram `World.setMiniatura` nem o pós-processamento. Isso mantém o achado da troca relevante, mas os números acima continuam identificados pela revisão em que foram coletados. Os JSONs guardam queries, versão do navegador, SHA-256 do build, contadores e erros. Outros aplicativos permaneceram abertos; nenhuma dessas medições representa todos os aparelhos ou todos os mapas.

Durante o fechamento, a `main` avançou a `4d97f5a` (#213, #210 e #212: praça, vento/clima e aves). A referência desta rodada permanece fixada em `5fc14ab`; as capturas e medidas não são apresentadas como validação dessas três mudanças posteriores.

## Maquete — troca com a partida aberta (#166)

Foram acionados os controles reais do menu Aa, alternando ligada → desligada → ligada → desligada. Em WebGPU/Alta, WebGPU/Ultra e WebGL2/Alta, as quatro trocas terminaram sem erros de console, a preferência persistida alternou corretamente e a assinatura completa da cena voltou idêntica à inicial. A moldura, a bancada e o foco aparecem quando ligados e somem quando desligados; a composição da vila e a pontuação são preservadas.

![Maquete na Alta: antes, ativação, segunda ativação e retorno](prancha-maquete-webgpu-high.jpg)

| Backend e qualidade | Maior intervalo observado por troca | Tempo síncrono dos controles | Resultado |
|---|---:|---:|---|
| WebGPU / Alta | 1,63–1,80 s | 293–367 ms | Mapa preservado; pausa perceptível |
| WebGPU / Ultra | 2,02–2,28 s | 289–369 ms | Mapa preservado; pausa perceptível |
| WebGL2 / Alta | 1,92–4,27 s | 264–336 ms | Mapa preservado; pausa perceptível |
| WebGL2 / Ultra | 52,28–54,43 s nas duas primeiras trocas | 274–333 ms | O limite de 180 s interrompeu o ciclo de quatro trocas |

Os números são intervalos entre callbacks de animação, não o tempo de execução de um shader. No caso extremo, a renderização voltou a aproximadamente 60 FPS depois da pausa; não se trata de 54 segundos gastos em cada quadro. A ausência de erros no console não aprova essa transição.

O controle com uma janela normal do Chrome também demorou cerca de um minuto por troca. O controle **sem consultas de tempo de GPU** completou ligar/desligar com intervalos de **71,66 s e 69,65 s**, preservando a assinatura da cena. Esses controles afastam duas explicações simples — execução headless e medidor — mas não isolam o navegador, o driver e o gerenciamento de recursos. Foram feitos em momentos distintos: a diferença de segundos entre controles não é uma comparação de desempenho do produto.

Dados: [quatro configurações](https://github.com/rbizarello-lang/Dorf/blob/68da7905480369a5bfe981e1d5a2834c78d5d455/docs/propostas/r4-conferencia/isolado-maquete-troca.json), [janela visível](https://github.com/rbizarello-lang/Dorf/blob/68da7905480369a5bfe981e1d5a2834c78d5d455/docs/propostas/r4-conferencia/janela-maquete-troca.json), [sem medidor](https://github.com/rbizarello-lang/Dorf/blob/68da7905480369a5bfe981e1d5a2834c78d5d455/docs/propostas/r4-conferencia/sem-medidor-maquete-troca.json). Outras vistas: [Ultra/WebGPU](prancha-maquete-webgpu-ultra.jpg) e [Alta/WebGL2](prancha-maquete-webgl-high.jpg).

**Próximo conserto:** perfilar `World.setMiniatura`, que descarta e recria o pós quando o foco muda. Medir separadamente descarte, criação, primeiro envio e apresentação; depois experimentar reaproveitar ou preparar as duas configurações. O código aponta essa fronteira de investigação, mas a causa dos segundos de espera ainda não foi demonstrada. Esta rodada de conferência não modifica a implementação da Maquete.

## Maquete — custo da base e do foco

Foram concluídas **24 medições**, sem erros: três repetições de 15 s, com a ordem invertida na segunda, para desligada, só base, só foco e opção completa. Holanda, 46 peças, Paisagem viva ligada, câmera fixa e animações em velocidade normal. Cada caso abre uma página nova; mede o efeito já pronto, separado da transição pelo menu.

| Qualidade | Partes ligadas | GPU média: mediana das repetições (faixa), ms | CPU média: mediana, ms | Draw calls: mediana | Triângulos: mediana |
|---|---|---:|---:|---:|---:|
| Alta | Desligada | 4,98 (4,94–4,99) | 3,56 | 97 | 189.405 |
| Alta | Base | 4,91 (4,89–4,93) | 3,61 | 102 | 194.407 |
| Alta | Foco | 4,87 (4,87–4,91) | 3,57 | 97 | 189.393 |
| Alta | Base + foco + tinta | 4,93 (4,91–4,93) | 3,63 | 104 | 194.443 |
| Ultra | Desligada | 5,20 (5,05–5,21) | 4,43 | 107 | 270.622 |
| Ultra | Base | 5,09 (5,07–5,12) | 4,72 | 112 | 275.644 |
| Ultra | Foco | 5,13 (5,10–5,19) | 4,46 | 107 | 270.626 |
| Ultra | Base + foco + tinta | 5,10 (5,09–5,13) | 4,53 | 112 | 275.636 |

A base acrescentou cerca de **5 mil triângulos e cinco chamadas de desenho**: +2,6% de triângulos na Alta e +1,9% na Ultra; +5,2% e +4,7% de chamadas, respectivamente. As instâncias permaneceram iguais em cada qualidade (4.201/4.652). A opção completa ficou abaixo de +10% nas medianas de geometria, chamadas e CPU desta cena. Um instantâneo da primeira repetição completa na Alta refez a sombra e registrou 160 chamadas/280.853 triângulos; 58 dessas chamadas eram da sombra. Esse quadro está preservado nos dados e não foi confundido com aumento permanente da geometria da base.

O foco macro **substitui** o desfoque normal já existente na Alta/Ultra; não é uma comparação com pós-processamento desligado. A base também retira as nuvens do entorno. Não houve aumento sustentado de tempo de GPU nesta vista; diferenças próximas de 0,1 ms não devem ser vendidas como ganho geral. Todos os casos ficaram em 60 FPS médios, com 1% low entre 59,3 e 59,5, limitados pela cadência do navegador. Esta medida de 46 peças na Holanda não certifica o custo em todos os temas e tamanhos de mapa.

Dados: [24 repetições](https://github.com/rbizarello-lang/Dorf/blob/68da7905480369a5bfe981e1d5a2834c78d5d455/docs/propostas/r4-conferencia/atual-maquete-custo.json). A lentidão da troca pelo menu continua sendo o defeito prioritário, apesar do baixo custo contínuo.

## Brilho do encaixe (#161)

**O realce aparece e desaparece nos dois backends, de dia e à noite.** A primeira jogada, com 24 peças automáticas, caiu junto à mata e não permitiu avaliar bem a faixa. A repetição usa uma borda exposta de rio e outra de vila: Holanda, semente 11, `auto=21`, `yaw=1.2`, zoom 6, Alta, Paisagem viva ligada. A jogada é a primeira do ranking determinístico, igual no caso ligado e no controle `realce=0`.

![Encaixe no rio à noite: ligado, controle e fim](prancha-encaixe-rio-webgpu-night.jpg)

O fio claro acompanha as duas emendas, com faíscas localizadas. O controle não tem essas faixas, e o quadro final já não as conserva. Não foi observado um clarão amplo apagando as construções ou a margem. **Ressalva estética:** o núcleo da faixa na água fica quase branco e bastante marcado; suavizá-lo seria um refinamento, mesmo com o efeito confinado à emenda. As janelas fortes da igreja aparecem também no controle e não são causadas pelo encaixe.

Foram conferidos 16 casos (oito junto à mata e oito no rio), com a jogada aceita e sem erros de console. As capturas usam `timescale=0.25` para documentar o efeito transitório; os nomes `pico` e `cauda` são momentos programados da captura, não uma medição exata do máximo do brilho. As pranchas abaixo usam o quadro em que a faixa ficou mais legível.

Comparações: [dia/WebGPU](prancha-encaixe-rio-webgpu-day.jpg), [dia/WebGL2](prancha-encaixe-rio-webgl-day.jpg), [noite/WebGL2](prancha-encaixe-rio-webgl-night.jpg). Dados e queries: [rio](https://github.com/rbizarello-lang/Dorf/blob/68da7905480369a5bfe981e1d5a2834c78d5d455/docs/propostas/r4-conferencia/rio-encaixe.json) e [primeira tentativa junto à mata](atual-encaixe.json). Para repetir a vista exposta, definir `EXTRA_QUERY=auto=21&yaw=1.2` e usar o grupo `encaixe`, prefixo `rio`.

## Chuva (#163)

**Aprovada nas quatro sequências examinadas**, com uma ressalva de alcance: não foram reproduzidos rastros de contorno nem serrilhado forte nos recortes a 100%, mas uma sequência de capturas não certifica todos os movimentos de câmera possíveis. Brasil, semente 11, 45 jogadas, zoom 9, Alta/Ultra em WebGPU e WebGL2. Cada sequência inclui seca, chuva com câmera parada, seis posições durante um giro, 700 ms após soltar a câmera e saída completa da chuva.

A densidade lê como chuva leve a moderada: os filetes aparecem contra telhados e praças sem formar uma cortina que apague casas ou pessoas. Os telhados e torres mantiveram contornos únicos no giro e depois dele. O desfoque nas faixas periféricas do quadro é o acabamento do perfil, distinto de um contorno antigo deixado pela chuva.

![Chuva na Alta/WebGPU, recortes do original a 100%](prancha-chuva-webgpu-high.jpg)

Outros recortes: [Ultra/WebGPU](prancha-chuva-webgpu-ultra.jpg), [Alta/WebGL2](prancha-chuva-webgl-high.jpg), [Ultra/WebGL2](prancha-chuva-webgl-ultra.jpg). As 40 capturas e os resultados estão vinculados em [atual-chuva.json](https://github.com/rbizarello-lang/Dorf/blob/68da7905480369a5bfe981e1d5a2834c78d5d455/docs/propostas/r4-conferencia/atual-chuva.json), sem erros de console. Na janela de oito segundos com chuva, os quatro casos marcaram 60 FPS médios e 1% low de 59,2–59,5. O tempo total de GPU foi 5,42/5,41 ms em WebGPU e 11,62/12,09 ms em WebGL2 (Alta/Ultra); esses números incluem a cena inteira e não medem o incremento isolado da chuva.

## Prancha final dos temas

**18 capturas concluídas e inspecionadas**, todas em `5fc14ab`, Alta/WebGPU, semente 11, 45 jogadas, Paisagem viva ligada e `timescale=0.01`. Nenhum erro de console. A mesma receita de partida permite comparar dia/noite dentro de cada tema; as regras próprias dos temas podem produzir tabuleiros diferentes entre paisagens.

![Nove temas de dia](prancha-day.jpg)

![Nove temas à noite](prancha-night.jpg)

| Tema | Dia | Noite |
|---|---|---|
| Holanda Dourada | [Captura](r3-holanda-day.jpg) | [Captura](r3-holanda-night.jpg) |
| Egito do Nilo | [Captura](r3-egito-day.jpg) | [Captura](r3-egito-night.jpg) |
| Terraços do Oriente | [Captura](r3-oriental-day.jpg) | [Captura](r3-oriental-night.jpg) |
| Brasil Dourado | [Captura](r3-brasil-day.jpg) | [Captura](r3-brasil-night.jpg) |
| Inverno Nórdico | [Captura](r3-inverno-day.jpg) | [Captura](r3-inverno-night.jpg) |
| Alpes | [Captura](r3-chamonix-day.jpg) | [Captura](r3-chamonix-night.jpg) |
| Provença | [Captura](r3-provenca-day.jpg) | [Captura](r3-provenca-night.jpg) |
| Nova Inglaterra | [Captura](r3-novainglaterra-day.jpg) | [Captura](r3-novainglaterra-night.jpg) |
| Capadócia | [Captura](r3-capadocia-day.jpg) | [Captura](r3-capadocia-night.jpg) |

Os Alpes preservam a separação dos telhados da mata na revisão mais recente. As vilas noturnas se distinguem pela luz quente contra o ambiente frio, inclusive no Egito. O mar diurno do Inverno continua sendo o trecho de reflexos mais chamativo da prancha; fica como ponto de atenção visual, sem alteração nesta rodada. Dados e queries: [r3-prancha.json](r3-prancha.json).

## Reprodução

Validação da entrega: `npm run check` passou com 34 grupos, incluindo 600 partidas; `npm run smoke` passou nos 27 cenários em GPU real, nos dois backends. O SHA-256 do build após o check é o mesmo da matriz de desempenho e das conferências de `5fc14ab`. Esses checks não substituem a reprovação de fluidez da Maquete na cena maior descrita acima.

Depois de `npm run build`, executar `node scripts/conferencia-real.mjs dist/index.html docs/propostas/r4-conferencia <grupo> <prefixo>`, com um grupo por vez: `maquete-troca`, `maquete-custo`, `encaixe`, `chuva` ou `prancha`. O coletor usa Chrome instalado (`CHROMIUM_PATH` permite escolher outro executável), WebGPU/D3D11 e `nvidia-smi` do driver NVIDIA; os casos WebGL2 são forçados pela query. Não executar outra carga de GPU durante as medidas.

`FILTER` seleciona um caso pelo nome; `HEADFUL=1` abre uma janela visível; `NO_GPU_TIMER=1` retira o medidor; `TOGGLE_COUNT=2` limita o controle de Maquete a ligar/desligar. São variáveis de ambiente, não opções do produto. Cada execução grava o navegador, a query, o hash do build, os erros e as imagens associadas. Os intervalos da troca medem a resposta dos callbacks de animação; a leitura visual depende também das capturas.

`scripts/pranchas-real.py <pasta> <pasta-dos-originais>` reduz os JPEGs para até 1600 px e guarda os originais antes de montar as pranchas dos temas. Requer Python e Pillow. As composições só reúnem capturas reais; não há retoque do conteúdo do jogo.
