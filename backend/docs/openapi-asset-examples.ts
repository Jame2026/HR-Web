// Synthetic identifiers; replace them with values returned by the running API.
const employeeId = '11111111-1111-4111-8111-111111111111';
const assetId = '22222222-2222-4222-8222-222222222222';
const revision = '33333333-3333-4333-8333-333333333333';
const attachment = { name: 'handover.pdf', url: 'https://example.com/handover.pdf' };
export const assetRequestExamples = {
  'post /it/assets': { register: { summary: 'Register one laptop (replace the BU and configured category values)', value: {
    branch_id: employeeId, name: 'Dell Latitude 5440', branch_model: 'Latitude 5440', brand: 'Dell', category: 'Laptop',
    condition: 'New', site: 'OPS Site', serial_number: 'DL-5440-893201', condition_notes: 'New, no scratches',
    warranty_years: 1, warranty_from: '2026-12-07', warranty_to: '2027-12-06', price: 450, price_currency: 'USD',
  } } },
  'post /it/assets/assignments': { assign: { summary: 'Assign a laptop; the batch also accepts multiple assets', value: {
    employee_id: employeeId, assignments: [{ asset_id: assetId, date: '2026-12-07', remark: 'Issued for daily work',
      assign_note: 'Good condition. Charger included.', attachments: [attachment], assign_for: 'Full Day', to_date_never: true, to_date: null }],
  } } },
  'post /it/assets/returns': { return: { summary: 'Return the current handover; use its assignment_id', value: {
    employee_id: employeeId, date: '2026-12-08', remark: 'Returned to inventory', attachments: [attachment],
    assets: [{ asset_id: assetId, expected_assignment_id: revision, return_note: 'Charger returned. Minor scratches.' }],
  } } },
  'patch /it/assets/assignments/{id}': { correct: { summary: 'Correct a return record using ?part=return and its latest revision', value: {
    expected_revision: revision, date: '2026-12-08', remark: 'Corrected return remark', return_note: 'All accessories returned.', attachments: [],
  } } },
  'delete /it/assets/assignments/{id}': { remove: { summary: 'Remove a completed handover from display', value: { expected_revision: revision } } },
  'post /it/assets/requests': {
    repair: { summary: 'Request repair for an existing asset', value: { kind: 'repair', branch_id: employeeId, asset_id: assetId,
      quantity: 1, reason: 'Laptop does not turn on', estimated_cost: 80, currency: 'USD', required_date: '2026-12-10',
      repair_accessories: 'Charger and laptop bag', attachments: [] } },
    purchase: { summary: 'Request one laptop; use an enabled category ID', value: { kind: 'purchase', branch_id: employeeId,
      category_id: 'laptop_bundle', asset_name: 'Dell Latitude 5440', specifications: '16GB RAM, 512GB SSD', quantity: 1,
      reason: 'New employee equipment', estimated_cost: 450, currency: 'USD', required_date: '2026-12-10', attachments: [] } },
  },
  'post /it/assets/requests/{requestId}/decision': {
    approve: { summary: 'Approve at the current permitted stage', value: { expected_revision: revision, action: 'approve', remark: 'Budget approved' } },
    startRepair: { summary: 'Start an approved repair after returning the asset', value: { expected_revision: revision, action: 'start_repair', remark: 'Sent to vendor' } },
    completeRepair: { summary: 'Complete repair within the approved budget', value: { expected_revision: revision, action: 'complete_repair', remark: 'Tested and working', actual_cost: 75, condition: 'Good' } },
  },
};
