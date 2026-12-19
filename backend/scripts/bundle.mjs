import { build } from 'esbuild-wasm';

await build({
  entryPoints: ['src/router.ts'],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  outfile: 'dist/router/index.js',
  minify: true,
});

console.log('Bundled backend Lambda -> dist/router/index.js');
