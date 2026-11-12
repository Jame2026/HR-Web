module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/modules/auth/tests/*.http.test.mjs'],
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  transform: {
    '^.+\\.ts$': ['ts-jest', {
      useESM: true,
      tsconfig: { module: 'ESNext', target: 'ES2022', isolatedModules: true, esModuleInterop: true },
      // Application type checking remains a separate check; existing errors
      // must not prevent HTTP tests from exercising the running application.
      diagnostics: false,
    }],
  },
  testTimeout: 30000,
  clearMocks: true,
};
