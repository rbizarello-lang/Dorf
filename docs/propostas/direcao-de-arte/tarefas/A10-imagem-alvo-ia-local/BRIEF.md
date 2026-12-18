# A10. Testar imagem-alvo por IA local (decisão 7: "testar com o Astra")

> **Executor (divisão de 18/12):** Astra, no computador do Roger, fora do repositório. Opcional.

**Objetivo.** Explorar direções mais ousadas pintando por cima de capturas do jogo com um modelo de imagem que roda no computador do Roger, sem custo. A imagem serve só de alvo de direção de arte: nunca entra no jogo nem no repositório.

**Regras.**
- Só modelo local e gratuito, com licença que permita esse uso. Candidatos do relatório: FLUX.1 schnell (Apache 2.0) e SDXL com ControlNet (OpenRAIL++). Confira a licença na página oficial antes de baixar.
- Nada de serviço pago, chave de API ou conta. O `AGENTS.md` proíbe gerador de imagem por IA no projeto; esta é uma exceção de teste autorizada pelo Roger em 16/12, fora do repositório. Se ele quiser adotar de vez, a regra muda por PR no `AGENTS.md`, com o aval dele.
- Nenhum arquivo gerado vai para o git. Tudo fica em `/mnt/project-files/dorf-direcao-de-arte/ASTRA/entregas/A10/`.
- A RTX 3060 tem 12 GB: o FLUX pede versão quantizada ou descarga para a memória do sistema; o SDXL cabe.

**O teste.**
1. Capturas de base: Holanda, Oriente, Egito e Alpes, vista de jogo e de perto (semente 11, 45 peças, Alta), na sua placa.
2. Para cada uma, 3 a 5 variações guiadas pela captura (ControlNet de profundidade ou de bordas, para manter a ilha no lugar), com instruções de direção de arte: diorama, mar fundo, vila como centro, luz de fim de tarde.
3. Uma prancha com a captura e as variações lado a lado, e uma nota por imagem: o que dela o jogo em tempo real consegue alcançar (cor, contraste, massa) e o que não consegue.

**Pronto quando:** a prancha e a nota estão na pasta de entregas e o Roger viu. Ele decide se vale continuar.
