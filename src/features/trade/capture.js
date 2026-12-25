import * as T from 'three';
import { PI, TAU, cos, sin, smooth } from '../../shared/math.js';
import { gearFor, goods, tools } from './goods.js';
import { tasks } from './tasks.js';

// Horizontal reach (metres) and the time until this individual returns (seconds).
const habitats = {
  butterfly: [2.7, 35],
  firefly: [2.7, 25],
  rabbit: [3.5, 60],
  'snow-rabbit': [3.5, 90],
  duck: [4.3, 75],
  duckling: [4.3, 55],
  starfish: [3.1, 60],
  gull: [5, 90],
};

function indexAnimals(scene, realm) {
  const animals = [],
    counts = {};
  let swarm;
  function add(id, node, point) {
    const i = counts[id] ?? 0;
    counts[id] = i + 1;
    // The two islands share one scene. Order within each species survives a reload
    // even when the same animals have hopped, flown or drifted away from home.
    const key = 'a:' + (realm || 'isles') + ':' + id + ':' + i;
    const [reach, seconds] = habitats[id];
    animals.push({ key, id, node, point, reach, seconds, tool: gearFor(id), caught: false });
  }
  scene.traverse((node) => {
    if (node.isPoints && node.name === '萤火虫') {
      swarm = node.geometry;
      for (let i = 0; i < swarm.attributes.position.count; i++) add('firefly', node, i);
    } else if (node.isMesh && node.name === '海星') add('starfish', node);
    else if (node.userData.species) {
      const id = node.userData.species;
      if (Object.hasOwn(habitats, id))
        add(realm === 'mountain' && id === 'rabbit' ? 'snow-rabbit' : id, node);
    }
  });
  let next = 0;
  function refresh(cooldowns, now, force = false) {
    if (!force && now < next) return;
    next = Infinity;
    let changed = false;
    for (const a of animals) {
      const until = cooldowns[a.key];
      const caught = until > now;
      if (caught) next = Math.min(next, until);
      else if (until) delete cooldowns[a.key];
      if (a.caught === caught) continue;
      a.caught = caught;
      if (a.point !== undefined) changed = true;
      else {
        a.node.userData.captured = caught;
        // Other wildlife re-checks the time of day and draw distance in its own tick.
        if (caught || a.id === 'snow-rabbit' || a.id === 'starfish') a.node.visible = !caught;
      }
    }
    if (changed) {
      // The night shader animates every point by vertex ID. Only change which
      // points are drawn so removing one never reshuffles the other fireflies.
      if (!swarm.index)
        swarm.setIndex(new T.Uint16BufferAttribute(new Uint16Array(swarm.attributes.position.count), 1));
      let n = 0;
      for (const a of animals) if (a.point !== undefined && !a.caught) swarm.index.setX(n++, a.point);
      swarm.index.needsUpdate = true;
      swarm.setDrawRange(0, n);
    }
  }
  return { animals, refresh };
}

// A reusable cast for each player, anchored to the paw opposite the flashlight.
function createCast() {
  const root = new T.Group();
  const hoop = new T.Mesh(
    new T.TorusGeometry(0.43, 0.027, 8, 36).rotateX(-PI / 2),
    new T.MeshBasicMaterial(),
  );
  const handle = new T.Mesh(
    new T.CylinderGeometry(0.025, 0.033, 1, 8).rotateX(PI / 2),
    new T.MeshLambertMaterial(),
  );
  const threads = [];
  function knot(i, level) {
    const r = 0.43 * cos((level * PI) / 10),
      a = ((i + 0.5 * (level % 2)) * TAU) / 16;
    return [r * cos(a), 0.51 * sin((level * PI) / 10), r * sin(a)];
  }
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 5; j++) {
      threads.push(...knot(i, j), ...knot(i, j + 1));
      if (j < 4) threads.push(...knot(i, j), ...knot(i + (j % 2 ? 1 : -1), j + 1));
    }
  }
  const mesh = new T.LineSegments(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(threads, 3)),
    new T.LineBasicMaterial({ color: 0xfff4c7, transparent: true, opacity: 0.68, depthWrite: false }),
  );
  hoop.add(mesh);
  const sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({ color: 0xffdf71 }),
    9,
  );
  sparks.frustumCulled = false;
  root.add(handle, hoop, sparks);
  const hand = new T.Vector3(),
    end = new T.Vector3(),
    aim = new T.Vector3(),
    matrix = new T.Matrix4();
  const firefly = new T.Mesh(new T.SphereGeometry(0.047, 8, 6), sparks.material);
  const cargo = new T.Group();
  root.add(cargo);
  let wrist, time, snare;
  function start(scene, actor, target, { node, tool }, second) {
    const bear = scene.getObjectByName(second ? '一二宝' : '布布');
    wrist = null;
    bear?.traverse((m) => {
      if (m.name === '肩膀' && m.position.x > 0) wrist = m;
    });
    snare = tool === 'snare';
    root.name = tools[tool].name;
    hoop.material.color.set(snare ? 0xffbd5c : tool === 'net' ? 0x3cc1a5 : 0x4baae2);
    handle.material.color.set(snare ? 0xf8c179 : 0x9b582d);
    mesh.visible = !snare;
    // Keep a snapshot of the last pose until the loop closes. The real animal
    // is already unavailable to both players. Mesh buffers stay shared.
    const pose = node.isPoints ? firefly : node.clone();
    pose.name = '';
    pose.userData = {};
    pose.visible = true;
    pose.position.set(0, 0, 0);
    cargo.add(pose);
    cargo.position.copy(target);
    aim.copy(target);
    aim.y += 0.08;
    time = 0;
    scene.add(root);
    frame(scene, actor, 0);
  }
  function frame(scene, actor, dt) {
    if (!root.parent) return;
    time += dt / 0.62;
    if (root.parent !== scene || !actor || time >= 1) {
      root.removeFromParent();
      cargo.clear();
      wrist = null;
      return;
    }
    if (wrist) wrist.localToWorld(hand.set(0.074, -0.5, 0.023));
    else hand.set(actor.x, (actor.y || 0) + 0.55, actor.z);
    const out = smooth(0, 0.43, time) * (1 - smooth(0.52, 1, time));
    hoop.position.lerpVectors(hand, aim, out);
    hoop.position.y += 2.9 * out * (1 - out);
    hoop.scale.setScalar(Math.sqrt(out) * (snare ? 1.24 - 0.96 * smooth(0.4, 0.6, time) : 1));
    const lift = smooth(0.43, 0.74, time);
    cargo.scale.setScalar(1 - lift);
    cargo.position.y = aim.y - 0.08 + lift * 0.4;
    end.subVectors(hand, hoop.position);
    end.y = 0;
    end.setLength(0.43 * hoop.scale.x).add(hoop.position);
    const length = hand.distanceTo(end);
    handle.position.copy(hand);
    handle.lookAt(end);
    handle.translateZ(length / 2);
    handle.scale.set(snare ? 0.5 : 1, snare ? 0.5 : 1, length);
    const burst = smooth(0.38, 1, time);
    sparks.visible = burst > 0;
    if (!sparks.visible) return;
    for (let i = 0; i < sparks.count; i++) {
      const angle = (i * TAU) / sparks.count,
        r = 0.23 + burst * 0.55;
      const size = 0.064 * sin(PI * burst);
      sparks.setMatrixAt(
        i,
        matrix
          .makeScale(size, size * 1.7, size)
          .setPosition(
            aim.x + r * cos(angle),
            aim.y + (0.7 + 0.37 * sin(i * 16)) * burst,
            aim.z + r * sin(angle),
          ),
      );
    }
    sparks.instanceMatrix.needsUpdate = true;
  }
  return { start, frame, busy: () => !!root.parent };
}

export function createCapture({ state, game, award, notify, voice }) {
  const scenes = new WeakMap(),
    casts = [],
    point = new T.Vector3();
  const current = () => (state.realm ? game.bear.root.parent : game.scene);
  function habitat() {
    const scene = current();
    if (!scenes.has(scene)) scenes.set(scene, indexAnimals(scene, state.realm));
    const index = scenes.get(scene);
    index.refresh(state.bag.cooldowns, Date.now());
    return index;
  }
  function frame(dt) {
    if (!state.room && !state.sailing) habitat();
    casts[0]?.frame(current(), state, dt);
    casts[1]?.frame(current(), state.other, dt);
  }
  function find(actor, key) {
    if (!actor || (actor !== state && (!state.p2 || actor !== state.other))) return null;
    if (
      state.room ||
      state.sailing ||
      actor.airborne ||
      actor.climbing ||
      casts[actor === state ? 0 : 1]?.busy()
    )
      return null;
    const { tools: owned, lure } = state.bag;
    let best = null;
    for (const a of habitat().animals) {
      if (key && key !== a.key) continue;
      if (a.caught || !a.node.visible || !a.node.parent?.visible || (actor.swim && a.tool !== 'wader'))
        continue;
      if (a.point !== undefined) {
        if (!state.night) continue;
        point.fromBufferAttribute(a.node.geometry.attributes.position, a.point);
      } else a.node.getWorldPosition(point);
      const height = point.y - (actor.y || 0);
      if (height < -1.65 || height > 2.9) continue;
      const action = a.node.userData.action;
      const startled = action === 'flee' || action === 'scatter' || action === 'climb';
      const ready = owned.includes(a.tool);
      const reach = a.reach + (ready && lure > 0 ? 1.5 : 0) - (startled ? 0.4 : 0);
      const d2 = (point.x - actor.x) ** 2 + (point.z - actor.z) ** 2;
      if (d2 > reach * reach || (best && (ready === best.ready ? d2 >= best.d2 : !ready))) continue;
      best = { animal: a, ready, d2, position: point.clone() };
    }
    return best;
  }
  function target(actor) {
    const pick = find(actor);
    if (!pick) return null;
    const { id, key, tool } = pick.animal;
    const name = goods[id].name;
    const label = pick.ready ? '捕捉' + name : name + '需' + tools[tool].name;
    return { id, key, tool, label, ready: pick.ready, distance: Math.sqrt(pick.d2) };
  }
  function act(actor, selected) {
    if (!selected?.key) return false;
    const pick = find(actor, selected.key);
    if (!pick) return false;
    const { id, key, tool, seconds } = pick.animal;
    const { cooldowns } = state.bag;
    if (!pick.ready) {
      const task = tasks.find((t) => t.tool === tool);
      notify('完成委托「' + task.name + '」领取' + tools[tool].name, 'sprig', 2600);
      return false;
    }
    // award() persists the bag, so store the deadline in the same transaction.
    const now = Date.now();
    cooldowns[key] = now + seconds * 1000;
    if (!award(id)) {
      delete cooldowns[key];
      return false;
    }
    const scene = current();
    scenes.get(scene).refresh(cooldowns, now, true);
    const second = actor !== state;
    const cast = (casts[second ? 1 : 0] ??= createCast());
    cast.start(scene, actor, pick.position, pick.animal, second);
    voice?.sfx(tool === 'wader' ? 'splash' : 'map', 0.22, second ? 'yier' : 'bubu');
    return true;
  }
  return { frame, target, act };
}
