// `keepPrograms` (src/render/keepPrograms.ts) guarda os programas de shader sem uso em vez de deixar o three compilá-los de novo.
// Confere a fila com um `_pipelines` de mentira e, no three de verdade, se os métodos internos que ela troca ainda existem.
import fs from 'node:fs';
import { keepPrograms } from '../src/render/keepPrograms';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

const gone: string[] = [];
const make = () => ({
  _releasePipeline(p: { id: string; usedTimes: number }) { gone.push(`pipeline ${p.id}`); },
  _releaseProgram(p: { id: string; usedTimes: number }) { gone.push(`programa ${p.id}`); },
});
const item = (id: string) => ({ id, usedTimes: 0 });
const pipelines = make();
ok(keepPrograms({ _pipelines: pipelines } as never, 2), 'o objeto com os dois métodos deveria ser aceito');
const a = item('a'), b = item('b'), c = item('c'), d = item('d');
pipelines._releaseProgram(a);
pipelines._releaseProgram(b);
ok(gone.length === 0, `até o limite nada é solto (soltou ${gone})`);
// `a` volta a ser usado: sai da fila e abre lugar.
a.usedTimes = 1;
pipelines._releaseProgram(c);
ok(gone.length === 0, `quem voltou a ser usado não conta nem é solto (soltou ${gone})`);
// `b` fica sem uso de novo depois de `c`: passa para o fim da fila, e o mais antigo é `c`.
pipelines._releaseProgram(b);
pipelines._releaseProgram(d);
ok(gone.join() === 'programa c', `o mais antigo sem uso sai primeiro (soltou ${gone})`);
// Pipelines têm fila própria.
pipelines._releasePipeline(item('p'));
ok(gone.length === 1, 'a fila dos pipelines é separada da dos programas');
ok(!keepPrograms({} as never), 'sem `_pipelines` nada quebra');

const three = fs.readFileSync(new URL('../node_modules/three/src/renderers/common/Pipelines.js', import.meta.url), 'utf8');
for (const name of ['_releasePipeline', '_releaseProgram']) ok(new RegExp(`this\\.${name}\\(`).test(three) && new RegExp(`\\n\\t${name}\\(`).test(three), `o three não tem mais ${name}: rever keepPrograms.ts`);
ok(/this\._pipelines = new Pipelines/.test(fs.readFileSync(new URL('../node_modules/three/src/renderers/common/Renderer.js', import.meta.url), 'utf8')), 'o renderer não tem mais `_pipelines`');

if (fails) process.exit(1);
console.log('ok: programas sem uso guardados na ordem certa, e os internos do three existem');
