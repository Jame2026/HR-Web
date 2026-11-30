import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
const require = createRequire(import.meta.url);
function load(relative) {
    const source = readFileSync(new URL(relative, import.meta.url), 'utf8');
    const code = ts.transpileModule(source, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    const exports = {};
    new Function('exports', 'require', code)(exports, (name) =>
        name === '@/features/it-assets-tools/it/components/shared/AssetSelect'
            ? { AssetSelect: 'select' }
            : name === '@/components/common/DatePickerDMY'
              ? { DatePickerDMY: 'input' }
              : name === '@/hooks/useUiText'
                ? { useUiText: () => (text) => text }
                : name.startsWith('.')
                  ? load(new URL(name + '.ts', new URL(relative, import.meta.url)).href)
                  : require(name),
    );
    return exports;
}
const { AssetModalFormFields } = load('../src/features/it-assets-tools/it/components/modals/AssetModalFormFields.tsx');
const { INITIAL_ASSET_FORM } = load('../src/features/it-assets-tools/it/constants/assetConstants.ts');
function fixture(overrides = {}) {
    let form = {
        ...INITIAL_ASSET_FORM,
        branch_id: 'bu',
        type: 'Equipment',
        category: 'Laptop',
        name: 'Dell Inspiron',
        serial_number: '25E2B0656DF2',
        asset_tag: 'NYU-987-012',
        use_for: 'Administration Work',
        lifecycle_years: 10,
        vendor_supplier: 'cc computer',
        price: 500,
        warranty_years: 1,
        warranty_months: 12,
        warranty_from: '2026-10-01',
        warranty_to: '2027-10-01',
        condition: 'New',
        site: 'UNI Building',
        description: 'Laptop + Charger + Mouse + Pad + Bag',
        ...overrides,
    };
    const props = {
        assetForm: form,
        setAssetForm: (updater) => {
            form = typeof updater === 'function' ? updater(form) : updater;
        },
        categories: [
            {
                id: 'laptop',
                name: 'Laptop',
                subType: 'Hardware',
                trackingBadges: [],
                keywords: [],
                trackSerialNumber: true,
                trackWarranty: true,
                trackTagging: true,
            },
        ],
        branches: [
            { id: 'bu', name: 'UNI Holding' },
            { id: 'other', name: 'Other BU' },
        ],
        conditions: [{ id: 'new', name: 'New', status: 'Active' }],
        workSites: [{ id: 'site', name: 'UNI Building', branch_id: 'bu' }],
        refreshingSites: false,
    };
    return { props, getForm: () => form };
}
function find(tree, id) {
    if (!React.isValidElement(tree)) return undefined;
    if (tree.props.id === id) return tree;
    for (const child of React.Children.toArray(tree.props.children)) {
        const found = find(child, id);
        if (found) return found;
    }
}

test('reference form renders all core identification fields in one section in requested order', () => {
    const { props } = fixture({ brand: 'Dell', branch_model: 'Latitude 5430', specs: '16GB RAM' });
    const markup = renderToStaticMarkup(React.createElement(AssetModalFormFields, props));
    for (const label of [
        'Asset Identification',
        'Financial &amp; Lifecycle',
        'Business Unit (BU)',
        'Brand',
        'Asset Model',
        'Serial Number',
        'Use For',
        'Specs',
        'Category',
        'Type',
        'Asset Tag ID',
        'Physical Location / Branch',
        'Condition',
        'Status',
        'Accessory',
        'Lifecycle Period',
        'Vendor / Supplier',
        'Asset Cost',
        'Warranty Period',
        'Warranty From',
        'Warranty To',
    ])
        assert.ok(markup.includes(label), label);
    assert.ok(!markup.includes('Responsibility &amp; Location'));
    assert.ok(!markup.includes('for="asset-name"'));
    assert.equal(find(AssetModalFormFields(props), 'asset-model').props.required, true);
    const orderedIds = [
        'for="asset-branch"',
        'for="asset-brand"',
        'for="asset-model"',
        'for="asset-serial-number"',
        'for="asset-use-for"',
        'for="asset-specs"',
        'for="asset-category"',
        'for="asset-type"',
        'for="asset-tag"',
        'for="asset-site"',
        'for="asset-condition"',
        'for="asset-status"',
        'for="asset-description"',
    ];
    let lastIndex = -1;
    for (const marker of orderedIds) {
        const index = markup.indexOf(marker);
        assert.ok(index > lastIndex, `${marker} should appear after previous field`);
        lastIndex = index;
    }
    const financialIndex = markup.indexOf('Financial &amp; Lifecycle');
    assert.ok(lastIndex < financialIndex, 'all main fields should be in one section before Financial & Lifecycle');
    for (const value of [
        '25E2B0656DF2',
        'NYU-987-012',
        'cc computer',
        '2026-10-01',
        '2027-10-01',
        'Latitude 5430',
        '16GB RAM',
        'Laptop + Charger + Mouse + Pad + Bag',
    ])
        assert.ok(markup.includes(value), value);
    assert.equal((markup.match(/for="asset-use-for"/g) || []).length, 1);
});

test('category changes fill the saved category type and preserve serial number and lifecycle values', () => {
    const fixtureData = fixture();
    fixtureData.props.categories.push({
        ...fixtureData.props.categories[0],
        id: 'phone',
        name: 'Phone',
        subType: 'Communication',
    });
    const tree = AssetModalFormFields(fixtureData.props);
    find(tree, 'asset-category').props.onChange({ target: { value: 'Phone' } });
    assert.equal(fixtureData.getForm().category, 'Phone');
    assert.equal(fixtureData.getForm().type, 'Communication');
    assert.equal(fixtureData.getForm().serial_number, '25E2B0656DF2');
    assert.equal(fixtureData.getForm().lifecycle_years, 10);
});

test('branch changes clear scoped choices while assigned assets lock their business unit', () => {
    const fixtureData = fixture({ employee_id: 'employee', status: 'active' });
    const tree = AssetModalFormFields(fixtureData.props);
    find(tree, 'asset-branch').props.onChange({ target: { value: 'other' } });
    assert.equal(fixtureData.getForm().branch_id, 'other');
    assert.equal(fixtureData.getForm().site, '');
    assert.equal(fixtureData.getForm().condition, '');
    assert.equal(fixtureData.getForm().type, '');
    assert.equal(fixtureData.getForm().use_for, '');
    assert.equal(fixtureData.getForm().employee_id, '');
    assert.equal(fixtureData.getForm().status, 'inventory');
    const locked = AssetModalFormFields({ ...fixtureData.props, branchLocked: true });
    assert.equal(find(locked, 'asset-branch').props.disabled, true);
});

test('type is derived from category and purposes contain only fetched options plus the existing value', () => {
    const { props } = fixture();
    props.purposes = [{ id: 'purpose', name: 'Custom purpose', status: 'Active' }];
    const tree = AssetModalFormFields(props);
    assert.equal(find(tree, 'asset-type').props.value, 'Hardware');
    assert.equal(find(tree, 'asset-type').props.readOnly, true);
    const markup = renderToStaticMarkup(tree);
    assert.ok(markup.includes('Custom purpose'));
    assert.ok(!markup.includes('Operational Work'));
    assert.ok(!markup.includes('Administration Work'));
    const legacy = renderToStaticMarkup(
        AssetModalFormFields({ ...props, existingPurpose: 'Administration Work', editing: true }),
    );
    assert.ok(legacy.includes('Administration Work'));
    const unselected = AssetModalFormFields({ ...props, assetForm: { ...props.assetForm, category: '', type: '' } });
    assert.equal(find(unselected, 'asset-type').props.value, '');
});

test('warranty end cannot precede start, while moving start can extend the end', () => {
    const { props } = fixture();
    const tree = AssetModalFormFields(props);
    assert.equal(find(tree, 'asset-warranty-from').props.max, undefined);
    assert.equal(find(tree, 'asset-warranty-to').props.min, '2026-10-01');
    const empty = AssetModalFormFields(fixture({ warranty_from: '', warranty_to: '' }).props);
    assert.equal(find(empty, 'asset-warranty-to').props.min, undefined);
    assert.equal(find(empty, 'asset-warranty-from').props.max, undefined);
});

test('category switches hide disabled tracking fields and expose quantity only when enabled', () => {
    const { props } = fixture();
    props.categories[0] = {
        ...props.categories[0],
        manageQuantity: true,
        trackSerialNumber: false,
        trackWarranty: false,
        trackTagging: false,
    };
    const tree = AssetModalFormFields(props);
    assert.equal(find(tree, 'asset-serial-number'), undefined);
    // Warranty always shows (same form for create/edit); a category that does not track it only makes it optional.
    assert.equal(find(tree, 'asset-warranty-months').props.required, false);
    assert.equal(find(tree, 'asset-tag'), undefined);
    assert.equal(find(tree, 'asset-quantity').props.max, 100);
    const editing = AssetModalFormFields({ ...props, editing: true });
    assert.equal(find(editing, 'asset-quantity'), undefined);
    props.categories[0].trackSerialNumber = true;
    const serialized = AssetModalFormFields(props);
    assert.equal(find(serialized, 'asset-quantity').props.max, 1);
    assert.equal(find(serialized, 'asset-serial-number').props.required, true);
});

test('explicit disabled switches override stale category display badges', () => {
    const { props } = fixture();
    props.categories[0] = {
        ...props.categories[0],
        trackSerialNumber: false,
        trackWarranty: false,
        trackTagging: false,
        trackingBadges: ['Track Serial Number', 'Track Warranty', 'Track Tagging'],
    };
    const markup = renderToStaticMarkup(React.createElement(AssetModalFormFields, props));
    assert.ok(!markup.includes('asset-serial-number'));
    assert.ok(markup.includes('id="asset-warranty-months"'));
    assert.ok(!/<input[^>]*id="asset-warranty-months"[^>]*required/.test(markup));
    assert.ok(!markup.includes('id="asset-tag"'));
});

test('asset tags stay editable and independent of category changes', () => {
    const data = fixture();
    data.props.categories.push({
        ...data.props.categories[0],
        id: 'desktop',
        name: 'Desktop',
        subType: 'Hardware',
        tag: 'DESK',
    });
    const render = () => AssetModalFormFields({ ...data.props, assetForm: data.getForm() });
    const input = find(render(), 'asset-tag');
    assert.notEqual(input.props.readOnly, true);
    assert.equal(input.props.placeholder, 'Enter existing tag or leave blank');
    input.props.onChange({ target: { value: 'OPS-0010' } });
    find(render(), 'asset-category').props.onChange({ target: { value: 'Desktop' } });
    assert.equal(data.getForm().asset_tag, 'OPS-0010');
    assert.equal(find(render(), 'asset-tag').props.value, 'OPS-0010');
    const bulk = find(
        AssetModalFormFields({ ...data.props, assetForm: { ...data.getForm(), quantity: 3 } }),
        'asset-tag',
    );
    assert.equal(bulk.props.disabled, true);
});

// HR policy: warranty end dates are inclusive, so N months end one day before the same date N months later.
test('12 months is one calendar year in add and edit asset forms', () => {
    for (const editing of [false, true]) {
        const data = fixture({ warranty_months: '', warranty_years: '', warranty_from: '2026-11-01', warranty_to: '' });
        const render = () => AssetModalFormFields({ ...data.props, assetForm: data.getForm(), editing });
        find(render(), 'asset-warranty-months').props.onChange({ target: { value: '12' } });
        assert.equal(data.getForm().warranty_to, '2027-10-31');
        assert.equal(data.getForm().warranty_months, '12');
        assert.equal(data.getForm().warranty_years, 1);
        find(render(), 'asset-warranty-months').props.onChange({ target: { value: '24' } });
        assert.equal(data.getForm().warranty_to, '2028-10-31');
        find(render(), 'asset-warranty-from').props.onChange('2027-12-15');
        assert.equal(data.getForm().warranty_to, '2029-12-14');
        assert.equal(data.getForm().warranty_months, '24');
        assert.equal(data.getForm().lifecycle_years, 10);
    }
});
test('short warranties use months instead of multiplying the input by years', () => {
    const data = fixture({ warranty_months: '', warranty_years: '', warranty_from: '2026-05-12', warranty_to: '' });
    const render = () => AssetModalFormFields({ ...data.props, assetForm: data.getForm() });
    find(render(), 'asset-warranty-months').props.onChange({ target: { value: '3' } });
    assert.equal(data.getForm().warranty_to, '2026-08-11');
    assert.equal(data.getForm().warranty_years, 0);
    find(render(), 'asset-warranty-to').props.onChange('2026-11-12');
    assert.equal(data.getForm().warranty_months, 6);
    find(render(), 'asset-warranty-to').props.onChange('2026-11-20');
    assert.equal(data.getForm().warranty_months, 6);
    assert.equal(data.getForm().warranty_to, '2026-11-20');
});
test('month-based dates clamp month ends and handle leap years', () => {
    const { updateWarrantyDates } = load('../src/features/it-assets-tools/it/warrantyDates.ts');
    const base = { warranty_from: '2026-01-31', warranty_to: '', warranty_months: '', warranty_years: '' };
    assert.equal(updateWarrantyDates(base, 'warranty_months', '1').warranty_to, '2026-02-28');
    assert.equal(
        updateWarrantyDates({ ...base, warranty_from: '2028-01-31' }, 'warranty_months', '1').warranty_to,
        '2028-02-29',
    );
    assert.equal(
        updateWarrantyDates({ ...base, warranty_from: '2024-02-29' }, 'warranty_months', '12').warranty_to,
        '2025-02-28',
    );
    assert.equal(
        updateWarrantyDates({ ...base, warranty_from: '2024-02-29' }, 'warranty_to', '2025-02-28').warranty_months,
        12,
    );
    assert.equal(
        updateWarrantyDates({ ...base, warranty_to: '2028-02-29' }, 'warranty_to', '2026-02-28').warranty_months,
        1,
    );
});
test('month duration survives saving and reopening, including legacy year records', () => {
    const { updateWarrantyDates, warrantyMonths, warrantyPayload } = load(
        '../src/features/it-assets-tools/it/warrantyDates.ts',
    );
    for (const months of [1, 3, 6, 12, 18, 24]) {
        const form = updateWarrantyDates(
            { warranty_months: '', warranty_years: '', warranty_from: '2026-05-12', warranty_to: '' },
            'warranty_months',
            String(months),
        );
        const saved = warrantyPayload(form);
        assert.equal(warrantyMonths(saved), months);
        assert.equal(saved.warranty_years, Math.floor(months / 12));
    }
    assert.equal(warrantyMonths({ warranty_years: 2 }), 24);
    assert.equal(warrantyMonths({ warranty_years: 0 }), 0);
    assert.equal(warrantyMonths({ warranty_years: null }), '');
    assert.equal(warrantyMonths({ warranty_years: 2, warranty_from: '2026-01-01', warranty_to: '2026-04-01' }), 3);
});
test('empty fields, date-first entry, invalid values and end-first entry remain editable', () => {
    const { updateWarrantyDates } = load('../src/features/it-assets-tools/it/warrantyDates.ts');
    const base = { warranty_from: '', warranty_to: '', warranty_months: '', warranty_years: '' };
    const duration = updateWarrantyDates(base, 'warranty_months', '12', new Date('2026-11-26T10:00:00+07:00'));
    assert.equal(duration.warranty_from, '2026-11-26');
    assert.equal(duration.warranty_to, '2027-11-25');
    assert.equal(updateWarrantyDates(duration, 'warranty_from', '2026-01-31').warranty_to, '2027-01-30');
    assert.equal(
        updateWarrantyDates({ ...duration, warranty_from: '' }, 'warranty_to', '2027-05-11').warranty_from,
        '2026-05-12',
    );
    assert.equal(
        updateWarrantyDates({ ...base, warranty_to: '2027-01-01' }, 'warranty_from', '2026-01-01').warranty_months,
        12,
    );
    for (const months of ['-1', '1.5', '1201', '']) {
        assert.equal(
            updateWarrantyDates(
                { ...base, warranty_from: '2026-01-01', warranty_to: '2027-01-01' },
                'warranty_months',
                months,
            ).warranty_to,
            '2027-01-01',
        );
    }
    assert.equal(
        updateWarrantyDates({ ...duration, warranty_to: '2027-01-01' }, 'warranty_from', '2026-02-30').warranty_to,
        '2027-01-01',
    );
    const tree = AssetModalFormFields(fixture({ warranty_months: 3 }).props);
    assert.equal(find(tree, 'asset-warranty-from').props.required, true);
    assert.equal(find(tree, 'asset-warranty-to').props.required, true);
    assert.equal(find(tree, 'asset-warranty-months').props.max, '1200');
    assert.equal(find(tree, 'asset-warranty-years'), undefined);
});

test('entering warranty months fills both empty dates using today in Cambodia', () => {
    const { updateWarrantyDates } = load('../src/features/it-assets-tools/it/warrantyDates.ts');
    const empty = { warranty_from: '', warranty_to: '', warranty_months: '', warranty_years: '' };
    const now = new Date('2026-11-25T18:00:00Z');
    assert.deepEqual(updateWarrantyDates(empty, 'warranty_months', '12', now), {
        warranty_from: '2026-11-26',
        warranty_to: '2027-11-25',
        warranty_months: '12',
        warranty_years: 1,
    });
    assert.equal(updateWarrantyDates(empty, 'warranty_months', '3', now).warranty_to, '2027-02-25');
    assert.equal(updateWarrantyDates(empty, 'warranty_months', '0', now).warranty_to, '2026-11-26');
    for (const invalid of ['', '-1', '1.5', '1201']) {
        assert.equal(updateWarrantyDates(empty, 'warranty_months', invalid, now).warranty_from, '');
    }
    const chosen = { ...empty, warranty_from: '2026-05-12' };
    assert.equal(updateWarrantyDates(chosen, 'warranty_months', '12', now).warranty_to, '2027-05-11');
});

test('inventory, purchase and repair share the same asset controls with action-specific validation', () => {
    const { props } = fixture();
    props.categories[0].manageQuantity = true;
    const modes = ['inventory', 'purchase', 'repair'];
    const controls = [
        'asset-branch',
        'asset-use-for',
        'asset-serial-number',
        'asset-category',
        'asset-type',
        'asset-quantity',
        'asset-lifecycle-years',
        'asset-vendor-supplier',
        'asset-price',
        'asset-warranty-months',
        'asset-warranty-from',
        'asset-warranty-to',
        'asset-tag',
        'asset-site',
        'asset-condition',
        'asset-description',
    ];
    const trees = modes.map((mode) => AssetModalFormFields({ ...props, mode, branchLocked: mode !== 'inventory' }));
    for (const tree of trees) for (const id of controls) assert.ok(find(tree, id), id);
    assert.equal(find(trees[0], 'asset-name'), undefined);
    assert.ok(find(trees[1], 'asset-name'));
    assert.ok(find(trees[2], 'asset-name'));
    assert.equal(find(trees[0], 'asset-serial-number').props.required, true);
    assert.equal(find(trees[1], 'asset-serial-number').props.required, false);
    assert.equal(find(trees[1], 'asset-price').props.required, true);
    assert.equal(find(trees[1], 'asset-description').props.required, true);
    assert.equal(find(trees[1], 'asset-quantity').props.max, 100);
    assert.equal(find(trees[0], 'asset-quantity').props.max, 1);
    for (const id of [
        'asset-branch',
        'asset-serial-number',
        'asset-category',
        'asset-name',
        'asset-site',
        'asset-condition',
        'asset-description',
        'asset-warranty-from',
    ])
        assert.equal(find(trees[2], id).props.disabled, true, id);
    assert.equal(find(trees[2], 'asset-price').props.disabled, undefined);
    assert.equal(find(trees[2], 'asset-vendor-supplier').props.disabled, false);
});

test('shared purchase fields serialize without inventory assignment or branch mutation and repair starts with a fresh estimate', () => {
    const { purchaseAssetDetails, requestFormForAsset } = load(
        '../src/features/it-assets-tools/it/requestAssetDetails.ts',
    );
    const { getForm } = fixture({ quantity: 2, employee_id: 'assigned-person', status: 'active' });
    const details = purchaseAssetDetails(getForm());
    assert.equal(details.lifecycle_years, 10);
    assert.equal(details.warranty_years, 1);
    assert.equal(details.warranty_from, '2026-10-01');
    assert.equal(details.price, 500);
    for (const key of ['branch_id', 'employee_id', 'status', 'quantity', 'warranty_months'])
        assert.equal(Object.hasOwn(details, key), false, key);
    const original = {
        ...details,
        id: 'asset',
        branch_id: 'bu',
        employee_id: 'holder',
        status: 'active',
        price: 500,
        vendor_supplier: 'Original supplier',
        purchase_date: '2026-11-01T00:00:00.000Z',
    };
    const repair = requestFormForAsset(original, 'bu');
    assert.equal(repair.name, original.name);
    assert.equal(repair.serial_number, original.serial_number);
    assert.equal(repair.warranty_months, 12);
    assert.equal(repair.purchase_date, '2026-11-01');
    assert.equal(repair.employee_id, 'holder');
    assert.equal(repair.price, '');
    assert.equal(repair.vendor_supplier, '');
    assert.equal(original.price, 500);
});

test('asset create and edit render as a dedicated page rather than a dialog modal', () => {
    const pageSource = readFileSync(new URL('../src/features/it-assets-tools/it/page.tsx', import.meta.url), 'utf8');
    const formPageSource = readFileSync(
        new URL('../src/features/it-assets-tools/it/components/assets/AssetFormPage.tsx', import.meta.url),
        'utf8',
    );
    const modalsSource = readFileSync(
        new URL('../src/features/it-assets-tools/it/components/modals/ITModalsContainer.tsx', import.meta.url),
        'utf8',
    );
    assert.match(pageSource, /<AssetFormPage/);
    assert.match(formPageSource, /editingAsset \? \$ui\("Edit Asset"\) : \$ui\("Register Asset"\)/);
    assert.match(formPageSource, /asset-inventory-page/);
    assert.doesNotMatch(formPageSource, /DialogContent/);
    assert.doesNotMatch(modalsSource, /AssetModal/);
});

test('shared asset settings work globally across business units while Locations, Tagging, and Approvers stay branch-scoped', () => {
    const settingsSource = readFileSync(
        new URL('../src/features/it-assets-tools/it/components/settings/AssetInventorySettings.tsx', import.meta.url),
        'utf8',
    );
    const settingsHookSource = readFileSync(
        new URL('../src/features/it-assets-tools/it/components/settings/useInventorySettings.ts', import.meta.url),
        'utf8',
    );
    const categoryTypesHookSource = readFileSync(
        new URL('../src/features/it-assets-tools/it/components/categories/settings/useAssetCategoryTypes.ts', import.meta.url),
        'utf8',
    );
    const formOptionsSource = readFileSync(
        new URL('../src/features/it-assets-tools/it/hooks/useAssetFormOptions.ts', import.meta.url),
        'utf8',
    );
    const categoriesTabSource = readFileSync(
        new URL('../src/features/it-assets-tools/it/components/categories/AssetCategoriesTabContent.tsx', import.meta.url),
        'utf8',
    );

    assert.match(settingsSource, /BRANCH_SCOPED_TABS = new Set\(\['locations', 'tagging', 'approvers'\]\)/);
    assert.match(settingsSource, /!BRANCH_SCOPED_TABS\.has\(key\) \|\| Boolean\(branchId\)/);
    assert.match(settingsHookSource, /api\.get<AssetConditionSettings>\('\/it\/assets\/conditions'\)/);
    assert.match(settingsHookSource, /api\.get<AssetPurposeSettings>\('\/it\/assets\/purposes'\)/);
    assert.match(settingsHookSource, /api\.get<AssetBrandSettings>\('\/it\/assets\/brands'\)/);
    assert.match(categoryTypesHookSource, /api\.get<CategoryTypeConfig>\("\/it\/assets\/category-types"\)/);
    assert.match(formOptionsSource, /api\.get<AssetConditionSettings>\("\/it\/assets\/conditions"\)/);
    assert.match(formOptionsSource, /\/reference\/work-locations\?/);
    assert.match(categoriesTabSource, /<AssetSettingView[\s\S]*branchId=\{branchId\}/);
});

test('IT asset role scoping restricts Settings UI to admins and reads org fields from assigned employee', () => {
    const pageSource = readFileSync(new URL('../src/features/it-assets-tools/it/page.tsx', import.meta.url), 'utf8');
    const hookSource = readFileSync(new URL('../src/features/it-assets-tools/it/hooks/useITManagement.ts', import.meta.url), 'utf8');
    const formPageSource = readFileSync(new URL('../src/features/it-assets-tools/it/components/assets/AssetFormPage.tsx', import.meta.url), 'utf8');
    const detailsSource = readFileSync(new URL('../src/features/it-assets-tools/it/components/assets/AssetDetails.tsx', import.meta.url), 'utf8');
    const workflowFormSource = readFileSync(new URL('../src/features/it-assets-tools/it/components/assignments/AssetWorkflowForm.tsx', import.meta.url), 'utf8');
    const presetsSource = readFileSync(new URL('../src/features/system-admin-audit/admin/constants/categoryPresets.ts', import.meta.url), 'utf8');
    const sidebarSource = readFileSync(new URL('../src/components/layout/Sidebar.tsx', import.meta.url), 'utf8');

    assert.match(presetsSource, /line_manager:[\s\S]*?"it-management"/);
    assert.match(hookSource, /canManageSettings = canManage && !isLineManager && data\.accessScope\.canManageSettings/);
    assert.match(hookSource, /!isChairperson/);
    assert.match(sidebarSource, /!isChairperson/);
    assert.match(pageSource, /onOpenSettings=\{it\.canManageSettings \?/);
    assert.match(pageSource, /\(it\.tab === "settings" \|\| it\.tab === "categories"\) && !it\.canManageSettings/);
    assert.match(pageSource, /Access Denied/);
    assert.match(pageSource, /it\.canManageSettings && \(it\.tab === "settings" \|\| it\.tab === "categories"\)/);
    assert.doesNotMatch(formPageSource, /AssetOrgFields/);
    assert.match(detailsSource, /\['Department', asset\.employees\?\.department\]/);
    assert.match(detailsSource, /\['Division', asset\.employees\?\.division\]/);
    assert.match(workflowFormSource, /scopedOrgOptions/);
    assert.match(workflowFormSource, /departmentOptions/);
});
