// Prancha local com as capturas originais, sem recompressão ou arquivos externos.
import { readFile, writeFile } from 'node:fs/promises';
const green=process.argv.includes('--verdes');
const fields=green||process.argv.includes('--campos');
const root=green?'.cache/verdes/':fields?'.cache/campos/':'.cache/extenso/';
const theme=green ? process.env.TEMA || 'brasil' : 'holanda';
const names={brasil:'BRASIL',holanda:'HOLANDA DOURADA',chamonix:'CHAMONIX'};
if(!Object.hasOwn(names,theme)) throw Error('Tema fora da prancha');
const dir=root+'1000-'+theme+'-webgpu/';
const labels=green?['Campos','Verdes']:fields?['Extenso','Campos']:['Fluxo','Extenso'];
const {base,indexada}=JSON.parse(await readFile(dir+'dados.json','utf8'));
const image=async name=>'data:image/png;base64,'+(await readFile(dir+name+'.png')).toString('base64');
const frames=[];
for(const [key,label] of Object.entries({mapa:'Mapa',centro:'Vila',rio:'Rio',borda:'Extremidade',volta:'Retorno',...(fields?{transicao:'Zoom'}:{})})){
  const a=base[key],b=indexada[key];
  frames.push({label,a:await image('base-'+key),b:await image('indexada-'+key),
    calls:[a.calls,b.calls],tri:[a.triangles,b.triangles],diff:b.diff.pct});
}
await writeFile(root+'Comparar'+(green?'-'+theme:'')+'.html',`<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<title>Retalhos · ${labels[1]}</title>
<style>
*{box-sizing:border-box}body{background:#f6f2e8;color:#172e2c;margin:2vh auto;width:min(94vw,1280px);font:16px system-ui}
h1{font:normal 35px Georgia;margin:6px 0}header,nav,footer{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
small{font:bold 12px system-ui;letter-spacing:.12em;color:#6b5541}nav{padding:12px 0;border-top:1px solid #ccbfab;margin-top:12px}
button{font:inherit;cursor:pointer;padding:6px 15px;border:0;background:transparent;border-radius:8px;color:inherit}
button[aria-pressed=true]{background:#1c4940;color:white}section{position:relative;aspect-ratio:8/5;max-height:68vh;margin:auto;overflow:hidden;border-radius:9px}
img{width:100%;position:absolute;inset:0}#line{width:2px;background:#fff9;position:absolute;height:100%;left:50%}
input{accent-color:#186451;width:100%;cursor:ew-resize;margin:10px 0}footer{font-size:14px}b{color:#995227}
</style>
<header><div><small>RETALHOS &nbsp; / &nbsp; ${names[theme]}</small><h1>${green?"Cultivos e vegetação":fields?"Tulipas em talhões":"O que fica fora da câmera"}</h1></div>
<div>1.001 peças · Alta · WebGPU · 1280 × 800</div></header>
<nav><div id="views"></div><span id="stats"></span></nav>
<section><img id="after" alt="${labels[1]}"><img id="before" alt="${labels[0]}"><div id="line"></div></section>
<input type="range" min="0" max="100" value="50" aria-label="Divisão entre ${labels.join(" e ")}">
<footer><strong>← ${labels[0]}</strong><span>Arraste para comparar as capturas. As contagens são do quadro inteiro.</span><strong>${labels[1]} →</strong></footer>
<script>
const frames=${JSON.stringify(frames)}, slider=document.querySelector('input');
const fmt=n=>n.toLocaleString('pt-BR');
frames.forEach((f,i)=>{
  const button=document.createElement('button');
  button.textContent=f.label;
  button.onclick=()=>{
    for(const el of views.children)el.setAttribute('aria-pressed',el===button);
    before.src=f.a;after.src=f.b;
    stats.innerHTML=fmt(f.tri[0])+' → '+fmt(f.tri[1])+' triângulos &nbsp;·&nbsp; '+f.calls.join(' → ')+' chamadas &nbsp;·&nbsp; <b>'+new Intl.NumberFormat('pt-BR',{signDisplay:'exceptZero',maximumFractionDigits:2}).format(100*(f.tri[1]/f.tri[0]-1))+'%</b> em triângulos';
  };
  views.append(button);
});
slider.oninput=()=>{before.style.clipPath='inset(0 '+(100-slider.value)+'% 0 0)';line.style.left=slider.value+'%'};
views.children[${fields?3:4}].click();slider.oninput();
</script></html>`);
