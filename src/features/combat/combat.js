import { createCombatArt } from './art.js';
import { createCombatHud } from './hud.js';
import { zones } from './zones.js';
import { createEncounter, advanceEncounter, useWeapon, distance } from './encounter.js';
export { zones };

const player = () => ({
  hp: 100,
  maxHp: 100,
  cooldown: 0,
  swapDelay: 0,
  swing: 0,
  hit: 0,
  yaw: 0,
  healDelay: 0,
});
const sheltered = (p) => p.room || p.realm || p.driving || p.sailing;
export function createCombat({ game, state, notify, save, voice, award, partner, respawn }) {
  const model = {
    zone: null,
    monsters: [],
    drops: [],
    projectiles: [],
    players: [player()],
    cleared: 0,
    combo: null,
  };
  const actors = [game.bear, game.yier],
    encounters = new Map();
  const art = createCombatArt(game.scene),
    hud = createCombatHud(game.camera);
  const sound = (name) => voice?.sfx(name, 0.46);
  const context = { game, model, notify, sound, award };
  let t = 0;
  function paint(dt) {
    if (model.zone)
      model.players.forEach((p, i) => {
        if (p.swing > 0 && actors[i]?.root) actors[i].root.rotation.y = p.yaw;
      });
    art.update(model, actors, dt, t, state.quality);
    hud(model, game.weather);
  }
  function leave() {
    for (const m of model.monsters) m.burst = null;
    model.zone = null;
    model.monsters = [];
    model.drops = [];
    model.projectiles = [];
    model.cleared = 0;
    model.combo = null;
  }
  function reset() {
    leave();
    model.players = [player()];
    paint(0);
  }
  function locate(body, i) {
    const p = (model.players[i] ??= player());
    p.x = body.x;
    p.z = body.z;
    p.y = body.y;
    p.weapon = state.weapons[i];
    if (!p.swing) p.yaw = actors[i]?.root?.rotation.y ?? body.yaw + Math.PI;
  }
  function enter(zone, advance) {
    let pack = encounters.get(zone);
    if (!pack || (advance && pack.until && pack.until <= t)) {
      pack = createEncounter(zone, game.blocks, (pack?.round ?? -1) + 1);
      encounters.set(zone, pack);
    }
    if (zone !== model.zone) {
      model.combo = null;
      model.projectiles = [];
      notify(zone.name + '出没 · 靠近战利品即可拾取', 'pin');
    }
    model.zone = zone;
    model.monsters = pack.monsters;
    model.drops = pack.drops;
    model.cleared = Math.max(0, pack.until - t);
    return pack;
  }
  function frame(dt) {
    t += dt;
    const q = partner?.();
    locate(state, 0);
    if (q) locate(q, 1);
    else model.players.length = 1;
    const zone = !sheltered(state) && zones.find((z) => model.players.some((p) => distance(p, z) <= 35));
    const pack = zone ? enter(zone, dt > 0) : null;
    if (!zone && model.zone) leave();
    const steps = Math.ceil(dt * 60);
    for (let i = 0; i < steps; i++) {
      advanceEncounter(context, dt / steps);
      if (!zone) continue;
      if (model.players.some((p) => p.hp <= 0)) {
        // Keep defeated creatures and their loot until the pack renews.
        for (const m of model.monsters)
          if (m.hp)
            Object.assign(m, m.home, { phase: 'idle', time: 0, hp: m.maxHp, freeze: 0, burn: 0, hit: 0 });
        reset();
        respawn(zone.home);
        notify('受伤了，已回到营地休息', 'pin');
        return;
      }
      if (!pack.until && model.monsters.every((m) => !m.hp)) {
        model.cleared = 90;
        pack.until = t + model.cleared;
        if (model.drops.length && !model.drops.some((d) => d.retry > 0))
          notify('清除了附近的' + zone.name + ' · 靠近拾取材料', 'sprig');
      }
    }
    paint(dt);
  }
  function attack(second = false) {
    const i = second ? 1 : 0,
      body = i ? partner?.() : state,
      p = model.players[i];
    if (
      !body ||
      !p ||
      !p.hp ||
      !model.zone ||
      sheltered(state) ||
      body.swim ||
      body.airborne ||
      body.climbing ||
      p.cooldown > 0
    )
      return false;
    locate(body, i);
    useWeapon(context, p);
    return true;
  }
  function switchWeapon(second = false) {
    if (sheltered(state) || (second && !partner?.())) return false;
    const i = second ? 1 : 0;
    const p = model.players[i];
    if (!p || !p.hp || p.swapDelay > 0) return false;
    p.swapDelay = 0.26;
    const weapon = state.weapons[i] === 'bow' ? 'sword' : 'bow';
    state.weapons[i] = weapon;
    p.weapon = weapon;
    p.swing = 0;
    notify((second ? '一二' : '布布') + ' · ' + (weapon === 'bow' ? '冰霜弓' : '火焰剑'), 'pin');
    save();
    return true;
  }
  return {
    frame,
    attack,
    switchWeapon,
    reset,
    model,
    get active() {
      return !!model.zone && !sheltered(state);
    },
  };
}
