import assert from 'node:assert/strict';
import test from 'node:test';
import { coreCategory, coreCsv, coreModel, coreStatus, filterCoreAssets } from '../src/features/it-assets-tools/it/components/report/assetCore';
import type { ITAsset } from '../src/features/it-assets-tools/it/types';
const assets = [
 { id:'laptop',name:'MacBook',brand:'Apple',category:'Laptop',employee_id:'staff',status:'active',serial_number:'SER123' },
 { id:'phone',name:'OnePlus 10 T',brand:'OnePlus',category:'Smartphone',employee_id:null,status:'inventory',imei:'123456789' },
 { id:'sim',name:'SIM',category:'SIM Cards',employee_id:null,status:'inventory',phone_number:'+855 123' },
 { id:'repair',name:'Camera',category:'Camera',employee_id:null,status:'maintenance' },
 { id:'retired',name:'Old desktop',category:'Desktop',employee_id:null,status:'retired' },
] as ITAsset[];
test('category and status filters match the reference labels without changing stored values',()=>{
 assert.equal(coreCategory(assets[2]),'sim');
 assert.equal(coreStatus(assets[0]),'In Use');
 assert.equal(coreStatus(assets[1]),'In Storage');
 assert.equal(coreStatus(assets[3]),'In Repair');
 assert.equal(coreStatus(assets[4]),'Retired');
 assert.deepEqual(filterCoreAssets(assets,'smartphone','In Storage','123456789').map(a=>a.id),['phone']);
 assert.deepEqual(filterCoreAssets(assets,'','','+855').map(a=>a.id),['sim']);
 assert.equal(filterCoreAssets(assets,'laptop','In Storage','').length,0);
 assert.equal(coreModel(assets[0]),'Apple MacBook');
 assert.equal(coreModel(assets[1]),'OnePlus 10 T');
});
test('CSV exports filtered values, escapes quotes/newlines and prevents spreadsheet formulas',()=>{
 const csv=coreCsv([{...assets[0],asset_tag:'=HYPERLINK("bad")',name:'Model, "one"\nline'}],()=>'+Danger');
 assert.ok(csv.startsWith('\uFEFF'));
 assert.ok(csv.includes('"\'=HYPERLINK(""bad"")"'));
 assert.ok(csv.includes('"\'+Danger"'));
 assert.ok(csv.includes('SERIAL'));
 assert.ok(!csv.includes('OnePlus'));
});
