# A7 · Marcos das nove paisagens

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
