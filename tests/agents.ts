// O manual dos agentes (AGENTS.md) é lido no começo de toda sessão: em dezembro de 2026 ele tinha 253 KB e ia crescendo
// a cada frente, com trechos velhos e repetidos (ponto 10 da auditoria). Este teste segura o tamanho e confere que o que
// ele aponta existe: os arquivos de docs/ para onde o detalhe foi, as skills do projeto e os ganchos de depuração
// documentados. Estourou? Leve o assunto para o arquivo de docs/ dele e deixe aqui só a regra de toda sessão.
import { existsSync, readdirSync, readFileSync } from 'node:fs';

// O teste roda empacotado em .cache/ ou direto de tests/: nos dois casos a raiz é a pasta de cima.
const ROOT = new URL('../', import.meta.url);
// O checkout no Windows pode materializar CRLF. O cabeçalho Markdown é o mesmo nos dois casos.
const read = (path: string) => readFileSync(new URL(path, ROOT), 'utf8').replace(/\r\n/g, '\n');
const has = (path: string) => existsSync(new URL(path, ROOT));

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

// --- tamanho
const MAX_BYTES = 30 * 1024;
const agents = read('AGENTS.md');
const bytes = Buffer.byteLength(agents, 'utf8');
ok(bytes <= MAX_BYTES, `AGENTS.md tem ${bytes} bytes, acima de ${MAX_BYTES}: leve o detalhe para o arquivo de docs/ do assunto`);

// --- caminhos citados entre crases existem (os com marcador, como `docs/propostas/<frente>/`, ficam de fora)
const cited = new Set<string>();
for (const m of agents.matchAll(/`((?:docs|src|tests|scripts|\.claude|\.github)\/[^`\s]*)`/g)) {
  const path = m[1].replace(/[),.;:]+$/, '');
  if (/[<*{]/.test(path)) continue;
  cited.add(path);
}
ok(cited.size > 30, `o AGENTS.md cita só ${cited.size} caminhos: a leitura dos caminhos parou de funcionar`);
for (const path of cited) ok(has(path), `o AGENTS.md cita \`${path}\`, que não existe`);

// --- os arquivos de docs/ para onde foi o detalhe, todos na tabela "Onde está o resto"
const DOCS = ['MAPA', 'INVARIANTES', 'SISTEMAS', 'MECANISMOS', 'GANCHOS', 'TESTES', 'DESEMPENHO'];
for (const d of DOCS) {
  const path = `docs/${d}.md`;
  ok(has(path), `${path} não existe`);
  ok(agents.includes(`| \`${path}\` |`), `${path} não está na tabela "Onde está o resto" do AGENTS.md`);
  if (has(path)) ok(read(path).startsWith('# '), `${path} começa sem título`);
}

// --- skills do projeto: frontmatter válido, nome igual ao da pasta, descrição que cabe; as nossas citadas no manual
const OWN = ['novo-tema', 'novo-kit', 'mudar-regra', 'conferir-visual', 'medir-desempenho'];
const skillsDir = '.claude/skills/';
const skills = readdirSync(new URL(skillsDir, ROOT), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const readme = read(`${skillsDir}README.md`);
for (const name of skills) {
  const path = `${skillsDir}${name}/SKILL.md`;
  if (!has(path)) {
    ok(false, `${path} não existe`);
    continue;
  }
  const head = /^---\n([\s\S]*?)\n---\n/.exec(read(path));
  ok(!!head, `${path} sem frontmatter`);
  if (!head) continue;
  // Valor numa linha só, entre aspas ou não, ou em bloco dobrado do YAML (`>` ou `|`, com as linhas seguintes recuadas).
  const field = (k: string) => {
    const m = new RegExp(`^${k}:[ \\t]*(.*)$`, 'm').exec(head[1]);
    if (!m) return '';
    if (!/^[>|]-?$/.test(m[1].trim())) return m[1].trim().replace(/^"(.*)"$/, '$1');
    const rest = head[1].slice(m.index + m[0].length + 1).split('\n');
    const body: string[] = [];
    for (const line of rest) {
      if (!/^\s+\S/.test(line)) break;
      body.push(line.trim());
    }
    return body.join(' ');
  };
  ok(field('name') === name, `${path}: name "${field('name')}" difere da pasta`);
  const desc = field('description');
  ok(desc.length >= 40 && desc.length <= 1024, `${path}: descrição com ${desc.length} caracteres (de 40 a 1024)`);
  ok(readme.includes(`\`${name}\``), `${skillsDir}README.md não cita a skill \`${name}\``);
}
for (const name of OWN) {
  ok(skills.includes(name), `a skill do projeto \`${name}\` não existe em ${skillsDir}`);
  ok(agents.includes(`\`${name}\``), `o AGENTS.md não cita a skill \`${name}\``);
}

// --- todo gancho window.__* de src/debugHooks.ts aparece em algum arquivo de docs/ (a tabela fica em docs/GANCHOS.md)
// Os ganchos são postos de dois jeitos: `(window as ...).__x =` e `sceneHooks.__x =` (os da conferência de cena).
const hooks = [...read('src/debugHooks.ts').matchAll(/(?:\}\)|sceneHooks)\.(__\w+) =/g)].map((m) => m[1]);
ok(hooks.length > 40, `só ${hooks.length} ganchos achados em src/debugHooks.ts: a leitura dos ganchos parou de funcionar`);
// O mesmo nome posto duas vezes: o segundo apaga o primeiro sem aviso (o `__land` da Terra ficou assim de 02/12 a 12/12).
const twice = hooks.filter((h, i) => hooks.indexOf(h) !== i);
ok(!twice.length, `gancho posto duas vezes em src/debugHooks.ts: ${[...new Set(twice)].join(', ')}`);
const docs = DOCS.filter((d) => has(`docs/${d}.md`)).map((d) => read(`docs/${d}.md`)).join('\n');
for (const h of new Set(hooks)) ok(new RegExp(`\\b${h}\\b`).test(docs), `o gancho ${h} de src/debugHooks.ts não está em docs/GANCHOS.md`);

// --- o número do `SAVE_VERSION` citado no AGENTS.md é o do código
const saveCode = /export const SAVE_VERSION = (\d+)/.exec(read('src/ui/save.ts'));
ok(!!saveCode, 'não achei `export const SAVE_VERSION = n` em src/ui/save.ts');
const saveCited = [...agents.matchAll(/`SAVE_VERSION` (\d+)/g)];
ok(saveCited.length > 0, 'o AGENTS.md não cita mais o número do `SAVE_VERSION` (`` `SAVE_VERSION` N ``): a conferência não confere nada');
for (const m of saveCited) {
  ok(m[1] === saveCode?.[1], `o AGENTS.md diz \`SAVE_VERSION\` ${m[1]}, e src/ui/save.ts tem ${saveCode?.[1]}`);
}

if (fails) {
  console.error(`${fails} falha(s) em tests/agents.ts`);
  process.exit(1);
}
console.log(`manual dos agentes: ok (AGENTS.md com ${(bytes / 1024).toFixed(1)} KB, ${cited.size} caminhos, ${skills.length} skills, ${new Set(hooks).size} ganchos)`);
