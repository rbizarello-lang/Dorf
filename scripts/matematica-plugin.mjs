// Todas as referências no módulo apontam às mesmas funções nativas (e ao mesmo `Math.PI`, que é constante).
// Se aparecer um parâmetro, variável ou atribuição com o mesmo nome,
// conserva o módulo original. Math.random leva apelido que o chama na hora (são centenas de chamadas), e continua substituível em testes.
// Função que vai por texto para outro lugar (`f.toString()`, o worker das cáusticas em `noise.ts`) fica como estava: lá os apelidos não existem. Só a forma `nome.toString()` é reconhecida.
import { Visitor } from 'vite';

const names = 'max min sin cos hypot floor abs round sqrt pow atan2 sign ceil exp log2 acos tan imul PI random'.split(' ');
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
  const calls = [], functions = [], asText = new Set();
  const check = node => { if (conflicts(node)) skip = true; };
  const fn = node => {
    check(node.id);
    node.params.forEach(check);
    if (node.id) functions.push({ name: node.id.name, start: node.start, end: node.end });
  };
  const loop = n => { if (n.left.type !== 'VariableDeclaration') check(n.left); };
  new Visitor({
    // O número pi é lido, não chamado: a leitura vira apelido em qualquer lugar (atribuir a ele já faz `check` desistir).
    MemberExpression(n) {
      if (!n.computed && !n.optional && n.object.type === 'Identifier' && n.object.name === 'Math' && n.property.name === 'PI') calls.push({ start: n.start, end: n.end, name: 'PI' });
    },
    ForOfStatement: loop, ForInStatement: loop,
    FunctionDeclaration: fn, FunctionExpression: fn, ArrowFunctionExpression: fn,
    VariableDeclarator: n => { check(n.id); if (n.init && /Function/.test(n.init.type)) functions.push({ name: n.id.name, start: n.init.start, end: n.init.end }); },
    CatchClause: n => check(n.param),
    ClassDeclaration: n => check(n.id), ClassExpression: n => check(n.id),
    ImportDeclaration: n => n.specifiers.forEach(s => check(s.local)),
    AssignmentExpression: n => check(n.left), UpdateExpression: n => check(n.argument),
    UnaryExpression: n => { if (n.operator === 'delete') check(n.argument); },
    CallExpression({ callee, arguments: args }) {
      if (args.some(a => a.type === 'Identifier' && a.name === 'Math')) skip = true;
      if (!args.length && callee.type === 'MemberExpression' && callee.property.name === 'toString' && callee.object.type === 'Identifier') asText.add(callee.object.name);
      if (callee.type !== 'MemberExpression' || callee.computed || callee.optional || callee.object.type !== 'Identifier' || callee.object.name !== 'Math') return;
      const name = callee.property.name;
      if (aliases.has(name) && name !== 'PI') calls.push({ start: callee.start, end: callee.end, name });
    },
  }).visit(ast);
  const whole = functions.filter(f => asText.has(f.name));
  const kept = calls.filter(c => !whole.some(f => c.start >= f.start && c.end <= f.end));
  if (skip || !kept.length) return code;
  kept.sort((a, b) => a.start - b.start);
  let out = '', pos = 0;
  for (const { start, end, name } of kept) {
    if (start < pos || code.slice(start, end) !== 'Math.' + name) return code;
    out += code.slice(pos, start) + aliases.get(name);
    pos = end;
  }
  out += code.slice(pos);
  // Antes de emitir o arquivo, desfaça só os apelidos e compare byte a byte.
  const undo = new Map([...aliases].map(([name, alias]) => [alias, 'Math.' + name]));
  if (out.replace(/M\$[a-z]/g, alias => undo.get(alias) ?? alias) !== code) return code;
  const used = new Set(kept.map(c => c.name));
  return 'const ' + [...aliases].filter(([n]) => used.has(n)).map(([n, alias]) => alias + (n === 'random' ? '=()=>Math.random()' : '=Math.' + n)).join(',') + ';' + out;
}
