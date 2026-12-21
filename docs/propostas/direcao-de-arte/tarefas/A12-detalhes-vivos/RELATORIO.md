# A12. Detalhes vivos na brisa: relatório (18/12/2026)

Executor: Claude (divisão de 18/12). Depende da A4 (PR #254): a rajada é a mesma mancha que corre no chão e, com `?vento=1`, dobra copas e plantações. Tudo atrás de `?brisa=1` (ou `#brisa=1`) até o Roger ver na RTX 3060.

## Plano: o que fica da proposta e por quê

Não havia protótipo; as duas propostas do brief saíram da leitura do código.

| Proposta | Decisão | Por quê |
|---|---|---|
| Pás com `base × (0,55 + 0,9 × rajada)` | **Feito**, com a rajada lida no CPU no ponto do moinho (`render/gust.ts`: o mesmo ruído, o mesmo deslize e a mesma curva do material) e a mesma retomada suave da festa dos moinhos (0,19 rad/s²), que continua mandando enquanto dura | Uma leitura bilinear por moinho por quadro custa menos que interpolar amostras de 0,5 s |
| Fumaça que deita com a rajada | **Feito**: cada bola de fumaça puxa a velocidade de lado para a do vento de agora (0,05 a 0,16 u/s, mais na rajada), não só a da saída | Antes ela lia o vento só ao nascer |
| Veleiros ao largo | **Feito** só no mar aberto (`surround: 'mar'` sem cordilheira: hoje a Holanda). Até dois tjalks do rio, com o velame, 2,2 vezes maiores, cruzam uma corda reta a 1 a 4 unidades além do raio da ilha, a favor do vento (±30°), a 0,11 u/s, entram e saem crescendo em 2,5 s e somem ao sair do quadro; outro entra depois de 25 a 60 s. A ilha que cresce até a corda tira o barco | No Inverno e no Oriente a cordilheira fica rente ao mar e as cordas a cruzariam: fica para quando a rota souber contornar a serra |
| Pano das bandeiras | **Feito** (sem lote `flag`: o pano segue nos kits e nas malhas esculpidas do Centro, que não mudam de geometria nem de lote) | O peso de tremular (0 no mastro, 1 na ponta, vezes a altura do pano) vai no `tint` do vértice: 1 + peso só no pano, e `decoMaterial({ flap })` lê a cor em `min(tint, 1)` e o peso em `max(tint − 1, 0)`; nenhum atributo novo (limite de 8 buffers). Com `U.brisa` = 1 (`World.brisa`) o vértice anda pela normal da face maior do pano (`z` do kit, já girado pela instância) numa onda que corre do mastro à ponta: 1,4 onda por segundo, fase por instância, amplitude de 10 a 18% da altura do pano na ponta conforme a rajada (`gustAt`), `positionPrevious` pelo caminho de `displaced` (TRAA). Vale nos materiais `deco` e `reliefSoft` (Centro, coroa, popa do barco, `pennant`; a flâmula de cor fixa da cerca fica parada). Sem a chave o deslocamento é zero: `npm run compare` com `QUALITY=high` contra a main 46ae10f deu 0,000% nas seis vistas. O pano tem só três vértices por face, então ele dobra pela ponta em vez de ondular (`bandeiras.jpg`: as duas primeiras colunas sem a chave, as três últimas com ela); ondular de verdade pede o pano subdividido, decisão de custo para depois de ver na RTX 3060 |

## Conferido

- Pás (Holanda, semente 11, 45 peças, 7 moinhos, 40 s de mundo): de 0,56 a 1,41 rad/s; o mesmo moinho anda de 1,28 a 1,38 e outro de 0,82 a 0,72 em 10 s, sem tranco. Com a calmaria e a rajada cheia a diferença passa dos 40% pedidos.
- `tests/ritmo.ts`: a rajada no CPU fica entre 0 e 1, tem calmaria e rajada cheia pelo mapa e anda com o vento a exatamente 0,5 u/s (a mesma velocidade da mancha do chão).
- `brisa-4k.jpg`: 3840×2160 de buffer na vista de jogo, com `?brisa=1&vento=1`: um veleiro ao largo, no alto à direita, sem cruzar a ilha.
- Custo: nenhum material novo; os veleiros usam os lotes do barco do rio (`boat` e `boat:rig`), então só o tabuleiro sem barco no rio ganha 2 chamadas de desenho; triângulos: dois barcos. Sem as chaves nada muda.

## Fica para o Roger

- Ritmo das pás na rajada e o tamanho e a frequência dos veleiros, vendo rodar na placa dele (cartão único de decisões visuais).
- Ligar por padrão.
