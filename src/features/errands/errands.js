import { sitesById } from '../../world/frontier.js';
import { zones } from '../combat/zones.js';
import { errands, perform, requirements, status } from './data.js';
import { createResidents } from './models.js';

const phases = { open: '可接取', active: '进行中', ready: '可交付', done: '已完成' };
const address = (npc) => sitesById.get(npc.site).name + ' · ' + npc.name;
const reward = (job) => job.coins + ' 金币' + (job.bait ? ' ＋ 香草饵 ×' + job.bait : '');
function portrait({ animal, fur, coat }) {
  const owl = animal === 'owl',
    pointed = owl || animal === 'fox';
  const side = `<g fill="${fur}">${
    pointed
      ? '<path d="M7 30 8 8Q9 4 14 7L33 20Z"/>'
      : '<circle cx="13" cy="20" r="10"/><circle cx="13" cy="20" r="6" fill="#f9b094"/>'
  }</g>`;
  return `<svg viewBox="0 0 68 68" aria-hidden="true">
    <circle fill="${coat}" cx="34" cy="34" r="34"/>
    ${side}<g transform="translate(68 0) scale(-1 1)">${side}</g>
    <ellipse cx="34" cy="35" rx="28" ry="24" fill="${fur}"/>
    <g fill="#fff1d6">${
      owl
        ? '<circle cx="22" cy="34" r="12"/><circle cx="46" cy="34" r="12"/>'
        : '<ellipse cx="34" cy="45" rx="15" ry="9"/>'
    }</g>
    <g fill="#593422"><ellipse cx="22" cy="34" rx="2.7" ry="3.8"/><ellipse cx="46" cy="34" rx="2.7" ry="3.8"/>
    ${owl ? '<path fill="#ed9330" d="M29 41 34 49 39 41Z"/>' : '<ellipse cx="34" cy="41" rx="4" ry="3"/>'}</g>
    <g fill="#ed916b"><ellipse cx="14" cy="40" rx="4" ry="2.7"/><ellipse cx="54" cy="40" rx="4" ry="2.7"/></g></svg>`;
}
const button = (cmd, text, id = '', primary = false) =>
  `<button class="${primary ? 'primary' : 'soft'}" data-errand="${cmd}" value="${id}">${text}</button>`;
const filters = { all: '全部', active: '已接取', ready: '可交付', done: '已完成' };

export function createErrands({ game, state, save, voice, close, guide }) {
  const residents = createResidents(game, state);
  const dialog = document.getElementById('errands');
  const log = state.errands;
  let npc,
    filter,
    line = '',
    result = '';
  const turns = new Map();
  const tracked = (job) => log.tracked === job.id;
  function card(job, phase) {
    const { id, issuer, recipient, to } = job;
    const finished = phase === 'done',
      offered = phase === 'open',
      ready = phase === 'ready';
    const at = offered ? issuer : recipient;
    const checklist = finished ? [] : requirements(state, job);
    const steps = checklist
      .map(
        (n) =>
          `<span class="${n.complete ? 'met' : ''}">${n.complete ? '✓ ' : ''}${n.text}</span>${n.hint ?? ''}`,
      )
      .join('');
    const hunts = zones.filter((zone) => job.needs.some((n) => n.drop === zone.id || n.item === zone.id));
    const huntHint =
      !finished && hunts.length
        ? hunts.map((z) => sitesById.get(z.home).name + '附近有' + z.name).join('，') +
          '。靠近至 2.5 米内拾取战利品，卖出后只保留累计进度。'
        : '';
    const controls = [];
    if (offered && npc === issuer) controls.push(button('accept', '接取任务', id, true));
    if (!offered && !finished) {
      if (ready && npc === recipient)
        controls.push(button('deliver', to ? '送出信件' : '交付任务', id, true));
      controls.push(button('track', tracked(job) ? '取消追踪' : '追踪任务', id));
    }
    if (phase === 'active') {
      const next = checklist.find((step) => step.nextSite)?.nextSite;
      if (next) controls.push(button('guide', '前往' + sitesById.get(next).name, next));
      for (const zone of hunts) {
        const needed = job.needs.some(
          (n) =>
            (n.drop === zone.id && (state.bag.found[n.drop] ?? 0) < n.count) ||
            (n.item === zone.id && (state.bag.items[n.item] ?? 0) < n.count),
        );
        if (needed) controls.push(button('guide', '寻找' + zone.name, zone.id));
      }
    }
    if (!finished && npc !== at) controls.push(button('guide', '导航到' + at.name, at.id));
    return `<article data-job="${id}" data-phase="${phase}">
     <div class="errand-title"><h2>${job.title}</h2><b>${tracked(job) ? '追踪中 · ' : ''}${
      phases[phase]
    }</b></div>
     ${
       !npc || to
         ? `<small>${address(issuer)} ${to ? ' → ' + address(recipient) : ' · ' + issuer.role}</small>`
         : ''
     }
     ${
       finished
         ? ''
         : `<p>${job.text}</p><div class="errand-steps">${steps}</div>${
             huntHint ? '<small>' + huntHint + '</small>' : ''
           }`
     }
     <footer><strong>${finished ? '已获得 ' : '奖励 '}${reward(job)}</strong>${controls.join(
      '',
    )}</footer></article>`;
  }
  function render() {
    const jobs = errands.map((job) => ({ job, phase: status(state, job) }));
    const counts = {
      all: jobs.length,
      active: log.active.length,
      ready: jobs.filter((x) => x.phase === 'ready').length,
      done: log.done.length,
    };
    const visible = jobs.filter(({ job, phase }) =>
      npc
        ? job.issuer === npc || (job.recipient === npc && phase === 'ready')
        : filter === 'all' || phase === filter || (filter === 'active' && phase === 'ready'),
    );
    const rank = ({ job, phase }) =>
      phase === 'ready' && job.recipient === npc
        ? -2
        : tracked(job)
        ? -1
        : ['ready', 'active', 'open', 'done'].indexOf(phase);
    const cards = visible
      .sort((a, b) => rank(a) - rank(b))
      .map(({ job, phase }) => card(job, phase))
      .join('');
    const header = npc
      ? `${portrait(npc)}<div><small>${sitesById.get(npc.site).name} · ${npc.role}</small><h1>${
          npc.name
        }</h1></div>`
      : `<div><small>营地伙伴 · 已完成 ${counts.done} / ${counts.all}</small><h1>任务手册</h1></div>`;
    const menu = npc
      ? `<div class="errand-chat"><p>${line}</p>${button('chat', '聊一聊')}</div>`
      : `<nav aria-label="筛选任务">${Object.entries(filters)
          .map(
            ([key, name]) =>
              `<button data-errand="filter" value="${key}" aria-pressed="${filter === key}">${name} ${
                counts[key]
              }</button>`,
          )
          .join('')}</nav>`;
    dialog.innerHTML = `<button class="close" data-errand="close" aria-label="关闭"><svg><use href="#cross"/></svg></button>
      <header>${header}</header>${menu}
      <div class="errand-feedback" role="status">${result}</div>
      <section>${cards || '<p>这里还没有任务。选择「全部」，导航到营地并与伙伴交谈吧。</p>'}</section>`;
    dialog.setAttribute('aria-label', npc ? '和' + npc.name + '交谈' : '任务手册');
  }
  function nextLine() {
    const turn = turns.get(npc) ?? 0;
    turns.set(npc, turn + 1);
    line = npc.lines[turn % npc.lines.length];
  }
  function show(person = null) {
    npc = person;
    filter = 'all';
    result = '';
    if (npc) nextLine();
    render();
    dialog.scrollTop = 0;
  }
  dialog.addEventListener('click', (e) => {
    const control = e.target.closest('button[data-errand]');
    if (!control) return;
    const {
      value: id,
      dataset: { errand: cmd },
    } = control;
    if (cmd === 'close') return close();
    if (cmd === 'guide') return guide(id);
    result = '';
    let sound = 'chime';
    let focus = `[data-errand="${cmd}"][value="${id}"]`;
    if (cmd === 'chat') nextLine();
    else if (cmd === 'filter') filter = id;
    else {
      const job = errands.find((j) => j.id === id);
      if (!perform(state, cmd, id, npc?.id)) {
        result = '暂时无法交付，请检查背包数量和奖励上限。';
        sound = null;
      } else {
        if (cmd === 'accept') result = '已接取并追踪「' + job.title + '」';
        if (cmd === 'track') result = tracked(job) ? '正在追踪「' + job.title + '」' : '已取消追踪';
        if (cmd === 'deliver') {
          sound = 'win';
          line = job.reply ?? '这下可帮了大忙啦。路上小心，记得回来坐坐！';
          result = '已完成「' + job.title + '」 · 获得 ' + reward(job);
        }
        if (!save()) result += '（本次未能存档）';
        if (cmd !== 'track') focus = cmd === 'deliver' ? '[data-errand="chat"]' : `[data-job="${id}"] button`;
      }
    }
    if (sound) voice.sfx(sound);
    render();
    if (cmd !== 'chat') dialog.scrollTop = 0;
    const next = dialog.querySelector(focus);
    next?.focus({ preventScroll: true });
    if (e.detail === 0) next?.scrollIntoView({ block: 'nearest' });
  });
  return { ...residents, show };
}
