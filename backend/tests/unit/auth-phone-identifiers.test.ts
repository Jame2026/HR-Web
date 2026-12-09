import assert from 'node:assert/strict';
import test from 'node:test';
import { phoneLoginVariants } from '../../modules/auth/services/auth-identifiers.js';

test('browser synthetic phone alias resolves the same linked phone as national and international inputs', () => {
 const national=phoneLoginVariants('090959207')!;
 assert.deepEqual(phoneLoginVariants('090959207@phone.hrmsystem.local'),national);
 for(const identifier of ['+85590959207','85590959207',' 090959207@PHONE.HRMSYSTEM.LOCAL ']) {
  const variants=phoneLoginVariants(identifier)!;
  assert.ok(variants.phones.includes('090959207'));
  assert.ok(variants.phones.includes('+85590959207'));
  assert.ok(variants.emails.includes('090959207@phone.hrmsystem.local'));
 }
});
test('regular emails and malformed phone aliases never turn into phone lookups',()=>{
 for(const identifier of ['koskoeuk024@gmail.com','staff123456@gmail.com','abc090959207@phone.hrmsystem.local','123'])
  assert.equal(phoneLoginVariants(identifier),null);
});
