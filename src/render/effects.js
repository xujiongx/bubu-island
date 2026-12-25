import * as T from 'three';
import { sin, cos, PI } from '../shared/math.js';

export function createEffects(scene) {
  const ringGeo = new T.RingGeometry(0.915, 1, 33).rotateX(-PI / 2);
  const rings = Array.from({ length: 4 }, () => {
    const m = new T.Mesh(
      ringGeo,
      new T.MeshBasicMaterial({ color: 0xecfffc, transparent: true, depthWrite: false }),
    );
    m.visible = false;
    scene.add(m);
    return m;
  });
  const puff = new T.IcosahedronGeometry(1, 0);
  const bits = Array.from({ length: 27 }, (_, i) => {
    const m = new T.Mesh(puff, new T.MeshBasicMaterial({ color: [0xffda32, 0xfff9d2, 0xff9b1e][i % 3] }));
    m.visible = false;
    scene.add(m);
    return m;
  });
  let then = -10,
    lastWave = 0,
    slot = 0,
    origin;
  return {
    spark(t, x, y, z) {
      then = t;
      origin = { x, y, z };
    },
    tick(t, s) {
      if (s.swim && t - lastWave > (s.speed > 0.4 ? 0.29 : 0.68)) {
        const m = rings[slot++ % 4];
        lastWave = t;
        m.position.set(s.x, 0.023, s.z);
        m.userData.t = t;
        m.visible = true;
      }
      for (const m of rings)
        if (m.visible) {
          const a = t - m.userData.t;
          m.scale.setScalar(0.45 + a * 1.03);
          m.material.opacity = 0.63 * (1 - a);
          m.visible = a < 1;
        }
      if (!origin) return;
      const d = t - then;
      bits.forEach((m, i) => {
        m.visible = d < 0.76;
        if (!m.visible) return;
        const a = i * 2.45,
          r = (0.32 + 1.92 * d) * (0.72 + 0.4 * sin(i * 65));
        m.position.set(
          origin.x + r * sin(a),
          origin.y + d * (3.3 + sin(i * 741) * 1.56) - 4.6 * d * d,
          origin.z + r * cos(a),
        );
        m.rotation.set(i, d * 6, d * 8);
        m.scale.set(0.069, 0.13, 0.069).multiplyScalar(1 - d / 0.77);
      });
      if (d > 0.76) origin = undefined;
    },
  };
}
