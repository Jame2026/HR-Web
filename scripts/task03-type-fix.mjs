import fs from 'node:fs';
import ts from 'typescript';
const bytes=fs.readFileSync('server/docs/task03/final-types.txt');
const log=bytes.toString(bytes[0]===255?'utf16le':'utf8');
const files=[...new Set([...log.matchAll(/^([^\r\n(]+\.ts)\(\d+,\d+\): error TS/gm)].map(m=>'server/'+m[1]))];
for(const file of files){
 const source=fs.readFileSync(file,'utf8'); const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);const edits=[];
 function visit(n){if(ts.isPropertyAccessExpression(n)&&ts.isPropertyAccessExpression(n.expression)&&n.expression.expression.getText(ast)==='req'&&n.expression.name.text==='params') edits.push([n.getStart(ast),n.end]);ts.forEachChild(n,visit)}
 visit(ast);let next=source;for(const [a,b] of edits.sort((x,y)=>y[0]-x[0]))next=next.slice(0,a)+'('+next.slice(a,b)+' as string)'+next.slice(b);if(edits.length)fs.writeFileSync(file,next);
}
console.log(`Added compile-time route parameter types in ${files.length} files.`);
