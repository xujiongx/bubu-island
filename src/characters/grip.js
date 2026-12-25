import { Vector3 } from 'three';
import { trunkAt } from '../world/trunk.js';

const target = new Vector3(),
  knee = new Vector3(),
  down = new Vector3(0, -1, 0);

// A rounded triangle wave follows the distance travelled. During each half
// step the planted pair cancels the body's translation while its diagonal
// partner advances. Reversing or stopping leaves all four holds continuous.
function stride(distance, span) {
  return (2 / Math.PI) * Math.asin(0.986 * Math.sin(((Math.PI / 2) * distance) / span));
}

// Put the centre of each rounded paw just outside the bark. The trunk is
// narrower higher up and its centre can shift sideways between hand and foot.
export function gripTrunk(b, { tree, angle }) {
  const scale = b.root.scale.x;
  const base = b.root.parent.position.y;
  const vertical = stride((base - tree[7].base) / scale, 0.16);
  const lateral = 0.16 * stride(angle, 0.16);
  function hold(height, offset, pad) {
    const y = base + height * scale;
    const a = angle - offset;
    const stem = trunkAt(tree, y, a);
    const d = stem.radius + pad * scale;
    return target.set(stem.x + d * Math.sin(a), y, stem.z + d * Math.cos(a));
  }
  for (const [j, arm] of b.arms.entries()) {
    const { side, pivot, socket } = arm;
    const reach = side * vertical;
    pivot.position.set(side * 0.455, 0.99, 0.385);
    const paw = hold(1.06 + 0.16 * reach, side * (0.55 + lateral), 0.158);
    socket.worldToLocal(paw).sub(pivot.position);
    pivot.scale.y = (paw.length() + 0.174) / 0.653;
    pivot.quaternion.setFromUnitVectors(down, paw.normalize());

    // Tuck the knees against the belly and lift the opposite foot.
    const { hip, foot } = b.legs[j];
    hip.position.set(side * 0.27, 0.447 - 0.045 * reach, 0.31);
    hip.rotation.set(-0.98 + 0.29 * reach, 0, 0);
    const toe = hold(0.37 - 0.16 * reach, side * (0.36 - lateral), 0.24);
    // Follow a wide side step with the knee so it stays connected to the foot.
    hip.position.lerp(b.bounce.worldToLocal(knee.copy(toe)), 0.34);
    foot.position.copy(hip.worldToLocal(toe));
    foot.rotation.set(-hip.rotation.x, -side * 0.36, 0, 'XYZ');
    foot.position.sub(target.set(0, -0.022, 0.03).applyQuaternion(foot.quaternion));
  }
}
