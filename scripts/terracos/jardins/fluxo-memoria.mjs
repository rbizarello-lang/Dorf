// Windows. Lê só o processo de GPU do Chrome isolado pelo Playwright.
// A medição de memória fica separada da de tempo, sem sondas no caminho dos quadros.
import {launch} from '../../browser.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
const [edition='A',...counts]=process.argv.slice(2);
assert(['A','B'].includes(edition)&&process.env.DORF_GPU_REAL==='1');
const dir='.cache/fluxo/';
mkdirSync(dir,{recursive:true});
const file=edition==='A'?'../../Retalhos-Inicio/jogo.html':dir+'Retalhos-Fluxo/jogo.html';
const sha=s=>createHash('sha256').update(s).digest('hex');
for(const n of counts.map(Number)){
  const browser=await launch(['--ignore-gpu-blocklist']);
  let child;
  try{
    const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
    const session=await browser.newBrowserCDPSession();
    const pid=async()=>(await session.send('SystemInfo.getProcessInfo')).processInfo.find(o=>o.type.toLowerCase()==='gpu')?.id;
    const gpu=await pid();assert(Number.isInteger(gpu));
    const samples=[],stages=[],errors=[];
    child=spawn('powershell.exe',['-NoProfile','-NonInteractive','-Command',
      "$ErrorActionPreference='Stop';for($i=0;$i -lt 300;$i++){ $d=0;$s=0;foreach($m in (Get-CimInstance Win32_PerfRawData_GPUPerformanceCounters_GPUProcessMemory -Filter \"Name LIKE 'pid_"+gpu+"_lu%'\") ){ $d+=$m.DedicatedUsage;$s+=$m.SharedUsage };Write-Output \"$d $s\";Start-Sleep -Milliseconds 450 }"],{windowsHide:true});
    let pending='';
    child.stdout.on('data',buf=>{const lines=(pending+buf).split('\n');pending=lines.pop();for(const line of lines){
      const [dedicated,shared]=line.trim().split(' ').map(Number);
      if(dedicated>0)samples.push({t:Date.now(),dedicated,shared});
    }});
    child.stderr.on('data',b=>console.error(String(b).slice(0,160)));
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&!/net::ERR_|favicon|fonts\.g/.test(m.text()))errors.push(m.text())});
    for(let i=0;i<60&&samples.length<2&&!child.exitCode;i++)await sleep(500);
    assert(samples.length>=2,'Sem leitura do processo de GPU');
    const start=Date.now();
    const url='?stress='+n+'&mode=zen&theme=holanda&seed=42&quality=high&segue=0&time=day&blocos=justos&mesa=clara&leitura=claro&jardins=vivos&agua=indexada&preparo=zoom';
    await page.goto(pathToFileURL(file).href+url,{timeout:150000});
    await page.waitForFunction(n=>window.__stats?.tiles===n+1&&!document.getElementById('boot')&&!window.__visualState().settling,n,{timeout:150000});
    const board=sha(JSON.stringify(await page.evaluate(()=>window.__tiles())));
    for(const zoom of [30,7,30,7]){
      const t=Date.now();
      await page.evaluate(z=>window.__goto(0,0,z,0,0,0.55),zoom);
      await page.waitForTimeout(3800);
      const current=await page.evaluate(()=>({view:window.__visualState(),stats:window.__stats}));
      assert.equal(current.view.pose.at[3],zoom);assert.equal(current.view.quality,'high');
      assert.equal(current.view.backend,'webgpu');assert.match(current.stats.gpu,/RTX 3060/);
      const block=samples.filter(s=>s.t>=t+1500);assert(block.length);
      stages.push({zoom,t,...current,bytes:block.at(-1).dedicated});
    }
    assert.equal(await pid(),gpu);
    const peak=Math.max(...samples.filter(s=>s.t>=start).map(s=>s.dedicated));
    const log={n,edition,board,hash:sha(readFileSync(file)),chrome:browser.version(),gpu,url,start,samples,stages,peak,errors};
    writeFileSync(dir+'mem-'+edition+n+'.json',JSON.stringify(log));
    console.log(edition,n,samples.length,[samples[0].dedicated,peak,...stages.map(s=>s.bytes)].map(n=>Math.round(n/1048576)));
    assert.deepEqual(errors,[]);
  }finally{child?.kill();await browser.close()}
}
