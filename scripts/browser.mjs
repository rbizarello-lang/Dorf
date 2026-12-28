// Abre o Chromium headless com WebGPU e WebGL2 por software (SwiftShader) para os
// scripts de captura e de carga. O WebGPU por software precisa do Vulkan do SwiftShader
// (sem ele o canvas perde o dispositivo); ?webgl na URL força o backend WebGL2.
// Ordem de busca do navegador:
//   1. CHROMIUM_PATH (qualquer Chromium ou Chrome);
//   2. o atalho /opt/pw-browsers/chromium dos contêineres do Claude Code na web;
//   3. o Chromium do próprio Playwright (instale com `npx playwright-core install chromium`).
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const CONTAINER = '/opt/pw-browsers/chromium';

// Sem esta chave o `performance.memory` do Chrome não serve de medida: o valor é arredondado para um degrau de ~6% (97,5 e depois 103,5 MB)
// e só se renova a cada 20 min. O teto de memória do smoke caía ora num degrau, ora no outro, com o mesmo jogo, e a conferência das
// reconstruções lia duas vezes o mesmo número, então nunca acusaria nada (28/12/2026).
const MEMORY = '--enable-precise-memory-info';

export function launch(extraArgs = []) {
  const executablePath = process.env.CHROMIUM_PATH ?? (fs.existsSync(CONTAINER) ? CONTAINER : undefined);
  // O SwiftShader do Chrome no Windows pode oferecer apenas WebGL2. O opt-in mantém os testes de backend intactos.
  if (process.env.DORF_GPU_REAL === '1') return chromium.launch({
    executablePath,
    args: [...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-unsafe-webgpu', MEMORY, ...extraArgs],
  });
  return chromium.launch({
    executablePath,
    args: [
      '--ignore-certificate-errors',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--enable-unsafe-webgpu',
      '--use-webgpu-adapter=swiftshader',
      '--enable-features=Vulkan',
      '--use-vulkan=swiftshader',
      MEMORY,
      ...extraArgs,
    ],
  });
}
