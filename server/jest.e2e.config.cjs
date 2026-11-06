module.exports = {
  ...require('./jest.config.cjs'),
  testMatch: ['<rootDir>/modules/auth/tests/*.e2e.test.mjs'],
};
