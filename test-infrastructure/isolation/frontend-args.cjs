'use strict';
const p = require('./contract-v1.cjs');

const NAME_FLAGS = ['-t', '--testNamePattern'];
const forbidden = () => p.reject('RUNNER_OVERRIDE_FORBIDDEN');

/**
 * Turns the caller's arguments into Jest's. Only flags that choose tests, update snapshots or watch are accepted: a flag
 * such as --config or --setupFiles could load code that removes the network guards.
 */
function parseFrontendArgs(args) {
  const jestArgs = [];
  let watch = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (NAME_FLAGS.includes(arg)) {
      const pattern = args[(index += 1)];
      if (!pattern || pattern.startsWith('-')) forbidden();
      // One token, so that Jest cannot read the pattern as another flag.
      jestArgs.push(`--testNamePattern=${pattern}`);
    } else if (/^--(testPathPattern|testNamePattern)=.+$/s.test(arg)) jestArgs.push(arg);
    else if (arg === '-u' || arg === '--updateSnapshot') jestArgs.push('--updateSnapshot');
    // Jest's own --watch asks git for changed files, and tests may not start programs.
    else if (arg === '--watch' || arg === '--watchAll') watch = true;
    else if (arg.startsWith('-')) forbidden();
    else jestArgs.push(arg);
  }
  return { harnessArgs: [...jestArgs, `--watchAll=${watch}`, '--runInBand'], watch };
}

module.exports = { parseFrontendArgs };
