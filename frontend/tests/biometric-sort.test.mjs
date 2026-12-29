import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareBiometricIds } from '../src/lib/biometricUtils.ts';

function originalCompare(aId, bId) {
  const a = String(aId ?? '').trim();
  const b = String(bId ?? '').trim();
  if (!a || !b) return a ? -1 : b ? 1 : 0;

  const aNum = parseInt(a.match(/\d+/)?.[0], 10);
  const bNum = parseInt(b.match(/\d+/)?.[0], 10);
  if (!isNaN(aNum) && !isNaN(bNum)) {
    if (aNum !== bNum) return aNum - bNum;
  } else if (!isNaN(aNum)) {
    return -1;
  } else if (!isNaN(bNum)) {
    return 1;
  }
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

test('biometric sort preserves original comparison signs and ties', () => {
  const ids = [
    undefined, null, '', '  ', 0, '000', 1, ' 001 ', 2, 10, '010',
    'Pinex Agro 001', 'pinex agro 1', 'BU 1-2', 'BU 1-10', 'A 10', 'Z 2',
    'Alpha', 'ÁLPHA', 'សាខា', 'សាខា ០២', 'សាខា ១០', 'ភ្នំពេញ 001',
  ];
  for (const a of ids) {
    for (const b of ids) {
      assert.equal(Math.sign(compareBiometricIds(a, b)), Math.sign(originalCompare(a, b)),
        `${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
    }
  }
});
