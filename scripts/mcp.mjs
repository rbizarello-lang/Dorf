// Abre um servidor MCP de navegador para os agentes: `node scripts/mcp.mjs playwright` ou
// `node scripts/mcp.mjs devtools`. É o que o `.mcp.json` chama. Existe para os dois servidores
// subirem do mesmo jeito no contêiner do Claude Code na web (Chromium sem tela nem GPU) e no
// computador de quem joga (Chrome instalado, GPU de verdade), sempre com:
//   - versão fixa do pacote (nada de `@latest`: o pacote roda com acesso ao navegador);
//   - perfil descartável (`isolated`): nunca o Chrome logado nas contas de alguém;
//   - telemetria desligada (o do DevTools manda estatística de uso e URLs ao CrUX por padrão).
// Não importa nada de node_modules: o servidor sobe antes do `npm install` da sessão.
//
// Variáveis: CHROMIUM_PATH (o mesmo de scripts/browser.mjs), MCP_HEADLESS=0|1 e
// MCP_GPU=software|real (por padrão, sem tela = sem GPU = SwiftShader).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PACKAGES = {
  playwright: '@playwright/mcp@0.0.86',
  devtools: 'chrome-devtools-mcp@1.14.0',
};
const CONTAINER = '/opt/pw-browsers/chromium';
// As mesmas opções de scripts/browser.mjs: WebGPU e WebGL2 por software.
const SOFTWARE = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--enable-unsafe-webgpu',
  '--use-webgpu-adapter=swiftshader',
  '--enable-features=Vulkan',
  '--use-vulkan=swiftshader',
];
const VIEW = { width: 1440, height: 860 };

const which = process.argv[2];
if (!Object.hasOwn(PACKAGES, which)) {
  console.error(`Uso: node scripts/mcp.mjs <${Object.keys(PACKAGES).join('|')}>`);
  process.exit(2);
}

const root = path.resolve(import.meta.dirname, '..');
const exe = process.env.CHROMIUM_PATH ?? (fs.existsSync(CONTAINER) ? CONTAINER : undefined);
const noScreen = process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY;
const headless = process.env.MCP_HEADLESS ? process.env.MCP_HEADLESS !== '0' : noScreen;
const software = process.env.MCP_GPU ? process.env.MCP_GPU === 'software' : headless;
// O Chromium não aceita a própria sandbox rodando como root (o caso do contêiner).
const asRoot = process.platform !== 'win32' && process.getuid?.() === 0;
const chromeArgs = [...(software ? SOFTWARE : []), ...(asRoot ? ['--no-sandbox'] : [])];

let args;
if (which === 'playwright') {
  // As opções de lançamento do Chromium só entram pelo arquivo de configuração.
  const dir = path.join(root, '.cache', 'mcp');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'playwright.json');
  fs.writeFileSync(file, JSON.stringify({
    browser: {
      browserName: 'chromium',
      isolated: true,
      launchOptions: { headless, args: chromeArgs, ...(exe ? { executablePath: exe } : { channel: 'chrome' }) },
      contextOptions: { viewport: VIEW },
    },
    // Capturas, snapshots e logs do console ficam em .cache/ (já ignorada pelo git).
    outputDir: path.join(dir, 'playwright'),
    // Por software um quadro passa de 1 s: os 5 s padrão de uma ação não dão para a captura.
    ...(software ? { timeouts: { action: 30000 } } : {}),
  }, null, 2));
  args = ['--config', file];
} else {
  args = [
    '--isolated',
    '--no-usage-statistics',
    '--no-performance-crux',
    '--viewport', `${VIEW.width}x${VIEW.height}`,
    ...(headless ? ['--headless'] : []),
    ...(exe ? ['--executablePath', exe] : []),
    ...chromeArgs.map((a) => `--chromeArg=${a}`),
  ];
}

// No Windows o npx é um .cmd e só roda pelo shell; aí os argumentos com espaço vão entre aspas.
const win = process.platform === 'win32';
const full = ['-y', PACKAGES[which], ...args];
const child = spawn('npx', win ? full.map((a) => (/\s/.test(a) ? `"${a}"` : a)) : full, {
  cwd: root,
  stdio: 'inherit',
  shell: win,
  env: { ...process.env, CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS: '1' },
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('error', (e) => { console.error(`Não consegui abrir o servidor MCP ${which}: ${e.message}`); process.exit(1); });
child.on('exit', (code, sig) => process.exit(code ?? (sig ? 1 : 0)));
