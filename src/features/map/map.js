import { atlasTools, special } from './atlasTools.js';
import { isMarker, inBounds } from './markers.js';
import { worldView, createExpeditionChart, drawCauseways } from './expedition.js';
import { worldSites, sitesById, outlying } from '../../world/frontier.js';
import { region } from '../../world/land.js';
import { houses } from '../houses/doors.js';
import { pastimes } from '../pastimes/catalog.js';
import { honeySpots, places, harbor, mine, landing, friend, boutique } from '../../world/locations.js';
import { near, ready, interaction, honeyTotal, honeySources } from '../../game/progress.js';
import { mainland, island, seaInk, legend, disk, poly, landscape, voyage } from './cartography.js';

import { realmViews, localChart } from '../realms/chart.js';
import { destinations, realmPins, bellCount } from '../realms/routes.js';
const $ = (id) => document.getElementById(id);
const mainPins = places.map((p, id) => ({ ...p, id }));
const dock = { ...harbor, id: 'harbor', label: [83, 16] };
const jetty = {
  ...landing,
  id: 'landing',
  name: '星贝码头',
  label: [19, 34],
  text: '回到木栈桥尽头，乘船返回风铃岛。',
};
const clearing = { ...friend, id: 'friend', label: [69, 33] };
const minePin = {
  ...mine,
  id: 'mine',
  label: [47, 25],
  text: '找岩叔下井挖矿赚蜂蜜。可以挑战经典五层，或带道具闯无尽矿井。',
};
mainPins.push(dock, minePin);
const shop = {
  ...boutique,
  id: 'boutique',
  label: [44, 14],
  text: '找绒绒试衣、合照，或接下她的穿搭委托。',
};
const islandPins = [jetty, clearing, shop];
const doors = houses.map(({ id, name, x, z }) => ({
  id: 'door:' + id,
  name,
  x,
  z,
  door: true,
  game: id,
  text: '门前按 F 进屋，按 G 玩「' + pastimes[id].title + '」。',
}));
const home = {
  ...mainPins[0],
  name: '风铃岛',
  label: [43, 52],
  text: '顺着南北两座木栈桥，可步行前往地裂和云阶。',
};
const worldPins = [home, ...worldSites];
const jars = honeySpots.map(([x, z]) => ({ x, z, name: '蜂蜜' }));

export function maps(blocks, state, travel, close, scenery, save, notify) {
  const base = landscape(blocks, mainland),
    mini = $('mini').getContext('2d'),
    chart = $('chart').getContext('2d');
  const expedition = createExpeditionChart(blocks);
  let inset,
    selected,
    wide = false;
  const tools = atlasTools(state, { save, select, refresh, repaint, localPlace, show });
  const { viewport } = tools;
  const localView = () => (state.realm ? realmViews[state.realm] : state.onIsland ? island : mainland);
  function repaint() {
    paint(chart, false, selected?.door || wide || special(selected) ? selected : destination());
  }
  const toggle = $('worldMap');
  toggle.onclick = () => show(!wide);
  const finder = $('findHouse');
  for (const p of doors) finder.add(new Option(p.name, p.id));
  finder.onchange = () => {
    select(doors.find((p) => p.id === finder.value) ?? localPlace());
  };
  const pins = () =>
    wide ? worldPins : state.realm ? realmPins(state.realm) : state.onIsland ? islandPins : mainPins;
  function destination() {
    if (state.sailing) return null;
    if (!state.tracking)
      return (
        tools.lookup(state.target) ??
        (!state.realm ? sitesById.get(state.target) : null) ??
        pins().find((p) => state.target === p.id) ??
        (!state.realm ? mainPins.find((p) => p.id === state.target) : null) ??
        (state.onIsland && !state.realm ? islandPins.find((p) => p.id === state.target) : null) ??
        (!state.onIsland ? doors.find((p) => p.id === state.target) : null)
      );
    if (state.onIsland) return state.rescued ? jetty : clearing;
    if (ready(state)) return dock;
    let closest,
      distance = Infinity;
    for (const [i, jar] of jars.entries()) {
      if (state.got.has(i)) continue;
      const d = near(state, jar);
      if (d < distance) {
        distance = d;
        closest = jar;
      }
    }
    return closest;
  }
  function unlocked(p) {
    if (special(p)) return false;
    if (state.realm) return p.id === 'gate';
    if (sitesById.has(p.id) || p === home) return true;
    if (p === clearing) return state.rescued && state.onIsland;
    if (p === shop) return state.onIsland;
    if (p === minePin) return !state.onIsland;
    if (p === dock || p === jetty) return ready(state) && (p === jetty) === !!state.onIsland;
    return p !== clearing && !state.onIsland && state.seen.has(p.id);
  }
  function paint(ctx, small, target) {
    const { x, z, yaw, got } = state;
    const world = small
      ? !state.realm && !state.sailing && !state.onIsland && (outlying(x, z) || Math.abs(z) > 76)
      : wide;
    const size = ctx.canvas.width,
      view = small ? state : viewport,
      range = small
        ? (world ? 55 : state.driving ? 42 : state.onIsland && !state.sailing ? 13 : 28) / state.miniZoom
        : view.range,
      scale = size / (2 * range),
      k = range / (small ? 28 : 108);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = seaInk;
    ctx.fillRect(0, 0, size, size);
    ctx.setTransform(
      scale,
      0,
      0,
      scale,
      size / 2 - (small ? x : view.x) * scale,
      size / 2 - (small ? z : view.z) * scale,
    );
    if (world) expedition(ctx, small, state, small ? { range } : viewport);
    if (state.realm) localChart(ctx, state, scenery());
    else if (!world || ((small || viewport.scale >= 8) && Math.hypot(view.x, view.z) < range * 1.5 + 175)) {
      if (small || world || !state.onIsland)
        ctx.drawImage(base, -mainland.range, -mainland.range, mainland.range * 2, mainland.range * 2);
      if (state.onIsland || ((small || world) && view.x + range > island.x - island.range)) {
        inset ??= landscape(blocks, island);
        ctx.drawImage(
          inset,
          island.x - island.range,
          island.z - island.range,
          island.range * 2,
          island.range * 2,
        );
      }
      voyage(ctx);
      if (!state.onIsland || world) drawCauseways(ctx);
      if (!small && !world && viewport.scale === 1) legend(ctx, localView());
      if (!state.onIsland) {
        ctx.save();
        ctx.translate(mine.mouth.x, mine.mouth.z);
        const r = small ? 2.45 : 3.6;
        disk(ctx, 0, 0, r, '#75422b', '#fff3bc', 0.45);
        ctx.scale(r, r);
        ctx.rotate(0.67);
        ctx.lineWidth = 0.24;
        ctx.strokeStyle = '#ffb531';
        ctx.beginPath();
        ctx.moveTo(0, -0.38);
        ctx.lineTo(0, 0.68);
        ctx.stroke();
        ctx.lineWidth = 0.29;
        ctx.strokeStyle = '#fff9d0';
        ctx.beginPath();
        ctx.moveTo(-0.64, -0.24);
        ctx.quadraticCurveTo(0, -0.83, 0.64, -0.24);
        ctx.stroke();
        ctx.restore();
      }
      if (small && !state.onIsland) {
        for (const p of doors) {
          if (near(state, p) > range || p === target) continue;
          ctx.save();
          ctx.translate(p.x, p.z);
          ctx.scale(k, k);
          poly(
            ctx,
            [
              [-1.65, -0.28],
              [0, -1.8],
              [1.65, -0.28],
              [1.4, -0.28],
              [1.4, 1.4],
              [0.42, 1.4],
              [0.42, 0.14],
              [-0.42, 0.14],
              [-0.42, 1.4],
              [-1.4, 1.4],
              [-1.4, -0.28],
            ],
            '#326d61',
            '#fffae4',
            0.46,
          );
          ctx.restore();
        }
      }
      if (small && state.onIsland && state.rescued)
        disk(ctx, friend.x, friend.z, 1.35, '#18bbb4', '#fff1bf', 0.37);
    }
    if (target) {
      ctx.strokeStyle = '#c75424';
      ctx.setLineDash([1.3 * k, 1.6 * k]);
      ctx.lineWidth = 0.74 * k;
      ctx.beginPath();
      ctx.moveTo(x, z);
      ctx.lineTo(target.x, target.z);
      ctx.stroke();
      ctx.setLineDash([]);
      disk(ctx, target.x, target.z, 2.7 * k, '#f57132', '#fff6db', 0.76 * k);
    }
    if (!state.onIsland && !world)
      jars.forEach(({ x: u, z: v }, i) => {
        if (!got.has(i)) {
          const r = small ? 1.38 : 1.7;
          disk(ctx, u, v, r + 0.27, '#fff5bd', '#a66623', 0.36);
          disk(ctx, u, v, r - 0.16, '#ffb012');
          disk(ctx, u - 0.35, v - 0.4, r * 0.33, '#fff5bf');
        }
      });
    if (!small) {
      for (const [i, p] of pins().entries()) {
        const end = tools.position(p, $('pins').children[i]);
        if (!end) continue;
        ctx.strokeStyle = '#fff6de';
        ctx.lineWidth = 1.09 * k;
        ctx.beginPath();
        ctx.moveTo(p.x, p.z);
        ctx.lineTo(end.x, end.z);
        ctx.stroke();
        disk(
          ctx,
          p.x,
          p.z,
          2.33 * k,
          (wide ? p === home || state.surveyed.has(p.id) : unlocked(p)) || (p === clearing && state.rescued)
            ? '#348668'
            : '#f96835',
          '#fff6de',
          0.82 * k,
        );
      }
    } else if (world) {
      for (const site of worldSites)
        if (near(state, site) < range * 1.5)
          disk(ctx, site.x, site.z, 2.4 * k, '#247968', '#ffecad', 0.65 * k);
    } else if (state.onIsland && !state.rescued && !state.sailing && target !== clearing) {
      disk(ctx, friend.x, friend.z, 1.74 * k, '#f96835', '#fff6de', 0.58 * k);
    }
    tools.overlay(ctx, small, k, world);
    if (state.other && !state.sailing && !state.room && !state.driving) {
      disk(ctx, state.other.x, state.other.z, 2.14 * k, '#f897a0', '#fff6de', 0.8 * k);
    }
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(-yaw);
    ctx.scale(k, k);
    ctx.lineJoin = 'round';
    if (small) {
      const fade = ctx.createLinearGradient(0, -1, 0, -17);
      fade.addColorStop(0, '#ffffeecc');
      fade.addColorStop(1, '#ffffee00');
      poly(
        ctx,
        [
          [0, 0],
          [-11, -17],
          [11, -17],
        ],
        fade,
      );
    } else ctx.scale(1.33, 1.33);
    ctx.shadowColor = '#57341198';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    poly(
      ctx,
      [
        [0, -4.62],
        [3.19, 3.21],
        [0, 1.58],
        [-3.19, 3.21],
      ],
      '#fa542e',
      '#fffdf2',
      1.04,
    );
    ctx.restore();
  }
  function select(p) {
    selected = p;
    finder.value = p.door ? p.id : '';
    tools.edit(p);
    repaint();
    const known = unlocked(p);
    $('selected').textContent = p.name;
    $('selected').title = wide ? Math.round(near(state, p)) + ' 米' : '';
    const venue = p === shop ? 'boutique' : p.game;
    const stars = state.roomBest[venue];
    const reward = stars ? '最佳 ' + '★'.repeat(stars) : '首次通关得 1 罐蜂蜜。';
    const rounds = state.roomEndless[venue];
    $('description').textContent =
      (wide || special(p)
        ? (near(state, p) > 1000
            ? (near(state, p) / 1000).toFixed(1) + ' 公里'
            : Math.round(near(state, p)) + ' 米') + ' · '
        : '') +
      (isMarker(p)
        ? '坐标 ' + Math.round(p.x) + '，' + Math.round(p.z)
        : p.text ?? sitesById.get(p.home)?.name + '附近 · 红圈内有怪物') +
      (venue ? reward : '') +
      (rounds ? ' · 无尽 ' + rounds + ' 轮' : '') +
      (p.bell && p.bell & state.bells ? ' 已摇响。' : '');
    $('walk').textContent = destination() === p ? '取消指引' : '指引方向';
    const camp = sitesById.get(p.home ?? p.site);
    $('travel').disabled = !(known || camp) || !!state.sailing;
    $('travel').textContent = camp
      ? '传送至' + camp.name
      : known
      ? '传送到这里'
      : p === dock
      ? '集齐蜂蜜后传送'
      : state.realm || p === clearing || p.door || special(p)
      ? '步行前往'
      : '发现后可传送';
    for (const [i, place] of pins().entries()) {
      const el = $('pins').children[i];
      el.classList.toggle(
        'visited',
        (wide ? place === home || state.surveyed.has(place.id) : unlocked(place)) ||
          (place === clearing && state.rescued),
      );
      el.classList.toggle('chosen', place === p);
      el.setAttribute('aria-pressed', String(place === p));
    }
  }
  function guide(id) {
    state.target = id;
    state.tracking = false;
  }
  $('walk').onclick = () => {
    guide(destination() === selected ? null : selected.id);
    close();
  };
  $('travel').onclick = () => {
    const camp = sitesById.get(selected.home ?? selected.site);
    if (!state.sailing && camp && wide) {
      travel(camp.id);
      guide(selected.id);
      close();
      return;
    }
    if (!state.sailing && unlocked(selected)) {
      travel(selected.id === 'gate' ? state.realm : selected.id);
      close();
    }
  };
  function localPlace() {
    if (wide || state.realm) return pins().reduce((a, b) => (near(state, a) < near(state, b) ? a : b));
    const current = region(state.x, state.z);
    if (state.onIsland) return state.rescued ? jetty : clearing;
    return mainPins.find((p) => p.name === current) ?? mainPins[0];
  }
  function show(global) {
    const goal = tools.lookup(state.target);
    global ??=
      sitesById.has(state.target) || outlying(state.x, state.z) || !!(goal && !inBounds(localView(), goal));
    toggle.hidden = !!(state.realm || (state.onIsland && !state.rescued));
    wide = !toggle.hidden && global;
    toggle.querySelector('span').textContent = wide
      ? state.onIsland
        ? '星贝岛详图'
        : '风铃岛详图'
      : '世界地图';
    $('atlas').classList.toggle('wideMap', wide);
    $('mapName').textContent = wide
      ? '风铃大世界'
      : state.realm
      ? destinations[state.realm].name + '地图'
      : state.onIsland
      ? landing.name + '地图'
      : '风铃岛地图';
    finder.hidden = state.onIsland || wide;
    for (const option of finder.options) {
      const door = doors.find((p) => p.id === option.value);
      if (!door) continue;
      option.text = door.name + '  ' + '★'.repeat(state.roomBest[door.game] ?? 0);
    }
    $('discovered').textContent = wide
      ? state.surveyed.size + ' / ' + worldSites.length
      : state.realm === 'town'
      ? '风铃 ' + bellCount(state) + '/3'
      : state.realm === 'mountain'
      ? state.summited
        ? '已登顶'
        : '海拔 ' + Math.round(state.y) + ' 米'
      : state.seen.size + ' / ' + places.length;
    $('collection').title = '累计收集 · ' + honeySources(state);
    $('collection').textContent =
      (state.bag.exchanged ? '累计 ' : '') +
      (honeyTotal(state) > honeySpots.length
        ? honeyTotal(state) + ' 罐'
        : honeyTotal(state) + ' / ' + honeySpots.length);
    dock.text = ready(state)
      ? '前往栈桥尽头，乘船去星贝岛。'
      : `拾取、挖矿或玩房间小游戏累计获得 ${honeySpots.length} 罐蜂蜜，就能乘船去救一二宝。`;
    clearing.name = state.rescued ? '星贝传送阵' : friend.name;
    clearing.text = state.rescued
      ? '星星拱门下的传送阵已开启，可前往风铃镇和白松雪山。'
      : '沿沙路穿过贝壳拱门，用蜂蜜救出一二宝。';
    const points = pins();
    $('pins').replaceChildren(
      ...points.map((p) => {
        const el = document.createElement('button');
        el.className = 'pin';
        const [a, b] = p.label;
        el.style.left = a + '%';
        el.style.top = b + '%';
        const label = document.createElement('b');
        label.textContent = p.name;
        el.append(label);
        el.onclick = () => select(p);
        return el;
      }),
    );
    const bounds = wide ? worldView : localView();
    tools.reset(bounds, wide);
    const active = destination();
    if (special(active) && inBounds(bounds, active)) tools.focus(active);
    select(
      points.includes(active) || (!wide && active?.door) || (special(active) && inBounds(bounds, active))
        ? active
        : localPlace(),
    );
  }
  let last = '';
  function refresh() {
    const name =
      destinations[state.realm]?.name ??
      state.room?.name ??
      (state.sailing
        ? '薄荷海'
        : state.onIsland
        ? near(state, boutique) < 4
          ? boutique.name
          : landing.name
        : region(state.x, state.z));
    if (name !== last) {
      $('region').textContent = name;
      last = name;
    }
    const el = $('pointer'),
      p = destination();
    paint(mini, true, p);
    const distance = p && near(state, p);
    if (special(p) && !state.room && distance < (state.driving ? 5 : 2.9)) {
      guide(null);
      el.hidden = true;
      notify('到达' + p.name, 'pin');
      return;
    }
    el.hidden =
      !!state.room ||
      !p ||
      distance < 1.2 ||
      (p === minePin && interaction(state) === 'mine') ||
      (p === shop && interaction(state) === 'boutique') ||
      (p === clearing && interaction(state) === 'rescue') ||
      ((p === dock || p === jetty) && ['return', 'depart', 'locked'].includes(interaction(state)));
    if (!el.hidden) {
      el.querySelector('svg').style.transform =
        'rotate(' + (Math.atan2(p.x - state.x, state.z - p.z) + state.yaw) + 'rad)';
      el.querySelector('span').textContent = p.name + ' · ' + Math.ceil(distance) + ' 米';
    }
  }
  return { refresh, show, guide, viewport };
}
