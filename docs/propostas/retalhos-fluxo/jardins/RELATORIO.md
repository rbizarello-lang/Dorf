# Retalhos · Jardins e vilas

> Registro histórico. Comandos de ateliê, capturas avulsas e builds locais ficaram arquivados fora do Git. Veja [como testar no jogo](../RELATORIO.md#como-experimentar).

Edição de avaliação para computador de 14 de dezembro de 2026. Parte da Mesa, revisão `d523550`. A versão principal e os dados das partidas anteriores ficam separados.

Abra **Jogar.html** para entrar no campo da captura, em Zen, Holanda Dourada, semente 7, depois de 12 jogadas. Afaste a câmera com a roda do mouse para ver os encaixes. **Comparar.html** reúne nove vistas. Arraste a divisória ou use os botões para comparar a cena inteira. O botão de jogar abre a vista correspondente. Abrir diretamente o arquivo interno `jogo.html` sem os parâmetros do lançador usa os padrões da base.

## O que observar

- **Entre as tulipas.** O edifício vermelho é o celeiro familiar holandês, de cobertura piramidal de junco. A parede passa de 0,030 para 0,068 unidades do modelo. O telhado sobe junto, o piso ganha um embasamento e o conjunto fica 10% mais largo. A altura do piso à cumeeira aumenta cerca de 40%. A clareira e o assentamento acompanham o novo volume. A escada que terminava solta diante da casa dupla desaparece. Um lance só é admitido quando o patamar alcança uma entrada compatível com a cota do terreno.
- **Viela do canal.** Parte das casinhas eram cópias reduzidas usadas como galpão. Onde o recuo é estreito agora há lenha empilhada. As casas secundárias, de fileira, de doca e de moinho respeitam uma escala vertical mínima de 1,42 antes do crescimento. A casa rural também ganhou altura. A forma e a altura dos telhados continuam variando com a época e o tipo de casa. Alguns quintais ficam mais abertos e a distribuição de detalhes ao lado das casas pode mudar.
- **Cultivo.** As tulipas têm bordas irregulares. A terra aparece entre os caules de perto. No zoom médio as faixas ganham cor conforme a distância e a maturidade. O desenho usa as coordenadas das fileiras comuns às peças. Em trechos com poucas hastes a faixa de cor continua visível. O ajuste específico das tulipas preserva o caminho da lavanda.
- **Arquitetura.** A Nova Inglaterra combina empenas frontais, telhados assimétricos e quatro águas. Na Capadócia aparecem portais de pedra, terraços e cúpulas. Os temas escolhem os modelos. Pesos e regras de jogo permanecem iguais.
- **Matas.** Nas copas com volume, o ajuste suaviza a sombra pintada na base e reduz o contraste das pinceladas. É uma diferença discreta nas vistas de Inverno e Oriente. Conserva a silhueta e a variação de luz da Mesa.
- **Água.** A malha estática compartilha vértices quando posição, fluxo e leito coincidem exatamente. Se a correnteza muda, o conjunto local pode ser separado. O leito, o percurso das barcas e a ordem dos triângulos são preservados.

## Custo medido

Chrome isolado, GeForce RTX 3060, qualidade Alta, 1280 × 800, modo Zen, semente 42 e 300 jogadas mais a peça inicial. Cinco enquadramentos por tema, com a câmera controlada. Na vista de mapa em WebGPU, comparando a Mesa com o conjunto completo, obtive os números abaixo.

| Paisagem | Triângulos antes | Triângulos agora | Variação | Chamadas antes → agora |
| --- | ---: | ---: | ---: | ---: |
| Holanda Dourada | 1.044.564 | 1.020.907 | −2,26% | 116 → 117 |
| Capadócia | 1.129.796 | 1.112.052 | −1,57% | 110 → 111 |
| Nova Inglaterra | 1.265.375 | 1.210.271 | −4,35% | 112 → 113 |

Nas 15 combinações os triângulos caíram entre 1,57% e 4,35% e o custo adicional foi de zero ou uma chamada. O ganho inclui a substituição de galpões e a distribuição diferente dos lotes. A indexação isolada da água conserva o número de triângulos.

No ensaio de 27 peças com água dos nove temas, a memória reservada para os atributos e índices da malha de água caiu de 1.549.728 para 588.408 bytes (−62,0%). Essa medição cobre somente os buffers dessa amostra. O teste não mede a memória total da placa ou o FPS.

Na comparação isolada da água na Holanda, as cinco vistas em WebGPU e as cinco em WebGL2 mantiveram chamadas, triângulos e instâncias. O limite de comparação foi de 0,5% dos pixels com diferença acima de 12 em algum canal de cor. O máximo observado foi de 0,073% em WebGPU e zero acima desse limiar em WebGL2. As imagens finais em WebGPU têm pequenas diferenças residuais.

## Verificação

- 43 testes do projeto, com 600 partidas simuladas, análise de tipos e build.
- 1.440 peças sintéticas de nove temas. Foram verificadas 6.583 moradias nas quatro eras, com 26.332 comparações das dimensões e da correspondência entre parede e telhado.
- Ensaio das fundações com a edição ativa em Clássico, Zen e Relevo. Das 9.876 casas, 6.681 usavam bloco de pedra. O solo amostrado ficou no nível do piso ou abaixo dele. Essa verificação cobre moradias. Os celeiros foram conferidos visualmente na Holanda.
- Testes de emenda dos rios em ambas as ordens e de continuidade das tulipas, incluindo crescimento, reconstrução e desfazer.
- Cinco casos dirigidos de igualdade entre cena incremental e reconstrução completa em WebGL2. Foram usados corredeira em Relevo, desfazer rápido, Provença, árvores de perto e Alpes.
- Comparador, abertura pelo lançador, zoom, encaixe, desfazer e reconstrução no navegador. As fotos usam a mesma câmera e semente. Partículas e personagens em movimento podem variar.

## Reprodução no clone

Execute os comandos a partir da raiz do clone. A saída local fica em `.cache/jardins/Retalhos-Jardins`. Para testar o build comum com a edição ativa, use `?jardins=vivos&agua=indexada&mesa=clara&blocos=justos`. O lançador também leva a lente e a luz do ensaio anterior.

```powershell
npm.cmd run check
npm.cmd run smoke
node scripts/terracos/jardins/escala.mjs
node scripts/terracos/jardins/escala.mjs --encostas
node scripts/river-seams.mjs --agua-indexada --jardins
node scripts/river-seams.mjs --agua-indexada --jardins --tulipas
$env:JARDINS='1'
npm.cmd run scene -- corredeira-relevo-rapido
node scripts/terracos/feno/luz.mjs
node scripts/terracos/jardins/jogo.mjs
node scripts/terracos/jardins/cenas.mjs
node scripts/terracos/jardins/entrega.mjs
node scripts/terracos/jardins/jogar.mjs
node scripts/terracos/jardins/custo.mjs
$env:GL='1'
node scripts/terracos/jardins/custo.mjs
$env:GL='0'
foreach ($theme in 'holanda','capadocia','novainglaterra') {
  $env:TEMA=$theme
  node scripts/terracos/jardins/custo.mjs --conjunto
}
```

Para o Claude, a base de integração é a edição Mesa. O experimento depende dos ajustes de luz e enquadramento desse clone. Manter a edição para computador separada até a avaliação das nove vistas. A versão para celular permanece em pausa.
