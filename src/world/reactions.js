// Weather is sampled at the actor, after altitude, shelter and the seasonal blend.
// A passing shower leaves wet ground. Full cover suppresses the outdoor effects.
export function exposure(w = {}) {
  const roof = (w.shelter ?? 0) >= 0.7;
  const wet = !roof && (w.rain > 0.28 || w.wet > 0.45 || w.biome === 'swamp');
  const cold = !roof && (w.snow > 0.25 || w.frost > 0.42 || w.biome === 'alpine');
  const dew = !roof && !wet && w.current === 'mist';
  const dust = !roof && w.dust > 0.32;
  const hot =
    !roof &&
    !wet &&
    !cold &&
    !dew &&
    (dust || (w.current === 'sunny' && !w.night && (w.season === 'summer' || w.biome === 'desert')));
  return { wet, cold, dew, dust, hot };
}
export function climateHint(w) {
  const { wet, cold, dew, dust, hot } = exposure(w);
  if (w.shelter >= 0.7) return '洞顶遮蔽风雨';
  if (wet && cold) return '湿冷结冰 · 冰冻最久';
  if (cold) return '霜冻减缓生长 · 火剑融霜';
  if (wet) return w.season === 'spring' ? '春露催花 · 冰冻延长' : '水能灭火 · 冰冻延长';
  if (dew) return '凝露催菇 · 冰箭结雾凇';
  if (dust) return '风沙助燃 · 植株失水';
  if (hot) return '火势增强 · 冰箭消融';
  if (w.season === 'autumn') return '苹果和蘑菇加速生长';
  return '冰火交替可触发碎裂';
}
export function strikeEffect(weather = {}, weapon, monster = {}) {
  const { wet, cold, hot, dew, dust } = exposure(weather);
  const hit = (label, damage, freeze = 0, burn = 0) => ({ label, damage, freeze, burn });
  if (weapon === 'sword') {
    if (monster.freeze > 0) return hit('融冰迸裂', 1.85);
    if (wet) return hit('水火蒸发', 1.25);
    if (cold || monster.id === 'frost') return hit('融霜', 1.45);
    if (dew) return hit('雾化', 1.1);
    if (dust) return hit('风助火势', 1.15, 0, 3);
    if (hot) return hit('干热引燃', 1.3, 0, 3.5);
    if (weather.season === 'autumn' && weather.wind > 0.42 && !(weather.shelter >= 0.7))
      return hit('秋风助燃', 1.1, 0, 2.5);
    return hit('灼烧', 1, 0, 1.5);
  }
  if (monster.burn > 0) return hit('骤冷碎裂', 1.6);
  if (wet && cold) return hit('凝成坚冰', 1.35, 2.3);
  if (wet) return hit('遇水冻结', 1.15, 1.65);
  if (cold) return hit('霜结', 1.2, 1.3);
  if (dew) return hit('雾凇', 1.1, 0.95);
  if (hot) return hit('热融', 0.86);
  return hit('冰凝', 1, 0.45);
}
// Only a new harvest takes the current weather into account. Stored cooldowns
// and quantities never change retroactively when the player changes the sky.
export function growth(w, id) {
  const { wet, cold, hot, dew, dust } = exposure(w);
  const base = id === 'apple' || id === 'mushroom' ? 90000 : 45000;
  const crop = (label, secondsFactor = 1, extra = 0) => ({
    label,
    ms: Math.round(base * secondsFactor),
    count: 1 + extra,
  });
  if (cold) return crop(wet ? '冻雨封存' : '霜冻休眠', 1.35);
  if (wet || dew) {
    if (id === 'mushroom') return crop('吸湿繁生', 0.7, 1);
    if (w.season === 'spring' && id !== 'apple') return crop('春露催花', 0.7, 1);
    return crop(dew ? '凝露' : '雨水滋养', 0.8);
  }
  if (dust) return crop('风沙失水', 1.25);
  if (hot)
    return w.season === 'summer' && ['sunflower', 'hibiscus'].includes(id)
      ? crop('盛夏绽放', 0.85, 1)
      : crop('热晒失水', 1.15);
  if (w.season === 'autumn' && ['apple', 'mushroom'].includes(id)) return crop('秋熟', 0.65);
  return crop('');
}
