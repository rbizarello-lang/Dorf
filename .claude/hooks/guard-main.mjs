// Trava da `main` (gancho PreToolUse do Bash, ligado em .claude/settings.json).
// A regra do projeto é: a `main` só muda por merge do Roger, e todo PR nasce em rascunho
// (docs/SINCRONIA.md). Skills de fluxo de trabalho (o Superpowers, por exemplo) oferecem
// "merge local na base" e "abrir PR" ao terminar; este gancho recusa o que foge da regra e diz
// ao agente o que fazer no lugar. Recusa:
//   - merge de PR (`gh pr merge`, `gh api .../pulls/N/merge`, ligar o auto-merge);
//   - `git push` para a `main` (ou sem destino, estando na `main`; `--all` e `--mirror`);
//   - `git commit` e `git merge` com a `main` local como branch atual (menos `--ff-only`);
//   - PR criado fora de rascunho.
// É uma cerca contra o descuido, não uma barreira de segurança: lê o comando como texto, e o que
// não entender deixa passar. Qualquer erro aqui também deixa passar (nunca trava o trabalho).
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const MAIN = 'main';
const WHY = ' A `main` só muda por merge do Roger (AGENTS.md, "Skills e ferramentas de agente").';

// Separa o comando em comandos simples, cada um já em palavras: respeita aspas, barra invertida
// e pula o corpo dos heredocs (texto de commit e de PR pode citar `gh pr merge` à vontade).
function split(cmd) {
  const out = [];
  let words = [];
  let word = null;
  const pending = []; // delimitadores de heredoc à espera da próxima quebra de linha
  const endWord = () => { if (word !== null) { words.push(word); word = null; } };
  const endCmd = () => { endWord(); if (words.length) out.push(words); words = []; };
  const heredoc = (i) => {
    const m = /^<<(-?)\s*(['"]?)([\w.-]+)\2/.exec(cmd.slice(i, i + 80));
    return m && { tag: m[3], tabs: m[1] === '-', len: m[0].length };
  };
  // `nl` é a quebra de linha que antecede o corpo; devolve a posição da quebra depois do último delimitador.
  const skipBody = (nl, docs) => {
    let i = nl < 0 ? cmd.length : nl;
    for (const { tag, tabs } of docs) {
      while (i < cmd.length) {
        const next = cmd.indexOf('\n', i + 1);
        const line = cmd.slice(i + 1, next < 0 ? cmd.length : next);
        i = next < 0 ? cmd.length : next;
        if ((tabs ? line.replace(/^\t+/, '') : line) === tag) break;
      }
    }
    return i;
  };
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (c === '\\') { word = (word ?? '') + (cmd[++i] ?? ''); continue; }
    if (c === "'") {
      const j = cmd.indexOf("'", i + 1);
      const end = j < 0 ? cmd.length : j;
      word = (word ?? '') + cmd.slice(i + 1, end);
      i = end;
      continue;
    }
    if (c === '"') {
      word ??= '';
      for (i++; i < cmd.length && cmd[i] !== '"'; i++) {
        // O jeito usual de passar o texto do commit: "$(cat <<'EOF' ... EOF)". O corpo pode ter aspas.
        const h = cmd[i] === '<' ? heredoc(i) : null;
        if (h) { i = skipBody(cmd.indexOf('\n', i), [h]); if (i >= cmd.length) break; continue; }
        if (cmd[i] === '\\' && i + 1 < cmd.length) i++;
        word += cmd[i];
      }
      continue;
    }
    const h = c === '<' ? heredoc(i) : null;
    if (h) { endWord(); pending.push(h); i += h.len - 1; continue; }
    if (c === '\n') {
      endCmd();
      i = skipBody(i, pending.splice(0));
      continue;
    }
    if (c === ';' || c === '|' || c === '&' || c === '(' || c === ')') { endCmd(); continue; }
    if (c === ' ' || c === '\t') { endWord(); continue; }
    word = (word ?? '') + c;
  }
  endCmd();
  return out;
}

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const branchOf = (cwd) => { try { return git(cwd, 'rev-parse', '--abbrev-ref', 'HEAD'); } catch { return ''; } };
const isBranch = (cwd, name) => { try { git(cwd, 'rev-parse', '--verify', '--quiet', `refs/heads/${name}`); return true; } catch { return false; } };

function verdict(command, startDir) {
  let cwd = startDir || process.cwd();
  let onMain; // preguiçoso: só pergunta ao git quando um comando precisar
  const main = () => (onMain ??= branchOf(cwd) === MAIN);
  for (let words of split(command)) {
    while (words.length && (/^\w+=/.test(words[0]) || words[0] === '{' || words[0] === 'time')) words = words.slice(1);
    const [bin, ...rest] = words;
    if (bin === 'cd' && rest[0]) { cwd = path.resolve(cwd, rest[0]); onMain = undefined; continue; }
    if (bin === 'git') {
      const args = [...rest];
      while (args.length && args[0].startsWith('-')) {
        const flag = args.shift();
        if (flag === '-C' && args.length) { cwd = path.resolve(cwd, args.shift()); onMain = undefined; } else if (flag === '-c') args.shift();
      }
      const sub = args.shift();
      const plain = args.filter((a) => !a.startsWith('-'));
      if (sub === 'checkout' || sub === 'switch') {
        if (args.some((a) => /^-[bBcC]$/.test(a) || a === '--create' || a === '--orphan' || a === '--detach')) onMain = false;
        else if (args.includes('--') || plain.length !== 1) { /* traz arquivos, não troca de branch */ }
        else if (plain[0] === MAIN) onMain = true;
        else if (isBranch(cwd, plain[0])) onMain = false;
      } else if (sub === 'merge') {
        if (main() && !args.includes('--ff-only') && !args.includes('--abort')) return 'Merge na `main` local recusado.' + WHY + ' Para trazer a `main` para a sua branch, faça o merge estando na branch; para atualizar a `main` local, `git merge --ff-only origin/main`.';
      } else if (sub === 'commit') {
        if (main()) return 'Commit direto na `main` recusado: crie uma branch (`git switch -c <nome>`) e leve por PR em rascunho.' + WHY;
      } else if (sub === 'push') {
        if (args.includes('--all') || args.includes('--mirror')) return '`git push --all`/`--mirror` recusado: envie só a sua branch.' + WHY;
        const refs = plain.slice(1).map((r) => r.replace(/^\+/, ''));
        const toMain = (r) => { const dst = r.includes(':') ? r.slice(r.indexOf(':') + 1) : r; return dst === MAIN || dst === `refs/heads/${MAIN}`; };
        const here = (r) => r === 'HEAD' || r === '@';
        if (refs.some(toMain) || ((!refs.length || refs.some(here)) && main())) return 'Push para a `main` recusado: envie a sua branch (`git push -u origin <branch>`) e abra um PR em rascunho.' + WHY;
      }
    } else if (bin === 'gh') {
      const text = rest.join(' ');
      if (rest[0] === 'pr' && rest[1] === 'merge') return 'Merge de PR recusado: o merge é sempre do Roger. Deixe o PR em rascunho, com a descrição e o que falta.';
      if (rest[0] === 'pr' && rest[1] === 'create' && !rest.includes('--draft') && !rest.includes('-d')) return 'Neste projeto todo PR nasce em rascunho: repita com `--draft`.';
      if (rest[0] === 'api') {
        const del = /(^|\s)(-X|--method)[\s=]?DELETE\b/i.test(text);
        if (/\/pulls\/\d+\/merge\b/.test(text) || (/\bauto_merge\b/.test(text) && !del)) return 'Merge de PR recusado: o merge é sempre do Roger. Deixe o PR em rascunho, com a descrição e o que falta.';
        const creates = rest.some((a) => /(^|\/)repos\/[^/]+\/[^/]+\/pulls$/.test(a)) && rest.some((a) => /^title=/.test(a));
        if (creates && !rest.some((a) => /^draft=true$/.test(a))) return 'Neste projeto todo PR nasce em rascunho: repita com `-F draft=true`.';
      }
    }
  }
  return null;
}

let input = '';
for await (const chunk of process.stdin) input += chunk;
let reason = null;
try {
  const ev = JSON.parse(input);
  if (ev.tool_name === 'Bash' && typeof ev.tool_input?.command === 'string') reason = verdict(ev.tool_input.command, ev.cwd);
} catch { /* entrada que não entendo: deixa passar */ }
if (reason) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
