'use strict';
const babelJest = require('babel-jest').default;
module.exports = babelJest.createTransformer({
  babelrc: false,
  configFile: false,
  presets: [
    [require.resolve('@babel/preset-env'), { targets: { node: 'current' } }],
    [require.resolve('@babel/preset-react'), { runtime: 'automatic' }],
    require.resolve('@babel/preset-typescript'),
  ],
  // Jest remains CJS; only its transformer adapts Vite's compile-time env API.
  plugins: [
    function ({ types: t }) {
      return {
        visitor: {
          MemberExpression(path) {
            const node = path.node;
            if (!t.isMetaProperty(node.object) || node.object.meta.name !== 'import' || node.property.name !== 'env')
              return;
            const env = name =>
              t.memberExpression(t.memberExpression(t.identifier('process'), t.identifier('env')), t.identifier(name));
            const properties = require('../../release/client-env.cjs').keys.map(key =>
              t.objectProperty(t.identifier(`VITE_${key}`), env(`VITE_${key}`)),
            );
            properties.push(t.objectProperty(t.identifier('MODE'), env('NODE_ENV')));
            for (const [key, value] of [
              ['PROD', 'production'],
              ['DEV', 'development'],
            ]) {
              properties.push(
                t.objectProperty(t.identifier(key), t.binaryExpression('===', env('NODE_ENV'), t.stringLiteral(value))),
              );
            }
            path.replaceWith(t.objectExpression(properties));
          },
        },
      };
    },
  ],
});
