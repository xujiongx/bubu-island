import { portrait } from '../features/wardrobe/art.js';
import { weatherNames } from '../world/weather.js';

const $ = (id) => document.getElementById(id);

export function bindSettings(state, { save, resize, redraw, voice }) {
  function showWeather(current) {
    $('forecast').textContent = state.weather === 'auto' ? '随探索变化 · 当前' + weatherNames[current] : '';
    for (const el of $('weather').children)
      el.setAttribute('aria-pressed', String(el.value === state.weather));
  }
  for (const [key, name] of Object.entries(weatherNames)) {
    const button = document.createElement('button');
    button.value = key;
    button.textContent = name;
    button.onclick = () => {
      if (state.weather === key) return;
      const previous = state.weather;
      state.weather = key;
      showWeather(key === 'auto' ? previous : key);
      save();
      redraw();
    };
    $('weather').append(button);
  }
  const options = ['night', 'quality', 'tipsOpt', 'voices'];
  function settingsUpdate() {
    for (const k of options) $(k).setAttribute('aria-pressed', String(state[k]));
    $('tips').hidden = !state.tipsOpt;
    $('hearBubu').disabled = $('hearYier').disabled = !state.voices;
  }
  $('hearBubu').insertAdjacentHTML('afterbegin', portrait(true));
  $('hearYier').insertAdjacentHTML('afterbegin', portrait(false));
  $('hearBubu').onclick = () => voice.preview('bubu');
  $('hearYier').onclick = () => voice.preview('yier');
  settingsUpdate();
  if (state.quality) resize();
  for (const id of options)
    $(id).onclick = () => {
      state[id] = !state[id];
      if (id === 'voices') voice.setEnabled(state.voices);
      settingsUpdate();
      save();
      if (id === 'quality') resize();
      if (id === 'night') redraw();
    };
  if (matchMedia('(pointer:coarse)').matches || innerWidth <= 760)
    $('help').textContent =
      '拖动左侧摇杆移动，推到底就能奔跑。点右侧双箭头跳跃。单指滑动调整视角，双指捏合缩放，点准星回正。靠近蜂蜜就能收集，点小地图选择目的地，点布布头像做动作。点蜂蜜罐查看主线、去风车村挖矿或在星贝岛找绒绒换装。';
  return showWeather;
}
