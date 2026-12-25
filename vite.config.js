import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const credits =
  '一二、布布原作者为黄小B。角色配音由用户提供的 12bb 本地录音与 ZipVoice-Distill（Han Zhu 等，k2-fsa）生成。Emilia 预训练权重采用 CC BY-NC 许可。游戏未内置权重或参考录音。';
const licenses = ['three', 'cannon-es']
  .map((name) => name + '\n' + readFileSync(new URL('../LICENSE', import.meta.resolve(name)), 'utf8'))
  .concat(credits)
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
