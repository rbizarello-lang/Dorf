// Confere a trava da `main` (.claude/hooks/guard-main.mjs): `node scripts/guard-main.test.mjs`.
// Monta um repositório de mentira numa pasta temporária, chama o gancho como o Claude Code chama
// (o evento em JSON pela entrada padrão) e compara com a tabela abaixo: true = recusa.
// Roda à mão, ao mexer no gancho; fora do `npm test` (precisa do git e escreve fora do projeto).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const hook = path.resolve(import.meta.dirname, '..', '.claude', 'hooks', 'guard-main.mjs');
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-main-'));
const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-fora-'));
const run = (command, cwd = repo) => {
  const r = spawnSync('node', [hook], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd }), encoding: 'utf8' });
  return r.stdout.includes('"deny"');
};
const git = (...a) => spawnSync('git', a, { cwd: repo });
git('init', '-q', '-b', 'main');
git('-c', 'user.email=teste@exemplo.invalid', '-c', 'user.name=teste', 'commit', '-q', '--allow-empty', '-m', 'início');
git('branch', 'feat');
const cases = (branch, list) => { git('checkout', '-q', branch); let bad = 0; for (const [cmd, want] of list) { const got = run(cmd); if (got !== want) { bad++; console.log(`ERRO [${branch}] esperava ${want ? 'recusa' : 'passa'}: ${cmd.slice(0, 110).replace(/\n/g, '⏎')}`); } } console.log(`${branch}: ${list.length - bad}/${list.length}`); return bad; };
let bad = 0;
bad += cases('feat', [
  ['git commit -m "x"', false],
  ['git merge origin/main', false],
  ['git merge --no-edit FETCH_HEAD', false],
  ['git push -u origin feat', false],
  ['git push', false],
  ['git push origin HEAD', false],
  ['git push origin main', true],
  ['git push origin feat:main', true],
  ['git push origin HEAD:refs/heads/main', true],
  ['git push --force origin +main', true],
  ['git push origin :main', true],
  ['git push --all origin', true],
  ['git push origin feature/main-menu', false],
  ['git push origin main-menu', false],
  ['git checkout main && git merge feat', true],
  ['git switch main; git merge --no-ff feat', true],
  ['git checkout main && git pull && git merge --ff-only origin/main', false],
  ['git checkout main && git pull --ff-only && git checkout feat && git merge main', false],
  ['git checkout main -- docs/screens/ && git commit -m "x"', false],
  ['git checkout -b nova main && git commit -m x', false],
  ['git switch -c nova && git commit -m x', false],
  ['git checkout main && git commit -m x', true],
  ['gh pr merge 12 --squash', true],
  ['gh pr merge', true],
  ['gh pr create --title x --body y', true],
  ['gh pr create --draft --title x --body y', false],
  ['gh pr view 12', false],
  ['gh api -X PUT repos/o/r/pulls/12/merge', true],
  ['gh api repos/o/r/pulls/12/merge -X PUT -f merge_method=squash', true],
  ['gh api repos/o/r/pulls/12/ccr/auto_merge -X PUT -f merge_method=squash', true],
  ['gh api repos/o/r/pulls/12/ccr/auto_merge -X DELETE', false],
  ['gh api repos/o/r/pulls -f title="T" -f head=feat -f base=main -f body="B"', true],
  ['gh api repos/o/r/pulls -f title="T" -f head=feat -f base=main -F draft=true -f body="cita gh pr merge e git push origin main"', false],
  ['gh api repos/o/r/pulls/12', false],
  ['gh api repos/o/r/pulls?state=open', false],
  ['gh api repos/o/r/pulls/12 -X PATCH -f title="novo"', false],
  ['gh api repos/o/r/pulls/12/ccr/ready_for_review -X POST', false],
  ['git commit -m "$(cat <<\'EOF\'\nTrava a main\n\nRecusa "gh pr merge" e:\ngit push origin main\ngh pr merge 3\nEOF\n)"', false],
  ['cat > x.md <<EOF\ngh pr merge 3\ngit push origin main\nEOF\ngit push -u origin feat', false],
  ['cat > x.md <<EOF\ntexto\nEOF\ngit push origin main', true],
  ['echo "git push origin main; gh pr merge"', false],
  ["echo 'a' && echo 'gh pr merge 1'", false],
  ['FOO=1 git push origin main', true],
  ['(cd . && git push origin main)', true],
  ['git -C . push origin main', true],
  ['npm run check && git add -A && git commit -m "x" && git push -u origin feat', false],
  ['ls | grep main', false],
]);
bad += cases('main', [
  ['git commit -m "x"', true],
  ['git commit --allow-empty -m "x"', true],
  ['git merge feat', true],
  ['git merge --ff-only origin/main', false],
  ['git pull', false],
  ['git push', true],
  ['git push origin', true],
  ['git push origin HEAD', true],
  ['git push -u origin feat', false],
  ['git switch -c nova && git commit -m x', false],
  ['git checkout feat && git commit -m x', false],
  ['git checkout feat && git merge main', false],
  ['git status', false],
  ['git log --oneline -3', false],
]);
// fora de um repositório e entrada torta: nunca trava
const r1 = run('git commit -m x', outside); if (r1) { bad++; console.log('ERRO fora do repo'); }
const r2 = spawnSync('node', [hook], { input: 'lixo', encoding: 'utf8' }); if (r2.stdout || r2.status !== 0) { bad++; console.log('ERRO entrada torta', r2.status, r2.stdout, r2.stderr); }
const r3 = run(`cd ${repo} && git commit -m x`, outside); if (!r3) { bad++; console.log('ERRO cd para o repo na main'); }
fs.rmSync(repo, { recursive: true, force: true });
fs.rmSync(outside, { recursive: true, force: true });
console.log(bad ? `FALHAS: ${bad}` : 'tudo certo');
process.exit(bad ? 1 : 0);
