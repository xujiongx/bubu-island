import { speakLine } from '../dialogue/line.js';
import { labels, palette, colors, defaultLooks } from '../../characters/looks.js';
import { names, pairMoves } from '../../characters/motion.js';
import { icon, portrait, lookArt, setArt, actionArt, updatePortraits } from './art.js';
import { actors, swatches, copyLooks, randomLook, sets, currentSet, wearSet } from './outfits.js';
import { createPreview } from './preview.js';
import { commissions, mismatch, orderStars } from './orders.js';
import { savePhoto } from '../../ui/hud.js';
import interior from './interior.svg?inline';

const $ = (id) => document.getElementById(id);
const template = `
<section id="tailorChat" class="mineCard">
  <button id="byeTailor" class="mineDismiss" aria-label="告别绒绒">${icon('close')}</button>
  <div class="speech">
    <svg id="tailorFace" viewBox="0 0 100 100" aria-hidden="true" fill="#fffbef" stroke="#693e2e" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
      <path d="M29 49C4 4 32-11 43 42H55C69-19 94 10 71 48"/>
      <path stroke="#ffada7" stroke-width="7" d="M26 21l9 23m35-25-8 24"/>
      <path fill="#ff887d" d="M23 98Q23 67 50 67T77 98"/>
      <path d="M18 60C15 27 83 23 82 59Q87 82 50 82T18 60Z"/>
      <path class="tailorEyes" stroke-width="5" d="M36 58v1m28-1v1"/>
      <path stroke="#ffada7" stroke-width="7" d="M26 66h5m38 0h5"/>
      <path fill="#f28f82" d="M46 61h8q-4 7-8 0"/><ellipse id="tailorMouth" cx="50" cy="68.5" rx="3.5" ry="3.6" fill="#d66d62"/><path fill="none" d="M43 66q2 4 7-1 4 5 7 1"/>
      <path fill="#73d2bb" d="M68 34q-19-11-12 7l13-2q15 16 13-4Q79 32 68 34Z"/><circle cx="68" cy="37" r="4" fill="#ffe791"/>
    </svg>
    <div><h1>绒绒 <small>贝壳换装屋房主</small></h1><p id="tailorWords" aria-live="polite"></p></div>
  </div>
  <div class="tailorChoices"><button class="soft" id="askTailor">聊聊搭配</button>
    <button class="soft" id="takeOrders">穿搭委托</button>
    <button class="primary" id="enterShop">${icon('hanger')}进屋试衣</button></div>
</section>
<section id="fitting" hidden>
  <div id="mirror">
    <img id="atelier" alt="" />
    <canvas id="previewBears" aria-label="一二在左，布布在右。点选角色，左右拖动转身。"></canvas>
    <header><h1>${icon('hanger')}贝壳换装屋</h1><span>点选小熊 · 拖动转身</span></header>
    <button id="fitPhoto" title="拍张合照 (P)" aria-label="拍张合照"><svg><use href="#camera" /></svg>合照</button>
    <section id="orderCard" hidden aria-live="polite">
      <strong id="orderTitle"></strong><span id="orderHint"></span>
      <div id="orderItems"></div>
    </section>
    <div id="motionBar"><button id="syncMotion" aria-pressed="true" title="两只小熊同步做动作"><i></i>同步</button>
      <div id="motions" role="group" aria-label="动作与表情"></div>
      <button id="moreMotions" aria-label="切换动作页" aria-controls="motions"></button></div>
  </div>
  <div id="closet">
    <div class="closetTitle"><h2 id="closetName">今日穿搭</h2>
      <button id="shuffleLook">${icon('dice')}随机搭配</button>
      <button id="cancelLooks" title="取消换装 (Esc)" aria-label="取消换装">${icon('close')}</button>
    </div>
    <div id="actors" role="group" aria-label="选择小熊"></div>
    <div class="styleTabs"><div id="slots" role="group" aria-label="类别"></div>
      <button id="moreStyles" aria-label="切换款式页" aria-controls="styles"></button></div>
    <div id="styles" role="group" aria-label="款式"></div>
    <div class="colors"><span id="colorTitle">配色</span><div id="swatches" role="group" aria-label="配色"></div></div>
    <div class="closetActions"><button id="resetLook">${icon('reset')}还原</button>
      <button id="wearLooks">${icon('check')}<span>确认穿上</span></button></div>
  </div>
</section>`;

function options(id, items, onSelect, paint = (name) => name) {
  const buttons = items.map((name, index) => {
    const el = document.createElement('button');
    el.innerHTML = paint(name, index);
    el.setAttribute('aria-label', name);
    el.onclick = () => onSelect(index);
    $(id).append(el);
    return el;
  });
  return buttons;
}
function mark(buttons, index) {
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
}

export function createShop(state, controls, save, notify, close, voice, won) {
  const room = $('shopRoom');
  room.innerHTML = template;
  updatePortraits(state.looks);
  $('atelier').src = interior;
  let preview, draft, who, slot, sync, tip;
  let orders, mistakes, step;
  const setTab = labels.length, styleCount = 6, motionCount = 9;
  let styleOffset = 0, motionOffset = 0;
  const submit = $('wearLooks').querySelector('span');
  const bears = options('actors', ['一二', '布布'], select, (name, i) => portrait(i === 1) + name);
  const tabs = options('slots', ['服装', '头饰', '配饰', '套装'], (i) => {
    slot = i;
    showWorn();
  });
  const items = options('styles', labels[0].slice(0, styleCount), (index) => {
    const current = draft[actors[who]];
    const i = index + styleOffset;
    if (slot === setTab) draft[actors[who]] = wearSet(sets[index]);
    else if (current[slot][0] !== i) current[slot] = [i, colors[slot][i]];
    change();
  });
  const paints = options(
    'swatches',
    swatches,
    (i) => {
      draft[actors[who]][slot][1] = i;
      change();
    },
    () => icon('check'),
  );
  paints.forEach((el, i) => {
    el.title = swatches[i];
    el.style.backgroundColor = palette[i];
  });
  const motions = options('motions', names.slice(0, motionCount), (i) => {
    const id = i + motionOffset;
    if (pairMoves.has(id)) sync = true;
    preview.act(who, id, sync);
    voice.gesture(id, actors[who], sync ? id : 0);
    renderMotions();
  });
  function renderMotions() {
    $('syncMotion').setAttribute('aria-pressed', String(sync));
    $('moreMotions').innerHTML = '<b>›</b>' + (motionOffset ? '2/2' : '1/2');
    mark(motions, preview.motion(who) - motionOffset);
    motions.forEach((button, index) => {
      const id = index + motionOffset;
      button.innerHTML = actionArt(id) + names[id];
      button.title = names[id];
      button.setAttribute('aria-label', names[id]);
    });
  }
  $('moreMotions').onclick = () => {
    motionOffset = motionOffset ? 0 : motionCount;
    renderMotions();
  };
  $('moreStyles').onclick = () => {
    styleOffset = styleOffset ? 0 : styleCount;
    render();
  };
  function select(i) {
    who = i;
    motionOffset = preview.motion(who) < motionCount ? 0 : motionCount;
    renderMotions();
    showWorn();
  }
  function showWorn() {
    const item = draft[actors[who]][slot]?.[0] ?? 0;
    styleOffset = item < styleCount ? 0 : styleCount;
    render();
  }
  function change() {
    voice.sfx('switch');
    preview.dress(who, draft[actors[who]]);
    showWorn();
  }
  function render() {
    const look = draft[actors[who]], preset = slot === setTab;
    const [item, color] = preset ? [currentSet(look), -1] : look[slot];
    mark(bears, who);
    mark(tabs, slot);
    mark(items, item - styleOffset);
    mark(paints, item ? color : -1);
    tabs[setTab].hidden = !!orders;
    $('moreStyles').hidden = preset || !!orders;
    $('moreStyles').textContent = styleOffset ? '2/2 ›' : '1/2 ›';
    $('swatches').hidden = preset;
    $('colorTitle').textContent = preset ? '选好套装后，可在各分类中调整配色' : '配色';
    paints.forEach((button) => (button.disabled = preset || !item));
    items.forEach((button, index) => {
      const i = index + styleOffset;
      const name = preset ? sets[i].name : labels[slot][i];
      const art = preset
        ? setArt(!!who, sets[i].items[0], palette[colors[0][sets[i].items[0]]])
        : !slot && !i ? portrait(!!who) : lookArt(slot, i, palette[i === item ? color : colors[slot][i]]);
      button.innerHTML = art + name + (i === item ? icon('check') : '');
      button.setAttribute('aria-label', name);
    });
    $('resetLook').title = '恢复' + (who ? '布布' : '一二') + '的默认造型';
  }
  function leave() {
    voice.stopTalk();
    voice.sfx('close');
    draft = null;
    room.close();
    close();
  }
  function nextOrder() {
    const { theme, model, items } = orders[step];
    const name = model ? '布布' : '一二';
    $('orderTitle').textContent = step + 1 + '/3 · ' + name + '的' + theme;
    $('orderHint').textContent = step ? '上一套完成！' : '按清单搭配，首胜得蜂蜜';
    $('orderItems').replaceChildren(
      ...items.map(([style, color], i) => {
        const chip = document.createElement('button');
        chip.style.setProperty('--dye', palette[color]);
        chip.textContent = swatches[color] + labels[i][style];
        chip.onclick = () => {
          slot = i;
          select(model);
        };
        return chip;
      }),
    );
    // Start from a blank model so even a saved matching look requires play.
    draft[actors[model]] = labels.map(() => [0, 0]);
    preview.dress(model, draft[actors[model]]);
    slot = 0;
    select(model);
    tabs[0].focus({ preventScroll: true });
  }
  function deliver() {
    if (step === orders.length) return enter(true);
    const order = orders[step];
    const missing = mismatch(order, draft[actors[order.model]]);
    if (missing !== -1) {
      mistakes++;
      $('orderHint').textContent = '再看看' + ['服装', '头饰', '配饰'][missing] + '和配色';
      slot = missing;
      select(order.model);
      voice.sfx('switch');
      return;
    }
    if (++step < orders.length) {
      voice.sfx('honey');
      nextOrder();
      return;
    }
    const stars = orderStars(mistakes);
    $('orderTitle').textContent = '三套交齐！' + '★'.repeat(stars);
    $('orderHint').textContent = won('boutique', stars);
    $('orderItems').textContent = '已为你保留原来的穿搭';
    submit.textContent = '再接一单';
    preview.act(who, 4, true);
    voice.sfx('win');
    render();
  }
  function enter(challenge = false) {
    voice.stopTalk();
    voice.sfx('door');
    $('tailorChat').hidden = true;
    $('fitting').hidden = false;
    draft = copyLooks(state.looks);
    orders = challenge ? commissions() : null;
    step = mistakes = 0;
    $('orderCard').hidden = !challenge;
    $('motionBar').hidden = $('shuffleLook').hidden = challenge;
    $('closetName').textContent = challenge ? '绒绒的委托' : '今日穿搭';
    submit.textContent = challenge ? '交给绒绒' : '确认穿上';
    $('cancelLooks').setAttribute('aria-label', challenge ? '退出委托' : '取消换装');
    slot = 0;
    sync = true;
    preview ??= createPreview($('previewBears'), select, voice);
    preview.reset(draft);
    preview.resize(state.quality);
    if (challenge) return nextOrder();
    select(1);
    bears[who].focus({ preventScroll: true });
  }
  function talk() {
    $('fitting').hidden = true;
    $('tailorChat').hidden = false;
    tip = 0;
    $('takeOrders').textContent = '穿搭委托' + '★'.repeat(state.roomBest.boutique ?? 0);
    $('tailorWords').textContent = state.rescued
      ? '一二，布布，欢迎光临！要不要试试我刚缝好的新衣服？今天两位的搭配都由你来定。'
      : '布布，试衣镜能照见泡泡里的一二。你可以先给她挑件新衣服，别忘了去星星拱门救她哦！';
    room.showModal();
    voice.sfx('open');
    speakLine($('tailorWords'), 'tailor', state, voice);
    $('enterShop').focus({ preventScroll: true });
  }
  $('askTailor').onclick = () => {
    const lines = [
      '布布穿上小蜜蜂，再给一二戴朵小雏菊。两只凑在一起，就像在花丛里采蜜呢！',
      '点小熊就能换人，拖一拖还能看背面。挑好衣服后，试试让他们一起比心吧。',
      '我只收笑脸，不收蜂蜜。两位都打扮好后，记得点「确认穿上」哦！',
    ];
    $('tailorWords').textContent = lines[tip++ % lines.length];
    voice.sfx('switch');
    speakLine($('tailorWords'), 'tailor', state, voice);
  };
  $('enterShop').onclick = () => enter();
  $('takeOrders').onclick = () => enter(true);
  $('byeTailor').onclick = $('cancelLooks').onclick = leave;
  room.oncancel = (e) => {
    e.preventDefault();
    leave();
  };
  $('syncMotion').onclick = () => {
    sync = !sync;
    if (sync) preview.act(who, preview.motion(who), true);
    else if (pairMoves.has(preview.motion(who))) {
      preview.act(who, 0, true);
      motionOffset = 0;
    }
    renderMotions();
  };
  $('shuffleLook').onclick = () => {
    const actor = actors[who];
    if (slot === setTab) {
      const worn = currentSet(draft[actor]);
      const choices = sets.filter((_, i) => i !== worn);
      draft[actor] = wearSet(choices[Math.floor(Math.random() * choices.length)]);
    } else draft[actor] = randomLook();
    change();
  };
  $('resetLook').onclick = () => {
    const actor = actors[who];
    draft[actor] = defaultLooks[actor].map((choice) => [...choice]);
    change();
  };
  $('fitPhoto').onclick = () => {
    voice.sfx('photo');
    savePhoto(preview.photo($('atelier')), '一二布布合照');
    $('previewBears').animate([{ opacity: 0.2 }, { opacity: 1 }], 260);
  };
  $('wearLooks').onclick = () => {
    if (orders) return deliver();
    controls.dress(draft);
    updatePortraits(state.looks);
    const saved = save();
    leave();
    notify(saved ? '一二和布布换好新衣服啦！' : '已换装，浏览器未能保存这次搭配', 'sprig', 2800);
  };
  return {
    talk,
    resize() {
      if (draft) preview.resize(state.quality);
    },
    frame(now) {
      if (draft) preview.frame(now, state.quality);
      else $('tailorMouth').style.transform = 'scaleY(' + voice.speaking().toFixed(2) + ')';
    },
    key(e) {
      if (draft && e.code === 'KeyP') {
        e.preventDefault();
        if (!e.repeat) $('fitPhoto').click();
        return;
      }
      if (e.code !== 'Escape' && e.code !== 'KeyF') return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Escape') leave();
      else if (!draft) enter();
    },
  };
}
