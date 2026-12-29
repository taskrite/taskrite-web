const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { resolveReleaseConfig } = require('./config.cjs');

try {
  const root = process.cwd();
  if (process.argv.includes('--isolated-test')) process.env.TASKRITE_TEST_BUILD = '1';
  const config = resolveReleaseConfig(root);
  if (config.artifactKind === 'isolated-test') require('../test-infrastructure/isolation/entry.cjs').native();
  if (process.argv.includes('--check')) {
    console.log(JSON.stringify({ apiUrl: config.apiUrl, deploymentMode: config.deploymentMode }));
  } else {
    const output = path.resolve(root, process.env.BUILD_PATH || 'build');
    if (
      output === root ||
      !output.startsWith(root + path.sep) ||
      ['src', 'public', 'node_modules', '.git'].some(
        name => output === path.join(root, name) || output.startsWith(path.join(root, name) + path.sep),
      )
    ) {
      throw new Error('Build output must be a dedicated directory inside the frontend workspace.');
    }
    // Vite clears the output directory. Release dotenv loading is disabled.
    process.env.NODE_ENV = 'production';
    async function build() {
      const { build } = await import('vite');
      await build();
      const manifestPath = path.join(output, 'vite-manifest.json');
      if (!fs.existsSync(manifestPath)) throw new Error('Vite manifest missing.');
      const hashes = {};
      function hashFiles(directory) {
        for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
          const full = path.join(directory, item.name);
          if (item.isDirectory()) hashFiles(full);
          else
            hashes[path.relative(output, full).replace(/\\/g, '/')] = crypto
              .createHash('sha256')
              .update(fs.readFileSync(full))
              .digest('hex');
        }
      }
      hashFiles(output);
      fs.writeFileSync(
        path.join(output, 'taskrite-release.json'),
        JSON.stringify(
          {
            bundler: 'vite',
            artifactKind: config.artifactKind || 'production-release',
            contractVersion: config.contractVersion,
            runId: config.runId,
            contractSha256: config.contractSha256,
            apiUrl: config.apiUrl,
            apiOrigin: config.apiOrigin,
            deploymentMode: config.deploymentMode,
            hashes,
          },
          null,
          2,
        ),
      );
      require('./artifact-integrity.cjs').verifyIntegrity(output, config);
    }
    build().catch(error => {
      console.error(error.message);
      process.exitCode = 1;
    });
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
