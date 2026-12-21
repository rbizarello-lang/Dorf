// Laço comum das capturas (shot.mjs e screenshots.mjs): abre a página, coleta erros do console,
// espera o jogo assentar, fotografa, lê o __stats, grava o JSON de metadados e avisa.
// Cada script decide o que muda: o contexto do navegador, o prazo do goto, os tipos de erro
// coletados e, em `etapas`, o que fazer com a página antes da foto (fantasma, interações, comércio).
import { canCapture, waitForVisualReady, writeVisualMetadata } from './visual-ready.mjs';

/**
 * @param browser     navegador de `launch()`.
 * @param o.name      nome da vista, só para os avisos.
 * @param o.url       endereço completo da página.
 * @param o.path      PNG de saída (o JSON de metadados vai junto, ver `writeVisualMetadata`).
 * @param o.options   opções da janela (viewport, deviceScaleFactor, isMobile...), gravadas nos metadados.
 * @param o.contexto  true: `newContext` + `newPage` (um contexto por vista); false: `newPage` direto.
 * @param o.gotoTimeout  prazo do `goto` em ms (ausente = o padrão do Playwright).
 * @param o.minWaitMs, o.timeoutMs, o.mode  vão para `waitForVisualReady`.
 * @param o.screenshotTimeout  prazo da foto em ms.
 * @param o.erros     { tipos, prefixo, ignora }: tipos de console coletados, se o texto leva o tipo na frente
 *                    e a expressão dos erros que não contam (o filtro vale para os metadados e o relatório).
 * @param o.etapas    async (page, ready) => ready, roda depois da primeira espera e antes da foto.
 * @returns { ready, captured, stats, errors, metadata }
 */
export async function capturePage(browser, o) {
  const { name, url, path, options, contexto = false, gotoTimeout, minWaitMs, timeoutMs, mode, screenshotTimeout, etapas } = o;
  const { tipos = ['error'], prefixo = false, ignora = null } = o.erros ?? {};
  const ctx = contexto ? await browser.newContext(options) : null;
  const page = await (ctx ?? browser).newPage(contexto ? undefined : options);
  try {
    const errors = [];
    page.on('console', (m) => tipos.includes(m.type()) && errors.push(prefixo ? `${m.type()}: ${m.text()}` : m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(url, gotoTimeout === undefined ? undefined : { timeout: gotoTimeout });
    let ready = await waitForVisualReady(page, { mode, minWaitMs, timeoutMs });
    if (etapas) ready = await etapas(page, ready);
    const captured = canCapture(ready);
    if (captured) await page.screenshot({ path, timeout: screenshotTimeout });
    const stats = captured ? await page.evaluate(() => window.__stats) : null;
    const errs = ignora ? errors.filter((e) => !ignora.test(e)) : errors;
    const metadata = await writeVisualMetadata(path, { url, ...options, captured, ready, stats, errors: errs });
    if (ready.status === 'limitado') console.warn(name, 'aviso:', ready.reasons.join(', '), metadata);
    if (!captured) {
      process.exitCode = 1;
      console.error(name, ready.status, ready.reasons.join(', '), metadata);
    }
    return { ready, captured, stats, errors: errs, metadata };
  } finally {
    await (ctx ?? page).close();
  }
}
