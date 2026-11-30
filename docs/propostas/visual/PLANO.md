# Plano para um visual estonteante (pesquisa D58)

O Roger pediu uma pesquisa própria das melhores ferramentas, bibliotecas e técnicas de jogos e gráficos para o Retalhos ficar com um visual estonteante, um plano priorizado e, se desse, um protótipo. Base: `main` em `2a0dded` (D55). Capturas no Chromium sem GPU (SwiftShader, WebGL2, 1440×860, `quality=high`, `timescale=0.001`, semente 11 com 45 peças), então o FPS não vale e o brilho do mar é tratado com cautela.

## 1. Conclusão em uma linha

O Retalhos já tem praticamente todas as técnicas de renderização que a pesquisa achou para o gênero. O que separa o jogo de um visual estonteante é **direção de arte**: luz, estrutura de valores (claro e escuro) e ruído visual. O plano abaixo calibra mais do que acrescenta.

## 2. O que o jogo já tem (para não repetir)

GTAO em meia resolução, SSGI e SSR no Cinema, TRAA, bloom, profundidade de campo e tilt-shift, raios de luz, nuvens volumétricas, aurora, névoa por altura com integral exata, sombra suave própria (16 amostras com comparação bilinear) em cascatas guardadas, céu procedural para a IBL, luz rebatida do chão e poças dos lampiões, costura de cor entre peças, gradação por tema e por hora, ombro de tons, grão, aberração e dither. Nos materiais: oclusão de contato no pé das casas, volume de copa (topo claro, base escura), translucidez das folhas contra o sol, borda de fresnel (`rim`, `rimSun`), faixas de rajada de vento no chão e nas plantas, vento hierárquico nas copas. Na jogada: queda com `easeOutBack`, achatamento no pouso, onda no chão, brilhos e a festa das eras.

## 3. Ferramentas, skills e bibliotecas avaliadas

| Item | Serve? | Por quê |
|---|---|---|
| Skills do catálogo do claude.ai | Não há | Nenhuma skill de three.js, shaders ou jogos no catálogo da conta. |
| Plugin `parallax-threejs` (comunidade) | Talvez depois | Depuração de three.js/GLSL e regressão visual por commit. O jogo é TSL e já tem `npm run compare`; o ganho é pequeno. Fica como sugestão de instalação para o Roger decidir. |
| Plugin `playwright` (Microsoft) | Não | O projeto já usa o Playwright direto nos scripts. |
| Blender (MCP no computador do Roger) | Só referência | A regra é não ter assets. Poderia servir para pranchas de estudo de luz, não para o jogo. |
| `pmndrs/postprocessing`, N8AO, realism-effects, three-good-godrays | Não | Feitos para o `WebGLRenderer` (`EffectComposer`, injeção de GLSL). O three r183+ já traz GTAO, SSGI, SSR e `GodraysNode` em TSL. |
| `tsl-textures` (Boytchev) | Não por ora | Compatível (TSL puro), mas repete o que `noise.ts` já gera. |
| three.js depois do r186 | Ficar no r186 | Não há versão mais nova. Nós do r186 ainda sem uso e que valem: `lut3D` (gradação por LUT), `anamorphic` (riscos de luz nos lampiões), `lensflare` (com parcimônia). |
| Skill nova do projeto | Sim | Proposta neste trabalho: a rotina de revisão visual (build, capturas, pranchas, olhar, comparar, orçamento), que hoje vive espalhada no AGENTS.md. |

Fontes principais: notas de versão do three r183 a r186 (github.com/mrdoob/three.js/releases), manual de pós-processamento WebGPU (threejs.org/manual/en/webgpu-postprocessing), 80.lv sobre a arte de Dorfromantik (80.lv/articles/how-dorfromantik-expands-its-cozy-world-through-minimalist-design), Game Developer sobre Dorfromantik e Townscaper, blog da Unreal sobre o visual de Season (unrealengine.com/tech-blog/creating-the-illustrative-look-of-season-using-unreal-engine), fórum do three sobre grama em WebGPU.

## 4. Princípios que a pesquisa trouxe (e que valem aqui)

1. **Valor antes da cor** (Dorfromantik): a paleta é conferida em cinza antes de ganhar matiz. Agora há `?valor` para isso.
2. **Um sol só, com a sombra levantada, e a luz feita pela cor** (Dorfromantik): o sol precisa desenhar volume; a sombra não precisa ser preta.
3. **A noite é outra paleta, com as janelas quentes como foco** (Dorfromantik, Townscaper).
4. **Sombra pintada** (Season): a sombra puxa para a cor do céu em vez de só escurecer, e tem menos detalhe que a luz.
5. **Contenção**: a pergunta de toda mudança é "isto cria ruído visual?" (Dorfromantik). Ornamento demais vira poeira no zoom aberto (Townscaper).
6. **A jogada é o momento principal**: cada pouso precisa de um retorno pequeno e satisfatório, sem quebrar a calma.

## 5. Diagnóstico (Alta, de dia)

- **Luz plana.** O sol do tema fica a cerca de 90° da câmera inicial (de lado) e o céu pesa quase tanto quanto ele (Holanda: sol 2,2 contra céu 1,4, mais a IBL e a luz rebatida). As faces viradas para a câmera só recebem céu, as encostas quase não têm volume e as sombras das casas caem para trás delas, onde não se veem.
- **Sem foco de valor.** O centro da ilha (a vila) é um cinza-marrom de valor médio, parecido com o do mar claro e o das lajes das casas vazias; nada puxa o olho.
- **Ruído em volta.** As lajes das casas vazias cobrem boa parte da tela; as nuvens baixas viram manchas brancas no zoom de jogo; as flores da Holanda viram confete (já na avaliação 2).
- **Hora dourada apagada.** O fim de tarde sai acinzentado; deveria ser o momento mais bonito do jogo.

## 6. Plano priorizado

Ordem por valor visual dividido por esforço. Custo de GPU estimado para a Alta numa RX 580.

| # | O quê | Por quê | Custo | Esforço | Estado |
|---|---|---|---|---|---|
| V1 | **Luz de diorama**: sol em contraluz lateral (105° da câmera, do lado em que o tema já o punha), um pouco mais baixo, luz direta ×1,7 e céu ×0,8, só de dia e na hora dourada | Volume nas encostas, sombras visíveis caindo para a câmera, telhados e copas acesos na borda | zero | baixo | **padrão** (rodada 3); `?luz=base` volta à luz antiga |
| V2 | **Conferência em cinza** (`?valor`) | Ferramenta para a regra 1; olhar cada tema em cinza antes de mexer em cor | zero (só depuração) | baixo | **neste PR** |
| V3 | Hora dourada de verdade: sol quente a 32°, céu frio, menos bruma, luz direta ×2 | O momento "uau" que as capturas e o vídeo mostram; luz quente e sombra fria | zero | baixo | **rodada 2, no mesmo `?luz=diorama`** |
| V4 | Lajes das casas vazias mais leves: contorno fino e preenchimento fraco, mais fortes só perto do fantasma | Tira o maior bloco de ruído da tela sem perder onde jogar | zero | baixo | **em andamento na D57** (`dorf/d57-legibilidade`); não mexi para não colidir |
| V5 | Nuvens fora da ilha no zoom de jogo | As manchas brancas sobre a ilha | negativo | baixo | **já existe**: `clouds.ts` abre a nuvem onde o olhar chega a uma peça (mapa do chão). As manchas das capturas estão sobre o mar, como deve ser |
| V6 | Sombra pintada: a parte em sombra do `LitMaterial` puxa para a cor do céu do tema | Sombra viva em vez de cinza; é o "local color" da Season | ~0 | médio | **em parte já existe**: a `grade` de `post.ts` já puxa as sombras para o tom oposto ao sol (`P.shade`), e com a luz de diorama o céu frio da hora dourada faz o resto. Falta só por material, se ainda fizer falta depois do V1 |
| V7 | Chão da vila: calçamento em fiadas no peso de vila do material do chão | Textura de pedra onde o olho fica | ~0,1 ms | médio | **protótipo da rodada 2** (`?calcada`). Ganho modesto: o cinza do centro vem mais da cor do chão de vila do tema (Holanda `#a89a86`) que da textura; o próximo passo é a cor, tema a tema, e a Holanda está com o Astra |
| V8 | Oclusão de beiral e quinas nos kits (cor por vértice, sem atributo novo) | As casas ganham a sombra sob o telhado mesmo na Média e na Baixa | zero | médio | depois |
| V9 | LUT procedural por tema e hora (`lut3D`, 32³ gerado em código) no lugar de parte da `grade` | Permite separar tons (sombra fria, realce quente) e segurar a saturação dos verdes por tema | ~0,1 ms | médio | depois |
| V10 | Noite com foco: janelas um pouco mais quentes e `anamorphic` leve nos lampiões na Alta e no Ultra | A noite vira cartão-postal sem luz nova | ~0 | baixo | **rodada 4**: janelas, lampiões e halo 1,5×, halo na Alta, céu da noite a 85%, luar na borda das casas e serras (`NIGHT_FOCUS`). O `anamorphic` ficou de fora |
| V11 | Retorno da jogada: as bordas que encaixaram acendem uma linha de luz por um instante, com o som afinado pela quantidade de encaixes | O jogo já tem queda, achatamento e onda; falta o "isso encaixou" | ~0 | médio | depois |
| V12 | Luz de diorama como dado do tema (`Theme.diorama` já existe para o Inverno) e como padrão, depois do OK do Roger | Cada tema com o próprio contraste | zero | baixo | **feito na rodada 3**: `Theme.diorama` no Egito (1,45) e no Inverno (1,15); vale até o OK do Roger no PR |

**Não fazer** (a pesquisa achou, mas não cabe): grama em lâminas ou em camadas (estoura o orçamento de triângulos), motion blur (jogo calmo, câmera lenta), SSGI fora do Cinema (3 a 6 ms numa RX 580), luz em cluster (os lampiões já são emissivos), bibliotecas só de WebGL, auto-exposição (a luz por hora já é escrita à mão; a exposição automática "respiraria").

## 7. O protótipo deste PR

- Luz de diorama (padrão desde a rodada 3; `?luz=base` e `#luz=base` voltam à antiga): `LUZ` e `luzSky` em `src/render/world.ts`. O sol vai para 105° da câmera inicial, do lado em que o tema já o punha; tema que já tem o sol mais para trás (Inverno, Chamonix) fica com o dele. A elevação desce 6° (mínimo 32°). A luz direta multiplica por 1,7 e o céu por 0,8; a bruma, as nuvens e o céu da IBL ficam como estavam (`Sky.key` só multiplica a luz direta e a luz rebatida do chão). O Inverno usa 1,15 e 0,85 e o Egito 1,45 (`Theme.diorama`), porque a neve e a areia estouravam. Só dia e hora dourada; noite, amanhecer e entardecer não mudam.
- Hora dourada (rodada 2, `LuzSpec.gold`): sol a 32°, puxando 50% para `#ffb05a`; céu puxando 50% para `#8ea9d8`; bruma a 35%; luz direta ×2 (a força do tema vale na mesma proporção). Uma versão com o sol a 14° a 19° escurecia o topo das peças: o sol rasante só acende as laterais.
- `?calcada` (e `#calcada`, rodada 2): calçamento da vila (`U.pave` no material do chão), pedras de ~0,07 em fiadas desencontradas, com rejunte e tom por pedra, em manchas largas e só de perto. A 1ª versão (pedras de 0,1 e rejunte escuro) lia como piso de azulejo.
- `?valor` (e `#valor`): a imagem em cinza, no fim da gradação (`P.valor` em `post.ts`). Não vale na Baixa, que não tem pós.
- `window.__luz({ turn, elev, key, fill })` e `window.__luzPreset(nome, ajuste?)`: ganchos para testar números sem recompilar.
- Rodada 3: a luz de diorama virou o padrão (`World.luzPreset = 'diorama'`); `?luz=base` (e `#luz=base`) volta à luz de antes, para comparar. Nenhuma regra, pontuação ou replay muda.

Capturas de antes e depois nesta pasta (JPG). Ver `RELATORIO.md`.

## 8. Revisão crítica (rodada 3)

Pranchas dos 7 temas em dia, hora dourada e noite (a noite ainda antes do V10), com a luz nova, mais a hora dourada antiga ao lado (`*-dourada-base`). Semente 11, 45 peças, Alta.

- **Hora dourada:** é onde a luz nova mais ganha. Brasil e Guanabara acendem as encostas em laranja com a sombra fria; Chamonix sai do bege lavado e ganha volume nas matas; o Oriente ganha pouco calor (o céu e a gradação do tema são frios), mas já tem mais relevo que antes.
- **Dia:** volume nas encostas e sombras das casas à vista em todos os temas. Dois exageros, corrigidos por tema: o **Egito** estourava a areia (1,9% de pixels saturados na ilha, contra 0,1% antes) e passou a luz direta de 1,7 para 1,45 (0,8%, com o volume mantido); o **Inverno**, que já tinha o sol atrás, espalhava o brilho do sol por meio mar e passou de 1,3 para 1,15 (o brilho diminui, mas segue forte: a luz antiga já o tinha).
- **Noite:** a luz nova não muda a noite. A revisão confirma o diagnóstico: Oriente e Chamonix ficam num cinza-azulado plano, e as janelas acesas são o único foco. É o V10 (janelas mais quentes, `anamorphic` leve nos lampiões), o próximo passo de maior valor.
- **Fica para depois:** Chamonix tem telhados escuros que se confundem com a mata (já apontado pelo Astra); o Brasil fica bem saturado no amarelo da hora dourada, bonito, mas no limite.

## 9. Noite com foco (rodada 4, V10)

O pedido: a noite com as janelas acesas como foco, e o caso que o Astra registrou em Chamonix (telhados escuros que somem na mata). Tudo entra no preset de diorama (`LuzSpec.night`, números em `NIGHT_FOCUS`, `nightLight.ts`), então `?luz=base` também volta à noite de antes. Prancha `noite-antes-depois.jpg` (Chamonix de perto, Oriente, Inverno e Holanda).

- **Janelas, lampiões e halo** acendem 1,5× (`U.glow` por cima da cor do tema). O **halo** (a mancha larga de luz quente em volta das casas, lida do mapa do chão num mip grosso) só existia no Ultra; agora vale 2 na Alta, na Média e na Baixa, sem passe nem amostra a mais (a leitura já estava no material). É o que mais aparece de longe: a vila vira um ninho de luz morna, sobretudo no Inverno e na Holanda.
- **Céu da noite** a 85% (`hemi`). O teste de legibilidade passou a aplicar o mesmo fator; o Inverno fica em ΔE 2,4 entre terrenos à noite, logo acima do piso de 2,3, então não dá para baixar mais sem mexer no luar.
- **Luar nos telhados** (`U.moonRim` no `rimSun` dos kits e das serras): a borda pega luar e as águas de telhado viradas para a lua ganham um prata leve (metade da cor da casa, metade cinza). A 1ª versão, só a borda, mal aparecia; a 2ª, com o prata, separa o telhado de ardósia de Chamonix dos pinheiros na distância média.
- **O que segue plano:** de longe a noite ainda é de pouco contraste (desvio do valor ~22 de 255 antes e depois). O maior bloco claro é a laje das casas vazias, que clareia para o luar à noite: é assunto da D57 (legibilidade), não mexi. O resto do ganho de contraste viria de uma LUT por hora (V9).

## 10. Limites desta rodada

Sem GPU real (só SwiftShader WebGL2): o brilho do sol no mar com o sol atrás pode ficar mais forte numa GPU com TRAA, e o custo real não foi medido (a mudança de luz não acrescenta passe nem amostra). Não conferi o modo foto, o vídeo, nem o Relevo e a Terra contínua com a luz nova.
