---
name: threejs-debug-profiler
description: "Debug and profile Three.js browser games: blank canvases, HDR bloom NaN blackouts, composer/depth feedback bugs, render and runtime errors, asset and audio loading, animation/retargeting bugs, resize, mobile input, plus performance profiling of draw calls, triangles, textures, memory, shader/VFX/post-processing cost, and bundle size. Use when diagnosing defects or optimizing frame times; not for greenfield feature authoring."
---

> **Neste projeto (Retalhos).** Skill de terceiros: o texto abaixo desta nota é o original, sem mudanças (origem e versão em `.claude/skills/README.md`). Onde ela contrariar o `AGENTS.md`, vale o `AGENTS.md`.
>
> - O jogo não publica `__THREE_GAME_DIAGNOSTICS__`. Os ganchos são os da tabela "Ganchos de depuração no navegador" do `AGENTS.md`: `?debug`, `?perf`, `?gpu`, `?bench`, `?vbuf`, `window.__stats`, `window.__pools()`, `window.__perf(s)`.
> - Reproduza com `scripts/browser.mjs` (Chromium com WebGPU e WebGL2 por software) e confira os dois backends: o padrão e `&webgl`. Erro de compilação de nó TSL aparece no console das capturas.
> - Em renderização por software (SwiftShader) o FPS não vale nada: compare triângulos, draw calls e CPU por quadro. Tempo de GPU de verdade só no PC do Roger, com `?bench` ou `?gpu`.
> - Malha que some só no WebGPU costuma ser o limite de 8 buffers de vértice (`?vbuf`, `tests/vbuf.ts`).
> - Carga: `RUNS=300:high node scripts/stress.mjs`. Custo de montar a peça: `npm run cpu`. Se o servidor MCP `chrome-devtools` estiver ligado (`.mcp.json`), o trace dele serve para achar o ponto quente de JavaScript.
> - Ignore as partes de GLB, Mixamo, Rapier e `threejs-3d-generator`: o jogo não tem modelo importado nem física.

# Three.js Debug Profiler

Find root causes and optimize measured bottlenecks without breaking playability.

Resolve `<this-skill-dir>` from the actual loaded skill file; resolve sibling skills beside it before runner-discovered alternatives.

Follow the changed behavior's scope. Reuse the lead's existing reproduction and evidence; verify the affected path after a fix. A passing focused check only needs broader testing when shared behavior changed or an unresolved risk warrants it. Return measurements and defects to the lead for the consolidated verification pass.

## Reference

`references/debug-playbook.md` — ordered triage for blank canvas, asset and audio loading, loop/animation/physics, input and mobile, the profiling sequence, and the `__THREE_GAME_DIAGNOSTICS__` shape. Read it when debugging or profiling anything non-obvious.

## Debug

Reproduce first, with the same command and URL the user had, and read the console, page, and network errors. Find the module that owns the failure (renderer, loop, camera, scene, assets, audio, input, physics, UI, or base path), fix the root cause there, and retest the exact broken path. The playbook's triage order covers the common causes, such as more than one active loop, a canvas whose display size doesn't match its drawing buffer, and wrong delta units.

## Profile

Profile the production preview when user-facing performance matters. Baseline one fixed scenario, classify the bottleneck (CPU, GPU draw, fragment, vertex, memory, or network), change one thing, and re-measure the same scenario, confirming visuals and playability held. The playbook lists the metrics to baseline and the optimizations in order of payoff.

## Report

Lead with the root cause or the measured bottleneck. Then files changed, baseline and post metrics, commands, screenshots, the broken path retested, and residual risks.
