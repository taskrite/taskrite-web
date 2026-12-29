const fs = require('node:fs');
const path = require('node:path');
const dotenv = require('dotenv');
const { normalize } = require('./client-env.cjs');

function resolveReleaseConfig(root, environment = process.env) {
  const client = normalize(environment);
  if (environment.TASKRITE_TEST_BUILD === '1' || environment.NODE_ENV === 'test') {
    const isolation = require('../test-infrastructure/isolation/contract-v1.cjs');
    return isolation.build(
      { ...environment, ...client, REACT_APP_API_BASE_URL: client.VITE_API_BASE_URL },
      isolation.read(environment),
    );
  }
  // Deliberately do not read .env, .env.local or either *.local variant.
  const productionFile = path.join(root, '.env.production');
  const production = fs.existsSync(productionFile) ? dotenv.parse(fs.readFileSync(productionFile)) : {};
  const publicSettings = { ...normalize(production), ...client };
  const apiUrl = publicSettings.VITE_API_BASE_URL ?? 'https://api.example.com';
  const mode = publicSettings.VITE_DEPLOYMENT_MODE ?? 'SaaS';
  const deploymentMode = /^saas$/i.test(mode.trim()) ? 'SaaS' : /^enterprise$/i.test(mode.trim()) ? 'Enterprise' : null;
  if (!deploymentMode) throw new Error('Release deployment mode must be SaaS or Enterprise.');
  const api = resolveApiAddress(apiUrl.trim());
  return {
    ...api,
    deploymentMode,
    environment: { ...publicSettings, VITE_API_BASE_URL: api.apiUrl, VITE_DEPLOYMENT_MODE: deploymentMode },
  };
}

function resolveApiAddress(apiUrl) {
  // The web server also serves the API, so the app uses the address it was opened with.
  if (apiUrl === 'same-origin') return { apiUrl, apiOrigin: apiUrl };
  let url;
  try {
    url = new URL(apiUrl);
  } catch {
    throw new Error('Release API URL must be an absolute HTTPS URL.');
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '[::1]' ||
    /^127\./.test(host) ||
    host === '0.0.0.0'
  ) {
    throw new Error(
      'Release API URL must use HTTPS without credentials/query/fragment and must not target localhost or loopback.',
    );
  }
  return { apiUrl: url.href.replace(/\/+$/, ''), apiOrigin: url.origin };
}

module.exports = { resolveReleaseConfig };
