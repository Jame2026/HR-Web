module.exports = {
  ...require('./jest.config.cjs'),
  testMatch: ['<rootDir>/modules/employees/tests/database.live.test.mjs'],
  testTimeout: 60000,
};
