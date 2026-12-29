'use strict';
// Executed before browser imports, legacy output writes, or server startup.
const policy = require('./contract-v1.cjs');
module.exports = {
  native: () => policy.nativePrerequisite(),
  jest: () => {
    if (require('node:net').Server.prototype[Symbol.for('taskrite.isolation.v1')] !== policy.VERSION)
      policy.reject('GUARDED_RUNNER_REQUIRED');
  },
};
