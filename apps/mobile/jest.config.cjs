const onGitHub = Boolean(process.env.GITHUB_ACTIONS);
module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/src/**/*.test.ts?(x)'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.cjs'],
  testTimeout: 30_000,
  // Agents share the development machine, so tests run one file at a time there.
  // Not keyed on CI, because local commands set it too. `--runInBand` overrides this.
  maxWorkers: onGitHub ? 4 : 1,
  // check.yml keeps this folder between runs and gives each half its own computer.
  ...(onGitHub && { cacheDirectory: '<rootDir>/node_modules/.cache/jest' }),
};
