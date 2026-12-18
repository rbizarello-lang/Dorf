# A7 · Marcos das nove paisagens

## Compactação das malhas montadas (Astra, após o #262)

O jogo mantém as receitas do Claude e os dois desenhos de cada marco. A versão de longe reaproveita o raio e a altura de referência da de perto. No cálculo das faces, três índices ordenados formam uma chave numérica. O arquivo gerado usa um símbolo para cada uma das cinco triangulações mais frequentes dos quadriláteros.

Na malha final, os cantos da mesma posição só compartilham índice se coincidirem a cor, a emissão e a normal plana, inclusive o sinal do zero. Isso preserva as quinas e os limites das janelas. A orientação da face é calculada antes de criar o índice. O relatório de lotes conta os índices para continuar mostrando o número de triângulos desenhados.

| Medida local em relação a `ca62b7e` | Antes | Depois |
|---|---:|---:|
| Triângulos nas 34 malhas | 57.678 | 57.678 |
| Vértices armazenados | 173.034 | 142.309 |
| Atributos e índices das 34 malhas | 7.613.496 bytes | 6.607.664 bytes |
| Tabela gerada em TypeScript (LF) | 10.986 bytes | 4.946 bytes |
| HTML | 2.679.460 bytes | 2.673.998 bytes |
| HTML com gzip padrão do Node | 892.954 bytes | 893.220 bytes |

Os 13,2% de economia medem a soma dos dados das malhas. Uma partida carrega apenas os marcos do tema. Por par, a economia vai de 9,2% na escola a 18,9% no campanário. O gzip já comprimia as repetições e o código adicional custa 266 bytes no pacote comprimido. Os limites do projeto permanecem iguais.

### Como conferir

- Rode `node scripts/marcos.mjs despeja` com Blender 5.2.2 e depois `node scripts/marcos.mjs confere`. As 34 versões passaram. Uma segunda execução de `grava` produziu o mesmo arquivo. O verificador passou a invocar o Rolldown local pelo Node para funcionar também no Windows.
- Rode `npm test -- marcos`. O teste expande os índices e compara posições, normais, cores e emissão com a montagem sem índice, inclusive quando a versão de longe vem primeiro. Na comparação local com o #262, os SHA-256 dos cinco atributos expandidos, incluindo o fator de cor da instância, coincidiram em 34 de 34 casos.
- Em Chrome isolado na RTX 3060, use `?seed=11&auto=60&quality=high&nativa=1&timescale=0.01` em 3840 × 2160. No primeiro miolo da vila, alterne `window.__goto(1,-2,4.5)` e `window.__goto(1,-2,26)`, depois volte. Compare Egito de dia e Brasil à noite em WebGPU, Oriente de dia e Holanda à noite em WebGL2. Em todos os oito pares de capturas locais, câmera, luz, chamadas de desenho e triângulos dos marcos coincidiram. Os elementos animados seguem em movimento.

### Para o Claude

Mantenha a triangulação dos dois níveis e o cálculo das normais antes da indexação. Ao alterar um desenho, regenere a tabela com `node scripts/marcos.mjs grava` após o despejo, confira e rode o teste dos marcos. Para contar triângulos, use `(geo.index?.count ?? geo.attributes.position.count) / 3`. Escala, posição, regras da vila e animação das pás continuam como no #262.

## Integração no jogo (Claude, 18/12)

Os 17 marcos das duas coleções estão no jogo, com as mesmas chaves de kit da A6 (`stave`, `kerk`, `stellingmolen`, `romanica`, `meetinghouse`, `kilise`, `bizantina`, `pilone`, `capela`, `matriz`, `ermida`, `bulbo`, `campanile`, `gojunoto`, `jinja`, `pigeonnier`, `schoolhouse`), ligados por padrão: as formas são as que o Roger aprovou nas pranchas.

- **Compactação:** em vez de embutir os vértices (~250 a 400 KB comprimidos para as 34 malhas), os geradores do Blender (`scripts/blender/marcos.py` e `paisagens.py`) foram portados linha a linha para TypeScript (`src/render/kits/marcos*.ts`). O jogo monta cada malha ao aplicar o tema, ~10 ms por malha. O pacote cresceu ~7 KB comprimidos (884,4 → 891,7 KB, teto 930) e o código dos 16 marcos antigos saiu (~75 KB sem comprimir).
- **Fidelidade:** `scripts/marcos.mjs` roda os geradores no Blender 5.2.2 (o pacote `bpy` do PyPI serve) e compara as 34 malhas do jogo com as do Blender: os vértices (até 2 × 10⁻⁶), as faces, as cores, o número de triângulos e a diagonal de cada polígono torto saem iguais. Onde o Blender triangula de um jeito que a orelha não reproduz (quadriláteros tortos dos beirais do pagode e das chaminés da Capadócia, polígonos com faces duplicadas que o `validate` corta) os triângulos dele vão em `marcos.data.ts` (11 KB, gerado).
- **Escala:** a altura sai da casa mais alta de cada tema (1,61 a 1,91 vezes, a razão do ateliê), então o `villageMark` acha escala 1 e `lift` 1 em todos os temas: os quatro marcos esticados da A6 deixaram de esticar. A pegada (`MARK_SPAN`) é a do corpo medido, dentro do raio 0,42. O moinho usa as pás do jogo na escala do ateliê (`marcoSails`, o cubo a 1,03 de altura no mundo).
- **Miolo e adro:** o centro de cada tema é o do ateliê. Na Capadócia a igreja escavada (`kilise`) e a de cúpula (`bizantina`) saíram da mesma altura e a regra da A6 (o mais alto) pegava a de cúpula; o campo novo `Theme.coreMark` fixa a escavada. Como os marcos novos ocupam a reserva inteira, uma casa vizinha chegou a tapar a porta da matriz do Brasil: o marco do miolo reserva agora um disco à frente da fachada (o adro, onde fica a fogueira).
- **Custo** (smoke, grupo `orcamento`, WebGL2 por software): 61 peças na Alta, 306,3 → 300,4 mil triângulos (−1,9%), 156 draw calls e 59 programas iguais; 300 peças na Alta 1,47 milhão de triângulos, 185 draw calls; de perto 3,23 milhões; Baixa 0,94 milhão. Memória JS do caso de 61 peças: 76 → 78 MB nas duas rodadas (76,8 → 77,8 MB depois de forçar a coleta: o código dos geradores; as malhas ficam fora do heap); o teto subiu de 78 para 80.
- **Pranchas no jogo** (Alta, semente 11, 60 peças, câmera no miolo, antes à esquerda): [jogo-1](jogo-1.jpg) Holanda, Egito, Oriente; [jogo-2](jogo-2.jpg) Brasil, Inverno, Alpes; [jogo-3](jogo-3.jpg) Provença, Nova Inglaterra, Capadócia.
- **Falta:** a medida na RTX 3060 e a olhada em 4K no jogo publicado depois do merge (D5), a troca perto/longe e a noite na placa.
- **Testes:** `tests/marcos.ts` confere triângulos de perto e de longe, pé no chão, raio, razão de altura, cor de janela acesa, a mesma unidade de perto e de longe e o cubo das pás.


## Coleção II · Dez marcos

O [guia de integração para o Claude](INTEGRACAO-CLAUDE.md) reúne a fonte do Blender, as medidas e as pranchas de dia, noite, verso e comparação de escala.
São oito marcos do Egito, Brasil, Alpes e Terraços do Oriente, mais o pombal da Provença e a escola da Nova Inglaterra.

## Coleção I · Sete marcos em cinco paisagens

O estudo aprovado reúne cinco centros de vila e dois marcos temáticos, com versões de perto e de longe.
A [fonte do Blender](../../../../../scripts/blender/marcos.py) preserva as formas do ateliê e recria as 14 malhas sem depender do comparador.
As pranchas comparam a geometria de `aefa179` e a proposta na mesma luz de estúdio, em WebGL2 na RTX 3060.
A conversão para TypeScript e a entrada no tabuleiro ficam na etapa seguinte, conforme a [divisão da A7](../../03-NOVA-DIVISAO.md).

## Reprodução

Na raiz do projeto, com o Blender 5.2.2 disponível, execute

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/blender/marcos.py
```

A pasta local `.cache/marcos-a7/` recebe a cena `Marcos.blend`, os pares `<kit>.glb` e `<kit>-far.glb` e o arquivo `medidas.json` com alturas, raios, cores e SHA-256. A execução recria os arquivos de saída. Na cena, esconda a coleção Perto antes de mostrar Longe. Os GLBs individuais têm origem no chão, Y para cima e frente em +Z.

| Paisagem | Kit | Uso em A6 | Triângulos perto | Triângulos longe |
|---|---|---|---:|---:|
| Inverno Nórdico | `stave` | Centro | 2.954 | 298 |
| Holanda Dourada | `kerk` | Centro | 3.442 | 454 |
| Holanda Dourada | `stellingmolen` | Moinho, sem as pás | 1.976 | 424 |
| Provença | `romanica` | Centro | 2.794 | 470 |
| Nova Inglaterra | `meetinghouse` | Centro | 2.774 | 432 |
| Capadócia | `kilise` | Centro | 2.324 | 386 |
| Capadócia | `bizantina` | Igreja de cúpula | 3.074 | 472 |

A exportação verifica o pé no chão, a altura mínima de 1,6 vezes a casa, o raio máximo de 0,42 do corpo, a presença das cores e o orçamento de triângulos nas duas distâncias. No Blender 5.2.2, os 14 GLBs regenerados tiveram o mesmo SHA-256 dos originais aprovados.

## Cuidados para a integração

- As alturas já estão em unidades finais do mundo. Os seis edifícios sem rotor medem 1,72 vezes a casa mais alta possível de A6. Compense a escala do kit antes de aplicar os fatores de vila e de crescimento. Confira qual marco vence a escolha automática na Holanda e na Capadócia.
- O moinho reutiliza as pás do jogo. Com uma pá vertical chega a 1,71 vezes a casa, e o corpo sozinho mede 1,34. Em `rotor` ficam a altura do eixo, o avanço frontal e a escala uniforme das pás. O avanço antes da escala passou de 0,084 para 0,091 para dar espaço à galeria. Confira a área de giro entre vizinhas.
- `primary` e `glow` são cores sRGB sem cerquilha no JSON. O material de janela usa `#ffcc70`. As versões distantes foram desenhadas à parte. Compare com elas se usar a simplificação do conversor.
- Antes de ativar no jogo, verificar orçamento do HTML, altura, troca de detalhe, giro, noite e vizinhança em partida. O pedestal e a casa de referência das pranchas pertencem ao ateliê.

## Pranchas

![Inverno, torre e moinho da Holanda e capela da Provença](marcos-1.jpg)

![Nova Inglaterra e as duas igrejas da Capadócia](marcos-2.jpg)
