module.exports = {
  ...require('./jest.config.cjs'),
  testMatch: ['<rootDir>/modules/employee-relations/tests/*.http.test.mjs'],
};
