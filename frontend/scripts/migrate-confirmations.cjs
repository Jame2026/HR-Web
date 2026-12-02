const ts = require('typescript');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../src');
const files = [];
function walk(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) walk(full);
    else if (/\.tsx?$/.test(item.name)) files.push(full);
  }
}
walk(root);
let total = 0;
for (const file of files) {
  if (file.endsWith('ConfirmationHost.tsx') || file.endsWith('confirmation.ts')) continue;
  const source = fs.readFileSync(file, 'utf8');
  if (!/\bconfirm\s*\(/.test(source)) continue;
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const edits = [];
  const asyncPositions = new Set();
  function visit(node) {
    if (ts.isCallExpression(node) && (node.expression.getText(ast) === 'confirm' || node.expression.getText(ast) === 'window.confirm')) {
      let parent = node.parent;
      while (parent && !ts.isArrowFunction(parent) && !ts.isFunctionExpression(parent) && !ts.isFunctionDeclaration(parent) && !ts.isMethodDeclaration(parent)) parent = parent.parent;
      if (!parent) throw new Error(`No function for ${file}:${node.getStart(ast)}`);
      if (!parent.modifiers?.some(mod => mod.kind === ts.SyntaxKind.AsyncKeyword)) {
        const position = parent.getStart(ast);
        asyncPositions.add(position);
      }
      edits.push({ start: node.expression.getStart(ast), end: node.expression.getEnd(), text: 'await confirmAction' });
      total++;
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  if (!edits.length) continue;
  for (const position of asyncPositions) edits.push({ start: position, end: position, text: 'async ' });
  edits.push({ start: 0, end: 0, text: `import { confirmAction } from '@/shared/components/ui/confirmation';\n` });
  let output = source;
  for (const edit of edits.sort((a, b) => b.start - a.start || b.end - a.end)) output = output.slice(0, edit.start) + edit.text + output.slice(edit.end);
  fs.writeFileSync(file, output);
}
console.log(`Migrated ${total} confirmation calls`);
