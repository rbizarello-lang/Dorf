# Otimização: plano e primeiros ganhos

Branch `claude/project-thread-ki8w3q`, a partir da `main` eff5f64. O plano completo, com as medidas, está em [PLANO.md](PLANO.md).

- **Diagnóstico:** com 300 peças a cena ocupa 181 MB de memória JS (77 MB no chão dos blocos, 35 MB nos patamares de vila), desenha a partida inteira em todo quadro (1,83 milhão de triângulos de perto, 71% da decoração em plantações) e compila de 82 a 156 programas de shader antes de deixar jogar, sem tela de carregamento.
- **Feito aqui, sem efeito visual nem mudança de regra:** `npm test` em paralelo (3 min 37 s para 2 min 05 s) com quatro testes que estavam fora do check; oráculo de grupos mais rápido com saída idêntica; água do tabuleiro guardada entre as candidatas (`bestMove` do Relevo de 27,5 ms para 15 ms); patamares de vila compactos (menos 18 MB com 300 peças, somas de verificação iguais); `scripts/memoria.mjs` e `scripts/shaders.mjs`.
- **Verificação:** `npm run check` verde; smoke com todos os casos WebGL2 ok (os WebGPU caem neste contêiner por `Instance dropped`, como na `main`).
- **Próximo passo recomendado:** O1 (chão indexado e compacto) e O2 (tela de carregamento com compilação antecipada). Os itens de triângulo esperam uma medida do `#bench` numa GPU real.
