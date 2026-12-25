# Plano de evolução: avaliação e execução

Avaliação de 25/12/2026 de um plano escrito sobre uma cópia do jogo anterior a 22/10/2026 (14 temas; hoje são nove). Cada achado foi conferido no código da `main` antes de virar trabalho.

## Entregue

1. **Avisos e tela** (PR 343): números dos avisos, missão na prévia, cartas da era no placar, mirante, desenho no estandarte, vídeo em 1080p, copiar foto, plano do entorno desenhado por último.
2. **Fora de época** (este relatório): o que era do século XIX aparecia em temas de outros séculos.

| Antes | Agora |
|---|---|
| silo de aduelas com cintas de ferro em todos os temas | meda de teto móvel (Holanda), cúpulas de barro (Egito, Capadócia), espigueiro (Nova Inglaterra), paiol sobre pés de pedra (Brasil, Oriente, Inverno, Alpes); a Provença (1880 a 1935) fica com o silo. O sítio de lavoura do Brasil também troca a torre pelo paiol |
| celeiro de chapéu de palha no Egito | cúpulas de barro |
| caixas de quadros (1852) em todos | cortiços de palha (Holanda), troncos ocos (Brasil, Oriente, Inverno), tubos de barro (Egito, Capadócia); Alpes, Provença e Nova Inglaterra ficam com as caixas |
| serra circular na serraria | serra de quadro, em todos |
| peça Estação com torre do relógio e apito em todos | só nos Alpes, que têm trem; nos outros, a construção do fim de linha do tema e uma sineta |
| roda d'água na beira do Nilo | a casa fica, sem a roda |
| vaga-lumes na neve, vitórias-régias no fiorde | não aparecem |
| "Falucas" na frase do Egito; carroça de cavalo no Oriente | "Barcas de vela"; carro de boi |

Regra, pontuação e saves não mudam: é só aparência, e os sorteios da peça seguem na mesma ordem (`tests/paiois.ts`).

**Achado no caminho:** bichos soltos em pasto largo viravam a 84°/s, meia-volta num estalo. O `tests/turning.ts` passava por sorte: trocando só o sorteio da cena, a `main` falhava em 8 de 24 sementes. O giro ganhou teto (`CURVE.most`, `src/render/turning.ts`), 31 de 31 sementes passam, e o teste agora confere o teto sem depender do sorteio.

**Da revisão:** os paióis são mais fundos que o silo e entravam na estrada; recuaram 0,04, e o pé e a escada descem até o talude (`SINK`, `src/render/kits/paiois.ts`). O `tests/paiois.ts` mede os dois, no plano e na encosta. O `tests/town.ts` dava por preso o carro que espera atrás de uma tropa em descanso (até 19 s); agora ele dá mais um minuto antes de julgar.

**Testes que dependiam do sorteio:** o three sorteia um id por geometria, então qualquer kit novo mudava a cena de `town`, `town-drove` e `turning`. O sorteio agora recomeça antes da cena. A gente por dentro da tropa, vista de longe, tinha limite de 8% e na `main` passava em 10 de 13 sorteios; em 33 sorteios ela vai de 3,2 a 11,6%, e sem a regra que abre passagem vai de 22 a 38%. O limite foi para 14%. O rebanho dos Alpes tem a mesma folga curta (0 a 3,1% longe do pastor, limite de 2%) e ficou como estava.

Pranchas: `pranchas/kits.jpg` (os kits), `pranchas/estacao.jpg` e `pranchas/paiol.jpg` (antes e depois, na mesma semente).

## Fica para depois

- **Peça especial Moinho d'água no Egito e na Capadócia:** é regra da peça; trocar a construção por uma nora pede um kit próprio.
- **Medir na placa antes de decidir:** ramos condicionais nos shaders, sombra com menos amostras, passe de nuvens, mapa do chão parcial.
- **Bandeiras:** medidas em 25/12, desligadas no código; resultado em `docs/propostas/regras/BANDEIRAS.md`, decisão do Roger.
- **Medir no laboratório e decidir com o Roger:** peça com rio e estrada, peças especiais novas.
- ✓ **Flâmulas da última era** (`src/themes/progress.ts`): saíam em sete dos nove temas, inclusive Egito, Oriente e Brasil. Resolvido em 25/12 com a bandeira de cada época (`docs/propostas/bandeiras/RELATORIO.md`): só os Alpes têm pano no telhado.
- **Vídeo com som** e nos formatos 9:16 e 1:1.
