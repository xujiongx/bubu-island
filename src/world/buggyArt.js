import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Sculpture } from '../render/art.js';
import { PI, TAU, cos, sin, sat } from '../shared/math.js';

const paint = 0xffb52f,
  apricot = 0xeb7229,
  ivory = 0xffebbd,
  enamel = 0x297b78;
const dark = 0x34333e,
  rubber = 0x24232c,
  steel = 0x444857,
  brass = 0xf3ad54,
  leather = 0xad5933;
const sides = [-1, 1];
const half = PI / 2;

// Merge the stamped metal, upholstery and fittings in the same vertex-colour
// batches as the landscape. Only the wheels, steering and pennant move separately.
class Parts extends Sculpture {
  add(geometry, tint, x, y, z, rx = 0, ry = 0, rz = 0) {
    const start = this.pos.length / 3;
    geometry.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')));
    geometry.translate(x, y, z);
    const { position, normal } = geometry.attributes;
    const c = new T.Color(tint);
    for (let i = 0; i < position.count; i++) {
      this.pos.push(position.getX(i), position.getY(i), position.getZ(i));
      this.norm.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.col.push(c.r, c.g, c.b);
      if (!geometry.index) this.idx.push(start + i);
    }
    if (geometry.index) for (const i of geometry.index.array) this.idx.push(start + i);
  }
  panel(tint, x, y, z, w, h, d, r, rx = 0, ry = 0, rz = 0) {
    this.add(new RoundedBoxGeometry(w, h, d, r > 0.07 ? 2 : 1, r), tint, x, y, z, rx, ry, rz);
  }
  rim(tint, x, y, z, r, tube, ry = 0) {
    this.add(new T.TorusGeometry(r, tube, 6, 24), tint, x, y, z, 0, ry);
  }
  puck(tint, x, y, z, r, d, ry = 0) {
    this.add(new T.CylinderGeometry(r, r, d, 24), tint, x, y, z, half, ry);
  }
  cable(tint, path, r) {
    const curve = new T.CatmullRomCurve3(path.map((v) => new T.Vector3(...v)));
    this.add(new T.TubeGeometry(curve, 16, r, 6), tint, 0, 0, 0);
  }
}

// Emblems on the spare and front bonnet repeat the little bear-paw insignia.
function paw(b, x, y, z, scale, sign, tint) {
  b.part('orb', tint, x, y - 0.061 * scale, z, 0.126 * scale, 0.096 * scale, 0.028 * scale);
  for (let i = -1; i <= 1; i++) {
    b.part(
      'orb',
      tint,
      x + i * 0.116 * scale,
      y + (0.119 - 0.053 * Math.abs(i)) * scale,
      z + sign * 0.006,
      0.053 * scale,
      0.068 * scale,
      0.025 * scale,
      0,
      0,
      -0.46 * i,
    );
  }
}

function tire() {
  const g = new Parts();
  // A continuous curved sidewall, two offset rows of tread, a bead and a pressed rim.
  const contour = [
    [0.21, -0.17],
    [0.34, -0.192],
    [0.435, -0.165],
    [0.478, -0.118],
    [0.479, 0.118],
    [0.435, 0.165],
    [0.36, 0.192],
    [0.24, 0.184],
    [0.21, 0.155],
  ];
  g.add(
    new T.LatheGeometry(
      contour.map((p) => new T.Vector2(...p)),
      32,
    ),
    rubber,
    0,
    0,
    0,
    half,
  );
  g.puck(steel, 0, 0, 0, 0.245, 0.33);
  for (let i = 0; i < 24; i++) {
    for (const side of sides) {
      const a = (TAU * (i + side * 0.1)) / 24;
      g.part(
        'box',
        dark,
        0.475 * cos(a),
        0.475 * sin(a),
        side * 0.077,
        0.048,
        0.092,
        0.168,
        -side * 0.19,
        0,
        a,
      );
    }
  }
  g.rim(dark, 0, 0, 0.188, 0.324, 0.011);
  g.rim(ivory, 0, 0, 0.178, 0.238, 0.035);
  g.puck(enamel, 0, 0, 0.188, 0.214, 0.041);
  g.puck(ivory, 0, 0, 0.221, 0.097, 0.046);
  g.puck(brass, 0, 0, 0.251, 0.062, 0.031);
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6;
    g.part('disc', dark, 0.162 * cos(a), 0.162 * sin(a), 0.211, 0.029, 0.012, 0.029, half);
    g.part('disc', brass, 0.121 * cos(a), 0.121 * sin(a), 0.216, 0.016, 0.023, 0.016, half);
  }
  return g.geo();
}

function chassis(b) {
  b.panel(steel, 0, 0.51, 0, 1.68, 0.34, 3.68, 0.12);
  b.panel(apricot, 0, 0.77, 0, 1.96, 0.54, 3.69, 0.19);
  b.panel(steel, 0, 0.93, -0.09, 2.42, 0.115, 1.65, 0.055);
  b.panel(paint, 0, 1.025, 1.24, 1.91, 0.68, 1.36, 0.21);
  b.panel(ivory, 0, 1.337, 1.25, 1.95, 0.17, 1.29, 0.077);
  b.panel(enamel, 0, 1.417, 1.24, 0.334, 0.025, 1.22, 0.012);
  b.panel(paint, 0, 1.057, -1.28, 2.18, 0.61, 1.11, 0.15);
  b.panel(ivory, 0, 1.32, -1.275, 2.23, 0.134, 1.115, 0.057);
  for (const side of sides) {
    b.part('box', steel, 0, 0.532, side * 1.17, 2.45, 0.095, 0.116);
    b.panel(steel, 0, 0.57, side * 1.913, 2.38, 0.237, 0.266, 0.098);
    b.panel(ivory, 0, 0.572, side * 2.021, 2.12, 0.078, 0.063, 0.03);
    for (const end of sides) {
      b.panel(dark, side * 0.84, 0.586, end * 1.982, 0.134, 0.259, 0.168, 0.046);
      // Wheel arches carried above the front and rear axles.
      b.panel(apricot, side * 1.057, 1.028, end * 1.17, 0.676, 0.235, 1.28, 0.112);
      b.panel(paint, side * 1.053, 1.119, end * 1.17, 0.685, 0.193, 1.321, 0.094);
      for (const slope of sides) {
        b.panel(paint, side * 1.074, 1.004, end * 1.17 + slope * 0.6, 0.626, 0.17, 0.485, 0.08, slope * 0.68);
      }
    }
    b.panel(paint, side * 1.172, 0.933, -0.033, 0.236, 0.672, 1.19, 0.109);
    b.panel(ivory, side * 1.171, 1.254, -0.051, 0.244, 0.102, 1.129, 0.045);
    b.panel(enamel, side * 1.292, 0.906, -0.032, 0.026, 0.128, 1.05, 0.013);
    b.panel(ivory, side * 1.295, 0.794, -0.032, 0.02, 0.036, 0.925, 0.01);
    b.panel(steel, side * 1.302, 1.132, -0.267, 0.053, 0.054, 0.255, 0.025);
    b.panel(steel, side * 1.213, 0.603, 0.01, 0.352, 0.133, 1.084, 0.061);
    b.puck(ivory, side * 1.31, 0.917, 0, 0.171, 0.039, side * half);
    b.rim(apricot, side * 1.329, 0.917, 0, 0.16, 0.017, side * half);
    b.part('orb', leather, side * 1.332, 0.877, 0, 0.016, 0.064, 0.083);
    for (let i = -1; i <= 1; i++)
      b.part('orb', leather, side * 1.332, 0.992 - Math.abs(i) * 0.03, i * 0.079, 0.014, 0.041, 0.033);
    for (let k = -3; k <= 3; k++) b.part('box', dark, side * 1.319, 0.672, 0.128 * k, 0.134, 0.016, 0.041);
    // Tubular exterior mirrors and bonnet catches.
    b.beam('disc', steel, [side * 1.055, 1.3, 0.727], [side * 1.326, 1.625, 0.55], 0.027);
    b.panel(enamel, side * 1.314, 1.669, 0.537, 0.194, 0.251, 0.097, 0.048, 0, -side * 0.31);
    b.panel(0xbedfe4, side * 1.328, 1.668, 0.492, 0.161, 0.212, 0.023, 0.011, 0, -side * 0.31);
    for (let i = 0; i < 4; i++)
      b.part('box', leather, side * 0.961, 1.267, 1.002 + i * 0.088, 0.019, 0.086, 0.038, 0.24);
    b.panel(steel, side * 0.967, 1.293, 1.6, 0.048, 0.142, 0.068, 0.018);
  }
}

function face(b, bulbs, tails) {
  const rim = 0x9a5b3f;
  b.panel(apricot, 0, 0.946, 1.886, 1.89, 0.55, 0.18, 0.084);
  b.panel(steel, 0, 0.897, 1.979, 0.934, 0.308, 0.072, 0.036);
  for (let i = -3; i <= 3; i++) b.panel(brass, i * 0.118, 0.897, 2.018, 0.055, 0.252, 0.018, 0.009);
  for (const side of sides) {
    const x = side * 0.706;
    b.puck(rim, x, 1.035, 1.974, 0.242, 0.115);
    b.rim(ivory, x, 1.035, 2.03, 0.205, 0.034);
    b.rim(steel, x, 1.035, 2.035, 0.165, 0.018);
    bulbs.part('orb', 0xffeca5, x, 1.035, 2.049, 0.155, 0.155, 0.049);
    b.part('orb', 0xffffff, x - 0.044, 1.094, 2.092, 0.046, 0.029, 0.009);
    b.part('orb', 0xfc8932, side * 1.065, 1.034, 1.864, 0.076, 0.049, 0.04);
    b.panel(dark, side * 0.86, 0.967, -1.826, 0.28, 0.454, 0.091, 0.042);
    tails.panel(0xfa4533, side * 0.86, 1.048, -1.879, 0.23, 0.199, 0.077, 0.037);
    tails.panel(0xffac3a, side * 0.86, 0.851, -1.876, 0.224, 0.112, 0.069, 0.031);
    b.panel(ivory, side * 0.86, 0.961, -1.921, 0.177, 0.027, 0.012, 0.006);
    b.rim(brass, side * 0.584, 0.49, -2.034, 0.071, 0.023);
  }
  b.puck(enamel, 0, 1.227, 1.985, 0.146, 0.063);
  b.rim(ivory, 0, 1.227, 2.016, 0.137, 0.013);
  paw(b, 0, 1.227, 2.018, 0.656, 1, ivory);
}

function cabin(b) {
  b.panel(dark, 0, 1.166, 0.595, 2.032, 0.324, 0.234, 0.085);
  b.panel(enamel, 0, 1.339, 0.594, 2.111, 0.123, 0.245, 0.059);
  for (const side of sides) {
    const x = side * 0.68;
    // Ribbed seat cushions with contrasting piping, rear headrest and roll hoop.
    b.panel(leather, x, 1.008, -0.212, 1.101, 0.188, 0.925, 0.092);
    b.panel(0x9d4c36, x, 1.261, -0.702, 1.031, 0.696, 0.223, 0.108, -0.205);
    b.panel(enamel, x, 1.291, -0.633, 0.927, 0.601, 0.183, 0.09, -0.205);
    for (let i = -2; i <= 2; i++) b.panel(0xc17440, x + i * 0.17, 1.101, -0.211, 0.151, 0.04, 0.721, 0.018);
    b.cable(
      dark,
      [
        [x - 0.356, 1.325, -0.965],
        [x - 0.356, 1.728, -0.965],
        [x - 0.248, 1.839, -0.965],
        [x + 0.248, 1.839, -0.965],
        [x + 0.356, 1.728, -0.965],
        [x + 0.356, 1.325, -0.965],
      ],
      0.051,
    );
    b.panel(0x975337, x, 1.58, -0.813, 0.75, 0.311, 0.201, 0.09, -0.205);
    b.beam('disc', enamel, [side * 1.025, 1.297, 0.817], [side * 1.025, 1.774, 0.635], 0.039);
    b.beam('disc', steel, [side * 0.27, 1.394, 0.788], [side * 0.73, 1.463, 0.754], 0.016);
    b.beam('disc', steel, [side * 0.5, 1.528, 0.748], [side * 0.904, 1.41, 0.785], 0.014);
  }
  b.panel(enamel, 0, 1.765, 0.634, 2.129, 0.077, 0.071, 0.035);
  b.panel(ivory, 0, 1.788, 0.621, 2.067, 0.035, 0.078, 0.017);
  b.beam('disc', steel, [0.68, 1.313, 0.547], [0.68, 1.408, 0.313], 0.053);
  b.beam('disc', dark, [0, 0.94, 0.124], [0, 1.235, 0.197], 0.028);
  b.part('orb', brass, 0, 1.245, 0.197, 0.073);
  b.puck(ivory, 0.029, 1.218, 0.476, 0.095, 0.061);
  b.puck(dark, 0.029, 1.218, 0.441, 0.077, 0.024);
  b.beam('disc', apricot, [0.026, 1.216, 0.426], [-0.018, 1.26, 0.426], 0.008);
}

function rear(b) {
  // Spare, enamel wheel cover and a travel blanket strapped to the luggage rack.
  b.puck(rubber, 0, 1.034, -1.887, 0.479, 0.24);
  b.rim(dark, 0, 1.034, -1.994, 0.417, 0.062);
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24;
    b.part('box', dark, 0.471 * cos(a), 1.034 + 0.471 * sin(a), -1.889, 0.058, 0.092, 0.211, 0.123, 0, a);
  }
  b.puck(ivory, 0, 1.034, -2.016, 0.347, 0.073);
  b.rim(brass, 0, 1.034, -2.054, 0.32, 0.019);
  b.puck(enamel, 0, 1.034, -2.053, 0.291, 0.042);
  paw(b, 0, 1.034, -2.074, 1.21, -1, ivory);
  b.puck(0x357f83, 0.512, 1.529, -1.389, 0.186, 0.813, half);
  for (const side of sides) {
    b.rim(ivory, 0.512 + side * 0.396, 1.529, -1.389, 0.161, 0.022, half);
    b.rim(leather, 0.512 + side * 0.228, 1.529, -1.389, 0.189, 0.022, half);
    b.part('box', brass, 0.512 + side * 0.228, 1.531, -1.586, 0.062, 0.058, 0.012);
  }
  b.panel(leather, -0.491, 1.521, -1.385, 0.795, 0.333, 0.512, 0.067);
  b.panel(0xd7914a, -0.491, 1.631, -1.385, 0.818, 0.12, 0.548, 0.05);
  for (const side of sides) {
    b.panel(dark, -0.491 + side * 0.22, 1.521, -1.392, 0.06, 0.351, 0.555, 0.027);
    b.part('box', brass, -0.491 + side * 0.22, 1.555, -1.679, 0.085, 0.077, 0.023);
  }
}
// Keep the wake where the tyres left it, even after a tight turn. Recycle the
// same two short strips of soft billboards across the entire journey.
function roadDust(root) {
  const count = 28;
  const life = new Float32Array(count).fill(1);
  const position = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('age', new T.BufferAttribute(life, 1));
  const material = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    uniforms: { tint: { value: new T.Color() }, amount: { value: 0 } },
    vertexShader: `attribute float age; varying float t;
      void main(){
        t=age;
        vec4 v=modelViewMatrix*vec4(position,1.0);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((65.+155.*age)/max(.1,-v.z),2.,98.);
      }`,
    fragmentShader: `uniform vec3 tint; uniform float amount; varying float t;
      void main(){
        float fade=1.-smoothstep(.0,.50,length(gl_PointCoord-.5));
        gl_FragColor=vec4(tint,amount*(1.-t)*fade);
        #include <colorspace_fragment>
      }`,
  });
  const dust = new T.Points(geometry, material);
  dust.name = '车轮扬尘';
  dust.frustumCulled = false;
  root.add(dust);
  const offset = new T.Vector3();
  let index = 0,
    distance = 0;
  return (speed, dt, weather, night, low, reset) => {
    const intensity = sat((Math.abs(speed) - 3) / 12);
    if (reset || low) {
      life.fill(1);
      distance = 0;
    }
    dust.visible = false;
    if (low) return;
    // Coordinates are world-aligned, cancelling the vehicle's current transform.
    dust.quaternion.copy(root.quaternion).invert();
    dust.position.copy(root.position).negate().applyQuaternion(dust.quaternion);
    if (intensity > 0) distance += Math.abs(speed) * dt;
    while (distance >= 0.75) {
      distance -= 0.75;
      for (const s of sides) {
        life[index] = 0;
        offset
          .set(1.16 * s, 0.11, -1.41 * Math.sign(speed))
          .applyQuaternion(root.quaternion)
          .add(root.position);
        position.setXYZ(index, offset.x, offset.y, offset.z);
        index = (index + 1) % count;
      }
    }
    for (let i = 0; i < count; i++) {
      if (life[i] >= 1) continue;
      life[i] = Math.min(1, life[i] + dt * 1.8);
      position.setY(i, position.getY(i) + dt * (0.39 + 0.32 * sin(i * 2.41)));
      dust.visible = true;
    }
    if (!dust.visible) return;
    position.needsUpdate = geometry.attributes.age.needsUpdate = true;
    const spray = (weather.wet ?? 0) > 0.4;
    material.uniforms.tint.value
      .set(spray || weather.frost > 0.5 ? 0xd5ebff : 0xffda98)
      .multiplyScalar(1 - night * 0.67);
    material.uniforms.amount.value = (spray ? 0.52 : 0.36) * intensity;
  };
}
function steering() {
  const g = new Parts();
  g.rim(dark, 0, 0, 0, 0.26, 0.029);
  g.puck(enamel, 0, 0, 0, 0.086, 0.082);
  g.puck(brass, 0, 0, -0.042, 0.056, 0.032);
  for (let i = 0; i < 3; i++) {
    const a = (TAU * i) / 3 - half;
    g.beam('disc', steel, [0, 0, 0], [cos(a) * 0.249, sin(a) * 0.249, 0], 0.022);
  }
  return g.mesh(false);
}

function pennant(body) {
  const flag = new Parts();
  const shape = new T.Shape();
  shape.moveTo(-0.165, 0);
  shape.lineTo(0.165, 0);
  shape.lineTo(-0.071, 0.49);
  shape.closePath();
  const cloth = new T.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
  cloth.rotateX(-half);
  cloth.rotateZ(half);
  flag.add(cloth, apricot, 0.006, 0, 0);
  flag.part('box', ivory, 0, 0, -0.026, 0.024, 0.307, 0.042);
  flag.part('orb', ivory, 0, -0.03, -0.18, 0.017, 0.059, 0.059);
  const mesh = flag.mesh(false);
  mesh.position.set(-1.115, 2.64, -1.197);
  body.add(mesh);
  return mesh;
}

export function assemble(root) {
  const body = new T.Group();
  body.name = '蜂糖黄车身';
  root.add(body);
  const frame = new Parts(),
    bulbs = new Parts(),
    tails = new Parts();
  chassis(frame);
  cabin(frame);
  face(frame, bulbs, tails);
  rear(frame);
  frame.part('disc', steel, -1.115, 2.037, -1.197, 0.022, 1.606, 0.022);
  frame.part('orb', brass, -1.115, 2.868, -1.197, 0.057);
  const paintwork = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.59 });
  body.add(frame.mesh(true, paintwork));
  const flag = pennant(body);
  const wake = roadDust(root);
  const glass = new T.Mesh(
    new T.PlaneGeometry(2.039, 0.438),
    new T.MeshPhongMaterial({
      color: 0xa4e6ed,
      transparent: true,
      opacity: 0.21,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  glass.name = '挡风玻璃';
  glass.position.set(0, 1.566, 0.714);
  glass.rotation.x = -0.365;
  body.add(glass);
  const lit = new T.MeshStandardMaterial({ vertexColors: true, emissive: 0xffe7aa });
  const rearGlow = new T.MeshStandardMaterial({ vertexColors: true, emissive: 0xff280c });
  const headlights = bulbs.mesh(false, lit),
    taillights = tails.mesh(false, rearGlow);
  headlights.name = '圆头灯';
  taillights.name = '尾灯';
  body.add(headlights, taillights);
  // A single broad pool of light outside the bonnet covers both headlamps.
  const beam = new T.SpotLight(0xffedc8, 0, 28, 0.54, 0.63, 2);
  beam.name = '小笨汽车近光灯';
  beam.position.set(0, 1.26, 2.095);
  beam.target.position.set(0, -0.4, 11);
  root.add(beam, beam.target);
  const wheel = steering();
  wheel.name = '方向盘';
  wheel.position.set(0.68, 1.408, 0.313);
  wheel.rotation.x = 0.43;
  body.add(wheel);
  const rubberGeo = tire(),
    rubberMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const wheels = [];
  for (const front of [1, -1])
    for (const side of [1, -1]) {
      const tire = new T.Mesh(rubberGeo, rubberMat);
      tire.name = (front === 1 ? '前轮' : '后轮') + (side === 1 ? '左' : '右');
      tire.castShadow = tire.receiveShadow = true;
      tire.position.set(side * 1.16, 0.5, front * 1.17);
      root.add(tire);
      wheels.push(tire);
    }
  let elapsed = 0;
  function tick(car, spin, dt, night, weather, low, entering) {
    elapsed += dt;
    const { speed = 0, steer = 0, suspension } = car;
    wake(speed, dt, weather, night, low, entering);
    for (const [i, tire] of wheels.entries()) {
      const side = i % 2 ? -1 : 1;
      tire.rotation.set(0, side * half + (i < 2 ? -steer * 0.43 : 0), side * spin, 'YXZ');
      tire.position.y = 0.5 + (suspension?.[i] ?? 0);
    }
    const pace = sat(Math.abs(speed) / 23);
    flag.rotation.y = 0.61 + sin(3 * elapsed) * 0.185 + sin(14 * elapsed) * pace * 0.29;
    flag.rotation.x = pace * 0.167;
    beam.visible = night > 0.04;
    beam.intensity = night * 214;
    lit.emissiveIntensity = 0.24 + night * 1.28;
    rearGlow.emissiveIntensity = 0.12 + night * 0.68 + (body.rotation.x > 0.011 ? 0.56 : 0);
    paintwork.roughness = 0.59 - (weather.wet ?? 0) * 0.29;
  }
  return { body, wheel, tick };
}
