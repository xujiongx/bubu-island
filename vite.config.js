import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const licenses = ['three', 'cannon-es']
  .map((name) => name + '\n' + readFileSync(new URL('../LICENSE', import.meta.resolve(name)), 'utf8'))
  .join('\n');

export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: 'runtime-licenses',
      apply: 'build',
      // Embed the notice in the HTML so JS minification cannot strip it.
      transformIndexHtml(html) {
        return html.replace('</head>', () => '<!-- ' + licenses + '-->\n  </head>');
      },
    },
  ],
  build: {
    target: 'es2020',
    modulePreload: false,
  },
});
