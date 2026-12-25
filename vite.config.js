import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const license = readFileSync(new URL('../LICENSE', import.meta.resolve('three')), 'utf8');

export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: 'three-license',
      apply: 'build',
      // Embed the notice in the HTML so JS minification cannot strip it.
      transformIndexHtml(html) {
        return html.replace('</head>', () => '<!-- Three.js\n' + license + '-->\n  </head>');
      },
    },
  ],
  build: {
    target: 'es2020',
    modulePreload: false,
  },
});
