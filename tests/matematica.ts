// Os apelidos das funções matemáticas no build do jogo. O teste roda fora do empacotador, porque o plugin importa o Vite, que não cabe num arquivo só.
await import(String(new URL('../scripts/matematica.test.mjs', import.meta.url)));
export {};
