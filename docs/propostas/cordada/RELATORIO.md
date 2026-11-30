# A cordada (Chamonix)

![Os dois montanhistas saem da vila e sobem até o marco de pedras](cordada.jpg)

Onde a vila encosta no pé de uma serra (borda de vila da vizinha contra borda de prado, mata ou vila da peça da serra), o ombro da serra virado para a vila ganha um marco de pedras com bastão e flâmula vermelha, que fica como vestígio. Ao pousar a peça, dois montanhistas do início do século XX saem da casa mais perto da borda, presos à mesma corda. Atravessam o prado e sobem em fila pela face da serra, mais devagar onde a encosta é mais íngreme. Param alguns segundos ao lado do marco e somem. Na primeira vez da partida o tema mostra o aviso "A cordada", toca o sino e registra o segredo no Almanaque, com o contexto de 1786 (Balmat e Paccard) e da Compagnie des Guides de Chamonix (`lore`).

- **Pés no chão:** a trilha é guardada pela peça (`TileBuild.ascents`). Cada ponto fica na altura do chão desenhado (Encostas) ou da face mais alta da malha da serra (`peakTop`), a que for maior. O marco assenta na própria face. No encaixe fluido, o marco e o trecho sobre a rocha acompanham a serra deslocada (`Deco.anchor`). A trilha não atravessa casas: se uma casa da peça está no caminho, a saída anda ao longo da borda, e o trecho na vila parte da casa cujo caminho até a borda está livre.
- **Ordem das jogadas:** o valor entra na assinatura das Encostas, então a peça da serra é refeita quando a vila chega, em qualquer ordem. `npm run scene -- cordada` (caso novo, 40 jogadas) mostra 3 trilhas e 3 subidas ao vivo, com a cena incremental igual à reconstrução integral. `tests/cordada.ts` confere, em 496 serras e 2.846 trilhas:
  - o chão e o resto da decoração não mudam;
  - o marco fica na face da serra;
  - a trilha começa na borda, para ao lado do marco e não entra em casa;
  - os pés ficam exatamente na face, com passo curto;
  - a peça sem serra e os outros temas não mudam.
- **Custo:** Chamonix com 301 peças em Alta, de 980 mil para 981 mil triângulos (+0,1%), +1 draw call (o pool do marco, só onde há marco) e +3 instâncias. Montanhistas e corda só existem durante a subida, sem sombra.
- **Outros temas:** só Chamonix tem `Theme.ascent`. Nas 6 vistas fixas do `npm run compare` (WebGL2), quatro ficaram no ruído. `rio-perto` e `vila-perto` passaram da tolerância em algumas rodadas, mas duas rodadas da própria base, sem mudança nenhuma, diferem igual nessas duas vistas (1,9% e 1,0%): é o instante da captura, não a mudança.
- **Fica para depois:**
  - no zoom de jogo os montanhistas são pequenos (lê-se a corda e as duas cores, não o corpo);
  - à noite não há luz neles (a iluminação de Chamonix está em outro PR);
  - as árvores da encosta não abrem passagem.
