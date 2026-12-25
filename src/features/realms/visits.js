import { speakLine } from '../dialogue/line.js';
import { destinations, townPins, bellCount } from './routes.js';

const $ = (id) => document.getElementById(id);
const views = {
  town: '<circle cx="52" cy="41" r="34" fill="#fff3ba"/><path d="M6 80V49h35V29h22v51h30v8H6" fill="#ffeed3"/><path d="M2 50l22-22 18 18v6H2M33 29L52 3l19 26M60 56l18-22 21 22" fill="#bf5238"/><path d="M10 53h28v13H10zm56 6h23v23H66z" fill="#f09555"/><circle cx="52" cy="43" r="9" fill="#774134"/><path d="M52 38v6h5" fill="none" stroke="white" stroke-width="2"/><path d="M45 81V65q7-14 14 0v16M18 81V70h10v11" fill="#5d9187"/><path d="M2 87Q41 71 103 87" stroke="#749541" stroke-width="11"/>',
  mountain:
    '<circle cx="72" cy="30" r="19" fill="#ffde95"/><path d="M-5 80L26 31l12 11 16-31 44 68" fill="#fff"/><path d="M-5 82l29-44 5 14 12-8 10 9 9-13 9 14 7-4 23 32" fill="#5399bb"/><path d="M-3 83L53 33 41 74 68 56l34 28" fill="#327098"/><path d="M-3 80Q57 61 99 88H-3" fill="#fff"/><path d="M4 85l12-29 11 28m45-1 9-26 12 30" fill="#265c62"/>',
  friend:
    '<circle cx="63" cy="36" r="25" fill="#fff3ba"/><path d="M0 73Q43 35 98 77Z" fill="#ffd492"/><path d="M-6 73Q36 65 62 75T105 73V89H0Z" fill="#288fb2"/><path d="M34 66Q49 41 30 23" fill="none" stroke="#9b5736" stroke-width="6"/><path d="M31 27Q4 18 3 48q9-14 28-21Q13 40 24 50l10-22q18 0 22 13 2-17-21-17Q31 2 12 7Z" fill="#207e5b"/><path d="M69 29l5 12 13 1-10 9 2 12-10-7-11 7 2-13-10-8 13-1Z" fill="#ffa331" stroke="white" stroke-width="3"/>',
};
export function visits(s, { voice, close, travel, notify, save }) {
  const panel = $('localChat');
  let speaker;
  function portal() {
    if (!s.rescued) return;
    const here = s.realm ?? 'friend';
    $('portalHere').textContent = '当前在' + destinations[here].name + ' · 选择下一站';
    $('routes').replaceChildren(
      ...Object.keys(destinations)
        .filter((id) => id !== here)
        .map((id) => {
          const button = document.createElement('button');
          button.dataset.id = id;
          button.innerHTML =
            '<svg aria-hidden="true" viewBox="0 0 105 100">' +
            views[id] +
            '</svg><strong>' +
            destinations[id].name +
            '</strong><small>' +
            destinations[id].detail +
            '</small>';
          button.onclick = () => {
            close();
            travel(id);
          };
          return button;
        }),
    );
    $('portal').showModal();
    $('routes').firstChild.focus();
    voice.sfx('chime');
  }
  function visit(id, second) {
    const town = s.realm === 'town';
    if (town) {
      const pin = townPins.find((p) => p.id === id);
      const fresh = !(s.bells & pin.bell);
      s.bells |= pin.bell;
      const next = townPins.find((p) => p.bell && !(s.bells & p.bell));
      if (fresh) {
        save();
        s.target = next?.id ?? null;
      }
      voice.sfx(fresh && !next ? 'win' : 'chime');
      if (id !== 'market') {
        notify(
          next ? '响铃 ' + bellCount(s) + ' / 3 · 下一站 ' + next.name : '三枚风铃都响了，去花市找阿梨吧！',
          'sprig',
          3100,
        );
        if (!next) s.target = 'market';
        return;
      }
    }
    const next = town && townPins.find((p) => p.bell && !(s.bells & p.bell));
    const line = town
      ? next
        ? '听，是花市的风铃！钟楼和东花园也藏着铃铛。想和我一起，让整座小镇响起来吗？'
        : '听到了吗？三枚风铃都响啦！谢谢你们，把春风带回了镇上。'
      : '沿着北边的绳索走，在坡脚按跳跃，就能往上爬了。记得在平台上歇一歇。山脚右边和峰顶，都能开始滑雪。';
    const target = town ? next?.id : 'summit';
    speaker = { id, second };
    $('hostName').textContent = town ? '花商 · 阿梨' : '向导 · 小松';
    $('localLine').textContent = line;
    $('localNext').textContent = town ? (next ? '去' + next.name : '再见，阿梨') : '指引到山顶';
    $('localNext').onclick = () => {
      close();
      s.target = target ?? null;
    };
    panel.showModal();
    $('localNext').focus();
    speakLine($('localLine'), town ? 'town' : 'guide', s, voice);
  }
  return {
    portal,
    visit,
    get speaker() {
      return speaker;
    },
  };
}
