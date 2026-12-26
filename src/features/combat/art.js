import * as T from 'three';
import { sin, sat, smooth, PI } from '../../shared/math.js';
import { createBursts } from './bursts.js';
import { critter } from './critters.js';
import { weapon, arrow, loot, element } from './gear.js';

const down = new T.Vector3(0, -1, 0),
  direction = new T.Vector3();
function attach(parent, geometry, material, name) {
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}
function monster(geometry, id) {
  const { body, limbs, x, y, z } = geometry;
  const material = new T.MeshLambertMaterial({ vertexColors: true });
  const root = new T.Group();
  root.name = id;
  const core = attach(root, body, material, id + ' body');
  const joints = limbs.map((geo, i) => {
    const part = attach(core, geo, material, id + ' limb');
    part.position.set((i ? 1 : -1) * x, y, z);
    return part;
  });
  for (const mesh of [core, ...joints]) mesh.castShadow = mesh.receiveShadow = true;
  return { root, core, joints, material };
}

function poseMonster({ root, core, joints, material }, m, t, low) {
  const { x, y, z, yaw, id, phase, time, hit = 0 } = m;
  const dying = phase === 'dead',
    frozen = m.freeze > 0 && !dying;
  const alive = dying ? sat(time / 0.48) : 1;
  const brace = phase === 'windup' ? smooth(0.78, 0.18, time) : 0;
  const burst = phase === 'strike' ? sin(PI * sat(time / 0.24)) : 0;
  const flinch = sat(hit / 0.28);
  const pace = frozen ? 0 : sat(Math.abs(m.speed || 0) / 2);
  const cycle = sin(t * (id === 'sand' ? 16 : 9)),
    step = cycle * pace;
  const hover = id === 'crystal' ? 0.121 * sin(t * 4) : 0;
  const hop = id === 'bog' ? 0.359 : 0.08;
  root.visible = alive > 0;
  root.position.set(x, y, z);
  root.rotation.y = yaw;
  const squash = 0.175 * brace + 0.139 * flinch - 0.082 * burst - (frozen ? 0 : 0.02 * sin(t * 4.1));
  core.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5).multiplyScalar(0.001 + 0.999 * alive);
  core.rotation.set(-0.104 * brace + 0.168 * burst - 0.16 * flinch, 0, step * 0.055 + (1 - alive) * 1.65);
  core.position.set(
    0,
    (frozen ? 0 : hover) + hop * Math.abs(step) + 0.193 * flinch + 0.237 * burst + 0.58 * sin(alive * PI),
    -0.188 * flinch + 0.192 * burst,
  );
  material.emissive.set(flinch > 0.3 ? 0xffbbb0 : frozen ? 0x3da1f8 : 0xff480a);
  material.emissiveIntensity =
    flinch > 0.3 ? flinch : frozen ? 0.38 : m.burn > 0 ? 0.25 : brace * 0.34 + burst * 0.15;
  for (const [i, joint] of joints.entries()) {
    const side = i ? 1 : -1;
    if (id === 'crystal')
      joint.rotation.z = side * (frozen ? 0.38 : 0.136 + 0.463 * sin(t * 11) + 0.33 * brace);
    else if (id === 'sand') joint.rotation.x = -0.64 * brace + 0.317 * burst + 0.21 * side * step;
    else if (id === 'bog') joint.rotation.x = 0.54 * Math.abs(step) - 0.16 * brace;
    else joint.rotation.x = 0.52 * side * step + (id === 'moss' ? -0.88 * brace : 0);
    joint.castShadow = !low;
  }
}

// Keep the grips on the real paw sockets after the walking animation. Neither
// the collision position nor the root orientation is changed by the weapon.
function equip({ root, arc }, player, actor, t, low) {
  const bow = player.weapon === 'bow';
  const attack = 1 - sat((player.swing || 0) / 0.32);
  const reach = sin(PI * attack);
  const turn = bow ? 0 : -0.68 * (1 - attack) + 1.135 * reach;
  const paw = actor.rig.arms[bow ? 1 : 0].pivot;
  if (bow) {
    paw.position.set(0.42, 0.984, 0.287);
    direction.set(-0.183, -0.15 + 0.273 * reach, 1);
  } else {
    paw.position.set(-0.542, 0.951, 0.15);
    direction.set(-0.434 + 0.86 * reach, -0.54 + 0.43 * reach, 1);
  }
  paw.quaternion.setFromUnitVectors(down, direction.normalize());
  paw.scale.y = (bow ? 1.436 : 1.174) + 0.109 * reach;
  paw.localToWorld(root.position.set(0, -0.522, 0));
  const pitch = bow ? -0.05 - 0.083 * reach : -0.61 + 0.583 * reach + 0.055 * sin(t * 4.6);
  root.rotation.set(pitch, player.yaw + turn, bow ? -1.05 + 0.17 * reach : 0.41 + 0.75 * reach, 'YXZ');
  if (bow) {
    const { pivot, socket } = actor.rig.arms[0];
    pivot.position.set(-0.387, 0.984, 0.316);
    root.localToWorld(direction.set(0, 0, -0.326));
    socket.worldToLocal(direction).sub(pivot.position);
    pivot.scale.y = Math.min(1.63, direction.length() / 0.522);
    pivot.quaternion.setFromUnitVectors(down, direction.normalize());
    return;
  }
  arc.visible = !low && attack < 1;
  arc.material.opacity = 0.69 * reach;
  arc.rotation.set(0, player.yaw + turn - 0.48, -0.15, 'YXZ');
  arc.position.set(player.x, root.position.y + 0.17, player.z);
}

export function createCombatArt(scene) {
  const group = new T.Group();
  group.name = '战斗';
  group.visible = false;
  scene.add(group);
  const pools = new Map();
  const bursts = createBursts(group);
  const bright = new T.MeshBasicMaterial({ vertexColors: true });
  const enamel = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x302621 });
  const slash = new T.RingGeometry(1.455, 1.614, 32, 1, 0.811, 1.792).rotateX(PI / 2);
  const vertices = slash.attributes.position;
  for (let i = 0; i <= 32; i++) {
    direction.fromBufferAttribute(vertices, i + 33).multiplyScalar(1 - 0.101 * sin((i * PI) / 32));
    vertices.setXYZ(i, direction.x, direction.y, direction.z);
  }
  // Allocate only the species visited. Equipment, effects, and every member
  // of a pack share their geometry, and hide again on leaving the zone.
  function take(key, geometry, make) {
    if (!pools.has(key)) pools.set(key, { geo: geometry(), items: [], used: 0 });
    const pool = pools.get(key);
    const i = pool.used++;
    if (!pool.items[i]) {
      const item = make(pool.geo);
      group.add(item.root);
      if (item.arc) group.add(item.arc);
      pool.items.push(item);
    }
    const obj = pool.items[i];
    obj.root.visible = true;
    return obj;
  }
  function mesh(key, build, material) {
    return take(key, build, (geo) => {
      const root = new T.Mesh(geo, material);
      root.name = key;
      return { root };
    }).root;
  }
  function armament(id) {
    return take(
      id,
      () => weapon(id),
      (geo) => {
        const root = new T.Mesh(geo, enamel);
        const arc =
          id === 'sword'
            ? new T.Mesh(
                slash,
                new T.MeshBasicMaterial({
                  color: 0xff9b18,
                  transparent: true,
                  depthWrite: false,
                  side: T.DoubleSide,
                  blending: T.AdditiveBlending,
                }),
              )
            : null;
        root.name = id === 'sword' ? '火焰剑' : '冰霜弓';
        return { root, arc };
      },
    );
  }
  function update(state, actors, dt, t, low = false) {
    group.visible = !!state.zone;
    if (!group.visible) return;
    bursts(state.monsters,low);
    for (const pool of pools.values()) pool.used = 0;
    for (const [i, m] of state.monsters.entries()) {
      const mob = take(
        m.id,
        () => critter(m.id),
        (geo) => monster(geo, m.id),
      );
      poseMonster(mob, m, t + i * 2.17, low);
      if (m.phase === 'dead' || !(m.freeze > 0 || m.burn > 0)) continue;
      const frozen = m.freeze > 0;
      const aura = mesh(frozen ? '冰封' : '燃烧', () => element(frozen), bright);
      aura.position.set(m.x, m.y + 0.157 + (frozen ? 0 : 0.044 * sin(t * 17)), m.z);
      aura.scale.y = frozen ? 1.14 : 1 + 0.13 * sin(t * 23);
      aura.rotation.y = frozen ? m.yaw : t * 1.88;
    }
    for (const [i, p] of state.players.entries()) {
      if (!actors[i]?.rig || p.hp <= 0 || !p.weapon) continue;
      equip(armament(p.weapon), p, actors[i], t, low);
    }
    for (const d of state.drops) {
      const drop = mesh('drop-' + d.id, () => loot(d.id), enamel);
      drop.rotation.y = t * 1.91;
      drop.position.set(d.x, d.y + 0.483 + 0.094 * sin(t * 3.53 + d.x), d.z);
    }
    for (const p of state.projectiles) {
      const dart = mesh('冰箭', arrow, bright);
      dart.rotation.y = p.yaw;
      dart.position.set(p.x, p.y, p.z);
    }
    for (const { items, used } of pools.values())
      for (let i = used; i < items.length; i++) {
        items[i].root.visible = false;
        if (items[i].arc) items[i].arc.visible = false;
      }
  }
  return { update };
}
