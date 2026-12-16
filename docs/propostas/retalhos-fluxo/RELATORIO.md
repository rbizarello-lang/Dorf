# Retalhos no computador · da paisagem ao primeiro zoom

A continuação em [Retalhos Extenso](EXTENSO.md) mede o recorte de chão e água em mapas grandes.

[Retalhos Campos](CAMPOS.md) divide as tulipas permanentes por região e preserva a ordem da metade fina durante o zoom.
Em 1.001 peças, seis vistas tiveram de 0,6% a 21,2% menos triângulos e até dez chamadas extras. A versão é opcional.

[Retalhos Verdes](VERDES.md) estende o recorte aos demais cultivos, ao capim, às flores e aos juncos.
Em 1.001 peças na extremidade, a redução adicional de triângulos foi de 20,4% no Brasil, 23,6% em Chamonix e 6,7% na Holanda.
Na vista aberta há chamadas extras. A edição é opcional. O jogo também reconhece o repouso da câmera em encostas.
As demais etapas aparecem em [otimizações pendentes](PENDENCIAS.md).

A frente continua a partir do PR #237. Inclui o ateliê de terraços, o feno de Chamonix, copas, leitura do tabuleiro, escala das vilas, tulipas e água indexada. Os ensaios de desempenho incluem FPS, Zoom, Início e Fluxo. Os testes de imagem e de tempo usam páginas locais isoladas. A edição para celular segue em pausa.

## Como experimentar

Com as dependências instaladas, na raiz do projeto, use PowerShell.

```powershell
$env:DORF_FUNDO='1'
$env:DORF_INICIO='1'
$env:DORF_FLUXO='1'
node scripts/terracos/feno/luz.mjs
node scripts/terracos/jardins/fluxo-build.mjs
node scripts/terracos/jardins/validar-fps.mjs --fluxo
$env:DORF_SMOKE_FLUXO='1'
npm.cmd run smoke
```

Abra `.cache/fluxo/Retalhos-Fluxo/Jogar.html` ou um dos atalhos `Mapa-300.html`, `Mapa-600.html` e `Mapa-1000.html`. O build comum conserva os padrões do projeto. A página de estudo usa preferências próprias. Os comandos de comparação com edições históricas leem a página de referência fora do checkout, por exemplo `../../Retalhos-Inicio/jogo.html`. Essa página é dispensável para gerar e jogar Fluxo.

Os detalhes estão nos documentos do [ateliê](../../../scripts/terracos/README.md), do [feno](../../../scripts/terracos/feno/PARECER.md) e de [Jardins e vilas](../../../scripts/terracos/jardins/RELATORIO.md).

## Medições de 14 de dezembro de 2026

Chrome 158.0.8127.108 isolado, RTX 3060 de 12 GB, driver 621.01, WebGPU, 1920 × 1080, Alta, Holanda Dourada de dia, Zen e semente 42. As duas páginas foram abertas em ordem ABBA com 301 peças. O maior intervalo durante a primeira aproximação caiu de 33,3 e 33,4 ms para 16,8 ms nas duas rodadas. Uma passagem adicional com roda simulada repetiu a diferença. O tempo médio até o primeiro segundo fluido aumentou 0,127 s. A amostra curta limita a conclusão.

![Intervalos na aproximação e memória do processo gráfico com 1.001 peças](medidas.jpg)

Os picos de memória dedicada do processo gráfico do Chrome ficaram próximos de 690 MiB com 601 peças e 798 MiB com 1.001 peças em ambas as versões. Uma sessão por versão e tamanho, com consultas espaçadas em pelo menos 450 ms. O navegador entra na conta e pode haver picos entre leituras.

![A mesma vila nas duas edições](comparacao.jpg)

As cinco vistas por backend, em WebGPU e WebGL2, mantiveram as contagens de instâncias, chamadas e triângulos. Os testes controlaram a câmera, a luz e a sequência dos efeitos. Em até 0,081% dos pixels, um canal variou mais de 12 níveis em 255. Os marcadores foram conferidos em separado.

## Limites de integração

As posições e cores da reserva de zoom só precisam ser copiadas novamente após edições. O teste `zoom-standby` exercita a invalidação e o descarte. O recorte do estandarte aparece já no hexágono da abertura para preparar a primeira aparição das missões. O plugin experimental usa detalhes internos do three 0.186.1 e verifica a versão e os trechos transformados. Revalidar ao atualizar o three. Não há alteração em dependências instaladas, regras, placar ou formato dos saves.
