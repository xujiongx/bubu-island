import { createViewport } from './viewport.js';
import {
  addMarker,
  eraseMarker,
  labelFor,
  colours,
  miniLevels,
  markerLimit,
  isMarker,
  inBounds,
  drawFlag,
} from './markers.js';
import { npcs } from '../errands/data.js';
import { zones } from '../combat/zones.js';
import { disk } from './cartography.js';
import { sitesById } from '../../world/frontier.js';
const $ = (id) => document.getElementById(id);
const extras = [...npcs, ...zones];
export const special = (p) => isMarker(p) || extras.includes(p);
export function atlasTools(state, { save, select, refresh, repaint, localPlace, show }) {
  const list = $('savedPins'),
    editor = $('pinName'),
    help = $('pinHelp');
  let view,
    wide,
    selected,
    placing = false;
  const current = () => state.markers.filter((p) => p.realm === state.realm);
  const available = () => [...current().filter((p) => inBounds(view, p)), ...(wide ? extras : [])];
  const lookup = (id) =>
    current().find((p) => p.id === id) ?? (state.realm ? undefined : extras.find((p) => p.id === id));
  const viewport = createViewport($('mapbox'), {
    change: repaint,
    point(p) {
      const marker = addMarker(state, p);
      if (!marker) {
        help.hidden = false;
        help.textContent = '已满 ' + markerLimit + ' 个，请先删除旧标记';
        return;
      }
      setPlacing(false);
      persist();
      select(marker);
    },
  });
  function setPlacing(on) {
    placing = on;
    $('addPin').setAttribute('aria-pressed', String(on));
    $('pins').hidden = on;
    $('flags').hidden = on;
    help.hidden = !on;
    help.textContent = '轻点地图放旗 · 再按标点取消';
  }
  function rebuild() {
    list.replaceChildren(new Option('标记与地点', ''));
    const points = available();
    for (const [label, items] of [
      ['我的标记', points.filter(isMarker)],
      ['营地伙伴', wide ? npcs : []],
      ['怪物区域', wide ? zones : []],
    ]) {
      if (!items.length) continue;
      const group = document.createElement('optgroup');
      group.label = label;
      for (const p of items) {
        const site = sitesById.get(p.site ?? p.home);
        group.append(new Option(p.name + (site ? ' · ' + site.name : ''), p.id));
      }
      list.append(group);
    }
    list.disabled = !points.length;
    list.value = special(selected) ? selected.id : '';
    $('flags').replaceChildren(
      ...points.map((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.title = p.name;
        b.setAttribute('aria-label', p.name);
        b.className = isMarker(p) ? 'flag' : 'encounter';
        b.onclick = () => select(p);
        return b;
      }),
    );
  }
  function persist() {
    if (!save()) {
      help.hidden = false;
      help.textContent = '本次标记未能保存';
    }
    rebuild();
  }
  function reset(bounds, global) {
    view = bounds;
    wide = global;
    setPlacing(false);
    viewport.reset(bounds, wide ? 64 : 4);
    rebuild();
  }
  function focus(p) {
    if (!inBounds(view, p) && !state.realm && !wide) {
      show(true);
    }
    viewport.zoom((wide ? 32 : 2) / viewport.scale);
    viewport.center(p.x, p.z);
  }
  list.onchange = () => {
    const p = lookup(list.value);
    setPlacing(false);
    if (p) {
      focus(p);
      select(p);
    } else select(localPlace());
  };
  $('zoomHome').onclick = () => {
    viewport.reset(view, wide ? 64 : 4);
    repaint();
  };
  $('zoomOut').onclick = () => viewport.zoom(0.5);
  $('zoomIn').onclick = () => viewport.zoom(2);
  $('locate').onclick = () => focus(state);
  $('addPin').onclick = () => {
    setPlacing(!placing);
    repaint();
  };
  $('erasePin').onclick = () => {
    if (!isMarker(selected)) return;
    eraseMarker(state, selected);
    persist();
    select(localPlace());
  };
  editor.oninput = () => {
    if (!isMarker(selected)) return;
    selected.name = labelFor(selected.id, editor.value);
    $('selected').textContent = selected.name;
    persist();
    repaint();
  };
  editor.onblur = () => {
    if (isMarker(selected)) editor.value = selected.name;
  };
  colours.forEach((color, i) => {
    const b = document.createElement('button');
    b.style.backgroundColor = color;
    b.setAttribute('aria-label', ['朱红', '琥珀', '青绿', '靛蓝', '紫罗兰'][i]);
    b.onclick = () => {
      selected.color = color;
      persist();
      select(selected);
    };
    $('pinColors').append(b);
  });
  function edit(p) {
    selected = p;
    const custom = isMarker(p);
    $('atlas').classList.toggle('editing', custom);
    $('editPin').hidden = $('erasePin').hidden = !custom;
    $('travel').hidden = custom;
    list.value = special(p) ? p.id : '';
    if (custom) {
      editor.value = p.name;
      [...$('pinColors').children].forEach((b, i) =>
        b.setAttribute('aria-pressed', String(p.color === colours[i])),
      );
    }
  }
  function position(p, el) {
    const [u, v] = viewport.project(p.x, p.z);
    // Label offsets stay in screen units as their anchors move apart.
    const a = p.label[0] + 50 * ((p.x - viewport.x) / viewport.range - (p.x - view.x) / view.range);
    const b = p.label[1] + 50 * ((p.z - viewport.z) / viewport.range - (p.z - view.z) / view.range);
    el.hidden = viewport.scale > 1 && (u < 0 || u > 1 || v < 0 || v > 1);
    if (el.hidden || placing) return null;
    const left = Math.max(10, Math.min(90, a)),
      top = Math.max(5, Math.min(95, b));
    el.style.left = left + '%';
    el.style.top = top + '%';
    return viewport.unproject(left / 100, top / 100);
  }
  function overlay(ctx, small, k, world) {
    if (!small) {
      const n = viewport.scale;
      $('zoomHome').textContent = Number(n.toFixed(1)) + '×';
      $('zoomOut').disabled = n <= 1;
      $('zoomIn').disabled = n >= (wide ? 64 : 4);
      const scaleBar = $('scaleBar');
      scaleBar.hidden = n === 1;
      const metres = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1].find((m) => m <= viewport.range * 0.48) ?? 1;
      scaleBar.style.width = (metres * 50) / viewport.range + '%';
      scaleBar.textContent = metres + ' m';
    }
    const points = small ? [...current(), ...(world ? extras : [])] : available();
    points.forEach((p, i) => {
      if (small && Math.hypot(p.x - state.x, p.z - state.z) > k * 46 + (p.radius ?? 0)) return;
      if (!small) {
        const el = $('flags').children[i];
        const [u, v] = viewport.project(p.x, p.z);
        el.hidden = !inBounds(viewport, p) || (!isMarker(p) && viewport.scale < 8);
        if (el.hidden) return;
        el.style.left = u * 100 + '%';
        el.style.top = v * 100 + '%';
      }
      if (isMarker(p)) drawFlag(ctx, p.x, p.z, k, p.color, p === selected);
      else {
        ctx.save();
        const color = p.radius ? '#ab3f26' : '#1c667b';
        if (p.radius) {
          ctx.setLineDash([2 * k, k]);
          disk(ctx, p.x, p.z, p.radius, '#bc391a39', color, 0.72 * k);
          ctx.setLineDash([]);
        }
        disk(ctx, p.x, p.z, 4.5 * k, color, '#fff5d1', 0.64 * k);
        ctx.fillStyle = '#fff5d1';
        ctx.font = 'bold ' + 7 * k + 'px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.radius ? '!' : '…', p.x, p.z + 0.35 * k);
        ctx.restore();
      }
    });
  }
  function miniZoom(dir) {
    if (dir) $('world').focus({ preventScroll: true });
    const index = miniLevels.indexOf(state.miniZoom) + dir;
    if (miniLevels[index] && dir) {
      state.miniZoom = miniLevels[index];
      save();
      refresh();
    }
    $('miniOut').disabled = state.miniZoom === miniLevels[0];
    $('miniIn').disabled = state.miniZoom === miniLevels.at(-1);
    $('minimap').title = '打开地图 (M) · 滚轮缩放 ' + state.miniZoom + '×';
  }
  $('miniOut').onclick = () => miniZoom(-1);
  $('miniIn').onclick = () => miniZoom(1);
  miniZoom(0);
  $('minimap').addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      miniZoom(-Math.sign(e.deltaY));
    },
    { passive: false },
  );
  return { viewport, lookup, reset, position, overlay, edit, focus };
}
