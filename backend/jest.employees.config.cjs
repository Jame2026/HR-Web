module.exports = {
  ...require('./jest.config.cjs'),
  testMatch: ['<rootDir>/modules/employees/tests/*.http.test.mjs'],
};
