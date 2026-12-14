# Retalhos · Chamonix e luz

Estudo local para desktop a partir de `7f98161`. A versão normal não importa este código. Os scripts de montagem geram páginas separadas em `.cache/feno/Retalhos-Feno`. As chaves locais usam os prefixos `fenoval.` e `luzvale.`.

## Como jogar

Abra `luz.html` para comparar o antes e depois com a divisória. **Conjunto** reúne os três tratamentos. Use **Vegetação** em **Chamonix · Feno ao sol** para ver a mudança de brilho isolada. **Jogar com este tratamento** abre a partida em 3D. A chuva é passageira.

Em `index.html`, compare A, B ou C e as câmeras de 1 a 4. As fotos desta página conservam a iluminação anterior para isolar a mudança na plantação. **Jogar com luz suave** combina o desenho escolhido com a proposta de luz. **Testar um encaixe** põe a próxima peça de feno entre duas vizinhas e permite desfazer e seguir jogando.

## Decisões

- A mantém a versão anterior. B reaproveita os tufos para formar um prado mais cheio. C concentra mais as hastes em leiras e rebaixa os intervalos.
- O modelo transversal e sua tangente usam coordenadas do mundo depois da deformação. O alinhamento das leiras continua através das divisas, com variação local das folhas. A parcela pode continuar irregular. O algoritmo conserva a quantidade de plantas e respeita as clareiras. A margem segura limita o deslocamento das raízes. Peças com água, raízes ancoradas e parcelas com degraus próprios só recebem o ajuste de porte, direção e cor.
- A malha do terreno usa o ensaio de terraços anterior. A proposta não muda a geometria das árvores nem abre outra faixa de muros. A opção Pedra conserva os trechos existentes.
- O teste sintético verifica 14.256 amostras das duas alternativas em seis lados e 36 combinações de giro. Compara posição da faixa, densidade e tangente. A posição de cada tufo continua individual. Os 16.260 registros de tufos incluem os dois acabamentos e as duas alternativas. O ensaio de emendas anterior confere a malha nos três temas.
- Em uma execução de 300 jogadas em Alta (301 peças contando a inicial), A, B e C mostraram 117 chamadas, 59.789 instâncias e 1,311 a 1,312 milhão de triângulos. O conjunto B com luz suave registrou 118 chamadas, 59.789 instâncias e 1,312 milhão de triângulos. A montagem foi de 2,05 s em A, 2,18 s em B, 1,91 s em C e 2,45 s na combinação. Havia outras tarefas em andamento. A dispersão e as diferenças entre builds impedem atribuir custo de CPU ou FPS a cada mudança com uma única rodada.
- Os protótipos são locais e portáteis. Os controles do ateliê só escolhem os parâmetros ao abrir a partida. Sem eles, o jogo segue os padrões de cada edição. O parecer e a pasta de evidências são documentos complementares à montagem.

## Reprodução

Com dependências instaladas e o Chrome isolado disponível em `CHROMIUM_PATH`, execute na raiz do checkout em PowerShell. As fotos principais requerem WebGPU. Rode as verificações com e sem `GL=1` conforme o script. A montagem do ateliê de luz precisa ocorrer antes das capturas das oito cenas.

```powershell
$env:DORF_GPU_REAL='1'
$env:FENO='1'
$env:GL='0'
node scripts/terracos/build.mjs
node scripts/terracos/capturas.mjs
node scripts/terracos/feno/montar.mjs
node scripts/terracos/feno/luz.mjs
node scripts/terracos/feno/cenas.mjs
node scripts/terracos/feno/conferir.mjs
node scripts/terracos/feno/validar.mjs
node scripts/terracos/replay.mjs
./scripts/terracos/feno/medir.ps1
node_modules/.bin/tsc.cmd --ignoreConfig --noEmit --strict --skipLibCheck --target ES2022 --module ESNext --moduleResolution Bundler --types vite/client scripts/terracos/feno/teste.ts scripts/terracos/emendas.ts
node_modules/.bin/rolldown.cmd scripts/terracos/feno/teste.ts --file .cache/teste-feno.mjs --format esm --platform node
node .cache/teste-feno.mjs
node_modules/.bin/rolldown.cmd scripts/terracos/emendas.ts --file .cache/teste-emendas.mjs --format esm --platform node
node .cache/teste-emendas.mjs
$env:GL='1'
$env:CENAS='feno,inglesa,provenca'
node scripts/terracos/feno/cenas.mjs
```
