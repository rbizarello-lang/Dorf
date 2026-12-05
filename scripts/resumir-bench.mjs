// Recalcula as métricas a partir das amostras e monta a tabela somente com a matriz completa.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const folder = process.argv[2] ?? 'docs/propostas/otimizacao/gpu-2026-12-05';
const target = process.argv[3] ?? 'docs/propostas/otimizacao/BENCH.md';
const average = a => a.reduce((s, n) => s + n, 0) / a.length;
const round1 = x => Math.round(x * 10) / 10;
const f = x => x.toFixed(1).replace('.', ',');
const f2 = x => x.toFixed(2).replace('.', ',');
const themes = ['holanda', 'egito', 'oriental', 'brasil', 'inverno', 'chamonix', 'provenca', 'novainglaterra', 'capadocia'];
const names = { holanda: 'Holanda', egito: 'Egito', oriental: 'Oriente', brasil: 'Brasil', inverno: 'Inverno', chamonix: 'Alpes', provenca: 'Provença', novainglaterra: 'Nova Inglaterra', capadocia: 'Capadócia' };
const rows = [];
for (const theme of themes) for (const time of ['day', 'night']) for (const mode of ['classico', 'relevo']) for (const level of ['high', 'ultra']) {
  const data = JSON.parse(await fs.readFile(path.join(folder, `${theme}-${time}-${mode}-${level}.json`), 'utf8'));
  assert(data.bench.done && data.errors.length === 0, 'Caso incompleto ou com erro');
  assert.equal(data.bench.rows.length, 1);
  const row = data.bench.rows[0];
  assert(data.themeLabel.includes(names[theme]), 'O tema aberto precisa corresponder ao arquivo');
  assert(data.timeLabel.includes(time === 'day' ? 'Dia' : 'Noite'));
  assert.equal(row.mode, mode === 'classico' ? 'Clássico' : 'Relevo');
  assert.equal(row.quality, level === 'high' ? 'Alta' : 'Ultra');
  assert.equal(data.stats.quality, level);
  assert.equal(row.res, '1920x1080');
  assert.equal(data.stats.backend, 'webgpu');
  assert.match(data.stats.gpu, /3060/);
  assert(row.frameSamples.length > 100 && row.gpuSamples.length > 100);
  const slow = [...row.frameSamples].sort((a, b) => b - a).slice(0, Math.ceil(row.frameSamples.length / 100));
  assert.equal(row.meanFps, round1(1000 / average(row.frameSamples)));
  assert.equal(row.low1Fps, round1(1000 / average(slow)));
  assert.equal(row.gpuMeanMs, round1(average(row.gpuSamples)));
  const gpuTotal = row.gpuSamples.reduce((s, ms) => s + ms, 0);
  const passTotal = row.gpuPasses.reduce((s, pass) => s + pass.ms.reduce((n, ms) => n + ms, 0), 0);
  assert(Math.abs(gpuTotal - passTotal) < 0.01, 'A soma dos passes precisa corresponder ao total de GPU');
  rows.push({ theme, time, modeId: mode, level, ...row, gpuBefore: data.gpuBefore });
}
const ambient = JSON.parse(await fs.readFile(path.join(folder, 'ambiente.json'), 'utf8'));
const label = r => `${names[r.theme]}, ${r.time === 'day' ? 'dia' : 'noite'}, ${r.mode}, ${r.quality}`;
const passes = new Map();
for (const r of rows) for (const p of r.gpuPasses) {
  const name = p.label.startsWith('cena ') ? 'Cena principal' : p.label.startsWith('sombra ') ? 'Sombras' : p.label.startsWith('nuvens ') ? 'Nuvens' : 'Pós-processamento';
  const ms = p.ms.reduce((s, v) => s + v, 0) / r.gpuSamples.length;
  passes.set(name, (passes.get(name) ?? 0) + ms / rows.length);
}
const by = key => [...rows].sort((a, b) => b[key] - a[key]);
const worstGPU = by('gpuMeanMs')[0], worstCPU = by('cpuMs')[0], worstLand = by('landMs')[0];
const worstFrame = by('worstMs')[0];
const interruptions = rows.filter(r => r.worstMs > 100);
const table = mode => [
  `## ${mode === 'classico' ? 'Clássico' : 'Relevo'}`,
  '', '| Tema | Hora | Qualidade | FPS médio | 1% low | CPU média (ms) | GPU média (ms) |',
  '|---|---|---|---:|---:|---:|---:|',
  ...rows.filter(r => r.modeId === mode).map(r => `| ${names[r.theme]} | ${r.time === 'day' ? 'Dia' : 'Noite'} | ${r.quality} | ${f(r.meanFps)} | ${f(r.low1Fps)} | ${f(r.cpuMs)} | ${f(r.gpuMeanMs)} |`),
].join('\n');
// O nome de modo do produto faz parte da linha; conserva-se o id separado para gerar as tabelas.
const dataRoot = path.basename(folder);
const text = `# Benchmark em GPU real — 5 de dezembro de 2026

Base: \`${ambient.base}\`, com telemetria ampliada do \`#bench\` (sem mudança no desenho). São **72 medições**: nove temas × dia/noite × Alta/Ultra × Clássico/Relevo. Inclui a arquitetura dos Alpes, a vegetação nova, as duas ondas da iluminação e as tulipas do #211.

## Protocolo e aparelho

- ${ambient.cpu.trim()}, ${ambient.cores} processadores lógicos, ${f(ambient.memoryGB)} GiB de RAM; GeForce RTX 3060 de 12 GB.
- ${ambient.os}; Chrome ${ambient.browser}, driver ${ambient.driver ?? 'registrado nos dados do aparelho'}, headless, WebGPU em hardware. Janela e resolução interna de 1920×1080, DPR 1, sem Auto nem resolução dinâmica.
- Semente 7, 60 jogadas (61 peças na medição), câmera girando 0,2 rad/s; 1,5 s de aquecimento e 15 s de amostras, seguidos do teste de fantasma/jogada/pouso do benchmark.
- Preferências novas por página: Maquete desligada e Paisagem viva no padrão do Clássico/Relevo (desligada). As conferências de Maquete, Chamonix e a prancha usam Paisagem viva ligada, com protocolo próprio.
- FPS médio = 1000 dividido pela média dos intervalos. **1% low** = 1000 dividido pela média do 1% de intervalos mais lentos, arredondando a quantidade para cima. Não é o inverso do p99.
- CPU = média do JS do passo do jogo, incluindo o envio dos comandos. GPU = média da soma das consultas de tempo dos passes por quadro. CPU e GPU trabalham sobrepostas: seus tempos não devem ser somados.
- O navegador cadencia a apresentação em aproximadamente 60 Hz. FPS perto de 60 não mede a folga; para isso servem os tempos de CPU/GPU. Uma janela de 15 s por condição caracteriza esta configuração, não celulares ou mapas de mil peças.
- Um processo de navegador por caso. O coletor exige pelo menos 2 GiB de VRAM disponíveis e utilização anterior de até 30%, com espera para o contador do driver deixar de incluir a página anterior. A menor folga registrada foi ${f(Math.min(...rows.map(r => r.gpuBefore.totalMiB - r.gpuBefore.usedMiB)) / 1024)} GiB; outros aplicativos permaneceram abertos.

**Esta é uma janela curta após abrir e montar o mapa**, com o aquecimento de 1,5 s do #bench. Os intervalos tardios de inicialização entram no FPS médio e no 1% low; a tabela não é uma taxa sustentada de uma partida longa já aquecida. A espera observada pode envolver o protocolo de abertura, o navegador e o driver, além do produto. Os tempos de CPU/GPU e as pausas são apresentados separadamente justamente para não confundir esses fenômenos.

O \`#bench\` sequencial de \`106fbca\` apresentou \`Buffer used in submit while destroyed\` na transição da primeira Alta para a Baixa ([registro](diagnostico-bench-106fbca/holanda-day-tudo-todos.json)). A matriz usa o mesmo \`runBench\`, limitado por \`benchlevel\`, em páginas novas. Esse defeito de transição fica registrado separadamente; nenhuma linha com erro entra na tabela. As [56 medições anteriores](historico-2026-12-03/BENCH.md), de \`ddf3a61\`, foram preservadas como histórico e não se misturam com esta matriz.

${table('classico')}

${table('relevo')}

## Onde está o custo

| Grupo de passes | Média de GPU por quadro, entre as 72 condições |
|---|---:|
${[...passes].sort((a, b) => b[1] - a[1]).map(([name, ms]) => `| ${name} | ${f2(ms)} ms |`).join('\n')}

A soma de cada passe foi dividida pelo total de quadros amostrados, incluindo aqueles em que o passe não executou. Isso evita superestimar as sombras em cache.

- Maior GPU média: **${f(worstGPU.gpuMeanMs)} ms**, ${label(worstGPU)}.
- Maior CPU média: **${f(worstCPU.cpuMs)} ms**, ${label(worstCPU)}.
- Maior intervalo no giro: **${f(worstFrame.worstMs)} ms**, ${label(worstFrame)}. Houve intervalo acima de 100 ms em **${interruptions.length} das 72 condições**. As médias e o 1% low da tabela incluem esses engasgos; eles não foram descartados como aquecimento.
- Maior intervalo durante o pouso/montagem: **${f(worstLand.landMs)} ms**, ${label(worstLand)}; fantasma ${f(worstLand.ghostMs)} ms e chamada de jogada ${f(worstLand.placeMs)} ms nesse caso. Esse pico está fora dos 15 s do giro estável.

## Três pontos prioritários e O6 a O10

1. **Pausas na apresentação e nas transições.** O giro chega a ${f(worstFrame.worstMs)} ms entre quadros, e o pouso a ${f(worstLand.landMs)} ms. A [conferência da Maquete](../r4-conferencia/RELATORIO.md) encontrou pausas ainda maiores ao trocar a opção. Esses intervalos incluem espera do navegador/driver, além do trabalho do jogo; CPU/GPU médias curtas não explicam sozinhas a interrupção. Antes de ampliar O9, perfilar essas janelas; a conta do “Onde encaixa” já é fatiada na base e não foi acionada pelo benchmark.
2. **Cena principal na GPU.** Média de ${f(passes.get('Cena principal') ?? 0)} ms, a parcela que contém chão, plantações, casas e seres vivos. O6 e O7 atuam aqui. Priorizar um protótipo de plantações distantes (as árvores atuais já têm três níveis de detalhe) e medir o corte por região em câmera próxima, preservando pessoas, barcos e bichos. A tabela de 61 peças não determina quanto será ganho num mapa de 300 ou 1.000 peças, nem separa custo de vértice e de pixel.
3. **Conjunto do pós-processamento.** Média de ${f(passes.get('Pós-processamento') ?? 0)} ms: buffers de tela, GTAO, TRAA, foco, bloom, nitidez e saída. Há custo por pixel mesmo quando a geometria é pequena. A Alta/Ultra atuais não usam SSGI/SSR; reduzir esses efeitos não beneficiaria estes perfis. O relatório de Maquete separa a base do foco para orientar esse trecho.

| Etapa | Decisão sustentada por esta rodada |
|---|---|
| O6 | Candidato para reduzir a cena principal; validar visualmente o campo distante antes de adotar. |
| O7 | Medir em mapa grande e zoom próximo, depois do O6; esta câmera do #bench não testa o pior caso de descarte por região. |
| O8 | Baixa/Média e placa integrada exigem outra matriz; não inferir ganho nesses níveis a partir da RTX 3060 na Alta/Ultra. |
| O9 | Priorizar o diagnóstico dos picos de interação; medir save/replay separadamente antes de atribuir a eles o pico de pouso. |
| O10 | Sombras custaram ${f2(passes.get('Sombras') ?? 0)} ms/quadro em média, já com cache. A resolução das cascatas pode interessar à VRAM, mas não aparece como o primeiro alvo de tempo de GPU nesta carga. |

## Rastreamento complementar da pausa

Duas repetições da Holanda diurna, Clássico, na mesma revisão e no mesmo build, foram guardadas fora da matriz em [diagnostico-5fc14ab](diagnostico-5fc14ab/ambiente.json). A Alta marcou 60 FPS médios e 59,5 de 1% low; a Ultra repetiu o problema: 53,6 FPS, 1% low de 4,6 e intervalo de 1.566,6 ms. Os resultados originais da tabela não foram substituídos.

No quadro correspondente da Ultra, o observador de animação longa registrou cerca de 1.556 ms antes do callback de desenho e apenas 10 ms de execução do script, com \`blockingDuration=0\`. As chamadas monitoradas de criação de shader/pipeline não mostraram uma chamada síncrona dessa duração. Isso localiza uma espera fora do trecho de JS medido, mas **não identifica sozinho a causa no navegador, no driver ou na compilação assíncrona**. Os trabalhos longos de abertura e de colocação de peça também constam do traço e não foram confundidos com esse intervalo do giro.

## Reprodução e dados

\`npm run build\`, seguido de \`node scripts/bench-real.mjs ${folder}\`. Coletor desta rodada: Windows/NVIDIA, Chrome instalado (ou \`CHROMIUM_PATH\`) e \`nvidia-smi\` do driver. \`RESUME=1\` reaproveita apenas casos concluídos; \`THEMES\`, \`TIMES\`, \`MODES\` e \`LEVELS\` selecionam partes da matriz.

Os [dados brutos](${dataRoot}/ambiente.json) ficam em \`${dataRoot}/<tema>-<hora>-<modo>-<nível>.json\`: intervalos individuais, tempos de GPU individuais e por passe, contador de recursos, erros e estado da GPU antes de cada caso. \`node scripts/resumir-bench.mjs\` recalcula FPS, 1% low e GPU média e exige as 72 condições completas antes de gerar este documento.
`;
await fs.writeFile(target, text);
await fs.writeFile(path.join(folder, 'resumo.json'), JSON.stringify({ count: rows.length, passes: Object.fromEntries(passes), worstGPU: label(worstGPU), worstCPU: label(worstCPU), worstLand: label(worstLand), worstFrame: label(worstFrame), interruptions: interruptions.length }, null, 2));
console.log(`Conferidas ${rows.length} condições; tabela em ${target}`);
