module.exports = {
  ...require('./jest.config.cjs'),
  testMatch: ['<rootDir>/modules/*/tests/*.http.test.mjs'],
};
