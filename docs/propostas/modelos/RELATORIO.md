# Piloto de modelos prontos (`?modelos`)

> **Piloto desligado em 21/12/2026, por decisão do Roger:** o estilo esculpido (kits desenhados em código) tomou o lugar dos modelos prontos, e o código, o catálogo CC0 (Kenney, Quaternius e KayKit), o script de conversão e o teste saíram do repositório. Este relatório fica como histórico. Para reaver: o squash do #152 (`37fb9ce`) e o #154 (`0160a32`) na história da `main`.

Dezembro de 2026. O Roger pediu uma busca de acervos de objetos 3D que pudessem entrar no jogo e escolheu fazer um piloto pequeno. Depois indicou três pacotes do Quaternius (Ultimate Nature, Farm Buildings e Ships). Este piloto converte 16 modelos desses pacotes e do Kenney, liga-os ao jogo atrás de uma chave e mede o que custam.

**O jogo padrão não muda.** Os modelos só aparecem com `?modelos` (ou `#modelos` na prévia publicada). A decisão de usar modelos prontos de verdade continua sendo do Roger.

## Como ver

- Jogo com os modelos: acrescente `?modelos` ao endereço (na prévia publicada, `#modelos`).
- Os 16 lado a lado: `?modelos&gallery=modelo:`. As versões leves de longe: `?modelos&gallery=longe:`.

![Os 16 modelos na galeria](galeria.jpg)

Atrás: árvore comum, salgueiro, pinheiro e silo. Depois: celeiro, veleiro, galinheiro e poço. Depois: bote, barraca, tronco e pedra. Na frente: toco, fogueira, placa e porco. (O aldeão e a ovelha soltos são do jogo.)

## O que entrou

| Modelo | Acervo | Onde aparece | Triângulos | De longe |
|---|---|---|---|---|
| veleiro | Quaternius, Ships | barco que viaja pelo rio (a vela pega a cor de vela do tema) | 1.020 | o mesmo |
| bote | Quaternius, Ships | bote ancorado no cais de pesca (o casco pega a cor do tema) | 172 | o mesmo |
| celeiro | Quaternius, Farm Buildings | celeiro das plantações crescidas (Paisagem viva) | 1.619 (de 2.910) | 520 |
| poço | Quaternius, Farm Buildings | poço das praças de vila | 961 (de 2.868) | 378 |
| silo | Quaternius, Farm Buildings | silo junto à ferrovia | 298 (de 1.592) | 88 |
| galinheiro | Quaternius, Farm Buildings | enfeite do prado | 623 (de 948) | 252 |
| árvore | Quaternius, Ultimate Nature | exemplar solto no prado | 471 (de 2.888) | 159 |
| salgueiro | Quaternius, Ultimate Nature | exemplar solto no prado | 539 (de 1.044) | 161 |
| tronco | Quaternius, Ultimate Nature | enfeite do prado | 464 | 37 |
| toco | Quaternius, Ultimate Nature | enfeite do prado | 232 | o mesmo |
| pedra | Quaternius, Ultimate Nature | enfeite do prado | 88 | o mesmo |
| barraca | Kenney, Survival Kit | enfeite do prado (a lona pega a cor da instância) | 148 | o mesmo |
| fogueira | Kenney, Survival Kit | enfeite do prado | 305 | o mesmo |
| placa | Kenney, Survival Kit | enfeite do prado | 44 | o mesmo |
| pinheiro | Kenney, Nature Kit | enfeite do prado (a copa pega um verde do jogo) | 134 | o mesmo |
| porco | Kenney, Cube Pets | bicho que passeia no prado | 424 | o mesmo |

Todos os acervos são CC0 (domínio público, sem crédito obrigatório) e feitos à mão. Os arquivos de origem não estão no repositório: `src/render/kits/modelos.data.ts` guarda o nome e o sha256 de cada um.

## No tabuleiro

A mesma ilha da Holanda (26 peças, semente 3), sem e com a chave:

![Holanda sem os modelos](holanda-antes.jpg)
![Holanda com os modelos](holanda-depois.jpg)

O celeiro e o silo num campo do Brasil (à esquerda o desenho do jogo, à direita o modelo):

![Celeiro e silo, antes e depois](campo.jpg)

## Quanto pesa

Mapa de 300 peças (Holanda, semente 42), Alta, zoom aberto, desenho por software. FPS por software não vale; valem as contagens.

| | Sem modelos | Com modelos | Diferença |
|---|---|---|---|
| Draw calls | 117 | 127 | +10 (8,5%) |
| Triângulos desenhados | 1.218.831 | 1.274.699 | +4,6% |
| Idem com a Paisagem viva ligada | 1.383.988 | 1.478.469 | +6,8% |
| Arquivo do jogo (`dist/index.html`) | 1.767 KB | 1.906 KB | +139 KB (7,9%) |
| Idem comprimido (gzip) | 542 KB | 610 KB | +68 KB |

- **A primeira medida passou do limite.** Sem versão leve de longe eram +9,0% de triângulos, e +17,3% com a Paisagem viva: 85 celeiros de 1.619 triângulos (137 mil) e 63 poços de 961 (60 mil). Com a versão leve de longe, que o jogo já usa nas árvores, os celeiros caem para 44 mil e os poços para 24 mil, e o total fica dentro da regra dos 10%.
- **De perto o modelo cheio volta.** Com a câmera perto entram menos peças na tela, mas isso não foi medido em GPU de verdade.
- **O arquivo cresce para todo mundo.** Os 139 KB viajam dentro do arquivo único mesmo com a chave desligada. É o custo de manter o piloto na `main`.
- **Um draw call por modelo novo** onde ele aparece (10 neste mapa).

## O que o piloto mostrou

1. **Funciona sem mexer na arquitetura.** O modelo convertido é um kit como os outros: mesma sombra, neve, luz da noite, lotes e limite de buffers. O tema continua sendo só dado.
2. **Kenney cabe direto.** Os modelos do Kenney têm de 44 a 424 triângulos, a faixa dos kits do jogo (mediana 100, máximo 768). As árvores do Nature Kit têm de 50 a 134 triângulos e caberiam até em matas inteiras, mas a cor de origem é um verde-azulado que precisa ser trocada pela do tema (feito no pinheiro).
3. **Quaternius pede dieta.** Os modelos vêm com 1 a 4 mil triângulos, de 10 a 25 vezes os do jogo. A simplificação por grade do conversor resolve o silo, o poço e as árvores. No celeiro ela só chega a 1.619 sem estragar as portas; abaixo disso as ferragens em X se desmancham. Uma simplificação melhor (por colapso de arestas) é o próximo passo se a fazenda for adiante.
4. **Árvore do Ultimate Nature só como exemplar.** Uma mata do jogo tem milhares de árvores de 25 a 120 triângulos. As do pacote têm de 1.000 a 3.000.
5. **Bichos animados ficam de fora.** Os bichos do Quaternius têm esqueleto e uns 2 mil triângulos. O jogo desenha bichos rígidos em lotes; o porco do Kenney entra parado e anda como os outros.
6. **O estilo conversa, com ressalvas.** O celeiro vermelho, o silo, o poço e os barcos leem bem ao lado das casas do jogo. O porco em cubos destoa dos bichos do jogo. As copas escuras das árvores do Quaternius pesam ao lado das copas claras do jogo.

## Enfeites de vila (segunda leva, 1º de dezembro)

Depois do piloto, o Roger pediu que as frentes se alinhassem: esta cuida do catálogo e da conversão, e a frente dos detalhes vivos decide onde cada enfeite aparece. Ela pediu doze enfeites de vila. Dez existem nos acervos CC0 e entraram no catálogo; a colmeia e a mesa com bancos não existem em nenhum dos três e ficam para o desenho em código.

![Os dez enfeites na galeria, de dia e à noite](enfeites.jpg)

Na frente da galeria: lampião, escada, carroça, fonte, carrinho de mão, banco, canoa, caixote, cogumelos e balde. À noite a chama do lampião acende, como as janelas das casas.

| Modelo | Acervo | Triângulos | Tamanho no plano | Observação |
|---|---|---|---|---|
| lampião | Kenney, Holiday Kit | 172 | 0,016 | a chama acende à noite |
| escada | KayKit, Medieval Hexagon | 84 | 0,024 | inclinada 12°, para encostar numa parede |
| carroça | Kenney, Fantasy Town | 229 (de 597) | 0,07 | parada, sem animal |
| fonte | Kenney, Fantasy Town | 274 (de 1.002) | 0,07 | redonda, com água |
| carrinho de mão | KayKit, Medieval Hexagon | 162 (de 396) | 0,04 | |
| banco | Kenney, Holiday Kit | 160 | 0,045 | |
| canoa | Kenney, Nature Kit | 194 | 0,08 | o casco pega a cor da instância |
| caixote | Kenney, Survival Kit | 116 | 0,03 | |
| cogumelos | Kenney, Nature Kit | 144 | 0,025 | o chapéu pega a cor da instância |
| balde | Kenney, Survival Kit | 60 | 0,018 | |

- **O jogo não muda, nem com a chave.** Os dez só aparecem na galeria (`?modelos&gallery=modelo:`). Quem os espalha nas vilas é a frente dos detalhes vivos, no PR dela.
- **Custo:** o arquivo do jogo sobe de 1.908 KB para 1.934 KB (+26 KB; comprimido, +12 KB). Nenhum triângulo e nenhum draw call a mais enquanto ninguém os usa. O teto de dados do catálogo em `tests/modelos.ts` subiu de 150 para 165 KB.
- **Acervo novo:** o KayKit Medieval Hexagon Pack (CC0), do repositório oficial `KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0`. O conversor passou a ler `.gltf` com o `.bin` ao lado.
- **Conversor:** `glow` marca as cores que acendem à noite e `tilt` inclina o modelo antes de assentá-lo.
- **Também servem de enfeite, do piloto:** o bote (172 triângulos) como barco em terra e o galinheiro na versão leve (`modeloGeometry('galinheiro', undefined, true)`, 252 triângulos).
- **Conferido:** `npm run check` passou e a galeria foi olhada de dia e à noite em WebGL2. Não conferido: GPU de verdade.

## Como refazer

```bash
node scripts/modelos.mjs kenney=<pasta 3d do Kenney> quaternius=<pasta dos .glb> fazenda=<pasta OBJ do Farm Buildings> kaykit=<pasta Assets/gltf do Medieval Hexagon Pack>
node scripts/modelos.mjs ... --cores   # só lista triângulos, tamanho e cores
```

A lista `MODELOS` do script diz o arquivo, o tamanho, o giro, a cor primária e a simplificação de cada modelo. O site do Quaternius e o do Kenney não abrem no ambiente de nuvem do agente; os arquivos vieram de espelhos no GitHub que trazem a licença CC0 (`shorepine/kenney`, `trebeljahr/quaternius-showcase` e, para o Farm Buildings em `.obj`, `eldinor/ForBJS`, conferido contra o `.mtl` do espelho com licença `beep2bleep/FreeAssetsByKenneyNLandQuaternius`).

## Decisões que ficam com o Roger

- **Seguir, parar ou ficar no piloto.** Se seguir, quais modelos passam a valer sem a chave e em quais temas (o celeiro vermelho combina com a Holanda e com Chamonix, menos com o Egito).
- **A ideia de um modo próprio de fazenda** com o Farm Buildings Pack (13 construções: celeiros, silos, moinhos, caixa-d'água, cercas). Não foi começada; pede uma frente própria de regras.
- **Dieta do celeiro.** Vale escrever a simplificação por colapso de arestas antes de trazer mais construções da fazenda.

## Conferido

- `npm run check` (typecheck, testes e build) passou. `tests/modelos.ts` confere o binário de cada modelo contra uma leitura escrita no teste, o formato de kit, os tetos de peso e que nenhum tema tem modelo sem a chave.
- `npm run smoke` ganhou os casos `modelos` (pelo hash, WebGPU) e `modelos-webgl` (Alta com a Paisagem viva). No contêiner do agente o `modelos-webgl` passou (13 peças, 75 draw calls, console limpo) e o `modelos` falhou com "Instance dropped in popErrorScope", o mesmo erro que o WebGPU por software dá ali em qualquer caso, também na `main`; quem o confere é a CI.
- A chave pelo hash (`#modelos`) foi conferida à mão em WebGL2: com ela os lotes `modelo:` aparecem, sem ela nenhum, console limpo nos dois.
- Não conferido: GPU de verdade e o caminho WebGPU fora da CI.
