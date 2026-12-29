import fs from 'node:fs';
import path from 'node:path';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { performance } from 'node:perf_hooks';
import { build } from 'vite';

const root = process.cwd().replaceAll('\\', '/');
const label = process.argv[2] || 'current';
if (!/^[a-z0-9-]+$/.test(label)) throw new Error('Analysis label must use lowercase letters, digits and hyphens.');
const relative = id =>
  id
    .replaceAll('\\', '/')
    .replace(root + '/', '')
    .replaceAll('\0', '');
const sizes = code => ({
  bytes: Buffer.byteLength(code),
  gzip: gzipSync(code).length,
  brotli: brotliCompressSync(code).length,
});
// No browser, API call or filesystem artifact is produced by the compiler.
// renderedLength attributes tree-shaken, pre-minification module contribution;
// gzip/Brotli sizes describe each complete generated chunk, not module attribution.
const started = performance.now();
let data;
await build({
  build: { write: false },
  plugins: [
    {
      name: 'taskrite-performance-analysis',
      generateBundle: {
        order: 'post',
        handler(_options, bundle) {
          const chunks = Object.values(bundle)
            .filter(item => item.type === 'chunk')
            .map(chunk => {
              const modules = Object.entries(chunk.modules).map(([id, value]) => ({
                id: relative(id),
                renderedLength: value.renderedLength,
                importers: (this.getModuleInfo(id)?.importers || []).map(relative),
              }));
              const packages = {};
              for (const module of modules) {
                const name = module.id.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1] || '(application)';
                packages[name] = (packages[name] || 0) + module.renderedLength;
              }
              return {
                file: chunk.fileName,
                name: chunk.name,
                isEntry: chunk.isEntry,
                isDynamicEntry: chunk.isDynamicEntry,
                facade: chunk.facadeModuleId && relative(chunk.facadeModuleId),
                imports: chunk.imports,
                dynamicImports: chunk.dynamicImports,
                ...sizes(chunk.code),
                packages: Object.fromEntries(Object.entries(packages).sort((a, b) => b[1] - a[1])),
                modules,
              };
            });
          const assets = Object.values(bundle)
            .filter(item => item.type === 'asset' && item.fileName.endsWith('.css'))
            .map(asset => ({ file: asset.fileName, ...sizes(asset.source) }));
          const byFile = new Map(chunks.map(chunk => [chunk.file, chunk]));
          function closure(file, result = new Set()) {
            if (result.has(file)) return result;
            result.add(file);
            for (const dependency of byFile.get(file)?.imports || [])
              if (byFile.has(dependency)) closure(dependency, result);
            return result;
          }
          const entry = chunks.find(chunk => chunk.isEntry);
          const initial = closure(entry.file);
          const workspace = chunks.find(chunk => chunk.facade === 'src/app/layout/ResponsiveLayout.tsx');
          const authenticated = new Set([...initial, ...(workspace ? closure(workspace.file) : [])]);
          const sum = files =>
            [...files].reduce(
              (total, file) => {
                for (const key of ['bytes', 'gzip', 'brotli']) total[key] += byFile.get(file)[key];
                return total;
              },
              { bytes: 0, gzip: 0, brotli: 0 },
            );
          data = {
            label,
            node: process.version,
            initial: { files: [...initial], ...sum(initial) },
            authenticatedBase: { files: [...authenticated], ...sum(authenticated) },
            total: sum(byFile.keys()),
            css: assets,
            routes: chunks
              .filter(chunk => chunk.isDynamicEntry && /^src\/features\/[^/]+\/pages\//.test(chunk.facade ?? ''))
              .map(chunk => {
                const files = closure(chunk.file);
                return {
                  routeModule: chunk.facade,
                  files: [...files],
                  totalWithInitial: sum(new Set([...initial, ...files])),
                  totalWithWorkspace: sum(new Set([...authenticated, ...files])),
                  incremental: sum(new Set([...files].filter(file => !initial.has(file)))),
                };
              }),
            chunks: chunks.sort((a, b) => b.bytes - a.bytes),
          };
        },
      },
    },
  ],
});
data.analysisBuildSeconds = (performance.now() - started) / 1000;
fs.mkdirSync('.tmp', { recursive: true });
fs.writeFileSync(path.join('.tmp', `perf-${label}.json`), JSON.stringify(data, null, 2));
console.log(
  JSON.stringify({
    initial: data.initial,
    total: data.total,
    largest: data.chunks.slice(0, 4).map(({ file, bytes }) => ({ file, bytes })),
  }),
);
