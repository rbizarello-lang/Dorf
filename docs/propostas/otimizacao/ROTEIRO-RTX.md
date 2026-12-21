# Roteiro da sessão de medida na RTX 3060 (mapas grandes e pausas)

Para a próxima sessão do Roger com a placa livre (decisão D5 do `AGENTS.md`: navegador isolado do aplicativo do Claude, só o jogo publicado). Uns 10 minutos.

## Antes

- Nada mais usando a placa: jogo, vídeo, outra aba com 3D, gravação de tela. A medida de 21/12 saiu inválida porque a placa estava dividida.
- O painel do navegador do aplicativo à mostra e em tela cheia (no 4K com escala de 150%, a janela fica com 2560×1440 em CSS).
- O jogo publicado já com o PR das cascatas (o fluxo "Páginas" verde depois do merge; a página muda uns 15 minutos depois).

## As três medidas, nesta ordem

Cada uma termina com o botão "Copiar"; a tabela colada vai para o `BENCH.md` com a placa, o navegador, a tela e a data.

1. `https://rbizarello-lang.github.io/Dorf/#bench=classico&benchlevel=ultra`: o caso da pausa. Na matriz de 05/12 o Ultra tinha 1% low de 4,6 qps e pior quadro de 1,5 s a 1,9 s no giro. Esperado agora: pior quadro abaixo de ~100 ms e a coluna nova "Pior no zoom" também.
2. `https://rbizarello-lang.github.io/Dorf/#bench`: o Clássico na Alta e o Relevo nos quatro níveis, comparável com a matriz de 05/12 (60 peças).
3. `https://rbizarello-lang.github.io/Dorf/#bench=grande`: 1.000 peças na Alta e no Ultra. Leva mais para montar (a tela fica parada uns segundos antes de cada nível). É a primeira medida de mapa grande em GPU real e decide O7 (lotes de vegetação por região) e O10 (sombra do Ultra).

## O que cada número decide

| Medida | Se sair assim | Próximo passo |
|---|---|---|
| Pior quadro e "Pior no zoom" do Ultra (1) | abaixo de ~100 ms | a causa das pausas era a compilação por material das cascatas; fechar o ponto 1 do `BENCH.md` |
| o mesmo | ainda acima de 1 s | perfilar no `#gpu` com o painel aberto; a pausa vem de outro lugar (driver, troca de nível) |
| GPU por quadro com 1.000 peças na Alta (3) | acima de ~10 ms | O7: ligar `?lotes=verdes` por padrão (o ensaio já existe) e medir de novo |
| o mesmo, só no Ultra | Ultra muito acima da Alta | O10: sombra do Ultra (cascatas de 4096) |
| CPU por quadro com 1.000 peças (3) | acima de ~8 ms | corte por região no JS (enfeites, `cullProps`) antes de mexer na GPU |

## Medidas por software que servem de base (21/12, WebGL2, Holanda, semente 42)

- 1.000 peças na Alta, enquadramento padrão: 185 draw calls, 3,03 milhões de triângulos, 94 mil instâncias.
- Memória JS depois da coleta com 1.000 peças: 264 MB na `main`; a malha de enfeites indexada (mesmo PR) tira cerca de 40 MB dela.
- Programas de shader até poder jogar no Ultra: 116 na `main`, 61 com o PR (igual à Alta).
