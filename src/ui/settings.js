import { portrait } from '../features/wardrobe/art.js';
import { weatherNames } from '../world/weather.js';
import { seasonLength, seasonNames } from '../world/seasons.js';

const $ = (id) => document.getElementById(id);

export function bindSettings(state, { save, resize, redraw, voice }) {
  function pressed(group) {
    for (const el of $(group).children) el.setAttribute('aria-pressed', String(el.value === state[group]));
  }
  function showWeather(current, season) {
    $('forecast').textContent = state.weather === 'auto' ? '随探索变化 · 当前' + weatherNames[current] : '';
    $('calendar').textContent =
      state.season === 'auto'
        ? '每季 ' + seasonLength / 60 + ' 分钟 · 当前' + seasonNames[season]
        : '已暂停自动轮替';
    pressed('weather');
    pressed('season');
  }
  function choices(group, names) {
    for (const [key, name] of Object.entries(names)) {
      const button = document.createElement('button');
      button.value = key;
      button.textContent = name;
      button.onclick = () => {
        if (state[group] === key) return;
        state[group] = key;
        voice.sfx('switch');
        pressed(group);
        save();
        redraw();
      };
      $(group).append(button);
    }
    pressed(group);
  }
  choices('weather', weatherNames);
  choices('season', seasonNames);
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
