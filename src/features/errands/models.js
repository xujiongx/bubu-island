import { CanvasTexture, Group, Sprite, SpriteMaterial, SRGBColorSpace } from 'three';
import { Sculpture } from '../../render/art.js';
import { floor } from '../../world/land.js';
import { sin, wrap } from '../../shared/math.js';
import { errands, npcs, status } from './data.js';

const cream = 0xfff1cf,
  brown = 0x532d22,
  brass = 0xffba44,
  leather = 0x814634,
  steel = 0x8faeba;
const sides = [-1, 1];

// A prop sits in the right paw. The colour of the coat and shape of the face
// also carry over to the small illustration in the journal.
function equipment(o, { site }) {
  const rod = (y, length, color = leather) => o.part('disc', color, 0.45, y, 0.28, 0.036, length, 0.036);
  if (site === 'wind') {
    rod(0.72, 0.62, steel);
    o.part('hoop', steel, 0.45, 1.05, 0.28, 0.139, 0.265, 0.139, Math.PI / 2);
    o.part('disc', steel, 0.45, 0.4, 0.28, 0.054, 0.07, 0.054);
  } else if (site === 'caveBridge' || site === 'dunes') {
    rod(0.63, 0.8);
    o.part('box', steel, 0.45, 1, 0.28, 0.31, 0.137, 0.136);
    if (site === 'caveBridge')
      for (const d of sides)
        o.beam('cap', steel, [0.45 + d * 0.1, 1, 0.28], [0.45 + d * 0.35, 0.91, 0.28], 0.085);
    else o.part('disc', brown, 0.626, 1, 0.28, 0.128, 0.12, 0.128, 0, 0, Math.PI / 2);
  } else if (site === 'tide') {
    o.part('hoop', brass, 0.45, 0.61, 0.28, 0.1, 0.16, 0.1, Math.PI / 2);
    o.part('disc', 0xffde73, 0.45, 0.4, 0.28, 0.13, 0.31, 0.13);
    for (const d of sides) {
      o.part('disc', leather, 0.45, 0.4 + d * 0.153, 0.28, 0.15, 0.05, 0.15);
      o.part('box', brass, 0.45 + 0.13 * d, 0.4, 0.28, 0.03, 0.31, 0.04);
    }
    o.part('cap', brass, 0.45, 0.61, 0.28, 0.19, 0.11, 0.19);
  } else if (site === 'skyGarden') {
    rod(0.8, 0.79, brass);
    for (const d of sides) o.part('disc', brass, 0.45 + 0.123 * d, 1.25, 0.28, 0.03, 0.39, 0.03);
    o.part('box', brass, 0.45, 1.064, 0.28, 0.29, 0.06, 0.06);
  } else if (site === 'prairie') {
    for (const d of [-1, 0, 1]) {
      o.beam('disc', 0x8b8532, [0.45, 0.39, 0.28], [0.45 + 0.165 * d, 1.03, 0.28], 0.015);
      for (let i = 0; i < 4; i++)
        o.part(
          'fruit',
          i % 2 ? 0xffc347 : 0xf09e2e,
          0.45 + d * (0.138 + 0.019 * i),
          0.956 + i * 0.067,
          0.28,
          0.046,
          0.065,
          0.043,
          0,
          0,
          -d * 0.27,
        );
    }
  } else {
    rod(0.76, 1.45);
    if (site === 'fen') o.part('leaf', 0x96573a, 0.45, 0.294, 0.28, 0.144, 0.32, 0.051);
    if (site === 'ice') o.part('hoop', brass, 0.45, 0.218, 0.28, 0.132, 0.14, 0.132);
    if (site === 'cedars')
      for (const d of sides)
        o.part('leaf', 0x7ba245, 0.45 + 0.086 * d, 1.46, 0.28, 0.075, 0.158, 0.063, 0, 0, -d * 0.92);
  }
}

export function makeResident(npc) {
  const root = new Group(),
    o = new Sculpture(),
    h = new Sculpture(),
    face = new Sculpture();
  const { animal, fur, coat, site } = npc;
  root.name = npc.name;
  root.position.set(npc.x, floor(npc.x, npc.z), npc.z);
  root.rotation.y = site === 'caveBridge' ? -1.92 : -1.22;
  const owl = animal === 'owl',
    fox = animal === 'fox';
  if (!owl) {
    const bushy = animal === 'squirrel';
    o.part('orb', fur, -0.29, 0.49, -0.34, bushy ? 0.24 : 0.16, bushy ? 0.45 : 0.35, 0.17, -0.7, 0, 0.64);
    o.part(
      'orb',
      fox ? cream : fur,
      -0.51,
      0.72,
      -0.52,
      bushy ? 0.26 : 0.137,
      bushy ? 0.285 : 0.204,
      0.17,
      0,
      0,
      -0.45,
    );
  }
  for (const d of sides) {
    o.part('orb', leather, d * 0.165, 0.112, 0.055, 0.153, 0.132, 0.205);
    o.part('disc', leather, d * 0.165, 0.215, 0, 0.13, 0.15, 0.13);
    o.part('orb', coat, d * 0.343, 0.669, 0.049, 0.131, 0.231, 0.125, d > 0 ? -0.7 : 0, 0, d * 0.31);
    o.part('orb', fur, d * 0.424, 0.529, d > 0 ? 0.234 : 0.076, 0.11, 0.132, 0.118);
  }
  o.part('orb', coat, 0, 0.565, 0, 0.395, 0.448, 0.348);
  o.part('disc', leather, 0, 0.468, 0, 0.391, 0.091, 0.343);
  o.part('box', brass, 0, 0.47, 0.35, 0.111, 0.083, 0.024);
  o.part('box', leather, -0.21, 0.467, 0.287, 0.205, 0.168, 0.061, 0, -0.56);
  o.part('fruit', brass, -0.215, 0.493, 0.331, 0.027);
  o.part('hoop', cream, 0, 0.849, 0, 0.34, 0.49, 0.298);
  o.part('leaf', cream, -0.127, 0.745, 0.302, 0.072, 0.165, 0.05, 0.22, 0, -0.51);
  for (const d of sides) {
    if (fox || owl) {
      h.part('cap', fur, 0.295 * d, 0.319, 0, 0.168, 0.379, 0.147, 0, 0, -0.24 * d);
      if (fox) h.part('cap', 0xf3a58a, 0.3 * d, 0.339, 0.041, 0.116, 0.285, 0.112, 0, 0, -0.24 * d);
    } else {
      h.part('orb', fur, 0.373 * d, 0.188, 0, 0.139, 0.164, 0.103);
      h.part('orb', 0xf0a083, 0.382 * d, 0.193, 0.048, 0.084, 0.107, 0.081);
    }
  }
  h.part('orb', fur, 0, 0, 0, 0.479, 0.398, 0.405);
  for (const d of sides) {
    if (owl) h.part('orb', cream, 0.177 * d, 0.032, 0.298, 0.196, 0.195, 0.106);
    else h.part('orb', cream, 0.107 * d, -0.095, 0.345, 0.179, 0.125, 0.096);
    h.part('orb', 0xed9875, 0.285 * d, -0.076, 0.318, 0.067, 0.04, 0.029, 0, d * 0.58);
    face.part('orb', brown, 0.181 * d, 0, 0.404, 0.043, 0.061, 0.028);
    face.part('fruit', 0xfffcf0, 0.181 * d - 0.009, 0.023, 0.428, 0.013);
  }
  if (owl) h.part('cap', brass, 0, -0.079, 0.4, 0.056, 0.114, 0.047, Math.PI);
  else h.part('orb', brown, 0, -0.046, 0.434, 0.058, 0.043, 0.041);
  if (site === 'caveBridge' || site === 'wind' || site === 'tide') {
    const hat = site === 'caveBridge' ? brass : coat;
    h.part('orb', hat, 0, 0.296, 0, 0.389, 0.154, 0.345);
    h.part('disc', hat, 0, 0.257, 0.075, 0.395, 0.042, 0.395);
    h.part('disc', brown, 0, 0.325, 0.322, 0.103, 0.098, 0.103, Math.PI / 2);
    h.part('disc', 0xffde78, 0, 0.325, 0.38, 0.074, 0.05, 0.074, Math.PI / 2);
  } else if (site === 'fen' || site === 'prairie') {
    h.part('disc', 0xd78f42, 0, 0.284, 0, 0.581, 0.053, 0.547);
    h.part('cap', 0xffcf76, 0, 0.421, 0, 0.532, 0.249, 0.511);
    h.part('hoop', coat, 0, 0.355, 0, 0.395, 0.28, 0.377);
  } else h.part('hoop', coat, 0, 0.209, 0, 0.422, 0.49, 0.351);
  equipment(o, npc);
  const head = h.mesh(),
    eyes = face.mesh(false);
  eyes.position.y = 0.025;
  head.add(eyes);
  head.position.y = 1.204;
  root.add(o.mesh(), head);
  return { root, head, eyes };
}

function sign(npc) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext('2d'),
    map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const sprite = new Sprite(new SpriteMaterial({ map, depthWrite: false, toneMapped: false }));
  sprite.name = npc.name + ' · 任务';
  sprite.center.y = 0;
  sprite.position.y = 1.887;
  let last;
  return {
    sprite,
    paint(mark) {
      if (mark === last) return;
      last = mark;
      ctx.clearRect(0, 0, 384, 96);
      ctx.beginPath();
      ctx.roundRect(6, 6, 372, 84, 42);
      ctx.fillStyle = '#513823e8';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#fff1c8';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(52, 48, 32, 0, Math.PI * 2);
      ctx.fillStyle = mark === '?' ? '#74e4bb' : '#ffd166';
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 52px sans-serif';
      ctx.fillStyle = '#503625';
      ctx.fillText(mark, 52, 51);
      ctx.fillStyle = '#fff5da';
      ctx.font = 'bold 43px sans-serif';
      ctx.fillText(npc.name + ' · ' + npc.role, 224, 50, 262);
      map.needsUpdate = true;
    },
  };
}

export function createResidents(game, state) {
  const records = npcs.map((npc) => {
    const y = floor(npc.x, npc.z);
    game.blocks.push([npc.x, npc.z, 0.46, y + 1.6]);
    const jobs = errands.filter((j) => j.issuer === npc || j.recipient === npc);
    return { npc, jobs, y };
  });
  let t = 0;
  function near(actor = state) {
    if (
      !actor ||
      state.room ||
      state.realm ||
      state.sailing ||
      state.driving ||
      actor.airborne ||
      actor.swim ||
      actor.climbing
    )
      return null;
    return (
      records.find(
        ({ npc, y }) =>
          Math.abs(actor.y - y) <= 1.25 && (actor.x - npc.x) ** 2 + (actor.z - npc.z) ** 2 < 3.15 ** 2,
      )?.npc ?? null
    );
  }
  function frame(dt) {
    t += dt;
    for (const r of records) {
      const { npc, jobs } = r;
      const dx = state.x - npc.x,
        dz = state.z - npc.z,
        d2 = dx * dx + dz * dz;
      if (d2 > 62 ** 2 || state.realm || state.room) {
        if (r.root) r.root.visible = false;
        continue;
      }
      if (!r.root) {
        Object.assign(r, makeResident(npc), sign(npc));
        r.root.add(r.sprite);
        game.scene.add(r.root);
      }
      const { root, head, eyes, sprite } = r;
      root.visible = true;
      if (d2 < 12 ** 2)
        root.rotation.y += wrap(Math.atan2(dx, dz) - root.rotation.y) * (1 - Math.exp(-dt * 7));
      head.rotation.z = 0.053 * sin(t * 1.56);
      head.position.y = 1.204 + 0.013 * sin(t * 2.9);
      eyes.scale.y = Math.max(0.09, Math.min(1, Math.abs((t % 3.73) - 1) * 15));
      sprite.visible = d2 < 26 ** 2;
      if (!sprite.visible) continue;
      const pending = jobs.some((j) => j.recipient === npc && status(state, j) === 'ready');
      const available = jobs.some((j) => j.issuer === npc && status(state, j) === 'open');
      r.paint(pending ? '?' : available ? '!' : '·');
      const w = Math.max(1.71, game.camera.position.distanceTo(root.position) * 0.172);
      sprite.scale.set(w, w / 4, 1);
      sprite.material.opacity = Math.min(1, (26 - Math.sqrt(d2)) / 5);
    }
  }
  return { frame, near };
}
