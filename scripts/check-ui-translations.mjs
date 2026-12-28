import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.join(root, 'frontend/src');
const catalogue = language => JSON.parse(fs.readFileSync(path.join(sourceRoot, `i18n/local/${language}/ui.ts`), 'utf8').replace(/^export default /, '').trim().replace(/;$/, '').split('\n').filter(line => !line.trimStart().startsWith('//')).join('\n'));
const english = catalogue('en');
const khmer = catalogue('km');
const errors = [];
let files = 0;
let references = 0;
const normalize = text => text.replace(/&(amp|quot|apos|lt|gt|nbsp);/g, (_, entity) => ({ amp: '&', quot: '\"', apos: "'", lt: '<', gt: '>', nbsp: ' ' }[entity])).replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number))).replace(/\s+/g, ' ').trim();
const isUiText = value => { const text = normalize(value); return /[A-Za-z]{2}/.test(text) && !/[\u1780-\u17ff]/.test(text) && text.length <= 1000 &&
  !/^https?:\/\/\S*$|^[\w.+-]+@[\w.-]+\.[a-z]{2,}$|^\.[a-z]{2,5}$|^\/[\w/-]+$/.test(text) &&
  !/^(HRM(_OPS)?( Logo)?|HRSystem|Samaki|English|PDF|Excel|CSV|XLSX|API|ID|USD|KHR|GPS|SMS|OTP|PIN|ZKTeco|Telegram|Google|Facebook|LinkedIn|Microsoft|SMTP|Redis|S3|IP|QR|JSON|AM|PM|TCP\/IP|DD\/MM\/YYYY)$/i.test(text); };
const attributes = new Set(['label', 'title', 'description', 'subtitle', 'placeholder', 'aria-label', 'alt', 'emptyMessage', 'loadingText', 'confirmLabel', 'cancelLabel', 'buttonText', 'tooltip', 'helperText']);

function scan(file) {
  files++;
  const source = fs.readFileSync(file, 'utf8');
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const fail = (node, message) => errors.push(`${path.relative(root, file)}:${tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1} ${message}`);
  function visit(node) {
    if (ts.isJsxText(node) && isUiText(normalize(node.text))) fail(node, `Untranslated JSX text: ${normalize(node.text)}`);
    if (ts.isJsxAttribute(node) && attributes.has(node.name.getText(tree)) && node.initializer && ts.isStringLiteral(node.initializer) && isUiText(node.initializer.text)) fail(node, `Untranslated attribute: ${node.initializer.text}`);
    if (ts.isCallExpression(node) && /^(\$ui|tx|appUiText|uiText|arrayUiText)$/.test(node.expression.getText(tree)) && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) {
      const text = normalize(node.arguments[0].text);
      references++;
      if (isUiText(text) && (!english[`ui.${text}`] || !khmer[`ui.${text}`])) fail(node, `Missing English/Khmer catalogue entry: ${text}`);
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
}
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) { if (entry.name !== 'i18n') walk(file); }
    else if (/\.(tsx|ts)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) scan(file);
  }
}
for (const key of new Set([...Object.keys(english), ...Object.keys(khmer)])) if (!english[key]?.trim() || !khmer[key]?.trim()) errors.push(`Incomplete translation pair: ${key}`);
walk(sourceRoot);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else console.log(`PASS: ${files} source files, ${references} literal UI references, ${Object.keys(khmer).length} paired labels. No untranslated static JSX labels or UI attributes.`);
