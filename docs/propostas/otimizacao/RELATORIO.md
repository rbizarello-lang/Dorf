# Otimização: plano e primeiros ganhos

Branch `claude/project-thread-ki8w3q`, a partir da `main` eff5f64. O plano completo, com as medidas, está em [PLANO.md](PLANO.md).

- **Diagnóstico:** com 300 peças a cena ocupa 181 MB de memória JS (77 MB no chão dos blocos, 35 MB nos patamares de vila), desenha a partida inteira em todo quadro (1,83 milhão de triângulos de perto, 71% da decoração em plantações) e compila de 82 a 156 programas de shader antes de deixar jogar, sem tela de carregamento.
- **Feito aqui, sem efeito visual nem mudança de regra:** `npm test` em paralelo (3 min 37 s para 2 min 05 s) com quatro testes que estavam fora do check; oráculo de grupos mais rápido com saída idêntica; água do tabuleiro guardada entre as candidatas (`bestMove` do Relevo de 27,5 ms para 15 ms); patamares de vila compactos (menos 18 MB com 300 peças, somas de verificação iguais); `scripts/memoria.mjs` e `scripts/shaders.mjs`.
- **Verificação:** `npm run check` verde; smoke com todos os casos WebGL2 ok (os WebGPU caem neste contêiner por `Instance dropped`, como na `main`).
- **Próximo passo recomendado:** O1 (chão indexado e compacto) e O2 (tela de carregamento com compilação antecipada). Os itens de triângulo esperam uma medida do `#bench` numa GPU real.

## Segunda rodada (execução do plano aprovado, 30 de novembro)

- **O1, chão compacto:** memória com 300 peças de 147,5 MB para 102,8 MB (o chão dos blocos de 64 MB para 19 MB), sem mudança de imagem: comparação com a base dentro do ruído de duas rodadas da própria base, na Baixa e na Alta, e cena incremental igual à reconstrução nos 17 casos do `npm run scene`.
- **O4, orçamentos:** o smoke agora falha se programas de shader, draw calls, triângulos, instâncias, chão por peça ou memória passarem do teto.
- **O5:** `npm test` de 2 min 05 s para 1 min 20 s, com a mesma saída.
- **O2, primeira parte:** tela de abertura até o primeiro quadro do mapa.
- **O3, programas de shader:** de 156 para 53 com 60 peças na Alta (de 46 para 23 na abertura da Baixa). A causa era uma só: o three compilava um programa por lote de instâncias pequeno, por peça viva e por crescimento de lote. Agora a matriz da instância vai sempre por atributo e os lotes do mesmo material dividem o programa.
- **O9, primeira parte:** o "Onde encaixa" não trava mais o quadro. O clique custava 106 ms de uma vez na Terra com 300 peças; agora a conta anda 8 ms por quadro e as sugestões aparecem alguns quadros depois, com a mesma lista.
- **Suposições:** rodei o check na nuvem (o computador do Roger não tem a pasta do repositório ligada). O WebGPU segue sem conferência local (cai neste contêiner, como na `main`); a CI do PR confere os dois backends.
