// Todas as referências no módulo apontam às mesmas funções nativas (e ao mesmo `Math.PI`, que é constante).
// Se aparecer um parâmetro, variável ou atribuição com o mesmo nome,
// conserva o módulo original. Math.random continua substituível em testes.
import { Visitor } from 'vite';

const names = 'max min sin cos hypot floor abs round sqrt pow atan2 sign ceil exp log2 acos tan imul PI'.split(' ');
const aliases = new Map(names.map((name, i) => [name, 'M$' + String.fromCharCode(97 + i)]));

const reserved = new Set(['Math', ...aliases.values()]);

function conflicts(node) {
  if (!node) return false;
  switch (node.type) {
    case 'Identifier': return reserved.has(node.name);
    case 'MemberExpression': return node.object.name === 'Math' || node.property.name === 'Math';
    case 'AssignmentPattern': return conflicts(node.left);
    case 'ArrayPattern': return node.elements.some(conflicts);
    case 'ObjectPattern': return node.properties.some(p => conflicts(p.value ?? p));
    case 'RestElement': return conflicts(node.argument);
    default: return true;
  }
}

export function atalhos(code, ast) {
  if ([...aliases.values()].some(alias => code.includes(alias))) return code;
  let skip = false;
  const calls = [];
  const check = node => { if (conflicts(node)) skip = true; };
  const fn = node => { check(node.id); node.params.forEach(check); };
  const loop = n => { if (n.left.type !== 'VariableDeclaration') check(n.left); };
  new Visitor({
    // O número pi é lido, não chamado: a leitura vira apelido em qualquer lugar (atribuir a ele já faz `check` desistir).
    MemberExpression(n) {
      if (!n.computed && !n.optional && n.object.type === 'Identifier' && n.object.name === 'Math' && n.property.name === 'PI') calls.push({ start: n.start, end: n.end, name: 'PI' });
    },
    ForOfStatement: loop, ForInStatement: loop,
    FunctionDeclaration: fn, FunctionExpression: fn, ArrowFunctionExpression: fn,
    VariableDeclarator: n => check(n.id), CatchClause: n => check(n.param),
    ClassDeclaration: n => check(n.id), ClassExpression: n => check(n.id),
    ImportDeclaration: n => n.specifiers.forEach(s => check(s.local)),
    AssignmentExpression: n => check(n.left), UpdateExpression: n => check(n.argument),
    UnaryExpression: n => { if (n.operator === 'delete') check(n.argument); },
    CallExpression({ callee, arguments: args }) {
      if (args.some(a => a.type === 'Identifier' && a.name === 'Math')) skip = true;
      if (callee.type !== 'MemberExpression' || callee.computed || callee.optional || callee.object.type !== 'Identifier' || callee.object.name !== 'Math') return;
      const name = callee.property.name;
      if (aliases.has(name) && name !== 'PI') calls.push({ start: callee.start, end: callee.end, name });
    },
  }).visit(ast);
  if (skip || !calls.length) return code;
  calls.sort((a, b) => a.start - b.start);
  let out = '', pos = 0;
  for (const { start, end, name } of calls) {
    if (start < pos || code.slice(start, end) !== 'Math.' + name) return code;
    out += code.slice(pos, start) + aliases.get(name);
    pos = end;
  }
  out += code.slice(pos);
  // Antes de emitir o arquivo, desfaça só os apelidos e compare byte a byte.
  const undo = new Map([...aliases].map(([name, alias]) => [alias, 'Math.' + name]));
  if (out.replace(/M\$[a-z]/g, alias => undo.get(alias) ?? alias) !== code) return code;
  const used = new Set(calls.map(c => c.name));
  return 'const ' + [...aliases].filter(([n]) => used.has(n)).map(([n, alias]) => alias + '=Math.' + n).join(',') + ';' + out;
}
