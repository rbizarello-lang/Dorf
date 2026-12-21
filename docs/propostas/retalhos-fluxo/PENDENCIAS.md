# Otimizações pendentes no computador · 15 de dezembro de 2026

Escopo da revisão no PR #241. Base consultada no [plano de otimização](../otimizacao/PLANO.md), na [bancada em GPU real](../otimizacao/BENCH.md), na [conferência da Maquete](../r4-conferencia/RELATORIO.md), nos [orçamentos](../../DESEMPENHO.md), nas [dívidas técnicas](../../DIVIDAS.md) e no código da branch. A ordem abaixo considera potencial de ganho, risco visual e dependências. As hipóteses ainda precisam de ensaio antes de qualquer mudança de padrão.

## Prioridade imediata

| Frente | Estado e critério para encerrar |
|---|---|
| 1. FPS e fluidez | A [medição em Alta](VERDES.md) cobre 1.001 peças na RTX 3060, com câmera parada. Faltam 301 e 601 peças, Ultra, ordem inversa, mais sementes e movimento contínuo. Medir aproximação, giro e deslocamento, 1% low, pior quadro, GPU por passe, RAM e VRAM. Verificar consumo com a câmera em repouso na encosta em partida normal. |
| 2. Primeira aproximação e abertura (O2) | Fluxo antecipa materiais e níveis de detalhe na edição de estudo. Medir o custo até o primeiro quadro jogável e o primeiro segundo fluido com mais temas, desfazer e nova partida. Verificar se a criação de mais lotes atrasa a preparação do zoom. Revalidar o plugin ao mudar o three. |
| 3. Lotes de vegetação (O7) | Verdes recorta cultivos, capim, flores e juncos. Nos arbustos e na metade fina só os limites de visibilidade mudaram. Para dividir esses lotes e as árvores, preservar os índices no material, a cor das copas, o empréstimo de árvores e a transição do zoom. Reduzir chamadas na vista aberta e repetir em outros temas e sementes antes de mudar o padrão. |
| 4. Travadas na interação | Separar quedas de peça, reconstrução das vizinhas, viradas de era e giro no Ultra. Traçar a espera entre quadros, o tempo de script, a criação de programas e a fila da GPU. O episódio do Ultra em outra revisão não determina a causa atual. |
| 5. Saves grandes (O9) | Medir leitura, validação, replay e montagem do mapa em separado. Se bloquearem a tela, dividir o trabalho em fatias com progresso e preservar descarte, cartas, desfazer, pontuação e recuperação no erro. |

## Próximos ensaios

| Frente | Estado e critério para encerrar |
|---|---|
| 6. Maquete e troca de qualidade | Repetir as transições em WebGL2 e WebGPU, sobretudo Ultra. Conferir compilação inicial, qualidade, memória liberada, reabertura e zoom. O smoke já verifica recompilação no segundo acionamento em Alta. |
| 7. Objetos animados fora da câmera | Medir atualizações e desenho separadamente. Testar o recorte por trajetos sem parar o tempo dos animais, barcos e aldeões. Conferir reentrada, sombras, foto e vídeo. |
| 8. Superfícies ocultas | Extenso cobre blocos inteiramente fora da vista. Avaliar a geometria ainda enviada quando uma única peça aparece e o que fica atrás de encostas. Controlar custo de CPU, chamadas extras, rios, ondas e emendas. |
| 9. Chão da Baixa e da Média (O8) | Primeiro medir em GPU integrada. Prototipar menos subdivisões no interior seco apenas se o ganho justificar. Manter o perímetro e validar encostas, terraços, fundações e margem dos rios nas duas ordens. |
| 10. Sombras do Ultra (O10) | Medir VRAM das três cascatas e custo ao mover a câmera. Testar resolução menor só nas distantes e rejeitar qualquer perda de estabilidade, sombra de contato ou detalhe de copa. |
| 11. Memória e sessões longas | Repetir ciclos de 1.000 jogadas, recarga, zoom, desfazer, mudanças de tema e qualidade. Observar reservas de instâncias, buffers antigos, compactação, memória de vídeo e perdas de dispositivo. |
| 12. Pós-processamento e Auto | Medir por passe em Alta, Ultra, Cinema de captura, diferentes resoluções e taxas de atualização. Rever apenas os passes que se provarem caros. Evitar desfoque, cintilação e mudança de paleta. |
| 13. Cobertura e integração | Ampliar os pares de imagens e testes de movimento para outros temas, noite, clima e modos Relevo, Terra e Entrepostos. Separar resultados de software e de placa física. Só promover opções experimentais após revisão. |

## Apoio técnico

Manter a fila de encostas testável e separar o restante do fluxo da partida em módulos menores (Q2 e Q3). Consolidar scripts duplicados de captura e tipar os ganchos de depuração. São trabalhos de manutenção, sem ganho de FPS demonstrado.

## Já tratados

O1 compactou a malha, O3 compartilhou programas, O4 introduziu tetos, O5 paralelizou os testes, O6 simplificou o cultivo distante e O11 dividiu o smoke. A parte de sugestões de O9 já roda em fatias. O recorte de chão e água por bloco virou padrão no computador em 21/12/2026. A fila de zoom, o recorte por faixa e os talhões permanecem experimentais. A versão para celular continua em pausa.

## Cobertura antes de alterar padrões

A CI executa os testes unitários dos ensaios. Desde 21/12/2026 o fluxo `Ensaios` (`.github/workflows/ensaios.yml`) roda cada ensaio sozinho no smoke inteiro e nas três fatias da cena (aproximação, reconstrução, recarga e desfazer), mais as emendas de rio e de tulipas com jardins e água indexada: todos passaram ([relatório](../ensaios-tabuleiro/RELATORIO.md)). No mesmo dia a água indexada e os blocos justos viraram padrão no computador. Com `preparo=zoom`, a malha alternativa do Pool pode duplicar a memória dos atributos de instância. O cenário REBUILD do smoke comum não mede essa reserva. Medir também a vista ampla e o pico na troca de detalhe na RTX 3060.
