import assert from 'node:assert/strict';
import test from 'node:test';
import { coreCategory, coreCsv, coreModel, coreStatus, filterCoreAssets } from '../src/features/it-assets-tools/it/components/report/assetCore';
import type { ITAsset, AssetStatusDefinition } from '../src/features/it-assets-tools/it/types';
import { assetStatusColorStyle, assetStatusOptions, matchesAssetStatus, recordedAssetStatusConfig } from '../src/features/it-assets-tools/it/assetStatuses';
const assets = [
 { id:'laptop',name:'MacBook',brand:'Apple',category:'Laptop',employee_id:'staff',status:'active',serial_number:'SER123' },
 { id:'phone',name:'OnePlus 10 T',brand:'OnePlus',category:'Smartphone',employee_id:null,status:'inventory',imei:'123456789' },
 { id:'sim',name:'SIM',category:'SIM Cards',employee_id:null,status:'inventory',phone_number:'+855 123' },
 { id:'repair',name:'Camera',category:'Camera',employee_id:null,status:'maintenance' },
 { id:'retired',name:'Old desktop',category:'Desktop',employee_id:null,status:'retired' },
] as ITAsset[];
test('category and status filters match the reference labels without changing stored values',()=>{
 assert.equal(coreCategory(assets[2]),'sim');
 assert.equal(coreStatus(assets[0]),'Assigned');
 assert.equal(coreStatus(assets[1]),'In Stock');
 assert.equal(coreStatus(assets[3]),'In Repair');
 assert.equal(coreStatus(assets[4]),'Retired');
 assert.deepEqual(filterCoreAssets(assets,'smartphone','In Stock','oneplus').map(a=>a.id),['phone']);
 assert.deepEqual(filterCoreAssets(assets,'','','+855').map(a=>a.id),['sim']);
 assert.equal(filterCoreAssets(assets,'laptop','In Stock','').length,0);
 assert.equal(coreModel(assets[0]),'MacBook (Apple)');
 assert.equal(coreModel(assets[1]),'OnePlus 10 T (OnePlus)');
 assert.equal(coreModel({...assets[0], branch_model:'MacBook Air 14-inch'}),'MacBook Air 14-inch (Apple)');
 assert.equal(coreModel({...assets[0], brand:''}),'MacBook');
});
test('CSV exports filtered values, escapes quotes/newlines and prevents spreadsheet formulas',()=>{
 const csv=coreCsv([{...assets[0],asset_tag:'=HYPERLINK("bad")',name:'Model, "one"\nline'}],()=>'+Danger');
 assert.ok(csv.startsWith('\uFEFF'));
 assert.ok(csv.includes('"\'=HYPERLINK(""bad"")"'));
 assert.ok(csv.includes('"\'+Danger"'));
 assert.ok(csv.includes('SERIAL'));
 assert.ok(!csv.includes('OnePlus'));
 assert.ok(!coreCsv(assets, () => 'Unassigned').includes('IMEI'));
 assert.ok(!coreCsv(assets, () => 'Unassigned').includes('123456789'));
 assert.equal(filterCoreAssets(assets, '', '', '123456789').length, 0);
});
test('custom status labels are filtered and exported without changing canonical lifecycle state', () => {
 const asset = { ...assets[3], status_definition: { id: 'custom', name: 'Awaiting Parts', system_state: 'maintenance', color: 'purple', is_active: true, is_system: false, version: 1 } } as ITAsset;
 assert.equal(coreStatus(asset), 'Awaiting Parts');
 assert.equal(asset.status, 'maintenance');
 assert.deepEqual(filterCoreAssets([asset], '', 'Awaiting Parts', '').map(row => row.id), ['repair']);
 assert.ok(coreCsv([asset], () => 'Unassigned').includes('Awaiting Parts'));
});
test('custom colors choose readable foregrounds and reject malformed color values', () => {
 assert.equal(assetStatusColorStyle('#102A43').style?.color, '#ffffff');
 assert.equal(assetStatusColorStyle('#ffff00').style?.color, '#000000');
 assert.equal(assetStatusColorStyle('#102A43').style?.backgroundColor, '#102A43');
 assert.equal(assetStatusColorStyle('#bad').style, undefined);
});
test('saved status options include all saved entries and distinguish statuses with the same lifecycle', () => {
 const definitions = [
  { id: 'available', name: 'Available', system_state: 'inventory', color: 'blue', is_active: true },
  { id: 'reserved', name: 'Reserved', system_state: 'inventory', color: '#102A43', is_active: true },
  { id: 'old', name: 'Old Status', system_state: 'inventory', color: 'slate', is_active: false },
  { id: 'unused', name: 'Unused Inactive', system_state: 'inventory', color: 'slate', is_active: false },
 ] as AssetStatusDefinition[];
 const rows = [
  { ...assets[1], asset_status_id: 'available' },
  { ...assets[2], asset_status_id: 'old' },
 ];
 assert.deepEqual(assetStatusOptions(rows, definitions).map(option => option.value), ['status:available', 'status:old', 'status:reserved', 'status:unused']);
 assert.equal(matchesAssetStatus(rows[0], 'status:available'), true);
 assert.equal(matchesAssetStatus(rows[0], 'status:reserved'), false);
 assert.equal(matchesAssetStatus(rows[1], 'status:old'), true);
 assert.ok(assetStatusOptions([assets[3]], definitions).some(option => option.value === 'maintenance'));
});
test('movement registration resolves saved status names and colors without using a later lifecycle state', () => {
 const definitions = [
  { id: 'stock', name: 'Available', system_state: 'inventory', color: 'purple', is_system: true },
  { id: 'reserved', name: 'Reserved', system_state: 'inventory', color: '#102A43', is_system: false },
  { id: 'assigned', name: 'With Staff', system_state: 'active', color: 'green', is_system: true },
 ] as AssetStatusDefinition[];
 assert.equal(recordedAssetStatusConfig('inventory', undefined, definitions).label, 'Available');
 const custom = recordedAssetStatusConfig('inventory', 'reserved', definitions);
 assert.equal(custom.label, 'Reserved');
 assert.equal(custom.style?.backgroundColor, '#102A43');
 assert.equal(recordedAssetStatusConfig('inventory', 'assigned', definitions).label, 'In Stock');
 assert.equal(recordedAssetStatusConfig('inventory', undefined, []).label, 'In Stock');
});
