# Celular com a imagem do computador (`?celular=1`)

Pedido do Roger em 22/12/2026: versão para celular que preserve a qualidade gráfica, com o iPhone 16e como padrão de hardware. Esta é a primeira leva, atrás da chave `?celular=1` (ou `#celular=1`). **Ligar por padrão é decisão do Roger**; sem a chave nada muda.

## O que estava errado

| Achado | Causa |
|---|---|
| Imagem mole no iPhone | o Auto cai na Média com densidade 1,25: 487×1055 numa tela de 1170×2532, 17% dos pixels, ampliados pelo navegador |
| Queda à pior imagem no Modo Pouca Energia | o iOS limita o `requestAnimationFrame` a 30 qps (WebKit 215745) e o Auto lia isso como placa lenta: em uns 15 s, Baixa a 60% |
| Página derrubada no WebGPU antes do Safari 26.4 | lotes instanciados (WebKit 301627 e 302711) |
| Tela parada quando o sistema toma a placa de volta | só havia o cartão "Recarregar" |
| Foto em 4K no Cinema com supersamplagem | 5760 pixels de lado, memória demais para o aparelho |

## O que a chave faz

- **Imagem** (`World.resize`, `src/render/phone.ts`): a Alta desenha 1,1 milhão de pixels de cena e o TAAU que já existe para o 4K a leva aos pixels da tela. A Média, para onde o Auto pode descer, desenha até 0,66 milhão, e ele chega a ela com menos pixels que no último degrau da Alta. As formas de longe trocam nas distâncias de sempre, não nas da placa forte.
- **Auto** (`QualityControl`, `DynRes`, `CapProbe`): começa na Alta, tem degraus de 100%, 82% e 64%, sobe de volta uma vez só por sessão e para na Média. A Baixa continua no menu.
- **Modo Pouca Energia:** com quadros de 30 qps ou menos, a sonda deixa de desenhar por oito quadros antes de tirar resolução. Se eles continuam chegando a cada 33 ms, a meta vira 30 qps; se chegam a cada 16,7 ms, a placa é lenta e a resolução desce. Volta a 60 qps na primeira janela com média abaixo de 31 ms.
- **iOS:** WebGL2 no WebKit sem `WebTransport` (entrou no Safari 26.4, como as correções); a página recarrega sozinha depois de perder a placa, no máximo uma vez a cada dois minutos; foto do tamanho da tela e vídeo em 1080p, na Alta.

## Retorno do iPhone (23/12/2026)

O Roger jogou com a chave e mandou seis capturas, com dois pedidos: girar o mapa com os dedos e as cores e a luz do computador.

- **Cor e luz.** A mesma cena (semente 5, 16 peças, 390×699, WebGL2 por software) no perfil e no computador, brilho médio e saturação média (canal maior menos o menor) do miolo do mapa:

| | Celular | Computador, Ultra |
|---|---|---|
| Holanda, dia | 119,8 e 44,4 | 120,1 e 43,4 |
| Provença, entardecer | 120,6 e 21,9 | 120,7 e 22,0 |
| Provença, noite | 76,6 e 29,2 | 79,4 e 29,6 |

  De dia e no entardecer a imagem é a mesma. À noite faltavam as luzes em volta das casas, que só o Ultra tinha: são três números do material (`U.lamps`, `U.halo`, `U.bounce` em `skyDriver.ts`), sem custo por pixel, e o perfil agora usa os do Ultra. O entardecer lavado saía assim em todo aparelho; a luz dele foi refeita no PR 316 (`?poente=base` volta).
- **Dois dedos** (`src/ui/gesture.ts`, em toda tela de toque, com ou sem a chave). O giro pedia que os dedos torcessem sem o meio deles sair do lugar; com o polegar parado, que é como se torce, o gesto virava zoom ou inclinação. Agora os dedos andando juntos são o botão direito do mouse (de lado gira, na vertical inclina) e qualquer outro movimento prende o mapa aos dedos: aproxima, gira e arrasta de uma vez.
- **Interface no toque:** o cartão de missão não entra mais por baixo da pilha (o nome comprido quebra em duas linhas) e a dica de um botão não fica presa depois do toque.
- **Barras do Safari:** ficavam no rosa da tela de abertura. No perfil a página e o `theme-color` recebem a cor da borda do mapa a cada 4 s. O Safari 26 não documenta quando relê essa cor: falta conferir no aparelho.

## Medidas (WebGL2 por software, Holanda, semente 4, 46 peças, 390×664 com densidade 3)

| | Média de hoje | `?celular=1` |
|---|---|---|
| Quadro | 487×830 | 1170×1992 |
| Cena | 0,40 milhão de pixels | 1,1 milhão |
| Draw calls | 73 | 94 |
| Triângulos | 171 mil | 171 mil |

Com o `requestAnimationFrame` limitado a 30 qps no navegador de teste, 36 s de jogo: sem a chave, Baixa a 60% em 8 s; com ela, Alta a 100% o tempo todo. O caso `celular-webgl` do smoke confere o tamanho do quadro e da cena, a foto, a volta sozinha e o cartão na segunda perda.

## O que falta

- **Medir num iPhone 16e.** A estimativa é de 35 a 55 qps, com pouca confiança. Num aparelho: `https://rbizarello-lang.github.io/Dorf/?bench=classico&benchlevel=high&celular=1`, esperar a tabela, tocar em Copiar.
- Se a medida ficar abaixo de 45 qps, baixar `PHONE.scene` (1,1 milhão) antes de mexer em efeitos.
- O aplicativo instalado na Tela de Início abre sem a chave (`start_url: './'`): ele só ganha o perfil quando for o padrão.
- Fora desta leva: convite para instalar na Tela de Início e mapas grandes de perto.
