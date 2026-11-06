import fs from 'node:fs';
import path from 'node:path';
import cp from 'node:child_process';
import ts from 'typescript';

const root = process.cwd();
const out = path.join(root, 'server/docs/task01');
const backup = path.join(root, '.task01-baseline');
const moves = new Map();
for (const name of ['auth', 'admin-auth', 'admin-roles']) {
  moves.set(`server/controllers/${name}.controller.ts`, `server/modules/auth/controllers/${name}.controller.ts`);
}
for (const name of ['auth', 'admin-roles']) moves.set(`server/routes/auth/${name}.routes.ts`, `server/modules/auth/routes/${name}.routes.ts`);
for (const name of ['auth', 'admin-auth', 'admin-roles', 'token', 'otp', 'password-reset', 'webauthn']) moves.set(`server/services/${name}.service.ts`, `server/modules/auth/services/${name}.service.ts`);
moves.set('server/services/role-grant-policy.ts', 'server/modules/auth/policies/role-grant-policy.ts');
moves.set('server/models/auth.repository.ts', 'server/modules/auth/repositories/auth.repository.ts');
moves.set('server/validators/auth.validator.ts', 'server/modules/auth/validators/auth.validator.ts');
moves.set('server/tests/unit/role-grant-policy.test.ts', 'server/modules/auth/tests/role-grant-policy.test.ts');
moves.set('server/middleware/guards/auth.middleware.ts', 'server/shared/middleware/auth.middleware.ts');
const slash = p => p.split(path.sep).join('/');
function walk(dir) {
  return fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => ['node_modules','dist','.git','task01'].includes(e.name) ? [] : e.isDirectory() ? walk(path.join(dir,e.name)) : /\.(ts|mjs)$/.test(e.name) ? [slash(path.relative(root,path.join(dir,e.name)))] : []);
}
const files = walk(path.join(root,'server'));
const specifiers = source => [...source.matchAll(/(?:from\s*|import\s*\(|export\s*\*\s*from\s*)['"]([^'"]+)['"]/g)].map(m=>m[1]);
const resolve = (file,spec) => slash(path.normalize(path.join(path.dirname(file), spec))).replace(/\.js$/,'.ts');
const sources = Object.fromEntries(files.map(f=>[f,fs.readFileSync(f,'utf8')]));
const inventory = Object.entries(sources).map(([file,source])=>({file, imports:specifiers(source), exports:source.split('\n').filter(l=>/^export\b/.test(l)), databaseCalls:[...source.matchAll(/(?:prisma|tx)\.([\w$]+)(?:\.([\w$]+))?/g)].map(m=>m[0]), routes:source.split('\n').map((line,i)=>({line:i+1,source:line.trim()})).filter(r=>/\.(?:use|get|post|put|patch|delete|all|route)\(/.test(r.source))}));
if (process.argv[2] === 'prepare') {
  if (fs.existsSync(path.join(out,'file-map.md'))) throw Error('Baseline already exists; refusing to overwrite');
  fs.mkdirSync(backup,{recursive:true}); fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(backup,'sources.json'),JSON.stringify(sources));
  fs.writeFileSync(path.join(backup,'worktree.patch'),cp.execFileSync('git',['diff','--binary']));
  fs.writeFileSync(path.join(out,'baseline-git.txt'),cp.execFileSync('git',['rev-parse','HEAD']));
  fs.writeFileSync(path.join(out,'baseline-inventory.json'),JSON.stringify(inventory,null,2));
  const table = [...moves].map(([old,dest])=>`| ${old} | ${dest} | ${files.filter(f=>specifiers(sources[f]).some(s=>s.startsWith('.')&&resolve(f,s)===old)).join(', ')} |`).join('\n');
  fs.writeFileSync(path.join(out,'file-map.md'),`# Task 01 file map\n\nOwner: auth, except the authentication guard (shared middleware). Existing base repository/controller, database, SMTP, Telegram, cache and settings stay in place.\n\n| Old path | New path | Consumers |\n|---|---|---|\n${table}\n\nLegacy paths retain explicit re-exports for external scripts. Internal consumers will use canonical paths. No new repositories or interfaces are introduced.\n`);
  console.log(`Saved recoverable source snapshot, Git diff, dependency inventory and ${moves.size}-file map before moving files.`);
} else if (process.argv[2] === 'move') {
  if (!fs.existsSync(path.join(out,'file-map.md'))) throw Error('Prepare first');
  for (const [old,dest] of moves) {
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,sources[old]);
  }
  // Rewrite only relative module specifiers; executable statements stay unchanged.
  for (const old of files) {
    const dest=moves.get(old)||old;
    let source=sources[old];
    const ast=ts.createSourceFile(old,source,ts.ScriptTarget.Latest,true);
    const edits=[];
    function visit(node) {
      if (ts.isStringLiteral(node) && node.text.startsWith('.') &&
          ((ts.isImportDeclaration(node.parent)||ts.isExportDeclaration(node.parent)) && node.parent.moduleSpecifier===node || ts.isCallExpression(node.parent)&&node.parent.expression.kind===ts.SyntaxKind.ImportKeyword)) {
        const target=resolve(old,node.text); const next=moves.get(target)||target;
        let spec=slash(path.relative(path.dirname(dest),next)).replace(/\.ts$/,'.js');
        if(!spec.startsWith('.')) spec='./'+spec;
        if(spec!==node.text) edits.push([node.getStart(ast)+1,node.end-1,spec]);
      }
      ts.forEachChild(node,visit);
    }
    visit(ast);
    for(const [a,b,value] of edits.sort((a,b)=>b[0]-a[0])) source=source.slice(0,a)+value+source.slice(b);
    if(moves.has(old)||edits.length) fs.writeFileSync(dest,source);
  }
  for(const [old,dest] of moves) {
    let spec=slash(path.relative(path.dirname(old),dest)).replace(/\.ts$/,'.js'); if(!spec.startsWith('.')) spec='./'+spec;
    // Tests are relocated, not re-exported (avoids duplicate execution).
    if(old.includes('/tests/')) fs.unlinkSync(old);
    else {
      const ast=ts.createSourceFile(dest,fs.readFileSync(dest,'utf8'),ts.ScriptTarget.Latest,true);
      const names=[],types=[];
      for(const statement of ast.statements) if(statement.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)) {
        if(ts.isVariableStatement(statement)) for(const d of statement.declarationList.declarations) names.push(d.name.getText(ast));
        else if(statement.name) (ts.isInterfaceDeclaration(statement)||ts.isTypeAliasDeclaration(statement)?types:names).push(statement.name.text);
      }
      fs.writeFileSync(old,`// Compatibility export; implementation lives in ${dest}.\n`+(names.length?`export { ${names.join(', ')} } from '${spec}';\n`:'')+(types.length?`export type { ${types.join(', ')} } from '${spec}';\n`:''));
    }
  }
  const config='server/tsconfig.json'; const value=JSON.parse(fs.readFileSync(config,'utf8')); value.include.push('modules/**/*','shared/**/*'); fs.writeFileSync(config,JSON.stringify(value,null,2)+'\n');
  fs.writeFileSync('server/modules/auth/index.ts',"export { authRoutes } from './routes/auth.routes.js';\nexport { tokenService, TokenService } from './services/token.service.js';\nexport { adminAuthService, AdminAuthService } from './services/admin-auth.service.js';\nexport { isBranchAdmin, isGlobalAdmin, canGrantRole, canManageAssignment } from './policies/role-grant-policy.js';\nexport type { GrantRole } from './policies/role-grant-policy.js';\n");
  let routes=fs.readFileSync('server/routes/index.ts','utf8'); routes=routes.replace("../modules/auth/routes/auth.routes.js","../modules/auth/index.js"); fs.writeFileSync('server/routes/index.ts',routes);
  console.log('Moved auth implementation and shared authentication guard; updated consumers and compatibility exports.');
} else if(process.argv[2] === 'normalize') {
  for (const file of files) {
    const source=fs.readFileSync(file,'utf8');
    if (file.startsWith('server/modules/auth/') || file.startsWith('server/shared/') || source.includes('modules/auth/') || source.includes('shared/middleware/auth.middleware')) fs.writeFileSync(file,source.replace(/\r\n/g,'\n'));
  }
  console.log('Normalized line endings in relocated files and updated consumers.');
} else if(process.argv[2] === 'verify') {
  const original=JSON.parse(fs.readFileSync(path.join(backup,'sources.json'),'utf8'));
  const strip=s=>s.replace(/(?:from\s*|import\s*\(|export\s*\*\s*from\s*)['"][^'"]+['"]/g,'MODULE').replace(/\r\n/g,'\n');
  for(const [old,source] of Object.entries(original)) {
    const dest=moves.get(old)||old;
    if(strip(source)!==strip(fs.readFileSync(dest,'utf8'))) throw Error(`Non-import change: ${dest}`);
  }
  console.log(`PASS: all ${Object.keys(original).length} existing source files retain identical statements except module specifiers. Includes complete route declarations/order, validators, handlers, Prisma operations and jobs.`);
  const baseline=fs.readFileSync(path.join(out,'baseline-routes.json'),'utf8');
  if(baseline!==fs.readFileSync(path.join(out,'final-routes.json'),'utf8')) throw Error('Route/OpenAPI drift');
  console.log('PASS: ordered route/middleware registrations and OpenAPI contracts are identical, including both API mounts.');
  const readLog=file=>{const bytes=fs.readFileSync(path.join(out,file));return bytes.toString(bytes[0]===255&&bytes[1]===254?'utf16le':'utf8');};
  const diagnostics=file=>readLog(file).split('\n').filter(l=>l.includes('error TS')).map(line=>{
    for(const [old,dest] of moves) if(line.startsWith(old.replace('server/',''))) line=dest.replace('server/','')+line.slice(old.replace('server/','').length);
    return line.trim();
  }).sort();
  if(JSON.stringify(diagnostics('baseline-types.txt'))!==JSON.stringify(diagnostics('final-types.txt'))) throw Error('TypeScript diagnostics changed');
  console.log(`PASS: same ${diagnostics('final-types.txt').length} pre-existing TypeScript diagnostics after mapping moved paths.`);
  const graph=Object.fromEntries(Object.entries(original).map(([file,source])=>[file,specifiers(source).filter(s=>s.startsWith('.')).map(s=>resolve(file,s)).filter(f=>f in original)]));
  let counter=0; const indices=new Map(),low=new Map(),stack=[],active=new Set(),cycles=[];
  function connect(node) {
    indices.set(node,counter); low.set(node,counter++); stack.push(node); active.add(node);
    for(const next of graph[node]) {
      if(!indices.has(next)) {connect(next);low.set(node,Math.min(low.get(node),low.get(next)));}
      else if(active.has(next)) low.set(node,Math.min(low.get(node),indices.get(next)));
    }
    if(low.get(node)===indices.get(node)) {const group=[];let next;do {next=stack.pop();active.delete(next);group.push(next);}while(next!==node);if(group.length>1) cycles.push(group);}
  }
  for(const node of Object.keys(graph)) if(!indices.has(node)) connect(node);
  fs.writeFileSync(path.join(out,'baseline-dependency-cycles.json'),JSON.stringify(cycles,null,2));
  console.log(`Baseline dependency graph: ${cycles.length} cycles (see baseline-dependency-cycles.json).`);
  const manifest=JSON.parse(baseline); const endpoints=[];
  function flatten(entries,prefix='',inherited=[]) {
    let guards=[...inherited];
    for(const entry of entries) {
      const paths=entry.args.filter(a=>a.path!==undefined).map(a=>a.path);
      const middleware=entry.args.filter(a=>a.middleware).map(a=>a.middleware);
      const routers=entry.args.filter(a=>a.router);
      if(entry.method==='use') {
        if(routers.length) for(const mount of paths.length?paths:['']) for(const router of routers) flatten(router.router,prefix+mount,[...guards,...middleware]);
        else if(!paths.length) guards.push(...middleware);
      } else for(const route of paths) endpoints.push({method:entry.method.toUpperCase(),path:prefix+route,order:endpoints.length,middleware:[...guards,...middleware]});
    }
  }
  flatten(manifest.registrations);
  fs.writeFileSync(path.join(out,'endpoints.json'),JSON.stringify(endpoints,null,2));
  console.log(`Expanded ${endpoints.length} endpoint registrations into full paths and inherited middleware (see endpoints.json).`);
}
