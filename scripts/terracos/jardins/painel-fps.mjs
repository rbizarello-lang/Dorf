import './resultado-fps.mjs';
import { readFile, writeFile, copyFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir='.cache/fps3060/Retalhos-FPS-3060';
const data=JSON.parse(await readFile(dir+'/medias.json','utf8'));
assert(data.length===14&&data.every(d=>d.rodadas===2));
for(const api of ['webgpu','webgl2']){
 const path='.cache/fps3060/fundo-holanda-'+api+'/dados.json';
 await copyFile(path,dir+'/amostras/'+api+'.json');
 const info=JSON.parse(await readFile(path,'utf8'));
 for(const key of ['mapa','centro','rio','borda','volta']){
   assert(info.indexada[key].diff.pixels===0);
   if(api==='webgpu')assert(info.indexada[key].diff.media===0);
 }
}
await copyFile('.cache/fps3060/transicao.json',dir+'/amostras/transicao.json');
const fmt=(x,digits=1)=>x.toLocaleString('pt-BR',{minimumFractionDigits:digits,maximumFractionDigits:digits});
function table(test) {
  const groups=data.filter(r=>r.teste===test).sort((a,b)=>a.cena.localeCompare(b.cena,'pt-BR'));
  let last='';
  return '<table><thead><tr><th>Vista</th><th>Edição</th><th>FPS médio</th><th>1% low</th><th>GPU · ms</th><th>Pior · ms</th><th>FPS de cada rodada</th></tr></thead><tbody>'+groups.map(r=>{
    const group=last===r.cena?'':r.cena; last=r.cena;
    return `<tr class="${group?'first ':''}${r.edicao.startsWith('Fundo')?'new':''}"><td>${group}</td><td>${r.edicao}</td><td><b>${fmt(r.fps)}</b></td><td>${fmt(r.low)}</td><td>${fmt(r.gpu,2)}</td><td>${fmt(r.pior)}</td><td>${r.medidas.map(x=>fmt(x)).join(' · ')}</td></tr>`;
  }).join('')+'</tbody></table>';
}
const plots=['Mapa aberto','Vila de perto'].map(view=>{
 const rows=data.filter(x=>x.teste==='livre'&&x.cena===view);
 const gain=100*(rows[2].fps/rows[1].fps-1);
 return `<article><h3>${view}<strong>+${fmt(gain)}%</strong></h3>${rows.map(r=>`<div class="row"><label>${r.edicao}</label><div><i style="width:${r.fps/1.6}%"></i></div><b>${fmt(r.fps)}</b></div>`).join('')}</article>`;
}).join('');
const doc=`<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><title>Retalhos · FPS na RTX 3060</title>
<style>
*{box-sizing:border-box}body{background:#faf8f1;color:#223a34;font:16px/1.52 system-ui;margin:40px auto 80px;max-width:1150px;padding:0 30px}h1,h2{font:normal 2.7em/1.12 Georgia,serif;margin:.4em 0}h2{font-size:1.85em;margin-top:1.45em}h3{margin:0 0 1em}a{color:#1b5946;font-weight:600}header{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #bbc4b9;padding-bottom:18px}header span{font-size:13px;letter-spacing:.14em;color:#924027;font-weight:bold}header a{background:#1a5944;color:white;text-decoration:none;padding:10px 18px;border-radius:9px}p{max-width:92ch}small{color:#52645f;font-size:14px}section{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:25px}article{border:1px solid #ddd9cb;background:#fffef9;padding:22px;border-radius:13px}strong{color:#197050;float:right}i{background:#9ba29d;height:14px;display:block;border-radius:3px}.row{display:grid;grid-template-columns:128px auto 50px;gap:12px;align-items:center;margin:12px 0;font-size:14px;font-variant-numeric:tabular-nums}.row div{background:#f3f0e6}.row:nth-child(3) i{background:#b76e43}.row:last-child i{background:#167153}.row b{text-align:right}table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums;background:white}td,th{padding:9px 12px;text-align:right}th{font-weight:500;background:#233c35;color:#fff}td:nth-child(-n+2),th:nth-child(-n+2){text-align:left}.first{border-top:1px solid #c7cec5}.new{background:#e6f0e5}footer{margin-top:30px;padding-top:15px;border-top:1px solid #c7cec5}@media(max-width:890px){section{grid-template-columns:1fr}table{display:block;overflow:auto}}@media print{body{font-size:12px;padding:0}article,table{break-inside:avoid}}
</style>
<header><span>RETALHOS · DESEMPENHO · 14 DE DEZEMBRO DE 2026</span><a href="Jogar.html">Jogar o ensaio →</a></header>
<h1>Tempo de quadro na RTX 3060</h1>
<small>WebGPU · Chrome 158.0.8127.108 em janela isolada sem interface · 1920 × 1080 · escala 1 · Ryzen 7 5700X · driver 621.01</small>
<p>O maior ganho veio de desenhar o fundo depois da ilha opaca. Assim, a GPU pode descartar os trechos ocultos do mar antes de calcular a iluminação. O desenho das peças e a resolução permanecem iguais.</p>
<h2>Mapa carregado · 300 jogadas</h2>
<small>FPS médio em Alta na Holanda Dourada, com o limite de quadros do Chrome desativado. Os percentuais comparam o ensaio à edição Jardins.</small>
<section>${plots}</section>
<p>No mapa aberto, o 1% low caiu ligeiramente em relação a Jardins. Na vila ele subiu. A média de FPS aumentou nas duas vistas, mas duas rodadas por versão ainda são uma amostra curta.</p>
${table('livre')}
<p>Zen, dia, semente 42. A mesma sequência de 301 peças, incluindo a inicial, foi confirmada pelas coordenadas, bordas e elevações. A câmera oscilou da mesma forma em cada vista, com 6 segundos de aquecimento e 12 de amostragem. A ordem foi Mesa, Jardins, ensaio, ensaio, Jardins e Mesa. O teste mede capacidade de renderização. A taxa visível depende da tela.</p>
<h2>Abertura · 60 jogadas</h2>
<p>Na cadência normal do Chrome, a maior parte dos quadros ficou perto de 16,7 ms. As pausas iniciais reduziram a média. Os resultados de abertura e de mapa carregado usam condições diferentes.</p>
${table('inicial')}
<p>Comparação complementar, na mesma configuração de abertura, de Jardins com o novo ensaio.</p>
${table('fundo')}
<p>Semente 7, dia, giro da câmera no teste interno. Clássico na Holanda e Alta em Relevo. Cada execução começa em um navegador novo. O jogo espera 1,5 segundo e pede uma janela de 15 segundos, descartando o primeiro intervalo. A duração efetiva está no CSV. As versões foram alternadas e a sequência foi invertida na segunda rodada.</p>
<h2>Onde a fluidez ainda falha</h2>
<p>No salto do zoom 30 para 7, a pausa inicial foi de 759 a 812 ms nas seis execuções do mapa de carga. Ela está no aquecimento da vista próxima. Em um perfil adicional de Jardins, o primeiro salto levou 817 ms no pior quadro e o segundo, 133 ms. A pilha de execução mostrou trabalho adicional nos métodos de construção de nós do Three.js. O perfil não determina a causa de toda a pausa. A próxima experiência é antecipar esse preparo, medindo também o custo de abertura.</p>
<h2>Conferência da imagem</h2>
<p>Jardins e o ensaio foram comparados com tempo e câmera controlados em cinco vistas da Holanda a 1280 × 800. Em WebGPU os pixels coincidiram. Em WebGL2 nenhum pixel diferiu mais de 12 níveis em qualquer canal de cor. A maior diferença média foi inferior a 0,001 nível em 255. As contagens de triângulos, instâncias e chamadas de desenho se mantiveram. A verificação cobre esses enquadramentos em Alta.</p>
<p><small>FPS médio e 1% low são médias das duas rodadas. O 1% low usa o inverso do tempo médio do 1% de quadros mais lentos. GPU indica a duração média dos passes medidos por timestamp. Pior indica o maior intervalo entre quadros observado nas duas amostras. Os picos durante a jogada de teste estão separados no CSV.</small></p>
<footer><a href="resultados.csv">Tabela de medições</a> · <a href="medias.json">Médias em JSON</a> · <a href="amostras/transicao.json">Perfil do zoom</a></footer></html>`;
await writeFile(dir+'/Relatorio.html',doc);
