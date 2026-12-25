import * as T from 'three';
import { makeBear } from '../../characters/bears.js';
import { articulate } from '../../characters/speech.js';
import { pose, pairMoves } from '../../characters/motion.js';
import { wardrobe } from '../../characters/wardrobe.js';
import { actors } from './outfits.js';

function contactShadow() {
  const pad = document.createElement('canvas');
  pad.width = pad.height = 128;
  const ctx = pad.getContext('2d');
  const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, '#6b321dda');
  fade.addColorStop(0.47, '#8740286e');
  fade.addColorStop(1, '#9e543000');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  const material = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(pad),
    transparent: true,
    depthWrite: false,
  });
  return new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material);
}

// Independent poses let both friends try things on even while Yier is still in the bubble.
// The shop is lazy and reuses its renderer, rigs and shadows across visits.
export function createPreview(canvas, select, voice) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const camera = new T.OrthographicCamera(-3, 3, 4, -1, 0.1, 30);
  camera.position.set(0, 1.5, 12);
  camera.lookAt(0, 0, 0);
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xfffbf7, 0xf8dfd8, 1.72));
  function light(color, power, x, y, z) {
    const source = new T.DirectionalLight(color, power);
    source.position.set(x, y, z);
    scene.add(source);
    return source;
  }
  const sun = light(0xfff2e3, 1.73, -4.2, 7, 4.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.019;
  sun.shadow.bias = -0.00036;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  light(0xfff3e4, 1.75, 2.9, 4, -4.3);
  light(0xeaf6ff, 0.55, 3, 1.1, 3.5);
  const shadow = contactShadow();
  const pair = actors.map((key, i) => {
    const rig = makeBear(i);
    rig.originX = (i ? 1 : -1) * 1.225;
    function shade(width, depth) {
      const plane = shadow.clone();
      plane.material = shadow.material.clone();
      plane.scale.set(width, 1, depth);
      plane.raycast = () => {};
      rig.root.add(plane);
      return plane;
    }
    const footprint = shade(2.5, 2.07);
    const feet = rig.legs.map(() => shade(0.963, 1.19));
    scene.add(rig.root);
    return { key, rig, footprint, feet, id: 0, phase: 0, yaw: 0 };
  });
  let time = 0,
    last = 0,
    drag;
  function resize(lowPower) {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(lowPower ? 1 : Math.min(devicePixelRatio, 2, Math.sqrt(2800000 / (w * h))));
    renderer.setSize(w, h, false);
    // Keep the feet on the rug and leave headroom for crowns, jumps and hearts.
    const span = Math.max(5.36, (5.3 * h) / w);
    camera.left = (-span * w) / h / 2;
    camera.right = -camera.left;
    camera.top = 0.77 * span;
    camera.bottom = -0.23 * span;
    camera.updateProjectionMatrix();
  }
  function reset(looks) {
    last = time = 0;
    drag = null;
    for (const item of pair) {
      item.id = item.phase = item.yaw = 0;
      wardrobe(item.rig, looks[item.key]);
      pose(item.rig, 0, 0, 0, 0, 0, false, true);
    }
  }
  function frame(now, lowPower) {
    if (last && lowPower && now - last < 31) return;
    const dt = last ? Math.min((now - last) / 1000, 0.08) : 0;
    last = now;
    time += dt;
    for (const [i, item] of pair.entries()) {
      const { rig, id, footprint } = item;
      item.phase += dt;
      const x = (i ? 1 : -1) * (pairMoves.has(id) ? 1.134 : 1.225);
      rig.originX = dt ? T.MathUtils.damp(rig.originX, x, 12, dt) : x;
      pose(rig, id, time, item.phase, dt, item.yaw, false);
      articulate(rig, voice.speaking(item.key));
      const { hop, seated } = rig.motion;
      footprint.material.opacity = 0.49 - hop * 0.31 + seated * 0.1;
      // Anchor the two contact shadows to the soles, including when sitting or spinning.
      for (const [j, leg] of rig.legs.entries()) {
        const pad = item.feet[j];
        const { position, rotation } = leg.hip;
        pad.position.set(
          position.x + leg.side * 0.088 * seated,
          0,
          position.z + 0.11 - 0.156 * rotation.x + 0.219 * seated,
        );
        pad.material.opacity = Math.max(0, 0.73 - Math.abs(rotation.x) * 0.85 - hop * 1.25);
      }
    }
    renderer.render(scene, camera);
  }
  function act(index, id, sync) {
    for (const [i, item] of pair.entries()) {
      if (i !== index && !sync && !pairMoves.has(id) && !pairMoves.has(item.id)) continue;
      item.id = i === index || sync || pairMoves.has(id) ? id : 0;
      item.phase = item.yaw = 0;
    }
  }
  // Composite the same instant and framing as the mirror, without the controls.
  function photo(interior) {
    const output = document.createElement('canvas');
    output.width = canvas.width;
    output.height = canvas.height;
    const ctx = output.getContext('2d');
    ctx.drawImage(interior, 0, 0, output.width, output.height);
    renderer.render(scene, camera);
    ctx.drawImage(canvas, 0, 0);
    return output;
  }
  const ray = new T.Raycaster();
  canvas.onpointerdown = (e) => {
    if (drag || e.button !== 0) return;
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      { x: (2 * (e.clientX - box.left)) / box.width - 1, y: 1 - (2 * (e.clientY - box.top)) / box.height },
      camera,
    );
    const hit = ray.intersectObjects(pair.map((item) => item.rig.root)).find(({ object }) => {
      for (let o = object; o; o = o.parent) if (!o.visible) return false;
      return true;
    });
    if (!hit) return;
    let target = hit.object;
    while (target.parent !== scene) target = target.parent;
    const index = target.userData.actor;
    select(index);
    drag = { pointer: e.pointerId, index, x: e.clientX, yaw: pair[index].yaw };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag?.pointer !== e.pointerId) return;
    const item = pair[drag.index];
    item.yaw = drag.yaw + (e.clientX - drag.x) * 0.017;
    if (pairMoves.has(item.id)) pair[1 - drag.index].yaw = item.yaw;
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  return {
    resize,
    reset,
    frame,
    act,
    photo,
    motion: (i) => pair[i].id,
    dress: (i, look) => wardrobe(pair[i].rig, look),
  };
}
