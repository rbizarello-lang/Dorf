export const vistas = {
  polder: ['Entre as tulipas', 'holanda', 'miniatura&auto=12&pitch=35', [3.15,-2.565,1.983198,0.55]],
  vila: ['Viela do canal', 'holanda', 'miniatura&auto=12&pitch=35', [3.15,5.125089,0.781749,0.55]],
  campo: ['Fileiras contínuas', 'holanda', 'auto=32&focus=2&zoom=7'],
  noite: ['Flores ao luar', 'holanda', 'auto=32&focus=2&zoom=9&time=night'],
  pedra: ['Capadócia', 'capadocia', 'focus=3&auto=40&zoom=4.9'],
  casas: ['Nova Inglaterra', 'novainglaterra', 'focus=3&estacao=2&auto=40&zoom=5.3'],
  oriente: ['Bosque do Oriente', 'oriental', 'focus=1&zoom=6'],
  neve: ['Mata de inverno', 'inverno', 'focus=1&zoom=6'],
  rio: ['O rio em Chamonix', 'chamonix', 'focus=4&zoom=6'],
};
export function query(key, variant) {
  const [,theme,opts,pose] = vistas[key];
  const p = new URLSearchParams('mode=zen&time=day&seed=7&auto=32&segue=0&quality=high&leitura=claro&mesa=clara&blocos=justos');
  p.set('theme',theme);
  for (const [k,v] of new URLSearchParams(opts)) p.set(k,v);
  if (pose) p.set('vista',key);
  p.set('jardins',variant === 'nova' ? 'vivos' : 'base');
  p.set('agua',variant === 'nova' ? 'indexada' : 'base');
  return p.toString();
}
