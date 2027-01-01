# A vila conserva a implantação ao trocar a qualidade

A troca de qualidade reconstrói o tabuleiro com outra densidade de vegetação. Antes, os laços de capim, juncos e plantas da lavoura consumiam parte do mesmo gerador que escolhia parcelas, lotes e construções. Como a sequência continuava em outro ponto, um tufo a mais podia deslocar as casas e mudar o traçado das ruas. O capim de quintal também modificava o sorteio das hortas e muretas seguintes.

A montagem usa a Alta como referência para esses sorteios. As amostras de capim e juncos seguem a mesma sequência da Alta, com emissão ajustada ao nível escolhido e um gerador separado para os excedentes. Na lavoura, o espaçamento da Alta determina onde a sequência de implantação continua, e a geometria das plantas segue o espaçamento do nível selecionado. Os testes de colisão continuam usando construções, vias, relevo e outros obstáculos efetivamente montados.

## Verificação

`npm test -- village-quality` compara Baixa e Ultra com Alta em 1.440 pares de montagens. São nove temas, dez combinações de bordas e oito sementes. A amostra inclui jardins, marcos, trilho, rio, campos com cultura herdada, mata, encosta e Terra contínua. O teste compara construções e seus giros, anexos, muretas, chaminés e os eixos das ruas. Uma segunda asserção exige que a contagem de decoração ainda responda à troca de qualidade.

Na base `fe2e207`, também executei a matriz do teste com Média e Cinema comparados à Alta. As 1.440 comparações adicionais passaram.

Em outra rodada com 360 montagens por nível, comparei cada nível com a Alta da mesma versão. Usei os mesmos temas e combinações de bordas, com as quatro primeiras sementes do teste. O controle é o commit `092f041`.

| Nível | Peças com planta urbana diferente da Alta no controle | Peças com planta urbana diferente da Alta após a correção |
| --- | ---: | ---: |
| Baixa | 325 | 0 |
| Média | 329 | 0 |
| Ultra | 319 | 0 |
| Cinema | 323 | 0 |

Na Alta, posições e cores da malha, água, decorações, ruas e chaminés das 360 montagens produziram a mesma soma de verificação antes e depois. Repeti essa comparação na base `fe2e207` e as duas somas voltaram a coincidir. Nos cinco níveis da versão corrigida, a malha de chão da amostra original somou 282.311 triângulos em cada nível.

Nesta rodada, a montagem da Baixa passou de 4,65 para 6,05 ms de CPU por peça. O custo adicional aparece quando o nível precisa percorrer a sequência da Alta sem emitir todas as plantas. A medição é de montagem em Node e não mede a renderização nem a taxa de quadros.

Na base atualizada `7848ddb`, o smoke de troca de qualidade passou em WebGL2. A instalação limpa embute uma versão de Nunito 14 KB maior que a de outra instalação local com um binário HarfBuzz diferente. Com as mesmas dependências da instalação limpa e o gzip do smoke, o pacote passou de 1.153.046 para 1.153.244 bytes em Node 22.24.0 e em Node 24.22.2. São 198 bytes a mais, medidos após conferir os módulos com `node scripts/tamanho.mjs`. O teto comprimido passa de 1.153 para 1.154 KB, com a mesma folga na revisão de acessos das fachadas. O tamanho bruto e os orçamentos de renderização mantêm os tetos atuais.

As regras de pontuação e o código que lê, grava e reconstrói as jogadas ficam fora da montagem visual. Em um ensaio no Chrome com o controle `fe2e207`, reabri um save v16 de oito jogadas e mantive as jogadas e os 339 pontos ao trocar de Baixa para Alta e voltar.

## Comparação no Brasil

Mesmo tabuleiro no Relevo, com semente 42, 56 jogadas automáticas, zoom 5,5, foco 3 e WebGL2. As capturas usam `fe2e207` como controle. Nas quatro imagens, o tabuleiro tem 57 peças e a partida marca 2.810 pontos. Depois da correção, as casas e as ruas próximas à igreja coincidem na Baixa e na Alta. As duas qualidades continuam com densidade de vegetação e iluminação distintas.

![Brasil Dourado em Baixa e Alta, antes e depois, com a igreja e as casas próximas em destaque](brasil-qualidade.jpg)

## Relação com os outros trabalhos

O ajuste fica no sorteio dos elementos de densidade variável em `tileBuilder.ts`. A [fachada no passeio](https://github.com/rbizarello-lang/Dorf/pull/382) e os [ajustes de jardins](https://github.com/rbizarello-lang/Dorf/pull/384) já estão na base `fe2e207`. A orientação das portas para os ramais segue em uma revisão própria.

## Atualização de 1º de janeiro de 2027

A revisão foi refeita sobre a `main` b8bd4ca, o urbanismo dos PRs #431 a #434 e a orientação das fachadas (#391). Os números acima são os da base original. A lavoura da `main` mudou bastante desde então (seara, cafezal em ruas, chá em sebe), e o laço das fileiras (`plantRows`) foi reescrito sobre a versão atual: o da Alta passa sempre, e os outros níveis plantam numa segunda passada.

Em 27 tabuleiros do jogo (nove temas, três sementes, no plano e na encosta), 1.158 das 1.368 peças de vila mudavam entre a Alta e a Baixa. Agora nenhuma muda, nem na Baixa, nem na Média, nem no Ultra.

Com os lotes iguais em todo nível, `foundations`, que monta na Média, passou a ver os lotes da Alta, e dois defeitos que só quem joga na Alta encontrava apareceram:

- **Galpão sobre a fundação de uma casa funda.** O lote do galpão era conferido pela distância ao centro da casa. Agora ele também não nasce com o meio sobre a fundação dela. Encostar na borda continua valendo, e sobra um ou outro caso em que a casa muda de lugar depois.
- **Casa comprida com bloco de pedra alto.** Na Alta eram 2,6% das casas `long`, acima do teto de 2,5% do teste. A busca do lote ganhou mais um passo (`LONG_MOVE` até 0,16), e a parcela caiu para 2,1%. O teto não mudou.

A **praça do Centro** também variava: as bancas, o andaime e as luzes desviavam do capim, que é mais ralo ou mais denso conforme o nível. Agora o capim, o junco e a lavoura não disputam lugar com a praça e saem de baixo do que ela põe. O teste compara 216 praças.

O que muda na Alta:

- Em 2.754 montagens de peças fora do Centro, seis mudam, por um galpão que saiu de cima da casa.
- Com a encosta do Relevo, a casa comprida que anda um passo a mais muda também as vizinhas (quantidade, tipo e rua): 8 de 973 peças de vila nos temas que têm casa comprida, com quase o mesmo total de casas (3.930 antes, 3.928 depois).
- Em cerca de um terço das praças do Centro, algumas bancas, luzes ou mastros mudam de lugar, em geral para a vaga ao lado, que o capim ocupava (distância mediana de 0,15; a peça tem 0,87 do meio à borda).

O custo de montagem ficou no ruído da medida: na Baixa, de 3,9 para 3,7 a 3,9 ms por peça (216 peças, nove temas, em Node).

![Brasil Dourado, semente 4, na Alta e na Baixa, antes e depois](atualizacao-2027.jpg)
