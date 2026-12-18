# A7 · Guia para integrar a segunda coleção

Roger aprovou o desenho dos dez marcos. Conforme a [divisão de trabalho](../../03-NOVA-DIVISAO.md), o Astra entrega as fontes do Blender e as pranchas. Cabe ao Claude converter para TypeScript e integrar ao jogo. Comece da `main` atualizada e aproveite o caminho da [primeira coleção](RELATORIO.md), PR #259. As duas coleções cobrem os 17 tipos de marco das nove paisagens ativas na base `e8b6d6d`. Centros de era, maravilhas e construções de interação usam outros kits.

## 1. Reproduzir o desenho

Na raiz do repositório, com Blender 5.2.2, execute o [gerador](../../../../../scripts/blender/paisagens.py) em segundo plano.

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/blender/paisagens.py
```

Em `.cache/paisagens-a7/` ficam `Paisagens.blend`, `medidas.json` e os pares `<kit>.glb` e `<kit>-far.glb`. A primeira coleção continua em `.cache/marcos-a7/`. Os 20 GLB regenerados tiveram os mesmos SHA-256 das versões aprovadas. Mantenha os binários fora do Git. Registre no gerado a origem autoral, a revisão e os hashes. Evite aplicar automaticamente o rótulo CC0 dos acervos externos.

Compare [dia](colecao-2-dia.jpg), [noite](colecao-2-noite.jpg), [verso](colecao-2-verso.jpg) e as duas pranchas com referência de escala ([1–5](colecao-2-comparacao-1.jpg) e [6–10](colecao-2-comparacao-2.jpg)). A iluminação é de estúdio. A base hexagonal, o caminho, as pedras do pedestal e a casa de referência ficam fora da exportação. O cipreste do pombal faz parte do conjunto.

## 2. Começar pelo Egito e conferir as proporções

A altura é a razão entre o marco no estudo e o teto da casa A6 mais alta do tema, considerando todas as eras. Os pares mostram perto / longe. A última coluna dá a medida horizontal para o parâmetro `size` do conversor em `e8b6d6d`, arredondada para conferência.

| Tema | Kit | Altura relativa | Triângulos | size |
|---|---|---:|---:|---:|
| egito | pilone | 1,78 | 2.884 / 460 | 0,32257 / 0,32257 |
| egito | capela | 1,62 | 1.402 / 278 | 0,31933 / 0,31444 |
| brasil | matriz | 1,78 | 5.846 / 494 | 0,34635 / 0,34099 |
| brasil | ermida | 1,62 | 2.622 / 306 | 0,33522 / 0,32975 |
| chamonix | bulbo | 1,79 | 3.966 / 298 | 0,39851 / 0,37847 |
| chamonix | campanile | 1,66 | 3.796 / 328 | 0,31643 / 0,31643 |
| oriental | gojunoto | 1,91 | 5.344 / 400 | 0,27424 / 0,27424 |
| oriental | jinja | 1,62 | 2.202 / 414 | 0,30425 / 0,30173 |
| provenca | pigeonnier | 1,61 | 2.050 / 188 | 0,34802 / 0,34200 |
| novainglaterra | schoolhouse | 1,61 | 1.694 / 432 | 0,36464 / 0,35865 |

- Os GLB já estão em unidades finais de mundo, com Y para cima, frente em +Z e pé em Y = 0. Use `turn: 0`. Para voltar ao espaço do kit, divida os três eixos pela escala de referência `s = 1.25 * (theme.landmarkScale ?? 1)`, de 2,125 no Egito e 1,875 nos outros cinco temas. Se usar `scripts/modelos.mjs`, calcule `size = max(ΔX, ΔZ) / s` por arquivo, sem arredondar. Reconfira esses fatores se a base mudar.
- Preserve a origem comum das duas malhas. Recentrar cada caixa separadamente desloca o marco na troca de distância. Importe o par explícito, desativando a geração da malha distante por células para esses kits.
- Meça a ocupação da base e atualize `MARK_SPAN`. Recalibre `scale` e `lift` de `src/render/villageMark.ts` com as dimensões convertidas. Aplique apenas uma vez cada fator de vila e de crescimento. Confira a folga para casas, água e vias, inclusive em encostas.
- Mantenha o centro da vila dominante. Compare o pombal com a românica e a escola com a casa de reunião da primeira coleção. Confira os secundários com as casas da Paisagem viva já crescidas e durante a mudança de era.

## 3. Preservar materiais e controlar o custo

1. Comece com as cores originais. O JSON registra a primária sugerida e códigos sRGB sem cerquilha. Use correspondência exata para a primária e para a janela `janela_ffcc70` (`#ffcc70`). O critério de distância RGB menor que 40 do conversor também acenderia a areia `#e6bd80` da capela egípcia nas duas distâncias. Confira a janela com `glow` e `U.night`, a pedra sem emissão e as bandeiras do pilone vistas de trás.
2. Meça primeiro o par egípcio no formato da coleção I. O empacotamento de 16 bits de `scripts/modelos.mjs` aplicado sem simplificação aos dez pares deu **572,7 KB em Base64**, dos quais 55,8 KB são das malhas distantes. O gzip das cadeias concatenadas deu **253,1 KB**. São estimativas isoladas em KB decimais. O acréscimo real depende do código substituído e da compressão do HTML inteiro.
3. Na base, o teste local mediu **2.658,3 / 2.880 KB** de HTML e **884,5 / 930 KB** comprimidos. Se reaproveitar o piloto, verifique também os limites de 800 triângulos por padrão no conversor e 9.500 triângulos e 165 KB em `tests/modelos.ts`. Preserve os tetos. Compartilhe geometria repetida ou represente os detalhes por código quando necessário. Conserve a silhueta e compare qualquer simplificação com as pranchas.
4. Integre em lotes pela chave do kit, com o tema como dado. Preserve opções padrão, regras, pontuação e replay. O primeiro lote deve provar a conversão antes de expandir aos outros oito marcos.

## 4. Aceite de cada lote

- Compare antes e depois com semente, câmera, qualidade e hora fixas. Registre frente, verso, silhueta, noite e transição de distância. Confira no tabuleiro a escala junto das casas e o apoio no terreno.
- Confira prévia, queda, peça assentada, desfazer e reconstrução. Teste as variantes de vila aplicáveis. Procure saltos de posição, telhados enterrados e cores que acendem indevidamente.
- Rode `npm run check`, `npm run smoke` em WebGPU e WebGL2 e `npm run scene`. Compare o tamanho final e o custo com `RUNS=300:high node scripts/stress.mjs` na mesma cena antes e depois. Registre chamadas de desenho, triângulos e qualquer variação acima de 10%. Meça FPS apenas em GPU real.
