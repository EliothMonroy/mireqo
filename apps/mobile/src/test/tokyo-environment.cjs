// A phone set to a zone far from the events'. It has to be set from outside the
// test sandbox, whose own `process.env` does not reach the clock.
const Environment = require('@react-native/jest-preset/jest/react-native-env');
const Base = Environment.default ?? Environment;

module.exports = class extends Base {
  async setup() {
    this.zone = process.env.TZ;
    process.env.TZ = 'Asia/Tokyo';
    await super.setup();
  }
  async teardown() {
    if (this.zone === undefined) delete process.env.TZ;
    else process.env.TZ = this.zone;
    await super.teardown();
  }
};
