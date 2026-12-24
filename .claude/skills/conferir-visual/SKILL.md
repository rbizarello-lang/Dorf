---
name: conferir-visual
description: Use depois de qualquer mudança em `src/render/`, num tema ou na luz, ao revisar PR de visual e ao julgar como o jogo está ficando, mesmo sem pedido de capturas. Capturas comparáveis sem GPU, pranchas, `?valor`/`?silhueta`, compare e armadilhas.
---

# Revisão visual

Teste de lógica não pega erro visual: depois de mexer em `src/render/`, num tema ou na luz, gere as capturas e **olhe as imagens**. No contêiner não há GPU: o Chromium desenha por software (SwiftShader), então a imagem vale e o FPS não.

## 1. Servir o build

```bash
npm run build
(cd dist && python3 -m http.server 4173) &
```

Com vários agentes ou o antes e o depois ao mesmo tempo, use outra porta e `BASE=http://127.0.0.1:<porta>/` nos scripts. Para o antes, construa a `main` numa worktree à parte (`git worktree add /tmp/base origin/main`, `npm ci` ou link do `node_modules`, `npm run build`) e sirva em outra porta.

## 2. Capturas comparáveis

- No contêiner, use `webgl` na URL (o WebGPU do SwiftShader perde o dispositivo). Fixe a semente, `auto=N` e `segue=0` para montar o mesmo tabuleiro e manter o enquadramento. Exemplo: `webgl&theme=holanda&seed=11&auto=45&time=day&quality=high&segue=0`. Em builds em que `timescale=0.001` desacelera o ajuste da câmera, vistas com `focus` ou `zoom` podem esgotar a espera. Use a velocidade normal para confirmar o enquadramento.
- Sem `quality=`, o Auto por software cai na Baixa (sem sombra nem pós): para julgar o que quem joga vê, use `quality=high`.
- `WAIT=13000 node scripts/shot.mjs <pasta> "nome=query" ...` (fora de `docs/screens`). `WAIT` é a espera mínima. O script usa `window.__visualState()` para esperar quadros desenhados, câmera no destino, fila e quedas assentadas, iluminação e níveis de detalhe estáveis. `W`, `H` e `DSF` mudam a janela (`DSF=1.5` mostra uma tela com escala de 150%). Use `VISUAL_TIMEOUT` para dar mais tempo à checagem em cenas pesadas.
- Leia o `<nome>.png.json` junto da captura. `estavel` confirma a espera pelos sinais do build. `limitado` ainda captura builds antigos, com um aviso de que só há sinais parciais. `timeout` e `indisponivel` gravam o diagnóstico com `captured: false` e saem com código 1. Uma imagem preexistente pode ficar na pasta.
- Para capturar uma queda ou o fantasma em movimento, use `VISUAL_MODE=animada`. Para capturar num instante deliberado, use `VISUAL_MODE=cronometrada` com `WAIT`, e registre essa escolha junto da evidência.
- Em 1440×860 por software a câmera às vezes não assenta e um build mais leve anda mais nela, o que dá diferença falsa: para comparar contagens, 960×600 com `WAIT=30000`.
- Cubra os 9 temas de dia, uma vista de perto (`zoom=6&focus=3`), a hora dourada (`time=golden`), a noite e a Média. Para levar a câmera ao que mudou: `?at=q,r`, `?focus=4`, `__goto`, `__deco`, `__fauna`, `__mark`, `__river`, `__coast` (`docs/GANCHOS.md`).
- Para comparar números sem recompilar, use os ganchos (`__luz`, `__luzPreset`, `__pos`, `__weather`, `__mini`) num script que carrega a página uma vez e captura cada variante. Mudança grande de visual nasce atrás de uma chave `?<nome>=base` (validada, invariante 12), para o antes e o depois saírem do mesmo build.
- Defeito que cresce com o tempo de sessão (ruído que desliza, partícula que acelera) não aparece com `timescale` baixo: confira com o mundo andando minutos.

## 3. Olhar

- Monte pranchas lado a lado (PIL: 2 colunas, ~720×430 cada, rótulo no canto) e leia as imagens, uma prancha por tema ou por variante. Recorte a 100% para julgar sombra e serrilhado.
- `?valor` (imagem em cinza): a ilha se separa do mar e a vila puxa o olho.
- `?silhueta`: vila, marcos e kits leem de longe.
- Confira de perto e com o zoom aberto: bicho pequeno, branco na neve e kit de 0,1 somem na distância de jogo.
- Pergunte sempre: isto cria ruído visual? Isto continua calmo? Movimentos de clima e céu são lentos.

## 4. Medir

- `npm run compare -- grava .cache/compare/ref` com o build da `main` (sem minificar: `npx vite build --minify false`) e `npm run compare -- confere .cache/compare/ref` com a mudança: 7 vistas fixas, com relógio e sorteio fixos, então o mesmo jogo dá a mesma imagem pixel por pixel e toda diferença veio do código. Quem reprova é a percepção (SSIM na imagem reduzida 4×, ΔE2000, croma e claro médios, `scripts/perceptual.mjs`); `CRITERIO=ambos TOL_PCT=1 TOL_MEAN=0.5` é a régua da CI (fluxo `Imagem`); numa refatoração, espere menos de 0,1%. Olhe as `lado-*.png` (antes, depois, diferença) e, em mudança de propósito, escreva na descrição do PR a linha `Mudança de imagem: o que muda e por quê`.
- Custo (triângulos, draw calls, memória): skill `medir-desempenho`. Regra dos ~10%.
- `npm run check` antes de todo commit e `npm run smoke` depois do build.

## 5. Entregar

- Pranchas em JPG (até 1600 px, ~100 a 150 KB) em `docs/propostas/<frente>/`, com um `RELATORIO.md` curto (o que mudou, o que foi conferido, o que ficou de fora).
- Com `scripts/screenshots.mjs`, os PNGs saem em `docs/screens/` e os JSONs em `.cache/screens-metadata/`. As imagens só entram no commit quando a mudança visual é intencional; senão `git checkout docs/screens/`.
- Depois do merge, a mesma vista no jogo publicado, em GPU real, pelo navegador isolado do aplicativo do Claude no computador do Roger (D5 do `AGENTS.md`).
