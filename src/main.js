import icons from './ui/icons.svg?raw';
import { updatePortraits } from './features/wardrobe/art.js';
import { startGame } from './game/start.js';

document.body.insertAdjacentHTML('afterbegin', icons);
updatePortraits();

// Allow the splash to paint before setting up terrain and WebGL.
const splash = document.getElementById('splash');
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    try {
      startGame();
      requestAnimationFrame(() => {
        splash.style.opacity = '0';
        setTimeout(() => splash.remove(), 500);
      });
    } catch (error) {
      console.error(error);
      splash.querySelector('span').textContent =
        '小岛没能加载成功。\n请在启用 WebGL 2 和硬件加速的浏览器中打开。';
    }
  }),
);
