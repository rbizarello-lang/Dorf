---
name: conferir-visual
description: Rotina de revisão visual do Retalhos sem GPU: build servido, capturas antes e depois com semente fixa no Chromium do contêiner, pranchas lado a lado, conferência em cinza (?valor) e em silhueta, npm run compare com tolerância, e as armadilhas da renderização por software. Use depois de qualquer mudança em src/render/, src/themes/ ou na luz, ao revisar um PR de visual e sempre que for julgar como o jogo está ficando, mesmo que ninguém peça capturas.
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

- Sempre `webgl` na URL (o WebGPU do SwiftShader perde o dispositivo no contêiner, também na `main`), semente fixa e `auto=N` (o mesmo tabuleiro sempre), `timescale=0.001` e `segue=0` (a câmera fica onde foi posta). Exemplo: `webgl&theme=holanda&seed=11&auto=45&time=day&quality=high&timescale=0.001&segue=0`.
- Sem `quality=`, o Auto por software cai na Baixa (sem sombra nem pós): para julgar o que quem joga vê, use `quality=high`.
- `WAIT=13000 node scripts/shot.mjs <pasta> "nome=query" ...` (fora de `docs/screens`). Cada captura leva ~15 s; mais de ~30 numa chamada passam de 10 min: rode em segundo plano e espere o log. `W`, `H` e `DSF` mudam a janela (`DSF=1.5` mostra uma tela com escala de 150%).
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

- `npm run compare -- grava .cache/compare/ref` com o build da `main` e `npm run compare -- confere .cache/compare/ref` com a mudança: 6 vistas fixas, falha acima de 0,5% de pixels ou média 0,5, e também pela percepção (SSIM na imagem reduzida 4×, ΔE2000, croma e claro médios, `scripts/perceptual.mjs`), que deixa passar o tremor de 1 px do TRAA e reprova uma mudança global de saturação ou de claro. `CRITERIO=percepcao` julga só pela percepção, útil quando o ruído do TRAA estoura a conta por pixel. Mudança visual intencional passa da tolerância: olhe os `diff-*.png` e as capturas, e diga isso no PR.
- Custo (triângulos, draw calls, memória): skill `medir-desempenho`. Regra dos ~10%.
- `npm run check` antes de todo commit e `npm run smoke` depois do build.

## 5. Entregar

- Pranchas em JPG (até 1600 px, ~100 a 150 KB) em `docs/propostas/<frente>/`, com um `RELATORIO.md` curto (o que mudou, o que foi conferido, o que ficou de fora).
- `docs/screens/*.png` só entram no commit quando a mudança visual é intencional; senão `git checkout docs/screens/`.
- Depois do merge, a mesma vista no jogo publicado, em GPU real, pelo navegador isolado do aplicativo do Claude no computador do Roger (D5 do `AGENTS.md`).
