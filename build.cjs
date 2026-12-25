const fs = require('node:fs');
const path = require('node:path');
process.chdir(__dirname);
const app = require('esbuild').buildSync({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  format: 'iife',
  define: { __TEST__: JSON.stringify(process.argv.includes('--test')) },
  minify: true,
  legalComments: 'inline',
  target: 'es2020',
}).outputFiles[0].text;
const license = fs.readFileSync(path.resolve(path.dirname(require.resolve('three')), '../LICENSE'), 'utf8');
const html = fs
  .readFileSync('template.html', 'utf8')
  .replace(
    '<!--bundle-->',
    () =>
      '<!-- Three.js\n' +
      license +
      '\n-->\n<script>' +
      app.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  );
fs.writeFileSync(process.argv.includes('--test') ? '.test.html' : 'index.html', html);
