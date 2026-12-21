// Caso dirigido de emendas da Paisagem viva. Usa o navegador para criar o World e medir a malha já assentada.
// Uso: node scripts/river-seams.mjs [--controle | --tulipas] [--agua-base] [--jardins]
// --agua-base mede a malha de água sem índice, que o toque ainda usa.
// --controle mantém as verificações de geometria e reconstrução, sem exigir o novo alargamento.
// --tulipas mede a continuidade das fileiras de tulipas e confere o replay.
import { createServer } from 'vite';
import { launch } from './browser.mjs';

const server = await createServer({ configFile: false, server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  await server.listen();
  const base = server.resolvedUrls.local[0];
  browser = await launch(['--ignore-gpu-blocklist']);
  const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
  const tulips = process.argv.includes('--tulipas');
  const indexed = !process.argv.includes('--agua-base');
  const renderErrors = [];
  if (tulips) page.on('console', (message) => {
    if (message.type() === 'error' && !/favicon\.ico|net::ERR/.test(message.text())) renderErrors.push(message.text());
  });
  const params = new URLSearchParams();
  if (!indexed) params.set('agua', 'base');
  if (process.argv.includes('--jardins')) params.set('jardins', 'vivos');
  const url = base + 'emendas.html' + (params.size ? '?' + params : '');
  await page.route(url, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Emendas de rio</title>' }));
  await page.goto(url);
  const result = tulips
    ? await page.evaluate(async () => (await import('/tests/tulip-seams.ts')).run())
    : await page.evaluate(async ({ control, indexed }) => (await import('/tests/river-seams.ts')).run(control, indexed), { control: process.argv.includes('--controle'), indexed });
  for (const line of result.observations) console.log(line);
  const errors = [...result.errors, ...renderErrors];
  for (const error of errors) console.error('FALHOU:', error);
  process.exitCode = errors.length ? 1 : 0;
} finally {
  await browser?.close();
  await server.close();
}
