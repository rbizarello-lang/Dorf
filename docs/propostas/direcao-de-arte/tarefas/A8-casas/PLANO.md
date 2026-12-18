# A8. Plano curto (18/12/2026)

Base: `main` `89c8b90`, com a vila com centro (A6, PR #251).

## O que fica do protótipo `rodada-2_r2-perto`, o que se reescreve e por quê

| Parte do protótipo | Decisão | Por quê |
|---|---|---|
| Peitoril (tampa e frente, 4 triângulos) | **Fica só a tampa** (2 triângulos), na cor da moldura ou um tom acima da parede, na frente e nos fundos | A frente tem 3 milésimos de altura: nem em 4K de perto passa de um pixel. A tampa pega o sol e é o que se lê |
| Sombra do vão pintada no vidro (degradê) | **Fica**, de perto e de longe | É só cor, nenhum triângulo; igual nas duas formas, então a troca não estala |
| L escuro do vão (4 triângulos por janela) | **Sai** | Com o degradê e o peitoril a janela já lê recuada; 4 triângulos × ~14 janelas passava do orçamento de perto |
| Faixa de sombra sob a verga da porta e o degradê da porta | **Fica** (2 triângulos, só de perto; o degradê nas duas) | Uma por casa: barato |
| Casa leve por era (`eraGeos[].far` trocada em `setEra`) | **Reescrita**: mapa próprio (`houseFar`) lido por `lodGeo(k, 2)` e `farGeo` | No protótipo a casa leve ia para `farGeos`, que o `applyTheme` descarta: a mesma geometria seria descartada duas vezes |
| "Casa leve" que é a casa de hoje (`farHouse` só tirava o acabamento novo) | **Reescrita**: a casa leve de verdade | Sem isso não há ganho de longe. Ela tira os fios de menos de um pixel (tábuas, balaústres, corrimão; a cruzeta clara sobre o vidro aceso fica, porque ainda se lê em 4K), o peitoril e a sombra da verga, e o telhado troca as três faixas fatiadas pelo degradê dos mesmos tons. Fica tudo o que se lê: cunhais, cimalhas, molduras, vidros acesos (`glow` 1), a base de pedra |
| Faces escondidas | **Novo**: saem das duas formas | O fundo apoiado no chão e as faces inteiras dentro do corpo (o lado de dentro dos cunhais, a emenda da base de pedra); a face que passa da parede fica. A sombra não muda: o passe de sombra desenha as costas das faces, e o que sai fica no pé da casa ou atrás das paredes |
| `surfaceRelief`, tom e musgo por `instanceIndex` | **Sai** | Invariante 3: fantasma e peça pousada divergiam |
| Atributo `mat` e o material por face, calçamento, musgo | **Fora** (proposta à parte, como pede a tarefa) | Atributo novo de instância pede conta no limite de 8 buffers; não é preciso para o resto |
| `setPerto`, `setAcabamento`, `farHouse`, `setFarHouses` (estados globais) | **Saem** | A forma vem por parâmetro (`wallGeometry(k, win, far)`, `houseRoof(k, far)`, `kit(parts, far)`) |

## Medida (Node, as 123 casas das eras 1 a 3 dos nove temas)

| | Triângulos por casa |
|---|---|
| Antes | 275,9 |
| De perto (com peitoril e verga) | 280,9 (+1,8%) |
| De longe | 220,7 (−21%) |

As casas são ~21% dos triângulos do quadro no mapa de 300 peças, então o esperado de longe é perto de −5%. A medida no smoke e as capturas 4K vão no relatório.

## Critério de pronto

- `tests/house-lod.ts`: silhueta e janelas acesas iguais de perto e de longe, de longe ao menos 20% mais barata, de perto até +3%, nenhum par de triângulos escondido.
- `tests/vbuf.ts` cobre a casa leve (atributos e os pares de vidro).
- Smoke de orçamento com o número novo de 300 peças (Alta e Baixa).
- Capturas 4K de perto e de longe, de dia e de noite.
