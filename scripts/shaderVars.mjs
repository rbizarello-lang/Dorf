// Conta do shader feita só dentro de um ramo e lida fora dele (invariante 9): o three escreve o valor de um nó no lugar do primeiro
// uso; quando ele é um `If`, quem o lê depois, fora dali, recebe zero onde o ramo não rodou, sem erro nenhum. Foi assim que as faixas
// das tulipas sumiram (#307). `src` é o GLSL gerado; devolve as variáveis (também as cópias da normal,
// `NORMAL_nodeVar`) lidas sem que todo caminho até ali as tenha escrito.
export function branchOnly(src) {
  const at = src.search(/\bvoid main\s*\(/), bad = new Set();
  // Cada bloco aberto guarda o que foi escrito nele; `then` é o que o ramo do `if` deixou para o `else` comparar.
  const open = [{ set: new Set() }];
  for (const raw of src.slice(at).split('\n')) {
    const line = raw.trim();
    if (line.startsWith('}')) {
      const { set, kind, then } = open.pop(), up = open.at(-1).set;
      if (/\belse\b/.test(line)) {
        // Numa fila de `else if` só vale o que todos os ramos até aqui escreveram, e só o `else` final a fecha.
        open.push({ set: new Set(), kind: /\belse if\b/.test(line) ? 'if' : 'else', then: then ? new Set([...set].filter((v) => then.has(v))) : set });
        continue;
      }
      // Escrito nos dois ramos vale depois deles; laço e bloco solto valem sempre; `if` sozinho não vale.
      for (const v of set) if (kind === 'else' ? then.has(v) : kind !== 'if') up.add(v);
      continue;
    }
    const [, name, part, rest] = /^((?:[A-Z]+_)?nodeVar\d+)(\.\w+)? = (.*)$/.exec(line) ?? [null, null, null, line];
    for (const [v] of (part ? line : rest).matchAll(/\b(?:[A-Z]+_)?nodeVar\d+\b/g)) if (v !== (part && name) && !open.some((b) => b.set.has(v))) bad.add(v);
    if (name) open.at(-1).set.add(name);
    if (line.endsWith('{')) open.push({ set: new Set(), kind: /^if\b/.test(line) ? 'if' : 'bloco' });
  }
  return [...bad];
}
