import { chromium } from 'playwright-core';
const launch = chromium.launch.bind(chromium);
chromium.launch = (options = {}) => launch({
  ...options,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: [...(options.args ?? []).filter(a => !a.startsWith('--use-angle=') && !a.startsWith('--use-webgpu-adapter=') && !a.startsWith('--use-vulkan=') && a !== '--enable-features=Vulkan'), '--use-angle=d3d11'],
});
