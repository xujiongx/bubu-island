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
      voice.sfx('switch');
      showWeather(key === 'auto' ? previous : key);
      save();
      redraw();
    };
    $('weather').append(button);
  }
  const options = ['night', 'quality', 'tipsOpt', 'voices', 'music', 'effects', 'narration'];
  function settingsUpdate() {
    for (const k of options) $(k).setAttribute('aria-pressed', String(state[k]));
    $('tips').hidden = !state.tipsOpt;
    $('narration').disabled = $('hearBubu').disabled = $('hearYier').disabled = !state.voices;
    $('voiceHint').textContent = !state.voices
      ? '开启角色声音后可试听和朗读对话。'
      : state.narration
        ? '主线使用小熊配音，其他对话优先使用设备中文语音。'
        : '对话改用拟声，动作短句和字幕保留。';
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
      if (id === 'narration') voice.setNarration(state.narration);
      if (id === 'music') voice.setMusic(state.music);
      if (id === 'effects') voice.setEffects(state.effects);
      voice.sfx('switch');
      settingsUpdate();
      save();
      if (id === 'quality') resize();
      if (id === 'night') redraw();
    };
  if (matchMedia('(pointer:coarse)').matches || innerWidth <= 760)
    $('help').textContent =
      '摇杆推到底奔跑。点双箭头跳跃，靠近粗树或梯子时点它攀爬，再点跳离。单指转向，双指缩放，点准星回正。点门前提示进屋，点头像做动作，点蜂蜜罐看主线。';
  return showWeather;
}
