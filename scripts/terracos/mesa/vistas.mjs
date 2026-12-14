export const vistas = {
  egito: ['Egito', 'egito', 'zoom=16'],
  copas: ['Nova Inglaterra', 'novainglaterra', 'zoom=16&estacao=2'],
  nuvens: ['Nuvens da Holanda', 'holanda', 'zoom=44&auto=60'],
  maquete: ['Maquete', 'holanda', 'miniatura&auto=12'],
  perto: ['Encaixe', 'egito', 'zoom=6&focus=3&auto=8'],
  mira: ['Prévia', 'provenca', 'zoom=10&auto=8'],
  brasil: ['Brasil', 'brasil', 'zoom=17&time=golden'],
  alpes: ['Chamonix', 'chamonix', 'zoom=16'],
  noite: ['À noite', 'capadocia', 'zoom=14&time=night'],
  holanda: ['Holanda', 'holanda', 'zoom=15'],
  oriente: ['Oriente', 'oriental', 'zoom=17&quality=medium'],
  neve: ['Inverno', 'inverno', 'zoom=18'],
  cinema: ['Cinema', 'holanda', 'zoom=44&auto=60&quality=cinema'],
  cinza: ['Escala de cinza', 'egito', 'zoom=16&valor'],
  dia: ['Capadócia', 'capadocia', 'zoom=16'],
  chapada: ['Brasil de dia', 'brasil', 'zoom=17'],
  manual: ['Zoom manual', 'holanda', 'miniatura&auto=12&zoom=11'],
};
export function query(key, variant) {
  const [,theme,opts] = vistas[key];
  const p = new URLSearchParams('mode=zen&time=day&seed=7&auto=32&segue=0&quality=high&leitura=claro');
  p.set('theme',theme);
  for (const [k,v] of new URLSearchParams(opts)) p.set(k,v);
  p.set('mesa',variant === 'nova' ? 'clara' : 'base');
  p.set('blocos',variant === 'nova' ? 'justos' : 'base');
  return p.toString();
}
