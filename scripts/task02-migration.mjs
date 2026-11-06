import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const out = 'server/docs/task02';
const backup = '.task02-baseline';
const moves = new Map();
for (const name of ['employee', 'employee-profile', 'employee-mutation', 'employee-bulk-delete', 'employee-duplicate', 'employee-rate-item', 'employee-settings', 'employee-shift']) {
  for (const [folder,suffix] of [['controllers','controller'],['services','service']]) moves.set(`server/${folder}/${name}.${suffix}.ts`, `server/modules/employees/${folder}/${name}.${suffix}.ts`);
}
for (const name of ['employee','employee-fields','employee-mutations','employee-rate-items']) moves.set(`server/routes/employees/${name}.routes.ts`, `server/modules/employees/routes/${name}.routes.ts`);
for (const name of ['employee','employee-settings']) moves.set(`server/validators/${name}.validator.ts`, `server/modules/employees/validators/${name}.validator.ts`);
moves.set('server/models/employee.repository.ts','server/modules/employees/repositories/employee.repository.ts');
moves.set('server/services/employee-update-policy.ts','server/modules/employees/policies/employee-update-policy.ts');
moves.set('server/services/employee-projection.ts','server/modules/employees/mappers/employee-projection.ts');
for (const name of ['employee-update-policy','employee-projection']) moves.set(`server/tests/unit/${name}.test.ts`,`server/modules/employees/tests/${name}.test.ts`);
const slash = s => s.split(path.sep).join('/');
const resolve = (file,spec) => slash(path.normalize(path.join(path.dirname(file),spec))).replace(/\.js$/,'.ts');
function walk(dir) {
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e => ['node_modules','dist','docs'].includes(e.name)?[]:e.isDirectory()?walk(path.join(dir,e.name)):/\.(ts|mjs)$/.test(e.name)?[slash(path.join(dir,e.name))]:[]);
}
const files=walk('server');
const imports=s=>[...s.matchAll(/(?:from\s*|import\s*\(|export\s*\*\s*from\s*)['"]([^'"]+)['"]/g)].map(m=>m[1]);
if(process.argv[2]==='prepare') {
  if(fs.existsSync(backup)) throw Error('Refusing to overwrite baseline');
  fs.mkdirSync(backup);fs.mkdirSync(out,{recursive:true});
  const sources=Object.fromEntries(files.map(file=>[file,fs.readFileSync(file,'utf8')]));
  fs.writeFileSync(`${backup}/sources.json`,JSON.stringify(sources));
  fs.writeFileSync(`${backup}/configs.json`,JSON.stringify(Object.fromEntries(['server/package.json','server/jest.config.cjs','server/jest.e2e.config.cjs'].map(f=>[f,fs.readFileSync(f,'utf8')]))));
  const inventory=Object.entries(sources).map(([file,source])=>({file,imports:imports(source),exports:source.split('\n').filter(l=>/^export\b/.test(l)),queries:[...source.matchAll(/(?:prisma|tx)\.([\w$]+)(?:\.([\w$]+))?/g)].map(m=>m[0]),routes:source.split('\n').filter(l=>/\.(use|get|post|put|patch|delete|route)\(/.test(l))}));
  fs.writeFileSync(`${out}/baseline-inventory.json`,JSON.stringify(inventory,null,2));
  const rows=[...moves].map(([old,dest])=>`| ${old} | ${dest} | ${files.filter(f=>imports(sources[f]).some(s=>s.startsWith('.')&&resolve(f,s)===old)).join(', ')} |`);
  fs.writeFileSync(`${out}/file-map.md`,`# Task 02 file map\n\nOwner: Employees. Employee relations and employment contracts remain in their current domains; shared database, guards, cache, base repository/controller and module-access policy stay in place. The employee shift reader moves with its controller while its existing reference/managed-shifts mount is preserved. Existing repositories are moved, not redesigned.\n\n| Old path | New path | Consumers |\n|---|---|---|\n${rows.join('\n')}\n`);
  console.log(`Saved ${files.length} source files and ${moves.size}-file map before migration.`);
} else if(process.argv[2]==='move') {
  const sources=JSON.parse(fs.readFileSync(`${backup}/sources.json`,'utf8'));
  for(const [old,source] of Object.entries(sources)) {
    const dest=moves.get(old)||old;
    if(moves.has(old)&&fs.existsSync(dest)) throw Error(`Destination exists: ${dest}`);
    const ast=ts.createSourceFile(old,source,ts.ScriptTarget.Latest,true);const edits=[];
    function visit(node) {
      if(ts.isStringLiteral(node)&&node.text.startsWith('.')&&(((ts.isImportDeclaration(node.parent)||ts.isExportDeclaration(node.parent))&&node.parent.moduleSpecifier===node)||(ts.isCallExpression(node.parent)&&node.parent.expression.kind===ts.SyntaxKind.ImportKeyword))) {
        const next=moves.get(resolve(old,node.text))||resolve(old,node.text);
        let spec=slash(path.relative(path.dirname(dest),next)).replace(/\.ts$/,'.js');if(!spec.startsWith('.'))spec='./'+spec;
        if(spec!==node.text)edits.push([node.getStart(ast)+1,node.end-1,spec]);
      }
      ts.forEachChild(node,visit);
    }
    visit(ast);let next=source;
    for(const [a,b,value] of edits.sort((a,b)=>b[0]-a[0]))next=next.slice(0,a)+value+next.slice(b);
    if(moves.has(old)||edits.length){fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,next.replace(/\r\n/g,'\n'));}
  }
  for(const [old,dest] of moves) {
    if(old.includes('/tests/')){fs.unlinkSync(old);continue;}
    let spec=slash(path.relative(path.dirname(old),dest)).replace(/\.ts$/,'.js');if(!spec.startsWith('.'))spec='./'+spec;
    const ast=ts.createSourceFile(dest,fs.readFileSync(dest,'utf8'),ts.ScriptTarget.Latest,true);const values=[],types=[];
    for(const node of ast.statements)if(node.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)) {
      if(ts.isVariableStatement(node))for(const decl of node.declarationList.declarations)values.push(decl.name.getText(ast));
      else if(node.name)(ts.isInterfaceDeclaration(node)||ts.isTypeAliasDeclaration(node)?types:values).push(node.name.text);
    }
    fs.writeFileSync(old,`// Compatibility export; implementation lives in ${dest}.\n`+(values.length?`export { ${values.join(', ')} } from '${spec}';\n`:'')+(types.length?`export type { ${types.join(', ')} } from '${spec}';\n`:''));
  }
  fs.writeFileSync('server/modules/employees/index.ts',"export { employeeRoutes } from './routes/employee.routes.js';\nexport { employeeService, EmployeeService } from './services/employee.service.js';\nexport { projectEmployee } from './mappers/employee-projection.js';\nexport { employeeShiftController } from './controllers/employee-shift.controller.js';\n");
  const central='server/routes/index.ts';fs.writeFileSync(central,fs.readFileSync(central,'utf8').replace('../modules/employees/routes/employee.routes.js','../modules/employees/index.js'));
  console.log('Moved Employees and updated imports with compatibility exports.');
} else if(process.argv[2]==='verify') {
  const sources=JSON.parse(fs.readFileSync(`${backup}/sources.json`,'utf8'));
  const strip=s=>s.replace(/(?:from\s*|import\s*\(|export\s*\*\s*from\s*)['"][^'"]+['"]/g,'MODULE').replace(/\r\n/g,'\n');
  for(const [old,source] of Object.entries(sources))if(strip(source)!==strip(fs.readFileSync(moves.get(old)||old,'utf8')))throw Error(`Non-import change: ${old}`);
  console.log(`PASS: all ${Object.keys(sources).length} baseline sources have identical statements except module specifiers/line endings.`);
  if(fs.readFileSync(`${out}/baseline-routes.json`,'utf8')!==fs.readFileSync(`${out}/final-routes.json`,'utf8'))throw Error('Route/OpenAPI changed');
  console.log('PASS: ordered route/middleware and OpenAPI captures identical under both API mounts.');
  function diagnostics(file){const b=fs.readFileSync(`${out}/${file}`);return b.toString(b[0]===255&&b[1]===254?'utf16le':'utf8').split('\n').filter(l=>l.includes('error TS')).map(line=>{for(const [old,dest]of moves)if(line.startsWith(old.slice(7)))line=dest.slice(7)+line.slice(old.length-7);return line.trim();}).sort();}
  if(JSON.stringify(diagnostics('baseline-types.txt'))!==JSON.stringify(diagnostics('final-types.txt')))throw Error('TypeScript diagnostics changed');
  console.log(`PASS: same ${diagnostics('final-types.txt').length} existing TypeScript diagnostics after relocation.`);
  function cycles(sourceFiles) {
    const graph=Object.fromEntries(Object.entries(sourceFiles).map(([file,source])=>[file,imports(source).filter(s=>s.startsWith('.')).map(s=>resolve(file,s)).filter(f=>f in sourceFiles)]));
    let count=0;const indexes=new Map(),low=new Map(),stack=[],active=new Set(),groups=[];
    function visit(file){indexes.set(file,count);low.set(file,count++);stack.push(file);active.add(file);for(const next of graph[file]){if(!indexes.has(next)){visit(next);low.set(file,Math.min(low.get(file),low.get(next)));}else if(active.has(next))low.set(file,Math.min(low.get(file),indexes.get(next)));}if(low.get(file)===indexes.get(file)){const group=[];let next;do{next=stack.pop();active.delete(next);group.push(next);}while(next!==file);if(group.length>1)groups.push(group);}}
    for(const file of Object.keys(graph))if(!indexes.has(file))visit(file);
    return groups;
  }
  const before=cycles(sources),after=cycles(Object.fromEntries(files.map(file=>[file,fs.readFileSync(file,'utf8')])));
  fs.writeFileSync(`${out}/dependency-cycles.json`,JSON.stringify({baseline:before,final:after},null,2));
  console.log(`Relative source import cycles: baseline ${before.length}, final ${after.length}.`);
}
