// Entrada do build de ferramentas (vite.ferramentas.config.ts troca o `src/main.ts` do index.html por este arquivo).
// Roda antes do jogo e o isola do jogo de verdade, que mora na mesma origem (o GitHub Pages serve os dois do mesmo domínio):
//   1. as chaves `retalhos.*` do localStorage viram `retalhos-mesa.*`: uma partida jogada na mesa não apaga o save, o
//      progresso nem os recordes de quem joga. Vale só para esse prefixo, que é o único que o jogo usa (main.ts, `store`, e o
//      backup); chave nova do jogo com outro prefixo precisa entrar em isola.ts. O jogo não escuta o evento `storage`, então
//      uma aba do jogo aberta ao lado não reage ao que a mesa grava;
//   2. nada de service worker: o da mesa não existe e o do jogo não deve guardar a mesa.
// Depois carrega o jogo inteiro (`../main`), que liga a mesa no fim (o ramo `import.meta.env.MODE === 'ferramentas'`).
import { isolaChave } from './isola';

{
  const s = Storage.prototype;
  const get = s.getItem, set = s.setItem, rem = s.removeItem, key = s.key;
  s.getItem = function (k: string) {
    return get.call(this, isolaChave(k));
  };
  s.setItem = function (k: string, v: string) {
    set.call(this, isolaChave(k), v);
  };
  s.removeItem = function (k: string) {
    rem.call(this, isolaChave(k));
  };
  // O backup (`exportKeys`) varre `key(i)`: ele vê as chaves da mesa com o nome do jogo e não vê as do jogo.
  s.key = function (i: number) {
    const k = key.call(this, i);
    return k === null ? null : k.startsWith('retalhos-mesa.') ? `retalhos.${k.slice(14)}` : k.startsWith('retalhos.') ? `jogo:${k}` : k;
  };
}
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  sw.register = () => Promise.reject(new Error('mesa de ajuste: sem service worker'));
}

await import('../main');
