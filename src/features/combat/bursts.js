import {
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
} from 'three';
import { cos, sin } from '../../shared/math.js';

// One shared, lazily allocated batch. Steam rises with the wind. A sudden
// change between fire and ice throws out hot sparks and falling ice shards.
export function createBursts(group) {
  const pose = new Object3D(),
    tint = new Color();
  let cloud;
  function init() {
    const material = new MeshBasicMaterial({ transparent: true, opacity: 0.76, depthWrite: false });
    cloud = new InstancedMesh(new OctahedronGeometry(1), material, 3 * 16);
    cloud.name = '水汽与碎冰';
    cloud.frustumCulled = false;
    cloud.instanceMatrix.setUsage(DynamicDrawUsage);
    group.add(cloud);
  }
  return (monsters, low) => {
    let count = 0;
    for (const { burst } of monsters) {
      if (!burst) continue;
      if (!cloud) init();
      const { age, x, y, z, shards, wind } = burst;
      const f = age / 0.64;
      for (let i = 0; i < (low ? 8 : 16); i++) {
        const a = i * 2.4,
          phase = sin(i * 13.4);
        const radius = shards ? 0.32 + age * (2.2 + phase) : 0.51 + 0.17 * phase + 0.25 * f;
        const rise = shards ? age * (2.45 + phase * 1.6 - 6 * age) : age * (2.15 + 0.65 * phase);
        pose.position.set(
          x + radius * sin(a) + wind * age * age,
          y + 1 + rise + phase * 0.23,
          z + radius * cos(a),
        );
        const size = shards ? 0.109 * (1 - f) : (0.16 + 0.25 * f) * (1 - f * f);
        pose.scale.set(size * 0.69, size * (shards ? 2 : 1.36), size);
        pose.rotation.set(a + age * 6, a, phase + age * 8);
        pose.updateMatrix();
        cloud.setMatrixAt(count, pose.matrix);
        cloud.setColorAt(count++, tint.set(shards ? (i % 3 ? 0x80dcff : 0xffb334) : 0xe7f7ff));
      }
    }
    if (!cloud) return;
    cloud.visible = count > 0;
    cloud.count = count;
    if (count) cloud.instanceMatrix.needsUpdate = cloud.instanceColor.needsUpdate = true;
  };
}
