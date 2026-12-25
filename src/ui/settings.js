const $ = (id) => document.getElementById(id);

export function bindSettings(state, { save, resize, redraw }) {
  function settingsUpdate() {
    for (const k of ['night', 'quality', 'tipsOpt']) $(k).setAttribute('aria-pressed', String(state[k]));
    $('tips').hidden = !state.tipsOpt;
  }
  settingsUpdate();
  if (state.quality) resize();
  for (const id of ['night', 'quality', 'tipsOpt'])
    $(id).onclick = () => {
      state[id] = !state[id];
      settingsUpdate();
      save();
      if (id === 'quality') resize();
      if (id === 'night') redraw();
    };
  if (matchMedia('(pointer:coarse)').matches || innerWidth <= 760)
    $('help').textContent =
      '拖动左侧摇杆移动，推到底就能奔跑。按右侧按钮跳跃。单指拖动画面转动视角，双指捏合缩放。靠近蜂蜜就能收集，点小地图可以选择目的地，点布布头像做动作。点蜂蜜罐查看主线、去风车村挖矿或在星贝岛找绒绒换装。';
}
