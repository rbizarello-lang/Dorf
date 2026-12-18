# Retalhos · Luz, vegetação e leitura da partida

> Registro histórico. Comandos de ateliê, capturas avulsas e builds locais ficaram arquivados fora do Git. Veja [como testar no jogo](../RELATORIO.md#como-experimentar).

13 de dezembro de 2026 · Parecer sobre a avaliação visual de 13/12/2026 e as três capturas enviadas pelo Roger.

**Minha prioridade é devolver às peças o contraste e o foco de que a jogada precisa.** O relatório acerta ao priorizar direção de arte. Eu mudaria a ordem de execução. Desfoque periférico, bruma sobre a ilha e reflexo artificial nas folhas aparecem combinados em situações diferentes. É possível separar os três no motor atual. A avaliação original coloca a LUT antes de resolver o foco e a legibilidade da vegetação.

Comparar luz e jogar · Comparar o feno e testar o encaixe

## O que a comparação mostrou

| Cena | Evidência com o mesmo enquadramento | Minha decisão |
|---|---|---|
| Nova Inglaterra, outono | Amanhecer e ajuste do ar. A cor volta a separar copa, encosta e vila. Na vista diurna os amarelos já são fortes. | Preservar a variação da luz. Evitar saturação global. |
| Nova Inglaterra, câmera baixa | Original e proposta. O ângulo de 24° inclui o fundo e deixa ver as faces dos edifícios. | Avaliar as fachadas, as copas do primeiro plano e a distância aparente das montanhas em conjunto. |
| Provença | Entardecer, lente e conjunto. A lente protege os telhados da borda. O ajuste de atmosfera separa a lavanda, o caminho e as árvores no meio da cena. | Incluir chuva como teste próprio. Ainda deve parecer um dia nublado. |
| Chamonix | Feno atual e só vegetação. A faixa clara à direita deixa ver o desenho das leiras. No amanhecer a mata recupera cor, mas já tem sombras densas. | Reduzir o brilho adicional das folhas. Evitar escurecer toda a mata. |
| Brasil | Hora dourada e proposta. A borda fica mais nítida. O predomínio do ocre permanece. | Tratar a cor do entorno à parte. Comparar com entardecer e hora dourada no segundo ensaio, em outra câmera. |

A leitura das capturas do usuário orientou a escolha dos cenários. Não há semente, câmera, hora, clima e perfil confirmados para reproduzir exatamente a partida das imagens. Os pares do ateliê são capturas do motor, com a simulação parada e a mesma cena ao trocar cada opção. Os oito cenários em Alta, 1440 × 900, usam a semente 7, modo Zen e 32 jogadas, exceto feno ao sol, que usa Terra contínua, semente 26 e 39 jogadas. O controle **Original** do ateliê de luz mantém o desenho do campo escolhido, inclusive em Chamonix. Para comparar os desenhos anteriores do feno, use o outro ateliê.

### Intervenções da proposta

- **Atmosfera.** Na região próxima, reduzi em até 72% a densidade da bruma e em até 75% a contribuição da névoa rasteira. A curva devolve o efeito original à distância. A hora, o clima e a iluminação continuam variando. A visibilidade das nuvens volumétricas é outra questão.
- **Lente.** Em Alta, usei 19% da intensidade original do desfoque de miniatura, reduzi a separação de cores nas bordas de 0,0007 para 0,00006 e o grão de 0,032 para 0,012. São parâmetros do material e do pós. O desfoque óptico específico do Cinema ainda precisa de avaliação própria.
- **Vegetação.** Reduzi em 79% o termo adicional do reflexo nas hastes e em 47% a transmissão simulada pelas copas. As cores dos temas, a luz solar direta, as janelas, a água e os sinais da jogada permanecem com suas fórmulas. Esses percentuais são dos termos do shader. O efeito sobre cada pixel depende da iluminação.

No recorte ensolarado de 246 × 86 pixels a partir de (951, 368), o índice de brilho em sRGB de 0 a 255 ultrapassou 230 em **3.987 de 21.156 pixels** do original e em **zero** com apenas Vegetação. O percentil 95 caiu de 243 para 133,6 e ficou em 144,8 no conjunto. Esta medida descreve o recorte do feno, sem inferência sobre o mapa inteiro. A conta pondera R, G, B por 0,2126, 0,7152 e 0,0722 sobre o JPEG. É um indicador de pontos muito claros, distinto de luminância linear ou L*.

## Avaliação das 14 propostas

O documento enviado usa o código de `49e1ccd` e capturas do site publicado. O hash do HTML do site não está registrado. A referência local `7f98161` descende dele por cinco commits, com mudanças em relevo, câmera, atualização de peças e outros pontos. O protótipo funciona em separado. Os achados complementares abaixo vêm de 16 cenas WebGPU e seis WebGL2 do build local padrão, em Chrome isolado com RTX 3060. Uma captura adicional de Provença próxima em WebGL2 não estabilizou e ficou fora das conclusões. A ficha das cenas e os dados brutos estão em auditoria.

| PR sugerido | Parecer e critério que eu usaria |
|---|---|
| 14 · Regressão | Começar por aqui. O comparador atual já tem tolerância de 0,5% sob condições específicas e seis vistas. Primeiro repetir três vezes o mesmo build com câmera assentada, tempo congelado e perfil fixo. Registrar a variação residual por região e por backend. Comparar também com a imagem aprovada. Uma diferença pequena pode apagar uma fileira inteira. |
| 1 · Ilha e fundo | Alta prioridade, começando pelo Egito. O relatório usa 20 pontos de luminosidade na seção 2.1 e 15 na tabela. O recorte central mistura chão, sombra e fundo. Proponho obter uma máscara do tabuleiro e amostrar pares perpendiculares ao contorno, por tipo de fundo, excluindo HUD e fantasma. Registrar mediana, pior décimo e extensão contínua dos trechos de baixo contraste. Examinar a versão em cinza e testar a mira antes de adotar um limite. A variável de raio explorado sozinha não descreve uma fronteira com reentrâncias. |
| 2 · Nuvens | A aparência de manchas existe em Alta e Cinema. Isolar o passe de nuvens com a mesma câmera. Medir o quanto ele cobre casas disponíveis e lavouras. Proibir qualquer pixel quase branco puniria também espuma e neve e deixaria passar áreas cinzentas desfocadas. |
| 3 · Flores | Antecipar a revisão de brilho para toda a vegetação. Na Holanda de perto, vejo pétalas e marcas circulares repetitivas. A faixa branca de dia escurece de 0,33 para 0,11 à noite, enquanto o prado cai de 0,31 para 0,10 em luminância linear local. A hipótese de luminosidade constante não se sustenta nessa amostra. Medir por cor, estágio e distância, com a tulipa especial separada. A média de matiz de um canteiro multicolorido é frágil. |
| 4 · Maquete | Zoom 11 quase esconde a mesa. Zoom 16 revela a moldura pelo topo. Oferecer enquadramento da maquete ao entrar e preservar o controle da câmera. Forçar os quatro lados durante toda partida reduziria a área útil. |
| 5 · Casa vazia | O vão percebido combina lateral alta, material translúcido e contraste com o fundo. Testar uma base óptica mais rasa e uma borda curta, sem engrossar peças. Conferir a leitura dos alvos legais com e sem fantasma. Medir somente pixels escuros confunde talude com sombra. |
| 6 · LUT | Adiar. O motor já combina luz da hora, gradação do tema e saturação pelo zoom. O [Lut3DNode](https://threejs.org/docs/pages/Lut3DNode.html) aplica uma tabela de cor. A direção dessa correção ainda precisa ser definida. Aprovar duas ou três referências com sombras e realces plausíveis antes de gerar tabelas por horário. Aumentar o desvio de luminosidade em 20% também pode estourar realces. |
| 7 · Copas | Holanda sem pós ainda tem folhas claras. Inverno e Oriente pedem atenção às sombras dentro da mata. Comparar copas adjacentes e silhueta em movimento. Uma distância fixa à cor da grama ignora a variedade do bosque. |
| 8 · Contato | Alta e Ultra já têm oclusão. Para detalhes pequenos, isolar um protótipo de [SSSNode](https://threejs.org/docs/pages/SSSNode.html) na luz direta. Testar bordas da tela, cercas e personagens em movimento. Cronometrar A/B em hardware real. A meta de 0,5 ms continua em aberto. |
| 9 · AO nos vértices | Separar auto-oclusão do kit de contato com o terreno. Escurecer vértices de uma casa não desenha sua sombra no solo. Um teste com [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) só se justifica depois da comparação com gradientes já existentes. Medir baixas qualidades, carga e emendas após reconstrução. |
| 10 · Chão | Já há ruído em múltiplas escalas e microdetalhe em `materials.ts`. Verificar a leitura com a lente mais limpa antes de adicionar grão. Variância do laplaciano também cresce com ruído. Usar rotação lenta e zoom. [tsl-textures](https://github.com/boytchev/tsl-textures) pode servir de referência, respeitando a licença da versão consultada. |
| 11 · Vilas | A repetição aparece na Capadócia e em Nova Inglaterra. Priorizar variedade de silhuetas e agrupamento em ruas sobre contagem de tons quase iguais. Preservar escala de portas, alturas plausíveis e determinismo na rotação. |
| 12 · HUD | Fazer um teste de uso à parte. Medir tempo para girar, desfazer e encontrar missões. O teste tinta/painel não cobre foco, desabilitado ou o fundo atrás de controles translúcidos. O número de controles deve decorrer das tarefas observadas. |
| 13 · Resolução | Manter como pesquisa. [TAAUNode](https://threejs.org/docs/pages/TAAUNode.html) depende de histórico, profundidade e velocidade. [FSR1Node](https://threejs.org/docs/pages/FSR1Node.html) é uma alternativa espacial. Travar as escalas internas depois de definir a qualidade e comparar água, vento, fantasma, arraste e tempo de quadro. O benchmark atual reaplica a qualidade e pode redefinir a escala. |

**Sobre a ilha.** Em recortes locais a razão de luminância entre solo e fundo ficou em 1,12 no Egito, 1,10 no Brasil, 1,38 em Provença, 1,10 na Capadócia e 1,11 na Holanda. Para as laterais das peças, os mesmos temas deram 1,35, 1,93, 1,90, 3,36 e 1,49. Uma medida única do centro da ilha ocultaria essas diferenças. São amostras independentes do cálculo ΔE do relatório.

**Ferramentas.** Para o teste de cor, primeiro reaproveitaria o conversor em `tests/legibility.ts`. [Culori](https://github.com/danburzo/culori) e [pixelmatch](https://github.com/mapbox/pixelmatch) são candidatos para os testes se faltar conversão ou comparação perceptual. Mantive o experimento com o three 0.186.1 do projeto. Nenhuma biblioteca, extensão, chave ou gerador foi adicionado. Não usei popularidade dos repositórios como critério de aprovação.

## Limites da decisão

- A comparação de luz é experimental em Alta no desktop. O ateliê usa imagens fixas. O botão de jogo abre o motor com o tratamento selecionado. A chuva é passageira. Não foi feita análise temporal completa de cintilação, vídeo exportado ou todos os níveis de qualidade.
- O complemento conferiu Cinema na Holanda e Entrepostos no Egito em situações específicas. Isso não cobre todos os modos. A versão para celular continua em pausa.
- Recomendo aprovar primeiro o conforto visual durante o jogo, com o brilho das plantas reduzido, e preservar o efeito de miniatura mais forte para quem o escolher. Não alterei a versão publicada, as paletas nem os padrões do jogo principal.
