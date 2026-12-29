'use strict';
// Only these public settings may enter a browser bundle. Never spread process.env.
const keys = ['API_BASE_URL', 'DEPLOYMENT_MODE', 'ENABLE_CLIENT_CONSOLE'];
function normalize(environment) {
  const result = {};
  for (const key of keys) {
    const current = environment[`VITE_${key}`],
      legacy = environment[`REACT_APP_${key}`];
    if (current !== undefined && legacy !== undefined && current !== legacy) {
      throw new Error(`Conflicting client environment aliases: ${key}`);
    }
    if (current !== undefined || legacy !== undefined) result[`VITE_${key}`] = current ?? legacy;
  }
  return result;
}
module.exports = { keys, normalize };
