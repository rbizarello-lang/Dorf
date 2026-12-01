# Piloto de modelos prontos (`?modelos`)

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

## Como refazer

```bash
node scripts/modelos.mjs kenney=<pasta 3d do Kenney> quaternius=<pasta dos .glb> fazenda=<pasta OBJ do Farm Buildings>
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
