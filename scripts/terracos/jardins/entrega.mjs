// A folha de comparação segue o mesmo modelo da Mesa. A edição nova tem seus próprios saves.
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { query, vistas } from './vistas.mjs';
const dir = '.cache/jardins/Retalhos-Jardins';
await mkdir(dir + '/vistas', {recursive:true});
await copyFile(new URL('RELATORIO.md',import.meta.url),dir+'/RELATORIO.md');
const items = [];
for (const [key,[title]] of Object.entries(vistas)) {
  const play = 'jogo.html?' + query(key, 'nova');
  const reference = 'jogo.html?' + query(key, 'base');
  items.push({key,title,play,reference});
  for (const variant of ['base','nova']) {
    await copyFile('.cache/jardins/gpu/'+variant+'/'+key+'.jpg',dir+'/vistas/'+key+'-'+variant+'.jpg');
  }
}
const notes = {
  polder:'Observe o celeiro vermelho no centro do campo. A parede de tijolo ganhou altura sob a cobertura de junco. À esquerda, a entrada da casa dupla fica livre.',
  vila:'As pequenas cópias de casas eram galpões. Agora há lenha empilhada nos recuos estreitos. As moradias mantêm portas em escala de gente.',
  campo:'As fileiras atravessam o limite das peças. De perto, a cor vem das flores. Ao afastar a câmera, a faixa ganha corpo entre as hastes.',
  noite:'O canteiro acompanha a luz da lua. Compare o tom das flores com as janelas acesas.',
  pedra:'Procure os portais de pedra, as coberturas com parapeito e as pequenas salas que se abrem para os terraços.',
  casas:'Um telhado desce até o fundo do lote. Outros têm a empena de frente para a rua ou quatro águas. Procure as chaminés de tijolo.',
  oriente:'O ajuste nas sombras é discreto. Observe a folhagem abaixo das copas e a textura entre os bambus.',
  neve:'Veja o verde sob os galhos com neve. As sombras pintadas ficaram mais suaves nas copas que recebem o ajuste de volume.',
  rio:'O leito, a margem e a correnteza servem de controle visual para a nova malha de água. Os vértices idênticos passam a ser compartilhados.'
};
const html = (await readFile(new URL('../mesa/atlas.html',import.meta.url),'utf8'))
  .replaceAll('A mesa de jogo','Jardins e vilas')
  .replace('&amp;leitura=claro','&amp;leitura=claro&amp;jardins=vivos&amp;agua=indexada')
  .replace(/<footer>.*<\/footer>/,'<footer><a id="original">Jogar na versão de referência</a><span>Arraste a divisória sobre a paisagem para comparar.</span></footer>')
  .replace(/const notes=\{[^]*?\n\};/,'const notes='+JSON.stringify(notes)+';')
  .replace(/ A Maquete também.*/, " A câmera é a mesma nos dois lados.';")
  .replace("cut(key==='maquete'?0:50);","cut(50);")
  .replace("menu.value='maquete'","menu.value='polder'");
if (!html.includes('/*VISTAS*/[]') || html.includes('maquete:')) throw Error('Rever o modelo da Mesa');
await writeFile(dir+'/Comparar.html',html.replace('/*VISTAS*/[]',JSON.stringify(items)));
