const { configure } = require('@testing-library/react-native');

// The defaults (1 s here, 5 s for each test in jest.config.cjs) expired on correct
// code while other builds kept the machine busy, and each failure cost another
// full run. A passing test still ends as soon as its condition holds.
configure({ asyncUtilTimeout: 5_000 });
