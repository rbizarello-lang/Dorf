// Teste de fumaça no navegador: abre o build (dist/index.html) no Chromium headless, em
// WebGPU e em WebGL2 (?webgl), deixa a IA colocar 12 peças e falha se o console tiver erro
// ou se o tabuleiro não chegar a 13 peças. Pega o que os testes em Node não veem: um nó TSL
// que não compila num dos backends, um erro de inicialização no main.ts, um recurso que falta.
// Além de Baixa, abre Alta e Ultra (poucas peças, para caber na CI) nos dois backends e, num caso
// à parte, troca a qualidade (Baixa, Alta, Ultra, Média) e a hora (dia, entardecer, noite) em tempo
// real com a partida aberta: é onde um nó TSL de pós ou de noite que só compila nesse nível falha.
// Uso: npm run build && node scripts/smoke.mjs [filtro]   (a CI roda os dois em todo pull request; o filtro roda só os casos com esse trecho no nome)
// `SMOKE_GROUP=webgpu|webgl2|longos|orcamento|medicao-61|medicao-301` roda só uma parte: a CI divide o smoke nessas seis, em paralelo (ci.yml). `medicao-*` confere a
// amostragem quadro a quadro (`quadros.mjs`) com 61 e 301 peças, na Alta e na Baixa, nos dois backends. `orcamento` são os
// casos dos orçamentos de desempenho (`budget`), os mais demorados, mais o aviso de licença e o tamanho do pacote; `longos`, os
// dois do WebGL2 que levam minutos cada um (Maquete ao vivo e celular); os outros vão pelo backend.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { launch } from './browser.mjs';
import { branchOnly } from './shaderVars.mjs';
import { SIMULA, sample, watchFrames } from './quadros.mjs';

const DIST = path.resolve('dist');
const TILES = 13; // a peça inicial + ?auto=12
const TIMEOUT = Number(process.env.SMOKE_TIMEOUT ?? 180000);
// Ruído de rede do ambiente (fontes do Google, proxy) e avisos de driver do SwiftShader.
const IGNORE = /fonts\.g|ERR_|net::|GL Driver|vertex count of 0/;

// Servidor estático mínimo: o build é um arquivo só, mas o navegador ainda pede o favicon e afins.
const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  const file = path.join(DIST, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
// `ENSAIO=jardins=vivos` (vários com `&`) liga ensaios de `src/render/boardClarity.ts` em todos os casos: é o que o fluxo
// `.github/workflows/ensaios.yml` usa para conferir cada ensaio antes de ele virar padrão. Os orçamentos continuam os mesmos, então um
// ensaio que custa mais aparece como orçamento estourado, com a medida.
const ENSAIO = process.env.ENSAIO ?? '';
if (ENSAIO && !/^[a-z]+=[a-z0-9]+(&[a-z]+=[a-z0-9]+)*$/.test(ENSAIO)) {
  console.log(`FALHOU: ENSAIO=${ENSAIO} inválido (use chave=valor, unidos por &)`);
  process.exit(1);
}
if (ENSAIO) console.log(`ensaio ligado em todos os casos: ${ENSAIO}`);

const want = (c) => (c.bench ? 61 : c.tiles ?? TILES);
const cases = [
  // ?bench: só confere que abre, monta o tabuleiro e mostra o painel (a tabela inteira leva minutos no SwiftShader).
  { name: 'bench', q: 'bench&quality=low', backend: 'webgpu', bench: true },
  { name: 'webgpu', q: 'theme=holanda&seed=3&auto=12&quality=low', backend: 'webgpu' },
  { name: 'webgl', q: 'theme=egito&seed=3&auto=12&quality=low&webgl', backend: 'webgl2' },
  { name: 'provenca', q: 'theme=provenca&seed=7&auto=8&quality=low', backend: 'webgpu', theme: 'Provença', tiles: 9 },
  { name: 'novainglaterra-webgl', q: 'theme=novainglaterra&seed=7&auto=8&quality=low&webgl', backend: 'webgl2', theme: 'Nova Inglaterra', tiles: 9 },
  { name: 'capadocia-webgl', q: 'theme=capadocia&seed=7&auto=8&quality=low&webgl', backend: 'webgl2', theme: 'Capadócia', tiles: 9 },
  { name: 'chamonix-webgl', q: 'mode=terra&theme=chamonix&seed=7&auto=8&quality=low&webgl', backend: 'webgl2', theme: 'Alpes', mode: 'Terra contínua', tiles: 9 },
  // O modo Relevo liga o encaixe fluido (chão, água e costa deslocados) por padrão: confere os dois backends.
  { name: 'relevo', q: 'mode=relevo&theme=holanda&seed=3&auto=12&quality=low', backend: 'webgpu' },
  { name: 'relevo-webgl', q: 'mode=relevo&theme=oriental&seed=3&auto=12&quality=low&webgl', backend: 'webgl2' },
  // Terra contínua: pelo parâmetro e pelo #hash (a prévia publicada só recebe o hash), nos dois backends. O texto da era traz o nome do modo.
  { name: 'terra', q: 'mode=terra&theme=holanda&seed=3&auto=12&quality=low', backend: 'webgpu', mode: 'Terra contínua' },
  { name: 'terra-hash-webgl', q: 'theme=brasil&seed=3&auto=12&quality=low&webgl', hash: '#mode=terra', backend: 'webgl2', mode: 'Terra contínua' },
  { name: 'entrepostos', q: 'mode=entrepostos&layout=forquilha&freight=madeira&theme=holanda&seed=42&auto=12&quality=low', backend: 'webgpu', mode: 'Entrepostos' },
  { name: 'entrepostos-hash-webgl', q: 'theme=egito&seed=42&auto=12&quality=low&webgl', hash: '#mode=entrepostos&layout=enseada&freight=direto', backend: 'webgl2', mode: 'Entrepostos' },
  { name: 'entrepostos-dialogo-webgl', q: 'mode=entrepostos&seed=3&auto=6&webgl&quality=low', backend: 'webgl2', mode: 'Entrepostos', tiles: 7, freightDialog: true },
  // Limite de buffers de vértice do WebGPU (maxVertexBuffers = 8): a Alta com a Paisagem viva e o TRAA tem o pior caso (matriz anterior da instância).
  // O `?vbuf` conta, em qualquer backend, os buffers que cada malha usa; roda em WebGL2 para valer também sem GPU.
  // O mesmo caso confere os orçamentos de desempenho da cena de 61 peças (`BUDGET.base`, abaixo).
  { name: 'buffers-de-vertice', q: 'theme=holanda&seed=7&auto=60&quality=high&mode=zen&viva=1&zoom=34&vbuf&webgl', backend: 'webgl2', vbuf: true, budget: 'base', tiles: 61 },
  // Orçamentos do mapa grande (ponto 5 da auditoria): 300 peças na Alta, também com a câmera de perto, e na Baixa. O `?stress` põe as
  // peças sem animação; o Zen liga a Paisagem viva, como no caso de 61.
  { name: 'orcamento-300-alta', q: 'theme=holanda&seed=42&stress=300&quality=high&mode=zen&viva=1&webgl', backend: 'webgl2', budget: 'alta300', tiles: 301 },
  { name: 'orcamento-300-baixa', q: 'theme=holanda&seed=42&stress=300&quality=low&mode=zen&viva=1&webgl', backend: 'webgl2', budget: 'baixa300', tiles: 301 },
  // Vida útil dos buffers (issue #115): o three destrói o buffer da GPU de uma geometria descartada, e um buffer intercalado dividido entre lotes
  // quebrava os outros (`Buffer used in submit while destroyed`). Queda animada, troca de era, zoom além das árvores leves (rig.dist 18) e desfazer.
  { name: 'vida-dos-buffers', q: 'mode=terra&theme=holanda&seed=16&auto=15&quality=high', backend: 'webgpu', mode: 'Terra contínua', vida: true, tiles: 16 },
  { name: 'vida-dos-buffers-webgl', q: 'mode=terra&theme=holanda&seed=16&auto=15&quality=high&webgl', backend: 'webgl2', mode: 'Terra contínua', vida: true, tiles: 16 },
  // Um #mode= inventado é ignorado (abre no modo de sempre).
  { name: 'hash-invalido', q: 'theme=holanda&seed=3&auto=12&quality=low', hash: '#mode=inventado', backend: 'webgpu', mode: 'Clássico' },
  // Estudo do mundo em miniatura (`?miniatura`): a base de maquete, o foco macro, a lente e o foco inclinado na Alta; a faixa leve na Média; pelo hash, como na prévia publicada.
  { name: 'miniatura-webgl', q: 'theme=egito&seed=5&auto=12&quality=high&miniatura=base.foco.tinta.lente.inclinado&webgl', backend: 'webgl2' },
  { name: 'miniatura-media-webgl', q: 'theme=holanda&seed=5&auto=12&quality=medium&miniatura&webgl', backend: 'webgl2' },
  { name: 'miniatura', q: 'theme=oriental&seed=5&auto=12&quality=high', hash: '#miniatura', backend: 'webgpu' },
  // A opção "Maquete" de Aa com a partida aberta: liga na Alta (base, foco macro e tinta; o foco é um uniforme, desligar e religar não
  // compila nada), desce para a Média (o pós é refeito para a faixa leve) e desliga.
  { name: 'maquete-ao-vivo-webgl', q: 'theme=brasil&seed=5&auto=8&quality=high&webgl', backend: 'webgl2', tiles: 9, maquete: true },
  // Alta e Ultra ligam sombras, GTAO, TRAA, bloom e tilt-shift: poucas peças bastam para compilar tudo.
  { name: 'webgpu-alta', q: 'theme=inverno&seed=5&auto=8&quality=high', backend: 'webgpu', tiles: 9 },
  { name: 'webgpu-ultra', q: 'theme=oriental&seed=5&auto=8&quality=ultra', backend: 'webgpu', tiles: 9 },
  // Alta na resolução da tela (placa forte): o TAAU próprio (`src/render/taau.ts`), na escala cheia e com a cena a 2/3, sem programa novo na troca.
  { name: 'taau', q: 'theme=holanda&seed=5&auto=8&quality=high&nativa=1', backend: 'webgpu', tiles: 9, taau: true },
  { name: 'taau-webgl', q: 'theme=holanda&seed=5&auto=8&quality=high&nativa=1&webgl', backend: 'webgl2', tiles: 9, taau: true },
  // Perfil de celular (`?celular=1`) numa tela de iPhone: o quadro nos pixels da tela, a cena no orçamento dela, a foto do tamanho da
  // tela e a volta sozinha depois de a placa cair (uma vez; na segunda seguida fica o cartão).
  { name: 'celular-webgl', q: 'celular=1&theme=holanda&seed=5&auto=8&quality=high&webgl', backend: 'webgl2', tiles: 9, celular: true, page: { viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
  // No WebGL2 (a partida custa ~25 s por caso no SwiftShader) Alta e Ultra entram pela troca ao vivo,
  // que também cobre a mudança de nível com a partida aberta. Troca: qualidade pelo menu do botão e
  // hora pelo botão de hora (dia e noite, com a passagem entre os dois).
  // Ultra (cascatas de sombra): ir e voltar no zoom não compila programa novo. O `CSMShadowNode` do three montava uniformes novos para
  // cada material e o id deles entrava no texto do shader: 40 programas no primeiro zoom e 18 a cada ida e volta (`stableCsm.ts`).
  { name: 'ultra-zoom-webgl', q: 'theme=holanda&seed=7&auto=24&quality=ultra&mode=zen&viva=1&webgl', backend: 'webgl2', tiles: 25, zoomUltra: true },
  { name: 'ao-vivo-webgl', q: 'theme=holanda&seed=3&auto=6&quality=low&time=day&webgl', backend: 'webgl2', tiles: 7, live: true },
  // Troca de nível com a partida aberta: a sombra montada tem de ser a do nível novo. Média → Baixa → Média apagava o tabuleiro (erro
  // `depthTexture` no three), Alta → Ultra ficava com a sombra única redesenhada a cada quadro e Ultra → Alta com as cascatas soltas.
  { name: 'troca-de-qualidade-webgl', q: 'theme=holanda&seed=3&auto=6&quality=medium&webgl', backend: 'webgl2', tiles: 7, trocas: true },
  // Pouso da peça (A3, landing.ts): os efeitos e o som saem no quadro do contato com o chão (aos 0,27 s), uma vez só, e a jogada
  // desfeita antes do contato não dá nenhum. Com o mundo parado pelo `__drop`, quadro a quadro.
  { name: 'pouso-webgl', q: 'theme=holanda&seed=3&auto=6&quality=low&mode=zen&webgl', backend: 'webgl2', tiles: 7, pouso: true },
  // Passeio na rua (`src/ui/passeio.ts`): descer pelo botão, andar, sair pela tecla e descer de novo, nos dois backends. No WebGPU, lento por
  // software, com menos movimento: a descida vira um corte. No WebGL2, na Partida rápida, que não tem sítio: a malha dos carimbos é vazia, e o
  // passeio, que a esconde na rua, já a tinha deixado à vista no mapa.
  { name: 'passeio', q: 'theme=holanda&seed=5&auto=8&quality=high&ciclo=0', backend: 'webgpu', tiles: 9, passeio: true, page: { viewport: { width: 640, height: 400 }, reducedMotion: 'reduce' } },
  { name: 'passeio-webgl', q: 'theme=inverno&seed=5&auto=8&quality=high&mode=rapida&ciclo=0&webgl', backend: 'webgl2', tiles: 9, passeio: true, page: { viewport: { width: 640, height: 400 } } },
  // Amostragem (`quadros.mjs`): os quadros contados têm de ser os desenhados, e na Alta o intervalo tem um quadro que refaz a sombra.
  ...[61, 301].flatMap((tiles) => ['high', 'low'].flatMap((quality) => ['webgpu', 'webgl2'].map((backend) => ({
    name: `quadros-${tiles}-${quality === 'high' ? 'alta' : 'baixa'}-${backend}`,
    q: `theme=holanda&seed=42&stress=${tiles - 1}&quality=${quality}&mode=zen&viva=1${tiles === 61 ? '&zoom=34' : ''}${backend === 'webgl2' ? '&webgl' : ''}`,
    backend, tiles, quadros: true,
  })))),
];

// Orçamentos de desempenho (O4, docs/propostas/otimizacao/PLANO.md, e ponto 5 da auditoria): o que se conta sem GPU e não depende da
// máquina. Cada linha é [medida de quando o teto foi posto, teto]; o teto é a medida com 15% de folga (25% na memória, que o navegador
// arredonda). Cada rodada imprime a medida e a porcentagem do teto, para a folga que sobra ficar à vista antes de estourar.
// Estourou? Se a mudança justifica o custo (regra dos ~10% do AGENTS.md), suba o teto e a medida aqui e explique no commit;
// se não, é a regressão que este teste existe para pegar. `cortes` é exato: cor ou peso do chão fora da faixa dos 16 bits (`groundMesh.ts`)
// ou cor de enfeite fora dela (`propLayer.ts`).
const BUDGET = {
  // Caso `buffers-de-vertice`: 61 peças, Holanda, semente 7, Alta, Zen com a Paisagem viva, WebGL2, janela de 960×600, zoom de jogo.
  // Medidas de 2026-11-30, iguais em duas rodadas seguidas. Os programas de shader eram 156 antes de as matrizes de instância irem
  // por atributo (`instancesAsAttributes` em gpu.ts): se voltarem a crescer com o número de lotes, é isso que deixou de valer.
  // Em 2026-12-11 a mesma cena dava 156 draw calls (98% do teto), ~6 mil instâncias e 72 MB: os tetos ficaram os de antes.
  // Em 2026-12-18 (A7, marcos gerados pelos scripts do Blender portados) a main dava 76 MB e a mudança 78, em duas rodadas; depois de
  // forçar a coleta, 76,8 → 77,8 MB (o código dos geradores; as malhas ficam fora do heap). O teto da memória subiu de 78 para 80.
  // Em 2026-12-21 a mesma main mediu 77 MB em três rodadas da CI (Chrome 159 e 161) e 81 numa quarta (#267, Chrome 161, mesmo pacote):
  // a medida oscila uns 4 MB entre rodadas. O heap separado por partes (snapshot com coleta forçada, mesma cena e mesmo navegador do
  // contêiner, três rodadas iguais) mostra que o jogo quase não cresceu: 71,8 MB em 49e1ccd (11/12) e 73,3 MB em b394769 (21/12), com
  // ~35 MB de arrays (10,5 do mapa do chão) e ~12 MB de código compilado. A medida passou a 81, a pior rodada, e o teto a 86.
  // Em 2026-12-22 a medida passou a esperar o quadro que refaz a sombra (`peak`): 104 draw calls sem ele e 160 com ele, já com o céu
  // de nuvens numa chamada só. O teto antigo, 160, só passava nas rodadas que não pegavam esse quadro (a `main` já estava em 160 com a
  // sombra antes das nuvens esculpidas). A medida virou 160 e o teto 168.
  // Em 24/12/2026 a câmera deste caso ficou presa em `zoom=34`, a distância do enquadramento automático. A gente da vila aparece até 36
  // (#324, eram 22), e o enquadramento, que depende do tamanho dos cartões na máquina, caía ora de um lado, ora do outro: 163 draw calls
  // e 6,6 KB de vida na CI, 183 e 18 KB noutra máquina, com o mesmo jogo. Agora a cena medida tem sempre a gente, que são ~20 lotes a
  // mais contando a sombra: os tetos foram de 168 a 198 draw calls, de 378 a 394 mil triângulos e de 14 a 26 KB de vida.
  // Em 22/12/2026 a memória passou de 81 a 86 MB na CI (92 no ensaio `preparo=zoom`, que reserva o outro nível de detalhe): as figuras
  // esculpidas (docs/propostas/figuras/RELATORIO.md) guardam três níveis cada uma e somam 4,4 MB de arrays na Holanda. O teto foi a 96.
  // Em 26/12/2026 as casas de jardim (docs/propostas/jardins/RELATORIO.md) somaram 22 mil triângulos (+6%) e 5 MB nesta cena: a casa, o lago, os muros
  // e as plantas podadas são uma forma só de até 7.500 triângulos, com a de longe ao lado. Os tetos foram a 418 mil e a 102 MB.
  // Em 28/12/2026 a medida passou a ser a exata (`--enable-precise-memory-info`, scripts/browser.mjs). Até ali o Chrome arredondava para o
  // degrau de cima, de ~6% cada: com o mesmo jogo a CI dava 97 ou 103 conforme a rodada, e 103 estourava o teto. A oscilação de 4 MB
  // anotada em 21/12 era isso. Exata, a mesma cena dá 95, 132 (300 peças na Alta) e 112 (na Baixa); os tetos ficaram.
  // Em 30/12/2026 a `main` dava 102, 138 e 119. As formas do `Lib` passaram a ficar na memória uma vez só, já intercaladas (docs/DESEMPENHO.md):
  // 90, 126 e 108. Os três tetos desceram junto, de 102, 146 e 121 para 97, 136 e 116.
  base: {
    // 59 desde o ponto 4 da auditoria (11/12/2026): os 4 programas do que só aparece de perto (metade fina das plantas, enfeites e a
    // sombra deles) compilam no aquecimento (`World.warmNear`), não no primeiro zoom. Não são programas a mais na sessão.
    // 64 desde 23/12/2026 (#318): os formatos de kit, a cachoeira e os efeitos que ainda não apareceram compilam em segundo plano
    // (`World.warmKits`), não na jogada em que estreiam, e a medida espera o preparo acabar. A partida longa chegava aos mesmos.
    'programas de shader': [64, 72],
    // Montagens de material vivas no renderizador do mapa (22/12/2026, `kitMesh.ts`): os lotes do mesmo material dividem uma. Se
    // crescer com o número de lotes, algum voltou a ser `THREE.InstancedMesh` ou o three mudou a chave do cache.
    'montagens de material': [62, 70],
    'draw calls': [183, 198],
    // De 418 para 432 mil: as plantas dos jardins com folha de verdade (`verde:jardim`), +3,4% nesta cena, com as sombras; a casa ficou mais leve.
    'triângulos desenhados': [420170, 432000],
    'instâncias': [15920, 18300],
    'triângulos de chão por peça': [1106, 1270],
    'bytes de chão por peça': [61513, 70700],
    'memória JS (MB)': [90, 97],
    cortes: [0, 0],
    // O que os lotes visíveis da vida (barcos, bichos, gente, moinhos) mandam à GPU por quadro, em KB, na cena deste caso, com o que
    // nela anda (ponto 5 da auditoria, 11/12/2026): só a faixa das instâncias que mudaram (`AnimPool.commit` em life.ts). Antes iam os
    // lotes inteiros, ~43 KB por quadro. Que a faixa não perde nada (lote escondido, contagem que cai) é o tests/life-upload.ts.
    // Até 02/01/2027 a conta era a do jogo, que deixava de fora a matriz do quadro anterior (TRAA): o envio de verdade desta cena era
    // de ~31 a 34 KB. Agora conta o que chega à placa (`quadros.mjs`), e a anterior é copiada dentro dela (`copyPrevious`, kitMesh.ts):
    // se voltar a subir, a conta quase dobra e estoura. O teto continua 26 (docs/propostas/otimizacao/VIDA-FAIXAS.md).
    'vida (KB por quadro)': [17.1, 26],
  },
  // Casos `orcamento-300-*` (ponto 5 da auditoria, 11/12/2026): 300 peças, Holanda, semente 42, Zen com a Paisagem viva, WebGL2, 960×600.
  // Na Alta, além do enquadramento do mapa inteiro, a câmera de perto (`__goto(0, 0, NEAR_ZOOM)`, no miolo, onde há mais vila e mais
  // árvores no anel de perto). Medidas de 2026-12-11, depois da lavoura leve de longe (O6) e da `PropLayer` compacta. De perto os
  // triângulos dobram: as árvores e casas de longe continuam no lote inteiro e o mapa de sombra cobre o tabuleiro todo.
  alta300: {
    'programas de shader': [63, 72],
    'draw calls': [185, 213],
    // Desceu de 1.791 mil em 30/12/2026: a sombra das casas, construções e marcos desenha só os triângulos grandes (`shadeFirst`), 1,75 → 1,63 milhão.
    // Em 02/01/2027 desceu de 1.690 mil: os tampos das formas em pé saíram do trecho da sombra (`shadeFirst`), 1,636 → 1,622 milhão no quadro
    // que a refaz (docs/propostas/otimizacao/SOMBRAS-ETAPA3.md). Fica a mesma folga de antes.
    'triângulos desenhados': [1621903, 1675000],
    'instâncias': [31973, 36800],
    'memória JS (MB)': [126, 136],
    cortes: [0, 0],
    // Baixados em 21/12/2026, quando o recorte justo dos blocos virou padrão: na mesma `main`, 244 → 234 chamadas e 3,22 → 3,09 milhões.
    // Em 26/12/2026 as até 40 casas mais próximas da câmera, a igreja e o Centro passaram a usar no tabuleiro a forma da rua (escolha do
    // Roger, docs/propostas/passeio/RELATORIO.md): 244 → 268 chamadas e 3,06 → 4,08 milhões de triângulos no quadro que refaz a sombra
    // guardada; no quadro comum a conta sobe a metade disso. Os lotes de perto já vão só até a última casa (`Pool.trim`). De longe nada muda.
    'draw calls de perto': [268, 308],
    // Em 22/12/2026 (docs/propostas/figuras/RELATORIO.md) gente, bichos, barcos, veículos, árvores, flores e ofícios foram esculpidos, a
    // pedido do Roger: de perto, 3,05 → 3,83 milhões (+25%) na mesma cena, e o mapa inteiro 1,40 → 1,54 milhão (+10%, dentro do teto de
    // antes). Em 23/12/2026 já eram 3,96 milhões, e a lavoura, o capim e as flores passaram a ir à placa só com as plantas do quadro
    // (`viewLots.ts`): 3,05 milhões. O teto desceu junto, de 4,1 para 3,5, para o ganho não se gastar sem ninguém ver.
    // Em 30/12/2026 a `main` já dava 4,66 milhões na CI (em 26/12, 4,08) e a folga tinha acabado. A medida oscila entre rodadas (de 4,52 a 4,70
    // milhões no mesmo dia), e no contêiner já se viu um quadro de 4,71. A poeira do #413, onde estourou, não pesa: são no máximo 840 triângulos,
    // e no mesmo build os quadros com e sem `?po=base` empatam. O teto fica 1% acima do maior quadro visto.
    // No mesmo dia a sombra das casas da rua e das figuras ficou mais leve (`?sombra=base`): 4,05 milhões no contêiner, 350 mil a menos no
    // quadro que a refaz. O teto desce 350 mil junto e guarda a mesma folga para a oscilação.
    'triângulos de perto': [4049558, 4410000],
  },
  baixa300: {
    'programas de shader': [29, 34],
    'draw calls': [102, 118],
    'triângulos desenhados': [993927, 1143000],
    'instâncias': [24817, 28500],
    'memória JS (MB)': [108, 116],
    cortes: [0, 0],
  },
  // O `dist/index.html` que vai ao ar (arquivo único), em KB de 1000 bytes; o comprimido é o gzip padrão do Node (nível 6), perto do que o
  // GitHub Pages manda. Em 23/12/2026 o comprimido foi de 930 para 950: as montanhas e o lago (#302), o tabuleiro vivo (#303) e o clima (#301)
  // entraram no mesmo dia e somam 934. O que o empacotador ainda daria sem risco é menos de 1 KB. No mesmo dia foi de 950 para 975, e o cru
  // de 2880 para 2960: o dia da vila (#306) e as copas (#304) já davam 940 e 2860, e a leva 3 do tabuleiro vivo (barca de sirga, caminho na
  // margem e ofícios em cadeia) soma 9 e 23. À noite o three passou a ir das fontes, só com o que o jogo usa (scripts/three-plugin.mjs): de 2923 para 2775 e de 964 para 925.
  // O teto ficou, para a folga ir para o jogo. Em 25/12 o jogo já tinha comido 63 KB dela, e saíram do three a gravação em JSON e a realidade
  // virtual: de 2838 para 2778 e de 948 para 935. O teto ficou onde estava. Antes de subir de novo, procure o que tirar com
  // `node scripts/tamanho.mjs`. Em 26/12, de 2960 para 3000 e de 975 para 1015: os 47 desenhos das peças de época, escolhidos pelo Roger tema a tema
  // (`kits/epoca/`), somam 109 KB crus e 38 comprimidos; é geometria escrita em números, sem repetição que valha tirar (as ajudas em comum dão ~1 KB).
  // No mesmo dia, de 3000 para 3030 e de 1015 para 1025: o passeio na rua (`street*.ts`, 24 crus e 9 comprimidos) e a cena da virada de nível
  // (`ui/levelMoment.ts`, 10 e 3) juntos dão 3003 e 1016. O levantamento do `tamanho.mjs` não mostra nada sem uso a tirar.
  // Ainda em 26/12, de 3030 para 3045 e de 1025 para 1035: as casas da rua da Holanda (`streetHouses.ts`, `kits/fachada.ts`, `kits/casasHolanda.ts`),
  // pedidas pelo Roger, somam 24 e 10. É receita em código (a primeira casa gravada em malha dava 836 KB), e a oficina serve aos outros temas.
  // E de 3045 para 3115 e de 1035 para 1060: as casas da rua dos outros oito temas (`kits/casas*.ts`, 67 formas) somam 70 e 23, e as peças comuns
  // (`kits/esquadrias.ts`) já evitam a repetição entre elas.
  // E para 3130 e 1068: igreja, moinho, pás e Centro da rua (`kits/acabamento.ts`, `kits/pasDaRua.ts`) somam 18 e 11, uma oficina para as 64 formas.
  // E para 3175 e 1100: a gente e os bichos da rua (`kits/genteDeRua.ts`, `kits/bichosDeRua.ts`, `kits/pele.ts`, `streetFigures.ts`) somam 41 e 27:
  // rosto, mãos e nove trajes de época, e a pele que serve a todos os bichos de quatro patas e às aves.
  // E para 3215 e 1115: a feira da rua (`kits/feiraDaRua.ts`, `streetThings.ts`) soma 38 e 15: bancas com 27 mercadorias, barris, cestos, horta,
  // serraria e a moita de folha miúda. Peças comuns (torneado, folhagem, cesto, tábua) servem a todas as formas.
  // E para 3305 e 1138: as nove casas de jardim (`kits/jardins/`) somam 88 e 33: cada tema tem a casa, o lago, os canteiros e as plantas podadas do
  // lugar dele. As ferramentas são de todos (`oficina.ts`), e o que o jogo já tinha (peixe, água, árvores do tema) não se repete ali.
  // E para 3325 (o comprimido fica): as plantas desses jardins, folha por folha (`kits/jardins/folhagem.ts`), somam 18 e 5 com o replantio dos nove temas.
  // E para 3365 e 1153: troncos com casca, pontes e poços da rua (`kits/casca.ts`, `kits/obrasDaRua.ts`) somam 36 e 14: sete poços e quatro pontes, com a
  // alvenaria, a viga e o telhado em comum; as 45 árvores usam a receita que já existia, com a casca ligada.
  // E para 3370 e 1156: o cafeeiro e o papiro folha por folha (`kits/moitas.ts`), a corredeira e a luz que atravessa a pétala somam 3 e 1.
  // E para 3379 e 1160: os dez níveis da vila (`core/levels.ts`, `render/plaza.ts`) somam 8 e 4: os noventa nomes, o texto dos cartões e a arrumação da
  // praça do Centro, que usa só kits que já existiam.
  // E para 1162 no comprimido: as linhas irregulares das estradas de terra (`roadLook.wander`, em `tileBuilder.ts`) somam 1,0, já sem a via regular à parte;
  // com as casas no tamanho novo do #400, a 1.159,2, o pacote dá 1.160,2.
  // E para 3389 e 1166: as obras no tempo (`render/works.ts`) somam 12,6 e 4,5: o plano de cada canteiro, o andaime, quem trabalha, o som e o corte
  // da parede no material. Nenhum kit novo além do andaime.
  // E para 3393 e 1168: as obras e o solo vivo (#406) couberam cada um no teto, mas a soma dá 3.391 e 1.166.
  // E para 3398: os rastros de quem anda (`trackLayer.ts`, o passo em `life.ts`) e a areia rente ao chão somam 4,9 (1,6 no comprimido, que
  // coube); sem kit nem textura novos.
  // E para 3401 e 1170: a tempestade (frente, relâmpago, trovão e ícone) e a areia em fiapos somam 3,2 e 1,2.
  // E para 3408 e 1173: a leva 33 do estudo visual (lavanda, cereais, chama, moitas e palmeiras de perto, pás em grade) soma 5,7 e 2,3;
  // só geometria em código, sem textura.
  // A leva 34 do estudo visual (o portão da Holanda com torres e arco, as costas das casas escavadas, a parada longe do portal) soma 4,7 e 1,6.
  // E para 3423 e 1179: a leva 2 das obras (`render/laying.ts`: a estrada, o trilho e a água que chegam aos poucos, a turma e quem espera a via)
  // soma 15 e 5. Só código: nenhum kit, material ou programa novo.
  // E para 3428 e 1181: a leva 34 e a leva 2 das obras juntas dão 3.424,5 e 1.179,4.
  // E para 3436 e 1185: a leva 3 das obras (a reforma da vila, a colheita e o que a paisagem ganha depois) soma 8,7 e 3,3, na mesma `Works`; de kit
  // novo, só o feixe.
  // E para 3440 e 1187: a construção de borda que sai da água (`seat`, `tendPen` e companhia, no `tileBuilder.ts`) soma 3,7 e 1,4, já enxugada.
  // E para 3444 e 1188: a poeira na cor do solo (`dustAt`, o grão de terra na partícula e o gancho `__poeira`) soma uns 4 e 1,4; a de antes fica em
  // `?po=base`.
  // Desce para 3400 e 1177: treze chaves de volta de antes de 26/12 (arquitetura, vegetação, lavoura, chão e outras) e os kits que só elas
  // alcançavam saem, 68 e 20 a menos. A folga que sobra é da fila já aberta (leva 35, andar das pessoas, passeio).
  // E para 3413 e 1183: o cachorro (`render/paws.ts`, `render/kennel.ts`, `kits/cao.ts`) soma 16,4 e 6,7: esqueleto com pata presa ao chão, as poses,
  // o dia dele e seis raças de uma receita só. Sem textura, material ou programa novo.
  // E para 3425 e 1187: a leva 39 do estudo visual (a abadia da Provença com arcos, contrafortes e claustro, o trigal fechado, as árvores da
  // mata dentro das construções) soma 7,1 e 2,6; a abadia, o cipreste e a lavanda antigos saíram. Com o
  // cachorro dá 3.418,7 e 1.184,7.
  // E para 3430 e 1190: a leva 40 (mirante, relicário e baú esculpidos, chaminés e mosteiro de tufo em camadas) soma 6,0 e 2,6; os
  // kits de caixa que eles trocam e as colunas gregas de reserva saíram.
  pacote: {
    'pacote (KB)': [3424, 3430],
    'pacote comprimido (KB)': [1187, 1190],
  },
};
// Zoom da câmera de perto nos orçamentos de 300 peças (o de jogo fica entre 9 e 12; 7 já põe árvores e enfeites no anel de perto).
const NEAR_ZOOM = 7;
// Uma linha do orçamento: a medida, o teto e quanto do teto ela usa.
const budgetLine = (k, v, max) => `${k} ${v} (teto ${max}${max > 0 ? `, ${Math.round((100 * v) / max)}%` : ''})`;
// Confere um grupo do orçamento: imprime as linhas e devolve os estouros.
const checkBudget = (label, table, m) => {
  console.log(`  ${label}: ` + Object.entries(table).map(([k, [, max]]) => budgetLine(k, m[k], max)).join(', '));
  return Object.entries(table).filter(([k, [, max]]) => !(m[k] <= max)).map(([k, [was, max]]) => `orçamento estourado: ${k} = ${m[k]}, teto ${max} (era ${was} quando o teto foi posto; ver BUDGET em scripts/smoke.mjs)`);
};

// Mapa refeito (`REBUILD.n` vezes, como no desfazer, na partida nova e na troca de tema), no mesmo caso do orçamento: [medida, teto] do
// que pode sobrar. Antes de dezembro de 2026 cada reconstrução deixava ~5 MB de blocos antigos presos nos materiais e ligava 9
// programas de shader de novo (medido na `main` de então: +19 MB e +36 programas em 4 reconstruções). Hoje as malhas velhas são
// soltas (`retire.ts`), depois de as novas segurarem os programas: se um destes números voltar a crescer, um `dispose` de malha
// deixou de ser feito ou voltou a ser feito na hora. Os ~3 MB que sobram não crescem com mais reconstruções (30 seguidas param em +3).
const REBUILD = { n: 3, 'memória JS a mais (MB)': [3, 8], 'programas de shader a mais': [0, 2] };

// Conta os programas de shader do WebGL2 (cada um é compilado na thread principal antes do primeiro quadro que o usa).
const countPrograms = () => {
  const P = WebGL2RenderingContext.prototype, createProgram = P.createProgram;
  let n = 0;
  P.createProgram = function () {
    n++;
    return createProgram.call(this);
  };
  window.__programs = () => n;
  // Shaders compilados de novo com o mesmo texto: o three os esquece quando ninguém os usa, e `keepPrograms.ts` os guarda.
  const shaderSource = P.shaderSource, texts = new Set();
  let again = 0;
  P.shaderSource = function (shader, src) {
    if (texts.has(src)) again++;
    texts.add(src);
    return shaderSource.call(this, shader, src);
  };
  window.__recompiled = () => again;
};

// A cor do chão é montada em ramos (tulipas, gelo, arrozal). Se a normal do material passa a ler essa cor, o three a monta na cópia
// `NORMAL_` dos nós e a cor final sai sem os ramos: em 23/12/2026 as faixas de tulipa, o arrozal e o gelo sumiram assim, sem erro
// no console. `__groundShader` devolve os shaders do chão vistos (pela semente do talhão do arrozal, 7919) e os que têm o defeito.
const watchGroundShader = () => {
  const P = WebGL2RenderingContext.prototype, shaderSource = P.shaderSource;
  const seen = { n: 0, bad: [], branch: [], src: [] };
  P.shaderSource = function (shader, src) {
    if (src.includes('+ 7919.0')) {
      seen.n++;
      seen.src.push(src);
      const m = /\b(NORMAL_\w+) = mix\( \1,/.exec(src);
      if (m) seen.bad.push(m[1]);
      // Derivada tirada dentro de um ramo (`readWhen`, materials.ts): na placa ela é indefinida e pega o mipmap errado na beira. O
      // three recua uma tabulação por ramo, e o corpo do `main` tem uma.
      const d = /^\t{2,}(\w+ = dFd[xy]\(.*)/m.exec(src);
      if (d) seen.branch.push(d[1]);
    }
    return shaderSource.call(this, shader, src);
  };
  window.__groundShader = () => seen;
};

// O preparo dos materiais em segundo plano (`warmKits.ts`) recomeça a cada mapa refeito: quem conta programas espera ele acabar.
const warmed = (page, errors = null) => page.waitForFunction(() => { const w = window.__warming(); return !w.mapa && !w.pilha; }, null, { timeout: 300000 }).catch(() => (errors ? errors.push('o preparo dos materiais não terminou (warmKits.ts)') : console.log('  aviso: o preparo dos materiais não terminou')));

// Espera a cena assentar: a câmera parada e as filas das Encostas e da Paisagem viva vazias (as peças refeitas mudam instâncias e
// triângulos). O raio do entorno que ainda anda (`vazio`) não muda o que se conta: com 300 peças ele leva mais de um minuto.
async function settle(page) {
  await warmed(page);
  // As casas de perto são montadas em fatias, um pouco por quadro: por software, a 1 quadro por segundo, isso passa de 30 s.
  for (let i = 0, casas = false; i < (casas ? 240 : 60); i++) {
    const why = await page.evaluate(() => (window.__pending?.().queue ?? 0) ? 'fila' : window.__stats?.settling);
    if (why === '' || why === 'vazio') return;
    casas = why === 'casas';
    await page.waitForTimeout(500);
  }
  // Não falha (o teto é que diz se a conta passou), mas avisa: uma medida com a cena andando pode oscilar entre rodadas.
  const why = await page.evaluate(() => `settling "${window.__stats?.settling}", fila ${window.__pending?.().queue ?? 0}`);
  console.log(`  aviso: a cena não assentou a tempo (${why}); medida tirada assim mesmo`);
}

// Draw calls e triângulos mudam com o quadro: o que refaz a sombra guardada (~1 em cada 6 numa placa) tem uns 50% a mais. Vale o maior
// de todos os quadros desenhados do intervalo (`quadros.mjs`), que fora da Baixa só termina depois de um que refez a sombra; sem ele o
// caso falha (antes só avisava, e a medida baixa passava). Quadro não contado também falha.
async function measure(page, problems, min = 12) {
  await settle(page);
  const q = await sample(page, { min });
  problems.push(...q.problems);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  const m = await page.evaluate(() => ({ g: window.__ground(), p: window.__tiers().props, programs: window.__programs(), builds: window.__stats.builds, heap: performance.memory.usedJSHeapSize }));
  await cdp.send('HeapProfiler.disable');
  await cdp.detach();
  return {
    'programas de shader': m.programs,
    'montagens de material': m.builds,
    'draw calls': q.calls,
    'triângulos desenhados': q.triangles,
    'instâncias': q.instances,
    'triângulos de chão por peça': Math.round(m.g.triangles / m.g.tiles),
    'bytes de chão por peça': Math.round(m.g.reserved / m.g.tiles),
    'memória JS (MB)': Math.round(m.heap / 1e6),
    cortes: m.g.clipped + m.p.clipped,
    'vida (KB por quadro)': q.life,
  };
}

// A câmera de perto, no miolo do mapa: as árvores do anel de perto, a metade fina das plantas e os enfeites entram na conta.
async function measureNear(page, problems) {
  await page.evaluate((z) => window.__goto(0, 0, z), NEAR_ZOOM);
  // `__stats` guarda o último retrato publicado. Com o quadro demorado da chegada, a medida lia o retrato da vista de longe e passava
  // (24/12/2026: 188 draw calls "de perto", os mesmos de longe, contra ~240). Só vale depois de dois retratos novos.
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => { window.__stats = null; });
    const fresh = await page.waitForFunction(() => window.__stats, null, { timeout: 120000 }).then(() => true, () => false);
    if (!fresh) {
      problems.push('a vista de perto não publicou medida nova em 120 s');
      return {};
    }
  }
  await settle(page);
  // As listas dos anéis das árvores são refeitas a cada poucos quadros depois de a câmera parar.
  await page.waitForTimeout(1500);
  const { calls, triangles, problems: bad } = await sample(page, { label: 'quadros de perto' });
  problems.push(...bad);
  const dist = await page.evaluate(() => window.__visualState().pose.at[2]);
  if (Math.abs(dist - NEAR_ZOOM) > 0.5) problems.push(`a câmera de perto saiu do lugar durante a medida: ${dist.toFixed(1)} em vez de ${NEAR_ZOOM}`);
  return { 'draw calls de perto': calls, 'triângulos de perto': triangles };
}

// Clica no botão (programaticamente: na janela estreita ele pode estar escondido) e escolhe no menu.
const pick = async (page, id) => {
  await page.evaluate(() => document.getElementById('btn-quality').click());
  await page.evaluate((q) => document.querySelector(`.menu-opt[data-id="${q}"]`)?.click(), id);
};
const cycleTime = (page) => page.evaluate(() => document.getElementById('btn-time').click());

const browser = await launch(['--ignore-gpu-blocklist']);
let failed = 0;
const filter = process.argv[2] ?? '';
if (SIMULA) console.log(`SIMULA=${SIMULA}: a contagem está estragada de propósito, o caso tem de falhar`);
const GROUPS = ['webgpu', 'webgl2', 'longos', 'orcamento', 'medicao-61', 'medicao-301'];
const group = process.env.SMOKE_GROUP ?? '';
if (group && !GROUPS.includes(group)) {
  console.log(`FALHOU: SMOKE_GROUP=${group} não existe (${GROUPS.join(', ')})`);
  process.exit(1);
}
const groupOf = (c) => (c.quadros ? (c.name.startsWith('quadros-301') ? 'medicao-301' : 'medicao-61') : c.budget ? 'orcamento' : c.maquete || c.celular ? 'longos' : c.backend);
// O three.js vai embutido e minificado na página: o aviso de licença dele tem de ir junto
// (scripts/licencas-plugin.mjs). Sem navegador: só lê o arquivo que será publicado.
if (!filter && (!group || group === 'orcamento')) {
  const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  if (/three\.js authors/.test(html) && /Permission is hereby granted/.test(html)) console.log('ok: aviso de licença do three.js na página');
  else {
    failed++;
    console.log('FALHOU aviso-de-licenca:\n  o dist/index.html não leva a licença do three.js (ver scripts/licencas-plugin.mjs e vite.config.ts)');
  }
}
// Tamanho do pacote (ponto 5 da auditoria): o arquivo que vai ao ar, cru e comprimido. Também sem navegador.
if (!filter && (!group || group === 'orcamento')) {
  const html = fs.readFileSync(path.join(DIST, 'index.html'));
  const kb = (n) => Math.round(n / 100) / 10;
  const over = checkBudget('pacote', BUDGET.pacote, { 'pacote (KB)': kb(html.length), 'pacote comprimido (KB)': kb(zlib.gzipSync(html).length) });
  if (over.length) {
    failed++;
    console.log(`FALHOU pacote:\n  ${over.join('\n  ')}`);
  } else console.log('ok: tamanho do pacote');
}
const chosen = cases.filter((x) => x.name.includes(filter) && (!group || groupOf(x) === group));
if (!chosen.length) {
  console.log(`FALHOU: nenhum caso com o filtro "${filter}"${group ? ` no grupo ${group}` : ''}`);
  process.exit(1);
}
for (const c of chosen) {
  const page = await browser.newPage(c.page ?? { viewport: { width: 960, height: 600 } });
  const errors = [];
  page.on('console', (m) => {
    if ((c.freightDialog || c.passeio) && m.type() === 'warning' && m.text().includes('THREE.AttributeNode: Vertex attribute')) errors.push(m.text());
    if (m.type() === 'error' && !IGNORE.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => r.status() >= 400 && r.url().startsWith(base) && errors.push(`${r.status()} ${r.url()}`));
  if (c.budget || c.maquete || c.zoomUltra || c.taau || c.celular || c.passeio) await page.addInitScript(countPrograms);
  if (c.vbuf) await page.addInitScript(watchGroundShader);
  if (c.budget || c.quadros) await page.addInitScript(watchFrames, SIMULA);
  const t0 = Date.now();
  // A carga pode passar de 30 s (o padrão do Playwright) quando o `?auto=` monta muitas peças com as Encostas no WebGL por software:
  // o mesmo prazo do tabuleiro vale para a abertura, e um erro aqui conta como falha do caso, sem derrubar os seguintes.
  await page.goto(base + '?' + c.q + (ENSAIO ? '&' + ENSAIO : '') + (c.hash ?? ''), { timeout: TIMEOUT }).catch((e) => errors.push(`abertura: ${String(e).split('\n')[0]}`));
  let stats = null;
  while (Date.now() - t0 < TIMEOUT && !errors.length) {
    stats = await page.evaluate(() => window.__stats ?? null);
    if (stats?.tiles >= want(c)) break;
    await page.waitForTimeout(1000);
  }
  // Mais alguns quadros: pipelines de materiais novos compilam no primeiro desenho e podem falhar depois. Os casos curtos esperam menos.
  if (stats?.tiles >= want(c) && !errors.length) await page.waitForTimeout(c.tiles ? 2500 : 5000);
  if (c.freightDialog && stats?.tiles >= want(c) && !errors.length) {
    await page.evaluate(() => {
      document.getElementById('btn-new').click();
      document.querySelector('button[data-mode="entrepostos"]').click();
    });
    await page.waitForTimeout(2500);
  }
  if (c.live && stats?.tiles >= want(c) && !errors.length) {
    // Baixa já está; sobe para Alta, Ultra, desce para Média, e percorre a hora até a noite.
    for (const q of ['high', 'ultra', 'medium']) {
      await pick(page, q);
      await page.waitForTimeout(2000);
    }
    // dia -> noite (pela dourada e pelo entardecer) -> dia no meio do caminho -> noite
    for (const wait of [6000, 1500, 1500]) {
      await cycleTime(page);
      await page.waitForTimeout(wait);
    }
    stats = await page.evaluate(() => window.__stats ?? null);
    const lbl = (id) => page.evaluate((i) => document.getElementById(i)?.textContent?.trim(), id);
    console.log(`  ao vivo: hora final "${await lbl('btn-time')}", qualidade "${await lbl('btn-quality')}"`);
  }
  if (c.trocas && stats?.tiles >= want(c) && !errors.length) {
    // Nível, cascatas esperadas e lado do mapa único (0 = não confere: na Baixa não há sombra e no Ultra ele não é lido).
    const seen = [];
    for (const [q, cascades, map] of [['low', 0, 0], ['medium', 0, 1024], ['high', 0, 2048], ['ultra', 3, 0], ['high', 0, 2048]]) {
      const steps = await page.evaluate(() => window.__stats.steps);
      await pick(page, q);
      await page.waitForFunction((n) => window.__stats.steps >= n + 6, steps, { timeout: 60000 }).catch(() => errors.push(`troca para ${q}: o jogo parou de desenhar`));
      const s = await page.evaluate(() => window.__sombra());
      if (s.cascades !== cascades || s.built !== cascades || (map && s.map !== map) || s.auto) errors.push(`troca para ${q}: sombra errada (${JSON.stringify(s)})`);
      if (errors.length) break;
      seen.push(q);
    }
    console.log(`  troca de nível: ${seen.join(', ')}`);
  }
  if (c.taau && stats?.tiles >= want(c) && !errors.length) {
    const draw = (n) => page.evaluate((k) => new Promise((r) => { let i = 0; const f = () => (++i >= k ? r() : requestAnimationFrame(f)); f(); }), n);
    // Só o WebGL2 conta programas (`countPrograms`): no WebGPU por software o preparo leva minutos e a espera não provaria nada.
    if (c.backend === 'webgl2') await warmed(page, errors);
    const full = await page.evaluate(() => window.__resScale(1));
    await draw(4);
    const before = await page.evaluate(() => window.__programs());
    const low = await page.evaluate(() => window.__resScale(2 / 3));
    await draw(6);
    const made = (await page.evaluate(() => window.__programs())) - before;
    if (full.upscale !== 1 || Math.abs(low.upscale - 2 / 3) > 1e-6 || low.w !== full.w) errors.push(`taau: a cena devia ceder sem o quadro encolher (${JSON.stringify(low)})`);
    if (made > 0) errors.push(`taau: trocar a escala compilou ${made} programas`);
    console.log(`  taau: quadro ${low.w}×${low.h}, cena a ${Math.round(low.upscale * 100)}%, ${made} programas novos`);
  }
  if (c.celular && stats?.tiles >= want(c) && !errors.length) {
    // O preparo anda por quadro, e cada quadro deste tamanho leva uns 8 s num runner lento: com a cena pequena ele cabe no prazo.
    await page.evaluate(() => window.__resScale(0.5));
    await warmed(page, errors);
    const full = await page.evaluate(() => window.__resScale(1));
    await page.waitForTimeout(2000);
    const before = await page.evaluate(() => window.__programs());
    const low = await page.evaluate(() => window.__resScale(0.82));
    await page.waitForTimeout(3000);
    const made = (await page.evaluate(() => window.__programs())) - before;
    const scene = full.w * full.h * full.upscale ** 2;
    if (full.w !== 1170 || full.h !== 1992 || Math.abs(scene - 1.1e6) > 1e4) errors.push(`celular: esperado o quadro de 1170×1992 com 1,1 milhão de pixels de cena (${JSON.stringify(full)})`);
    if (low.w !== full.w || !(low.upscale < full.upscale)) errors.push(`celular: o degrau devia tirar só da cena (${JSON.stringify(low)})`);
    if (made > 0) errors.push(`celular: trocar a escala compilou ${made} programas`);
    const photo = await page.evaluate(async () => {
      const { during, width, height, drawn } = await window.__photo({ size: '8k' });
      return { during, width, height, drawn };
    });
    if (photo.during !== 'high' || photo.width !== 1170 || photo.drawn.w !== 1170) errors.push(`celular: a foto devia sair na Alta e do tamanho da tela (${JSON.stringify(photo)})`);
    stats = await page.evaluate(() => window.__stats);
    // A perda escreve no console de propósito.
    const known = errors.length;
    const lose = () => page.evaluate(() => void document.getElementById('scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    const back = page.waitForEvent('load', { timeout: TIMEOUT }).then(() => true, () => false);
    await lose();
    const returned = await back;
    if (returned) await page.waitForFunction((n) => window.__stats?.tiles >= n, want(c), { timeout: TIMEOUT }).catch(() => {});
    const again = await page.evaluate(() => window.__stats?.tiles ?? 0);
    await lose();
    const card = await page.waitForSelector('.modal.halt', { timeout: 20000 }).then(() => true, () => false);
    // Só as mensagens do contexto perdido saem da conta: um erro da página que voltou é defeito.
    errors.splice(known, errors.length, ...errors.slice(known).filter((e) => !/context lost|device lost/i.test(e)));
    if (!returned || again < want(c)) errors.push(`celular: depois de perder a placa a página devia voltar sozinha (voltou: ${returned}, peças: ${again})`);
    if (!card) errors.push('celular: a segunda perda seguida devia mostrar o cartão, sem recarregar de novo');
    console.log(`  celular: quadro ${full.w}×${full.h}, cena a ${Math.round(full.upscale * 100)}%, foto ${photo.width}×${photo.height}, voltou sozinha: ${returned}, cartão na segunda: ${card}`);
  }
  if (c.passeio && stats?.tiles >= want(c) && !errors.length) {
    // O passo do mundo por quadro tem teto, então por software a descida de 2,6 s leva uns 40 quadros.
    const street = () => page.evaluate(() => { const s = window.__passeio(); return s && { x: s.x, z: s.z, bar: !document.querySelector('.capture-bar.walk').hidden, ui: document.body.classList.contains('capture') }; });
    const until = (t) => page.waitForFunction((v) => window.__passeio()?.t === v, t, { timeout: TIMEOUT }).catch(() => errors.push(`passeio: a descida não chegou a ${t}`));
    const dist = () => page.evaluate(() => window.__visualState().pose.goal?.[2] ?? window.__visualState().pose.at[2]);
    const draw = async (n) => {
      const at = await page.evaluate(() => window.__ticks());
      await page.waitForFunction((v) => window.__ticks() >= v, at + n, { timeout: TIMEOUT });
    };
    if (c.backend === 'webgl2') await warmed(page, errors);
    const high = await dist(), lens = () => page.evaluate(() => window.__visualState().pose.camera.slice(7));
    const mapLens = await lens();
    await page.evaluate(() => document.getElementById('btn-walk').click());
    await until(1);
    const a = await street();
    if (!a?.bar || !a.ui) errors.push('passeio: a barra não apareceu ou a interface do jogo não saiu');
    // Um dos quatro rumos está livre: anda em cada um até sair do lugar. Os quatro seguidos fecham um quadrado, e com o mesmo número de
    // quadros em cada um a câmera volta ao ponto exato de onde saiu.
    let walked = a;
    for (const k of ['w', 'a', 's', 'd']) {
      await page.keyboard.down(k);
      await draw(4);
      await page.keyboard.up(k);
      walked = await street();
      if (walked.x !== a.x || walked.z !== a.z) break;
    }
    if (walked.x === a.x && walked.z === a.z) errors.push('passeio: nenhuma das teclas WASD saiu do lugar');
    const p0 = c.backend === 'webgl2' ? await page.evaluate(() => window.__programs()) : 0;
    await page.keyboard.press('Escape');
    await until(0);
    const back = await street();
    if (back.bar || back.ui) errors.push('passeio: a interface do jogo não voltou');
    if (JSON.stringify(await lens()) !== JSON.stringify(mapLens)) errors.push('passeio: a lente do mapa não voltou');
    if (Math.abs((await dist()) - high) > 0.5) errors.push('passeio: a câmera não voltou à altura do mapa');
    await page.keyboard.press('g');
    await until(1);
    const made = c.backend === 'webgl2' ? (await page.evaluate(() => window.__programs())) - p0 : 0;
    if (made > 0) errors.push(`passeio: a segunda descida compilou ${made} programas`);
    console.log(`  passeio: desceu, andou ${Math.hypot(walked.x - a.x, walked.z - a.z).toFixed(3)}, voltou e desceu de novo com ${made} programas novos`);
  }
  if (c.maquete && stats?.tiles >= want(c) && !errors.length) {
    const toggle = () => page.evaluate(() => {
      document.getElementById('btn-a11y').click();
      document.querySelector('input[name="maquete"]').click();
      document.querySelector('form.a11y button').click();
    });
    const state = () => page.evaluate(() => ({ r: window.__mini?.().r ?? 0, pref: localStorage.getItem('retalhos.maquete') }));
    const progs = () => page.evaluate(() => window.__programs());
    // Na primeira vez, a moldura, a bancada e os enfeites são preparados com o jogo andando (`World.prepareMiniatura`, issue #264) e a
    // base só aparece depois. Espera ela aparecer e a contagem de programas parar antes de medir.
    const settle = async () => {
      let last = -1;
      for (let i = 0; i < 20; i++) {
        await page.waitForTimeout(1000);
        const n = await progs();
        if (n === last) return;
        last = n;
      }
    };
    await warmed(page, errors);
    // Programas e quadros até a base aparecer, lidos a cada quadro. O tempo do SwiftShader não diz nada de uma placa; a ordem diz.
    await page.evaluate(() => {
      const from = window.__programs(), m = (window.__miniPrep = { made: 0, frames: 0, total: 0 });
      const look = () => {
        m.total = window.__programs() - from;
        if ((window.__mini?.()?.r ?? 0) <= 0) {
          m.made = m.total;
          m.frames++;
        }
        requestAnimationFrame(look);
      };
      look();
    });
    await toggle();
    await page.waitForFunction(() => (window.__mini?.()?.r ?? 0) > 3, null, { timeout: TIMEOUT }).catch(() => {});
    await settle();
    const on = await state();
    const prep = await page.evaluate(() => window.__miniPrep);
    if (!prep.made) errors.push('a Maquete apareceu sem preparar os programas antes');
    if (prep.total > prep.made) errors.push(`a Maquete ainda compilou ${prep.total - prep.made} programas ao aparecer (o preparo devia cobrir todos)`);
    if (!(on.r > 3) || on.pref !== '1') errors.push(`a opção Maquete não ligou a base (${JSON.stringify(on)})`);
    // Na Alta o foco da Maquete é um uniforme (ponto 4 da auditoria): desligar e ligar de novo não compila programa nenhum.
    // Antes cada troca refazia o pós e compilava de 20 a 40 programas, sem reaproveitar os de antes.
    await warmed(page, errors);
    const p1 = await progs();
    await toggle();
    await page.waitForTimeout(2500);
    await toggle();
    await page.waitForTimeout(2500);
    const p3 = await progs();
    if (p3 > p1) errors.push(`desligar e ligar a Maquete na Alta compilou ${p3 - p1} programas (o foco deveria ser só um uniforme)`);
    await pick(page, 'medium');
    await page.waitForTimeout(2000);
    await toggle();
    await page.waitForTimeout(2500);
    const off = await state();
    if (off.r !== 0 || off.pref !== '0') errors.push(`a opção Maquete não desligou a base (${JSON.stringify(off)})`);
    console.log(`  maquete: ${prep.made} programas em ${prep.frames} quadros de preparo e ${prep.total - prep.made} ao aparecer, ligada com raio ${on.r.toFixed(1)}, desligada e religada na Alta com ${p3 - p1} programas novos, desligada na Média`);
  }
  if (c.vida && stats?.tiles >= want(c) && !errors.length) {
    const wait = (ms) => page.waitForTimeout(ms);
    const run = (f, ...a) => page.evaluate(f, ...a);
    // Várias peças em sequência, cada uma com a queda animada (a peça viva é descartada ao pousar).
    for (let i = 0; i < 4 && !errors.length; i++) {
      await run(() => window.__placeBest());
      await wait(900);
    }
    await run(() => window.__land?.());
    // Troca de era (Pool.retarget das casas) e zoom de longe e de perto, passando o limite das árvores leves.
    for (const era of [1, 2, 3, 0]) {
      if (errors.length) break;
      await run((e) => window.__era(e, 1, 6), era);
      await wait(700);
      await run(() => window.__goto(0, 0, 30));
      await wait(900);
      await run(() => window.__goto(0, 0, 6));
      await wait(900);
    }
    // Desfazer e jogar de novo.
    for (let i = 0; i < 2 && !errors.length; i++) {
      await run(() => window.__undoMove?.());
      await wait(700);
    }
    for (let i = 0; i < 2 && !errors.length; i++) {
      await run(() => window.__placeBest());
      await wait(900);
    }
    await run(() => window.__goto(0, 0, 30));
    await wait(1500);
    await run(() => window.__goto(0, 0, 8));
    await wait(1500);
  }
  if (c.pouso && stats?.tiles >= want(c) && !errors.length) {
    const wait = (ms) => page.waitForTimeout(ms);
    const run = (f, ...a) => page.evaluate(f, ...a);
    const count = () => run(() => window.__contacts().length);
    // Leva a queda ao instante e espera dois quadros do mundo (no runner por software um quadro passa de 400 ms).
    const seek = async (t) => {
      const n = await run((x) => (window.__drop(x), window.__ticks()), t);
      await page.waitForFunction((m) => window.__ticks() >= m + 2, n, { timeout: 30000 }).catch(() => errors.push(`pouso: o mundo não andou dois quadros depois do __drop(${t})`));
    };
    const n0 = await count();
    await seek(0);
    await run(() => window.__placeBest());
    await seek(0.26);
    const early = (await count()) - n0;
    await seek(0.28);
    const at = (await count()) - n0;
    const last = await run(() => window.__contacts().at(-1));
    await seek(0.6);
    const after = (await count()) - n0;
    if (early !== 0) errors.push(`pouso: ${early} contato(s) antes de a peça tocar o chão (0,26 s)`);
    if (at !== 1 || after !== 1) errors.push(`pouso: esperado um contato aos 0,28 s e nenhum depois, saíram ${at} e ${after}`);
    // Desfazer com a peça no ar: o contato da jogada desfeita não sai.
    await seek(1.5);
    await run(() => window.__drop());
    await wait(500);
    const n1 = await count();
    await seek(0);
    await run(() => window.__placeBest());
    await seek(0.1);
    await run(() => window.__undoMove?.());
    await wait(300);
    await run(() => window.__drop());
    await wait(1500);
    const ghost = (await count()) - n1;
    if (ghost !== 0) errors.push(`pouso: a jogada desfeita antes do contato ainda deu ${ghost} contato(s)`);
    // Mapa refeito com a peça no ar (a partida continua): o contato sai uma vez, na reconstrução, e não de novo depois.
    await seek(0);
    await run(() => window.__placeBest());
    await seek(0.1);
    await run(() => window.__rebuildScene());
    await seek(0.6);
    await run(() => window.__drop());
    await wait(1500);
    const kept = (await count()) - n1;
    if (kept !== 1) errors.push(`pouso: o mapa refeito com a peça no ar deu ${kept} contato(s), esperado 1`);
    console.log(`  pouso: nenhum contato aos 0,26 s, ${at} aos 0,28 s (chave ${last?.key}), ${after - at} depois, desfeita no ar: ${ghost}, refeita no ar: ${kept}`);
  }
  if (c.zoomUltra && stats?.tiles >= want(c) && !errors.length) {
    // Espera o preparo dos materiais (`warmKits.ts`) e a contagem parar (o aquecimento de perto e os lotes do mapa recém-montado).
    await warmed(page, errors);
    let last = -1;
    for (let i = 0; i < 30; i++) {
      await page.waitForTimeout(2000);
      const n = await page.evaluate(() => window.__programs());
      if (n === last) break;
      last = n;
    }
    const p0 = await page.evaluate(() => window.__programs());
    for (const z of [8, 4, 30, 4, 30]) {
      await page.evaluate((zz) => window.__goto(0, 0, zz), z);
      await page.waitForTimeout(3000);
    }
    const grew = (await page.evaluate(() => window.__programs())) - p0;
    console.log(`  Ultra, zoom de 8 a 30 e de volta: ${grew} programas novos (teto 0; ${p0} no total)`);
    if (grew > 0) errors.push(`no Ultra o zoom compilou ${grew} programas de shader (as cascatas voltaram a montar uniformes por material? ver stableCsm.ts)`);
    // Pôr peças não compila nada: o que uma peça pode mostrar, no mapa e na pilha, fica pronto depois da abertura (`warmKits.ts`), e o que
    // sai de cena fica guardado (`keepPrograms.ts`). Eram de 2 a 5 programas por jogada, o tranco do pouso (23/12/2026).
    const r0 = await page.evaluate(() => [window.__programs(), window.__recompiled()]);
    let placed = 0;
    for (let i = 0; i < 4; i++) {
      placed += await page.evaluate(() => (document.querySelector('.blessing')?.click(), window.__placeBest() ? 1 : 0));
      await page.waitForTimeout(3500);
    }
    const r1 = await page.evaluate(() => [window.__programs(), window.__recompiled()]);
    console.log(`  Ultra, ${placed} peças postas: ${r1[0] - r0[0]} programas novos, ${r1[1] - r0[1]} shaders compilados de novo (teto 0)`);
    if (placed < 4) errors.push(`só ${placed} de 4 peças foram postas`);
    if (r1[1] > r0[1]) errors.push(`pôr ${placed} peças compilou de novo ${r1[1] - r0[1]} shaders que já existiam (ver keepPrograms.ts)`);
    else if (r1[0] > r0[0]) errors.push(`pôr ${placed} peças compilou ${r1[0] - r0[0]} programas de shader (ver warmKits.ts)`);
  }
  const problems = [...errors];
  if (!stats) problems.push('o jogo não desenhou nenhum quadro (window.__stats vazio)');
  else {
    if (stats.tiles < want(c)) problems.push(`tabuleiro com ${stats.tiles} peças, esperado ${want(c)}`);
    if (c.bench && !(await page.evaluate(() => !!window.__bench && !!document.querySelector('.bench table')))) problems.push('o painel do ?bench não apareceu');
    // O cabeçalho do ?bench (placa, navegador, tela, medidor de GPU, nível do Auto) precisa vir junto, para a tabela colada dizer onde foi medida.
    if (c.bench && !(await page.evaluate(() => (window.__bench?.info?.length ?? 0) >= 5 && document.querySelectorAll('.bench li').length >= 5))) problems.push('o cabeçalho do ?bench (placa, tela, medidor de GPU) não apareceu');
    if (c.mode && !(await page.evaluate((m) => document.getElementById('era')?.dataset.mode?.includes(m) ?? false, c.mode))) problems.push(`o modo na tela não é ${c.mode}`);
    if (c.theme && (await page.locator('#theme-name').textContent())?.trim() !== c.theme) problems.push(`o tema na tela não é ${c.theme}`);
    if (c.freightDialog && !(await page.locator('button[data-act="freight"]').first().isVisible())) problems.push('o diálogo de frete não apareceu');
    if (c.vbuf) {
      const ground = await page.evaluate(() => window.__groundShader());
      if (!ground.n) problems.push('nenhum shader do chão reconhecido (a marca do arrozal, 7919, mudou em `makeGroundMaterial`?)');
      for (const v of ground.bad) problems.push(`a normal do chão monta a cor numa cópia (${v}): tulipas, arrozal e gelo somem (invariante 9)`);
      if (ground.branch.length) problems.push(`o chão tira derivada dentro de um ramo (${ground.branch[0]}): ver readWhen em materials.ts`);
      for (const v of new Set(ground.src.flatMap(branchOnly))) problems.push(`o chão lê ${v} fora do ramo que o calcula: sem o ramo ele vale zero (invariante 9, scripts/shaderVars.mjs)`);
      const over = await page.evaluate(() => window.__vbuf?.(9) ?? null);
      if (over === null) problems.push('o gancho __vbuf não existe');
      else for (const r of over) problems.push(`malha ${r.key} (${r.material}) usa ${r.n} buffers de vértice (pior caso ${r.pior}), o WebGPU aceita 8: ${r.attrs.join(',')}`);
    }
    if (c.budget && c.budget !== 'base' && !problems.length) {
      const m = await measure(page, problems);
      if ('draw calls de perto' in BUDGET[c.budget]) Object.assign(m, await measureNear(page, problems));
      problems.push(...checkBudget(`orçamento (${c.budget})`, BUDGET[c.budget], m));
    }
    if (c.budget === 'base' && !problems.length) {
      // 40 quadros, para a média da vida por quadro, que só tem teto aqui. Com 300 peças o runner leva mais de 6 s em cada quadro.
      const m = await measure(page, problems, 40);
      problems.push(...checkBudget('orçamento', BUDGET.base, m));
      const seen = errors.length;
      for (let i = 0; i < REBUILD.n && errors.length === seen && !problems.length; i++) {
        const steps = await page.evaluate(() => (window.__rebuildScene(), window.__stats.steps));
        // As malhas velhas só saem alguns quadros depois (`retire.ts`): espera o mapa refeito ser desenhado.
        await page.waitForFunction((n) => window.__stats.steps >= n + 8, steps, { timeout: TIMEOUT }).catch(() => problems.push('o mapa refeito não voltou a desenhar'));
        await page.waitForTimeout(700);
      }
      problems.push(...errors.slice(seen));
      const after = await measure(page, problems);
      const grew = { 'memória JS a mais (MB)': after['memória JS (MB)'] - m['memória JS (MB)'], 'programas de shader a mais': after['programas de shader'] - m['programas de shader'] };
      console.log(`  mapa refeito ${REBUILD.n} vezes: ` + Object.entries(grew).map(([k, v]) => `${k} ${v} (teto ${REBUILD[k][1]})`).join(', '));
      for (const [k, v] of Object.entries(grew)) if (!(v <= REBUILD[k][1])) problems.push(`mapa refeito ${REBUILD.n} vezes: ${k} = ${v}, teto ${REBUILD[k][1]} (era ${REBUILD[k][0]}; ver REBUILD em scripts/smoke.mjs)`);
      // Aproximar a câmera não compila nada (ponto 4 da auditoria): o que só aparece de perto já foi desenhado no aquecimento
      // (`World.warmNear`). Antes, o primeiro zoom compilava a metade fina das plantas e os enfeites com a sombra deles.
      if (!problems.length) {
        const p0 = await page.evaluate(() => window.__programs());
        for (const z of [8, 4]) {
          await page.evaluate((zz) => window.__goto(0, 0, zz), z);
          await page.waitForTimeout(2500);
        }
        const near = (await page.evaluate(() => window.__programs())) - p0;
        console.log(`  câmera de perto: ${near} programas novos (teto 0)`);
        if (near > 0) problems.push(`aproximar a câmera compilou ${near} programas de shader (o aquecimento de World.warmNear deveria tê-los compilado)`);
      }
    }
    if (c.quadros && !problems.length) {
      await settle(page);
      problems.push(...(await sample(page)).problems);
    }
    if (stats.backend !== c.backend) problems.push(`backend ${stats.backend}, esperado ${c.backend}`);
  }
  const s = ((Date.now() - t0) / 1000).toFixed(1);
  if (problems.length) {
    failed++;
    console.log(`FALHOU ${c.name} (${s} s):\n  ${problems.slice(0, 8).map((e) => e.slice(0, 600)).join('\n  ')}`);
  } else console.log(`ok: ${c.name} em ${s} s (${stats.tiles} peças, ${stats.calls} draw calls)`);
  await page.close();
}
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
