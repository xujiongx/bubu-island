import { floor } from '../world/land.js';
import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SpotLight,
  Vector3,
} from 'three';

// World-space lamp with its grip constrained to the animated paw. The beam
// originates at the lens, so the bear can't stand between it and the ground.
export function createFlashlight(scene, bear) {
  const lamp = new Group();
  lamp.name = '布布的手电筒';
  scene.add(lamp);
  const bronze = new MeshStandardMaterial({ color: 0xfac171, metalness: 0.38, roughness: 0.32 });
  const grip = new MeshStandardMaterial({ color: 0x256564, roughness: 0.57 });
  const glass = new MeshBasicMaterial({ color: 0xfff4d1 });
  function ring(z, front, back, depth, material) {
    const piece = new Mesh(new CylinderGeometry(front, back, depth, 24), material);
    piece.rotation.x = Math.PI / 2;
    piece.position.z = z;
    lamp.add(piece);
  }
  ring(-0.024, 0.057, 0.057, 0.259, grip);
  ring(-0.148, 0.062, 0.062, 0.032, bronze);
  ring(0.081, 0.063, 0.063, 0.022, bronze);
  ring(0.12, 0.094, 0.058, 0.059, grip);
  ring(0.154, 0.097, 0.097, 0.025, bronze);
  ring(0.169, 0.076, 0.076, 0.008, glass);

  const beam = new SpotLight(0xffe5ab, 118, 15, 0.42, 0.62, 2);
  beam.name = '手电筒光源';
  beam.position.z = 0.175;
  beam.target.position.z = 7;
  beam.castShadow = true;
  beam.shadow.mapSize.set(512, 512);
  beam.shadow.camera.near = 0.026;
  beam.shadow.normalBias = 0.007;
  beam.shadow.bias = -0.000035;
  lamp.add(beam, beam.target);
  lamp.visible = false;
  const wrist = bear.rig.arms[0].pivot;
  const point = new Vector3();
  let pitch = 0.186;
  return function update(night, t, dt, terrain = floor) {
    lamp.visible = Boolean(night && bear.holdingLight);
    if (!lamp.visible) return;
    wrist.localToWorld(point.set(-0.074, -0.5, 0.023));
    lamp.position.copy(point);
    // Aim a few strides ahead, easing the wrist over steps and downhill paths.
    const yaw = bear.root.rotation.y + 0.058;
    const height = Math.max(
      point.y < 0 ? -Infinity : 0,
      terrain(point.x + Math.sin(yaw) * 3.8, point.z + Math.cos(yaw) * 3.8),
    );
    const target = Math.max(0.045, Math.min(0.405, Math.atan2(point.y - height, 3.8)));
    pitch += (target - pitch) * (1 - Math.exp(-7 * dt));
    lamp.rotation.set(pitch + 0.009 * Math.sin(2.4 * t), yaw, 0, 'YXZ');
    beam.intensity = 118 * night;
  };
}
